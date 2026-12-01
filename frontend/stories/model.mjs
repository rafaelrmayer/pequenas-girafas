import {normalizeArt} from './art.mjs';

export const MAX_PAGES=6;
export function storyConfig(catalog,entries){
 const ids=[...new Set(entries.map(entry=>entry.wordId))];
 return {figures:catalog.words,characters:catalog.words.filter(word=>ids.includes(word.id)),scenes:catalog.words.filter(word=>['mar','praia','ceu','planeta','jardim','arvore'].includes(word.id)),phrases:entries,themes:catalog.themes};
}
export function normalizePage(value,config){
 if(!value||!config.characters.some(item=>item.id===value.characterId)||!config.scenes.some(item=>item.id===value.sceneId)||(value.phraseId!==null&&!config.phrases.some(item=>item.id===value.phraseId&&item.wordId===value.characterId)))return null;
 const art=normalizeArt(value.art,config.figures);
 return {characterId:value.characterId,sceneId:value.sceneId,phraseId:value.phraseId,...(art.length?{art}:{})};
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
