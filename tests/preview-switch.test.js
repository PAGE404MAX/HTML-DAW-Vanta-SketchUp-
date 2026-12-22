/* Serve the repository under a subpath; provide Puppeteer and Chromium. */
const assert = require('assert');
const puppeteer = require('puppeteer-core');
(async () => {
  const base = process.env.VANTA_URL || 'http://127.0.0.1:8011/vanta/';
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH, headless:true, args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage();
    await page.setViewport({width:1440,height:900});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base, {waitUntil:'networkidle2'});
    await page.evaluate(async () => {
      localStorage.setItem('stable-sentinel', 'keep');
      sessionStorage.setItem('stable-session-sentinel', 'keep');
      await new Promise((resolve, reject) => {
        const req = indexedDB.open('vanta-side-browser', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kit', {keyPath:'id'});
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result, tx = db.transaction('kit', 'readwrite');
          tx.objectStore('kit').put({id:'stable-sentinel',name:'keep'});
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => reject(tx.error);
        };
      });
    });
    async function menu(expected, accept) {
      await page.waitForSelector('#menuBar');
      const buttons = await page.$$('#menuBar button');
      for (const button of buttons) if ((await button.evaluate(e => e.textContent)) === 'HELP') { await button.click(); break; }
      await page.waitForSelector('#menuPanel:not(.hidden)');
      const all = await page.$$('#menuPanel [role=checkbox]');
      let preview;
      for (const e of all) if ((await e.evaluate(el => el.textContent)).includes('Preview next update')) preview = e;
      assert(preview, 'preview switch exists');
      assert.equal(await preview.evaluate(e => e.getAttribute('aria-checked')), String(expected));
      page.once('dialog', d => accept ? d.accept() : d.dismiss());
      if (accept) await Promise.all([page.waitForNavigation({waitUntil:'networkidle2'}), preview.click()]);
      else await preview.click();
    }
    await page.click('#menuBar button[title="OPTIONS menu"]');
    assert(!(await page.$eval('#menuPanel', el => el.textContent)).includes('Preview next update'), 'switch moved out of Options');
    await page.click('#menuBar button[title="OPTIONS menu"]');
    await page.focus('#menuBar button[title="HELP menu"]');
    await page.keyboard.press('Enter');
    assert((await page.evaluate(() => document.activeElement.textContent)).includes('Preview next update'), 'Help switch is keyboard-focusable');
    await page.keyboard.press('Escape');
    await menu(false, false);
    assert.equal(page.url(), base);
    await menu(false, true);
    assert.equal(page.url(), new URL('next-update/', base).href);
    await page.waitForFunction(() => window.__startupCheckDone, {timeout:15000});
    assert.equal(await page.evaluate(() => localStorage.getItem('stable-sentinel')), null);
    await page.evaluate(async () => {
      await new Promise((resolve, reject) => sideIdbOpen(db => {
        if (!db) return reject(new Error('preview database unavailable'));
        const tx = db.transaction('kit', 'readwrite');
        tx.objectStore('kit').put({id:'stable-sentinel',name:'preview'});
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
      }));
      localStorage.setItem('preview-sentinel', 'preview');
      sessionStorage.setItem('preview-session-sentinel', 'preview');
    });
    await page.reload({waitUntil:'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone, {timeout:15000});
    assert.equal(await page.evaluate(() => localStorage.getItem('preview-sentinel')), 'preview');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('preview-session-sentinel')), 'preview');
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await menu(true, true);
    assert.equal(page.url(), base);
    assert.equal(await page.evaluate(() => localStorage.getItem('stable-sentinel')), 'keep');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('stable-session-sentinel')), 'keep');
    assert.equal(await page.evaluate(async () => await new Promise((resolve, reject) => {
      const req = indexedDB.open('vanta-side-browser', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result, get = db.transaction('kit').objectStore('kit').get('stable-sentinel');
        get.onsuccess = () => { db.close(); resolve(get.result && get.result.name); };
        get.onerror = () => reject(get.error);
      };
    })), 'keep');
    assert.deepEqual(errors, []);
    console.log('Preview switch, cancel, reload, return and isolated browser storage passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
