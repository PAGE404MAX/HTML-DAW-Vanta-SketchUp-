/* The editor URL must show attribution even when visited outside Vanta. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH, headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage(), requests = [], errors = [];
    page.on('request', r => requests.push(r.url())); page.on('pageerror', e => errors.push(e.message));
    const base = process.env.VANTA_URL || 'http://127.0.0.1:8011/vanta/next-update/';
    await page.goto(new URL('third-party/imported-synth/web/full/', base).href, {waitUntil:'networkidle2'});
    assert.match(await page.$eval('.import-notice', e => e.textContent), /THIS IS AN IMPORT/);
    assert(!requests.some(u => /engine\.mjs|engine-worklet|table-worker/.test(u)), 'no engine before notice');
    for (const href of await page.$$eval('.import-notice a', els => els.map(e => e.href))) {
      assert.equal(await page.evaluate(async url => (await fetch(url)).status, href), 200, 'notice link: ' + href);
    }
    await page.click('.import-notice button');
    await page.waitForSelector('.vt-root');
    await page.click('.vt-root');
    await page.waitForFunction(() => document.querySelector('.app-status')?.textContent.includes('Sound is on'), {timeout:30000});
    assert.deepEqual(errors, []);
    console.log('Direct editor notice, source links and opt-in startup: passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
