import {normalizeArt} from './art.mjs';

export const MAX_PAGES=6;
export const MAX_STORY_PHRASE_LENGTH=500;

export function pageNarration(page,config){
 if(page?.freePhrase){
  const text=page.freePhrase;
  const recording=config.dailyPhrases?.find(item=>item.text===text);
  return recording?{text,source:'/assets/audio/'+recording.id+'.mp3'}:{text};
 }
 const phrase=config.phrases.find(item=>item.id===page?.phraseId);
 return phrase?{text:phrase.text+'.',source:'/assets/audio/'+phrase.id+'.mp3'}:null;
}
export function storyConfig(catalog,entries){
 const ids=[...new Set(entries.map(entry=>entry.wordId))];
 return {dailyPhrases:entries.filter(entry=>entry.themeId==='cotidiano'),figures:catalog.words,characters:catalog.words.filter(word=>ids.includes(word.id)),scenes:catalog.words.filter(word=>['mar','praia','ceu','planeta','jardim','arvore'].includes(word.id)),phrases:entries.filter(entry=>entry.wordId),themes:catalog.themes};
}
export function normalizePage(value,config){
 if(!value||!config.characters.some(item=>item.id===value.characterId)||!config.scenes.some(item=>item.id===value.sceneId)||(value.phraseId!==null&&!config.phrases.some(item=>item.id===value.phraseId&&item.wordId===value.characterId)))return null;
 const freePhrase=value.freePhrase;
 if(freePhrase!==undefined&&(value.phraseId!==null||typeof freePhrase!=='string'||!freePhrase.trim()||freePhrase.length>MAX_STORY_PHRASE_LENGTH))return null;
 const art=normalizeArt(value.art,config.figures);
 return {characterId:value.characterId,sceneId:value.sceneId,phraseId:value.phraseId,...(freePhrase?{freePhrase}:{}),...(art.length?{art}:{})};
}
export function normalizeStory(value,config){
 if(!value||value.version!==1||!Array.isArray(value.pages)||value.pages.length>MAX_PAGES)return null;
 const pages=value.pages.map(page=>normalizePage(page,config));
 if(!pages.every(Boolean))return null;
 const coverPage=value.coverPage;
 return {version:1,pages,...(Number.isInteger(coverPage)&&coverPage>=0&&coverPage<pages.length?{coverPage}:{})};
}
export function putPage(pages,value,config,index=null){
 const page=normalizePage(value,config);if(!page)return pages;
 if(index===null)return pages.length<MAX_PAGES?[...pages,page]:pages;
 if(!Number.isInteger(index)||index<0||index>=pages.length)return pages;
 return pages.map((old,i)=>i===index?page:old);
}
export function movePage(pages,index,direction){
 const target=index+direction;if(!Number.isInteger(index)||![-1,1].includes(direction)||index<0||index>=pages.length||target<0||target>=pages.length)return pages;
 const next=[...pages];[next[index],next[target]]=[next[target],next[index]];return next;
}
export function removePage(pages,index){return Number.isInteger(index)&&index>=0&&index<pages.length?pages.filter((_,i)=>i!==index):pages;}

export function duplicatePage(pages,index){
 if(!Number.isInteger(index)||index<0||index>=pages.length||pages.length>=MAX_PAGES)return pages;
 return [...pages.slice(0,index+1),structuredClone(pages[index]),...pages.slice(index+1)];
}

export function suggestNextScenes(pages,config,relations){
 const last=pages.at(-1);
 if(!last||pages.length>=MAX_PAGES)return [];
 const character=config.characters.find(item=>item.id===last.characterId);
 if(!character)return [];
 const related=(a,b)=>relations.some(edge=>(edge.from===a&&edge.to===b)||(edge.from===b&&edge.to===a));
 const unused=(characterId,sceneId)=>!pages.some(page=>page.characterId===characterId&&page.sceneId===sceneId);
 const scenes=config.scenes.filter(scene=>scene.themeId===character.themeId||related(character.id,scene.id)||related(last.sceneId,scene.id));
 const ordered=(items,matches)=>[...items.filter(matches),...items.filter(item=>!matches(item))];
 const sceneIdeas=ordered(scenes.filter(scene=>unused(character.id,scene.id)),
  scene=>related(character.id,scene.id)||related(last.sceneId,scene.id))
  .map(scene=>({characterId:character.id,sceneId:scene.id,kind:'scene'}));
 const companions=config.characters.filter(item=>item.id!==character.id&&item.themeId===character.themeId);
 const characterIdeas=ordered(companions.filter(item=>unused(item.id,last.sceneId)),item=>related(character.id,item.id))
  .map(item=>({characterId:item.id,sceneId:last.sceneId,kind:'character'}));
 const combinedIdeas=companions.flatMap(item=>scenes
  .filter(scene=>scene.id!==last.sceneId&&unused(item.id,scene.id))
  .map(scene=>({characterId:item.id,sceneId:scene.id,kind:'both'})));
 return [sceneIdeas[0],characterIdeas[0],...sceneIdeas.slice(1),...characterIdeas.slice(1),...combinedIdeas].filter(Boolean);
}
