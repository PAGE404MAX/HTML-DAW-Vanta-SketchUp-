/* Optional browser test. Serve the repo and set NODE_PATH and CHROME_PATH. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if(m.type() === 'error') errors.push(m.text()); });
    await page.setViewport({width:1600,height:1000});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8000/', {waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(() => window.__vwinBooted);
    async function click(sel, button='left') {
      const el=await page.$(sel); assert(el, sel); await el.scrollIntoView(); const r=await el.boundingBox(); assert(r,sel+' hidden');
      await page.mouse.click(r.x+r.width/2,r.y+r.height/2,{button}); await wait(100);
    }
    const clips=()=>page.evaluate(()=>JSON.parse(JSON.stringify(__advancedPlaylist.automation)));
    await click('#playlistView .plCell','right'); assert.equal((await clips()).length,0,'empty Playlist RMB creates no automation');
    assert.equal(await page.$('[data-adv="automation"]'),null);
    await page.evaluate(()=>{document.querySelector('#ambientPanel').classList.add('hidden');__vwin.open('mixer')});
    await click('#mixStrips .mixStrip:nth-child(2) input:not(.pan)','right');
    let list=await clips(); assert.equal(list.length,1);assert.equal(list[0].param,'mixerVol');assert.equal(list[0].target,1);
    assert.equal(list[0].points[0].y,0.4);assert.equal(list[0].points[1].y,0.4);
    await page.evaluate(()=>__vwin.open('mixer'));await click('#mixStrips .mixStrip:nth-child(2) input.pan','right');
    list=await clips(); assert.equal(list[1].param,'mixerPan');assert.equal(list[1].target,1);assert.equal(list[1].points[0].y,0.5);
    await page.evaluate(()=>__vwin.open('mixer'));await click('#mixStrips .mixStrip:nth-child(2) h4');await click('#btnTrackEq');
    await page.select('#insertSlots .insertSlot:nth-of-type(1) select','DELAY');await wait(200);
    const mix='#insertSlots .advFxPanel input[data-effect-param="mix"]';
    assert.equal(await page.$eval(mix,e=>e.value),'30','effect UI shows actual default');
    await click(mix,'right');list=await clips();assert.equal(list[2].param,'fxParam');
    assert.equal(list[2].target,1);assert.equal(list[2].effect.slot,0);assert.equal(list[2].effect.key,'mix');assert.equal(list[2].points[0].y,.3);
    await page.evaluate(()=>__vwin.open('trackeq'));await click('#insertSlots .advFxPanel input[data-effect-param="delayFeedback"]','right');
    assert.equal((await clips()).length,3,'unsupported controls do not create inert clips');
    await page.evaluate(()=>__vwin.open('synth'));await click('#synthFilter .ctl:has(#cut) .vantaKnob','right');list=await clips();assert.equal(list[3].param,'filterCutoff');
    assert.equal(new Set(list.map(c=>c.track)).size,4,'new clips must not overlap one another');
    await page.evaluate(()=>__vwin.open('synth'));
    const knobValue=await page.$eval('#oscBank input[data-osc="0"][data-key="coarse"]',e=>e.value);
    await click('#oscBank .vknob','right');assert.equal((await clips()).length,4);
    assert.equal(await page.$eval('#oscBank input[data-osc="0"][data-key="coarse"]',e=>e.value),knobValue);
    await page.evaluate(()=>__vwin.open('playlist'));
    await click('#playlistView .plPickTabs [data-pk="auto"]');
    await click('#plPickList [data-auto="'+list[2].id+'"]');
    await click('#plGrid .plCell[data-track="4"][data-bar="8"]');
    list=await clips();assert.equal(list.length,5);assert.equal(list[4].track,4);assert.equal(list[4].bar,8);
    if(process.env.SCREENSHOT_DIR) await page.screenshot({path:process.env.SCREENSHOT_DIR+'/automation-rmb.png'});
    assert.equal(list[4].effect.slotId,list[2].effect.slotId);assert.deepEqual(list[4].points,list[2].points);
    await page.evaluate(()=>undo());assert.equal((await clips()).length,4);
    await page.evaluate(()=>redo());assert.equal((await clips()).length,5);
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-automation-'));
    try {
      const file=path.join(tmp,'song.json');fs.writeFileSync(file,await page.evaluate(()=>JSON.stringify(projectData())));
      await page.evaluate(()=>{__advancedPlaylist.automation=[]});const input=await page.$('#fileInput');await input.uploadFile(file);
      await page.waitForFunction(()=>__advancedPlaylist.automation.length===5);
      assert(await page.evaluate(()=>{let c=__advancedPlaylist.automation.find(x=>x.param==='fxParam');return c&&__mixTracks[c.target].slots.some(s=>s.params&&s.params._automationId===c.effect.slotId)}));
    } finally {fs.rmSync(tmp,{recursive:true,force:true})}
    // Offline pan must change stereo output, rather than accidentally volume.
    const panAudio=await page.evaluate(async()=>{
      const all=__advancedPlaylist.automation, p=all.find(c=>c.param==='mixerPan');
      __advancedPlaylist.automation=[Object.assign({},p,{target:2,points:[{x:0,y:1},{x:1,y:1}]})];
      const ctx=new OfflineAudioContext(2,22050,44100),out=ctx.createGain();out.connect(ctx.destination);
      const src=ctx.createConstantSource();src.offset.value=.1;src.connect(__mixerOutput(ctx,2,out));src.start();
      __scheduleAdvancedAutomation(ctx,0,4,.125,out,null);const rendered=await ctx.startRendering();
      const left=rendered.getChannelData(0)[10000],right=rendered.getChannelData(1)[10000];
      __disposeOfflineMixer(ctx);__advancedPlaylist.automation=all;return {left,right};
    });
    assert(Math.abs(panAudio.right)>Math.abs(panAudio.left)+0.03,JSON.stringify(panAudio));
    // The effect automation must drive actual offline audio, and follow its
    // effect slot after the user moves it (not another identical effect).
    const audio=await page.evaluate(async()=>{
      const all=__advancedPlaylist.automation, cl=all.find(c=>c.param==='fxParam');
      const other=all.filter(c=>c!==cl);__advancedPlaylist.automation=[cl];
      const t=__mixTracks[1],original=t.slots[0];original.params.time=.03;
      t.slots[1]={fx:'DELAY',on:true,params:{time:.03,mix:0}};
      [t.slots[0],t.slots[1]]=[t.slots[1],t.slots[0]];
      async function render(value){
        cl.points=[{x:0,y:value},{x:1,y:value}];
        const ctx=new OfflineAudioContext(1,44100,44100),out=ctx.createGain();out.connect(ctx.destination);
        const src=ctx.createConstantSource();src.offset.value=.1;src.connect(__mixerOutput(ctx,1,out));src.start();src.stop(1);
        __scheduleAdvancedAutomation(ctx,0,8,.125,out,null);const result=await ctx.startRendering();
        const data=result.getChannelData(0);let sum=0;for(let i=20000;i<30000;i++)sum+=Math.abs(data[i]);
        __disposeOfflineMixer(ctx);return sum/10000;
      }
      const low=await render(.1), high=await render(.9);
      __advancedPlaylist.automation=[...other,cl];return {low,high,id:original.params._automationId,slot:cl.effect.slotId};
    });
    assert.equal(audio.slot,audio.id);assert(audio.high>audio.low*1.5,JSON.stringify(audio));
    assert.deepEqual(errors,[]);console.log('RMB, exact control/slot, non-control, and offline audio checks passed',audio);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
