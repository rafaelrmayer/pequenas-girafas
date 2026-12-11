export function recommendSupport(events, wordId, rules, enabled = true, today = localDay()) {
  if (!enabled) return {mode: 'model', reason: 'Adaptação desligada. Você escolhe o apoio.'};
  const currentDay = dayIndex(today);
  const observations = events.flatMap(event => {
    if (event.wordId !== wordId || event.outcome !== 'completed' || (event.activity ?? 'build') !== 'build') return [];
    const day = dayIndex(event.day);
    return day === null || currentDay === null || day > currentDay ? [] : [{event, day}];
  });
  const lastSupportedDay = Math.max(-Infinity, ...observations
    .filter(({event}) => event.support === 'assisted')
    .map(({day}) => day));
  // Day-level evidence cannot order independent and supported rounds on the same day.
  const independent = observations.filter(({event, day}) =>
    day > lastSupportedDay && event.support === 'independent' &&
    typeof event.sessionId === 'string' && event.sessionId.length > 0);
  const sessions = new Set(independent.map(({event}) => event.sessionId));
  const days = new Set(independent.map(({day}) => day));
  const threshold = rules.minIndependentSessions ?? 2;
  if (sessions.size >= threshold && days.size >= 2) {
    return {mode: 'memory', reason: `Você montou esta palavra sem apoio em ${days.size} dias diferentes. Se quiser, experimente sem o modelo. A ajuda continua disponível.`};
  }
  if (lastSupportedDay !== -Infinity) {
    return {mode: 'model', reasonCode: 'OFFER_MODEL', reason: 'Você usou apoio nesta palavra. O modelo e as pistas continuam disponíveis.'};
  }
  return {mode: 'model', reason: 'Ainda não há evidências suficientes em sessões distintas e pelo menos dois dias para sugerir outro apoio. O modelo continua disponível.'};
}
export function completion(wordId, sessionId, usedSupport, activity = 'build', details) {
  const event={wordId, sessionId, support: usedSupport ? 'assisted' : 'independent', outcome: 'completed', activity};
  if(details) {
    if(dayIndex(details.day)!==null) event.day=details.day;
    if(typeof details.contextId==='string' && /^[a-z0-9:_-]{1,100}$/.test(details.contextId)) event.contextId=details.contextId;
    if(Array.isArray(details.visualIds)) event.visualIds=[...new Set(details.visualIds.filter(id=>typeof id==='string' && /^image-v[1-9]\d?$/.test(id)))].slice(0,3);
    for(const key of ['hintUsed','modelUsed','audioRequested']) if(typeof details[key]==='boolean') event[key]=details[key];
  }
  return event;
}
export function matchesWord(letters, word) { return letters.join('').normalize('NFC') === word.normalize('NFC'); }

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function dayIndex(day) {
  if(typeof day!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const time=Date.parse(day+'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10)===day ? time/86400000 : null;
}
export function evidenceFor(events, wordId, activity='build') {
  const values=events.filter(e=>e.wordId===wordId && (e.activity || 'build')===activity && e.outcome==='completed');
  const independent=values.filter(e=>e.support==='independent');
  const days=[...new Set(values.map(e=>e.day).filter(day=>dayIndex(day)!==null))].sort();
  const independentDays=[...new Set(independent.map(e=>e.day).filter(day=>dayIndex(day)!==null))].sort();
  return {
    completions:values.length, independent:independent.length,
    assisted:values.filter(e=>e.support==='assisted').length,
    withHints:values.filter(e=>e.hintUsed===true).length,
    unknownHints:values.filter(e=>typeof e.hintUsed!=='boolean').length,
    sessions:new Set(values.map(e=>e.sessionId)).size,
    independentSessions:new Set(independent.map(e=>e.sessionId)).size,
    days, independentDays, lastDay:days.at(-1) || null,
    undated:values.filter(e=>dayIndex(e.day)===null).length,
    presentations:[...new Set(values.map(e=>e.contextId).filter(Boolean))],
    status:!values.length?'no_evidence':independent.length?'observed_independent':'explored_with_support'
  };
}
