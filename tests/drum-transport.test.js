/* Optional browser integration test. Serve the app and set NODE_PATH/CHROME_PATH. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  async function newPage() {
    const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    await page.setViewport({width:1600,height:1000});
    await page.goto(process.env.VANTA_URL || 'http://127.0.0.1:8000/', {waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await page.waitForFunction(()=>window.__vwinBooted);
    return {context,page,errors};
  }
  async function click(page, selector) {
    const el = await page.$(selector); assert(el, 'missing '+selector); await el.scrollIntoView();
    const r = await el.boundingBox(); assert(r, 'hidden '+selector);
    const x=r.x+r.width/2, y=r.y+r.height/2;
    assert(await page.evaluate((el,x,y)=>{const hit=document.elementFromPoint(x,y);return hit===el||el.contains(hit)},el,x,y),'covered '+selector);
    await page.mouse.click(x,y); await wait(100);
  }
  async function seek(page, fraction) {
    const r=await (await page.$('#scrubBar')).boundingBox();
    await page.mouse.click(r.x+r.width*fraction,r.y+r.height/2); await wait(150);
  }
  async function modes(page) {
    return page.evaluate(()=>({drum:state.drumSong.mode,transport:state.transportMode,
      drumUI:document.querySelector('#drumModeSeg .on')?.dataset.dmode,
      transportUI:document.querySelector('#trModeSeg .on')?.dataset.tmode}));
  }
  try {
    {
      const {context,page,errors}=await newPage();
      // A channel-rack hit made before opening the drum machine must survive.
      await click(page,'#channelRows .crRow:nth-child(4) .crStep:nth-of-type(3)');
      const before=await page.evaluate(()=>drumLayer().notes.map(n=>[n.pitch,n.start])); assert.equal(before.length,1);
      await click(page,'#btnDrum');
      assert.equal(await page.evaluate(()=>state.drumSong.patterns.length),1);
      assert.deepEqual(await page.evaluate(()=>drumLayer().notes.map(n=>[n.pitch,n.start])),before);
      assert.equal(await page.evaluate(()=>state.active),await page.evaluate(()=>drumLayerIndex()), 'drum PAT must audition the rack');
      await click(page,'#drumModeSeg [data-dmode="song"]');
      assert.deepEqual(await modes(page),{drum:'song',transport:'song',drumUI:'song',transportUI:'song'});
      assert.equal(await page.evaluate(()=>state.drumSong.arrangement[0].repeats),4);
      await page.keyboard.down('Control'); await page.keyboard.press('KeyZ'); await page.keyboard.up('Control'); await wait(150);
      assert.deepEqual(await modes(page),{drum:'pattern',transport:'pattern',drumUI:'pattern',transportUI:'pattern'});
      await page.keyboard.down('Control'); await page.keyboard.press('KeyY'); await page.keyboard.up('Control'); await wait(150);
      assert.deepEqual(await modes(page),{drum:'song',transport:'song',drumUI:'song',transportUI:'song'});
      await click(page,'#drumModeSeg [data-dmode="pattern"]');
      await click(page,'#patAdd');
      assert.deepEqual(await page.evaluate(()=>drumLayer().notes.map(n=>[n.pitch,n.start])),before,'new pattern must not erase existing hits');
      await click(page,'#trModeSeg [data-tmode="song"]');
      assert.deepEqual(await modes(page),{drum:'song',transport:'song',drumUI:'song',transportUI:'song'});
      await click(page,'#trModeSeg [data-tmode="pattern"]');
      assert.deepEqual(await modes(page),{drum:'pattern',transport:'pattern',drumUI:'pattern',transportUI:'pattern'});
      assert.deepEqual(errors,[]); await context.close();
    }
    {
      const {context,page,errors}=await newPage();
      await click(page,'#btnDrum');
      // Pattern A = kick; B = snare. SONG initially repeats B four times.
      await click(page,'#stepGrid .step[data-pad="0"][data-step="0"]');
      await click(page,'#patAdd');
      await click(page,'#stepGrid .step[data-pad="0"][data-step="0"]');
      await click(page,'#stepGrid .step[data-pad="1"][data-step="4"]');
      await click(page,'#drumModeSeg [data-dmode="song"]');
      await click(page,'#patternBar .pat[data-pat="0"]');
      await click(page,'#songAdd');
      assert.deepEqual(await page.evaluate(()=>({bars:state.bars,total:totalBeats(),song:drumSongBeats(),slots:state.drumSong.arrangement.length})),{bars:8,total:40,song:40,slots:2});
      const cells=()=>page.$$eval('#stepGrid .step.on', es=>es.map(e=>[+e.dataset.pad,+e.dataset.step]));
      assert.deepEqual(await cells(),[[1,4]],'stopped grid must show first pattern only');
      await seek(page,.82); assert.deepEqual(await cells(),[[0,0]],'seeking to last slot must show that pattern');
      if (process.env.DRUM_SCREENSHOT) await page.screenshot({path:process.env.DRUM_SCREENSHOT});
      // The live scheduler must actually reach and trigger the fifth repeat.
      await page.evaluate(()=>{window.__drumHits=[];const original=playDrumVoice;playDrumVoice=function(ctx,out,pad,time,vel,opt){window.__drumHits.push({pad,time});return original(ctx,out,pad,time,vel,opt)};});
      await seek(page,.80); await click(page,'#btnPlay'); await wait(650);
      const late=await page.evaluate(()=>({playing:state.playing,beat:currentPlayhead(),hits:window.__drumHits.slice()}));
      assert(late.playing && late.beat>32,'song stopped before the final slot');
      assert(late.hits.some(h=>h.pad===0),'no kick was scheduled beyond bar eight');
      await click(page,'#drumModeSeg [data-dmode="pattern"]');
      assert(await page.evaluate(()=>state.playing && currentPlayhead()<8 && state.active===drumLayerIndex()), 'PAT must resume inside the drum loop');
      await click(page,'#drumModeSeg [data-dmode="song"]');
      assert(await page.evaluate(()=>state.playing && currentPlayhead()<2), 'SONG should restart safely');
      await click(page,'#btnStop');
      const saved=await page.evaluate(()=>JSON.stringify(projectData()));
      await click(page,'#drumModeSeg [data-dmode="pattern"]');
      await page.evaluate(json=>{const f=new File([json],'song.json',{type:'application/json'});loadProject({target:{files:[f],value:''}})},saved);
      await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('PROJECT LOADED'));
      assert.deepEqual(await modes(page),{drum:'song',transport:'song',drumUI:'song',transportUI:'song'});
      const reloaded=await page.evaluate(()=>({total:totalBeats(),arr:state.drumSong.arrangement.map(s=>({repeats:s.repeats,valid:!!findPattern(s.pattern)})),current:state.drumSong.current}));
      assert.equal(reloaded.total,40); assert.deepEqual(reloaded.arr,[{repeats:4,valid:true},{repeats:1,valid:true}]);
      assert.deepEqual(await cells(),[[1,4]],'reloaded song must show its first slot');
      await click(page,'#drumModeSeg [data-dmode="pattern"]');
      await click(page,'#drumModeSeg [data-dmode="song"]');
      assert.equal(await page.evaluate(()=>drumLayer().notes.length),5, 'saved pattern IDs must survive a mode rebuild');
      await click(page,'#songStrip [data-rm="1"]');await click(page,'#songStrip [data-rm="0"]');
      assert.equal(await page.evaluate(()=>drumLayer().notes.length),0,'empty SONG must not play the selected pattern');
      assert.deepEqual(errors,[]); await context.close();
    }
    {
      const {context,page,errors}=await newPage();
      // Create drums with real mouse clicks and draw a C-major scale in the roll.
      await click(page,'#btnDrum');
      for (const [pad,step] of [[0,0],[1,4],[0,8],[1,12],[0,16],[1,20],[0,24],[1,28]])
        await click(page,`#stepGrid .step[data-pad="${pad}"][data-step="${step}"]`);
      await click(page,'#drumModeSeg [data-dmode="song"]');
      await click(page,'#drumClose');
      // Select the lead layer and open the real piano roll.
      for(let i=0;i<3;i++) await click(page,'#layerPrev');
      assert.equal(await page.evaluate(()=>state.active),0);
      await click(page,'#viewToggles [data-view="piano"]'); await wait(250);
      const rollRect=await (await page.$('#roll')).boundingBox();
      await page.mouse.move(rollRect.x+rollRect.width/2,rollRect.y+rollRect.height/2);
      await page.mouse.wheel({deltaY:3850}); await wait(150);
      const pitches=[60,62,64,65,67,69,71,72];
      for (let i=0;i<pitches.length;i++) {
        const pt=await page.evaluate(({pitch,beat})=>{const r=document.querySelector('#roll').getBoundingClientRect();return {x:r.left+beatsToX(beat)+2,y:r.top+pitchToY(pitch)+PR.rowH/2}},{pitch:pitches[i],beat:i*.5});
        assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='roll',pt),'scale point is not on visible piano roll');
        await page.mouse.click(pt.x,pt.y);await wait(60);
      }
      assert.deepEqual(await page.evaluate(()=>state.layers[0].notes.map(n=>n.pitch)),pitches,'scale must be drawn by mouse');
      await page.evaluate(()=>{window.__songHits=[];const drum=playDrumVoice,voice=createVoice;playDrumVoice=function(ctx,out,pad,time,vel,opt){window.__songHits.push({type:'drum',pad});return drum(ctx,out,pad,time,vel,opt)};createVoice=function(ctx,out,patch,pitch,time,opt){window.__songHits.push({type:'synth',pitch});return voice(ctx,out,patch,pitch,time,opt)};});
      await click(page,'#btnStop'); await click(page,'#btnPlay');
      let maxRms=0; for(let i=0;i<12;i++){await wait(120);const rms=await page.evaluate(()=>{const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)});maxRms=Math.max(maxRms,rms)}
      const played=await page.evaluate(()=>({playing:state.playing,beat:currentPlayhead(),hits:window.__songHits,ctx:actx.state}));
      assert(played.playing&&played.beat>1);assert.equal(played.ctx,'running');assert(maxRms>.001,'song must produce audio');
      assert(played.hits.some(h=>h.type==='drum'&&h.pad===0)); assert(played.hits.some(h=>h.type==='drum'&&h.pad===1));
      assert(played.hits.filter(h=>h.type==='synth').length>=3,'scale notes must schedule alongside drums');
      if(process.env.SONG_SCREENSHOT) await page.screenshot({path:process.env.SONG_SCREENSHOT});
      await click(page,'#btnDrum');
      await click(page,'#drumModeSeg [data-dmode="pattern"]');
      assert(await page.evaluate(()=>state.playing && state.active===drumLayerIndex() && state.transportMode==='pattern'), 'drum PAT should focus and play the drum layer');
      await click(page,'#btnStop');assert.deepEqual(errors,[]);await context.close();
      console.log('Drum PAT/SONG, undo/redo, long song, grid, reload and mouse-drawn C major scale with live drums and audio: passed');
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
