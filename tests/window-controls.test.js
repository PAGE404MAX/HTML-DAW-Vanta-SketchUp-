/* Optional real-mouse Chromium integration: serve the app, set NODE_PATH and CHROME_PATH. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page = await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url=process.env.VANTA_URL||'http://127.0.0.1:8000/';
  async function click(sel) {
    const e=await page.$(sel);assert(e,'missing '+sel);
    const r=await e.boundingBox();assert(r,'hidden '+sel);
    const x=r.x+r.width/2,y=r.y+r.height/2;
    assert(await page.evaluate((e,x,y)=>{let h=document.elementFromPoint(x,y);return h===e||e.contains(h)},e,x,y),'covered '+sel);
    await page.mouse.click(x,y);await wait(80);
  }
  async function rect(sel){return page.$eval(sel,e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})}
  async function only(id){await page.evaluate(id=>{__vwin.ids().forEach(i=>__vwin.close(i));__vwin.open(id)},id);await wait(100)}
  try {
    await page.setViewport({width:1600,height:1000});
    await page.goto(url,{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(()=>window.__vwin && __vwin.ids().length>=8);
    for(const id of await page.evaluate(()=>__vwin.ids())) {
      await only(id);
      const selector=await page.evaluate(id=>'#'+__vwin.def(id).el.id,id);
      const before=await rect(selector);
      const min=selector+' .vwin-min', max=selector+' .vwin-max';
      assert.equal(await page.$eval(min,e=>e.getAttribute('aria-expanded')),'true');
      await click(min);
      const collapsed=await rect(selector);
      assert.equal(collapsed.h,26,id+' collapsed height');
      assert.equal(collapsed.w,before.w,id+' collapsed width');
      assert.equal(await page.$eval(min,e=>e.getAttribute('aria-expanded')),'false');
      assert(await page.$eval(selector,e=>[...e.children].filter(c=>!c.classList.contains('vwin-bar')).every(c=>getComputedStyle(c).display==='none')),id+' content hidden');
      await click(min);assert.deepEqual(await rect(selector),before,id+' restore from minimize');
      await click(max);
      assert.deepEqual(await rect(selector),await rect('#stage'),id+' maximize fills stage');
      assert.equal(await page.$eval(max,e=>e.getAttribute('aria-pressed')),'true');
      assert(await page.$eval(selector+' .vwin-rs-se',e=>getComputedStyle(e).display==='none'),id+' maximized resize handles');
      await click(min);assert.equal((await rect(selector)).h,26,id+' minimize while maximized');
      await click(min);assert.deepEqual(await rect(selector),await rect('#stage'),id+' restore to maximized');
      await click(max);assert.deepEqual(await rect(selector),before,id+' restore original geometry');
      await click(selector+' .vwin-x');assert(!(await page.evaluate(id=>__vwin.isOpen(id),id)),id+' close');
    }
    // A collapsed bar stays draggable; opening its view again expands it.
    await only('channel');
    const sel='#channelRackView', start=await rect(sel);
    await click(sel+' .vwin-min');
    const bar=await rect(sel+' .vwin-title');
    await page.mouse.move(bar.x+50,bar.y+bar.h/2);await page.mouse.down();
    await page.mouse.move(bar.x+120,bar.y+bar.h/2+55,{steps:6});await page.mouse.up();await wait(100);
    const moved=await rect(sel);assert(moved.x>start.x+40&&moved.y>start.y+30,'collapsed bar dragged');
    await click('#viewToggles [data-view="channel"]');
    const expanded=await rect(sel);assert.equal(expanded.h,start.h);assert.equal(expanded.x,moved.x);assert.equal(expanded.y,moved.y);
    // Native keyboard activation is not consumed by transport shortcuts.
    await click(sel+' .vwin-min');await page.keyboard.press('Space');
    assert.equal((await rect(sel)).h,start.h,'Space restores focused button');
    assert(!(await page.evaluate(()=>state.playing)),'Space did not start transport');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.className),'vwin-max');
    await page.keyboard.press('Enter');assert.deepEqual(await rect(sel),await rect('#stage'));
    // Neither action interrupts the transport or changes the song.
    const song=await page.evaluate(()=>JSON.stringify(projectData().layers));
    await click('#btnPlay');assert(await page.evaluate(()=>state.playing));
    await click(sel+' .vwin-min');assert(await page.evaluate(()=>state.playing));
    await click(sel+' .vwin-min');assert(await page.evaluate(()=>state.playing));
    await click('#btnStop');assert.equal(await page.evaluate(()=>JSON.stringify(projectData().layers)),song);
    // The stage can change size independently of the viewport (typing-key bar).
    await click('#btnKeys');await wait(250);assert.deepEqual(await rect(sel),await rect('#stage'));
    await click('#btnKeys');await wait(250);assert.deepEqual(await rect(sel),await rect('#stage'));
    // Viewport changes keep maximized frames fitted and normal geometry restorable.
    await page.setViewport({width:1200,height:760});await wait(250);
    assert.deepEqual(await rect(sel),await rect('#stage'));
    await page.setViewport({width:1600,height:1000});await wait(250);
    await click(sel+' .vwin-max');assert.deepEqual(await rect(sel),expanded);
    // Both modes and the normal rectangle survive reload.
    await click(sel+' .vwin-max');await wait(350);await page.reload({waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(()=>window.__vwin&&__vwin.ids().length>=8);
    assert.deepEqual(await rect(sel),await rect('#stage'),'maximized persisted');
    await click(sel+' .vwin-max');assert.deepEqual(await rect(sel),expanded,'restorable rect persisted');
    await click(sel+' .vwin-min');await wait(350);await page.reload({waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(()=>window.__vwin&&__vwin.ids().length>=8);
    assert.equal((await rect(sel)).h,26,'minimized persisted');
    await click(sel+' .vwin-min');assert.deepEqual(await rect(sel),expanded);
    // Restoring after a large viewport shrink keeps the title-bar actions reachable.
    await click(sel+' .vwin-max');await page.setViewport({width:640,height:450});await wait(200);
    assert.deepEqual(await rect(sel),await rect('#stage'));
    await click(sel+' .vwin-max');
    const small=await rect(sel), stage=await rect('#stage');
    assert(small.x+small.w<=stage.x+stage.w+1&&small.y+small.h<=stage.y+stage.h+1,'restored frame fits smaller stage');
    await click(sel+' .vwin-min');await click(sel+' .vwin-min');
    await page.setViewport({width:1600,height:1000});await wait(200);
    // Reset clears both modes, restores defaults and keeps controls usable.
    await click(sel+' .vwin-max');await page.evaluate(()=>__vwin.reset());await wait(150);
    assert(await page.$eval(sel,e=>!e.classList.contains('vmaximized')&&!e.classList.contains('vminimized')));
    await click(sel+' .vwin-min');assert.equal((await rect(sel)).h,26);
    assert.deepEqual(errors,[]);
    console.log('All floating windows: minimize/maximize, mouse drag, keyboard, viewport, close, persistence and reset passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
