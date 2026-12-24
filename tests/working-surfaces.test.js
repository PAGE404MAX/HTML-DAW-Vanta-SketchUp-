/* Studio finish: theme tokens, readable window titles and unobstructed controls. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width: 1440, height: 900});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8000/', {waitUntil: 'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone && window.__vwinBooted);
    const themes = await page.evaluate(() => THEMES.map(t => t.id));
    assert.equal(themes.length, 10);
    for (const theme of themes) {
      await page.evaluate(id => { applyTheme(id, true); __vwin.open('channel'); }, theme);
      await wait(150); // allow button color transitions to settle
      const result = await page.evaluate(() => {
        const win = document.querySelector('#channelRackView');
        const title = win.querySelector('.vwin-title'), bar = win.querySelector('.vwin-bar');
        const button = win.querySelector('.vwin-x'), r = button.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        function rgb(value) { return value.match(/[\d.]+/g).slice(0, 3).map(Number); }
        function luminance(c) { return c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0); }
        const a = luminance(rgb(getComputedStyle(title).color)), b = luminance(rgb(getComputedStyle(bar).backgroundColor));
        return {contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05), hit: hit === button, title: title.textContent, prefix: getComputedStyle(title, '::before').content};
      });
      assert(result.contrast >= 4.5, `${theme}: title contrast ${result.contrast}`);
      assert(result.hit, `${theme}: close button covered`);
      assert.equal(result.title, 'CHANNEL RACK');
      assert(result.prefix.includes('//'));
    }
    await page.evaluate(() => { applyTheme('vanta', true); __vwin.open('fx'); });
    assert.equal(await page.$eval('#fxRackView .vwin-title', e => e.textContent), 'FX RACK · VITAL-STYLE 6-UNIT CHAIN');
    assert.deepEqual(errors, []);
    console.log('Working surfaces: all 10 themes, title contrast, window controls and unchanged FX title passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
