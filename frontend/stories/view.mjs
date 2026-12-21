import {downloadBackup} from '../storage/backup.mjs';
import {printBook,renderBookCover} from './book.mjs';
import {paintArt,setupArt} from './art.mjs';
import {MAX_PAGES,MAX_STORY_PHRASE_LENGTH,pageNarration,storyConfig,normalizeStory,putPage,movePage,removePage,duplicatePage,suggestNextScenes} from './model.mjs';
import {speak,stop} from '../accessibility/speech.mjs';
export function setupStories({gate,readForDownload,catalog,entries,initialLibrary=[],initialId,settings,isBusy,saveDraft}){
 const el=id=>document.getElementById(id),config=storyConfig(catalog,entries);
 const art=setupArt(config.figures);
 let library=initialLibrary,activeId=initialId;
 const initial=library.find(story=>story.id===activeId);
 let baseline=initial??null;
 const initialDraft=normalizeStory(initial?.draft,config);
 let previousIdeaFields,freePhrase;
 let pages=initialDraft?.pages||[],coverPage=initialDraft?.coverPage??null;
 const storyKey=()=>JSON.stringify({pages,coverPage});
 let savedKey=storyKey(),savedTitle=initial?.title||'';
 let history=[],editing=null,reading=0,busy=false,printing=false;
 let mode='editor';
 const editor=el('story-editor'),reader=el('story-reader'),bookReader=el('story-book-reader');
 let readingTimer,skippedAudio=0;
 const title=el('story-title'),coverSelect=el('story-cover');
 title.value=savedTitle;
 const coverPreview=el('story-cover-preview');
 const bookTitle=()=>title.value.trim()||'Minha história';
 function updateCoverPreview(){
  if(!coverPreview.open||coverPreview.hidden)return;
  renderBookCover(el('story-cover-preview-sheet'),{title:bookTitle(),page:pages[coverPage],config,heading:'h4'});
 }
 coverPreview.addEventListener('toggle',updateCoverPreview);
 const display=value=>settings().lowercase?value.toLocaleLowerCase('pt-BR'):value;
 const announce=value=>{el('story-status').textContent=value;};
 const audio=value=>{el('story-audio-status').textContent=value;};
 const dirty=()=>storyKey()!==savedKey||title.value.trim()!==savedTitle;
 const canSwitch=()=>!busy&&!isBusy()&&(
  !(dirty()||editing!==null||art.get().length||freePhrase)||
  window.confirm('Trocar de história e descartar as alterações ainda sem salvar?')
 );
 function button(label,action){const node=document.createElement('button');node.type='button';node.className='soft';node.textContent=label;node.addEventListener('click',action);return node;}
 function image(id,word,prefix){el(id).src=word.image;el(id).alt=prefix+word.text;}
 function candidate(){return {characterId:el('story-character').value,sceneId:el('story-scene').value,phraseId:freePhrase?null:el('story-phrase').value||null,freePhrase,art:art.get()};}
 function preview(){const page=candidate();const character=config.characters.find(item=>item.id===page.characterId),scene=config.scenes.find(item=>item.id===page.sceneId),phrase=pageNarration(page,config);image('story-character-image',character,'Personagem ou elemento: ');image('story-scene-image',scene,'Cenário de referência: ');el('story-candidate-text').textContent=phrase?display(phrase.text):'';el('story-remove-free-phrase').hidden=!freePhrase;el('story-phrase').closest('label').hidden=Boolean(freePhrase);}
 function stopReading(){
  clearTimeout(readingTimer);
  readingTimer=undefined;
  stop();
  audio('');
 }
 function readBookPage(){
  renderReader();
  const phrase=pageNarration(pages[reading],config);
  const position=`Página ${reading+1} de ${pages.length}`;
  function advance(delay){
   readingTimer=setTimeout(()=>{
    readingTimer=undefined;
    if(reading+1<pages.length){reading++;readBookPage();return;}
    audio(skippedAudio
     ? `Fim da história. O áudio ficou indisponível em ${skippedAudio} página(s).`
     : 'Fim da história.');
   },delay);
  }
  if(!phrase){audio(position+'. Página ilustrada.');advance(2000);return;}
  speak(phrase.text,settings().volume,message=>audio(position+'. '+message),phrase.source,
   ()=>advance(1200),
   ()=>{skippedAudio++;advance(2000);}
  );
 }
 function setMode(next){
  mode=next;
  el('story-download-status').textContent='';
  const readingBook=mode==='book';
  el('story-library').hidden=readingBook;
  editor.hidden=mode!=='editor';
  bookReader.hidden=!readingBook;
  (readingBook?bookReader:editor).append(reader);
  renderReader();
 }
 function renderReader(){
  const onCover=mode==='book'&&reading===-1;
  el('story-reading-cover').hidden=!onCover;
  reader.hidden=onCover||!pages.length;
  if(onCover)return;
  if(!pages.length){el('story-page-text').textContent='';el('story-reader-title').textContent='Minha história';image('story-reader-character',config.characters[0],'Personagem ou elemento: ');image('story-reader-scene',config.scenes[0],'Cenário de referência: ');return;}
  reading=Math.max(0,Math.min(reading,pages.length-1));const page=pages[reading];
  const drawing=el('story-reader-art');drawing.toggleAttribute('hidden',!page.art?.length);paintArt(drawing,page.art||[],config.figures);
  image('story-reader-character',config.characters.find(item=>item.id===page.characterId),'Personagem ou elemento: ');
  image('story-reader-scene',config.scenes.find(item=>item.id===page.sceneId),'Cenário de referência: ');
  el('story-reader-title').textContent=`Minha história · Página ${reading+1} de ${pages.length}`;
  const phrase=pageNarration(page,config);
  el('story-page-text').textContent=phrase?display(phrase.text):'';
  el('story-listen').hidden=!phrase;
  const hasNarration=pages.some(item=>pageNarration(item,config));
  el('story-listen-all').disabled=!hasNarration;
  el('story-stop').hidden=!hasNarration;
  el('story-previous').disabled=reading===0;el('story-next').disabled=reading===pages.length-1;
 }
 function loadStory(story){
  const draft=story?normalizeStory(story.draft,config):null;
  if(story&&!draft){announce('Não foi possível abrir esta história.');return false;}
  stopReading();announce('');
  baseline=story??null;
  activeId=story?.id||null;pages=draft?.pages||[];coverPage=draft?.coverPage??null;savedKey=storyKey();
  savedTitle=story?.title||'';title.value=savedTitle;
  history=[];editing=null;reading=0;freePhrase=undefined;art.set();el('story-art').open=false;
  el('story-theme').selectedIndex=0;el('story-phrase').selectedIndex=-1;theme();
  return true;
 }
 async function duplicateStory(story){
  if(!canSwitch())return;
  const draft=normalizeStory(story.draft,config);
  if(!draft?.pages.length){announce('Não foi possível copiar esta história.');return;}
  let name;
  let number=1;
  do {
   const suffix=number===1?' — cópia':' — cópia '+number;
   name=story.title.slice(0,80-suffix.length).trimEnd()+suffix;
   number++;
  } while(library.some(item=>item.title===name));

  stopReading();busy=true;render();
  let opened=false;
  try{
   const id=crypto.randomUUID();
   const saved=await saveDraft(draft,id,name);
   const copy=saved?.find(item=>item.id===id);
   if(!copy)throw new Error('Cópia indisponível');
   library=saved;
   loadStory(copy);
   setMode('editor');editor.open=true;
   announce('Cópia salva neste navegador.');
   opened=true;
  }catch{
   announce('Não foi possível copiar a história. Tente novamente.');
  }finally{
   busy=false;
   for(const node of el('historias').querySelectorAll('button,select,input'))node.disabled=false;
   render();
   if(opened)title.focus();
  }
 }
 function renderLibrary(){
  const list=el('story-library-list');
  list.replaceChildren();
  el('story-library-empty').hidden=library.length>0;
  for(const story of library){
   const row=document.createElement('li');
   const open=button('Abrir '+story.title,()=>{
    if(!canSwitch())return;
    if(!loadStory(story))return;
    const sheet=el('story-reading-cover-sheet');
    renderBookCover(sheet,{title:savedTitle,page:pages[coverPage],config,heading:'h3'});
    const heading=sheet.querySelector('h3');
    heading.id='story-reading-cover-title';
    heading.tabIndex=-1;
    reading=-1;setMode('book');heading.focus();

   });
   if(story.id===activeId)open.setAttribute('aria-current','true');
   const copy=button('Duplicar',()=>duplicateStory(story));
   copy.setAttribute('aria-label','Duplicar '+story.title);
   row.append(open,copy);list.append(row);
  }
 }
 function renderSave(){
  coverPreview.hidden=!pages.length;
  if(coverPreview.hidden)coverPreview.open=false;
  updateCoverPreview();
  coverSelect.disabled=busy||!pages.length||editing!==null;
  el('story-print').disabled=busy||printing||!pages.length||editing!==null;
  el('story-save').disabled=busy||!pages.length||!dirty()||editing!==null;
  el('story-save-status').textContent=dirty()
   ?'Há alterações ainda sem salvar.'
   :'As histórias salvas ficam neste navegador.';
 }
 function clearIdea(){
  el('story-idea').textContent='';
  el('story-idea-options').replaceChildren();
  el('story-idea-options').hidden=true;
 }
 function clearIdeaUndo(){
  previousIdeaFields=undefined;
  el('story-undo-idea').hidden=true;
 }
 function render(){
  clearIdeaUndo();
  clearIdea();
  el('story-suggest').disabled=busy||editing!==null||!pages.length||pages.length>=MAX_PAGES;
  renderLibrary();
  preview();el('story-pages').replaceChildren();
  coverSelect.replaceChildren(new Option('Só o título',''),...pages.map((page,index)=>{
   const character=config.characters.find(item=>item.id===page.characterId);
   return new Option('Página '+(index+1)+' · '+display(character.text),String(index));
  }));
  coverSelect.value=coverPage===null?'':String(coverPage);
  for(const [index,page] of pages.entries()){
   const li=document.createElement('li'),title=document.createElement('h4'),description=document.createElement('p'),actions=document.createElement('div');actions.className='actions';
   const phrase=pageNarration(page,config);
   title.textContent=`Página ${index+1}: `+(phrase?display(phrase.text):'Página ilustrada');
   description.textContent='Cenário: '+display(config.scenes.find(item=>item.id===page.sceneId).text)+'.';
   const read=button('Ver página '+(index+1),()=>{stopReading();reading=index;renderReader();el('story-reader-title').focus();});
   const edit=button('Editar página '+(index+1),()=>{stopReading();editing=index;freePhrase=page.freePhrase;const entry=config.characters.find(item=>item.id===page.characterId);el('story-theme').value=entry.themeId;characters(page.characterId);el('story-scene').value=page.sceneId;el('story-phrase').value=page.phraseId??'';art.set(page.art);el('story-art').open=Boolean(page.art?.length);render();announce('Editando página '+(index+1)+'. Atualize a página ou cancele a edição.');el('story-character').focus();});
   const up=button('Subir página '+(index+1),()=>{commit(movePage(pages,index,-1),'Ordem das páginas alterada.',index-1);el('story-pages').querySelector('button')?.focus();});up.disabled=index===0;
   const down=button('Descer página '+(index+1),()=>{commit(movePage(pages,index,1),'Ordem das páginas alterada.',index+1);el('story-pages').querySelector('button')?.focus();});down.disabled=index===pages.length-1;
   const duplicate=button('Duplicar página '+(index+1),()=>{
    commit(duplicatePage(pages,index),'Cópia criada na página '+(index+2)+'. Você pode desfazer.',index+1);
    el('story-reader-title').focus();
   });
   duplicate.disabled=pages.length>=MAX_PAGES;
   const remove=button('Remover página '+(index+1),()=>{commit(removePage(pages,index),'Página removida. Você pode desfazer.',Math.min(index,pages.length-2));el('story-add-page').focus();});
   for(const node of [edit,duplicate,up,down,remove])if(editing!==null)node.disabled=true;
   actions.append(read,edit,duplicate,up,down,remove);li.append(title,description,actions);el('story-pages').append(li);
  }
  el('story-count').textContent=`${pages.length} de ${MAX_PAGES} páginas. As escolhas só entram na história ao adicionar ou atualizar a página.`;
  el('story-editing').textContent=editing===null?'Preparando uma nova página.':'Editando a página '+(editing+1)+'.';
  el('story-add-page').textContent=editing===null?'Adicionar página':'Atualizar página '+(editing+1);
  el('story-add-page').disabled=editing===null&&pages.length>=MAX_PAGES;el('story-cancel-edit').hidden=editing===null;
  el('story-undo').disabled=!history.length||editing!==null;el('story-clear').disabled=!pages.length||editing!==null;
  renderSave();
  renderReader();if(busy)for(const node of el('historias').querySelectorAll('button,select,input'))node.disabled=true;
 }
 function commit(next,message,index=reading,nextCover){
  if(next===pages)return;
  stopReading();
  history=[...history,{pages,coverPage}].slice(-10);
  const retained=coverPage===null?-1:next.indexOf(pages[coverPage]);
  coverPage=nextCover??(retained>=0?retained:null);
  pages=next;reading=Math.max(0,index);editing=null;render();announce(message);
 }
 function phrases(){
  const select=el('story-phrase');
  const withoutPhrase=select.selectedIndex>=0&&select.value==='';
  const options=config.phrases.filter(item=>item.wordId===el('story-character').value);
  select.replaceChildren(...options.map(item=>new Option(display(item.text),item.id)),new Option('Sem frase',''));
  if(withoutPhrase||freePhrase)select.value='';
 }
 function characters(selected){const options=config.characters.filter(item=>item.themeId===el('story-theme').value);el('story-character').replaceChildren(...options.map(item=>new Option(item.text,item.id)));if(selected)el('story-character').value=selected;phrases();}
 function theme(){characters();el('story-scene').value={astronomia:'ceu','fundo-do-mar':'mar',natureza:'jardim',frutas:'jardim'}[el('story-theme').value];render();}
 el('story-theme').replaceChildren(...config.themes.map(item=>new Option(item.label,item.id)));el('story-scene').replaceChildren(...config.scenes.map(item=>new Option(item.text,item.id)));theme();
 el('story-theme').addEventListener('change',()=>{stopReading();theme();});el('story-character').addEventListener('change',()=>{stopReading();clearIdeaUndo();phrases();preview();});
 el('story-scene').addEventListener('change',()=>{stopReading();clearIdeaUndo();preview();});
 el('story-phrase').addEventListener('change',()=>{stopReading();freePhrase=undefined;clearIdeaUndo();preview();});
 el('story-remove-free-phrase').addEventListener('click',()=>{freePhrase=undefined;preview();el('story-phrase').focus();});
 function showIdeas(offset){
  if(busy||editing!==null)return;
  stopReading();
  announce('');
  clearIdea();
  const suggestions=suggestNextScenes(pages,config,catalog.relations);
  const ideas=suggestions.slice(offset,offset+2);
  const group=el('story-idea-options');
  if(!ideas.length){el('story-idea').textContent='Você pode inventar a próxima cena com as opções do editor.';return;}
  el('story-idea').textContent=ideas.length===1?'Uma ideia para continuar.':'Duas ideias para continuar.';
  for(const idea of ideas){
   const character=config.characters.find(item=>item.id===idea.characterId);
   const scene=config.scenes.find(item=>item.id===idea.sceneId);
   const actions={scene:'Mudar cenário',character:'Mudar personagem',both:'Mudar personagem e cenário'};
   const label=actions[idea.kind]+': '+display(character.text)+' · '+display(scene.text);
   const choice=button(label,()=>{
    if(busy||editing!==null||pages.length>=MAX_PAGES)return;
    stopReading();
    previousIdeaFields={
     theme:el('story-theme').value,
     character:el('story-character').value,
     scene:el('story-scene').value,
     phrase:el('story-phrase').value
    };
    el('story-undo-idea').hidden=false;
    el('story-theme').value=character.themeId;
    characters(character.id);
    el('story-scene').value=idea.sceneId;
    el('story-phrase').value='';
    preview();
    clearIdea();
    announce('Ideia pronta no editor. Acrescente o que quiser e toque em Adicionar página.');
    el('story-character').focus();
   });
   const card=document.createElement('div');
   card.className='story-idea-card';
   const pictures=document.createElement('span');
   pictures.className='story-idea-pictures';
   for(const item of [character,scene]){
    const picture=document.createElement('img');
    picture.src=item.image;
    picture.alt='';
    pictures.append(picture);
   }
   choice.prepend(pictures);
   const listen=button('Ouvir ideia',()=>{
    stopReading();
    const volume=settings().volume;
    speak(character.text,volume,announce,'/assets/audio/'+character.id+'.mp3',()=>{
     speak(scene.text,volume,announce,'/assets/audio/'+scene.id+'.mp3');
    });
   });
   listen.setAttribute('aria-label','Ouvir ideia: '+display(character.text)+' · '+display(scene.text));
   card.append(choice,listen);
   group.append(card);
  }
  if(suggestions.length>2){
   const hasMore=offset+ideas.length<suggestions.length;
   const browse=button(hasMore?'Ver outras ideias':'Voltar às primeiras ideias',()=>{
    showIdeas(hasMore?offset+2:0);
    group.querySelector('button')?.focus();
   });
   browse.classList.add('story-idea-browse');
   group.append(browse);
  }
  group.hidden=false;
 }
 el('story-suggest').addEventListener('click',()=>showIdeas(0));
 el('story-undo-idea').addEventListener('click',()=>{
  if(!previousIdeaFields||busy||editing!==null)return;
  stopReading();
  const {theme,character,scene,phrase}=previousIdeaFields;
  el('story-theme').value=theme;
  characters(character);
  el('story-scene').value=scene;
  el('story-phrase').value=phrase;
  clearIdeaUndo();
  clearIdea();
  preview();
  announce('Escolha desfeita. A cena anterior está no editor.');
  el('story-character').focus();
 });
 el('story-add-page').addEventListener('click',()=>{const index=editing===null?pages.length:editing;const next=putPage(pages,candidate(),config,editing);if(next===pages)return;freePhrase=undefined;art.set();commit(next,'Página '+(index+1)+' pronta para explorar. Salve quando quiser.',index,editing===coverPage?coverPage:undefined);});
 el('story-cancel-edit').addEventListener('click',()=>{editing=null;freePhrase=undefined;art.set();render();announce('Edição cancelada. As páginas da história foram preservadas.');el('story-add-page').focus();});
 el('story-undo').addEventListener('click',()=>{if(!history.length)return;stopReading();({pages,coverPage}=history.pop());editing=null;render();announce('Última alteração desfeita. A versão salva só muda quando você salva novamente.');});
 el('story-clear').addEventListener('click',()=>commit([],'Páginas retiradas da edição. Use Desfazer para recuperá-las. A história salva só muda quando você salva novamente.',0));
 title.addEventListener('input',renderSave);
 coverSelect.addEventListener('change',()=>{
  history=[...history,{pages,coverPage}].slice(-10);
  coverPage=coverSelect.value===''?null:Number(coverSelect.value);
  el('story-undo').disabled=false;
  renderSave();
  announce(coverPage===null?'A capa terá só o título.':'Ilustração da página '+(coverPage+1)+' escolhida para a capa.');
 });
 el('story-print').addEventListener('click',async()=>{
  if(busy||printing||editing!==null||!pages.length||document.getElementById('story-book-print'))return;
  if(!await gate.request('Imprimir ou salvar em PDF cria uma cópia fora do aplicativo. Confira se há dados pessoais antes de compartilhar.'))return;
  if(busy||printing||editing!==null||!pages.length||document.getElementById('story-book-print'))return;
  stopReading();printing=true;renderSave();
  try{
   const expected=baseline, expectedKey=storyKey(), expectedTitle=bookTitle();
   let generation;
   const verify=async()=>{
    const current=await readForDownload();
    generation??=current.learningGeneration;
    if(current.learningGeneration!==generation || expected!==baseline || expectedKey!==storyKey() ||
       expectedTitle!==bookTitle() || el('historias').hidden ||
       (expected && JSON.stringify(current.storyLibrary.find(item=>item.id===expected.id))!==JSON.stringify(expected))) {
      throw new Error('História alterada ou apagada.');
    }
   };
   await printBook({title:expectedTitle,pages,coverPage,config,display,verify});
   announce('Escolha Salvar em PDF na janela de impressão ou selecione uma impressora.');
  }catch{
   announce('Não foi possível preparar o livro. Tente novamente.');
  }finally{
   printing=false;renderSave();
  }
 });

 el('story-new').addEventListener('click',()=>{
  if(!canSwitch())return;
  loadStory(null);setMode('editor');editor.open=true;announce('Nova história. Adicione sua primeira página.');title.focus();
 });
 el('story-back-library').addEventListener('click',()=>{
  stopReading();setMode('library');
  (el('story-library-list').querySelector('[aria-current="true"]')??el('story-library-title')).focus();
 });
 el('story-download-book').addEventListener('click',async()=>{
  if(mode!=='book')return;
  if(!await gate.request('O arquivo deste livro não é criptografado. Confira títulos e desenhos antes de compartilhar.'))return;
  if(mode!=='book')return;
  const selectedId=activeId, expected=baseline;
  const name=savedTitle.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   .toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const status=el('story-download-status');
  try{
   const saved=await readForDownload();
   const book=saved.storyLibrary.find(item=>item.id===selectedId);
   const draft=normalizeStory(book?.draft,config);
   if(!draft?.pages.length || mode!=='book' || el('historias').hidden ||
      selectedId!==activeId || expected!==baseline || JSON.stringify(book)!==JSON.stringify(expected) ||
      storyKey()!==JSON.stringify({pages:draft.pages,coverPage:draft.coverPage??null})) {
     status.textContent='O livro mudou. Recarregue e confira a versão salva antes de baixar.';
     return;
   }
   downloadBackup({storyLibrary:[{title:book.title,draft}]},`pequenas-girafas-${name||'livro'}.json`);
   status.textContent='Cópia deste livro solicitada. Para abrir em outro aparelho, use Importar livros de uma cópia em Responsáveis.';
  }catch{
   status.textContent='Não foi possível baixar o livro. Tente novamente.';
  }
 });
 el('story-edit-book').addEventListener('click',()=>{
  stopReading();setMode('editor');editor.open=true;title.focus();
 });
 el('story-start-book').addEventListener('click',()=>{
  reading=0;renderReader();el('story-reader-title').focus();
 });
 el('story-save').addEventListener('click',async()=>{
  if(busy||isBusy()){announce('Aguarde a operação em andamento antes de salvar a história.');return;}
  const draft=normalizeStory({version:1,pages,coverPage},config);if(!draft?.pages.length)return;
  const id=activeId||crypto.randomUUID();
  const name=title.value.trim()||'História sem título';
  stopReading();busy=true;render();
  try{
   const saved=await saveDraft(draft,id,name,baseline);
   if(saved){
    baseline=saved.find(item=>item.id===id);
    library=saved;activeId=id;savedTitle=name;title.value=name;savedKey=storyKey();
    announce('História salva neste navegador. Você pode continuar criando ou ler as páginas.');
   }else announce('Não foi possível salvar. A história ficou apenas na memória desta página; você pode tentar novamente.');
  }
  catch(error){
   announce(error.name==='StoryConflict'
    ? 'Outra aba mudou esta história. Sua edição continua aqui, mas não foi salva. Confira as duas versões antes de fechar esta aba.'
    : 'Não foi possível salvar. A história ficou apenas na memória desta página; você pode tentar novamente.');
  }
  finally{busy=false;for(const node of el('historias').querySelectorAll('button,select,input'))node.disabled=false;render();}
 });
 for(const [id,delta] of [['story-previous',-1],['story-next',1]])el(id).addEventListener('click',()=>{stopReading();reading+=delta;renderReader();el('story-reader-title').focus();});
 el('story-listen').addEventListener('click',()=>{const phrase=pageNarration(pages[reading],config);if(phrase){stopReading();speak(phrase.text,settings().volume,audio,phrase.source);}});
 el('story-listen-all').addEventListener('click',()=>{
  stopReading();
  if(!Number(settings().volume)){
   audio('O volume da leitura está em zero. Aumente-o em Apoios e preferências.');
   return;
  }
  skippedAudio=0;reading=0;readBookPage();
 });
 el('story-stop').addEventListener('click',()=>{stopReading();audio('Leitura interrompida.');});
 el('story-editor').addEventListener('toggle',()=>{if(!el('story-editor').open)stopReading();});
 if(initial&&!initialDraft)announce('A última história salva não pôde ser aberta.');
 return {refresh:render,stopReading,replaceLibrary(books){library=books;renderLibrary();},preparePhrase(text,phraseId){
  if(busy||isBusy())return 'Aguarde a operação em andamento.';
  if(editing!==null)return 'Conclua ou cancele a edição da página antes de enviar outra frase.';
  if(pages.length>=MAX_PAGES)return 'A história já tem seis páginas. Abra uma história com espaço para adicionar uma página.';
  const entry=phraseId===undefined?null:config.phrases.find(item=>item.id===phraseId);
  const character=entry&&config.characters.find(item=>item.id===entry.wordId);
  if(phraseId!==undefined&&!character)return 'Essa frase não está disponível para a história.';
  if(!entry&&text.length>MAX_STORY_PHRASE_LENGTH)return 'Encurte a frase antes de usar na história.';
  if(freePhrase&&(entry||freePhrase!==text)&&!window.confirm('Trocar a frase que está no editor?'))return 'A frase anterior continua no editor da história.';
  stopReading();setMode('editor');editor.open=true;
  clearIdeaUndo();
  if(entry){
   freePhrase=undefined;
   el('story-theme').value=character.themeId;
   characters(character.id);
   el('story-phrase').value=entry.id;
  }else{
   freePhrase=text;
   el('story-phrase').value='';
  }
  preview();
  announce('Sua frase está no editor. Escolha a cena e adicione a página quando quiser.');
 },reset(books=[],id=null){
  library=books;loadStory(library.find(story=>story.id===id)??null);setMode('editor');announce('Histórias removidas deste dispositivo.');
 }};
}
