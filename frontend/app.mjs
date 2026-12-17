import {applyTheme} from './theme.mjs';
import {findWord} from './modules/word-search.mjs';
import {setupStoryImport} from './stories/import.mjs';
import {storyConfig} from './stories/model.mjs';
import {setupStories} from './stories/view.mjs';
import {setupAreas} from './navigation/areas.mjs';
import {phraseEntries,phraseOverview} from './phrases/records.mjs';
import {setupPhrases} from './phrases/view.mjs';
import {quantity} from './reports/summary.mjs';
import {setupReport} from './reports/view.mjs';
import {reviewOverview} from './ai/adaptive-learning/reviews.mjs';
import {downloadBackup} from './storage/backup.mjs';
import * as store from './storage/store.mjs';
import {recommendSupport, completion, matchesWord, evidenceFor, localDay} from './ai/adaptive-learning/engine.mjs';
import {recommendActivities} from './ai/adaptive-learning/planner.mjs';
import {relatedWords} from './ai/semantic-expansion/graph.mjs';
import {presentationsFor,visualEvidence,changeRoundVisual,illustrationOnVisit,rememberIllustration,clearIllustrationRotation} from './modules/presentations.mjs';
import {ACTIVITIES, lettersRound, placeLetter, associationChoices} from './modules/activities.mjs';
import {letterDrag} from './accessibility/letter-drag.mjs';
import {speak, stop} from './accessibility/speech.mjs';
const $ = id => document.getElementById(id);
const sessionId = crypto.randomUUID();
const environment = document.body.dataset.environment;
$('environment').textContent = `${environment === 'testes' ? 'AMBIENTE DE TESTES · Mudanças em avaliação' : environment === 'principal' ? 'VERSÃO PRINCIPAL' : 'AMBIENTE LOCAL'} · V0.1 experimental`;
let storyView, storyImport, navigation, phraseCatalog=[], phraseView, report, catalog, fullCatalog, rules, state = {events: [], phraseEvents: [], storyDraft: null, settings: {}}, word, bank = [], selected = [], mode = 'model', usedSupport = true, completed = false, saving = false, storageOK = true, letter = 'P';
let activity='build', round=0, locked=[], activeSlot=null, matchChoice=null, showAnswer=false, drag;
let hintUsed=false, audioRequested=false, roundPresentation='upper', adviceDismissed=false;
let wordRound;
let currentImage, roundVisualIds=[], roundStarted=false;
const text = value => state.settings.lowercase ? value.toLocaleLowerCase('pt-BR') : value;
const announce = message => {$('feedback').textContent = message;};
function button(label, handler, className = '') { const node = document.createElement('button'); node.type = 'button'; node.textContent = label; node.className = className; node.addEventListener('click', handler); return node; }
function summary() {
  report?.invalidate();
  $('storage-status').textContent = storageOK ? 'Os registros ficam somente neste navegador.' : 'Armazenamento indisponível. As descobertas desta sessão ficarão apenas na memória; não foram salvas.';
  $('phrase-progress').replaceChildren();
  for(const row of phraseOverview(phraseCatalog,state.phraseEvents||[])){const li=document.createElement('li');li.textContent=`${row.text}: ${quantity(row.total,'conclusão','conclusões')}; ${row.withSupport} com modelo ou pista; ${row.withoutSupport} sem modelo/pista registrados; ${row.unknownSupport} com apoio não informado. Modelo: ${row.model}; pistas: ${row.hints}; áudio solicitado antes da conclusão: ${row.audio}; áudio não informado: ${row.unknownAudio}.`; $('phrase-progress').append(li);}
  if(!$('phrase-progress').children.length){const li=document.createElement('li');li.textContent='Ainda não há frases concluídas registradas.';$('phrase-progress').append(li);}
  $('progress').replaceChildren();
  for (const item of fullCatalog.words) {
    const events = state.events.filter(e => e.wordId === item.id && e.outcome === 'completed');
    const builds=events.filter(e=>(e.activity || 'build')==='build');
    if (!events.length) continue;
    const li = document.createElement('li');
    const parts=[];
    if(builds.length) parts.push(`${quantity(builds.length,'construção','construções')}; ${builds.filter(e=>e.support==='assisted').length} com apoio visual ou pista`);
    for(const type of ['missing','match']) {
      const count=events.filter(e=>e.activity===type).length;
      if(count) parts.push(`${ACTIVITIES[type]}: ${quantity(count,'conclusão','conclusões')}`);
    }
    li.textContent = `${item.text}: ${parts.join(' · ')}. Registro de exploração, sem conclusão sobre domínio.`;
    $('progress').append(li);
  }
  if(word) renderEvidence();
  if (!$('progress').children.length) {const li = document.createElement('li'); li.textContent = 'Ainda não há construções registradas. Explore no seu tempo.'; $('progress').append(li);}
}
function applySettings() {
  phraseView?.refresh();storyView?.refresh();
  document.body.classList.toggle('reduced', Boolean(state.settings.reduced));
  applyTheme(state.settings.dark);
  for (const id of ['reduced','dark','lowercase','adapt']) $(id).checked = Boolean(state.settings[id]);
  $('on-success-audio').checked = state.settings.onSuccessAudio !== false;
  $('volume').value = state.settings.volume ?? 0.7;
  $('threshold').value = state.settings.minIndependentSessions || rules.minIndependentSessions;
  $('category-interest').value=state.settings.categoryInterest || 'all';
  $('exploration-goal').value=state.settings.exploration || 'balanced';
  $('preferred-activity').value=state.settings.preferredActivity || 'any';
  $('review-days').value=state.settings.reviewAfterDays || rules.reviewAfterDays || 7;
}
let settingsQueue = Promise.resolve();
function changeSettings(patch) {
  const generation = state.learningGeneration ?? 0;
  state.settings = {...state.settings, ...patch};
  if('adapt' in patch) adviceDismissed=false;
  applySettings();
  if ('lowercase' in patch) { if(!completed) roundPresentation='mixed';renderLetters(); renderModel(); }
  if ('adapt' in patch || 'minIndependentSessions' in patch) recommendation();
  const affectsAdvice=['adapt','minIndependentSessions','categoryInterest','exploration','preferredActivity','reviewAfterDays','minIndependentSessions','lowercase'].some(key=>key in patch);
  if(word && affectsAdvice) {renderRelated();renderAdvice();}
  settingsQueue = settingsQueue.then(async () => {
    try {await store.settings(patch,generation);}
    catch {storageOK = false;}
    summary();
  });
  return settingsQueue;
}

