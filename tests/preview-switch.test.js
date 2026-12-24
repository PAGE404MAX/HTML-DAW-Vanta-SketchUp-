/* Current-version entry, separate storage and Song Data import, served under a subpath. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const puppeteer = require('puppeteer-core');
(async () => {
  const base = process.env.VANTA_URL || 'http://127.0.0.1:8011/vanta/';
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH, headless:true, args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage();
    await page.setViewport({width:1440,height:900});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(new URL('legacy.html', base).href, {waitUntil:'networkidle2'});
    await page.waitForFunction(() => window.__songData && document.querySelector('#menuBar'));
    await page.evaluate(async () => {
      localStorage.setItem('stable-sentinel', 'old');
      localStorage.setItem('__vanta_next_update_v1__:earlier-sentinel', 'preview');
      for (const name of ['vanta-side-browser', 'vanta-next-update-side-browser']) {
        await new Promise((resolve, reject) => {
          const req = indexedDB.open(name, 1);
          req.onupgradeneeded = () => req.result.createObjectStore('kit', {keyPath: 'id'});
          req.onerror = () => reject(req.error);
          req.onsuccess = () => { const db = req.result, tx = db.transaction('kit', 'readwrite');
            tx.objectStore('kit').put({id:'sentinel', name});
            tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
          };
        });
      }
    });
    await page.goto(base, {waitUntil:'networkidle2'});
    await page.waitForFunction(() => location.pathname.endsWith('/next-update/') && window.__startupCheckDone, {timeout:20000});
    assert.equal(await page.evaluate(() => localStorage.getItem('stable-sentinel')), null);
    assert.equal(await page.evaluate(() => localStorage.getItem('earlier-sentinel')), null);
    assert.equal(await page.evaluate(() => new Promise((resolve, reject) => sideIdbOpen(db => {
      const req = db.transaction('kit').objectStore('kit').get('sentinel');
      req.onsuccess = () => resolve(req.result?.name || null); req.onerror = () => reject(req.error);
    }))), null, 'main sample storage starts separate from both older versions');
    await page.evaluate(() => localStorage.setItem('main-sentinel', 'current'));
    page.once('dialog', d => d.accept(fs.readFileSync('demo file','utf8')));
    await page.click('#menuBar button[title="FILE menu"]');
    await page.evaluate(() => [...document.querySelectorAll('#menuPanel .mi')].find(e => e.textContent.includes('Paste Song Data')).click());
    await page.waitForFunction(() => state.bpm === 145 && window.__playlistClips?.length === 2, {timeout:10000});
    await page.goto(new URL('next-update/?preview-data=1', base).href, {waitUntil:'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone, {timeout:20000});
    assert.equal(await page.evaluate(() => localStorage.getItem('earlier-sentinel')), 'preview');
    assert.equal(await page.evaluate(() => new Promise((resolve, reject) => sideIdbOpen(db => {
      const req = db.transaction('kit').objectStore('kit').get('sentinel');
      req.onsuccess = () => resolve(req.result?.name || null); req.onerror = () => reject(req.error);
    }))), 'vanta-next-update-side-browser', 'earlier sample storage remains accessible');
    assert.equal(await page.evaluate(() => localStorage.getItem('main-sentinel')), null);
    await page.goto(new URL('next-update/', base).href, {waitUntil:'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone, {timeout:20000});
    assert.equal(await page.evaluate(() => localStorage.getItem('main-sentinel')), 'current');
    await page.goto(new URL('legacy.html', base).href, {waitUntil:'networkidle2'});
    assert.equal(await page.evaluate(() => localStorage.getItem('stable-sentinel')), 'old');
    assert.equal(await page.evaluate(() => localStorage.getItem('__vanta_next_update_v1__:earlier-sentinel')), 'preview');
    assert.deepEqual(errors, []);
    console.log('Current site entry, fresh isolated storage, earlier data and pasted Song Data: passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
