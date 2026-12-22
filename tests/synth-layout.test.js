/* Optional Chromium integration test. Serve the app, set NODE_PATH and CHROME_PATH. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const puppeteer = require('puppeteer-core'); // puppeteer-core
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage(), errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console', m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('response', r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
    await page.setViewport({width:1440,height:900});
    await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(()=>window.__vwinBooted);
    async function click(selector) {
      const el=await page.$(selector);assert(el,selector);await el.scrollIntoView();
      const rect=await el.boundingBox();assert(rect,selector+' not visible');
      const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      assert(await page.evaluate(({selector,x,y})=>{const e=document.querySelector(selector);return e===document.elementFromPoint(x,y)||e.contains(document.elementFromPoint(x,y))},{selector,x,y}),selector+' covered');
      await page.mouse.click(x,y);await wait(80);
    }
    const visible = selector => page.$eval(selector, e=>!!(e.offsetWidth&&e.offsetHeight));
    await page.evaluate(()=>{document.querySelector('#ambientPanel').classList.add('hidden');__vwin.ids().forEach(id=>__vwin.close(id));__vwin.open('synth')});
    assert(await visible('#synthFilter'));assert(await visible('#synthAmp'));assert(await visible('#synthOutput'));
    assert(!(await visible('#modPanel')));assert(!(await visible('#oscBank .oscAdvanced')));
    const before=await page.evaluate(()=>JSON.stringify(layer().patch));
    await click('#synthAdvanced');assert(await visible('#modPanel'));assert(await visible('#synthVoice'));
    assert(await visible('#oscBank .oscAdvanced'));assert(!(await visible('#synthFilter')));
    assert.equal(await page.$eval('#synthAdvanced',e=>e.getAttribute('aria-pressed')),'true');
    await click('#synthSound');assert.equal(await page.evaluate(()=>JSON.stringify(layer().patch)),before,'view switching changes no patch data');
    await click('#oscBank [data-wave="triangle"][data-osc="0"]');
    assert.equal(await page.evaluate(()=>layer().patch.osc[0].wave),'triangle');
    // Drag the rotary knob with real input, then adjust its accessible range by keyboard.
    const knob='#oscBank [data-knob="0_mix"]', k=await page.$(knob), r=await k.boundingBox();
    const old=await page.evaluate(()=>layer().patch.osc[0].mix);
    await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();
    await page.mouse.move(r.x+r.width/2,r.y+r.height/2+25,{steps:5});await page.mouse.up();
    const dragged=await page.evaluate(()=>layer().patch.osc[0].mix);assert.notEqual(dragged,old);
    await page.focus('#oscBank input[data-osc="0"][data-key="mix"]');await page.keyboard.press('ArrowRight');
    assert(await page.evaluate(()=>layer().patch.osc[0].mix)>dragged);
    await click('#synthAdvanced');await click('#modLfoOn');
    assert(await page.evaluate(()=>layer().patch.mod.lfo.on));
    const fine='#oscBank [data-knob="0_fine"]', fr=await (await page.$(fine)).boundingBox();
    await page.mouse.move(fr.x+fr.width/2,fr.y+fr.height/2);await page.mouse.down();await page.mouse.move(fr.x+fr.width/2,fr.y+fr.height/2-20,{steps:4});await page.mouse.up();
    assert.notEqual(await page.evaluate(()=>layer().patch.osc[0].fine),0);
    const patch=await page.evaluate(()=>JSON.stringify(layer().patch));
    await click('#synthSound');assert.equal(await page.evaluate(()=>JSON.stringify(layer().patch)),patch);
    // Save and rename an arbitrary custom preset through the real menu.
    await click('#btnPreset');page.once('dialog',d=>d.accept('My bright sound 123'));await click('#presetMenu [data-preact="save"]');
    page.once('dialog',d=>d.accept('Renamed! \u2605'));await click('#presetMenu [data-preact="rename"]');
    assert.equal(await page.evaluate(()=>getCustomPresets().at(-1).name),'Renamed! \u2605');
    await click('#btnPreset'); // close
    // The separate effects window is reachable from the synth.
    await click('#synthFx');assert(await page.evaluate(()=>__vwin.isOpen('fx')));
    await page.evaluate(()=>{__vwin.close('fx');__vwin.open('synth')});
    // Sampler mode must not show irrelevant synth tabs, then restore them.
    await click('#engineMode [data-engine="sampler"]');assert(await visible('#samplerPanel'));assert(!(await visible('#synthNav')));
    await click('#engineMode [data-engine="osc"]');assert(await visible('#synthNav'));assert(await visible('#synthFilter'));
    // Project JSON round trip retains the altered synth and modulation.
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-synth-layout-'));
    try {
      const file=path.join(dir,'project.json');fs.writeFileSync(file,await page.evaluate(()=>JSON.stringify(projectData())));
      await page.evaluate(()=>{layer().patch.osc[0].wave='sine';layer().patch.mod.lfo.on=false});
      await (await page.$('#fileInput')).uploadFile(file);
      await page.waitForFunction(()=>layer().patch.osc[0].wave==='triangle' && layer().patch.mod.lfo.on);
    } finally {fs.rmSync(dir,{recursive:true,force:true})}
    // At minimum width all five waves in every oscillator remain on one row.
    await page.evaluate(()=>{__vwin.open('synth');const d=__vwin.def('synth');Object.assign(d.state,{x:180,y:80,w:720,h:470});Object.assign(d.el.style,{left:'180px',top:'80px',width:'720px',height:'470px'})});
    const geometry=await page.evaluate(()=>Array.from(document.querySelectorAll('#oscBank .oscCol')).map(col=>{
      const c=col.getBoundingClientRect(),bs=Array.from(col.querySelectorAll('.wbtn')).map(x=>x.getBoundingClientRect());
      return {same:bs.every(b=>Math.abs(b.top-bs[0].top)<1),inside:bs.every(b=>b.left>=c.left&&b.right<=c.right)};
    }));
    geometry.forEach(g=>{assert(g.same&&g.inside)});
    await click('#oscBank [data-wave="noise"][data-osc="2"]');assert.equal(await page.evaluate(()=>layer().patch.osc[2].wave),'noise');
    if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/synth-layout-min.png'});
    assert.deepEqual(errors,[]);console.log('Synth sound/advanced, mouse and keyboard, effects, sampler, presets, project and minimum layout: passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