function recommendation() {
  if (!storageOK) {
    $('adapt-reason').textContent = 'Histórico indisponível. Você pode escolher o apoio.';
    return;
  }
  const suggestion = recommendSupport(state.events, word.id, {...rules, minIndependentSessions: state.settings.minIndependentSessions || rules.minIndependentSessions}, state.settings.adapt);
  $('adapt-reason').textContent = suggestion.reason;

}
function chooseTheme(id, persist=false) {
  if(saving) {$('theme').value=catalog.theme.id;return;}
  const theme=fullCatalog.themes.find(item=>item.id===id) || fullCatalog.themes[0];
  catalog={...fullCatalog,theme,words:fullCatalog.words.filter(item=>item.themeId===theme.id)};
  $('theme').value=theme.id;$('activity-title').textContent=theme.label;
  $('word').replaceChildren(...catalog.words.map(item=>new Option(item.text,item.id)));
  chooseWord(catalog.words[0].id);renderAlphabet();summary();
  if(persist) changeSettings({themeId:theme.id});
}
function chooseWord(id, options={}) {
  if (saving) { $('word').value = word.id; return; }
  stop(); drag?.cancel(); round=0; word = catalog.words.find(w => w.id === id) || catalog.words[0];
  $('word').value = word.id;
  $('picture-options').open=false;
  $('picture-comparison').open=false;
  $('picture-comparison-grid').replaceChildren();
  currentImage=illustrationOnVisit(word, options.imageId);renderPicture();
  recommendation();mode = options.mode || 'model';
  document.querySelector(`input[name="mode"][value="${mode}"]`).checked = true;
  reset();
  renderRelated();renderEvidence();
}
function clearWordSearch() {
  $('word-search-results').replaceChildren();
  $('word-search-status').textContent='';
}
function searchWord(event) {
  event.preventDefault();
  clearWordSearch();
  const query=$('word-search-input').value.trim();
  const match=findWord(catalog.words,query);
  const status=$('word-search-status');
  if(!match) {
    status.textContent=query?'Nenhuma palavra encontrada neste tema.':'Digite o nome de uma palavra.';
    return;
  }
  const name=text(match.word.text);
  status.textContent=match.corrected?`Você quis dizer ${name}?`:`Palavra encontrada: ${name}.`;
  $('word-search-results').append(button(`Explorar ${name}`,()=>{
    if(saving) return;
    if(word.id!==match.word.id) chooseWord(match.word.id);
    else {
      $('word-search-input').value='';
      clearWordSearch();
    }
    $('word-search').open=false;
    $('word').focus();
  },'soft'));
}
function renderRelated() {
  $('recommendations').replaceChildren();
  $('related-audio-status').textContent = '';
  const personalized = state.settings.adapt!==false;
  $('related-new-filter').hidden = !personalized;
  if (!personalized) $('related-new-only').checked = false;
  const suggestions = relatedWords(catalog, word.id, personalized?state.events:[], personalized?{...state.settings,today:localDay()}:{});
  const directOnly = $('related-direct-only').checked;
  const newOnly = $('related-new-only').checked;
  const visible = suggestions.filter(item=>(!directOnly||item.direct)&&(!newOnly||!item.explored));
  $('related-status').textContent = (directOnly||newOnly) && !visible.length
    ? 'Nenhuma palavra com esses filtros. Desmarque uma opção para ver mais sugestões.'
    : '';
  for (const related of visible) {
    const node = button('', () => {chooseWord(related.id); $('activity-title').focus();}, 'related-choice');
    const img = document.createElement('img'); img.src = related.image; img.alt = ''; img.width = 54; img.height = 54;
    const content = document.createElement('span'); const title = document.createElement('strong'); title.textContent = related.text;
    const reason = document.createElement('small'); reason.textContent = related.reason;
    content.append(title, reason); node.append(img, content);
    const listen = button('Ouvir', () => {
      speak(related.text, $('volume').value, message => {
        $('related-audio-status').textContent = message;
      }, `/assets/audio/${related.id}.mp3`);
    }, 'soft related-listen');
    listen.setAttribute('aria-label', `Ouvir ${related.text}`);
    const card = document.createElement('div');
    card.className = 'related-card';
    card.append(node, listen);
    $('recommendations').append(card);
  }
  const concepts=new Map((catalog.concepts || []).map(concept=>[concept.id,concept]));
  $('semantic-note').textContent=catalog.relations.filter(edge=>edge.from===word.id && concepts.has(edge.to)).map(edge=>`${word.text}: ${edge.label} ${concepts.get(edge.to).label}.`).join(' ');

}
function renderPictureComparison() {
  if (!$('picture-comparison').open || !word) return;
  const items=presentationsFor(word).map(presentation=>{
    const choice=button('',()=>changeVisual(presentation.id),'picture-comparison-choice');
    choice.dataset.imageId=presentation.id;
    choice.setAttribute('aria-label','Usar '+presentation.label);
    choice.setAttribute('aria-pressed',String(presentation.id===currentImage.id));
    const img=document.createElement('img');
    img.src=presentation.asset;
    img.alt=presentation.alt;
    img.width=150;
    img.height=150;
    const caption=document.createElement('span');
    caption.textContent=presentation.label;
    const marker=document.createElement('small');
    marker.setAttribute('aria-hidden','true');
    marker.textContent='Em uso';
    choice.append(img,caption,marker);
    return choice;
  });
  $('picture-comparison-grid').replaceChildren(...items);
}
function renderPicture() {
  const images=presentationsFor(word);
  $('picture').src=currentImage.asset;$('picture').alt=currentImage.alt;
  $('presentation-select').replaceChildren();
  for(const [index,image] of images.entries()) {
    const option=document.createElement('option');option.value=image.id;option.textContent=`Imagem ${index+1}: ${image.label}`;
    $('presentation-select').append(option);
  }
  $('presentation-select').value=currentImage.id;$('presentation-select').disabled=images.length<2;
  const singleImage=images.length<2;
  $('next-image').disabled=singleImage;
  $('next-image').hidden=singleImage;
  $('picture-options').hidden=singleImage;
  $('image-status').hidden=singleImage;
  for(const choice of $('picture-comparison-grid').children) {
    choice.setAttribute('aria-pressed',String(choice.dataset.imageId===currentImage.id));
  }
  $('image-status').textContent=`Imagem ${images.findIndex(image=>image.id===currentImage.id)+1} de ${images.length}.`;
}
function changeVisual(id) {
  if(saving) {$('presentation-select').value=currentImage.id;return;}
  const next=presentationsFor(word).find(image=>image.id===id);
  if(!next || next.id===currentImage.id) return;
  stop();currentImage=next;rememberIllustration(word.id, next.id);renderPicture();
  if(completed) {reset();announce('Outra imagem escolhida. Uma nova rodada está disponível.');return;}
  roundVisualIds=changeRoundVisual(roundVisualIds,id,roundStarted);
  renderAdvice();
  announce(roundStarted?'Imagem alterada. Sua rodada e as letras foram preservadas; a troca será identificada no registro.':'Imagem escolhida. Explore quando quiser.');
}
function acceptSuggestion(suggestion) {
  if(saving) return;
  if (suggestion.action === 'new_image') {
    changeVisual(suggestion.imageId);
    $('task-title').focus();
    return;
  }
  if (suggestion.action === 'try_memory') {
    mode = 'memory';
    document.querySelector('input[name="mode"][value="memory"]').checked = true;
    reset();
    $('task-title').focus();
    return;
  }
  if(typeof suggestion.lowercase==='boolean') changeSettings({lowercase:suggestion.lowercase});
  activity=suggestion.activity;document.querySelector(`input[name="activity"][value="${activity}"]`).checked=true;
  navigation?.activity();chooseWord(suggestion.wordId,{mode:suggestion.mode,imageId:suggestion.imageId});$('task-title').focus();
}
function renderReviews() {
  if(!word) return;
  const overview=reviewOverview({catalog,events:state.events,today:localDay(),settings:state.settings,rules});
  $('review-list').replaceChildren();
  const updateStatus=message=>{if($('review-status').textContent!==message)$('review-status').textContent=message;};
  if(!overview.enabled){updateStatus('Personalização desligada. Não há lista personalizada de revisitas; todas as palavras continuam disponíveis.');return;}
  const unknown=overview.entries.filter(item=>item.status==='undated').length;
  const checkDates=overview.entries.filter(item=>['check_clock','check_date'].includes(item.status)).length;
  const recent=overview.entries.filter(item=>item.status==='recent').length;
  let message=`Tema ${catalog.theme.label}. Intervalo escolhido: ${overview.interval} dias. Opções com intervalo atingido: ${overview.available.length}. Atividades com registro datado mais recente: ${recent}. Sem data para calcular intervalo: ${unknown}. Com data a conferir: ${checkDates}. Apenas atividades com conclusões registradas entram nesta lista. Todas as escolhas são opcionais.`;
  if(!overview.entries.length)message+=' Ainda não há conclusões registradas neste tema; falta de registro não é dificuldade.';
  if(checkDates)message+=' Há datas que não podem ser comparadas com hoje. Confira a data do dispositivo; não foram usadas para indicar revisita.';
  updateStatus(message);
  for(const item of overview.available.slice(0,5)) {
    const row=document.createElement('li');
    const label=document.createElement('p');label.textContent=`${item.text} — ${ACTIVITIES[item.activity]}. Último registro datado: ${item.lastDay}; ${item.daysSince} dias desde essa data. ${item.independent} conclusões sem pistas e ${item.assisted} com apoio.${item.undated?` Outros ${item.undated} registros não têm data válida.`:''}`;
    const visit=button(`Revisitar ${item.text}: ${ACTIVITIES[item.activity]}`,()=>acceptSuggestion({wordId:item.wordId,activity:item.activity,mode:'model'}),'soft');
    visit.dataset.wordId=item.wordId;visit.dataset.activity=item.activity;row.append(label,visit);$('review-list').append(row);
  }
}
function renderEvidence() {
  if(!word) return;
  renderReviews();
  $('evidence-word').textContent=word.text;
  $('skill-evidence').replaceChildren();
  for(const type of Object.keys(ACTIVITIES)) {
    const facts=evidenceFor(state.events,word.id,type);
    const li=document.createElement('li');li.dataset.activity=type;
    const label=facts.status==='no_evidence'?'Sem registro':facts.status==='observed_independent'?'Há conclusão sem pistas':'Explorada com apoio';
    li.textContent=`${ACTIVITIES[type]}: ${label}.`;
    if(facts.completions) li.textContent+=` ${facts.completions} ${facts.completions===1?'conclusão':'conclusões'}; ${facts.independent} sem pistas e ${facts.assisted} com apoio; ${facts.withHints} com pista solicitada${facts.unknownHints?`; ${facts.unknownHints} sem informação sobre pistas`:""}. ${facts.sessions} ${facts.sessions===1?'sessão':'sessões'}, ${facts.days.length} ${facts.days.length===1?'dia local':'dias locais'} com data, ${facts.presentations.length} ${facts.presentations.length===1?'apresentação registrada':'apresentações registradas'}.${facts.undated?` ${facts.undated} ${facts.undated===1?'registro':'registros'} sem data.`:''}`;
    $('skill-evidence').append(li);
  }
  const visuals=visualEvidence(state.events,word);
  $('visual-evidence').replaceChildren();
  for(const row of visuals.rows) {
    const li=document.createElement('li');li.dataset.imageId=row.id;
    li.textContent=`${row.label}: ${row.completions} ${row.completions===1?'conclusão':'conclusões'} em atividades com esta imagem na rodada; ${row.independent} sem pistas e ${row.assisted} com apoio.`;
    $('visual-evidence').append(li);
  }
  $('visual-evidence-note').textContent=`${visuals.mixed} ${visuals.mixed===1?'rodada':'rodadas'} com troca de imagem durante as interações; ${visuals.unknown} ${visuals.unknown===1?'registro':'registros'} sem identificação da imagem. Esses registros não comprovam reconhecimento ou generalização.`;

}
function renderAdvice() {
  if(!word) return;
  renderReviews();
  $('adaptive-suggestions').replaceChildren();
  const disabled=state.settings.adapt===false;
  $('ignore-advice').hidden=disabled || !storageOK || adviceDismissed;
  $('adaptive-status').textContent=disabled?'Personalização desligada. Todas as atividades continuam disponíveis.':!storageOK?'Histórico indisponível. Escolha a atividade e o apoio que preferir.':adviceDismissed?'Tudo bem. Continue por aqui; nenhuma escolha foi bloqueada.':'Você pode aceitar uma sugestão ou continuar na atividade atual.';
  if(disabled || !storageOK || adviceDismissed) return;
  const suggestions=recommendActivities({catalog,events:state.events,wordId:word.id,activity,settings:state.settings,rules,today:localDay(),sessionId,imageId:currentImage.id});
  for(const suggestion of suggestions) {
    const card=document.createElement('article');card.className='advice-card';
    const title=document.createElement('h4');title.textContent=suggestion.label;
    const why=document.createElement('p');why.textContent=suggestion.reason;
    const accept=button('Experimentar',()=>{
      acceptSuggestion(suggestion);
    },'soft');
    if(suggestion.imageId) accept.dataset.imageId=suggestion.imageId;
    accept.dataset.action=suggestion.action;accept.dataset.wordId=suggestion.wordId;accept.dataset.activity=suggestion.activity;
    accept.setAttribute('aria-label',`${suggestion.label}: experimentar`);
    card.append(title,why,accept);$('adaptive-suggestions').append(card);
  }
}
function newLearningRound() {
  return {roundId: crypto.randomUUID(), expectedGeneration: state.learningGeneration ?? 0};
}
async function saveLearningRound(kind, event, round) {
  const field = kind === 'word' ? 'events' : 'phraseEvents';
  await settingsQueue;
  const result = await store.append({kind, event, ...round});
  if (result.status === 'unavailable') {
    storageOK = false;
    state[field] = [...state[field], {...event, roundId: round.roundId}].slice(-200);
  } else {
    const saved = result.state;
    Object.assign(state, {
      learningGeneration: saved.learningGeneration,
      events: saved.events,
      phraseEvents: saved.phraseEvents,
    });
    storageOK = true;
  }
  return result.status;
}
function reset() {
  wordRound = newLearningRound();
  stop(); drag?.cancel(); completed=false; matchChoice=null; showAnswer=false; activeSlot=null;
  usedSupport=activity==='build' && mode==='model';
  hintUsed=false;audioRequested=false;roundStarted=false;roundVisualIds=[currentImage.id];roundPresentation=state.settings.lowercase?'lower':'upper';adviceDismissed=false;
  const next=lettersRound(word.text,activity,round);
  bank=next.bank; selected=next.slots; locked=next.locked;
  $('repeat').hidden=true; $('check').disabled=false; $('hint').disabled=false;
  $('task-title').textContent = activity==='build' ? 'Vamos juntar as letras?' : activity==='missing' ? 'Qual letra está faltando?' : 'Qual palavra combina com a imagem?';
  $('task-instructions').textContent = activity==='build' ? 'Toque ou arraste as letras. Para retirar uma, toque nela na palavra.' : activity==='missing' ? 'Toque em uma letra ou arraste-a até o espaço vazio.' : 'Observe a imagem e escolha uma palavra. Depois, clique em Conferir palavra.';
  $('support-controls').hidden=activity!=='build';
  $('word-audio-status').textContent='';
  renderModel();renderLetters();renderAdvice();renderEvidence();announce('Escolha quando quiser. Você pode pedir uma pista.');
}
function renderModel() {
  const visible=activity==='build' ? mode==='model' : showAnswer;
  $('word-model').classList.toggle('masked',!visible);
  $('word-model').textContent=visible ? text(word.text) : activity==='build' ? 'O modelo está guardado. Você pode pedir uma pista.' : 'Observe a imagem. Peça uma pista quando quiser.';
}
function putLetter(key,index,focus=true,preventScroll=false) {
  if(completed || saving || activity==='match') return;
  const next=placeLetter(selected,bank,key,index,locked);
  if(next===selected) return;
  roundStarted=true;selected=next;activeSlot=null;renderLetters();
  announce(`Letra ${text(selected[index].value)} na posição ${index+1}.`);
  if(focus) ($('letter-bank').querySelector('button:not(:disabled)') || $('check')).focus({preventScroll});
}
function renderLetters() {
  drag?.cancel();
  $('slots').replaceChildren();$('letter-bank').replaceChildren();$('match-options').replaceChildren();
  $('letter-play').hidden=activity==='match';$('match-options').hidden=activity!=='match';
  if(activity==='match') {
    for(const option of associationChoices(catalog,word.id,round)) {
      const node=button(text(option.text),()=>{
        if(completed || saving) return;
        roundStarted=true;matchChoice=option.id;renderLetters();
        [...$('match-options').children].find(n=>n.dataset.wordId===option.id)?.focus();
      },'word-choice');
      node.dataset.wordId=option.id;node.setAttribute('aria-pressed',String(matchChoice===option.id));node.disabled=completed;
      $('match-options').append(node);
    }
    return;
  }
  const nextSlot = activity === 'missing'
    ? locked.findIndex(value => !value)
    : activeSlot ?? selected.findIndex(entry => !entry);
  Array.from(word.text).forEach((_,index)=>{
    const entry=selected[index];
    const node=button(entry?text(entry.value):'·',event=>{
      const preventScroll = event.detail > 0 || !event.isTrusted;
      if(completed || saving || locked[index]) return;
      roundStarted=true;
      if(entry) {selected[index]=null;activeSlot=index;renderLetters();$('slots').children[index].focus({preventScroll});}
      else {activeSlot=index;renderLetters();$('letter-bank').querySelector('button:not(:disabled)')?.focus({preventScroll});}
    },'slot');
    node.dataset.slot=String(index);
    node.setAttribute('aria-label',`Posição ${index+1}: ${entry?text(entry.value):'vazia'}. ${locked[index]?'Já preenchida':entry?'Retirar letra':'Escolher espaço'}`);
    node.disabled=completed || locked[index];node.classList.toggle('fixed',locked[index]);node.classList.toggle('chosen-slot',activeSlot===index);
    node.classList.toggle('next-slot',!completed && !entry && nextSlot===index);
    if(entry && !node.disabled) {node.dataset.letterKey=entry.key;node.draggable=true;}
    $('slots').append(node);
  });
  bank.forEach(entry=>{
    const node=button(text(entry.value),event=>{
      putLetter(entry.key,nextSlot,true,event.detail > 0 || !event.isTrusted);
    },'tile');
    node.dataset.tile=entry.key;node.dataset.letterKey=entry.key;node.setAttribute('aria-label',`Adicionar ${text(entry.value)}`);
    node.disabled=completed || selected.some(item=>item?.key===entry.key);node.draggable=!node.disabled;
    $('letter-bank').append(node);
  });
}

