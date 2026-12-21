import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {serializeBackup} from '../frontend/storage/backup.mjs';
import * as store from '../frontend/storage/store.mjs';

test('transactional local records survive module re-open, cap at 200 and erase completely', async () => {
  await store.erase();
  await Promise.all(Array.from({length:205},(_,i)=>store.record({wordId:'peixe',sessionId:`s${i}`,support:'assisted',outcome:'completed'})));
  const loaded = await store.load();
  assert.equal(loaded.events.length,200);
  assert.equal(new Set(loaded.events.map(e=>e.sessionId)).size,200);
  await Promise.all([store.settings({dark:true}),store.settings({adapt:false})]);
  const reopened = await import('../frontend/storage/store.mjs?reopen=1');
  const persisted = await reopened.load();
  assert.equal(persisted.events.length,200);
  assert.equal(persisted.settings.dark,true);
  assert.equal(persisted.settings.adapt,false);
  await store.erase();
  const cleared = await reopened.load();
  assert.deepEqual(cleared.events,[]);
  assert.equal(cleared.settings.dark,false);
  assert.equal(cleared.settings.adapt,true);
});

test('legacy states gain an independent phrase history without losing words or preferences',async()=>{
 await store.erase();await new Promise((resolve,reject)=>{const request=indexedDB.open('pequenas-girafas-v1',1);request.onsuccess=()=>{const db=request.result,tx=db.transaction('local','readwrite');tx.objectStore('local').put({events:[{wordId:'mar'}],settings:{dark:true}},'state');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};request.onerror=()=>reject(request.error);});
 const before=await store.load();assert.deepEqual(before.phraseEvents,[]);assert.equal(before.events[0].wordId,'mar');assert.equal(before.settings.dark,true);
 await Promise.all(Array.from({length:205},(_,i)=>store.recordPhrase({phraseId:'frase-peixe',serial:i})));
 await Promise.all([store.record({wordId:'lua'}),store.settings({volume:.3})]);
 const reopened=await import('../frontend/storage/store.mjs?phrases-reopen=1');const after=await reopened.load();assert.equal(after.phraseEvents.length,200);assert.equal(new Set(after.phraseEvents.map(e=>e.serial)).size,200);assert.equal(after.events.length,2);assert.equal(after.settings.dark,true);assert.equal(after.settings.volume,.3);
 await store.erase();const erased=await reopened.load();assert.deepEqual(erased.phraseEvents,[]);assert.deepEqual(erased.events,[]);assert.equal(erased.settings.dark,false);
});

test('one story draft survives concurrent updates and erase without replacing learning records',async()=>{
 await store.erase();const draft={version:1,pages:[{characterId:'peixe',sceneId:'mar',phraseId:'frase-peixe'}]};
 await Promise.all([store.saveStory(draft),store.record({wordId:'mar'}),store.recordPhrase({phraseId:'frase-peixe'}),store.settings({dark:true})]);draft.pages=[];
 const reopened=await import('../frontend/storage/store.mjs?story-reopen=1');const state=await reopened.load();assert.equal(state.storyDraft.pages.length,1);assert.equal(state.events.length,1);assert.equal(state.phraseEvents.length,1);assert.equal(state.settings.dark,true);
 await store.erase();assert.equal((await reopened.load()).storyDraft,null);
});

test('story library migrates a legacy draft, saves multiple stories and updates only the selected story',async()=>{
 await store.erase();
 const draft={version:1,pages:[{characterId:'peixe',sceneId:'mar',phraseId:null}]};
 await store.mutate(state=>{
  const {storyLibrary,activeStoryId,...legacy}=state;
  return {...legacy,storyDraft:draft};
 });
 const before=await store.load();
 assert.deepEqual(before.storyLibrary,[{id:'legacy',title:'Minha primeira história',draft}]);
 await Promise.all([
  store.saveStory(draft,'second','Outra aventura'),
  store.saveStory(draft,'third','Terceira aventura')
 ]);
 const updated=await store.saveStory(draft,'second','Aventura revisada');
 assert.equal(updated.activeStoryId,'second');
 assert.deepEqual(updated.storyLibrary.map(item=>item.title),[
  'Aventura revisada','Terceira aventura','Minha primeira história'
 ]);
 assert.deepEqual((await store.erase()).storyLibrary,[]);
});

test('learning completion retries deduplicate across tabs and preserve separate histories', async () => {
  const initial = await store.erase();
  const anotherTab = await import('../frontend/storage/store.mjs?concurrent-learning');
  const word = {
    kind: 'word',
    roundId: 'word-round',
    expectedGeneration: initial.learningGeneration,
    event: {wordId: 'peixe', outcome: 'completed'},
  };
  const results = await Promise.all([store.append(word), anotherTab.append(word)]);
  assert.deepEqual(results.map(result => result.status).sort(), ['duplicate', 'saved']);
  const phrase = await anotherTab.append({
    ...word,
    kind: 'phrase',
    event: {phraseId: 'frase-peixe', outcome: 'completed'},
  });
  assert.equal(phrase.status, 'saved');
  assert.equal(phrase.state.events.length, 1);
  assert.equal(phrase.state.phraseEvents.length, 1);

  const erased = await anotherTab.erase();
  assert.equal((await store.append(word)).status, 'stale_generation');
  assert.deepEqual((await store.load()).events, []);
  const next = await store.append({...word, expectedGeneration: erased.learningGeneration});
  assert.equal(next.status, 'saved');
  assert.equal(next.state.events.length, 1);
});

