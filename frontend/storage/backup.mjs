export const BACKUP_VERSION = 7;
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_BOOKS = 200;

const pick = (value, keys) => Object.fromEntries(keys.filter(key => value && Object.hasOwn(value,key)).map(key => [key,value[key]]));
const scalarPick = (value, keys) => Object.fromEntries(Object.entries(pick(value,keys)).filter(([,value])=>value===null || ['string','number','boolean'].includes(typeof value)));
const point = value => Array.isArray(value) && value.length===2 && value.every(Number.isInteger);
const wordFields = ['wordId','sessionId','support','outcome','activity','day','contextId','hintUsed','modelUsed','audioRequested'];
const phraseFields = ['phraseId','exampleId','themeId','outcome','day','modelUsed','hintUsed','audioRequested'];
const settingFields = ['adapt','reduced','dark','lowercase','volume','onSuccessAudio','minIndependentSessions','categoryInterest','exploration','preferredActivity','reviewAfterDays','themeId'];
function cleanStory(draft) {
  if (!draft || !Array.isArray(draft.pages)) return draft === null ? null : undefined;
  return {...scalarPick(draft,['version','coverPage']),pages:draft.pages.map(page => ({
    ...scalarPick(page,['characterId','sceneId','phraseId','freePhrase']),
    ...(Array.isArray(page?.art) ? {art:page.art.flatMap(mark=>mark?.kind==='figure' && point(mark.at)
      ? [{...scalarPick(mark,['kind','id']),at:[...mark.at]}]
      : mark?.kind==='stroke' && Array.isArray(mark.points)
        ? [{...scalarPick(mark,['kind','color']),points:mark.points.filter(point).map(p=>[...p])}] : [])} : {})
  }))};
}

export function serializeBackup(data) {
  const backup = {...pick(data,['events','phraseEvents','settings','storyDraft','storyLibrary']),...scalarPick(data,['activeStoryId'])};
  for (const field of ['events','phraseEvents','storyLibrary']) if (!Array.isArray(backup[field])) delete backup[field];
  if (Array.isArray(backup.events)) backup.events=backup.events.map(event=>({...scalarPick(event,wordFields),...(Array.isArray(event?.visualIds)?{visualIds:event.visualIds.filter(value=>typeof value==='string')}: {})}));
  if (Array.isArray(backup.phraseEvents)) backup.phraseEvents=backup.phraseEvents.map(event=>scalarPick(event,phraseFields));
  if (backup.settings) backup.settings=scalarPick(backup.settings,settingFields);
  if (Object.hasOwn(backup,'storyDraft')) backup.storyDraft=cleanStory(backup.storyDraft);
  if (Array.isArray(backup.storyLibrary)) backup.storyLibrary=backup.storyLibrary.map(book=>({...scalarPick(book,['id','title']),draft:cleanStory(book.draft)}));
  return JSON.stringify({...backup, schemaVersion: BACKUP_VERSION});
}

export function downloadBackup(data, filename) {
  const content = serializeBackup(data);
  const file = new Blob([content], {type:'application/json'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return file.size <= MAX_IMPORT_BYTES && (data.storyLibrary?.length ?? 0) <= MAX_IMPORT_BOOKS;
}
