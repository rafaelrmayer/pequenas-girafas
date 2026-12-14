const CACHE = 'pequenas-girafas-static-v74';
const ASSETS = ["/assets/cotidiano-me-ajuda.webp", "/assets/cotidiano-muito-barulho.webp", "/storage/backup.mjs", "/stories/import.mjs", "/phrases/free-view.mjs", "/modules/word-search.mjs", "/assets/abacaxi-em-aneis.webp", "/assets/manga-em-cubos.webp", "/assets/pessego-cortado.webp", "/assets/maca-verde.webp", "/assets/pera-avermelhada.webp", "/assets/laranja-cortada.webp", "/assets/grama-de-perto.webp", "/assets/folha-de-outono.webp", "/assets/semente-de-abobora.webp", "/assets/jardim-florido.webp", "/assets/flor-girassol.webp", "/assets/arvore-pinheiro.webp", "/assets/estrela-brilhante.webp", "/assets/ceu-de-dia.webp", "/assets/planeta-com-aneis.webp", "/assets/lua-cheia.webp", "/assets/sol-corona.webp", "/assets/mar-visto-de-cima.webp", "/assets/praia-com-pedras.webp", "/assets/concha-espiral.webp", "/assets/caranguejo-areia.webp", "/stories/book.mjs", "/stories/art.mjs", "/stories/model.mjs", "/stories/view.mjs", "/phrases/planner.mjs", "/navigation/areas.mjs", "/reports/phrases.mjs", "/phrases/records.mjs", "/phrases/continuations.json", "/phrases/continuations.mjs", "/assets/audio/frase-peixe-1.mp3", "/assets/audio/frase-peixe-2.mp3", "/assets/audio/frase-polvo-1.mp3", "/assets/audio/frase-polvo-2.mp3", "/assets/audio/frase-lua-1.mp3", "/assets/audio/frase-lua-2.mp3", "/assets/audio/frase-sol-1.mp3", "/assets/audio/frase-sol-2.mp3", "/assets/audio/frase-flor-1.mp3", "/assets/audio/frase-flor-2.mp3", "/assets/audio/frase-arvore-1.mp3", "/assets/audio/frase-arvore-2.mp3", "/assets/audio/frase-maca-1.mp3", "/assets/audio/frase-maca-2.mp3", "/assets/audio/frase-pera-1.mp3", "/assets/audio/frase-pera-2.mp3", "/phrases/catalog.json", "/phrases/model.mjs", "/phrases/view.mjs", "/assets/audio/frase-peixe.mp3", "/assets/audio/frase-polvo.mp3", "/assets/audio/frase-lua.mp3", "/assets/audio/frase-sol.mp3", "/assets/audio/frase-flor.mp3", "/assets/audio/frase-arvore.mp3", "/assets/audio/frase-maca.mp3", "/assets/audio/frase-pera.mp3", "/reports/summary.mjs", "/reports/view.mjs", "/reports/report.css", "/ai/adaptive-learning/reviews.mjs", "/", "/app.css", "/app.mjs", "/manifest.webmanifest", "/privacy.html", "/storage/store.mjs", "/accessibility/speech.mjs", "/ai/adaptive-learning/engine.mjs", "/ai/semantic-expansion/graph.mjs", "/api/v1/catalog", "/api/v1/rules", "/assets/girafa.svg", "/assets/peixe.svg", "/assets/mar.svg", "/assets/agua.svg", "/assets/polvo.svg", "/assets/concha.svg", "/assets/praia.svg", "/assets/caranguejo.svg", "/assets/audio/agua.mp3", "/assets/audio/caranguejo.mp3", "/assets/audio/concha.mp3", "/assets/audio/letra-a.mp3", "/assets/audio/letra-b.mp3", "/assets/audio/letra-c.mp3", "/assets/audio/letra-d.mp3", "/assets/audio/letra-e.mp3", "/assets/audio/letra-f.mp3", "/assets/audio/letra-g.mp3", "/assets/audio/letra-h.mp3", "/assets/audio/letra-i.mp3", "/assets/audio/letra-j.mp3", "/assets/audio/letra-k.mp3", "/assets/audio/letra-l.mp3", "/assets/audio/letra-m.mp3", "/assets/audio/letra-n.mp3", "/assets/audio/letra-o.mp3", "/assets/audio/letra-p.mp3", "/assets/audio/letra-q.mp3", "/assets/audio/letra-r.mp3", "/assets/audio/letra-s.mp3", "/assets/audio/letra-t.mp3", "/assets/audio/letra-u.mp3", "/assets/audio/letra-v.mp3", "/assets/audio/letra-w.mp3", "/assets/audio/letra-x.mp3", "/assets/audio/letra-y.mp3", "/assets/audio/letra-z.mp3", "/assets/audio/mar.mp3", "/assets/audio/peixe.mp3", "/assets/audio/polvo.mp3", "/assets/audio/praia.mp3", "/modules/activities.mjs", "/accessibility/letter-drag.mjs", "/ai/adaptive-learning/planner.mjs", "/modules/presentations.mjs", "/assets/peixe-azul.svg", "/assets/peixe-mar.svg", "/assets/polvo-rosa.svg", "/assets/polvo-pedras.svg", "/assets/agua-copo.svg", "/assets/agua-jarra.svg", "/assets/lua.svg", "/assets/sol.svg", "/assets/estrela.svg", "/assets/ceu.svg", "/assets/planeta.svg", "/assets/audio/lua.mp3", "/assets/audio/sol.mp3", "/assets/audio/estrela.mp3", "/assets/audio/ceu.mp3", "/assets/audio/planeta.mp3", "/assets/flor.svg", "/assets/grama.svg", "/assets/folha.svg", "/assets/arvore.svg", "/assets/semente.svg", "/assets/jardim.svg", "/assets/maca.svg", "/assets/pera.svg", "/assets/laranja.svg", "/assets/abacaxi.svg", "/assets/manga.svg", "/assets/pessego.svg", "/assets/audio/flor.mp3", "/assets/audio/grama.mp3", "/assets/audio/folha.mp3", "/assets/audio/arvore.mp3", "/assets/audio/semente.mp3", "/assets/audio/jardim.mp3", "/assets/audio/maca.mp3", "/assets/audio/pera.mp3", "/assets/audio/laranja.mp3", "/assets/audio/abacaxi.mp3", "/assets/audio/manga.mp3", "/assets/audio/pessego.mp3"];
async function installPublication() {
  const cache = await caches.open(CACHE);
  try {
    await cache.addAll(ASSETS);
    const [catalog, rules] = await Promise.all(['/api/v1/catalog', '/api/v1/rules']
      .map(async path => (await cache.match(path)).json()));
    if (catalog?.version !== 5 || !Array.isArray(catalog.themes) || !catalog.themes.length ||
        !Array.isArray(catalog.words) || !catalog.words.length || !Array.isArray(catalog.relations) ||
        rules?.version !== 1) {
      throw new Error('Publicação incompatível');
    }
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
  await self.skipWaiting();
}
self.addEventListener('install', event => event.waitUntil(installPublication()));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('pequenas-girafas-static-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.search || !ASSETS.includes(url.pathname)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(url.pathname);
    if (saved) return saved;
    return fetch(event.request);
  }));
});
