/* Real audio and canvas integration; serve next-update and set CHROME_PATH. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH, headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({width:1600,height:1000});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8011/vanta/next-update/', {waitUntil:'networkidle2'});
    await page.waitForFunction(() => window.__startupCheckDone && window.__vwinBooted);
    await page.evaluate(() => { __vwin.open('trackeq'); document.querySelector('#eqCanvas').scrollIntoView({block:'center'}); });
    await wait(250);
    const snapshot = () => page.$eval('#eqCanvas', c => Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data));
    const silent = await snapshot();
    await page.evaluate(async () => {
      const ctx = ac(); await ctx.resume();
      const osc = ctx.createOscillator(), volume = ctx.createGain();
      osc.frequency.value = 1000; volume.gain.value = .25;
      osc.connect(volume); volume.connect(masterChain(ctx)); osc.start();
      window.__eqTestOsc = osc;
      window.__eqReads = 0;
      const original = masterAnalyser.getByteFrequencyData.bind(masterAnalyser);
      masterAnalyser.getByteFrequencyData = a => { window.__eqReads++; original(a); };
    });
    await page.waitForFunction(() => window.__eqReads >= 3, {timeout:5000});
    const signal = await snapshot();
    assert(signal.some((v,i) => v !== silent[i]), 'live audio draws a spectrum behind the EQ');
    const firstReads = await page.evaluate(() => window.__eqReads);
    await wait(250);
    assert((await page.evaluate(() => window.__eqReads)) > firstReads, 'spectrum continuously updates');
    await page.evaluate(() => __eqTestOsc.frequency.value = 6000);
    await wait(450);
    const differentFrequency = await snapshot();
    assert(differentFrequency.some((v,i) => v !== signal[i]), 'spectrum follows changing audio frequencies');
    assert.equal(await page.evaluate(() => state.playing), false, 'live notes do not require transport playback');
    if (process.env.EQ_SPECTRUM_SCREENSHOT) await page.screenshot({path:process.env.EQ_SPECTRUM_SCREENSHOT});
    await page.evaluate(() => __eqTestOsc.stop());
    await wait(1500);
    const quiet = await snapshot();
    assert(quiet.some((v,i) => v !== differentFrequency[i]), 'spectrum clears after sound ends');
    await page.evaluate(() => __vwin.close('trackeq'));
    await wait(350);
    const closedReads = await page.evaluate(() => window.__eqReads);
    await wait(300);
    assert.equal(await page.evaluate(() => window.__eqReads), closedReads, 'closed EQ does not sample audio');
    // The same analyser follows the canvas when the EQ is docked in a maximized mixer.
    await page.evaluate(() => __vwin.open('mixer'));
    await page.click('#mixerView .vwin-max');
    await page.waitForSelector('#mixDock:not([hidden]) #eqCanvas');
    await page.evaluate(() => {
      document.querySelector('#eqCanvas').scrollIntoView({block:'center'});
      const osc = actx.createOscillator(); osc.frequency.value = 400; osc.connect(masterGain); osc.start(); window.__eqTestOsc2 = osc;
    });
    await page.waitForFunction(reads => window.__eqReads > reads, {timeout:5000}, closedReads);
    await page.evaluate(() => __eqTestOsc2.stop());
    assert.deepEqual(errors, []);
    console.log('Master EQ spectrum: real audio, live frequency changes, idle, stopped transport and hidden panel passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
