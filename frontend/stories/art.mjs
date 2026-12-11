export const COLORS = ['#222222', '#a62052', '#204ecf', '#237344', '#b95512'];
const WIDTH = 480;
const HEIGHT = 300;
const MAX_MARKS = 48;
const MAX_POINTS = 256;
const SVG = 'http://www.w3.org/2000/svg';
const isPoint = point => Array.isArray(point) && point.length === 2 &&
 Number.isInteger(point[0]) && point[0] >= 0 && point[0] <= WIDTH &&
 Number.isInteger(point[1]) && point[1] >= 0 && point[1] <= HEIGHT;

export function normalizeArt(value, figures) {
 if (!Array.isArray(value)) return [];
 return value.slice(0, MAX_MARKS).flatMap(mark => {
  if (mark?.kind === 'figure' && figures.some(figure => figure.id === mark.id) && isPoint(mark.at)) {
   return [{kind: 'figure', id: mark.id, at: [...mark.at]}];
  }
  if (mark?.kind !== 'stroke' || !COLORS.includes(mark.color) || !Array.isArray(mark.points)) return [];
  const points = mark.points.slice(0, MAX_POINTS).filter(isPoint).map(point => [...point]);
  return points.length ? [{kind: 'stroke', color: mark.color, points}] : [];
 });
}

export function paintArt(surface, marks, figures) {
 const nodes = marks.map(mark => {
  if (mark.kind === 'figure') {
   const figure = figures.find(item => item.id === mark.id);
   const node = document.createElementNS(SVG, 'image');
   node.setAttribute('href', figure.image);
   node.setAttribute('x', mark.at[0] - 36);
   node.setAttribute('y', mark.at[1] - 36);
   node.setAttribute('width', 72);
   node.setAttribute('height', 72);
   const title = document.createElementNS(SVG, 'title');
   title.textContent = figure.text;
   node.append(title);
   return node;
  }
  const node = document.createElementNS(SVG, 'polyline');
  const points = mark.points.length === 1 ? [...mark.points, mark.points[0]] : mark.points;
  node.setAttribute('points', points.map(point => point.join(',')).join(' '));
  node.setAttribute('stroke', mark.color);
  return node;
 });
 surface.replaceChildren(...nodes);
}

export function setupArt(figures) {
 const el = id => document.getElementById(id);
 const surface = el('story-canvas'), tool = el('story-art-tool'), figure = el('story-figure');
 const undo = el('story-art-undo'), center = el('story-art-center');
 let marks = [], pointer = null;
 figure.replaceChildren(...figures.map(item => new Option(item.text, item.id)));

 function render() {
  paintArt(surface, marks, figures);
  undo.disabled = marks.length === 0;
  center.disabled = marks.length >= MAX_MARKS;
  el('story-art-status').textContent = marks.length >= MAX_MARKS
   ? 'Esta página está cheia. Desfaça uma marca para continuar.' : '';
 }

 function addFigure(at) {
  if (marks.length >= MAX_MARKS) return;
  marks.push({kind: 'figure', id: figure.value, at});
  render();
 }

 function point(event) {
  const rect = surface.getBoundingClientRect();
  return [
   Math.round(Math.max(0, Math.min(WIDTH, (event.clientX - rect.left) / rect.width * WIDTH))),
   Math.round(Math.max(0, Math.min(HEIGHT, (event.clientY - rect.top) / rect.height * HEIGHT)))
  ];
 }

 surface.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || pointer !== null || marks.length >= MAX_MARKS) return;
  if (tool.value === 'figure') {
   addFigure(point(event));
   return;
  }
  pointer = event.pointerId;
  surface.setPointerCapture(pointer);
  marks.push({kind: 'stroke', color: el('story-art-color').value, points: [point(event)]});
  render();
 });
 surface.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer) return;
  const points = marks.at(-1).points;
  if (points.length >= MAX_POINTS) return;
  points.push(point(event));
  surface.lastElementChild.setAttribute('points', points.map(item => item.join(',')).join(' '));
 });
 surface.addEventListener('lostpointercapture', () => { pointer = null; });
 center.addEventListener('click', () => addFigure([WIDTH / 2, HEIGHT / 2]));
 undo.addEventListener('click', () => { if (pointer === null) { marks.pop(); render(); } });

 return {
  get: () => normalizeArt(marks, figures),
  set(value) {
   if (pointer !== null && surface.hasPointerCapture(pointer)) surface.releasePointerCapture(pointer);
   pointer = null;
   marks = normalizeArt(value, figures);
   render();
  }
 };
}
