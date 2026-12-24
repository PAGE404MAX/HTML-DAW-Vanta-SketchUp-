/* Browser regression for the drum rack's aligned, accessible channel rows. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH, headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width:1440,height:900});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8000/', {waitUntil:'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone && window.__vwinBooted);
    await page.click('#btnDrum');
    await page.waitForFunction(() => document.querySelectorAll('#stepGrid .step').length === state.drums.length * 32);
    const aligned = await page.evaluate(() => [...document.querySelectorAll('#padGrid .pad')].every(p => {
      const step = document.querySelector(`#stepGrid .step[data-pad="${p.dataset.pad}"][data-step="0"]`);
      return Math.abs(p.getBoundingClientRect().top - step.getBoundingClientRect().top) < 1;
    }));
    assert(aligned, 'channel names must align with their steps');
    assert.equal(await page.$eval('#songWrap', e => getComputedStyle(e).display), 'none');
    await page.click('#stepGrid .step[data-pad="1"][data-step="4"]');
    assert.equal(await page.$eval('#stepGrid .step[data-pad="1"][data-step="4"]', e => e.getAttribute('aria-pressed')), 'true');
    assert.equal(await page.evaluate(() => drumUI.sel), 1, 'step selection updates the inspector');
    await page.click('[data-drum-bar="1"]');
    const bar2 = await page.evaluate(() => {
      const v = document.querySelector('#drumRackViewport'), e = document.querySelector('#stepGrid .step[data-pad="0"][data-step="16"]'), p = document.querySelector('#padGrid .pad');
      const a = e.getBoundingClientRect(), b = p.getBoundingClientRect(), hit = document.elementFromPoint(a.x + a.width/2, a.y + a.height/2);
      return {scroll:v.scrollLeft, hit:hit === e, nextToLabel:a.left >= b.right && a.left-b.right < 45};
    });
    assert(bar2.scroll > 0 && bar2.hit && bar2.nextToLabel, 'bar two must remain visible next to the sticky channels');
    await page.focus('#stepGrid .step[data-pad="0"][data-step="16"]');
    await page.keyboard.press('Space');
    assert.equal(await page.$eval('#stepGrid .step[data-pad="0"][data-step="16"]', e => e.getAttribute('aria-pressed')), 'true');
    await page.click('[data-drum-bar="0"]');
    assert.equal(await page.$eval('#drumRackViewport', e => e.scrollLeft), 0);
    // Filtered channels retain the same ordering and row alignment as their steps.
    await page.evaluate(() => { state.drums[1].group = 'TEST'; state.drums[3].group = 'TEST'; renderDrumPanel(); });
    await page.click('#padGroups [data-g="TEST"]');
    const filtered = await page.evaluate(() => ({pads:[...document.querySelectorAll('#padGrid .pad')].map(e=>+e.dataset.pad), rows:[...document.querySelectorAll('#stepGrid .step[data-step="0"]')].map(e=>+e.dataset.pad), aligned:[...document.querySelectorAll('#padGrid .pad')].every(p=>Math.abs(p.getBoundingClientRect().top-document.querySelector(`#stepGrid .step[data-pad="${p.dataset.pad}"][data-step="0"]`).getBoundingClientRect().top)<1)}));
    assert.deepEqual(filtered.pads, [1,3]); assert.deepEqual(filtered.rows, [1,3]); assert(filtered.aligned);
    await page.click('#padGroups [data-g=""]');
    await page.click('#drumModeSeg [data-dmode="song"]'); await wait(100);
    assert.notEqual(await page.$eval('#songWrap', e => getComputedStyle(e).display), 'none');
    assert.equal(await page.$eval('#stepGrid .step', e => e.getAttribute('aria-disabled')), 'true');
    await page.click('#bannerToPattern');
    assert.equal(await page.$eval('#stepGrid .step', e => e.getAttribute('aria-disabled')), 'false');
    assert.deepEqual(errors, []);
    console.log('Drum rack: aligned rows, two bars, keyboard editing, selection, groups and song mode passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
