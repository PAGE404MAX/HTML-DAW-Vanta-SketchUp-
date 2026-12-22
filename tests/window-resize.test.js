/* Browser integration test: install puppeteer-core outside the app, serve the
   repository, then set NODE_PATH, CHROME_PATH and optionally VANTA_URL. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const puppeteer = require('puppeteer-core');
const url = process.env.VANTA_URL || 'http://127.0.0.1:8000/';
const chrome = process.env.CHROME_PATH;
if (!chrome) throw Error('Set CHROME_PATH to a Chromium executable');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    await page.setViewport({ width: 1600, height: 1000 });
    await page.goto(url, { waitUntil: 'networkidle2' });await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(() => window.__vwinBooted && __vwin.def('mastervis'));
    const ids = await page.evaluate(() => __vwin.ids());
    assert.deepEqual(ids, ['playlist', 'channel', 'mixer', 'trackeq', 'piano', 'synth', 'drum', 'fx', 'mastervis']);
    const dirs = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
    for (const id of ids) {
      for (const dir of dirs) {
        const before = await page.evaluate(({ id, dir }) => {
          __vwin.ids().forEach(i => __vwin.close(i)); __vwin.open(id);
          const d = __vwin.def(id), w = Math.max(800, d.minW + 100), h = Math.max(500, d.minH + 100);
          Object.assign(d.state, { x: 180, y: 130, w, h });
          Object.assign(d.el.style, { left: '180px', top: '130px', width: w + 'px', height: h + 'px' });
          // Scroll actual contents, not the frame. Handles must remain usable.
          d.el.querySelectorAll('.vwin-content, #drumBody, #drumRight, #padGrid, #stepGrid').forEach(e => { e.scrollTop = e.scrollHeight; });
          const hnd = d.el.querySelector('.vwin-rs-' + dir), r = hnd.getBoundingClientRect();
          const x = r.x + r.width / 2, y = r.y + r.height / 2;
          return { x, y, hit: document.elementFromPoint(x, y) === hnd, rect: __vwin.rect(id) };
        }, { id, dir });
        assert(before.hit, id + ' ' + dir + ' handle obscured after scrolling');
        const dx = dir.includes('e') ? 40 : dir.includes('w') ? -40 : 0;
        const dy = dir.includes('s') ? 40 : dir.includes('n') ? -40 : 0;
        await page.mouse.move(before.x, before.y); await page.mouse.down();
        await page.mouse.move(before.x + dx, before.y + dy, { steps: 4 }); await page.mouse.up();
        await wait(40);
        const after = await page.evaluate(id => {
          const d = __vwin.def(id), r = d.el.getBoundingClientRect();
          return { state: __vwin.rect(id), width: r.width, height: r.height };
        }, id);
        if (dx) assert(after.width >= before.rect.w + 35, id + ' ' + dir + ' width');
        if (dy) assert(after.height >= before.rect.h + 35, id + ' ' + dir + ' height');
        assert(Math.abs(after.width - after.state.w) < 1 && Math.abs(after.height - after.state.h) < 1, id + ' visual/state mismatch');
      }
      console.log(id + ': 8 edges/corners passed with mouse');
    }
    // Inward drags stop at each window's minimum while keeping the top/left fixed.
    for (const id of ids) {
      const start = await page.evaluate(id => {
        __vwin.ids().forEach(i => __vwin.close(i)); __vwin.open(id);
        const d = __vwin.def(id), w = d.minW + 100, h = d.minH + 100;
        Object.assign(d.state, { x: 100, y: 80, w, h });
        Object.assign(d.el.style, { left: '100px', top: '80px', width: w + 'px', height: h + 'px' });
        const r = d.el.querySelector('.vwin-rs-se').getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, minW: d.minW, minH: d.minH };
      }, id);
      await page.mouse.move(start.x, start.y); await page.mouse.down();
      await page.mouse.move(start.x - 180, start.y - 180); await page.mouse.up();
      const end = await page.evaluate(id => __vwin.rect(id), id);
      assert.equal(end.w, start.minW, id + ' min width');
      assert.equal(end.h, start.minH, id + ' min height');
      assert.equal(end.x, 100, id + ' left anchor'); assert.equal(end.y, 80, id + ' top anchor');
    }
    console.log('All windows respect minimum dimensions and anchors');
    // Check drum content follows its frame, and actual pads remain clickable.
    await page.evaluate(() => { __vwin.ids().forEach(i => __vwin.close(i)); });
    async function click(selector) {
      const el = await page.$(selector); assert(el, selector); await el.scrollIntoView();
      const r = await el.boundingBox(); assert(r, selector + ' hidden');
      await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    }
    await click('#btnDrum');
    assert(await page.evaluate(() => __vwin.isOpen('drum')));
    const dims = await page.evaluate(() => {
      const d = __vwin.def('drum'), box = document.querySelector('#drumBox').getBoundingClientRect(), win = d.el.getBoundingClientRect();
      return { box: [box.width, box.height], win: [win.width, win.height] };
    });
    assert(Math.abs(dims.box[0] - (dims.win[0] - 2)) < 2);
    assert(dims.box[1] < dims.win[1] && dims.box[1] > dims.win[1] - 35);
    if (process.env.SCREENSHOT_DIR) await page.screenshot({path: process.env.SCREENSHOT_DIR + '/drum-min.png'});
    await click('#padGrid .pad[data-pad="1"]');
    assert(await page.evaluate(() => document.querySelector('#padGrid .pad[data-pad="1"]').classList.contains('sel')));
    const step = '#stepGrid .step[data-pad="1"][data-step="0"]';
    const wasOn = await page.$eval(step, e => e.classList.contains('on'));
    await click(step);
    assert.notEqual(await page.$eval(step, e => e.classList.contains('on')), wasOn, 'drum step toggles at minimum size');
    await click('#inspTabs [data-itab="ins"]');
    assert(await page.$eval('#inspTabs [data-itab="ins"]', e => e.classList.contains('on')));
    await page.evaluate(() => __vwin.close('drum'));
    await click('#btnSynth'); await click('#btnPreset');
    assert.equal(await page.$('#presetMenu [data-preact="import"]'), null);
    assert.equal(await page.$('#vitalInput'), null);
    assert(await page.$('#presetMenu [data-preact="save"]'));
    // Sizes are persisted after a resize and survive reload.
    await wait(350);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vanta-winlayout-v1')));
    assert(saved.drum && saved.drum.w > 0 && saved.drum.h > 0);
    await page.reload({ waitUntil: 'networkidle2' });await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000}); await page.waitForFunction(() => window.__vwinBooted && __vwin.def('mastervis'));
    assert.equal(await page.evaluate(() => __vwin.rect('drum').w), saved.drum.w);
    // Old projects without custom presets or the newer modulation field still load.
    const legacy = await page.evaluate(() => {
      saveCurrentPresetAs('KEEP ME');
      const data = JSON.parse(JSON.stringify(projectData()));
      delete data.customPresets; data.layers.forEach(l => { delete l.patch.mod; }); data.bpm = 137;
      return JSON.stringify(data);
    });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vanta-resize-test-'));
    try {
      const file = path.join(tmp, 'legacy.json'); fs.writeFileSync(file, legacy);
      const input = await page.$('#fileInput'); await input.uploadFile(file);
      await page.waitForFunction(() => state.bpm === 137);
      assert(await page.evaluate(() => !!layer().patch.mod.lfo && getCustomPresets().some(p => p.name === 'KEEP ME')));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    // Even when the viewport is smaller than a declared minimum, frames fit it.
    await page.setViewport({ width: 640, height: 450 }); await wait(150);
    const fit = await page.evaluate(() => {
      const stage = document.querySelector('#stage');
      return __vwin.ids().map(id => ({ id, r: __vwin.rect(id), w: stage.clientWidth, h: stage.clientHeight }));
    });
    fit.forEach(({id, r, w, h}) => assert(r.w <= w && r.h <= h, id + ' exceeds workspace'));
    assert.deepEqual(errors, []);
    console.log('Drum layout/pad/steps, preset menu, legacy project, persistence and viewport fit: passed');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
