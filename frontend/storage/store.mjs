const NAME = 'pequenas-girafas-v1';
const defaults = () => ({events: [], phraseEvents: [], storyDraft: null, storyLibrary: [], activeStoryId: null, settings: {adapt: true, reduced: false, dark: false, lowercase: false, volume: 0.7, onSuccessAudio: true, minIndependentSessions: 2, categoryInterest: 'all', exploration: 'balanced', preferredActivity: 'any', reviewAfterDays: 7}});
function withStoryLibrary(state) {
  if (Array.isArray(state.storyLibrary)) return state;
  const story = state.storyDraft;
  return {...state, activeStoryId: story ? 'legacy' : null,
    storyLibrary: story ? [{id: 'legacy', title: 'Minha primeira história', draft: story}] : []};
}
let db;
function open() {
  if (db) return Promise.resolve(db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('local');
    req.onerror = () => reject(new Error('Armazenamento indisponível'));
    req.onblocked = () => reject(new Error('Feche outras abas para abrir os registros'));
    req.onsuccess = () => { db = req.result; db.onversionchange = () => {db.close(); db = undefined;}; resolve(db); };
  });
}
export async function load() {
  const database = await open();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('local', 'readonly');
    const req = tx.objectStore('local').get('state');
    req.onsuccess = () => { const value = withStoryLibrary(req.result || defaults()); resolve({...defaults(), ...value, settings: {...defaults().settings, ...value.settings}}); };
    req.onerror = () => reject(req.error);
  });
}
export async function mutate(update) {
  const database = await open();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('local', 'readwrite');
    const store = tx.objectStore('local');
    const req = store.get('state');
    let next;
    req.onsuccess = () => { next = update({...defaults(), ...withStoryLibrary(req.result || defaults())}); next.events = next.events.slice(-200); next.phraseEvents = (next.phraseEvents || []).slice(-200); store.put(next, 'state'); };
    tx.oncomplete = () => resolve(next);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Registro não salvo'));
  });
}
export function record(event) { return mutate(state => ({...state, events: [...state.events, event]})); }
export function recordPhrase(event) { return mutate(state => ({...state, phraseEvents: [...(state.phraseEvents || []), event]})); }
export function saveStory(draft, id = 'legacy', title = 'Minha primeira história') {
  const saved = structuredClone(draft);
  return mutate(state => ({
    ...state, storyDraft: saved, activeStoryId: id,
    storyLibrary: [{id, title, draft: saved}, ...state.storyLibrary.filter(story => story.id !== id)]
  }));
}
export async function importStories(books) {
  let added = 0;
  const key = ({title,draft}) => JSON.stringify([title,draft]);
  const state = await mutate(current => {
    const known = new Set(current.storyLibrary.map(key));
    const additions = [];
    for (const book of books) {
      const bookKey = key(book);
      if (known.has(bookKey)) continue;
      known.add(bookKey);
      additions.push({id:crypto.randomUUID(),...book});
    }
    added = additions.length;
    return {...current,storyLibrary:[...current.storyLibrary,...additions]};
  });
  return {state,added};
}
export function settings(patch) { return mutate(state => ({...state, settings: {...state.settings, ...patch}})); }
export function erase() { return mutate(() => defaults()); }
