import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {recommendSupport, completion, matchesWord} from '../frontend/ai/adaptive-learning/engine.mjs';
import {relatedWords} from '../frontend/ai/semantic-expansion/graph.mjs';
const catalog = JSON.parse(fs.readFileSync(new URL('../knowledge/vocabulary/fundo-do-mar.json', import.meta.url)));
const rules = {minIndependentSessions:2};
test('unknown evidence is not difficulty; default keeps model without imposing a limit', () => {
  assert.equal(recommendSupport([], 'peixe', rules).mode, 'model');
  assert.match(recommendSupport([], 'peixe', rules).reason, /não há evidências/);
});
test('advancement requires distinct sessions and at least two valid local days', () => {
  const build = (session, day, assisted = false) => completion('peixe', session, assisted, 'build', {day});
  const first = build('a', '2026-11-24');
  const recommend = events => recommendSupport(events, 'peixe', rules, true, '2026-11-26');
  assert.equal(recommend([first, build('a', '2026-11-25')]).mode, 'model');
  assert.equal(recommend([first, build('b', '2026-11-24')]).mode, 'model');
  assert.equal(recommend([first, build('b', '2026-11-27')]).mode, 'model');
  assert.equal(recommend([first, build('b', 'invalid')]).mode, 'model');
  assert.equal(recommend([first, build('b', '2026-11-25')]).mode, 'memory');
});

test('supported days reset advancement, including independent rounds on the same day', () => {
  const build = (session, day, assisted = false) => completion('peixe', session, assisted, 'build', {day});
  const events = [
    build('a', '2026-11-20'),
    build('b', '2026-11-21'),
    build('c', '2026-11-22', true),
    build('d', '2026-11-22'),
    build('e', '2026-11-23'),
  ];
  assert.equal(recommendSupport(events, 'peixe', rules).mode, 'model');
  events.push(build('f', '2026-11-24'));
  assert.equal(recommendSupport(events, 'peixe', rules).mode, 'memory');
  assert.equal(recommendSupport(events, 'peixe', rules, false).mode, 'model');
  assert.equal(recommendSupport(events, 'peixe', {minIndependentSessions:3}).mode, 'model');
});
test('no timing, personal details, errors or abandonments are recorded', () => {
  assert.deepEqual(Object.keys(completion('peixe','a',false)), ['wordId','sessionId','support','outcome','activity']);
});
test('related words account for relation, length annotation and prior exploration; never gate', () => {
  const results = relatedWords(catalog,'peixe');
  assert.equal(results.length,6);
  assert.equal(results[0].id,'mar');
  const explored = relatedWords(catalog,'peixe',[completion('mar','a',false)]);
  assert.notEqual(explored[0].id,'mar');
  assert.ok(explored.some(w=>w.id==='caranguejo'));
  assert.ok(results.every(w=>w.reason));
});
test('accents, repeated letters and order are preserved', () => {
  assert.ok(matchesWord(['P','E','I','X','E'],'PEIXE'));
  assert.ok(matchesWord(['A\u0301','G','U','A'],'ÁGUA'));
  assert.ok(!matchesWord(['A','G','U','A'],'ÁGUA'));
  assert.ok(!matchesWord(['P','E','X','I','E'],'PEIXE'));
});

test('association and missing-letter completions do not become independent full-word evidence', () => {
  const events=[completion('peixe','a',false,'match'),completion('peixe','b',false,'missing')];
  assert.equal(recommendSupport(events,'peixe',rules).mode,'model');
  assert.equal(recommendSupport([...events,completion('peixe','c',false)],'peixe',rules).mode,'model');
  assert.equal(recommendSupport([{wordId:'peixe',sessionId:'a',support:'independent',outcome:'completed'},{wordId:'peixe',sessionId:'b',support:'independent',outcome:'completed'}],'peixe',rules).mode,'model');
});
