import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {chromium, firefox} from 'playwright';
const browserEngine = process.env.TEST_BROWSER === 'firefox' ? firefox : chromium;
const URL = process.env.TEST_URL || 'http://127.0.0.1:8000';
async function setup(options = {}) {
  const browser = await browserEngine.launch();
  const context = await browser.newContext({...options, serviceWorkers:'allow'});
  const page = await context.newPage();
  const failures = [];
  page.on('pageerror', e => failures.push(e.message));
  const network = [];
  page.on('request', request => network.push({url:request.url(), method:request.method(), body:request.postData()}));
  await page.goto(URL);
  await page.locator('#experience').waitFor({state:'visible'});
  return {browser,context,page,failures,network};
}
// Existing end-to-end flows exercise controls across all five sections.
async function expandAdultGroups(page){
 await page.locator('#responsaveis > .adult-group:not([open]) > summary').evaluateAll(items=>items.forEach(item=>item.click()));
}
async function go(page,area){
 const panel={atividades:'#area-atividades',apoios:'#configuracoes',responsaveis:'#responsaveis'}[area];
 if(await page.locator(panel).isHidden())await page.locator('#nav-'+area).click();
 if(area==='responsaveis')await expandAdultGroups(page);
}
async function inArea(page,area,action){await go(page,area);return action();}
async function construct(page, value) {
  await go(page,'atividades');
  for (const char of value) await inArea(page,'atividades',()=>page.getByRole('button',{name:`Adicionar ${char}`,exact:true}).and(page.locator(':enabled')).first().click());
  await inArea(page,'atividades',()=>page.locator('#check').click());
  await page.locator('#repeat').waitFor({state:'visible'});
}
test('PEIXE with duplicate letters, hint, persistence, backup and explicit deletion', async () => {
  const {browser,page,failures,network} = await setup();
  try {
    await construct(page,'PEIXE');
    assert.match(await page.locator('#feedback').innerText(),/Você construiu PEIXE/);
    await page.reload(); await page.locator('#experience').waitFor({state:'visible'});
    assert.match(await page.locator('#progress').textContent(),/PEIXE: 1 construção/);
    await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());
    const download = page.waitForEvent('download'); await inArea(page,'responsaveis',()=>page.locator('#export').click());
    assert.equal((await download).suggestedFilename(),'pequenas-girafas-copia-local.json');
    await inArea(page,'responsaveis',()=>page.locator('#delete').click()); await inArea(page,'responsaveis',()=>page.locator('#cancel-delete').click());
    assert.match(await page.locator('#progress').textContent(),/PEIXE: 1/);
    await inArea(page,'responsaveis',()=>page.locator('#delete').click()); await inArea(page,'responsaveis',()=>page.locator('#confirm-delete').click());
    await page.waitForFunction(()=>document.querySelector('#data-feedback').textContent.includes('apagados'));
    await page.reload(); await page.locator('#experience').waitFor({state:'visible'});
    assert.match(await page.locator('#progress').textContent(),/Ainda não há/);
    assert.equal(network.filter(r=>r.method!=='GET').length,0);
    assert.ok(network.every(r=>new globalThis.URL(r.url).origin===URL));
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});
test('PEIXE preserves the chosen support and records rounds with and without a hint offline', async () => {
  const {browser,context,page,failures,network} = await setup({viewport:{width:390,height:844}});
  try {
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    const memory = page.locator('input[value="memory"]');
    await memory.evaluate(input => { input.closest('details').open = true; });
    await memory.check();

    await page.getByRole('button',{name:'Adicionar P',exact:true}).click();
    await page.locator('#ignore-advice').click();
    assert.equal(await page.locator('#slots [data-slot="0"]').textContent(),'P');
    assert.equal(await memory.isChecked(),true);
    await construct(page,'EIXE');

    await page.locator('#repeat').click();
    assert.equal(await memory.isChecked(),true);
    await page.locator('#hint').click();
    assert.match(await page.locator('#feedback').textContent(),/letra P/);
    await construct(page,'EIXE');

    await page.waitForFunction(() => document.querySelector('#progress').textContent.includes('PEIXE: 2 construções; 1 com apoio'));
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    assert.match(await page.locator('#progress').textContent(),/PEIXE: 2 construções; 1 com apoio/);
    const rounds = await page.evaluate(async () => {
      const {load} = await import('/storage/store.mjs');
      const {events} = await load();
      return events.map(({wordId,modelUsed,hintUsed}) => ({wordId,modelUsed,hintUsed}));
    });
    assert.deepEqual(rounds,[
      {wordId:'peixe',modelUsed:false,hintUsed:false},
      {wordId:'peixe',modelUsed:false,hintUsed:true},
    ]);
    assert.ok(network.every(request => request.method === 'GET' && new globalThis.URL(request.url).origin === URL));
    assert.deepEqual(failures,[]);
  } finally {
    await browser.close();
  }
});

test('keyboard and hint are sufficient; settings, accent and mobile layout', async () => {
  const {browser,page,failures} = await setup({viewport:{width:390,height:844}});
  try {
    await inArea(page,'atividades',()=>page.locator('#word').selectOption('agua'));
    await page.locator('input[value="memory"]').evaluate(n=>n.closest('details').open=true);
    await inArea(page,'atividades',()=>page.locator('input[value="memory"]').check());
    await inArea(page,'atividades',()=>page.locator('#hint').focus()); await page.keyboard.press('Enter');
    assert.match(await page.locator('#feedback').innerText(),/letra Á/);
    for (const char of 'GUA') {
      await inArea(page,'atividades',()=>page.getByRole('button',{name:`Adicionar ${char}`,exact:true}).focus()); await page.keyboard.press('Enter');
    }
    await inArea(page,'atividades',()=>page.locator('#check').focus()); await page.keyboard.press('Enter');
    await page.locator('#repeat').waitFor({state:'visible'});
    assert.match(await page.locator('#progress').textContent(),/ÁGUA: 1 construção; 1 com apoio/);
    await go(page,'apoios');
    for (const id of ['dark', 'reduced', 'lowercase']) {
      const setting = page.locator(`#${id}`);
      await setting.focus();await setting.press('Space');
      assert.equal(await setting.isChecked(), true);
    }
    await page.waitForFunction(()=>document.body.classList.contains('dark')&&document.body.classList.contains('reduced'));
    assert.equal(await page.locator('#slots').textContent(), 'água');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const contrast = await page.evaluate(() => {
      const luminance = color => {
        const [r,g,b] = color.match(/[\d.]+/g).slice(0,3).map(value => {
          const v = Number(value)/255; return v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
        });
        return .2126*r+.7152*g+.0722*b;
      };
      const fg = luminance(getComputedStyle(document.querySelector('#activity-title')).color);
      const bg = luminance(getComputedStyle(document.querySelector('.workspace')).backgroundColor);
      return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    });
    assert.ok(contrast >= 4.5, `Dark heading contrast ${contrast}`);
    await page.screenshot({path:'test-results/girafas-mobile.png',fullPage:true});
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});
test('distinct local days offer optional memory mode without changing the word or image', async () => {
  const {browser,page,failures} = await setup();
  try {
    for(let round=0;round<2;round++) {
      await page.locator('input[value="memory"]').evaluate(n=>n.closest('details').open=true);
      await inArea(page,'atividades',()=>page.locator('input[value="memory"]').check()); await construct(page,'PEIXE');
      await page.reload(); await page.locator('#experience').waitFor({state:'visible'});
    }
    const offer = page.locator('#adaptive-suggestions button[data-action="try_memory"]');
    assert.equal(await offer.count(),0);
    await page.evaluate(async () => {
      const store = await import('/storage/store.mjs');
      const {localDay} = await import('/ai/adaptive-learning/engine.mjs');
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate()-1);
      await store.mutate(state => ({
        ...state,
        events: state.events.map((event,index) => index === 0 ? {...event,day:localDay(yesterday)} : event),
      }));
    });
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    assert.equal(await page.locator('input[value="model"]').isChecked(),true);
    assert.match(await page.locator('#adapt-reason').textContent(),/2 dias diferentes/);
    const image = await page.locator('#picture').getAttribute('src');
    await offer.click();
    assert.equal(await page.locator('input[value="memory"]').isChecked(),true);
    assert.equal(await page.locator('#word').inputValue(),'peixe');
    assert.equal(await page.locator('#picture').getAttribute('src'),image);
    assert.equal(await page.locator('#word option').count(),7);
    assert.equal(await page.locator('#recommendations .related-choice').count(),6);
    await inArea(page,'responsaveis',()=>page.locator('#adult-title').click()); await inArea(page,'responsaveis',()=>page.locator('#adapt').uncheck());
    await page.waitForFunction(()=>document.querySelector('#adapt-reason').textContent.includes('desligada'));
    await page.waitForFunction(async () => {
      const {load} = await import('/storage/store.mjs');
      return (await load()).settings.adapt === false;
    });
    await page.reload(); await page.locator('#experience').waitFor({state:'visible'});
    assert.equal(await page.locator('input[value="model"]').isChecked(),true);
    assert.deepEqual(failures,[]);
    await page.screenshot({path:'test-results/girafas-desktop.png',fullPage:true});
  } finally {await browser.close();}
});
test('an incomplete first cache can retry and an incompatible update leaves the app usable offline',async()=>{
  const originalWorker=await (await fetch(URL+'/sw.js')).text();
  const candidateWorker=originalWorker.replace(/(pequenas-girafas-static-v\d+)/,'$1-incompatible-test');
  assert.notEqual(candidateWorker,originalWorker);
  let candidate=false, missingAudio=true;
  const proxy=createServer(async (request,response)=>{
    try{
      const path=request.url;
      if(path==='/sw.js'){
        response.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
        response.end(candidate?candidateWorker:originalWorker);
        return;
      }
      if(missingAudio&&path==='/assets/audio/peixe.mp3'){
        response.writeHead(503,{'Cache-Control':'no-store'});
        response.end();
        return;
      }
      if(candidate&&path==='/api/v1/catalog'){
        response.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
        response.end(JSON.stringify({version:999}));
        return;
      }
      const upstream=await fetch(new globalThis.URL(path,URL));
      response.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')||'application/octet-stream'});
      response.end(Buffer.from(await upstream.arrayBuffer()));
    }catch{
      response.writeHead(502);
      response.end();
    }
  });
  await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await browserEngine.launch();
    const context=await browser.newContext({serviceWorkers:'allow'});
    const page=await context.newPage();
    await page.goto('http://127.0.0.1:'+proxy.address().port);
    await page.locator('#experience').waitFor({state:'visible'});
    const retry=page.locator('#offline-retry');
    await retry.waitFor({state:'visible'});
    assert.match(await page.locator('#offline-status').textContent(),/Não foi possível preparar o uso offline/);
    assert.equal(await page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),false);
    missingAudio=false;
    await retry.click();
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await retry.waitFor({state:'hidden'});
    assert.match(await page.locator('#offline-status').textContent(),/disponíveis offline/);
    const previousCaches=await page.evaluate(()=>caches.keys());
    assert.equal(previousCaches.length,1);

    candidate=true;
    const result=await page.evaluate(async()=>{
      const registration=await navigator.serviceWorker.ready;
      const previous=registration.active;
      const rejected=new Promise(resolve=>{
        registration.addEventListener('updatefound',()=>{
          const worker=registration.installing;
          worker.addEventListener('statechange',()=>{
            if(worker.state==='redundant'||worker.state==='activated')resolve(worker.state);
          });
        },{once:true});
      });
      await registration.update();
      return {state:await rejected,sameWorker:navigator.serviceWorker.controller===previous};
    });
    assert.deepEqual(result,{state:'redundant',sameWorker:true});
    assert.deepEqual(await page.evaluate(()=>caches.keys()),previousCaches);

    await context.setOffline(true);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    await construct(page,'PEIXE');
    assert.match(await page.locator('#progress').textContent(),/PEIXE: 1 construção/);
  }finally{
    await browser?.close();
    await new Promise(resolve=>proxy.close(resolve));
  }
});

test('offline reload still supports word activity after caching', async () => {
  const {browser,context,page,failures} = await setup();
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true); await page.reload();
    await page.locator('#experience').waitFor({state:'visible'}); await construct(page,'PEIXE');
    assert.match(await page.locator('#feedback').textContent(),/Você construiu/);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});
test('bundled audio works even when storage and browser voices are unavailable', async () => {
  const browser = await browserEngine.launch(); const context = await browser.newContext();
  try {
    await context.addInitScript(()=>{
      Object.defineProperty(window,'indexedDB',{value:{open(){throw new Error('blocked');}}});
      Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel:()=>{}}});
    });
    const page = await context.newPage(); await page.goto(URL); await page.locator('#experience').waitFor({state:'visible'});
    await inArea(page,'atividades',()=>page.locator('#listen').click());
    await page.waitForFunction(()=>document.querySelector('#word-audio-status').textContent==='Leitura concluída.');
    await construct(page,'PEIXE');
    assert.match(await page.locator('#feedback').textContent(),/não pôde ser salvo/);
    assert.match(await page.locator('#storage-status').textContent(),/apenas na memória/);
  } finally {await browser.close();}
});

test('word and letter audio decode offline and zero volume gives feedback beside the button', async () => {
  const {browser,context,page,failures} = await setup();
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await inArea(page,'atividades',()=>page.locator('#listen').click());
    await page.waitForFunction(()=>document.querySelector('#word-audio-status').textContent==='Leitura concluída.');
    await inArea(page,'atividades',()=>page.locator('#listen-letter').click());
    await page.waitForFunction(()=>document.querySelector('#letter-audio-status').textContent==='Leitura concluída.');
    await inArea(page,'apoios',()=>page.locator('#volume').focus()); await page.keyboard.press('Home');
    await inArea(page,'atividades',()=>page.locator('#listen').click());
    assert.match(await page.locator('#word-audio-status').textContent(),/volume.*zero/);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('confirmation reads only correct words; preference persists and manual playback stays available', async () => {
  const browser = await browserEngine.launch(); const context = await browser.newContext();
  try {
    await context.addInitScript(() => {
      window.playedAudio = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function() {window.playedAudio.push(this.src); return play.call(this);};
    });
    const page = await context.newPage(); await page.goto(URL);
    await page.locator('#experience').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>window.playedAudio.length),0);
    await inArea(page,'atividades',()=>page.locator('#check').click()); await inArea(page,'atividades',()=>page.locator('#hint').click());
    assert.equal(await page.evaluate(()=>window.playedAudio.length),0);
    await inArea(page,'atividades',()=>page.locator('#clear').click()); await construct(page,'PEIXE');
    await page.waitForFunction(()=>document.querySelector('#word-audio-status').textContent==='Leitura concluída.');
    assert.equal(await page.evaluate(()=>window.playedAudio.length),1);
    await inArea(page,'apoios',()=>page.locator('#on-success-audio').uncheck());
    await page.waitForFunction(() => new Promise(resolve => {
      const request = indexedDB.open('pequenas-girafas-v1', 1);
      request.onsuccess = () => {
        const db = request.result;
        const read = db.transaction('local','readonly').objectStore('local').get('state');
        read.onsuccess = () => {db.close(); resolve(read.result?.settings.onSuccessAudio === false);};
      };
    }));
    await page.reload(); await page.locator('#experience').waitFor({state:'visible'});
    assert.equal(await page.locator('#on-success-audio').isChecked(),false);
    await construct(page,'PEIXE');
    assert.equal(await page.evaluate(()=>window.playedAudio.length),0);
    await inArea(page,'atividades',()=>page.locator('#listen').click());
    await page.waitForFunction(()=>document.querySelector('#word-audio-status').textContent==='Leitura concluída.');
    assert.equal(await page.evaluate(()=>window.playedAudio.length),1);
    await inArea(page,'apoios',()=>page.locator('#on-success-audio').check());
    await inArea(page,'apoios',()=>page.locator('#volume').focus()); await page.keyboard.press('Home');
    await inArea(page,'atividades',()=>page.locator('#repeat').click()); await construct(page,'PEIXE');
    assert.equal(await page.evaluate(()=>window.playedAudio.length),1);
  } finally {await browser.close();}
});

test('association and missing-letter activities remain freely selectable, keyboard-accessible and separately recorded', async () => {
  const {browser,page,failures,network} = await setup();
  try {
    await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="match"]').check());
    assert.equal(await page.locator('#match-options button').count(),3);
    assert.ok(!(await page.locator('#word-model').textContent()).includes('PEIXE'));
    await inArea(page,'atividades',()=>page.locator('#match-options button').filter({hasText:'MAR'}).click());
    await inArea(page,'atividades',()=>page.locator('#check').click());
    assert.equal(await page.locator('#repeat').isVisible(),false);
    assert.match(await page.locator('#progress').textContent(),/Ainda não há/);
    await inArea(page,'atividades',()=>page.locator('#hint').click());
    assert.equal(await page.locator('#word-model').textContent(),'PEIXE');
    await inArea(page,'atividades',()=>page.locator('#match-options button').filter({hasText:'PEIXE'}).focus()); await page.keyboard.press('Enter');
    await inArea(page,'atividades',()=>page.locator('#check').click());await page.locator('#repeat').waitFor({state:'visible'});
    assert.match(await page.locator('#progress').textContent(),/Associar imagem e palavra: 1/);
    assert.ok(!(await page.locator('#progress').textContent()).includes('1 construção'));
    const missing = page.locator('input[name="activity"][value="missing"]');
    await missing.press('Space');
    assert.equal(await missing.isChecked(), true);
    await inArea(page,'atividades',()=>page.locator('#word').selectOption('agua'));
    assert.equal(await page.locator('#slots .fixed').count(),3);
    await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar A',exact:true}).click());
    await inArea(page,'atividades',()=>page.locator('#check').click());assert.equal(await page.locator('#repeat').isVisible(),false);
    await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar U',exact:true}).focus());await page.keyboard.press('Enter');
    await inArea(page,'atividades',()=>page.locator('#check').click());await page.locator('#repeat').waitFor({state:'visible'});
    assert.match(await page.locator('#feedback').textContent(),/Você completou ÁGUA/);
    assert.match(await page.locator('#progress').textContent(),/Completar uma letra: 1/);
    await page.reload();await page.locator('#experience').waitFor({state:'visible'});
    assert.match(await page.locator('#progress').textContent(),/Associar imagem e palavra: 1/);
    assert.match(await page.locator('#progress').textContent(),/Completar uma letra: 1/);
    assert.equal(network.filter(request=>request.method!=='GET').length,0);
    assert.deepEqual(failures,[]);
    await page.screenshot({path:'test-results/activities-desktop.png',fullPage:true});
  } finally {await browser.close();}
});

