import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

const priorityScenarios = [
  {name:'Apenas uma vaga configurada', rows:[
    independent(images[0]),
    {...event('assisted',[images[0]]),wordId:companion.id,day:'2026-11-15'}
  ], rules:{maxSuggestions:1}, expected:[images[1],images[2]], expectedChange:false},
  {name:'Preferência por revisão com imagem nova disponível', rows:[
    independent(images[0]),
    {...event('assisted',[images[0]]),wordId:companion.id,day:'2026-11-15'}
  ], settings:{exploration:'review'}, expected:[images[1],images[2]], expectedChange:false},
  {name:'Preferência de montagem durante revisão programada', rows:[
    independent(images[0]),
    {...event('assisted',[images[0]]),wordId:companion.id,day:'2026-11-15'}
  ], settings:{preferredActivity:'build'}, expected:[], expectedChange:false},
  {name:'Imagem elegível já tem vaga', rows:[independent(images[0])],
    expected:[images[1],images[2]], expectedChange:false},
  {name:'Duas vagas, revisão vence e a terceira figura está livre', rows:[
    independent(images[0]),event('assisted',[images[1]]),
    {...event('assisted',[images[0]]),wordId:companion.id,day:'2026-11-15'}
  ], rules:{maxSuggestions:2}, expected:[images[2]], expectedChange:true},
  {name:'Preferência por palavras novas durante revisão programada', rows:[
    independent(images[0]),
    {...event('assisted',[images[0]]),wordId:companion.id,day:'2026-11-15'}
  ], settings:{exploration:'new'}, expected:[], expectedChange:false}
];

function withVisualSecondSlot(advice, imageId, word, settings={}, rules={}) {
  if (!imageId || !advice.length || Number(rules.maxSuggestions)===1 || settings.exploration==='review') return advice;
  if (advice[0].action==='new_image' || advice[1]?.action==='review' ||
      advice.some(item=>item.action==='new_image' && item.activity==='match' && item.imageId===imageId)) return advice;
  return [advice[0],{
    action:'new_image',
    wordId:word.id,
    activity:'match',
    imageId,
    label:`Explorar outra imagem de ${word.text}`
  }];
}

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

function run(cases, comparisons) {
  const results = cases.map(({name, rows, expected, word=fish, imageId=images[0], settings, rules, expectedChange}) => {
    const events = word===fish ? rows : rows.map(e=>({...e,wordId:word.id}));
    assert.ok(expected.every(id=>presentationsFor(word).some(p=>p.id===id)));
    const catalog = {words:word===fish ? [fish,companion] : [word],relations:[]};
    const advice = recommendActivities({catalog,events,wordId:word.id,activity:'match',imageId,settings,rules,today:day,sessionId:'atual'});
    const visualImage = items => items.find(item=>item.action==='new_image' && item.activity==='match')?.imageId??null;
    const reference = referenceSuggestion(word,events,imageId,settings);
    assert.equal(evaluate(reference,expected),'coincide',name);
    const candidate = withVisualSecondSlot(advice,reference,word,settings,rules);
    const changed = candidate!==advice;
    assert.equal(candidate[0],advice[0],name);
    assert.ok(advice.filter(item=>item.action==='review').every(item=>candidate.includes(item)),name);
    if(expectedChange!==undefined) assert.equal(changed,expectedChange,name);
    if(changed) comparisons.push({name,review:advice[0].label,before:advice[1]?.label,after:candidate[1]});
    return {
      cenário:name,
      atual:visualImage(advice)??'—',
      avaliação:evaluate(visualImage(advice),expected),
      segundaVaga:visualImage(candidate)??'—',
      avaliaçãoProposta:evaluate(visualImage(candidate),expected),
      entrou:changed ? candidate[1].imageId : '—',
      cedeu:changed ? advice[1]?.action??'vaga livre' : '—'
    };
  });
  if(!process.argv.includes('--previa')) console.table(results);
  function count(column) {
    const counts = {};
    for(const row of results) counts[row[column]]=(counts[row[column]]??0)+1;
    return counts;
  }
  return {
    cenarios:results.length,
    regraAtual:count('avaliação'),
    segundaVaga:count('avaliaçãoProposta'),
    trocas:results.filter(row=>row.entrou!=='—').map(({cenário,entrou,cedeu})=>({cenário,entrou,cedeu}))
  };
}
const comparisons = [];
const report = {
  original:run(scenarios,comparisons),
  adicional:run(additionalScenarios,comparisons),
  prioridades:run(priorityScenarios,comparisons)
};

if(process.argv.includes('--previa')){
  const catalog = JSON.parse(readFileSync(new URL('../../knowledge/vocabulary/fundo-do-mar.json',import.meta.url),'utf8'));
  const lines = [
    '# Prévia das sugestões de imagem',
    '',
    'Nesta simulação, os históricos são fictícios. Cada cenário compara os textos que podem aparecer para a criança. A primeira sugestão é a mesma nas duas versões.',
    ''
  ];
  for(const {name,review,before,after} of comparisons){
    const word = catalog.words.find(item=>item.id===after.wordId);
    const image = presentationsFor(word).find(item=>item.id===after.imageId);
    assert.ok(image?.asset,name);
    lines.push(
      `## ${name}`, '',
      `**Primeira sugestão nas duas versões** · ${review}`, '',
      '| Segunda sugestão atual | Segunda sugestão na proposta |',
      '|---|---|',
      `| ${before??'Vaga livre'} | ${after.label} |`, '',
      `[Ver a figura da proposta · ${image.alt}](../../frontend${image.asset})`, ''
    );
  }
  lines.push('**Para a revisão**', '',
    'Em qual cenário você daria a segunda vaga à imagem? Em qual manteria a opção de variar a atividade? A escolha de outra imagem também pode ser feita diretamente na atividade.');
  console.log(lines.join('\n'));
}else{
  console.log(JSON.stringify(report,null,2));
}
