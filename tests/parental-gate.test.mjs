import test from 'node:test';
import assert from 'node:assert/strict';
import {setupParentalGate} from '../frontend/navigation/parental-gate.mjs';
import {storiesFromBackup} from '../frontend/stories/import.mjs';

test('parental gate rejects an incorrect answer, cancels and requires a new challenge', async()=>{
 const nodes=new Map();
 let focused;
 const oldDocument=globalThis.document;
 const element=id=>{
  if(!nodes.has(id))nodes.set(id,{
   value:'',textContent:'',open:false,isConnected:true,handlers:new Map(),
   addEventListener(type,handler){this.handlers.set(type,handler);},
   fire(type){this.handlers.get(type)?.({preventDefault(){}});},
   focus(){focused=this;},closest(){return null;},
   showModal(){this.open=true;},close(){this.open=false;}
  });
  return nodes.get(id);
 };
 globalThis.document={getElementById:element,get activeElement(){return focused;}};
 try{
  const trigger=element('trigger');trigger.focus();
  let stops=0;
  const gate=setupParentalGate({stopAudio:()=>stops++});
  const dialog=element('parental-gate'),answer=element('parental-gate-answer'),form=element('parental-gate-form');
  const first=gate.request('Área protegida');
  assert.equal(dialog.open,true);assert.equal(focused,answer);
  answer.value='0';form.fire('submit');
  assert.equal(dialog.open,true);assert.match(element('parental-gate-feedback').textContent,/Confira a soma/);
  element('parental-gate-cancel').fire('click');
  assert.equal(await first,false);assert.equal(dialog.open,false);assert.equal(answer.value,'');assert.equal(focused,trigger);
  const second=gate.request('Baixar livro');
  const [a,b]=element('parental-gate-question').textContent.match(/\d+/g).map(Number);
  answer.value=String(a+b);form.fire('submit');
  assert.equal(await second,true);assert.equal(dialog.open,false);assert.equal(answer.value,'');assert.equal(stops,2);
  const third=gate.request('Novo acesso');
  dialog.fire('cancel');assert.equal(await third,false);assert.equal(dialog.open,false);
 }finally{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;}
});

test('story import rejects excess library entries before processing',()=>{
 const library=Array.from({length:201},()=>({}));
 assert.throws(()=>storiesFromBackup({schemaVersion:7,storyLibrary:library},{}),/mais de 200 livros/);
});
