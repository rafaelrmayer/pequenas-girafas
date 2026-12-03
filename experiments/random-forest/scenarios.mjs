import {recommendActivities} from '../../frontend/ai/adaptive-learning/planner.mjs';

const word = {id:'peixe',text:'PEIXE',themeId:'mar',complexity:1};
const companion = {id:'polvo',text:'POLVO',themeId:'mar',complexity:1};
const images = [{id:'image-v1'},{id:'image-v2'}];
const today = '2026-01-20';
const sessionId = 'synthetic-current';
const rows = [];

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
            const advice = recommendActivities({catalog,events,wordId:word.id,activity,today,sessionId});
            rows.push({
              profile:`${independent}:${assisted}`,
              features:{activity,independent,assisted,hintUsed,dueForReview,extraImage},
              action:advice[0].action
            });
          }
        }
      }
    }
  }
}

process.stdout.write(JSON.stringify(rows));
