/* Optional browser test. Serve the app; set NODE_PATH and CHROME_PATH. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page=await browser.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
    await page.setViewport({width:1600,height:1000});
    await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(()=>window.__vwinBooted);
    async function click(selector) {
      const el=await page.$(selector);assert(el,selector);await el.scrollIntoView();const r=await el.boundingBox();assert(r,selector+' hidden');
      const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('.vwin')?.id,{x:r.x+r.width/2,y:r.y+r.height/2});
      if(selector.startsWith('#insertSlots'))assert.equal(hit,'trackEQView',selector+' obscured');
      await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await wait(80);
    }
    await page.evaluate(()=>{document.querySelector('#ambientPanel').classList.add('hidden');__vwin.open('mixer')});
    await click('#mixStrips .mixStrip:nth-child(2) h4');await click('#btnTrackEq');
    const details=await page.evaluate(()=>Array.from(document.querySelectorAll('#insertSlots .insertSlot select')).map(el=>({
      aria:el.getAttribute('aria-label'),groups:Array.from(el.querySelectorAll('optgroup')).map(g=>({name:g.label,items:Array.from(g.querySelectorAll('option')).map(o=>o.value)})),
      empty:el.options[0].value, font:getComputedStyle(el).fontSize
    })));
    assert.equal(details.length,10); const expected={
      DISTORTION:['DISTORTION','VANTA CLIP','VANTA LAGGIFY','VANTA FUSE','VANTA SOFT CLIP'], EQ:['PARAMETRIC EQ'],
      EFFECTS:['VANTA SIDECHAIN','VANTA GROSS','VANTA GOODIZER','VANTA REVERB 2','VANTA VISUALIZER','VANTA FACE CAM','CHORUS','PHASER','DELAY','REVERB','COMPRESSOR']};
    details.forEach((d,i)=>{assert.equal(d.aria,'Effect for slot '+(i+1));assert.equal(d.empty,'');assert.equal(d.font,'10px');assert.deepEqual(d.groups.map(g=>g.name),Object.keys(expected));d.groups.forEach(g=>assert.deepEqual(g.items,expected[g.name]))});
    // Open the actual native picker with the mouse; use keyboard navigation to
    // select inside it (Chromium's OS popup is not hit-testable by CDP mouse).
    const selector='#insertSlots .insertSlot:first-child select';
    await click(selector);if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/mixer-categories.png'});
    await page.keyboard.press('Home');for(let i=0;i<2;i++)await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await wait(100);
    assert.equal(await page.evaluate(()=>__mixTracks[1].slots[0].fx),'VANTA CLIP');
    assert(await page.$('#insertSlots .advFxPanel input[data-effect-param="amount"]'));
    for (const [index,name] of [[5,'PARAMETRIC EQ'],[14,'DELAY'],[0,'']]) {
      await click(selector);await page.keyboard.press('Home');
      for(let i=0;i<index;i++)await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');await wait(80);
      assert.equal(await page.evaluate(()=>__mixTracks[1].slots[0].fx),name);
    }
    // Every old option still selects its original stored string and renders.
    const all=Object.values(expected).flat();
    for(const name of all){await page.select(selector,name);assert.equal(await page.evaluate(()=>__mixTracks[1].slots[0].fx),name);assert.equal(await page.$eval(selector,e=>e.value),name)}
    await page.select(selector,'DELAY');await wait(100);
    // Reorder and bypass using real mouse; slot state and label remain intact.
    await click('#insertSlots .insertSlot:first-child button:nth-of-type(3)');
    assert.equal(await page.evaluate(()=>__mixTracks[1].slots[1].fx),'DELAY');
    const slot2='#insertSlots .insertSlot:nth-of-type(2)';
    assert.equal(await page.$eval(slot2+' select',e=>e.value),'DELAY');
    await click(slot2+' button:first-of-type');assert.equal(await page.evaluate(()=>__mixTracks[1].slots[1].on),false);
    // Existing project JSON continues to select the same effect names.
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-fx-groups-'));
    try {
      const file=path.join(tmp,'project.json');fs.writeFileSync(file,await page.evaluate(()=>JSON.stringify(projectData())));
      await page.evaluate(()=>{__mixTracks[1].slots[1].fx='';__mixTracks[1].slots[1].on=true});
      await (await page.$('#fileInput')).uploadFile(file);
      await page.waitForFunction(()=>__mixTracks[1].slots[1].fx==='DELAY' && !__mixTracks[1].slots[1].on);
      assert.equal(await page.$eval(slot2+' select',e=>e.value),'DELAY');
    } finally {fs.rmSync(tmp,{recursive:true,force:true})}
    assert.deepEqual(errors,[]);console.log('All ten grouped pickers, existing effects, keyboard/mouse, reorder, bypass and project reload: passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
