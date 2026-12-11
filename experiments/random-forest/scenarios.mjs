import {recommendActivities} from '../../frontend/ai/adaptive-learning/planner.mjs';

const word = {id:'peixe',text:'PEIXE',themeId:'mar',complexity:1};
const companion = {id:'polvo',text:'POLVO',themeId:'mar',complexity:1};
const images = [{id:'image-v1'},{id:'image-v2'}];
const today = '2026-01-20';
const sessionId = 'synthetic-current';
const rows = [];
const preferences = {
  'Explorar palavras novas':{exploration:'new'},
  'Revisitar palavras':{exploration:'review'},
  'Privilegiar associação':{preferredActivity:'match'},
  'Privilegiar montagem':{preferredActivity:'build'}
};

for (const activity of ['build','missing','match']) {
  for (let independent = 0; independent <= 4; independent++) {
    for (let assisted = 0; assisted <= 4; assisted++) {
      for (const hintUsed of assisted ? [false,true] : [false]) {
        for (const dueForReview of [false,true]) {
          for (const extraImage of [false,true]) {
            const total = independent + assisted;
            const events = Array.from({length:total}, (_,index) => ({
              wordId:word.id,
              activity,
              outcome:'completed',
              support:index < independent ? 'independent' : 'assisted',
              hintUsed:hintUsed && index >= independent,
              day:today,
              visualIds:['image-v1'],
              sessionId:`synthetic-${index}`
            }));
            if (dueForReview) events.push({
              wordId:companion.id,activity:'match',outcome:'completed',support:'assisted',
              day:'2026-01-01',sessionId:'synthetic-review'
            });

            const current = extraImage ? {...word,pedagogy:{presentations:images}} : word;
            const catalog = {
              words:[current,companion],
              relations:[{from:word.id,to:companion.id,label:'compartilha tema com'}]
            };
            const input = {catalog,events,wordId:word.id,activity,today,sessionId};
            const advice = recommendActivities(input);
            const preferenceCandidates = Object.fromEntries(Object.entries(preferences).map(
              ([label,settings])=>[label,recommendActivities({...input,settings}).map(item=>item.action)]
            ));
            rows.push({
              profile:`${independent}:${assisted}`,
              features:{activity,independent,assisted,hintUsed,dueForReview,extraImage},
              action:advice[0].action,
              candidates:advice.map(item=>item.action),
              preferenceCandidates
            });
          }
        }
      }
    }
  }
}

process.stdout.write(JSON.stringify(rows));
