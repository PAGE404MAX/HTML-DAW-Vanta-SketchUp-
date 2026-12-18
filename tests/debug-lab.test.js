/* Optional browser test: serve app and set NODE_PATH and CHROME_PATH. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage(), errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console', m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('response', r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
    await page.setViewport({width:1440,height:900});
    await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});
    await page.waitForFunction(()=>window.__vwinBooted);
    async function mouse(el) {
      assert(el,'missing element');await el.scrollIntoView();const r=await el.boundingBox();assert(r,'element hidden');
      await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await wait(90);
    }
    const mainProject=await page.evaluate(()=>{localStorage.setItem('debug-test-sentinel','main');return JSON.stringify(projectData())});
    const menu=await page.evaluateHandle(()=>Array.from(document.querySelectorAll('#menuBar button')).find(b=>b.textContent==='DEBUG'));
    await mouse(menu);await mouse(await page.$('#menuPanel .mi'));
    await page.waitForFunction(()=>document.querySelector('#debugStatus')?.textContent.startsWith('ISOLATED'),{timeout:15000});
    let child=page.frames().find(f=>f.url().includes('debug-copy=1'));assert(child);
    assert.equal(await child.evaluate(()=>__isDebugCopy),true);
    assert.equal(await child.evaluate(()=>localStorage.getItem('debug-test-sentinel')),null);
    assert.equal(await child.evaluate(()=>typeof indexedDB),'undefined');
    assert.deepEqual(await page.$$eval('#debugWindows button',bs=>bs.map(b=>b.textContent)),await child.evaluate(()=>__vwin.ids().map(id=>__vwin.def(id).title)));
    assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].fx),'');
    assert.equal(await child.evaluate(()=>document.querySelector('#insertTitle').textContent),'INSERT 1 · INSERT RACK');
    assert.equal(await child.$eval('#ambientPanel',e=>getComputedStyle(e).display),'none');
    await mouse(await child.$('#openAmbient'));assert.notEqual(await child.$eval('#ambientPanel',e=>getComputedStyle(e).display),'none');
    await mouse(await child.$('#openAmbient'));assert.equal(await child.$eval('#ambientPanel',e=>getComputedStyle(e).display),'none');
    // User gesture starts a real Web Audio melody on insert 1; it remains looping.
    await mouse(await page.$('#debugActions button:first-child'));await wait(850);
    const audio=await child.evaluate(()=>{const data=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(data);return {rms:Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length),ctx:actx.state,playing:state.playing,buses:__mixerBusList.map(b=>b.insert),insert:state.layers[0].patch.mixerInsert,eq:__masterEQ.nodes.get(actx).length}});
    assert.equal(audio.ctx,'running');assert(audio.playing);assert(audio.rms>0.001);assert(audio.buses.includes(1));assert.equal(audio.insert,1);assert.equal(audio.eq,7);
    // Open the actual select with CDP mouse, use native keyboard navigation.
    const sel='#insertSlots .insertSlot:first-child select';await mouse(await child.$(sel));
    await page.keyboard.press('Home');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await wait(100);
    assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].fx),'DISTORTION');
    assert(await child.$('#insertSlots .advFxPanel input[data-effect-param="amount"]'));
    // Compare real effect processing with the same deterministic source through insert 1.
    async function offline() {return child.evaluate(async()=>{
      const ctx=new OfflineAudioContext(1,12000,48000),osc=ctx.createOscillator(),g=ctx.createGain();
      osc.type='sawtooth';osc.frequency.value=440;g.gain.value=.3;osc.connect(g);g.connect(__mixerOutput(ctx,1,ctx.destination));osc.start();osc.stop(.22);
      const data=(await ctx.startRendering()).getChannelData(0);const rms=Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length);__disposeOfflineMixer(ctx);return rms;
    })}
    const distorted=await offline();
    await child.select(sel,'');const dry=await offline();assert(Math.abs(distorted-dry)>.002,`effect has no audible output difference: ${distorted} / ${dry}`);
    // All current effect choices are available in the copy, not static stand-ins.
    const effects=await child.$$eval(sel+' optgroup option',a=>a.map(x=>x.value));assert(effects.length>=14);
    for(const fx of effects){await child.select(sel,fx);assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].fx),fx)}
    await child.select(sel,'');
    // Drag the real EQ graph with a CDP mouse and check the live filter node.
    const cv=await child.$('#eqCanvas');await cv.scrollIntoView();const r=await cv.boundingBox();
    const x=r.x+r.width*Math.log(900/20)/Math.log(1000),y=r.y+r.height*.5;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-45,{steps:6});await page.mouse.up();await wait(150);
    const eq=await child.evaluate(()=>({gain:__masterEQ.bands[3].g,live:__masterEQ.nodes.get(actx)[3].gain.value}));
    assert(eq.gain>5 && Math.abs(eq.gain-eq.live)<.05);
    await wait(4100);assert(await child.evaluate(()=>state.playing),'melody stopped instead of looping');
    // A shortcut opens the actual copy of the synth and its controls work.
    const synth=await page.evaluateHandle(()=>Array.from(document.querySelectorAll('#debugWindows button')).find(b=>b.textContent==='VANTA SYNTH'));
    await mouse(synth);assert(await child.evaluate(()=>__vwin.isOpen('synth')));
    await mouse(await child.$('#synthAdvanced'));assert(await child.$eval('#synthAdvanced',e=>e.getAttribute('aria-pressed')==='true'));
    // A newly registered UI is discovered without hard-coding its name.
    await child.evaluate(()=>{const el=document.createElement('section');el.id='debug-test-plugin';el.innerHTML='<button id="debug-test-action">TRY</button>';document.querySelector('#stage').appendChild(el);el.querySelector('button').onclick=()=>{window.__debugTestClicked=true};__vwin.register({id:'debug-test-plugin',el,title:'TEST PLUGIN',frac:[.15,.15,.4,.4],minW:300,minH:160})});
    await page.hover('#debugNav');
    const plugin=await page.evaluateHandle(()=>Array.from(document.querySelectorAll('#debugWindows button')).find(b=>b.textContent==='TEST PLUGIN'));
    await mouse(plugin);assert(await child.evaluate(()=>__vwin.isOpen('debug-test-plugin')));
    await mouse(await child.$('#debug-test-action'));assert(await child.evaluate(()=>window.__debugTestClicked));
    await child.evaluate(()=>{localStorage.setItem('debug-test-sentinel','changed');saveCurrentPresetAs('test only')});
    assert.equal(await page.evaluate(()=>localStorage.getItem('debug-test-sentinel')),'main');
    assert.equal(await page.evaluate(()=>JSON.stringify(projectData())),mainProject);
    // Reset discards UI/audio changes and storage; closing removes the copy.
    await mouse(await page.$('#debugActions button:nth-child(3)'));
    await page.waitForFunction(()=>document.querySelector('#debugStatus')?.textContent.startsWith('ISOLATED'),{timeout:15000});
    child=page.frames().find(f=>f.url().includes('debug-copy=1'));assert(child);
    assert.equal(await child.evaluate(()=>localStorage.getItem('debug-test-sentinel')),null);
    assert.equal(await child.evaluate(()=>getCustomPresets().length),0);
    assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].fx),'');
    await mouse(await page.$('#debugActions button:last-child'));assert.equal(await page.$('#debugLab'),null);
    assert.equal(await page.evaluate(()=>JSON.stringify(projectData())),mainProject);
    assert.deepEqual(errors,[]);console.log('Debug menu, isolated copies, looping audio, effects, EQ, synth, reset and project/storage isolation: passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