test('desktop drag places letters out of order, swaps occupied spaces and leaves canceled drops unchanged', async () => {
  const {browser,page,failures} = await setup();
  try {
    const tile = key=>page.locator(`#letter-bank [data-letter-key="${key}"]`);
    const slot = index=>page.locator(`#slots [data-slot="${index}"]`);
    await tile('2').dragTo(slot(2));
    assert.equal(await slot(2).textContent(),'I');assert.equal(await slot(0).textContent(),'·');
    await tile('0').dragTo(page.locator('#task-title'));
    assert.equal(await tile('0').isDisabled(),false);
    await tile('0').dragTo(slot(0));
    await slot(2).dragTo(slot(0));
    assert.equal(await slot(0).textContent(),'I');assert.equal(await slot(2).textContent(),'P');
    await slot(0).dragTo(slot(2));
    for(const index of [1,3,4]) await tile(String(index)).dragTo(slot(index));
    assert.equal((await page.locator('#slots').textContent()).trim(),'PEIXE');
    await inArea(page,'atividades',()=>page.locator('#check').click());await page.locator('#repeat').waitFor({state:'visible'});
    assert.match(await page.locator('#feedback').textContent(),/Você construiu PEIXE/);
    await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="missing"]').check());
    const wrong = page.getByRole('button',{name:'Adicionar A',exact:true});
    await wrong.dragTo(slot(0));assert.equal(await slot(0).textContent(),'P');
    const right = page.getByRole('button',{name:'Adicionar I',exact:true});
    await right.dragTo(slot(2));
    await inArea(page,'atividades',()=>page.locator('#check').click());await page.locator('#repeat').waitFor({state:'visible'});
    assert.match(await page.locator('#feedback').textContent(),/Você completou PEIXE/);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('touch adds and removes letters, and drag starts without waiting on mobile', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:390,height:844}, hasTouch:true});
  try {
    await inArea(page,'atividades',()=>page.locator('#word').selectOption('agua'));
    const source = page.getByRole('button',{name:'Adicionar Á',exact:true});
    const target = page.locator('#slots [data-slot="0"]');
    await page.locator('#letter-play').evaluate(node => node.scrollIntoView({block:'center'}));
    const scroll = await page.evaluate(() => scrollY);
    await source.tap();
    assert.equal(await target.textContent(),'Á');
    await target.tap();
    assert.equal(await target.textContent(),'·');
    assert.equal(await page.evaluate(() => scrollY),scroll);

    if (browserEngine === chromium) {
      const cdp = await context.newCDPSession(page);
      const point = async locator => {
        const {x,y,width,height} = await locator.boundingBox();
        return {x:x+width/2, y:y+height/2};
      };
      const touch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      const start = await point(source);
      const end = await point(target);
      await touch('touchStart',start);
      await touch('touchMove',end);
      assert.equal(await page.locator('.letter-drag-preview').textContent(),'Á');
      assert.equal(await target.evaluate(node => node.classList.contains('drop-target')),true);
      await touch('touchCancel');
      assert.equal(await target.textContent(),'·');
      assert.equal(await page.locator('.letter-drag-preview').count(),0);

      await touch('touchStart',start);
      await touch('touchMove',{x:4,y:start.y});
      await touch('touchEnd');
      assert.equal(await target.textContent(),'·');

      await touch('touchStart',start);
      await touch('touchMove',end);
      await touch('touchEnd');
      await page.waitForFunction(() => document.querySelector('#slots [data-slot="0"]').textContent === 'Á');
      assert.equal(await page.locator('.letter-drag-preview').count(),0);
    } else {
      await source.tap();
    }
    assert.equal(await source.isDisabled(),true);
    for (const [index, letter] of [...'GUA'].entries()) {
      await inArea(page,'atividades',()=>page.getByRole('button',{name:`Adicionar ${letter}`,exact:true}).tap());
      await page.waitForFunction(([slot, value]) =>
        document.querySelector(`#slots [data-slot="${slot}"]`).textContent === value,
      [index + 1, letter], {timeout:2000});
    }
    await inArea(page,'atividades',()=>page.locator('#check').tap());
    await page.locator('#repeat').waitFor({state:'visible'});
    await inArea(page,'atividades',()=>page.locator('#word').selectOption('caranguejo'));
    await page.setViewportSize({width:320,height:700});
    await page.locator('.activity-grid').scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth));
    assert.ok(await page.locator('#letter-play button').evaluateAll(buttons =>
      buttons.every(button => button.getBoundingClientRect().width >= 44)
    ));
    await page.screenshot({path:'test-results/activities-mobile.png',fullPage:true});
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('optional advice preserves a round when ignored, follows explicit preferences and can be disabled', async () => {
  const {browser,page,failures,network} = await setup();
  try {
    assert.match(await page.locator('#adaptive-suggestions').textContent(),/Falta de registro não é dificuldade/);
    assert.match(await page.locator('#semantic-note').textContent(),/realiza a ação NADAR/);
    await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar P',exact:true}).click());
    await inArea(page,'atividades',()=>page.locator('#ignore-advice').click());
    assert.equal(await page.locator('#slots [data-slot="0"]').textContent(),'P');
    assert.equal(await page.locator('#adaptive-suggestions button').count(),0);
    assert.match(await page.locator('#adaptive-status').textContent(),/Continue por aqui/);
    await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());
    await inArea(page,'responsaveis',()=>page.locator('#category-interest').selectOption('animal'));
    await inArea(page,'responsaveis',()=>page.locator('#exploration-goal').selectOption('new'));
    await inArea(page,'responsaveis',()=>page.locator('#preferred-activity').selectOption('missing'));
    assert.equal(await page.locator('#recommendations .related-choice').first().locator('strong').textContent(),'POLVO');
    const suggestion=page.locator('#adaptive-suggestions button[data-action="new_word"]');
    assert.equal(await suggestion.getAttribute('data-word-id'),'polvo');
    await inArea(page,'atividades',()=>suggestion.click());
    assert.equal(await page.locator('#word').inputValue(),'polvo');
    assert.equal(await page.locator('input[name="activity"][value="missing"]').isChecked(),true);
    assert.match(await page.locator('#progress').textContent(),/Ainda não há/);
    await inArea(page,'responsaveis',()=>page.locator('#adapt').uncheck());
    assert.equal(await page.locator('#adaptive-suggestions button').count(),0);
    assert.equal(await page.locator('#word option').count(),7);
    assert.equal(await page.locator('#recommendations .related-choice').count(),6);
    await page.waitForFunction(() => new Promise(resolve=>{
      const request=indexedDB.open('pequenas-girafas-v1',1);
      request.onsuccess=()=>{const db=request.result;const read=db.transaction('local','readonly').objectStore('local').get('state');read.onsuccess=()=>{db.close();resolve(read.result?.settings.adapt===false && read.result?.settings.preferredActivity==='missing');};};
    }));
    await page.reload();await page.locator('#experience').waitFor({state:'visible'});
    assert.equal(await page.locator('#category-interest').inputValue(),'animal');
    assert.match(await page.locator('#adaptive-status').textContent(),/Personalização desligada/);
    assert.equal(network.filter(request=>request.method!=='GET').length,0);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('completed evidence records only day and presentation; revisits preserve legacy unknown dates', async () => {
  const {browser,page,failures} = await setup();
  try {
    await page.locator('input[value="memory"]').evaluate(n=>n.closest('details').open=true);
    await inArea(page,'atividades',()=>page.locator('input[value="memory"]').check());await construct(page,'PEIXE');
    const first=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events[0];});
    assert.match(first.day,/^\d{4}-\d{2}-\d{2}$/);assert.equal(first.contextId,'build:upper:image-v1');
    assert.equal(first.hintUsed,false);assert.equal(first.modelUsed,false);assert.equal(first.audioRequested,false);
    assert.ok(!('responseTime' in first) && !('timestamp' in first));
    await page.reload();await page.locator('#experience').waitFor({state:'visible'});
    await page.locator('input[value="memory"]').evaluate(n=>n.closest('details').open=true);
    await inArea(page,'atividades',()=>page.locator('input[value="memory"]').check());await construct(page,'PEIXE');
    assert.match(await page.locator('#skill-evidence [data-activity="build"]').textContent(),/2 sessões, 1 dia local/);
    assert.match(await page.locator('#adapt-reason').textContent(),/pelo menos dois dias/);
    await page.evaluate(async()=>{
      const store=await import('/storage/store.mjs');
      await store.record({wordId:'mar',sessionId:'legacy',support:'assisted',outcome:'completed'});
      await store.record({wordId:'agua',sessionId:'past',activity:'match',support:'independent',outcome:'completed',day:'2020-01-01',contextId:'match:upper:image-v1'});
    });
    await page.reload();await page.locator('#experience').waitFor({state:'visible'});
    const review=page.locator('#adaptive-suggestions button[data-action="review"]');
    assert.equal(await review.getAttribute('data-word-id'),'agua');
    assert.match(await review.locator('..').textContent(),/não significa.*esquecimento/);
    await inArea(page,'atividades',()=>review.focus());await page.keyboard.press('Enter');
    assert.equal(await page.locator('#word').inputValue(),'agua');
    assert.equal(await page.locator('input[name="activity"][value="match"]').isChecked(),true);
    const options = page.locator('#word-options > summary');
    assert.equal(await options.isVisible(),true);
    assert.equal(await page.locator('#word').isHidden(),true);
    await options.press('Enter');
    assert.equal(await page.locator('#word').isVisible(),true);
    await inArea(page,'atividades',()=>page.locator('#word').selectOption('mar'));
    assert.match(await page.locator('#skill-evidence [data-activity="build"]').textContent(),/1 registro sem data/);
    const legacy=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events.find(e=>e.sessionId==='legacy');});
    assert.equal(legacy.day,undefined);
    await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());
    await page.screenshot({path:'test-results/adaptive-evidence.png',fullPage:true});
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

async function selectImage(page, id) {
  const options = page.locator('#picture-options');
  if (await options.getAttribute('open') === null) await options.locator(':scope > summary').click();
  await inArea(page,'atividades',()=>page.locator('#presentation-select').selectOption(id));
}

test('mobile illustrations stay with the letters and rotate between visits', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:390,height:740}});
  try {
    const currentImage = () => page.locator('#presentation-select').inputValue();
    const word = page.locator('#word');
    assert.equal(await currentImage(), 'image-v1');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    for (const id of ['image-v2', 'image-v3', 'image-v1']) {
      await page.reload();
      await page.locator('#experience').waitFor({state:'visible'});
      assert.equal(await currentImage(), id);
    }
    await page.locator('.activity-grid').evaluate(grid => {
      window.scrollTo(0, window.scrollY + grid.getBoundingClientRect().top + 80);
    });
    const picture = await page.locator('#picture').boundingBox();
    const letters = await page.locator('#letter-bank').boundingBox();
    assert.ok(picture.y >= 0 && picture.width >= 112);
    assert.ok(picture.y + picture.height < letters.y && letters.y + letters.height < 740);
    await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar P',exact:true}).click());
    assert.equal(await page.locator('#slots [data-slot="0"]').textContent(),'P');
    assert.equal(await currentImage(), 'image-v1');

    await go(page,'atividades');await word.selectOption('polvo');
    assert.equal(await currentImage(), 'image-v1');
    await go(page,'atividades');await word.selectOption('mar');
    assert.equal(await currentImage(), 'image-v1');
    await go(page,'atividades');await word.selectOption('polvo');
    assert.equal(await currentImage(), 'image-v2');
    await selectImage(page, 'image-v1');
    await go(page,'atividades');await word.selectOption('peixe');
    assert.equal(await currentImage(), 'image-v2');
    await go(page,'atividades');await word.selectOption('polvo');
    assert.equal(await currentImage(), 'image-v2');
    assert.match(await page.locator('#progress').textContent(), /Ainda não há/);

    await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());
    await inArea(page,'responsaveis',()=>page.locator('#delete').click());
    await inArea(page,'responsaveis',()=>page.locator('#confirm-delete').click());
    await page.waitForFunction(() => document.querySelector('#data-feedback').textContent.includes('apagados'));
    assert.equal(await word.inputValue(), 'peixe');
    assert.equal(await currentImage(), 'image-v1');
    await go(page,'atividades');await word.selectOption('polvo');
    assert.equal(await currentImage(), 'image-v1');
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('PEIXE changes visual context offline and CARANGUEJO has its own history',async()=>{
  const {browser,context,page,failures}=await setup();
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await go(page,'atividades');
    await page.locator('input[name="activity"][value="match"]').check();
    const offer=page.locator('#adaptive-suggestions button[data-action="new_image"]');
    assert.equal(await offer.count(),0);
    const finish=async word=>{
      await page.locator('#match-options button').filter({hasText:word}).click();
      await page.locator('#check').click();
      await page.locator('#repeat').waitFor({state:'visible'});
    };
    await finish('PEIXE');
    assert.equal(await offer.getAttribute('data-image-id'),'image-v3');
    await offer.click();
    assert.equal(await page.locator('#word').inputValue(),'peixe');
    assert.equal(await page.locator('#presentation-select').inputValue(),'image-v3');
    const records=()=>page.evaluate(async()=>{
      const {load}=await import('/storage/store.mjs');
      return (await load()).events.map(({wordId,visualIds})=>[wordId,visualIds]);
    });
    assert.deepEqual(await records(),[['peixe',['image-v1']]]);
    await finish('PEIXE');
    const crab=page.locator('#recommendations .related-choice').filter({hasText:'CARANGUEJO'});
    assert.match(await crab.textContent(),/compartilha tema com/);
    const panel=crab.locator('xpath=ancestor::details[1]');
    if(await panel.count() && !await panel.getAttribute('open') && await crab.isHidden()) await panel.locator('summary').click();
    await crab.click();
    assert.equal(await page.locator('#word').inputValue(),'caranguejo');
    assert.equal((await records()).length,2);
    await finish('CARANGUEJO');
    assert.deepEqual(await records(),[['peixe',['image-v1']],['peixe',['image-v3']],['caranguejo',['image-v1']]]);
    assert.deepEqual(failures,[]);
  }finally{await browser.close();}
});

