/* Optional Chromium integration test against the current Vanta studio. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage(), errors = [], bad = [], requests = [];
    page.on('request', request => requests.push(request.url()));
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', response => { if (response.status() >= 400) bad.push(response.status() + ' ' + response.url()); });
    await page.evaluateOnNewDocument(() => {
      const post = MessagePort.prototype.postMessage;
      window.__testSynthMessages = [];
      window.__testSynthMods = [];
      MessagePort.prototype.postMessage = function (message, ...args) {
        if (message && message.type === 'setMany') window.__testSynthMessages.push(message.values);
        if (message && message.type === 'mods') window.__testSynthMods.push(message.list);
        return post.call(this, message, ...args);
      };
      const original = AudioWorkletNode.prototype.connect;
      AudioWorkletNode.prototype.connect = function (dest, ...args) {
        const analyser = this.context.createAnalyser(); analyser.fftSize = 2048;
        window.__testSynthAnalyser = analyser; window.__testSynthAudioContext = this.context;
        original.call(this, analyser); analyser.connect(dest, ...args); return dest;
      };
    });
    await page.setViewport({width: 1500, height: 1000});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8011/vanta/next-update/', {waitUntil: 'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone && window.__vwin && __vwin.def('fx'), {timeout: 15000});
    assert(!requests.some(url => /imported-synth\/web\//.test(url)), 'editor is not loaded during normal startup');
    const help = '#menuBar button[title="HELP menu"]';
    const item = '#menuPanel [data-menu-action="import-synth-status"]';
    async function open() { await page.click(help); await page.click(item); }
    await open();
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), true);
    assert.match(await page.$eval('#importSynthNotice', e => e.textContent), /THIS IS AN IMPORT/);
    const before = await page.evaluate(() => document.body.dataset.view);
    await page.keyboard.press('KeyP');
    assert.equal(await page.evaluate(() => document.body.dataset.view), before, 'DAW shortcuts blocked while the dialog is open');
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), false);
    await open();
    const links = await page.$$eval('#importSynthNotice a', elements => elements.map(link => link.href));
    for (const href of links) assert.equal(await page.evaluate(async url => (await fetch(url)).status, href), 200, 'legal link: ' + href);
    await page.evaluate(() => { state.playing = true; });
    await page.click('#importSynthStart');
    assert.match(await page.$eval('#importSynthWarning', e => e.textContent), /Stop DAW playback/);
    await page.evaluate(() => { state.playing = false; });
    await page.click('#importSynthStart');
    await page.waitForFunction(() => document.querySelector('#importSynthFrame').contentDocument?.querySelector('.vt-root'), {timeout: 30000});
    const frame = await (await page.$('#importSynthFrame')).contentFrame();
    await frame.click('.vt-root');
    await frame.waitForFunction(() => document.querySelector('.app-status')?.textContent.includes('Sound is on'), {timeout: 30000});
    await frame.evaluate(() => { window.focus(); window.parent.__testChildAudioContext = window.__testSynthAudioContext; });
    await page.keyboard.down('a');
    await frame.waitForFunction(() => {
      const a = window.__testSynthAnalyser;
      if (!a) return false;
      const samples = new Float32Array(a.fftSize); a.getFloatTimeDomainData(samples);
      return samples.some(sample => Math.abs(sample) > 0.002);
    }, {timeout: 10000});
    await page.keyboard.up('a');
    await frame.evaluate(() => { window.__testSynthMessages.length = 0; });
    await frame.click('[data-param="filter_1_on"]');
    await frame.waitForFunction(() => window.__testSynthMessages.some(v => v && v.filter_1_on === 1), {timeout: 10000});
    const knob = await frame.$('[data-param="osc_1_level"]');
    const rect = await knob.boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down(); await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2 - 25, {steps: 5}); await page.mouse.up();
    await frame.waitForFunction(() => window.__testSynthMessages.some(v => v && typeof v.osc_1_level === 'number'), {timeout: 10000});
    const source = await frame.$('[data-src="macro_control_1"]');
    const from = await source.boundingBox(), to = await knob.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down(); await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {steps: 20}); await page.mouse.up();
    await frame.waitForFunction(() => window.__testSynthMods.some(list => list?.some(m => m.src === 'macro_control_1' && m.dst === 'osc_1_level')), {timeout: 10000});
    await frame.click('[title="Edit Wavetable"]');
    await frame.waitForSelector('.wt-exit');
    await frame.click('.wt-exit');
    await frame.click('[title="Save"]');
    await frame.type('input[placeholder="Preset Name"]', 'Vanta test preset');
    await frame.click('.vt-uibtn.primary');
    await frame.waitForFunction(() => !document.querySelector('.vt-overlay'), {timeout: 15000});
    const savedPreset = await frame.evaluate(async () => {
      const db = await new Promise((resolve, reject) => { const req = indexedDB.open('vt-library'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      const rows = await new Promise((resolve, reject) => { const req = db.transaction('files').objectStore('files').getAll(); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      const row = rows.find(r => r.name === 'Vanta test preset');
      return row ? JSON.parse(await row.data.text()) : null;
    });
    assert(savedPreset && typeof savedPreset === 'object', 'editor saves an actual preset locally');
    await frame.evaluate(data => {
      const input = document.querySelector('input[accept=".vital,application/json"]');
      const transfer = new DataTransfer();
      transfer.items.add(new File([JSON.stringify(data)], 'Roundtrip.vital', {type:'application/json'}));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', {bubbles:true}));
    }, savedPreset);
    await frame.waitForFunction(() => document.querySelector('.vt-root')?.textContent.includes('Roundtrip'), {timeout: 15000});
    for (const tab of ['EFFECTS', 'MATRIX', 'ADVANCED', 'VOICE']) {
      await frame.evaluate(label => [...document.querySelectorAll('.vt-tab')].find(e => e.textContent.trim() === label).click(), tab);
      await frame.waitForFunction(label => [...document.querySelectorAll('.vt-tab.on')].some(e => e.textContent.trim() === label), {}, tab);
    }
    await page.click('#importSynthClose');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), false);
    await page.waitForFunction(() => window.__testChildAudioContext.state === 'closed', {timeout: 10000});
    assert.equal(await page.evaluate(() => __vwin.def('fx').title), 'FX RACK · VITAL-STYLE 6-UNIT CHAIN');
    await open();
    assert.equal(await page.$eval('#importSynthNotice', e => e.hidden), false);
    await page.click('#importSynthCancel');
    assert.deepEqual(errors, []); assert.deepEqual(bad, []);
    const origin = new URL(page.url()).origin;
    assert.deepEqual(requests.filter(url => !url.startsWith(origin + '/') && !url.startsWith('data:') && !url.startsWith('blob:')), [], 'no external service requests');
    console.log('Help notice, expanded editor tabs, real audio and cleanup: passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