test('learning records are acknowledged only after commit and may retry after an abort', async () => {
  const initial = await store.erase();
  const word = {
    kind: 'word',
    roundId: 'aborted-round',
    expectedGeneration: initial.learningGeneration,
    event: {wordId: 'peixe', outcome: 'completed'},
  };
  const original = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...args) {
    const request = original.apply(this, args);
    request.addEventListener('success', () => this.transaction.abort(), {once:true});
    return request;
  };
  try {
    assert.deepEqual(await store.append(word), {status:'unavailable'});
  } finally {
    IDBObjectStore.prototype.put = original;
  }
  assert.deepEqual((await store.load()).events, []);
  assert.equal((await store.append(word)).status, 'saved');
  assert.equal((await store.load()).events.length, 1);
});

test('backup keeps learning evidence and books while omitting transaction metadata', () => {
  const word = {wordId:'peixe', sessionId:'session-a', roundId:'word-round', support:'independent'};
  const phrase = {phraseId:'frase-peixe', roundId:'phrase-round', hintUsed:true};
  const state = {learningGeneration:2, events:[word], phraseEvents:[phrase], storyLibrary:[]};
  assert.deepEqual(JSON.parse(serializeBackup(state)), {
    schemaVersion:7,
    events:[{wordId:'peixe', sessionId:'session-a', support:'independent'}],
    phraseEvents:[{phraseId:'frase-peixe', hintUsed:true}],
    storyLibrary:[],
  });
  assert.equal(word.roundId,'word-round');
  assert.equal(phrase.roundId,'phrase-round');
  assert.equal(state.learningGeneration,2);
  assert.deepEqual(JSON.parse(serializeBackup({storyLibrary:[]})), {schemaVersion:7, storyLibrary:[]});
});

test('stale tabs cannot restore erased preferences or books', async () => {
  const old = await store.load();
  const erased = await store.erase();
  const draft = {version:1,pages:[{characterId:'peixe',sceneId:'mar',phraseId:null}]};
  await assert.rejects(store.settings({dark:true},old.learningGeneration), /apagados em outra aba/);
  await assert.rejects(store.saveStory(draft,'old','História antiga',old.learningGeneration), /apagados em outra aba/);
  await assert.rejects(store.importStories([{title:'História antiga',draft}],old.learningGeneration), /apagados em outra aba/);
  assert.deepEqual(await store.load(),erased);
});

test('backup excludes unknown fields at every supported object level', () => {
  const draft={version:1,coverPage:0,secret:'do not export',pages:[{characterId:'peixe',sceneId:'mar',phraseId:null,freePhrase:'eu vejo peixe',secret:'hidden',art:[{kind:'stroke',color:'#222222',points:[[1,2]],secret:'hidden'},{kind:'figure',id:'peixe',at:[3,4],secret:'hidden'}]}]};
  const backup=JSON.parse(serializeBackup({secret:'hidden',settings:{adapt:true,secret:'hidden'},events:[{wordId:'peixe',secret:'hidden'}],phraseEvents:[{phraseId:'frase-peixe',secret:'hidden'}],storyLibrary:[{id:'book',title:'Livro',draft,secret:'hidden'}]}));
  assert.equal(JSON.stringify(backup).includes('hidden'),false);
  assert.equal(JSON.stringify(backup).includes('do not export'),false);
  assert.equal(backup.storyLibrary[0].draft.pages[0].freePhrase,'eu vejo peixe');
  assert.deepEqual(backup.storyLibrary[0].draft.pages[0].art,[{kind:'stroke',color:'#222222',points:[[1,2]]},{kind:'figure',id:'peixe',at:[3,4]}]);
  assert.deepEqual(backup.settings,{adapt:true});
});

test('concurrent edits to one book cannot silently overwrite each other', async () => {
  const initial=await store.erase();
  const generation=initial.learningGeneration;
  const draft={version:1,pages:[]};
  const first=await store.saveStory(draft,'book','Original',generation,null);
  const baseline=first.storyLibrary[0];
  await store.saveStory(draft,'independent','Outro livro',generation,null);
  const results=await Promise.allSettled(['Versão A','Versão B'].map(title=>store.saveStory(draft,'book',title,generation,baseline)));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.name,'StoryConflict');
  const saved=await store.load();
  assert.equal(saved.storyLibrary.length,2);
  assert.equal(saved.storyLibrary.find(book=>book.id==='book').title,results.find(r=>r.status==='fulfilled').value.storyLibrary[0].title);
});