test('visual choice preserves the word and in-progress letters, records mixed rounds and allows manual image changes', async () => {
  const {browser,page,failures} = await setup();
  try {
    await page.evaluate(()=>{
      window.visualPlayCount=0;const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){window.visualPlayCount++;return play.call(this);};
    });
    assert.match(await page.locator('#image-status').textContent(),/Imagem 1 de 3/);
    await selectImage(page, 'image-v2');
    assert.equal(await page.locator('#word').inputValue(),'peixe');
    assert.match(await page.locator('#picture').getAttribute('src'),/peixe-azul/);
    assert.equal(await page.evaluate(()=>window.visualPlayCount),0);
    await construct(page,'PEIXE');
    let record=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events.at(-1);});
    assert.deepEqual(record.visualIds,['image-v2']);assert.equal(record.contextId,'build:upper:image-v2');
    assert.equal(await page.locator('#adaptive-suggestions button[data-action="new_image"]').count(),0);
    await selectImage(page, 'image-v3');
    await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar P',exact:true}).click());
    await selectImage(page, 'image-v1');
    await page.locator('#picture-comparison > summary').click();
    const comparison=page.locator('#picture-comparison-grid');
    await comparison.locator('img').first().waitFor({state:'visible'});
    assert.equal(await comparison.locator('img').count(),3);
    assert.deepEqual(await comparison.locator('img').evaluateAll(images=>images.map(img=>img.getAttribute('src'))),
      ['/assets/peixe.svg','/assets/peixe-azul.svg','/assets/peixe-mar.svg']);
    assert.equal(await page.locator('#presentation-select').inputValue(),'image-v1');
    const thirdImage=comparison.locator('[data-image-id="image-v3"]');
    await thirdImage.focus();
    await page.keyboard.press('Enter');
    assert.equal(await thirdImage.getAttribute('aria-pressed'),'true');
    assert.equal(await thirdImage.evaluate(node=>node===document.activeElement),true);
    assert.equal(await page.locator('#presentation-select').inputValue(),'image-v3');
    assert.equal(await page.locator('#picture').getAttribute('src'),'/assets/peixe-mar.svg');
    assert.equal(await page.locator('#slots [data-slot="0"]').textContent(),'P');
    assert.equal(await page.evaluate(()=>window.visualPlayCount),1);
    await construct(page,'EIXE');
    record=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events.at(-1);});
    assert.deepEqual(record.visualIds,['image-v3','image-v1']);assert.match(record.contextId,/image-mixed/);
    assert.match(await page.locator('#visual-evidence-note').textContent(),/1 rodada com troca/);
    await inArea(page,'atividades',()=>page.locator('#theme').selectOption('frutas'));
    await page.locator('#word').selectOption('abacaxi');
    assert.equal(await page.locator('#picture-options').getAttribute('open'),null);
    assert.equal(await page.locator('#presentation-select option').count(),2);
    assert.equal(await page.locator('#next-image').isVisible(),true);
    await page.locator('#next-image').click();
    assert.equal(await page.locator('#word').inputValue(),'abacaxi');
    assert.equal(await page.locator('#picture').getAttribute('src'),'/assets/abacaxi-em-aneis.webp');
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('new illustrations decode offline and work with association and missing-letter activities', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:390,height:844}});
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);
    await inArea(page,'atividades',()=>page.locator('#word').selectOption('polvo'));
    await selectImage(page, 'image-v3');
    await page.waitForFunction(()=>{const img=document.querySelector('#picture');return img.complete&&img.naturalWidth>0;});
    await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="match"]').check());
    await inArea(page,'atividades',()=>page.locator('#match-options').getByRole('button',{name:'POLVO',exact:true}).click());
    await inArea(page,'atividades',()=>page.locator('#check').click());await page.locator('#repeat').waitFor({state:'visible'});
    let record=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events.at(-1);});
    assert.equal(record.activity,'match');assert.deepEqual(record.visualIds,['image-v3']);
    await inArea(page,'atividades',()=>page.locator('#word').selectOption('agua'));
    await selectImage(page, 'image-v2');
    await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="missing"]').check());
    await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar U',exact:true}).click());
    await inArea(page,'atividades',()=>page.locator('#check').click());await page.locator('#repeat').waitFor({state:'visible'});
    record=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events.at(-1);});
    assert.equal(record.contextId,'missing:upper:image-v2:gap-2');
    for(const word of ['peixe','polvo','agua']) {
      await inArea(page,'atividades',()=>page.locator('#word').selectOption(word));
      for(const id of ['image-v1','image-v2','image-v3']) {
        await selectImage(page, id);
        await page.waitForFunction(()=>{const img=document.querySelector('#picture');return img.complete&&img.naturalWidth>0;});
        if(id!=='image-v1') await inArea(page,'atividades',()=>page.locator('.picture-card').screenshot({path:`test-results/visual-${word}-${id}.png`}));
      }
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('astronomy is freely selected, keeps both themes records and works offline with accents and local audio',async()=>{
 const {browser,context,page,failures,network}=await setup();
 try{
  await construct(page,'PEIXE');
  await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('PEIXE:'));
  await inArea(page,'atividades',()=>page.locator('#theme').selectOption('astronomia'));
  assert.equal(await page.locator('#activity-title').textContent(),'Astronomia');
  assert.equal(await page.locator('#word option').count(),5);
  assert.equal(await page.locator('#word').inputValue(),'lua');
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.waitForFunction(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).settings.themeId==='astronomia';});
  await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});
  assert.equal(await page.locator('#theme').inputValue(),'astronomia');
  await construct(page,'LUA');
  await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('LUA:'));
  assert.match(await page.locator('#progress').textContent(),/PEIXE:/);
  await inArea(page,'atividades',()=>page.locator('#word').selectOption('ceu'));
  await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="missing"]').check());
  await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar É',exact:true}).click());await inArea(page,'atividades',()=>page.locator('#check').click());
  await page.locator('#repeat').waitFor({state:'visible'});
  assert.match(await page.locator('#feedback').textContent(),/CÉU/);
  await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('CÉU:'));
  await inArea(page,'atividades',()=>page.locator('#word').selectOption('planeta'));await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="match"]').check());
  await inArea(page,'atividades',()=>page.locator('#match-options button').filter({hasText:'PLANETA'}).click());await inArea(page,'atividades',()=>page.locator('#check').click());
  await page.locator('#repeat').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('PLANETA:'));
  assert.equal(await page.evaluate(async()=>{
   const ctx=new (window.AudioContext||window.webkitAudioContext)();
   try{for(const id of ['lua','sol','estrela','ceu','planeta']){
    const image=await fetch('/assets/'+id+'.svg');if(!image.ok)return false;
    const response=await fetch('/assets/audio/'+id+'.mp3');if(!response.ok)return false;
    const decoded=await ctx.decodeAudioData(await response.arrayBuffer());if(decoded.duration<=0)return false;
   }return true;}finally{await ctx.close();}
  }),true);
  await page.screenshot({path:'test-results/astronomia-desktop.png',fullPage:true});
  await page.evaluate(()=>Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel:()=>{}},configurable:true}));
  for(const id of ['lua','sol','estrela','ceu','planeta']){
    await inArea(page,'atividades',()=>page.locator('#word').selectOption(id));await inArea(page,'atividades',()=>page.locator('#listen').click());
    await page.waitForFunction(()=>document.querySelector('#word-audio-status').textContent==='Leitura concluída.');
    await inArea(page,'atividades',()=>page.locator('#picture').screenshot({path:'test-results/astronomia-'+id+'.png'}));
  }
  await inArea(page,'atividades',()=>page.locator('#theme').selectOption('fundo-do-mar'));
  assert.equal(await page.locator('#word option').count(),7);
  assert.match(await page.locator('#progress').textContent(),/LUA:/);
  assert.equal(network.filter(request=>request.method!=='GET').length,0);
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});


test('next word cycles within the selected theme by click and keyboard without recording skipped rounds',async()=>{
 const {browser,page,failures}=await setup({viewport:{width:390,height:844}});
 try{
  await inArea(page,'atividades',()=>page.locator('#theme').selectOption('astronomia'));
  await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar L',exact:true}).click());
  await inArea(page,'atividades',()=>page.getByRole('button',{name:'Próxima palavra',exact:true}).click());
  assert.equal(await page.locator('#word').inputValue(),'sol');
  assert.match(await page.locator('#feedback').textContent(),/Próxima palavra: SOL/);
  assert.match(await page.locator('#progress').textContent(),/Ainda não há/);
  await page.keyboard.press('Enter');assert.equal(await page.locator('#word').inputValue(),'estrela');
  await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="match"]').check());
  await inArea(page,'atividades',()=>page.locator('#word').selectOption('planeta'));await inArea(page,'atividades',()=>page.locator('#next-word').click());
  assert.equal(await page.locator('#word').inputValue(),'lua');
  assert.equal(await page.locator('input[name="activity"][value="match"]').isChecked(),true);
  await inArea(page,'atividades',()=>page.locator('#match-options button').filter({hasText:'LUA'}).click());await inArea(page,'atividades',()=>page.locator('#check').click());
  await page.locator('#repeat').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('LUA:'));
  await inArea(page,'atividades',()=>page.locator('#next-word').click());assert.equal(await page.locator('#word').inputValue(),'sol');
  assert.match(await page.locator('#progress').textContent(),/Associar imagem e palavra: 1/);
  assert.ok(!(await page.locator('#progress').textContent()).includes('SOL:'));
  const events=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events;});
  assert.equal(events.length,1);assert.equal(events[0].wordId,'lua');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(failures,[]);
  await page.screenshot({path:'test-results/proxima-palavra-mobile.png',fullPage:true});
 }finally{await browser.close();}
});


test('Nature and Fruits preserve accents, records and next-word cycles with all new audio offline',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await inArea(page,'atividades',()=>page.locator('#theme').selectOption('natureza'));
  assert.equal(await page.locator('#word option').count(),6);
  await construct(page,'FLOR');await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('FLOR:'));
  await inArea(page,'atividades',()=>page.locator('#word').selectOption('arvore'));
  await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="missing"]').check());
  // ÁRVORE has gap index 3 in the first round.
  await inArea(page,'atividades',()=>page.getByRole('button',{name:'Adicionar O',exact:true}).click());await inArea(page,'atividades',()=>page.locator('#check').click());
  await page.locator('#repeat').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('ÁRVORE:'));
  await inArea(page,'atividades',()=>page.locator('#word').selectOption('jardim'));await inArea(page,'atividades',()=>page.locator('#next-word').click());
  assert.equal(await page.locator('#word').inputValue(),'flor');
  await inArea(page,'atividades',()=>page.locator('#theme').selectOption('frutas'));assert.equal(await page.locator('#word option').count(),6);
  await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="build"]').check());
  await construct(page,'MAÇÃ');await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('MAÇÃ:'));
  await inArea(page,'atividades',()=>page.locator('#word').selectOption('pessego'));await inArea(page,'atividades',()=>page.locator('input[name="activity"][value="match"]').check());
  await inArea(page,'atividades',()=>page.locator('#match-options button').filter({hasText:'PÊSSEGO'}).click());await inArea(page,'atividades',()=>page.locator('#check').click());
  await page.locator('#repeat').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('PÊSSEGO:'));
  assert.match(await page.locator('#progress').textContent(),/ÁRVORE:/);
  await inArea(page,'atividades',()=>page.locator('#next-word').click());assert.equal(await page.locator('#word').inputValue(),'maca');
  await page.evaluate(()=>Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel:()=>{}},configurable:true}));
  await page.evaluate(()=>{
   const AudioOriginal=window.Audio;window.audioDiagnostics=[];
   window.Audio=function(source){
    const audio=new AudioOriginal(source),play=audio.play.bind(audio);
    audio.play=()=>play().catch(error=>{window.audioDiagnostics.push({source,name:error.name,message:error.message});throw error;});
    audio.addEventListener('error',()=>{if(audio.error)window.audioDiagnostics.push({source,code:audio.error.code,message:audio.error.message});});
    return audio;
   };
  });
  for(const [theme,words] of [['natureza',['flor','grama','folha','arvore','semente','jardim']],['frutas',['maca','pera','laranja','abacaxi','manga','pessego']]]){
   await inArea(page,'atividades',()=>page.locator('#theme').selectOption(theme));
   for(const id of words){
    await inArea(page,'atividades',()=>page.locator('#word').selectOption(id));await inArea(page,'atividades',()=>page.locator('#listen').click());
    try {await page.waitForFunction(()=>{const status=document.querySelector('#word-audio-status').textContent;return status==='Leitura concluída.'||status.includes('Não foi possível');});}
    catch(error){throw new Error('Áudio '+id+': '+await page.locator('#word-audio-status').textContent(),{cause:error});}
    assert.equal(await page.locator('#word-audio-status').textContent(),'Leitura concluída.','Áudio '+id+' '+JSON.stringify(await page.evaluate(()=>window.audioDiagnostics)));
    await inArea(page,'atividades',()=>page.locator('#picture').screenshot({path:'test-results/'+theme+'-'+id+'.png'}));
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.screenshot({path:'test-results/'+theme+'-mobile.png',fullPage:true});
  }
  assert.equal(network.filter(request=>request.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});


test('optional review list preserves original activities, separates dates and updates only after completion',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  await page.evaluate(async()=>{
   const store=await import('/storage/store.mjs');const {localDay}=await import('/ai/adaptive-learning/engine.mjs');
   const old=new Date(),future=new Date();old.setDate(old.getDate()-10);future.setDate(future.getDate()+3);
   await store.mutate(state=>({...state,settings:{...state.settings,preferredActivity:'build',reviewAfterDays:7},events:[
    {wordId:'mar',sessionId:'old',activity:'match',outcome:'completed',support:'assisted',day:localDay(old)},
    {wordId:'concha',sessionId:'legacy',activity:'build',outcome:'completed',support:'independent'},
    {wordId:'polvo',sessionId:'future',activity:'missing',outcome:'completed',support:'independent',day:localDay(future)}]}));
  });
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);
  await page.reload();await page.locator('#experience').waitFor({state:'visible'});await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());
  assert.match(await page.locator('#review-status').textContent(),/Opções com intervalo atingido: 1/);
  assert.match(await page.locator('#review-status').textContent(),/Sem data para calcular intervalo: 1/);assert.match(await page.locator('#review-status').textContent(),/Com data a conferir: 1/);
  assert.equal(await page.locator('#review-list button').count(),1);
  assert.equal(await page.locator('#review-list button').getAttribute('data-activity'),'match');
  await inArea(page,'atividades',()=>page.locator('#theme').selectOption('astronomia'));assert.equal(await page.locator('#review-list button').count(),0);
  assert.match(await page.locator('#review-status').textContent(),/falta de registro não é dificuldade/);
  await inArea(page,'atividades',()=>page.locator('#theme').selectOption('fundo-do-mar'));
  await inArea(page,'responsaveis',()=>page.locator('#adapt').uncheck());assert.equal(await page.locator('#review-list button').count(),0);
  assert.equal(await page.locator('#word option').count(),7);
  await inArea(page,'responsaveis',()=>page.locator('#adapt').check());await inArea(page,'responsaveis',()=>page.locator('#review-list button').click());
  assert.equal(await page.locator('#word').inputValue(),'mar');
  assert.equal(await page.locator('input[name="activity"][value="match"]').isChecked(),true);
  const before=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');return (await store.load()).events.length;});assert.equal(before,3);
  await inArea(page,'atividades',()=>page.locator('#match-options button').filter({hasText:'MAR'}).click());await inArea(page,'atividades',()=>page.locator('#check').click());
  await page.locator('#repeat').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelectorAll('#review-list button').length===0);
  assert.match(await page.locator('#review-status').textContent(),/Atividades com registro datado mais recente: 1/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(network.filter(request=>request.method!=='GET').length,0);assert.deepEqual(failures,[]);
  await page.screenshot({path:'test-results/revisitas-mobile.png',fullPage:true});
 }finally{await browser.close();}
});

test('deleting records in another tab refreshes history, preferences, library and report offline',async()=>{
  const {browser,context,page,failures}=await setup();
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    const other=await context.newPage();
    await other.goto(URL);
    await other.locator('#experience').waitFor({state:'visible'});
    await context.setOffline(true);
    await construct(page,'PEIXE');
    await go(page,'apoios');
    await page.locator('#dark').check();
    await page.locator('#nav-historias').click();
    await page.locator('#story-title').fill('História fictícia');
    await page.locator('#story-add-page').click();
    await page.locator('#story-save').click();
    await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));
    await go(page,'responsaveis');
    await page.locator('#generate-report').click();
    const preview=page.locator('#report-preview');
    await preview.waitFor({state:'visible'});
    assert.equal(await preview.locator('[data-word-id="peixe"]').count(),1);

    const print=page.locator('#print-report');
    assert.equal(await print.isEnabled(),true);
    await page.evaluate(()=>{window.reportPrintCalls=0;window.print=()=>{window.reportPrintCalls++;};});
    await go(other,'responsaveis');
    await other.locator('#delete').click();
    await other.locator('#confirm-delete').click();
    await preview.waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.querySelector('#data-feedback').textContent.includes('apagados em outra aba'));
    assert.match(await page.locator('#progress').textContent(),/Ainda não há/);
    assert.equal(await page.locator('#dark').isChecked(),false);
    assert.equal(await page.locator('#story-pages li').count(),0);
    assert.equal(await page.getByText('História fictícia',{exact:true}).count(),0);
    assert.equal(await print.isDisabled(),true);
    assert.equal(await preview.locator('[data-word-id]').count(),0);
    assert.match(await page.locator('#report-status').textContent(),/apagados em outra aba/);
    await print.evaluate(button=>button.click());
    assert.equal(await page.evaluate(()=>window.reportPrintCalls),0);

    await page.locator('#generate-report').click();
    await preview.waitFor({state:'visible'});
    assert.equal(await preview.locator('[data-word-id]').count(),0);
    assert.deepEqual(failures,[]);
  }finally{await browser.close();}
});

