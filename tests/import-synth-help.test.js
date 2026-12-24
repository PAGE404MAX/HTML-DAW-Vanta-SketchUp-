/* Optional Chromium integration test against the next-update preview. */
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
      const original = AudioWorkletNode.prototype.connect;
      AudioWorkletNode.prototype.connect = function (dest, ...args) {
        const analyser = this.context.createAnalyser(); analyser.fftSize = 2048;
        window.__testSynthAnalyser = analyser; window.__testSynthAudioContext = this.context;
        original.call(this, analyser); analyser.connect(dest, ...args); return dest;
      };
    });
    await page.setViewport({width: 1440, height: 900});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8011/vanta/next-update/', {waitUntil: 'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone && window.__vwin && __vwin.def('fx'), {timeout: 15000});
    assert(!requests.some(url => /imported-synth\/web\//.test(url)), 'engine is not loaded during normal startup');
    const help = '#menuBar button[title="HELP menu"]';
    const item = '#menuPanel [data-menu-action="import-synth-status"]';
    async function open() { await page.click(help); await page.click(item); }
    await page.focus(help); await page.keyboard.press('Enter');
    assert.equal(await page.$eval('#menuPanel [role="checkbox"]', e => e.getAttribute('aria-checked')), 'true');
    await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.menuAction), 'import-synth-status');
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), true);
    assert.match(await page.$eval('#importSynthNotice', e => e.textContent), /THIS IS AN IMPORT/);
    const before = await page.evaluate(() => document.body.dataset.view);
    await page.keyboard.press('KeyP');
    assert.equal(await page.evaluate(() => document.body.dataset.view), before, 'DAW shortcuts are blocked while the dialog is open');
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), false);
    assert.equal(await page.evaluate(() => document.activeElement.title), 'HELP menu');
    await open();
    const links = await page.$$eval('#importSynthNotice a', elements => elements.map(link => link.href));
    for (const href of links) assert.equal(await page.evaluate(async url => (await fetch(url)).status, href), 200, 'legal link is reachable: ' + href);
    await page.evaluate(() => { state.playing = true; });
    await page.click('#importSynthStart');
    assert.match(await page.$eval('#importSynthWarning', e => e.textContent), /Stop DAW playback/);
    await page.evaluate(() => { state.playing = false; });
    await page.click('#importSynthStart');
    await page.waitForFunction(() => document.querySelector('#importSynthState').textContent.startsWith('Ready'), {timeout: 30000});
    assert.equal(await page.$eval('#importSynthPanel [data-note="60"]', e => e.disabled), false);
    const key = await page.$('#importSynthPanel [data-note="60"]'), rect = await key.boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2); await page.mouse.down();
    await page.waitForFunction(() => {
      const a = window.__testSynthAnalyser, samples = new Float32Array(a.fftSize); a.getFloatTimeDomainData(samples);
      return samples.some(sample => Math.abs(sample) > 0.002);
    }, {timeout: 10000});
    await page.mouse.up();
    await page.select('#importSynthPanel [data-import-param="filter_1_on"]', '1');
    await page.click('#importSynthClose');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), false);
    await page.waitForFunction(() => window.__testSynthAudioContext.state === 'closed');
    assert.equal(await page.evaluate(() => __vwin.def('fx').title), 'FX RACK · VITAL-STYLE 6-UNIT CHAIN');
    await open();
    assert.equal(await page.$eval('#importSynthNotice', e => e.hidden), false);
    await page.click('#importSynthCancel');
    assert.deepEqual(errors, []); assert.deepEqual(bad, []);
    const origin = new URL(page.url()).origin;
    assert.deepEqual(requests.filter(url => !url.startsWith(origin + '/') && !url.startsWith('data:') && !url.startsWith('blob:')), [], 'test makes no external service requests');
    console.log('Preview Help notice, keyboard, actual synth audio, controls and cleanup: passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
