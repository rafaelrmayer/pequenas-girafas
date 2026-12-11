import {readFileSync} from 'node:fs';
import {arch, cpus, platform} from 'node:os';
import {performance} from 'node:perf_hooks';
import {recommendActivities} from '../frontend/ai/adaptive-learning/planner.mjs';
import {recommendPhrases} from '../frontend/phrases/planner.mjs';
import {phraseEntries} from '../frontend/phrases/records.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const themes = ['fundo-do-mar', 'astronomia', 'natureza', 'frutas']
  .map(theme => read(`../knowledge/vocabulary/${theme}.json`));
const catalog = {
  words: themes.flatMap(({theme, words}) => words.map(word => ({...word, themeId: theme.id}))),
  relations: themes.flatMap(({relations}) => relations),
};
const rules = read('../knowledge/pedagogical-rules/v0.1.json');
const entries = phraseEntries(
  read('../frontend/phrases/catalog.json'),
  read('../frontend/phrases/continuations.json'),
);

const today = '2026-12-10';
const dates = ['2026-11-29', '2026-12-04', '2026-12-09'];
const activities = ['build', 'match', 'missing'];
const settings = {adapt: true, exploration: 'balanced', minIndependentSessions: 2};
const events = Array.from({length: 200}, (_, index) => ({
  wordId: catalog.words[index % catalog.words.length].id,
  sessionId: `sample-${index % 13}`,
  day: dates[Math.floor(index / 67)],
  activity: activities[index % activities.length],
  support: index % 4 ? 'independent' : 'assisted',
  outcome: 'completed',
  visualIds: ['image-v1'],
}));
const phraseEvents = Array.from({length: 200}, (_, index) => ({
  phraseId: entries[index % entries.length].id,
  day: dates[Math.floor(index / 67)],
  outcome: 'completed',
  modelUsed: index % 3 === 0,
  hintUsed: index % 5 === 0,
}));

function measure(planner) {
  const samples = [];
  for (let index = 0; index < 30; index++) planner(index);
  for (let index = 0; index < 100; index++) {
    const start = performance.now();
    planner(index);
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  return {p50Ms: Number(samples[49].toFixed(3)), p95Ms: Number(samples[94].toFixed(3))};
}

const words = measure(index => recommendActivities({
  catalog, events, wordId: catalog.words[index % catalog.words.length].id,
  activity: activities[index % activities.length], settings, rules, today,
  sessionId: 'sample-0', imageId: 'image-v1',
}));
const phrases = measure(index => recommendPhrases({
  entries, events: phraseEvents, phraseId: entries[index % entries.length].id, settings, today,
}));
console.log(JSON.stringify({
  runtime: `Node ${process.version}`,
  platform: `${platform()} ${arch()}`,
  cpu: cpus()[0]?.model,
  history: {words: events.length, phrases: phraseEvents.length},
  callsPerPlanner: 100,
  words, phrases,
}, null, 2));