test('local report filters offline records, prints a checked snapshot and blocks erased data',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  const dates=await page.evaluate(async()=>{
   const store=await import('/storage/store.mjs');const {localDay}=await import('/ai/adaptive-learning/engine.mjs');
   const old=new Date(),future=new Date();old.setDate(old.getDate()-10);future.setDate(future.getDate()+2);
   const today=localDay();await store.mutate(state=>({...state,events:[
    {wordId:'maca',sessionId:'private-session',activity:'build',outcome:'completed',support:'independent',day:today,hintUsed:false,audioRequested:true},
    {wordId:'maca',activity:'match',outcome:'completed',support:'assisted',day:today,hintUsed:true},
    {wordId:'pessego',activity:'build',outcome:'completed'},
    {wordId:'mar',activity:'build',outcome:'completed',day:localDay(old)},
    {wordId:'sol',activity:'build',outcome:'completed',day:localDay(future)}]}));return {today};
  });
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());
  const records=()=>page.evaluate(async()=>JSON.stringify((await (await import('/storage/store.mjs')).load()).events));const before=await records();
  await inArea(page,'responsaveis',()=>page.locator('#report-theme').selectOption('frutas'));await inArea(page,'responsaveis',()=>page.locator('#report-period').selectOption('range'));await inArea(page,'responsaveis',()=>page.locator('#report-from').fill(dates.today));await inArea(page,'responsaveis',()=>page.locator('#report-to').fill(dates.today));
  await inArea(page,'responsaveis',()=>page.locator('#generate-report').focus());await page.keyboard.press('Enter');await page.locator('#report-preview').waitFor({state:'visible'});
  assert.match(await page.locator('#report-preview').textContent(),/2 conclusões datadas/);assert.match(await page.locator('#report-preview').textContent(),/1 conclusão sem data/);
  assert.equal(await page.locator('#report-preview .report-row').count(),3);assert.match(await page.locator('#report-preview').textContent(),/PÊSSEGO/);assert.doesNotMatch(await page.locator('#report-preview').textContent(),/private-session/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:'test-results/relatorio-mobile.png',fullPage:true});
  await page.evaluate(()=>{window.print=()=>{window.printedReport=document.querySelector('#report-print-root').textContent;window.dispatchEvent(new Event('afterprint'));};});
  await inArea(page,'responsaveis',()=>page.locator('#print-report').click());await page.waitForFunction(()=>Boolean(window.printedReport));assert.match(await page.evaluate(()=>window.printedReport),/MAÇÃ/);assert.equal(await page.locator('#report-print-root').count(),0);assert.equal(await records(),before);
  await inArea(page,'responsaveis',()=>page.locator('#report-undated').uncheck());assert.equal(await page.locator('#print-report').isDisabled(),true);await inArea(page,'responsaveis',()=>page.locator('#generate-report').click());await page.locator('#report-preview').waitFor({state:'visible'});assert.equal(await page.locator('#report-preview .report-row').count(),2);
  await page.evaluate(async()=>{window.printedReport=null;await (await import('/storage/store.mjs')).erase();});await inArea(page,'responsaveis',()=>page.locator('#print-report').click());await page.waitForFunction(()=>document.querySelector('#report-preview').hidden);assert.equal(await page.evaluate(()=>window.printedReport),null);assert.match(await page.locator('#report-status').textContent(),/registros mudaram/);
  await inArea(page,'responsaveis',()=>page.locator('#generate-report').click());await page.locator('#report-preview').waitFor({state:'visible'});assert.match(await page.locator('#report-preview').textContent(),/0 conclusões datadas/);await inArea(page,'responsaveis',()=>page.locator('#clear-report').click());assert.equal(await page.locator('#report-preview').isHidden(),true);
  assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('phrases work by keyboard offline, preserve duplicate words and never mix with word records',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});
  const events=()=>page.evaluate(async()=>JSON.stringify((await (await import('/storage/store.mjs')).load()).events));const before=await events();
  await inArea(page,'atividades',()=>page.locator('#phrase-check').click());assert.match(await page.locator('#phrase-feedback').textContent(),/Vamos explorar/);
  await inArea(page,'atividades',()=>page.locator('#phrase-bank button[data-token-key="2"]').focus());await page.keyboard.press('Enter');
  await inArea(page,'atividades',()=>page.locator('#phrase-hint').click());assert.match(await page.locator('#phrase-feedback').textContent(),/posição 1, use O/);assert.equal(await page.locator('#phrase-slots button').count(),1);
  await inArea(page,'atividades',()=>page.locator('#phrase-slots button').focus());await page.keyboard.press('Enter');assert.equal(await page.locator('#phrase-slots button').count(),0);
  await inArea(page,'atividades',()=>page.locator('#phrase-show-model').check());assert.equal(await page.locator('#phrase-model').textContent(),'O PEIXE NADA.');
  await inArea(page,'apoios',()=>page.locator('#on-success-audio').uncheck());
  for(const key of ['0','1','2']){await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).focus());await page.keyboard.press('Enter');}
  await inArea(page,'atividades',()=>page.locator('#phrase-check').click());assert.match(await page.locator('#phrase-feedback').textContent(),/Você organizou/);assert.equal(await page.locator('#phrase-audio-status').textContent(),'');
  await inArea(page,'atividades',()=>page.locator('#phrase-next').click());assert.equal(await page.locator('#phrase-choice').inputValue(),'frase-polvo');assert.equal(await page.locator('#phrase-slots button').count(),0);assert.equal(await page.locator('#phrase-model').isHidden(),true);
  await inArea(page,'atividades',()=>page.locator('#phrase-theme').selectOption('frutas'));await inArea(page,'atividades',()=>page.locator('#phrase-show-model').check());assert.equal(await page.locator('#phrase-model').textContent(),'A MAÇÃ É UMA FRUTA.');
  for(const key of ['4','1','2','3','0'])await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).click());await inArea(page,'atividades',()=>page.locator('#phrase-check').click());assert.match(await page.locator('#phrase-feedback').textContent(),/Vamos explorar/);
  await inArea(page,'atividades',()=>page.locator('#phrase-reset').click());for(const key of ['0','1','2','3','4'])await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).click());await inArea(page,'atividades',()=>page.locator('#phrase-check').click());assert.match(await page.locator('#phrase-feedback').textContent(),/Você organizou/);
  await inArea(page,'apoios',()=>page.locator('#lowercase').check());assert.equal(await page.locator('#phrase-slots button').first().textContent(),'a');assert.equal(await events(),before);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await inArea(page,'atividades',()=>page.locator('#frases').screenshot({path:'test-results/frases-mobile.png'}));await page.setViewportSize({width:320,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.reload();await page.locator('#experience').waitFor({state:'visible'});assert.equal(await page.locator('#phrase-slots button').count(),0);assert.equal(await events(),before);
  assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('all eight fixed phrases play app audio without browser voices and honor zero volume',async()=>{
 const {browser,page,failures}=await setup();
 try{
  await page.evaluate(()=>Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel:()=>{}},configurable:true}));
  for(const [theme,ids] of [['fundo-do-mar',['frase-peixe','frase-polvo']],['astronomia',['frase-lua','frase-sol']],['natureza',['frase-flor','frase-arvore']],['frutas',['frase-maca','frase-pera']]]){
   await inArea(page,'atividades',()=>page.locator('#phrase-theme').selectOption(theme));
   for(const id of ids){await inArea(page,'atividades',()=>page.locator('#phrase-choice').selectOption(id));await inArea(page,'atividades',()=>page.locator('#phrase-listen').click());await page.waitForFunction(()=>document.querySelector('#phrase-audio-status').textContent==='Leitura concluída.');}
  }
  for(const key of ['0','1','2','3','4'])await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).click());await inArea(page,'atividades',()=>page.locator('#phrase-check').click());await page.waitForFunction(()=>document.querySelector('#phrase-audio-status').textContent==='Leitura concluída.');
  await inArea(page,'apoios',()=>page.locator('#volume').fill('0'));await page.locator('#volume').dispatchEvent('change');await inArea(page,'atividades',()=>page.locator('#phrase-listen').click());assert.match(await page.locator('#phrase-audio-status').textContent(),/volume da leitura está em zero/);
  await inArea(page,'atividades',()=>page.locator('#phrase-stop').click());assert.equal(await page.locator('#phrase-audio-status').textContent(),'Leitura interrompida.');assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('optional continuations preserve an unfinished phrase until explicit choice and work offline by keyboard',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});
  const records=()=>page.evaluate(async()=>JSON.stringify((await (await import('/storage/store.mjs')).load()).events));const before=await records();
  await inArea(page,'atividades',()=>page.locator('#phrase-bank button[data-token-key="0"]').click());await inArea(page,'atividades',()=>page.locator('#phrase-continuations summary').click());assert.equal(await page.locator('#phrase-use-continuation').isDisabled(),true);
  await inArea(page,'atividades',()=>page.locator('#phrase-complement').selectOption('frase-peixe-1'));assert.equal(await page.locator('#phrase-continuation-preview').textContent(),'O PEIXE NADA NO MAR.');assert.equal(await page.locator('#phrase-slots button').count(),1);assert.equal(await page.locator('#phrase-bank button').count(),3);
  await inArea(page,'atividades',()=>page.locator('#phrase-action').selectOption('viver'));assert.equal(await page.locator('#phrase-continuation-preview').textContent(),'O PEIXE VIVE NA ÁGUA.');assert.equal(await page.locator('#phrase-slots button').count(),1);
  await inArea(page,'atividades',()=>page.locator('#phrase-use-continuation').focus());await page.keyboard.press('Enter');assert.equal(await page.locator('#phrase-slots button').count(),0);assert.equal(await page.locator('#phrase-bank button').count(),5);assert.equal(await page.locator('#phrase-use-continuation').isDisabled(),true);
  await inArea(page,'atividades',()=>page.locator('#phrase-show-model').check());assert.equal(await page.locator('#phrase-model').textContent(),'O PEIXE VIVE NA ÁGUA.');await inArea(page,'apoios',()=>page.locator('#on-success-audio').uncheck());
  for(const key of ['0','1','2','3','4']){await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).focus());await page.keyboard.press('Enter');}await inArea(page,'atividades',()=>page.locator('#phrase-check').click());assert.match(await page.locator('#phrase-feedback').textContent(),/Você organizou/);
  await inArea(page,'atividades',()=>page.locator('#phrase-action').selectOption('nadar'));assert.equal(await page.locator('#phrase-slots button').count(),5);await inArea(page,'atividades',()=>page.locator('#phrase-reset').click());await inArea(page,'atividades',()=>page.locator('#phrase-show-model').check());assert.equal(await page.locator('#phrase-model').textContent(),'O PEIXE VIVE NA ÁGUA.');
  await inArea(page,'apoios',()=>page.locator('#lowercase').check());assert.equal(await page.locator('#phrase-continuation-preview').textContent(),'o peixe nada.');assert.equal(await records(),before);
  await inArea(page,'atividades',()=>page.locator('#frases').screenshot({path:'test-results/continuacoes-mobile.png'}));await page.setViewportSize({width:320,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await inArea(page,'atividades',()=>page.locator('#phrase-next').click());assert.equal(await page.locator('#phrase-choice').inputValue(),'frase-polvo');assert.equal(await page.locator('#phrase-continuations').getAttribute('open'),null);await inArea(page,'atividades',()=>page.locator('#phrase-show-model').check());assert.equal(await page.locator('#phrase-model').textContent(),'o polvo vive no mar.');
  await inArea(page,'atividades',()=>page.locator('#phrase-theme').selectOption('frutas'));await inArea(page,'atividades',()=>page.locator('#phrase-continuations summary').click());await inArea(page,'atividades',()=>page.locator('#phrase-action').selectOption('ter'));assert.equal(await page.locator('#phrase-continuation-preview').textContent(),'a maçã tem sementes.');await inArea(page,'atividades',()=>page.locator('#phrase-use-continuation').click());await inArea(page,'atividades',()=>page.locator('#phrase-hint').click());assert.match(await page.locator('#phrase-feedback').textContent(),/posição 1, use a/);
  assert.equal(await records(),before);assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('all sixteen continuation recordings play locally without browser voices',async()=>{
 const {browser,context,page,failures}=await setup();
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});
  await page.evaluate(()=>Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel:()=>{}},configurable:true}));
  const groups=await page.evaluate(async()=>await (await fetch('/phrases/continuations.json')).json());
  for(const group of groups){const theme=group.exampleId.includes('peixe')||group.exampleId.includes('polvo')?'fundo-do-mar':group.exampleId.includes('lua')||group.exampleId.includes('sol')?'astronomia':group.exampleId.includes('flor')||group.exampleId.includes('arvore')?'natureza':'frutas';
   await inArea(page,'atividades',()=>page.locator('#phrase-theme').selectOption(theme));await inArea(page,'atividades',()=>page.locator('#phrase-choice').selectOption(group.exampleId));await inArea(page,'atividades',()=>page.locator('#phrase-continuations summary').click());
   for(const action of group.actions)for(const choice of action.complements){if(choice.audioId===group.exampleId)continue;await inArea(page,'atividades',()=>page.locator('#phrase-action').selectOption(action.id));await inArea(page,'atividades',()=>page.locator('#phrase-complement').selectOption(choice.id));await inArea(page,'atividades',()=>page.locator('#phrase-use-continuation').click());await inArea(page,'atividades',()=>page.locator('#phrase-listen').click());await page.waitForFunction(()=>document.querySelector('#phrase-audio-status').textContent==='Leitura concluída.');}
  }assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('phrase conclusions persist separately offline, track support conservatively, export and erase',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});
  const snapshot=()=>page.evaluate(async()=>await (await import('/storage/store.mjs')).load());
  await inArea(page,'atividades',()=>page.locator('#phrase-check').click());assert.equal((await snapshot()).phraseEvents.length,0);
  for(const key of ['0','1','2'])await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).click());
  await page.evaluate(()=>{document.querySelector('#phrase-check').click();document.querySelector('#phrase-check').click();});await page.waitForFunction(()=>document.querySelector('#phrase-feedback').textContent.includes('Registro salvo'));
  let state=await snapshot();assert.equal(state.phraseEvents.length,1);assert.equal(state.events.length,0);assert.deepEqual([state.phraseEvents[0].modelUsed,state.phraseEvents[0].hintUsed,state.phraseEvents[0].audioRequested],[false,false,false]);
  await inArea(page,'apoios',()=>page.locator('#on-success-audio').uncheck());await inArea(page,'atividades',()=>page.locator('#phrase-continuations summary').click());await inArea(page,'atividades',()=>page.locator('#phrase-action').selectOption('viver'));await inArea(page,'atividades',()=>page.locator('#phrase-use-continuation').click());await inArea(page,'atividades',()=>page.locator('#phrase-continuations summary').click());
  await inArea(page,'atividades',()=>page.locator('#phrase-hint').click());await inArea(page,'atividades',()=>page.locator('#phrase-listen').click());await inArea(page,'atividades',()=>page.locator('#phrase-stop').click());
  for(const key of ['0','1','2','3','4'])await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).click());await inArea(page,'atividades',()=>page.locator('#phrase-check').click());await page.waitForFunction(()=>document.querySelector('#phrase-feedback').textContent.includes('Registro salvo'));
  state=await snapshot();assert.equal(state.phraseEvents.length,2);assert.equal(state.phraseEvents[1].phraseId,'frase-peixe-2');assert.deepEqual([state.phraseEvents[1].modelUsed,state.phraseEvents[1].hintUsed,state.phraseEvents[1].audioRequested],[true,true,true]);
  await inArea(page,'atividades',()=>page.locator('#phrase-slots button').last().click());await inArea(page,'atividades',()=>page.locator('#phrase-bank button[data-token-key="4"]').click());await inArea(page,'atividades',()=>page.locator('#phrase-check').click());assert.equal((await snapshot()).phraseEvents.length,2);
  await construct(page,'PEIXE');await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());assert.match(await page.locator('#phrase-progress').textContent(),/O PEIXE VIVE NA ÁGUA: 1/);assert.match(await page.locator('#progress').textContent(),/PEIXE: 1/);
  const download=page.waitForEvent('download');await inArea(page,'responsaveis',()=>page.locator('#export').click());const file=await download;const {readFile}=await import('node:fs/promises');const backup=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(backup.schemaVersion,7);assert.equal(backup.phraseEvents.length,2);assert.equal(backup.events.length,1);
  await inArea(page,'responsaveis',()=>page.locator('#phrase-progress').screenshot({path:'test-results/registros-frases-mobile.png'}));await page.reload();await page.locator('#experience').waitFor({state:'visible'});await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());assert.match(await page.locator('#phrase-progress').textContent(),/O PEIXE VIVE NA ÁGUA: 1/);
  await inArea(page,'responsaveis',()=>page.locator('#delete').click());await inArea(page,'responsaveis',()=>page.locator('#confirm-delete').click());await page.waitForFunction(()=>document.querySelector('#data-feedback').textContent.includes('apagados'));assert.equal((await snapshot()).phraseEvents.length,0);assert.equal((await snapshot()).events.length,0);assert.match(await page.locator('#phrase-progress').textContent(),/Ainda não há/);
  assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('quota exhaustion keeps a word completion in memory without replacing saved history',async()=>{
 const {browser,page,failures}=await setup();
 try{
  await construct(page,'PEIXE');
  await page.locator('#repeat').click();
  await page.evaluate(()=>{
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(value,key){
    if(this.name==='local'&&key==='state'&&value.events.length>1){
     throw new DOMException('Falta de espaço simulada','QuotaExceededError');
    }
    return put.call(this,value,key);
   };
  });
  await construct(page,'PEIXE');
  assert.match(await page.locator('#feedback').textContent(),/não pôde ser salvo/);
  assert.match(await page.locator('#progress').textContent(),/PEIXE: 2 construções/);
  assert.match(await page.locator('#storage-status').textContent(),/apenas na memória/);
  const persisted=await page.evaluate(async()=>{
   const {load}=await import('/storage/store.mjs');
   return (await load()).events.length;
  });
  assert.equal(persisted,1);
  await page.reload();
  await page.locator('#experience').waitFor({state:'visible'});
  assert.match(await page.locator('#progress').textContent(),/PEIXE: 1 construção/);
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('unavailable storage keeps phrase conclusions only in memory with an explicit warning',async()=>{
 const {browser,context,page,failures,network}=await setup();
 try{
  await context.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new Error('unavailable');}}));await page.reload();await page.locator('#experience').waitFor({state:'visible'});await inArea(page,'apoios',()=>page.locator('#on-success-audio').uncheck());
  await inArea(page,'atividades',()=>page.locator('#phrase-show-model').check());await inArea(page,'atividades',()=>page.locator('#phrase-show-model').uncheck());for(const key of ['0','1','2'])await inArea(page,'atividades',()=>page.locator(`#phrase-bank button[data-token-key="${key}"]`).click());await inArea(page,'atividades',()=>page.locator('#phrase-check').click());await page.waitForFunction(()=>document.querySelector('#phrase-feedback').textContent.includes('apenas na memória'));
  await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());assert.match(await page.locator('#phrase-progress').textContent(),/O PEIXE NADA: 1/);assert.match(await page.locator('#phrase-progress').textContent(),/1 com modelo ou pista/);assert.match(await page.locator('#storage-status').textContent(),/apenas na memória/);
  await page.reload();await page.locator('#experience').waitFor({state:'visible'});await inArea(page,'responsaveis',()=>page.locator('#adult-title').click());assert.match(await page.locator('#phrase-progress').textContent(),/Ainda não há/);assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('bottom navigation opens separate areas by keyboard, preserves rounds and supports history offline',async()=>{
 const {browser,context,page,failures}=await setup({viewport:{width:390,height:844}});
 try{
  assert.equal(await page.locator('#configuracoes').isHidden(),true);assert.equal(await page.locator('#responsaveis').isHidden(),true);
  await page.getByRole('button',{name:'Adicionar P',exact:true}).click();const selected=await page.locator('#slots').textContent();
  await page.locator('#nav-apoios').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#configuracoes').isVisible(),true);assert.equal(await page.locator('#area-atividades').isHidden(),true);assert.equal(await page.locator('#settings-title').evaluate(node=>node===document.activeElement),true);assert.equal(await page.locator('#nav-apoios').getAttribute('aria-current'),'page');
  await page.locator('#dark').check();await page.screenshot({path:'test-results/apoios-mobile-dark.png',fullPage:true});await page.locator('#dark').uncheck();
  await go(page,'responsaveis');assert.equal(await page.locator('#responsaveis').isVisible(),true);assert.equal(await page.locator('#configuracoes').isHidden(),true);assert.equal(await page.locator('#adult-title').evaluate(node=>node===document.activeElement),true);
  await page.goBack();assert.equal(await page.locator('#configuracoes').isVisible(),true);await page.goForward();assert.equal(await page.locator('#responsaveis').isVisible(),true);
  await page.locator('#nav-atividades').click();assert.equal(await page.locator('#slots').textContent(),selected);assert.equal(await page.locator('#responsaveis').isHidden(),true);
  await page.locator('.choices a[href="#frases"]').click();assert.equal(await page.locator('#frases').evaluate(node=>node===document.activeElement),true);await page.locator('#phrase-bank button[data-token-key="0"]').click();const phrase=await page.locator('#phrase-slots').textContent();
  await page.locator('#nav-apoios').click();await page.locator('#nav-atividades').click();assert.equal(await page.locator('#phrase-slots').textContent(),phrase);
  const box=await page.locator('#bottom-nav').boundingBox();assert.ok(box.y>=0&&box.y+box.height<=845);await page.setViewportSize({width:320,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:'test-results/navegacao-mobile.png',fullPage:true});await page.locator('#bottom-nav').screenshot({path:'test-results/menu-inferior-320.png'});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await go(page,'responsaveis');await page.reload();await page.locator('#experience').waitFor({state:'visible'});assert.equal(await page.locator('#responsaveis').isVisible(),true);await page.locator('#nav-apoios').click();assert.equal(await page.locator('#configuracoes').isVisible(),true);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('report keeps phrase evidence separate, filters both histories and rejects stale phrase printing',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  const today=await page.evaluate(async()=>{const store=await import('/storage/store.mjs');const {localDay}=await import('/ai/adaptive-learning/engine.mjs');const day=localDay();await store.mutate(state=>({...state,events:[{wordId:'maca',activity:'build',outcome:'completed',day,support:'independent'}],phraseEvents:[{phraseId:'frase-maca-2',outcome:'completed',day,modelUsed:true,hintUsed:false,audioRequested:true},{phraseId:'frase-pera',outcome:'completed'}]}));return day;});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});await go(page,'responsaveis');
  await page.locator('#report-theme').selectOption('frutas');await page.locator('#report-period').selectOption('range');await page.locator('#report-from').fill(today);await page.locator('#report-to').fill(today);await page.locator('#generate-report').click();await page.locator('#report-preview').waitFor({state:'visible'});
  assert.equal(await page.locator('#report-preview .report-row').count(),1);assert.equal(await page.locator('#report-preview .report-phrase-row').count(),2);assert.match(await page.locator('#report-preview').textContent(),/A MAÇÃ TEM SEMENTES/);assert.match(await page.locator('#report-preview').textContent(),/Frases: 1 conclusão datada/);
  await page.evaluate(()=>{window.print=()=>{window.printed=document.querySelector('#report-print-root').textContent;};});await page.locator('#print-report').click();await page.waitForFunction(()=>Boolean(window.printed));assert.match(await page.evaluate(()=>window.printed),/A MAÇÃ TEM SEMENTES/);await page.emulateMedia({media:'print'});assert.equal(await page.locator('#bottom-nav').isHidden(),true);assert.equal(await page.locator('main').isHidden(),true);await page.locator('#report-print-root').screenshot({path:'test-results/relatorio-impressao.png'});await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));await page.emulateMedia({media:'screen'});
  await page.locator('#report-undated').uncheck();await page.locator('#generate-report').click();await page.locator('#report-preview').waitFor({state:'visible'});assert.equal(await page.locator('#report-preview .report-phrase-row').count(),1);await page.locator('#report-preview').screenshot({path:'test-results/relatorio-palavras-frases.png'});
  await page.evaluate(async()=>{window.printed=null;const store=await import('/storage/store.mjs');await store.mutate(state=>({...state,phraseEvents:[]}));});await page.locator('#print-report').click();await page.waitForFunction(()=>document.querySelector('#report-preview').hidden);assert.equal(await page.evaluate(()=>window.printed),null);
  await page.locator('#report-theme').selectOption('astronomia');await page.locator('#generate-report').click();await page.locator('#report-preview').waitFor({state:'visible'});assert.equal(await page.locator('#report-preview .report-row,.report-phrase-row').count(),0);
  assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('optional phrase advice explains history, preserves a round when ignored and respects explicit preferences offline',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  await page.evaluate(async()=>{const store=await import('/storage/store.mjs');const {localDay}=await import('/ai/adaptive-learning/engine.mjs');const old=new Date();old.setDate(old.getDate()-10);await store.mutate(state=>({...state,settings:{...state.settings,adapt:true,exploration:'balanced',reviewAfterDays:7,onSuccessAudio:false},phraseEvents:[{phraseId:'frase-peixe',outcome:'completed',day:localDay(),modelUsed:true,hintUsed:false},{phraseId:'frase-polvo',outcome:'completed',day:localDay(old),modelUsed:false,hintUsed:false}]}));});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});
  await page.locator('#phrase-bank button[data-token-key="0"]').click();const selected=await page.locator('#phrase-slots').textContent();await page.locator('#phrase-advice-details summary').click();assert.equal(await page.locator('#phrase-advice-list article').count(),2);assert.match(await page.locator('#phrase-advice-list').textContent(),/intervalo escolhido é 7 dias/);assert.match(await page.locator('#phrase-advice-list').textContent(),/conclusão desta frase com modelo ou pista/);
  await page.locator('#phrase-ignore-advice').click();assert.equal(await page.locator('#phrase-slots').textContent(),selected);assert.equal(await page.locator('#phrase-advice-list article').count(),0);assert.match(await page.locator('#phrase-advice-status').textContent(),/cartões foram preservados/);
  await go(page,'responsaveis');await page.locator('#adapt').uncheck();await page.locator('#nav-atividades').click();assert.equal(await page.locator('#phrase-advice-list article').count(),0);assert.match(await page.locator('#phrase-advice-status').textContent(),/desligadas/);assert.equal(await page.locator('#phrase-slots').textContent(),selected);assert.equal(await page.locator('#phrase-choice option').count(),2);
  await go(page,'responsaveis');await page.locator('#adapt').check();await page.locator('#exploration-goal').selectOption('new');await page.locator('#nav-atividades').click();assert.equal(await page.locator('#phrase-advice-list article').first().getAttribute('data-action'),'new_phrase');
  await page.locator('#phrase-advice-details').screenshot({path:'test-results/sugestoes-frases-mobile.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#phrase-advice-list article[data-action="new_phrase"] button').click();assert.equal(await page.locator('#phrase-slots button').count(),0);assert.equal(await page.locator('#phrase-show-model').isChecked(),true);assert.equal(await page.locator('#phrase-model').textContent(),'O PEIXE NADA NO MAR.');assert.equal(await page.locator('#phrase-bank button').first().evaluate(node=>node===document.activeElement),true);
  let stored=await page.evaluate(async()=>await (await import('/storage/store.mjs')).load());assert.equal(stored.phraseEvents.length,2);assert.equal(stored.events.length,0);
  for(const key of ['0','1','2','3','4'])await page.locator(`#phrase-bank button[data-token-key="${key}"]`).click();await page.locator('#phrase-check').click();await page.waitForFunction(()=>document.querySelector('#phrase-feedback').textContent.includes('Registro salvo'));stored=await page.evaluate(async()=>await (await import('/storage/store.mjs')).load());assert.equal(stored.phraseEvents.length,3);assert.equal(stored.phraseEvents.at(-1).phraseId,'frase-peixe-1');assert.equal(stored.phraseEvents.at(-1).modelUsed,true);
  await page.setViewportSize({width:320,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('phrase suggestions keep unknown dates and future dates distinct and remain within the chosen theme',async()=>{
 const {browser,page,failures}=await setup();
 try{
  await page.evaluate(async()=>{const store=await import('/storage/store.mjs');const {localDay}=await import('/ai/adaptive-learning/engine.mjs');const future=new Date();future.setDate(future.getDate()+10);await store.mutate(state=>({...state,settings:{...state.settings,exploration:'balanced',reviewAfterDays:7},phraseEvents:[{phraseId:'frase-peixe',outcome:'completed'},{phraseId:'frase-polvo',outcome:'completed',day:localDay(future),modelUsed:true}]}));});await page.reload();await page.locator('#experience').waitFor({state:'visible'});
  await page.locator('#phrase-advice-details summary').click();assert.equal(await page.locator('#phrase-advice-list article[data-action="review"]').count(),0);assert.match(await page.locator('#phrase-advice-list').textContent(),/informações de apoio ausentes/);
  await page.locator('#phrase-theme').selectOption('astronomia');await page.locator('#phrase-advice-details summary').click();assert.doesNotMatch(await page.locator('#phrase-advice-list').textContent(),/PEIXE|POLVO/);assert.match(await page.locator('#phrase-advice-list').textContent(),/Falta de registro não é dificuldade/);
  await go(page,'responsaveis');await page.locator('#exploration-goal').selectOption('review');await page.locator('#review-days').fill('3');await page.locator('#review-days').dispatchEvent('change');await page.locator('#nav-atividades').click();await page.locator('#phrase-theme').selectOption('fundo-do-mar');await page.locator('#phrase-advice-details summary').click();const review=page.locator('#phrase-advice-list article[data-action="review"]');assert.equal(await review.getAttribute('data-phrase-id'),'frase-peixe');assert.match(await review.textContent(),/sem data válida/);const state=await page.evaluate(async()=>await (await import('/storage/store.mjs')).load());assert.equal(state.phraseEvents.length,2);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('main activity controls remain operable at 200 percent text on a narrow screen',async()=>{
 const {browser,page,failures}=await setup({viewport:{width:390,height:844}});
 try{
  const original=await page.locator('#check').evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
  await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
  const enlarged=await page.locator('#check').evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
  assert.equal(enlarged,original*2);

  async function activate(control){
   await control.scrollIntoViewIfNeeded();
   const box=await control.boundingBox();
   assert.ok(box.width>=44&&box.height>=44,`Alvo de toque: ${box.width} × ${box.height}`);
   assert.ok(box.x>=-1&&box.x+box.width<=391,'O controle deve caber na largura da tela');
   await page.keyboard.press('Tab');
   await control.focus();
   const focus=await control.evaluate(node=>{
    const style=getComputedStyle(node);
    return node===document.activeElement&&node.matches(':focus-visible')&&
      style.outlineStyle!=='none'&&parseFloat(style.outlineWidth)>=2;
   });
   assert.equal(focus,true,'O controle precisa mostrar o foco do teclado');
   await page.keyboard.press('Enter');
  }
  for(const letter of 'PEIXE'){
   await activate(page.getByRole('button',{name:'Adicionar '+letter,exact:true}).and(page.locator(':enabled')).first());
  }
  await activate(page.locator('#check'));
  await page.locator('#repeat').waitFor({state:'visible'});
  for(const key of ['0','1','2']){
   await activate(page.locator(`#phrase-bank button[data-token-key="${key}"]`));
  }
  await activate(page.locator('#phrase-check'));
  await activate(page.locator('#phrase-story'));
  await activate(page.locator('#story-add-page'));
  await activate(page.locator('#story-save'));
  await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));
  assert.equal(await page.locator('#story-pages li').count(),1);
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('a guided phrase can prepare a story page offline without adding it automatically',async()=>{
  const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await inArea(page,'apoios',()=>page.locator('#on-success-audio').uncheck());
    await go(page,'atividades');
    const use=page.locator('#phrase-story');
    assert.equal(await use.isHidden(),true);
    await page.locator('#phrase-hint').press('Enter');
    assert.match(await page.locator('#phrase-feedback').textContent(),/posição 1, use O/);
    for(const key of ['0','1','2']) {
      await page.locator(`#phrase-bank button[data-token-key="${key}"]`).press('Enter');
    }
    await page.locator('#phrase-check').press('Enter');
    await use.waitFor({state:'visible'});
    await use.press('Enter');
    assert.equal(await page.locator('#historias').isVisible(),true);
    assert.equal(await page.locator('#story-character').inputValue(),'peixe');
    assert.equal(await page.locator('#story-phrase').inputValue(),'frase-peixe');
    assert.equal(await page.locator('#story-candidate-text').textContent(),'O PEIXE NADA.');
    const scene=page.getByRole('combobox',{name:'Cenário',exact:true});
    assert.equal(await scene.evaluate(node=>node===document.activeElement),true);
    const description=await scene.getAttribute('aria-describedby');
    assert.equal(description,'story-candidate-text');
    const preview=page.locator('#'+description);
    assert.equal(await preview.isVisible(),true);
    assert.equal(await preview.textContent(),'O PEIXE NADA.');
    assert.equal(await page.locator('#story-pages li').count(),0);

    await page.locator('#story-scene').selectOption('mar');
    await page.locator('#story-add-page').press('Enter');
    assert.equal(await page.locator('#story-pages li').count(),1);
    const title='Teste fictício 4d91f2';
    await page.locator('#story-title').fill(title);
    await page.locator('#story-save').click();
    await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    const state=await page.evaluate(async()=>await (await import('/storage/store.mjs')).load());
    assert.deepEqual(state.storyDraft.pages,[{characterId:'peixe',sceneId:'mar',phraseId:'frase-peixe'}]);
    assert.equal(state.phraseEvents.length,1);
    assert.equal(state.phraseEvents[0].hintUsed,true);
    assert.deepEqual(state.events,[]);
    assert.equal(state.storyLibrary[0].title,title);

    await context.setOffline(false);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    assert.ok(network.length>0);
    for(const request of network) {
      const url=new globalThis.URL(request.url);
      assert.equal(url.origin,new globalThis.URL(URL).origin);
      assert.equal(url.search,'');
      assert.equal(request.method,'GET');
      assert.equal(request.body,null);
      assert.ok(!decodeURIComponent(url.pathname).includes(title));
    }
    const cacheContainsTitle=await page.evaluate(async marker=>{
      for(const name of await caches.keys()) {
        const cache=await caches.open(name);
        for(const request of await cache.keys()) {
          if(decodeURIComponent(request.url).includes(marker))return true;
          const response=await cache.match(request);
          if(/text|json|javascript|svg/i.test(response.headers.get('content-type') ?? '') &&
              (await response.text()).includes(marker))return true;
        }
      }
      return false;
    },title);
    assert.equal(cacheContainsTitle,false);
    assert.deepEqual(failures,[]);
  }finally{await browser.close();}
});

test('accepting a scene idea preserves draft artwork and waits for page confirmation offline',async()=>{
 const {browser,context,page,failures}=await setup();
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.locator('#nav-historias').click();
  const pages=page.locator('#story-pages li');
  await page.locator('#story-add-page').click();
  assert.equal(await pages.count(),1);
  await page.locator('#story-art summary').click();
  const canvas=page.locator('#story-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const bounds=await canvas.boundingBox();
  await page.mouse.move(bounds.x+30,bounds.y+30);
  await page.mouse.down();
  await page.mouse.move(bounds.x+100,bounds.y+60,{steps:4});
  await page.mouse.up();
  const stroke=canvas.locator('polyline');
  const points=await stroke.getAttribute('points');
  assert.ok(points);

  await page.locator('#story-suggest').click();
  await page.locator('.story-idea-card').first().getByRole('button',{name:/Mudar/}).click();
  assert.equal(await pages.count(),1);
  assert.equal(await stroke.getAttribute('points'),points);
  assert.match(await page.locator('#story-status').textContent(),/Ideia pronta no editor/);
  const saved=await page.evaluate(async()=>await (await import('/storage/store.mjs')).load());
  assert.equal(saved.storyDraft,null);
  assert.deepEqual(saved.events,[]);
  assert.deepEqual(saved.phraseEvents,[]);

  await page.locator('#story-add-page').click();
  assert.equal(await pages.count(),2);
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('first stories create, edit, order, read and save pages offline without learning events',async()=>{
 const {browser,context,page,failures,network}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();await page.locator('#experience').waitFor({state:'visible'});assert.equal(await page.locator('#historias').isHidden(), true);
  assert.equal(await page.locator('.top a[href="#historias"]').count(), 0);
  await page.locator('#bottom-nav #nav-historias').click();
  assert.equal(await page.locator('#story-editor').getAttribute('open'), '');
  assert.equal(await page.locator('#area-atividades').isHidden(), true);
  assert.equal(await page.locator('#nav-historias').getAttribute('aria-current'), 'page');
  await page.locator('#nav-atividades').click();
  assert.equal(await page.locator('#historias').isHidden(), true);
  assert.equal(await page.locator('#area-atividades').isVisible(), true);
  await page.goBack();
  assert.equal(await page.locator('#historias').isVisible(), true);
  await page.locator('#story-art summary').click();
  await page.locator('#story-art-color').selectOption('#204ecf');
  const canvas=page.locator('#story-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const bounds=await canvas.boundingBox();
  await page.mouse.move(bounds.x+30,bounds.y+30);
  await page.mouse.down();await page.mouse.move(bounds.x+100,bounds.y+60,{steps:4});await page.mouse.up();
  assert.equal(await canvas.locator('polyline').getAttribute('stroke'),'#204ecf');
  await page.locator('#story-figure').selectOption('estrela');
  await page.locator('#story-art-tool').selectOption('figure');
  await canvas.click({position:{x:120,y:50}});
  await page.locator('#story-art-center').click();
  await page.locator('#story-art-undo').click();
  assert.equal(await canvas.locator('image').count(),1);
  await page.locator('#story-add-page').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#story-pages li').count(),1);assert.equal(await page.locator('#story-page-text').textContent(),'O PEIXE NADA.');assert.equal(await page.locator('#story-audio-status').textContent(),'');
  await page.locator('#story-theme').selectOption('astronomia');await page.locator('#story-scene').selectOption('planeta');await page.locator('#story-add-page').click();assert.equal(await page.locator('#story-pages li').count(),2);assert.equal(await page.locator('#story-page-text').textContent(),'A LUA ESTÁ NO CÉU.');
  await page.getByRole('button',{name:'Editar página 1',exact:true}).click();await page.locator('#story-phrase').selectOption('frase-peixe-1');await page.locator('#story-add-page').click();assert.match(await page.locator('#story-pages li').first().textContent(),/O PEIXE NADA NO MAR/);
  await page.getByRole('button',{name:'Descer página 1',exact:true}).click();assert.match(await page.locator('#story-pages li').first().textContent(),/A LUA ESTÁ NO CÉU/);await page.getByRole('button',{name:'Remover página 2',exact:true}).click();assert.equal(await page.locator('#story-pages li').count(),1);await page.locator('#story-undo').click();assert.equal(await page.locator('#story-pages li').count(),2);
  await page.getByRole('button',{name:'Ver página 1',exact:true}).click();await page.locator('#story-listen').click();await page.waitForFunction(()=>document.querySelector('#story-audio-status').textContent==='Leitura concluída.');await page.locator('#story-next').click();assert.match(await page.locator('#story-reader-title').textContent(),/Página 2 de 2/);assert.equal(await page.locator('#story-audio-status').textContent(),'');assert.equal(await page.locator('#story-page-text').textContent(),'O PEIXE NADA NO MAR.');
  await page.locator('#nav-apoios').click();await page.locator('#lowercase').check();await page.locator('#nav-historias').click();assert.equal(await page.locator('#story-page-text').textContent(),'o peixe nada no mar.');assert.equal(await page.locator('#story-pages li').count(),2);
  await page.locator('#story-save').click();await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));let state=await page.evaluate(async()=>await (await import('/storage/store.mjs')).load());assert.equal(state.storyDraft.pages.length,2);assert.deepEqual(state.events,[]);assert.deepEqual(state.phraseEvents,[]);
  await page.setViewportSize({width:320,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.locator('#story-reader').screenshot({path:'test-results/historia-leitura-mobile.png'});
  await go(page,'responsaveis');const download=page.waitForEvent('download');await page.locator('#export').click();const file=await download;const {readFile}=await import('node:fs/promises');const backup=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(backup.schemaVersion,7);assert.equal(backup.storyDraft.pages.length,2);
  await page.reload();await page.locator('#experience').waitFor({state:'visible'});await page.locator('#nav-historias').click();assert.equal(await page.locator('#story-pages li').count(),2);
  await page.getByRole('button',{name:'Ver página 2',exact:true}).click();
  assert.equal(await page.locator('#story-reader-art polyline').count(),1);
  assert.equal(await page.locator('#story-reader-art image').getAttribute('href'),'/assets/estrela.svg');
  await page.getByRole('button',{name:'Editar página 2',exact:true}).click();
  await page.locator('#story-phrase').selectOption({label:'Sem frase'});
  await page.locator('#story-add-page').click();
  assert.equal(await page.locator('#story-page-text').textContent(),'');
  assert.equal(await page.locator('#story-listen').isHidden(),true);
  await page.locator('#story-save').click();
  await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));
  await page.reload();
  await page.locator('#experience').waitFor({state:'visible'});
  await page.locator('#nav-historias').click();
  await page.getByRole('button',{name:'Ver página 2',exact:true}).click();
  assert.equal(await page.locator('#story-reader-art image').getAttribute('href'),'/assets/estrela.svg');
  assert.equal(await page.locator('#story-listen').isHidden(),true);
  await page.getByRole('button',{name:'Ver página 1',exact:true}).click();
  assert.equal(await page.locator('#story-listen').isVisible(),true);
  await page.locator('#story-title').fill('Viagem ao mar');
  await page.locator('#story-save').click();
  await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));
  await page.locator('#story-new').click();
  await page.locator('#story-title').fill('Outra aventura');
  await page.locator('#story-add-page').click();
  await page.locator('#story-save').click();
  await page.getByRole('button',{name:'Abrir Outra aventura'}).waitFor();
  await page.reload();
  await page.locator('#experience').waitFor({state:'visible'});
  await page.locator('#nav-historias').click();
  assert.equal(await page.locator('#story-pages li').count(),1);
  await page.getByRole('button',{name:'Abrir Viagem ao mar'}).click();
  await page.getByRole('button',{name:'Editar história',exact:true}).click();
  assert.equal(await page.locator('#story-pages li').count(),2);
  await page.evaluate(()=>{window.print=()=>{window.bookPrintRequested=true;};});
  await page.locator('#story-print').click();
  await page.waitForFunction(()=>window.bookPrintRequested);
  const book=page.locator('#story-book-print');
  assert.equal(await book.isHidden(),true);
  await page.emulateMedia({media:'print'});
  assert.equal(await book.isVisible(),true);
  assert.equal(await page.locator('#bottom-nav').isHidden(),true);
  assert.equal(await book.locator('h1').textContent(),'Viagem ao mar');
  assert.equal(await book.locator('section').count(),3);
  assert.match(await book.locator('section').nth(1).textContent(),/LUA ESTÁ NO CÉU/i);
  assert.equal(await book.locator('section').nth(2).locator('p').count(),0);
  assert.equal(await book.locator('svg image').getAttribute('href'),'/assets/estrela.svg');
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({media:'screen'});
  assert.equal(await book.count(),0);



  await page.locator('#story-clear').click();assert.equal(await page.locator('#story-pages li').count(),0);await page.locator('#story-undo').click();assert.equal(await page.locator('#story-pages li').count(),2);
  await go(page,'responsaveis');await page.locator('#delete').click();await page.locator('#confirm-delete').click();await page.waitForFunction(()=>document.querySelector('#data-feedback').textContent.includes('apagados'));state=await page.evaluate(async()=>await (await import('/storage/store.mjs')).load());assert.equal(state.storyDraft,null);await page.locator('#nav-historias').click();assert.equal(await page.locator('#story-pages li').count(),0);
  assert.equal(network.filter(r=>r.method!=='GET').length,0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('stories allow six pages, editing at the limit, undo and explicit-only persistence',async()=>{
 const {browser,page,failures}=await setup();
 try{
  await page.locator('#nav-historias').click();for(let i=0;i<6;i++)await page.locator('#story-add-page').click();assert.equal(await page.locator('#story-add-page').isDisabled(),true);assert.equal(await page.locator('#story-pages li').count(),6);assert.equal(await page.evaluate(async()=>(await (await import('/storage/store.mjs')).load()).storyDraft),null);
  await page.getByRole('button',{name:'Editar página 6',exact:true}).click();await page.locator('#story-scene').selectOption('ceu');assert.equal(await page.locator('#story-save').isDisabled(),true);assert.equal(await page.locator('#story-add-page').isEnabled(),true);await page.locator('#story-add-page').click();assert.match(await page.locator('#story-pages li').last().textContent(),/Cenário: CÉU/);await page.locator('#story-undo').click();assert.match(await page.locator('#story-pages li').last().textContent(),/Cenário: MAR/);
  await page.getByRole('button',{name:'Editar página 1',exact:true}).click();await page.locator('#story-character').selectOption('polvo');await page.locator('#story-cancel-edit').click();assert.match(await page.locator('#story-pages li').first().textContent(),/O PEIXE NADA/);
  await page.locator('#story-save').click();await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));await page.getByRole('button',{name:'Remover página 6',exact:true}).click();assert.equal(await page.locator('#story-pages li').count(),5);await page.reload();await page.locator('#experience').waitFor({state:'visible'});await page.locator('#nav-historias').click();assert.equal(await page.locator('#story-pages li').count(),6);
  await page.locator('#nav-apoios').click();await page.locator('#volume').fill('0');await page.locator('#volume').dispatchEvent('change');await page.locator('#nav-historias').click();await page.locator('#story-listen').click();assert.match(await page.locator('#story-audio-status').textContent(),/volume da leitura está em zero/);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('story save failure is explicit and keeps only the working pages in memory',async()=>{
 const {browser,context,page,failures}=await setup();
 try{
  await context.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new Error('unavailable');}}));await page.reload();await page.locator('#experience').waitFor({state:'visible'});await page.locator('#nav-historias').click();await page.locator('#story-add-page').click();await page.locator('#story-save').click();await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('apenas na memória'));assert.equal(await page.locator('#story-pages li').count(),1);assert.equal(await page.locator('#story-save').isEnabled(),true);
  await page.reload();await page.locator('#experience').waitFor({state:'visible'});await page.locator('#nav-historias').click();assert.equal(await page.locator('#story-pages li').count(),0);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('new-word filter respects local completions and is cleared when personalization is off', async () => {
  const {browser,page} = await setup();
  try {
    await construct(page,'PEIXE');
    await page.locator('#word').selectOption('polvo');
    const peixe = page.locator('.related-choice strong').filter({hasText:/^PEIXE$/});
    await peixe.waitFor();
    const filter = page.locator('#related-new-only');
    await filter.check();
    assert.equal(await peixe.count(),0);
    assert.ok(await page.locator('.related-choice').count());
    await inArea(page,'responsaveis',()=>page.locator('#adapt').uncheck());
    await go(page,'atividades');
    assert.equal(await filter.isVisible(),false);
    assert.equal(await filter.isChecked(),false);
    await peixe.waitFor();
  } finally {await browser.close();}
});

test('theme word search requires confirmation before switching activities offline', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:320,height:700}});
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await go(page,'atividades');
    const word = page.locator('#word');
    await word.selectOption('peixe');
    await page.getByRole('button',{name:'Adicionar P',exact:true}).click();
    await page.locator('#word-search summary').click();
    const query=page.getByRole('searchbox',{name:'Nome da palavra'});
    await query.fill('carangueijo');
    await query.press('Enter');
    assert.match(await page.locator('#word-search-status').textContent(),/Você quis dizer CARANGUEJO/);
    assert.equal(await word.inputValue(),'peixe');
    assert.equal(await page.locator('#slots [data-slot="0"]').textContent(),'P');
    await page.getByRole('button',{name:'Explorar CARANGUEJO',exact:true}).press('Enter');
    assert.equal(await word.inputValue(),'caranguejo');

    await page.locator('#word-search summary').click();
    await query.fill('planeta');
    await query.press('Enter');
    assert.match(await page.locator('#word-search-status').textContent(),/Nenhuma palavra encontrada/);
    assert.equal(await page.locator('#word-search-results button').count(),0);
    assert.equal(await word.inputValue(),'caranguejo');
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('free phrase cards preserve order across theme changes on mobile', async () => {
  const {browser,page,failures} = await setup({viewport:{width:320,height:800},hasTouch:true});
  try {
    await page.getByText('Minha frase',{exact:true}).tap();
    const bank = page.locator('#free-phrase-bank');
    const card = name => bank.getByRole('button',{name,exact:true});
    const slots = page.locator('#free-phrase-slots li');
    const listen = page.locator('#free-phrase-listen');
    assert.equal(await listen.isDisabled(),true);
    for (const name of ['eu','vejo','peixe']) await card(name).tap();
    assert.deepEqual(await slots.allTextContents(),['eu','vejo','peixe']);
    assert.equal(await slots.last().locator('img').getAttribute('src'),'/assets/peixe.svg');
    assert.equal(await listen.isEnabled(),true);
    await page.locator('#free-phrase-undo').tap();
    await page.locator('#free-phrase-theme').selectOption('astronomia');
    await card('lua').press('Enter');
    assert.deepEqual(await slots.allTextContents(),['eu','vejo','lua']);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('free phrase ideas use the last figure and add a card only by choice offline', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:320,height:800},hasTouch:true});
  try {
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    await page.getByText('Minha frase',{exact:true}).tap();
    const bank = page.locator('#free-phrase-bank');
    const ideas = page.locator('#free-phrase-idea-bank').getByRole('button');
    const slots = page.locator('#free-phrase-slots li');
    await page.getByText('Ver ideias',{exact:true}).tap();
    await page.waitForFunction(() => document.querySelector('#free-phrase-idea-status').textContent.includes('Adicione'));
    assert.equal(await ideas.count(),0);
    for (const name of ['eu','vejo','peixe','e']) {
      await bank.getByRole('button',{name,exact:true}).tap();
    }
    assert.deepEqual(await slots.allTextContents(),['eu','vejo','peixe','e']);
    assert.match(await page.locator('#free-phrase-idea-status').textContent(),/relacionadas a peixe/);
    assert.equal(await ideas.count(),3);
    const choice = await ideas.first().textContent();
    await ideas.first().press('Enter');
    assert.deepEqual(await slots.allTextContents(),['eu','vejo','peixe','e',choice]);
    await page.locator('#free-phrase-undo').tap();
    assert.deepEqual(await slots.allTextContents(),['eu','vejo','peixe','e']);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('free phrase reads the chosen words in order using the local Portuguese voice', async () => {
  const {browser,page,failures} = await setup({viewport:{width:320,height:800}});
  try {
    await page.evaluate(() => {
      window.spokenFreePhrases = [];
      window.SpeechSynthesisUtterance = class {
        constructor(text) { this.text = text; }
      };
      Object.defineProperty(speechSynthesis,'cancel',{value:()=>{}});
      Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[{lang:'pt-BR',localService:true}],configurable:true});
      Object.defineProperty(speechSynthesis,'speak',{value:utterance=>{
        window.spokenFreePhrases.push({text:utterance.text,lang:utterance.lang});
      }});
    });
    await page.getByText('Minha frase',{exact:true}).click();
    const bank = page.locator('#free-phrase-bank');
    await page.locator('#free-phrase-theme').selectOption('astronomia');
    for (const name of ['lua','e']) await bank.getByRole('button',{name,exact:true}).press('Enter');
    await page.locator('#free-phrase-theme').selectOption('fundo-do-mar');
    await bank.getByRole('button',{name:'peixe',exact:true}).press('Enter');
    await page.locator('#free-phrase-listen').press('Enter');
    assert.deepEqual(await page.evaluate(()=>window.spokenFreePhrases),[{text:'Lua e peixe.',lang:'pt-BR'}]);
    await page.evaluate(() => Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[],configurable:true}));
    await page.locator('#free-phrase-listen').press('Enter');
    await page.waitForFunction(()=>document.querySelector('#free-phrase-status').textContent.includes('voz local em português disponível'));
    assert.deepEqual(await page.locator('#free-phrase-slots li').allTextContents(),['lua','e','peixe']);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('free phrase crosses into stories as a draft and persists only on save', async () => {
  const {browser,context,page,failures,network} = await setup({viewport:{width:320,height:800},hasTouch:true});
  const stored = () => page.evaluate(async()=>(await import('/storage/store.mjs')).load());
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await go(page,'apoios');
    await page.locator('#reduced').check();
    await go(page,'atividades');
    await context.setOffline(true);
    await page.getByText('Minha frase',{exact:true}).tap();
    const bank = page.locator('#free-phrase-bank');
    for (const name of ['eu','vejo','peixe','e','polvo']) {
      await bank.getByRole('button',{name,exact:true}).tap();
    }
    await page.locator('#free-phrase-story').tap();
    assert.equal(await page.locator('#historias').isVisible(),true);
    assert.equal(await page.locator('#story-candidate-text').innerText(),'Eu vejo peixe e polvo.');
    assert.equal(await page.locator('#story-pages li').count(),0);
    assert.equal((await stored()).storyDraft,null);
    await page.locator('#story-scene').selectOption('praia');
    await page.locator('#story-art summary').tap();
    const canvas=page.locator('#story-canvas');
    await canvas.scrollIntoViewIfNeeded();
    const bounds=await canvas.boundingBox();
    await page.mouse.move(bounds.x+31,bounds.y+28);
    await page.mouse.down();
    await page.mouse.move(bounds.x+97,bounds.y+61,{steps:4});
    await page.mouse.up();
    assert.equal(await canvas.locator('polyline').count(),1);
    await page.locator('#story-add-page').tap();
    assert.equal(await page.locator('#story-page-text').innerText(),'Eu vejo peixe e polvo.');
    assert.equal((await stored()).storyDraft,null);
    await page.locator('#story-save').tap();
    await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));
    assert.equal((await stored()).storyDraft.pages[0].freePhrase,'Eu vejo peixe e polvo.');
    assert.equal((await stored()).storyDraft.pages[0].art.length,1);
    assert.equal((await stored()).settings.reduced,true);
    await context.setOffline(false);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    assert.equal(await page.locator('#story-page-text').innerText(),'Eu vejo peixe e polvo.');
    await page.getByRole('button',{name:'Editar página 1',exact:true}).tap();
    await page.locator('#story-remove-free-phrase').tap();
    await page.locator('#story-cancel-edit').tap();
    assert.equal(await page.locator('#story-page-text').innerText(),'Eu vejo peixe e polvo.');
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#story-print').tap();
    await page.waitForFunction(()=>document.body.classList.contains('printing-book'));
    assert.equal(await page.locator('#story-book-print section').last().locator('p').textContent(),'Eu vejo peixe e polvo.');
    await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
    await go(page,'responsaveis');
    await page.getByText('Importar livros de uma cópia',{exact:true}).click();
    const marker='marcador-ficticio-priv19';
    const before=await stored();
    await page.locator('#story-import-file').setInputFiles({
      name:marker+'.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({schemaVersion:7,storyLibrary:[{title:marker,draft:{version:1,pages:[]}}]})),
    });
    await page.waitForFunction(()=>document.querySelector('#story-import-status').textContent.includes('Nenhum livro'));
    assert.deepEqual(await stored(),before);
    assert.ok(network.length>0);
    for(const {url,method,body} of network){
      const resource=new globalThis.URL(url);
      assert.equal(resource.origin,new globalThis.URL(URL).origin);
      assert.equal(resource.search,'');
      assert.equal(method,'GET');
      assert.equal(body,null);
      assert.ok(!decodeURIComponent(resource.pathname).includes(marker));
    }
    const cacheContainsPrivateText=await page.evaluate(async markers=>{
      for(const name of await caches.keys()){
        const cache=await caches.open(name);
        for(const request of await cache.keys()){
          const response=await cache.match(request);
          if(!/text|json|javascript|svg/i.test(response.headers.get('content-type')??''))continue;
          const body=await response.text();
          if(markers.some(value=>body.includes(value)))return true;
        }
      }
      return false;
    },[marker,'Eu vejo peixe e polvo.']);
    assert.equal(cacheContainsPrivateText,false);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('whole story reads reordered pages, displays silent pages and stops when leaving', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:320,height:800}});
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    await page.evaluate(() => {
      window.storyAudio = [];
      window.Audio = class {
        constructor(source) { this.source = source; }
        play() {
          window.storyAudio.push(this.source);
          this.onplaying?.();
          queueMicrotask(()=>this.onended?.());
          return Promise.resolve();
        }
        pause() {}
      };
    });
    await page.locator('#nav-historias').click();
    await page.locator('#story-add-page').click();
    await page.locator('#story-phrase').selectOption('');
    await page.locator('#story-add-page').click();
    await page.locator('#story-theme').selectOption('astronomia');
    await page.locator('#story-phrase').selectOption('frase-lua');
    await page.locator('#story-add-page').click();
    await page.getByRole('button',{name:'Subir página 3',exact:true}).click();
    await page.getByRole('button',{name:'Subir página 2',exact:true}).click();
    const listen = page.locator('#story-listen-all');
    await listen.click();
    await page.waitForFunction(()=>document.querySelector('#story-audio-status').textContent.includes('Página ilustrada'));
    assert.deepEqual(await page.evaluate(()=>window.storyAudio),['/assets/audio/frase-lua.mp3','/assets/audio/frase-peixe.mp3']);
    assert.match(await page.locator('#story-reader-title').textContent(),/Página 3 de 3/);
    await page.waitForFunction(()=>document.querySelector('#story-audio-status').textContent==='Fim da história.');
    await listen.click();
    await page.locator('#story-stop').click();
    assert.equal(await page.locator('#story-audio-status').textContent(),'Leitura interrompida.');
    await listen.click();
    await page.locator('#nav-apoios').click();
    await page.waitForTimeout(1350);
    assert.equal(await page.evaluate(()=>window.storyAudio.length),4);
    await page.locator('#nav-historias').click();
    assert.match(await page.locator('#story-reader-title').textContent(),/Página 1 de 3/);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('saved books open at their illustrated cover and separate reading from editing offline', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:320,height:800}});
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    await page.locator('#nav-historias').press('Enter');
    await page.locator('#story-title').fill('Uma noite no mar');
    await page.locator('#story-add-page').press('Enter');
    await page.locator('#story-theme').selectOption('astronomia');
    await page.locator('#story-phrase').selectOption('frase-lua');
    await page.locator('#story-add-page').press('Enter');
    await page.locator('#story-cover').selectOption('1');
    await page.locator('#story-save').press('Enter');
    const open = page.getByRole('button',{name:'Abrir Uma noite no mar',exact:true});
    await open.press('Enter');
    const heading = page.getByRole('heading',{name:'Uma noite no mar',exact:true});
    assert.equal(await heading.evaluate(node=>node===document.activeElement),true);
    assert.equal(await page.locator('#story-editor').isHidden(),true);
    assert.equal(await page.locator('#story-reader').isHidden(),true);
    assert.equal(await page.locator('#story-reading-cover img').first().getAttribute('src'),'/assets/lua.svg');
    await page.getByRole('button',{name:'Começar a ler'}).press('Enter');
    assert.match(await page.locator('#story-reader-title').innerText(),/Página 1 de 2/);
    await page.locator('#story-next').press('Enter');
    assert.equal(await page.locator('#story-page-text').innerText(),'A LUA ESTÁ NO CÉU.');
    await page.evaluate(()=>{
      window.Audio=class {
        play(){this.onplaying?.();return Promise.resolve();}
        pause(){}
      };
    });
    await page.locator('#story-listen-all').press('Enter');
    assert.match(await page.locator('#story-audio-status').innerText(),/Página 1 de 2.*Reproduzindo/);
    await page.locator('#story-stop').press('Enter');
    assert.equal(await page.locator('#story-audio-status').innerText(),'Leitura interrompida.');
    await page.getByRole('button',{name:'Voltar à biblioteca'}).press('Enter');
    assert.equal(await open.evaluate(node=>node===document.activeElement),true);
    assert.equal(await page.locator('#story-book-reader').isHidden(),true);
    await open.press('Enter');
    await page.getByRole('button',{name:'Editar história',exact:true}).press('Enter');
    assert.equal(await page.locator('#story-title').evaluate(node=>node===document.activeElement),true);
    assert.equal(await page.locator('#story-title').inputValue(),'Uma noite no mar');
    assert.equal(await page.locator('#story-pages li').count(),2);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('offline story backup restores books into another profile without overwriting its library', async () => {
  const source = await setup({viewport:{width:390,height:844}});
  let target;
  async function saved(page) {
    await page.locator('#story-save').click();
    await page.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('História salva'));
  }
  const readState = page => page.evaluate(async()=>(await import('/storage/store.mjs')).load());
  try {
    const {page} = source;
    await page.getByText('Minha frase',{exact:true}).click();
    for (const name of ['eu','vejo','peixe']) {
      await page.locator('#free-phrase-bank').getByRole('button',{name,exact:true}).click();
    }
    await page.locator('#free-phrase-story').click();
    await page.locator('#story-title').fill('No fundo do mar');
    await page.locator('#story-art summary').click();
    const surface = page.locator('#story-canvas');
    await surface.scrollIntoViewIfNeeded();
    const canvas = await surface.boundingBox();
    await page.mouse.move(canvas.x+20,canvas.y+20);
    await page.mouse.down();
    await page.mouse.move(canvas.x+60,canvas.y+40,{steps:3});
    await page.mouse.up();
    await page.locator('#story-figure').selectOption('estrela');
    await page.locator('#story-art-center').click();
    await page.locator('#story-add-page').click();
    await page.locator('#story-theme').selectOption('astronomia');
    await page.locator('#story-phrase').selectOption('frase-lua');
    await page.locator('#story-add-page').click();
    await page.getByRole('button',{name:'Subir página 2',exact:true}).click();
    await page.locator('#story-cover').selectOption('1');
    await saved(page);
    await go(page,'responsaveis');
    const download = page.waitForEvent('download');
    await page.locator('#export').click();
    const copy = await (await download).path();
    const expected = (await readState(page)).storyLibrary[0].draft;
    assert.equal(expected.pages[1].art.length,2);

    target = await setup({viewport:{width:320,height:800}});
    const dest = target.page;
    await dest.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await target.context.setOffline(true);
    await dest.reload();
    await dest.locator('#experience').waitFor({state:'visible'});
    await dest.locator('#nav-historias').click();
    await dest.locator('#story-title').fill('Meu livro local');
    await dest.locator('#story-add-page').click();
    await saved(dest);
    const before = await readState(dest);
    await go(dest,'responsaveis');
    await dest.getByText('Importar livros de uma cópia',{exact:true}).click();
    const file = dest.locator('#story-import-file');
    const confirm = dest.locator('#story-import-confirm');
    await file.setInputFiles(copy);
    assert.equal(await dest.locator('#story-import-titles li').innerText(),'No fundo do mar');
    assert.equal((await readState(dest)).storyLibrary.length,1);
    await dest.locator('#story-import-cancel').click();
    assert.equal((await readState(dest)).storyLibrary.length,1);
    await file.setInputFiles(copy);
    await confirm.click();
    await dest.waitForFunction(()=>document.querySelector('#story-import-status').textContent.includes('adicionado'));
    const restored = await readState(dest);
    assert.deepEqual(restored.storyLibrary[0],before.storyLibrary[0]);
    assert.deepEqual(restored.storyLibrary[1].draft,expected);
    for (const key of ['activeStoryId','storyDraft','events','phraseEvents','settings']) assert.deepEqual(restored[key],before[key]);
    await file.setInputFiles(copy);
    await confirm.click();
    await dest.waitForFunction(()=>document.querySelector('#story-import-status').textContent.includes('já estão'));
    assert.equal((await readState(dest)).storyLibrary.length,2);

    await file.setInputFiles({name:'invalido.json',mimeType:'application/json',buffer:Buffer.from('{"schemaVersion":7,"storyLibrary":[{"title":"Inválido","draft":{"version":1,"pages":[]}}]}')});
    await dest.waitForFunction(()=>document.querySelector('#story-import-status').textContent.includes('Nenhum livro'));
    assert.equal(await confirm.isHidden(),true);
    await dest.locator('#nav-historias').click();
    await dest.getByRole('button',{name:'Abrir No fundo do mar'}).click();
    assert.equal(await dest.locator('#story-reading-cover img').first().getAttribute('src'),'/assets/peixe.svg');
    await dest.locator('#story-start-book').click();
    assert.equal(await dest.locator('#story-page-text').innerText(),'A LUA ESTÁ NO CÉU.');
    await dest.locator('#story-next').click();
    assert.equal(await dest.locator('#story-page-text').innerText(),'Eu vejo peixe.');
    assert.equal(await dest.locator('#story-reader-art polyline').count(),1);
    assert.equal(await dest.locator('#story-reader-art image').count(),1);
    assert.deepEqual([...source.failures,...target.failures],[]);
  } finally {
    await target?.browser.close();
    await source.browser.close();
  }
});

test('download this book exports only the selected editable story and can be imported offline', async () => {
  const source = await setup({viewport:{width:320,height:800}});
  let target;
  try {
    const {page} = source;
    const draft = {version:1,coverPage:1,pages:[
      {characterId:'peixe',sceneId:'mar',phraseId:null,freePhrase:'Eu vejo peixe.',art:[
        {kind:'stroke',color:'#204ecf',points:[[20,30],[75,60]]},
        {kind:'figure',id:'estrela',at:[200,120]}
      ]},
      {characterId:'lua',sceneId:'ceu',phraseId:'frase-lua'}
    ]};
    await page.evaluate(async book=>{
      const store=await import('/storage/store.mjs');
      await store.saveStory(book,'book-one','Uma noite no mar');
      await store.saveStory({version:1,pages:[book.pages[1]]},'book-two','Outro livro');
      await store.settings({dark:true});
      await store.record({wordId:'peixe',outcome:'completed',activity:'build'});
    },draft);
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await source.context.setOffline(true);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    await page.locator('#nav-historias').click();
    await page.getByRole('button',{name:'Abrir Uma noite no mar',exact:true}).click();
    const downloadEvent = page.waitForEvent('download');
    await page.getByRole('button',{name:'Baixar este livro',exact:true}).click();
    const download = await downloadEvent;
    assert.equal(download.suggestedFilename(),'pequenas-girafas-uma-noite-no-mar.json');
    const copy = await download.path();
    const {readFile} = await import('node:fs/promises');
    assert.deepEqual(JSON.parse(await readFile(copy,'utf8')),{
      schemaVersion:7,storyLibrary:[{title:'Uma noite no mar',draft}]
    });

    target = await setup({viewport:{width:320,height:800}});
    const dest = target.page;
    await dest.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await target.context.setOffline(true);
    await dest.reload();
    await dest.locator('#experience').waitFor({state:'visible'});
    await go(dest,'responsaveis');
    await dest.getByText('Importar livros de uma cópia',{exact:true}).click();
    await dest.locator('#story-import-file').setInputFiles(copy);
    await dest.getByRole('button',{name:'Importar livros',exact:true}).click();
    await dest.waitForFunction(()=>document.querySelector('#story-import-status').textContent.includes('adicionado'));
    await dest.locator('#nav-historias').click();
    await dest.getByRole('button',{name:'Abrir Uma noite no mar',exact:true}).click();
    assert.equal(await dest.locator('#story-reading-cover img').first().getAttribute('src'),'/assets/lua.svg');
    await dest.getByRole('button',{name:'Editar história',exact:true}).click();
    assert.equal(await dest.locator('#story-pages li').count(),2);
    await dest.getByRole('button',{name:'Editar página 1',exact:true}).click();
    assert.equal(await dest.locator('#story-candidate-text').innerText(),'Eu vejo peixe.');
    assert.equal(await dest.locator('#story-canvas polyline').count(),1);
    assert.equal(await dest.locator('#story-canvas image').count(),1);
    assert.deepEqual([...source.failures,...target.failures],[]);
  } finally {
    await target?.browser.close();
    await source.browser.close();
  }
});

test('direct image changes work offline with personalization off and no learning history', async () => {
  const {browser,context,page,failures} = await setup({viewport:{width:320,height:800}});
  try {
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await page.locator('#experience').waitFor({state:'visible'});
    await go(page,'responsaveis');
    await page.locator('#adapt').uncheck();
    await page.waitForFunction(async()=>(await (await import('/storage/store.mjs')).load()).settings.adapt===false);
    await page.locator('#nav-atividades').click();
    const presentation = page.locator('#presentation-select');
    const before = await presentation.inputValue();
    await page.locator('#next-image').press('Enter');
    assert.notEqual(await presentation.inputValue(),before);
    assert.equal(await page.locator('#word').inputValue(),'peixe');
    assert.equal(await page.locator('#picture').evaluate(async img=>{await img.decode();return img.naturalWidth>0;}),true);
    const state = await page.evaluate(async()=>(await import('/storage/store.mjs')).load());
    assert.deepEqual(state.events,[]);
    assert.deepEqual(failures,[]);
  } finally {await browser.close();}
});

test('Cotidiano works offline in the report preview, filters and printout',async()=>{
 const {browser,context,page,failures}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.evaluate(async()=>{
   const {mutate}=await import('/storage/store.mjs');
   const {localDay}=await import('/ai/adaptive-learning/engine.mjs');
   const day=localDay();
   await mutate(state=>({...state,
    events:[{wordId:'peixe',activity:'build',outcome:'completed',day}],
    phraseEvents:['frase-me-ajuda','frase-peixe'].map(phraseId=>({phraseId,day,outcome:'completed'}))
   }));
  });
  await context.setOffline(true);
  await page.reload();
  await go(page,'responsaveis');
  assert.match(await page.innerText('#phrase-progress'),/ME AJUDA: 1 conclusão/);
  assert.equal(await page.locator('#theme option[value="cotidiano"]').count(),0);
  for(const [theme,count] of [['all',2],['cotidiano',1]]){
   await page.selectOption('#report-theme',theme);
   await page.click('#generate-report');
   await page.waitForSelector('#report-preview');
   assert.equal(await page.locator('#report-preview .report-phrase-row').count(),count);
   const preview=await page.innerText('#report-preview');
   assert.match(preview,/ME AJUDA/);
   assert.match(preview,/Cotidiano/);
   assert.doesNotMatch(preview,/Tema não informado/);
  }
  assert.equal(await page.locator('#report-preview .report-row').count(),0);
  await page.evaluate(()=>{window.print=()=>{window.printed=document.querySelector('#report-print-root').textContent;};});
  await page.click('#print-report');
  await page.waitForFunction(()=>Boolean(window.printed));
  const printed=await page.evaluate(()=>window.printed);
  assert.match(printed,/ME AJUDA/);
  assert.doesNotMatch(printed,/PEIXE|Tema não informado/);
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('all eleven Cotidiano recordings play offline without device voices',async()=>{
 const {browser,context,page,failures}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('#experience');
  await page.evaluate(()=>Object.defineProperty(window,'speechSynthesis',{value:undefined,configurable:true}));
  await page.selectOption('#phrase-theme','cotidiano');
  const ids=await page.locator('#phrase-choice option').evaluateAll(options=>options.map(option=>option.value));
  assert.equal(ids.length,11);
  for(const id of ids){
   await page.selectOption('#phrase-choice',id);
   await page.click('#phrase-listen');
   await page.waitForFunction(()=>document.querySelector('#phrase-audio-status').textContent==='Leitura concluída.');
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('all areas reflow at narrow widths and expose the visible letter pairs',async()=>{
 const {browser,page,failures}=await setup({viewport:{width:320,height:844}});
 try{
  const letters=page.locator('#letters button');
  assert.equal(await letters.count(),26);
  for(const button of await letters.all()){
   assert.ok((await button.getAttribute('aria-label')).startsWith(await button.textContent()));
  }
  for(const [width,size] of [[320,100],[320,200],[390,200]]){
   await page.setViewportSize({width,height:844});
   await page.evaluate(percent=>{document.documentElement.style.fontSize=percent+'%';},size);
   for(const area of ['atividades','historias','apoios','responsaveis']){
    await page.click('#nav-'+area);
    if(area==='responsaveis'){await expandAdultGroups(page);await page.selectOption('#report-period','range');}
    assert.equal(await page.locator('h1:visible').count(),1);
    const actual=await page.evaluate(()=>document.documentElement.scrollWidth);
    assert.ok(actual<=width+1,area+' at '+size+'% needs '+actual+'px on '+width+'px');
   }
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('activity shortcuts isolate each activity and preserve work offline',async()=>{
 const {browser,context,page,failures}=await setup({viewport:{width:390,height:844}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  const choose=id=>page.locator('.choices a[href="#'+id+'"]').click();
  await choose('atividade');
  await page.getByRole('button',{name:'Adicionar P',exact:true}).click();
  const slots=await page.innerText('#slots');
  assert.ok(await page.isHidden('#frases'));
  await page.click('#nav-atividades');
  await choose('frases');
  await page.click('#phrase-bank button[data-token-key="0"]');
  assert.ok(await page.isHidden('#atividade'));
  await page.goBack();
  await page.waitForSelector('.choices');
  await choose('alfabeto');
  assert.ok(await page.isVisible('#letters'));
  assert.ok(await page.isHidden('#frases'));
  await page.click('.brand');
  await choose('historias');
  await page.waitForSelector('#story-editor');
  await page.click('#nav-atividades');
  assert.equal(await page.innerText('#slots'),slots);
  assert.equal(await page.locator('#phrase-slots button').count(),1);
  await choose('frases');
  await page.reload();
  await page.waitForSelector('#phrase-bank button');
  assert.ok(await page.isHidden('#phrase-theme'));
  await page.click('#phrase-options > summary');
  await page.waitForSelector('#phrase-theme');
  assert.ok(await page.isHidden('#alfabeto'));
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('home links return to the cards from each activity offline',async()=>{
 const {browser,page,context,failures}=await setup({viewport:{width:320,height:800}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  const home=page.getByRole('link',{name:'Início',exact:true});
  const back=page.getByRole('link',{name:'Voltar ao início',exact:true});
  for(const id of ['alfabeto','atividade','frases','historias']){
   assert.equal(await home.getAttribute('aria-current'),'page');
   assert.ok(await back.isHidden());
   await page.click('.choices a[href="#'+id+'"]');
   assert.equal(await home.getAttribute('aria-current'),null);
   const box=await back.boundingBox();
   assert.ok(box.y>=0&&box.y+box.height<=800);
   await back.focus();
   await page.keyboard.press('Enter');
   assert.ok(await page.locator('#menu-title').evaluate(el=>el===document.activeElement));
  }
  await page.click('.choices a[href="#atividade"]');
  await page.getByRole('button',{name:'Adicionar P',exact:true}).click();
  await home.click();
  assert.ok(await page.isVisible('.choices'));
  assert.match(await page.innerText('#slots'),/P/);
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('backup reads other tabs and rejects deleted records without BroadcastChannel', async () => {
  const {browser, context, page} = await setup();
  try {
    await context.addInitScript(() => { window.BroadcastChannel = undefined; });
    const other = await context.newPage();
    await other.goto(URL);
    await other.waitForSelector('#experience');
    await go(other, 'responsaveis');
    await construct(page, 'PEIXE');
    const download = other.waitForEvent('download', {timeout: 5000});
    await other.click('#export');
    const {readFile} = await import('node:fs/promises');
    const backup = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    assert.equal(backup.events.length, 1);
    await other.reload();
    await other.waitForSelector('#experience');
    await go(other, 'responsaveis');
    assert.match(await other.textContent('#progress'), /PEIXE: 1/);
    await go(page, 'responsaveis');
    await page.click('#delete');
    await page.click('#confirm-delete');
    await page.waitForSelector('#delete-confirm', {state:'hidden'});
    const files = [];
    other.on('download', file => files.push(file));
    await other.evaluate(() => document.querySelector('#export').click());
    await other.waitForFunction(() => document.querySelector('#data-feedback').textContent.includes('apagados em outra aba'));
    assert.equal(files.length, 0);
    assert.match(await other.textContent('#progress'), /Ainda não há/);
  } finally { await browser.close(); }
});

test('backup refuses to use memory when storage cannot be verified', async () => {
  const {browser, context, page} = await setup();
  try {
    await context.addInitScript(() => Object.defineProperty(window, 'indexedDB', {get(){throw new Error('unavailable');}}));
    await page.reload();
    await page.waitForSelector('#experience');
    await go(page, 'responsaveis');
    const files = [];
    page.on('download', file => files.push(file));
    await page.click('#export');
    await page.waitForFunction(() => document.querySelector('#data-feedback').textContent.includes('Cópia cancelada'));
    assert.equal(files.length, 0);
  } finally { await browser.close(); }
});

test('deleted book cannot be downloaded from an old view', async () => {
  const {browser, page} = await setup();
  try {
    await page.click('#nav-historias');
    await page.fill('#story-title', 'Livro fictício');
    await page.click('#story-add-page');
    await page.click('#story-save');
    await page.waitForFunction(() => document.querySelector('#story-status').textContent.includes('História salva'));
    await page.reload();
    await page.waitForSelector('#experience');
    await page.click('#nav-historias');
    await page.getByRole('button',{name:'Abrir Livro fictício',exact:true}).click();
    await page.waitForSelector('#story-download-book');
    const files = [];
    page.on('download', file => files.push(file));
    await page.evaluate(async () => {
      await (await import('/storage/store.mjs')).erase();
      document.querySelector('#story-download-book').click();
    });
    await page.waitForFunction(() => document.querySelector('#data-feedback').textContent.includes('apagados em outra aba'));
    assert.equal(files.length, 0);
    assert.equal(await page.locator('#story-download-book').isVisible(), false);
  } finally { await browser.close(); }
});

test('import checks file size before reading and clears a previous preview', async () => {
  const {browser, page} = await setup();
  try {
    await go(page, 'responsaveis');
    await page.locator('#import-books > summary').click();
    await page.evaluate(() => {
      window.readCount = 0;
      const read = File.prototype.text;
      File.prototype.text = function() { window.readCount++; return read.call(this); };
    });
    const select = size => page.evaluate(size => {
      const json = JSON.stringify({schemaVersion:7,storyLibrary:[{title:'Teste',draft:{version:1,
        pages:[{characterId:'peixe',sceneId:'mar',phraseId:'frase-peixe'}]}}]});
      const transfer = new DataTransfer();
      transfer.items.add(new File([json.padEnd(size)], 'teste.json', {type:'application/json'}));
      const input = document.querySelector('#story-import-file');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    }, size);
    await select(10 * 1024 * 1024);
    await page.waitForSelector('#story-import-preview');
    await select(10 * 1024 * 1024 + 1);
    assert.match(await page.textContent('#story-import-status'), /10 MiB/);
    assert.equal(await page.evaluate(() => window.readCount), 1);
    assert.equal(await page.isVisible('#story-import-preview'), false);
    assert.equal(await page.locator('#story-import-titles li').count(), 0);
  } finally { await browser.close(); }
});

test('landscape cards and enlarged navigation keep labels and keyboard focus visible', async () => {
  const {browser, page, failures} = await setup();
  try {
    for (const [width,height] of [[568,320],[844,390],[320,568]]) {
      await page.setViewportSize({width,height});
      const cards = await page.locator('.choices a').evaluateAll(links => {
        const top = document.querySelector('#bottom-nav').getBoundingClientRect().top;
        return links.map(link => link.getBoundingClientRect().bottom <= top);
      });
      assert.deepEqual(cards,[true,true,true,true]);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.waitForFunction(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom)
      >= document.querySelector('#bottom-nav').offsetHeight);
    const labels = await page.locator('#bottom-nav a').evaluateAll(links => links.map(link => {
      const range = document.createRange();
      range.selectNodeContents(link.lastChild);
      const box = link.getBoundingClientRect();
      return range.getClientRects().length === 1 && box.left >= 0 && box.right <= innerWidth && box.height >= 48;
    }));
    assert.deepEqual(labels,[true,true,true,true]);
    await page.locator('#nav-apoios').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => document.querySelector('#configuracoes').contains(document.activeElement)
      && document.activeElement.getBoundingClientRect().bottom <= document.querySelector('#bottom-nav').getBoundingClientRect().top);
    assert.deepEqual(failures,[]);
  } finally { await browser.close(); }
});

test('word and phrase shortcuts show playable cards before options and preserve selections',async()=>{
 const {browser,page,failures}=await setup({viewport:{width:390,height:844}});
 try{
  for(const [area,bank,options,chosen,select] of [
   ['atividade','#letter-bank','#word-options','#slots','#theme'],
   ['frases','#phrase-bank','#phrase-options','#phrase-slots','#phrase-theme']
  ]){
   await page.click('.choices a[href="#'+area+'"]');
   const box=await page.locator(bank).boundingBox();
   assert.ok(box.y>0 && box.y+box.height <= (await page.locator('#bottom-nav').boundingBox()).y);
   assert.ok(await page.isHidden(select));
   await page.locator(bank+' button').first().click();
   const before=await page.innerText(chosen);
   const toggle=page.locator(options+' > summary');
   await toggle.press('Enter');
   assert.ok(await page.isVisible(select));
   await toggle.press('Enter');
   assert.ok(await page.isHidden(select));
   assert.equal(await page.innerText(chosen),before);
   await page.click('#back-home');
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('short screens can scroll to the letters without a pinned picture',async()=>{
 const {browser,page}=await setup({viewport:{width:320,height:568}});
 try{
  await page.click('.choices a[href="#atividade"]');
  await page.locator('#letter-bank').evaluate(el=>el.scrollIntoView({block:'center'}));
  const letters=await page.locator('#letter-bank').boundingBox();
  const picture=await page.locator('.picture-card').boundingBox();
  assert.ok(picture.y+picture.height<=letters.y);
  assert.ok(letters.y>=0 && letters.y+letters.height<=(await page.locator('#bottom-nav').boundingBox()).y);
  await page.getByRole('button',{name:'Adicionar P',exact:true}).click();
  assert.match(await page.innerText('#slots'),/P/);
 }finally{await browser.close();}
});

test('guardian menu keeps five independent sections and cancels pending deletion offline',async()=>{
 const {browser,page,context,failures}=await setup({viewport:{width:320,height:568}});
 try{
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.click('#nav-responsaveis');
  const groups=page.locator('#responsaveis > .adult-group');
  assert.equal(await groups.count(),5);
  const last=await groups.last().boundingBox();
  assert.ok(last.y+last.height <= (await page.locator("#bottom-nav").boundingBox()).y);
  assert.equal(await page.locator('.adult-group[open]').count(),0);
  for(const [key,control] of [['progress','#progress'],['preferences','#adapt'],['reports','#report-theme'],['backup','#export'],['privacy','#delete']]){
   const summary=page.locator('#adult-'+key+' > summary');
   await summary.press('Enter');
   assert.ok(await page.isVisible(control));
   if(key==='backup')assert.ok(await page.isHidden('#delete'));
   if(key==='privacy')await page.click('#delete');
   await summary.press('Space');
   assert.ok(await page.isHidden(control));
  }
  await page.click('#adult-privacy > summary');
  assert.ok(await page.isHidden('#confirm-delete'));
  await page.click('#delete');
  await page.click('#nav-atividades');
  await page.click('#nav-responsaveis');
  assert.equal(await page.locator('.adult-group[open]').count(),0);
  await page.click('#adult-privacy > summary');
  assert.ok(await page.isHidden('#confirm-delete'));
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});

test('story conflict keeps unsaved edits and protects the newer book',async()=>{
 const {browser,page,context}=await setup();
 try{
  await page.click('#nav-historias');
  await page.fill('#story-title','Original');
  await page.click('#story-add-page');
  await page.click('#story-save');
  await page.waitForFunction(()=>document.querySelector('#story-save').disabled && document.querySelector('#story-status').textContent.includes('História salva'));
  const other=await context.newPage();
  await other.goto(URL+'/#historias');
  await other.waitForSelector('#story-title');
  assert.equal(await other.inputValue('#story-title'),'Original');
  await page.click('#story-add-page');
  await page.click('#story-save');
  await page.waitForFunction(async()=> (await (await import('/storage/store.mjs')).load()).storyDraft.pages.length===2);
  await other.fill('#story-title','Edição local');
  await other.click('#story-save');
  await other.waitForFunction(()=>document.querySelector('#story-status').textContent.includes('Outra aba'));
  assert.equal(await other.inputValue('#story-title'),'Edição local');
  assert.equal(await other.locator('#story-pages li').count(),1);
  const saved=await other.evaluate(async()=> (await (await import('/storage/store.mjs')).load()).storyLibrary[0]);
  assert.equal(saved.title,'Original');
  assert.equal(saved.draft.pages.length,2);
 }finally{await browser.close();}
});

test('story printing rechecks deletion after image decoding without notifications',async()=>{
 const {browser,page}=await setup();
 try{
  await page.click('#nav-historias');
  await page.click('#story-add-page');
  await page.evaluate(()=>{
   window.calls=0;
   window.print=()=>window.calls++;
   const decode=HTMLImageElement.prototype.decode;
   let erased;
   HTMLImageElement.prototype.decode=async function(){
    if(this.closest('#story-book-print')){
     erased??=import('/storage/store.mjs').then(store=>store.erase());
     await erased;
    }
    return decode.call(this);
   };
  });
  await page.click('#story-print');
  await page.waitForFunction(()=>document.querySelector('#data-feedback').textContent.includes('apagados em outra aba'));
  assert.equal(await page.evaluate(()=>window.calls),0);
  assert.equal(await page.locator('#story-book-print').count(),0);
 }finally{await browser.close();}
});

test('leaving backup clears local import titles and pending confirmation',async()=>{
 const {browser,page}=await setup();
 try{
  await page.click('#nav-responsaveis');
  for(const leave of ['#import-books > summary','#adult-backup > summary','#nav-atividades']){
   for(const id of ['adult-backup','import-books']){
    if(!await page.locator('#'+id).evaluate(e=>e.open))await page.click('#'+id+' > summary');
   }
   const data={schemaVersion:7,storyLibrary:[{title:'Fictício',draft:{version:1,pages:[{characterId:'peixe',sceneId:'mar',phraseId:'frase-peixe'}]}}]};
   await page.setInputFiles('#story-import-file',{name:'livro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await page.waitForSelector('#story-import-preview');
   await page.click(leave);
   await page.waitForFunction(()=>document.querySelector('#story-import-preview').hidden);
   assert.equal(await page.locator('#story-import-titles li').count(),0);
   assert.equal(await page.inputValue('#story-import-file'),'');
  }
 }finally{await browser.close();}
});

test('large text keeps letters clickable below the illustration at intermediate widths',async()=>{
 const {browser,page}=await setup({viewport:{width:568,height:800}});
 try{
  await page.click('.choices a[href="#atividade"]');
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  for(const width of [568,600]){
   await page.setViewportSize({width,height:800});
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('.picture-card')).position==='static');
   const tile=page.locator('#letter-bank button:enabled').first();
   await tile.evaluate(node=>node.scrollIntoView({block:'center'}));
   await tile.click({timeout:5000});
  }
  assert.equal(await page.locator('#letter-bank button:disabled').count(),2);
 }finally{await browser.close();}
});

test('dark mode preserves layout, follows the privacy notice offline and prints in light colors',async()=>{
 const {browser,page,context,failures}=await setup({viewport:{width:390,height:844}});
 try{
  const geometry=()=>page.locator('.choices a, #bottom-nav a').evaluateAll(items=>items.map(item=>{
   const {x,y,width,height}=item.getBoundingClientRect();
   return [x,y+scrollY,width,height];
  }));
  const colors=()=>page.evaluate(()=>[
   getComputedStyle(document.documentElement).colorScheme,
   getComputedStyle(document.body).backgroundColor,
   document.querySelector('meta[name="theme-color"]').content
  ]);
  const dark=['dark','rgb(43, 33, 25)','#2b2119'];
  const light=await colors();
  await page.click('#nav-atividades');
  const before=await geometry();
  await page.click('#nav-apoios');
  await page.check('#dark');
  assert.deepEqual(await colors(),dark);
  await page.click('#nav-atividades');
  assert.deepEqual(await geometry(),before);
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('#experience');
  assert.deepEqual(await colors(),dark);
  await page.click('#nav-responsaveis');
  await page.click('#adult-privacy > summary');
  await page.click('a[href="/privacy.html"]');
  await page.waitForSelector('body[data-privacy].dark');
  assert.deepEqual(await colors(),dark);
  await page.emulateMedia({media:'print'});
  assert.equal((await colors())[0],'light');
  await page.emulateMedia({media:'screen'});
  await page.click('a[href="/"]');
  await page.click('#nav-apoios');
  await page.uncheck('#dark');
  assert.deepEqual(await colors(),light);
  await page.waitForFunction(async()=>!(await (await import('/storage/store.mjs')).load()).settings.dark);
  await page.reload();
  await page.waitForSelector('#experience');
  assert.deepEqual(await colors(),light);
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
});
