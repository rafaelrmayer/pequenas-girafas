import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {presentationsFor,recordedVisualIds,visualEvidence,nextContrastPresentation,changeRoundVisual} from '../frontend/modules/presentations.mjs';
import {completion} from '../frontend/ai/adaptive-learning/engine.mjs';
import {recommendActivities} from '../frontend/ai/adaptive-learning/planner.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../knowledge/vocabulary/fundo-do-mar.json',import.meta.url)));
const astronomy=JSON.parse(fs.readFileSync(new URL('../knowledge/vocabulary/astronomia.json',import.meta.url)));
const nature=JSON.parse(fs.readFileSync(new URL('../knowledge/vocabulary/natureza.json',import.meta.url)));
const fruits=JSON.parse(fs.readFileSync(new URL('../knowledge/vocabulary/frutas.json',import.meta.url)));
const fish=catalog.words.find(w=>w.id==='peixe');
test('words keep their original image and can have additional fixed presentations',()=>{
  const counts={peixe:3,polvo:3,agua:3,concha:2,caranguejo:2,mar:2,praia:2,lua:2,sol:2,estrela:2,ceu:2,planeta:2,flor:2,arvore:2,grama:2,folha:2,semente:2,jardim:2,maca:2,pera:2,laranja:2,abacaxi:2,manga:2,pessego:2};
  for(const word of [...catalog.words,...astronomy.words,...nature.words,...fruits.words]) {
    const images=presentationsFor(word);
    assert.equal(images.length,counts[word.id]??1);
    assert.equal(images[0].asset,word.image);
    assert.equal(new Set(images.map(image=>image.id)).size,images.length);
  }
  assert.equal(presentationsFor({image:'/original.svg',alt:'original'})[0].asset,'/original.svg');
});
test('legacy image-v1 is identified only when explicitly recorded; unknown and mixed observations stay separate',()=>{
  const events=[
    {wordId:'peixe',outcome:'completed',support:'independent',contextId:'build:upper:image-v1'},
    {wordId:'peixe',outcome:'completed',support:'assisted'},
    {wordId:'peixe',outcome:'completed',support:'independent',contextId:'build:upper:image-mixed',visualIds:['image-v1','image-v2']}
  ];
  const facts=visualEvidence(events,fish);
  assert.equal(facts.rows[0].completions,1);assert.equal(facts.rows[1].completions,0);
  assert.equal(facts.mixed,1);assert.equal(facts.unknown,1);
  assert.deepEqual(recordedVisualIds(events[0]),['image-v1']);
  assert.equal(nextContrastPresentation(fish,'image-v1',events),null);
});
test('selecting before interaction starts a single context; switching mid-round retains both without duplicate identities',()=>{
  assert.deepEqual(changeRoundVisual(['image-v1'],'image-v2',false),['image-v2']);
  assert.deepEqual(changeRoundVisual(['image-v1'],'image-v2',true),['image-v1','image-v2']);
  assert.deepEqual(changeRoundVisual(['image-v1','image-v2'],'image-v1',true),['image-v1','image-v2']);
  const event=completion('peixe','test',false,'build',{visualIds:['image-v2','image-v2','https://invalid','name'],contextId:'build:upper:image-v2'});
  assert.deepEqual(event.visualIds,['image-v2']);
});
test('visual contrast requires individual independent association and an unexplored editorial group',()=>{
  const event=completion('peixe','one',false,'match',{visualIds:['image-v1']});
  const options={catalog,events:[event],wordId:'peixe',activity:'match',settings:{},rules:{},imageId:'image-v1'};
  const contrast = overrides => recommendActivities({...options,...overrides}).find(item=>item.action==='new_image');
  const next=contrast();
  assert.deepEqual([next.wordId,next.activity,next.imageId],['peixe','match','image-v3']);
  assert.equal(recommendActivities(options)[1].action,'new_image');
  assert.equal(contrast({events:[{...event,contextId:'match:upper:image-mixed',visualIds:['image-v1','image-v2']}]}),undefined);
  assert.equal(contrast({events:[{...event,support:'assisted'}]}),undefined);
  assert.equal(contrast({events:[{...event,activity:'build'}]}),undefined);
  assert.equal(contrast({events:[event,{...event,support:'assisted',visualIds:['image-v3']}]}),undefined);
  assert.equal(contrast({imageId:'image-v3'}),undefined);
  assert.equal(contrast({rules:{maxSuggestions:1}}),undefined);
  for (const settings of [{adapt:false},{exploration:'review'},{exploration:'new'},{preferredActivity:'build'}]) {
    assert.equal(contrast({settings}),undefined);
  }
});
