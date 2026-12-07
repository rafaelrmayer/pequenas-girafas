import assert from 'node:assert/strict';
import {recommendActivities} from '../../frontend/ai/adaptive-learning/planner.mjs';
import {presentationsFor, visualEvidence} from '../../frontend/modules/presentations.mjs';

const images = ['image-v1', 'image-v2', 'image-v3'];
const fish = {
  id:'peixe', text:'PEIXE', themeId:'mar', complexity:1,
  pedagogy:{presentations:images.map(id=>({id}))}
};
const companion = {id:'polvo', text:'POLVO', themeId:'mar', complexity:1};
const day = '2026-12-07';
const event = (support, visualIds, activity='match') => ({
  wordId:fish.id, outcome:'completed', support, visualIds, activity, day, sessionId:'ficticia'
});
const independent = id => event('independent',[id]);
const scenarios = [
  {name:'Sem registros', rows:[], expected:[]},
  {name:'Associação independente na imagem 1', rows:[independent(images[0])], expected:[images[1],images[2]]},
  {name:'Associação independente na imagem 2', rows:[independent(images[1])], imageId:images[1], expected:[images[0],images[2]]},
  {name:'Somente associação com apoio', rows:[event('assisted',[images[0]])], expected:[]},
  {name:'Associação independente em rodada mista', rows:[event('independent',images.slice(0,2))], expected:[]},
  {name:'Associação independente sem imagem registrada', rows:[event('independent',[])], expected:[]},
  {name:'Montagem independente sem associação', rows:[event('independent',[images[0]],'build')], expected:[]},
  {name:'Imagem 2 já associada com apoio', rows:[independent(images[0]),event('assisted',[images[1]])], expected:[images[2]]},
  {name:'Todas as imagens já associadas', rows:images.map(independent), expected:[]},
  {name:'Uma única imagem no catálogo', rows:[independent(images[0])], word:companion, expected:[]},
  {name:'Personalização desligada', rows:[independent(images[0])], settings:{adapt:false}, expected:[]},
  {name:'Preferência por outra atividade', rows:[independent(images[0])], settings:{preferredActivity:'build'}, expected:[]},
  {name:'Preferência por palavra nova', rows:[independent(images[0])], settings:{exploration:'new'}, expected:[]}
];

const additionalScenarios = [
  {name:'Registro antigo com imagem identificada', rows:[
    {...event('independent',[]),contextId:'match:upper:image-v1'}
  ], expected:[images[1],images[2]]},
  {name:'Registro individual de imagem fora do catálogo', rows:[
    event('independent',['image-v99'])
  ], expected:[]},
  {name:'Rodada mista com imagens sem associação individual', rows:[
    independent(images[0]),event('independent',[images[1],images[2]])
  ], expected:[images[1],images[2]]},
  {name:'Única imagem sem conclusão já está aberta', rows:[
    independent(images[0]),event('assisted',[images[1]])
  ], imageId:images[2], expected:[]},
  {name:'Imagem nova compete com revisão por intervalo', rows:[
    independent(images[0]),
    {...event('assisted',[images[0]]),wordId:companion.id,day:'2026-11-15'}
  ], expected:[images[1],images[2]]},
  {name:'Imagem nova compete com revisão e variação de atividade', rows:[
    ...Array.from({length:3},()=>({...independent(images[0]),sessionId:'atual'})),
    {...event('assisted',[images[0]]),wordId:companion.id,day:'2026-11-15'}
  ], expected:[images[1],images[2]]}
];

function referenceSuggestion(word, events, imageId, settings={}) {
  if(settings.adapt===false || settings.exploration==='new' ||
     (settings.preferredActivity && settings.preferredActivity!=='match')) return null;
  const {rows}=visualEvidence(events,word,'match');
  if(!rows.some(row=>row.independent>0)) return null;
  return rows.find(row=>row.id!==imageId&&row.completions===0)?.id??null;
}

function evaluate(suggestion, expected) {
  if(suggestion===null) return expected.length ? 'oportunidade omitida' : 'coincide';
  return expected.includes(suggestion) ? 'coincide' : 'fora do critério';
}

function run(cases) {
  const outcomes = cases.map(({name, rows, expected, word=fish, imageId=images[0], settings}) => {
   const events = word===fish ? rows : rows.map(e=>({...e,wordId:word.id}));
   assert.ok(expected.every(id=>presentationsFor(word).some(p=>p.id===id)));
   const catalog = {words:word===fish ? [fish,companion] : [word],relations:[]};
   const advice = recommendActivities({catalog,events,wordId:word.id,activity:'match',imageId,settings,today:day,sessionId:'atual'});
   const current = advice.find(item=>item.action==='new_image' && item.activity==='match')?.imageId??null;
   const reference = referenceSuggestion(word,events,imageId,settings);
   assert.equal(evaluate(reference,expected),'coincide',name);
   return {
     cenário:name,
     critério:expected.join(', ')||'—',
     atual:current??'—',
     avaliação:evaluate(current,expected),
     referência:reference??'—'
   };
 });
  console.table(outcomes);
  const counts = {};
  for(const row of outcomes) counts[row.avaliação]=(counts[row.avaliação]??0)+1;
  return {cenarios:outcomes.length,regraAtual:counts};
}
console.log(JSON.stringify({original:run(scenarios),adicional:run(additionalScenarios)},null,2));