function readWord() {
  speak(word.text, $('volume').value, message => {
    $('word-audio-status').textContent = message;
    $('audio-status').textContent = message;
  }, `/assets/audio/${word.id}.mp3`);
}
async function check() {
  if (completed || saving) return;
  roundStarted=true;
  if (!(activity==='match' ? matchChoice===word.id : selected.every(Boolean) && matchesWord(selected.map(e=>e.value),word.text))) {
    announce('Podemos continuar explorando. Você pode retirar letras ou pedir uma pista.'); return;
  }
  completed = true; saving = true; $('check').disabled = true; $('hint').disabled = true; renderLetters();
  // Start within the confirmation click, before asynchronous storage work.
  if (state.settings.onSuccessAudio !== false && Number($('volume').value) > 0) readWord();
  const event = completion(word.id, sessionId, usedSupport, activity, {day:localDay(),contextId:`${activity}:${roundPresentation}:${roundVisualIds.length>1?'image-mixed':currentImage.id}${activity==='missing'?':gap-'+locked.findIndex(value=>!value):''}`,visualIds:roundVisualIds,hintUsed,modelUsed:activity==='build' && mode==='model',audioRequested});
  let status;
  try {status = await saveLearningRound('word', event, wordRound);}
  finally {saving = false;}
  const feedback = {
    unavailable: ' O registro não pôde ser salvo neste dispositivo.',
    stale_generation: ' Os registros foram apagados em outra aba. Repita para iniciar uma nova rodada.',
  };
  announce(`Você ${activity==='match'?'associou':activity==='missing'?'completou':'construiu'} ${word.text}! Pode repetir ou explorar outra palavra.${feedback[status] ?? ' Registro salvo neste navegador.'}`);
  $('repeat').hidden = false; summary(); recommendation();renderRelated();renderAdvice();
}
function hint() {
  if(completed || saving) return;
  roundStarted=true;usedSupport=true;hintUsed=true;
  if(activity==='match') {showAnswer=true;renderModel();announce('Pista: a palavra apareceu junto da imagem. Escolha a palavra correspondente.');return;}
  const target=Array.from(word.text);
  if(activity==='missing') {
    const index=locked.findIndex(value=>!value);
    const entry=bank.find(value=>value.value===target[index]);
    putLetter(entry.key,index,false);announce(`Pista: a letra que falta é ${target[index]}.`);return;
  }
  let prefix=0;
  while(prefix<selected.length && selected[prefix]?.value===target[prefix]) prefix++;
  if(prefix<target.length) {
    selected=selected.map((entry,index)=>index<prefix?entry:null);
    const entry=bank.find(e=>e.value===target[prefix] && !selected.some(value=>value?.key===e.key));
    putLetter(entry.key,prefix,false);
  }
  announce(`Pista: a posição ${Math.min(prefix+1,target.length)} tem a letra ${target[Math.min(prefix,target.length-1)]}.`);
}

