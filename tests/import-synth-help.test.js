/* Optional Chromium test against the next-update preview. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width: 1440, height: 900});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8011/vanta/next-update/', {waitUntil: 'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone && window.__vwin && __vwin.def('fx'), {timeout: 15000});
    const help = '#menuBar button[title="HELP menu"]';
    const item = '#menuPanel [data-menu-action="import-synth-status"]';
    await page.focus(help);
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('#menuPanel [role="checkbox"]', e => e.getAttribute('aria-checked')), 'true');
    await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.menuAction), 'import-synth-status');
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), true);
    assert.match(await page.$eval('#importSynthStatus', e => e.textContent), /not available yet/i);
    assert.match(await page.$eval('#importSynthStatus', e => e.textContent), /does not load or test a synth yet/i);
    const before = await page.evaluate(() => document.body.dataset.view);
    await page.keyboard.press('KeyP');
    assert.equal(await page.evaluate(() => document.body.dataset.view), before, 'DAW shortcuts are blocked while the dialog is open');
    await page.keyboard.press('Escape');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), false);
    assert.equal(await page.evaluate(() => document.activeElement.title), 'HELP menu');
    await page.click(help);
    await page.click(item);
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), true);
    await page.click('#importSynthStatus button');
    assert.equal(await page.$eval('#importSynthStatus', e => e.open), false);
    assert.equal(await page.evaluate(() => __vwin.def('fx').title), 'FX RACK · VITAL-STYLE 6-UNIT CHAIN');
    assert.deepEqual(errors, []);
    console.log('Preview Help status, keyboard, focus, shortcuts and unchanged FX title: passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
