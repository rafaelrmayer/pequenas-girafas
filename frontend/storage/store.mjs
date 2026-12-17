const NAME = 'pequenas-girafas-v1';
export const emptyState = () => ({learningGeneration: 0, events: [], phraseEvents: [], storyDraft: null, storyLibrary: [], activeStoryId: null, settings: {adapt: true, reduced: false, dark: false, lowercase: false, volume: 0.7, onSuccessAudio: true, minIndependentSessions: 2, categoryInterest: 'all', exploration: 'balanced', preferredActivity: 'any', reviewAfterDays: 7}});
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
    req.onsuccess = () => { const value = withStoryLibrary(req.result || emptyState()); resolve({...emptyState(), ...value, settings: {...emptyState().settings, ...value.settings}}); };
    req.onerror = () => reject(req.error);
  });
}
export async function mutate(update, expectedGeneration) {
  const database = await open();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('local', 'readwrite');
    const store = tx.objectStore('local');
    const req = store.get('state');
    let next;
    let updateError;
    req.onsuccess = () => {
      const current = {...emptyState(), ...withStoryLibrary(req.result || emptyState())};
      try {
        if (expectedGeneration !== undefined && current.learningGeneration !== expectedGeneration) {
          throw new Error('Os registros foram apagados em outra aba');
        }
        next = update(current);
        if (next === current) return;
        next = {
          ...next,
          events: next.events.slice(-200),
          phraseEvents: (next.phraseEvents || []).slice(-200),
        };
        store.put(next, 'state');
      } catch (error) {
        updateError = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(next);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(updateError || tx.error || new Error('Registro não salvo'));
  });
}
export function record(event) { return mutate(state => ({...state, events: [...state.events, event]})); }
export function recordPhrase(event) { return mutate(state => ({...state, phraseEvents: [...(state.phraseEvents || []), event]})); }
export async function append({kind, roundId, event, expectedGeneration}) {
  const field = {word: 'events', phrase: 'phraseEvents'}[kind];
  if (!['events', 'phraseEvents'].includes(field) || typeof roundId !== 'string' || !roundId ||
      !Number.isSafeInteger(expectedGeneration) || expectedGeneration < 0 ||
      event?.outcome !== 'completed' || typeof event[kind === 'word' ? 'wordId' : 'phraseId'] !== 'string') {
    throw new TypeError('Registro de conclusão inválido');
  }

  let status = 'saved';
  try {
    const state = await mutate(current => {
      if (current.learningGeneration !== expectedGeneration) {
        status = 'stale_generation';
        return current;
      }
      if (current[field].some(entry => entry.roundId === roundId)) {
        status = 'duplicate';
        return current;
      }
      return {...current, [field]: [...current[field], {...event, roundId}]};
    });
    return {status, state};
  } catch {
    return {status: 'unavailable'};
  }
}
export function saveStory(draft, id = 'legacy', title = 'Minha primeira história', expectedGeneration, expectedStory) {
  const saved = structuredClone(draft);
  return mutate(state => {
    // Compare and write in the same IndexedDB transaction, per book.
    const current = state.storyLibrary.find(story => story.id === id) ?? null;
    if (expectedStory !== undefined && JSON.stringify(current) !== JSON.stringify(expectedStory)) {
      throw new DOMException('A história mudou em outra aba.', 'StoryConflict');
    }
    return {
      ...state, storyDraft: saved, activeStoryId: id,
      storyLibrary: [{id, title, draft: saved}, ...state.storyLibrary.filter(story => story.id !== id)]
    };
  }, expectedGeneration);
}
export async function importStories(books, expectedGeneration) {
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
  }, expectedGeneration);
  return {state,added};
}
export function settings(patch, expectedGeneration) { return mutate(state => ({...state, settings: {...state.settings, ...patch}}), expectedGeneration); }
export function erase() { return mutate(state => ({...emptyState(), learningGeneration: state.learningGeneration + 1})); }