function alphabet() {
  for (const value of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const node = button('', () => {letter = value; renderAlphabet();});
    const upper = document.createElement('span'); upper.textContent = value;
    const lower = document.createElement('small'); lower.textContent = ` ${value.toLowerCase()}`;
    node.append(upper,lower); node.dataset.letter = value; node.setAttribute('aria-label', `${value} ${value.toLowerCase()}, maiúscula e minúscula`); $('letters').append(node);
  }
  renderAlphabet();
}
function renderAlphabet() {
  $('selected-letter').textContent = `${letter} ${letter.toLowerCase()}`;
  const found = catalog.words.filter(w => w.text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(letter));
  $('letter-example').textContent = found.length ? `${letter} aparece em ${found.map(w => w.text).join(', ')}.` : `A letra ${letter} ainda não aparece nas palavras deste tema. Você pode explorá-la livremente.`;
  for (const node of $('letters').children) node.setAttribute('aria-pressed', String(node.dataset.letter === letter));
}
function prepareOffline() {
  const status = $('offline-status');
  const retry = $('offline-retry');
  const worker = navigator.serviceWorker;
  const ready = () => {
    retry.hidden = true;
    status.textContent = 'Atividades essenciais disponíveis offline neste navegador. Os áudios do catálogo estão incluídos.';
  };
  const failed = () => {
    if (worker?.controller) return;
    status.textContent = 'Não foi possível preparar o uso offline. Você pode continuar online.';
    retry.hidden = !worker;
  };
  if (!worker) {failed(); return;}
  if (worker.controller) ready();
  else status.textContent = 'Preparando as atividades para uso offline…';
  worker.addEventListener('controllerchange', () => {if (worker.controller) ready();});
  worker.register('/sw.js').then(registration => {
    const watch = () => {
      const installing = registration.installing;
      if (!installing) {
        if (!registration.active && !registration.waiting) failed();
        return;
      }
      const check = () => {if (installing.state === 'redundant') failed();};
      installing.addEventListener('statechange', check);
      check();
    };
    registration.addEventListener('updatefound', watch);
    watch();
  }).catch(failed);
}
async function boot() {
  try {
    const responses = await Promise.all(['/api/v1/catalog','/api/v1/rules','/phrases/catalog.json','/phrases/continuations.json'].map(url => fetch(url, {signal: AbortSignal.timeout(15000)})));
    if (responses.some(response => !response.ok)) throw new Error('Catálogo indisponível');
    const loaded = await Promise.all(responses.map(response => response.json()));
    if (loaded[0]?.version !== 5 || loaded[1]?.version !== 1) {
      throw new Error('Catálogo incompatível');
    }
    [fullCatalog, rules] = loaded;
    catalog=fullCatalog;
    try {state = await store.load();} catch {storageOK = false; state.settings = {adapt:true};}
    for(const theme of fullCatalog.themes) $('theme').add(new Option(theme.label,theme.id));
    $('theme').addEventListener('change',()=>chooseTheme($('theme').value,true));
    $('word').addEventListener('change', event => chooseWord(event.target.value));
    $('word-search-form').addEventListener('submit',searchWord);
    $('word-search-input').addEventListener('input',clearWordSearch);
    for (const id of ['related-direct-only','related-new-only']) $(id).addEventListener('change',renderRelated);
    $('picture-comparison').addEventListener('toggle',renderPictureComparison);
    $('presentation-select').addEventListener('change',()=>changeVisual($('presentation-select').value));
    $('next-image').addEventListener('click',()=>{
      const images=presentationsFor(word);const index=images.findIndex(image=>image.id===currentImage.id);
      changeVisual(images[(index+1)%images.length].id);
    });
    for(const input of document.querySelectorAll('input[name="activity"]')) input.addEventListener('change',()=>{
      if(saving) {document.querySelector(`input[name="activity"][value="${activity}"]`).checked=true;return;}
      activity=input.value;round=0;reset();
    });
    drag=letterDrag($('atividade'),{
      canDrop:index=>activity!=='match' && !completed && !saving && index>=0 && index<selected.length && !locked[index],
      drop:(key,index)=>putLetter(key,index,false)
    });
    $('check').addEventListener('click', check); $('hint').addEventListener('click', hint);
    $('clear').addEventListener('click', () => {if (!saving) reset();}); $('repeat').addEventListener('click', () => {if (saving) return; round++; reset(); ($('letter-bank').querySelector('button:not(:disabled)') || $('match-options').querySelector('button'))?.focus();});
    for (const input of document.querySelectorAll('input[name="mode"]')) input.addEventListener('change', () => {if (saving) {document.querySelector(`input[name="mode"][value="${mode}"]`).checked = true; return;} mode = input.value; reset();});
    $('next-word').addEventListener('click',()=>{
      if(saving) return;
      const index=catalog.words.findIndex(item=>item.id===word.id);
      chooseWord(catalog.words[(index+1)%catalog.words.length].id);
      announce(`Próxima palavra: ${word.text}. Você pode explorar no seu tempo.`);
    });
    $('listen').addEventListener('click', () => {if(!completed) {roundStarted=true;audioRequested=true;if(activity!=='build') usedSupport=true;}readWord();});
    $('listen-letter').addEventListener('click', () => speak(letter, $('volume').value, message => { $('letter-audio-status').textContent = message; $('audio-status').textContent = message; }, `/assets/audio/letra-${letter.toLowerCase()}.mp3`));
    $('stop-sound').addEventListener('click', () => {stop(); $('word-audio-status').textContent = 'Áudio interrompido.';});
    $('ignore-advice').addEventListener('click',()=>{adviceDismissed=true;renderAdvice();$('task-title').focus();});
    for(const [id,key] of [['category-interest','categoryInterest'],['exploration-goal','exploration'],['preferred-activity','preferredActivity']]) $(id).addEventListener('change',()=>{adviceDismissed=false;changeSettings({[key]:$(id).value});});
    $('review-days').addEventListener('change',()=>{if(!$('review-days').checkValidity()) {$('review-days').reportValidity();return;}adviceDismissed=false;changeSettings({reviewAfterDays:Number($('review-days').value)});});
    $('on-success-audio').addEventListener('change', () => changeSettings({onSuccessAudio:$('on-success-audio').checked}));
    $('volume').addEventListener('change', () => changeSettings({volume:Number($('volume').value)}));
    for (const id of ['reduced','dark','lowercase','adapt']) $(id).addEventListener('change', () => changeSettings({[id]:$(id).checked}));
    $('threshold').addEventListener('change', () => {
      if (!$('threshold').checkValidity()) {$('threshold').reportValidity(); return;}
      changeSettings({minIndependentSessions:Number($('threshold').value)});
    });
    let deletions;
    try { deletions = new BroadcastChannel('pequenas-girafas-deletions'); }
    catch { /* A leitura local também verifica exclusões sem este canal. */ }
    let latestDeletion = state.learningGeneration ?? 0;
    async function refreshAfterDeletion(generation) {
      if (generation !== latestDeletion) return;
      if (saving) {
        setTimeout(() => refreshAfterDeletion(generation), 50);
        return;
      }
      await settingsQueue;
      let current, persisted = true;
      try {current = await store.load();}
      catch {persisted = false; current = {...store.emptyState(), learningGeneration: generation};}
      if (generation !== latestDeletion) return;
      if (saving) {
        setTimeout(() => refreshAfterDeletion(generation), 50);
        return;
      }
      state = current;
      storageOK = persisted;
      clearIllustrationRotation();
      phraseView?.reset();
      storyView?.reset(current.storyLibrary,current.activeStoryId);
      storyImport?.reset();
      applySettings();
      chooseTheme(current.settings.themeId || 'fundo-do-mar');
      $('delete-confirm').hidden = true;
      $('data-feedback').textContent = 'Registros, histórias e preferências apagados em outra aba.';
    }
    function noticeDeletion(data) {
      if (!Number.isSafeInteger(data) || data <= latestDeletion) return;
      latestDeletion = data;
      report?.invalidate('Os registros foram apagados em outra aba. Gere uma nova prévia antes de imprimir.');
      void refreshAfterDeletion(data);
    }
    deletions?.addEventListener('message', ({data}) => noticeDeletion(data));
    async function checkDeletion() {
      if (document.hidden) return;
      try { noticeDeletion((await store.load()).learningGeneration); }
      catch { /* Cada download exige uma nova leitura bem-sucedida. */ }
    }
    window.addEventListener('pageshow', checkDeletion);
    window.addEventListener('focus', checkDeletion);
    document.addEventListener('visibilitychange', checkDeletion);

    async function readForDownload() {
      const generation = latestDeletion;
      await settingsQueue;
      const saved = await store.load();
      noticeDeletion(saved.learningGeneration);
      if (saving || generation !== latestDeletion || saved.learningGeneration !== generation ||
          state.learningGeneration !== generation) {
        throw new Error('Os registros mudaram.');
      }
      return saved;
    }
    $('adult-privacy').addEventListener('toggle', () => {
      if (!$('adult-privacy').open) $('delete-confirm').hidden = true;
    });
    $('delete').addEventListener('click', () => {$('delete-confirm').hidden = false; $('confirm-delete').focus();});
    $('cancel-delete').addEventListener('click', () => {$('delete-confirm').hidden = true; $('delete').focus();});
    $('confirm-delete').addEventListener('click', async () => {
      if (saving) return; saving = true; stop();
      try {await settingsQueue; state = await store.erase(); latestDeletion = state.learningGeneration; deletions?.postMessage(latestDeletion); clearIllustrationRotation(); phraseView?.reset();storyView?.reset();storyImport?.reset(); saving = false; storageOK = true; applySettings(); chooseTheme('fundo-do-mar'); summary(); $('data-feedback').textContent = 'Registros, histórias e preferências apagados deste navegador.'; $('delete-confirm').hidden = true; $('delete').focus();}
      catch {$('data-feedback').textContent = 'Não foi possível apagar os registros. Tente novamente ou limpe os dados deste site nas configurações do navegador.';}
      finally {saving = false;}
    });
    $('export').addEventListener('click', async () => {
      if(saving){$('data-feedback').textContent='Aguarde a conclusão do registro antes de baixar a cópia.';return;}
      try {
        const saved = await readForDownload();
        const importable = downloadBackup(saved,'pequenas-girafas-copia-local.json');
        if (!importable) {
          $('data-feedback').textContent = 'Cópia completa solicitada. Ela excede o limite de importação. Para transferir os livros, baixe cada um separadamente no aparelho de origem.';
          return;
        }
      } catch {
        $('data-feedback').textContent = 'Cópia cancelada. Não foi possível confirmar os registros atuais. Confira os dados e tente novamente.';
        return;
      }
      $('data-feedback').textContent = 'Cópia solicitada. O arquivo contém registros locais. Guarde-o com cuidado. Você pode usar o arquivo para importar livros na área de responsáveis.';
    });
    phraseCatalog=phraseEntries(loaded[2],loaded[3]);
    phraseView=setupPhrases({catalog:fullCatalog,phrases:loaded[2],continuations:loaded[3],events:()=>state.phraseEvents||[],isBusy:()=>saving,newLearningRound,useInStory:(text,phraseId)=>{
      const feedback=storyView.preparePhrase(text,phraseId);
      if(feedback)return feedback;
      $('nav-historias').click();
      $('story-scene').focus();
    },recordCompletion:async (event, round)=>{
      saving = true;
      try {return await saveLearningRound('phrase', event, round);}
      finally {saving = false; summary();}
    },settings:()=>({...state.settings,volume:state.settings.volume??0.7})});
    storyView=setupStories({readForDownload,catalog:fullCatalog,entries:phraseCatalog,initialLibrary:state.storyLibrary,initialId:state.activeStoryId,settings:()=>({...state.settings,volume:state.settings.volume??0.7}),isBusy:()=>saving,saveDraft:async (draft,id,title,expectedStory=null)=>{
      const generation = state.learningGeneration ?? 0;
      saving=true;
      let library=null;
      try{
        await settingsQueue;
        const stored=await store.saveStory(draft,id,title,generation,expectedStory);
        const {storyDraft,storyLibrary,activeStoryId}=stored;
        Object.assign(state,{storyDraft,storyLibrary,activeStoryId});
        library=storyLibrary;
      }
      catch(error){
        if(error.name==='StoryConflict')throw error;
        storageOK=false;
      }
      finally{saving=false;}summary();return library;
    }});
    storyImport=setupStoryImport({config:storyConfig(fullCatalog,phraseCatalog),importBooks:async books=>{
      if(saving)throw new Error('Aguarde a operação em andamento antes de importar.');
      const generation = state.learningGeneration ?? 0;
      saving=true;
      try{
        await settingsQueue;
        const {state:stored,added}=await store.importStories(books,generation);
        state.storyLibrary=stored.storyLibrary;
        storyView.replaceLibrary(stored.storyLibrary);
        return added;
      }catch{
        throw new Error('Não foi possível salvar os livros neste dispositivo. Tente novamente.');
      }finally{saving=false;}
    }});
    report=setupReport({catalog:fullCatalog,phraseEntries:phraseCatalog,stopAudio:stop,readSnapshot:async()=>{
      await settingsQueue;
      if(saving) throw new Error('Aguarde a conclusão da atividade ou da exclusão antes de gerar o relatório.');
      const previousGeneration = (state.learningGeneration ?? 0) < latestDeletion;
      if(storageOK || previousGeneration || state.learningGeneration !== undefined){
        try {const saved=await store.load();if(saving)throw new Error('Aguarde a conclusão da atividade.');return {events:saved.events,phraseEvents:saved.phraseEvents,generation:saved.learningGeneration,persisted:true};}
        catch {throw new Error('Não foi possível conferir os registros salvos. Tente novamente.');}
      }
      return {events:structuredClone(state.events),phraseEvents:structuredClone(state.phraseEvents||[]),generation:state.learningGeneration??0,persisted:false};
    }});
    applySettings(); alphabet(); chooseTheme(state.settings.themeId || 'fundo-do-mar'); summary(); $('experience').hidden = false; $('boot').hidden = true; navigation=setupAreas({stopAudio:storyView.stopReading,clearImport:storyImport.reset});
    $('offline-retry').addEventListener('click', () => location.reload());
    prepareOffline();
  } catch {
    $('boot').textContent = 'Não foi possível preparar as atividades. Confira a conexão e tente novamente.';
    $('boot').append(button('Tentar novamente', () => location.reload(), 'soft'));
  }
}
window.addEventListener('pagehide', () => (storyView?.stopReading ?? stop)());
boot();
