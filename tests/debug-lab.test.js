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
    await page.setViewport({width:1366,height:768});
    await page.goto(process.env.VANTA_DEBUG_URL||'http://127.0.0.1:8000/debug.html',{waitUntil:'networkidle2'});
    await page.waitForFunction(()=>document.querySelectorAll('#debugOptions .debugOption').length>=24,{timeout:15000});
    async function mouse(el, owner=page) {
      assert(el,'missing element');await el.scrollIntoView();const r=await el.boundingBox();assert(r,'element hidden');
      const x=r.x+r.width/2,y=r.y+r.height/2;
      let off={x:0,y:0}; if(owner!==page)off=await (await page.$('#debugFrameHost iframe')).boundingBox();
      const hit=await owner.evaluate((node,pos)=>{const e=document.elementFromPoint(pos.x,pos.y);return node===e||node.contains(e)},el,{x:x-off.x,y:y-off.y});
      assert(hit,'element is covered or clipped');await page.mouse.click(x,y);await wait(90);
    }
    async function open(id) {await mouse(await page.$(`#debugOptions [data-debug-id="${id}"]:not([data-effect])`));await wait(140)}
    async function back() {await mouse(await page.$('#debugBack'));assert(await page.$eval('#debugPicker',e=>!e.hidden))}
    await page.evaluate(()=>{localStorage.setItem('debug-test-sentinel','main');localStorage.setItem('vanta-daw-autosave-v1','existing project')});
    assert.equal(await page.$('#toolbar'),null,'root must not display the DAW');
    assert.equal(await page.$eval('#debugBack',e=>e.disabled),true);
    let child=page.frames().find(f=>f.url().includes('debug-copy=1'));assert(child);
    assert.equal(await page.$eval('#debugHeader strong',e=>e.textContent),'VANTA DEBUG FIX');
    assert(await page.$eval('#debugBack',e=>e.getBoundingClientRect().right>innerWidth-30),'back should be at top right');
    assert.equal(await child.evaluate(()=>localStorage.getItem('debug-test-sentinel')),null);
    assert.equal(await child.evaluate(()=>typeof indexedDB),'undefined');
    const expected=await child.evaluate(()=>__debugCopy.effects().flatMap(g=>g.effects));
    assert.deepEqual(await page.$$eval('#debugOptions [data-effect]',es=>es.map(e=>e.dataset.effect)),expected);
    const list=await page.$('#debugOptions'), listRect=await list.boundingBox();
    assert(await page.$eval('#debugOptions',e=>e.scrollHeight>e.clientHeight));
    await page.mouse.move(listRect.x+listRect.width/2,listRect.y+listRect.height/2);
    await page.mouse.wheel({deltaY:700});await wait(200);
    assert(await page.$eval('#debugOptions',e=>e.scrollTop)>0,'mouse wheel must scroll choices');
    const pos=await page.$eval('#debugOptions',e=>e.scrollTop);
    await mouse(await page.$('#debugOptions [data-effect="VANTA REVERB 2"]'));await wait(180);
    assert(await page.$eval('#debugPicker',e=>e.hidden));
    assert.equal(await child.$eval('#toolbar',e=>getComputedStyle(e).display),'none');
    assert.deepEqual(await child.evaluate(()=>__vwin.ids().filter(id=>__vwin.isOpen(id))),['trackeq']);
    assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].fx),'VANTA REVERB 2');
    const wet=await child.$('#insertSlots .advFxPanel input[data-effect-param="mix"]');
    const wr=await wet.boundingBox();await page.mouse.click(wr.x+wr.width*.72,wr.y+wr.height/2);await wait(100);
    assert((await child.evaluate(()=>__mixTracks[1].slots[0].params.mix))>.5);
    await mouse(await child.$('#insertSlots .insertSlot:first-child button:first-of-type'),child);
    assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].on),false);
    await mouse(await child.$('#insertSlots .insertSlot:first-child button:first-of-type'),child);
    await child.select('#insertSlots .insertSlot:first-child select','CHORUS');
    assert.equal(await page.$eval('#debugCurrent',e=>e.textContent),'CHORUS');
    assert(await child.$('.advFxPanel input[data-effect-param="chorusDepth"]'),'chorus controls are available');
    await child.select('#insertSlots .insertSlot:first-child select','VANTA REVERB 2');
    await mouse(await page.$('#debugActions button:first-child'));await wait(850);
    const audio=await child.evaluate(()=>{const data=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(data);return {rms:Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length),ctx:actx.state,playing:state.playing,buses:__mixerBusList.map(b=>b.insert),insert:state.layers[0].patch.mixerInsert,eq:__masterEQ.nodes.get(actx).length}});
    assert.equal(audio.ctx,'running');assert(audio.playing);assert(audio.rms>0.001);assert(audio.buses.includes(1));assert.equal(audio.insert,1);assert.equal(audio.eq,7);
    await back();assert.equal(await child.evaluate(()=>state.playing),false);assert(Math.abs((await page.$eval('#debugOptions',e=>e.scrollTop))-pos)<5,'back keeps picker position');
    // Every mixer effect is directly selectable from the wheel picker.
    for (const fx of expected) {
      const handle=await page.evaluateHandle(name=>Array.from(document.querySelectorAll('#debugOptions [data-effect]')).find(e=>e.dataset.effect===name),fx);
      await mouse(handle);await wait(80);assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].fx),fx);
      assert.equal(await page.$eval('#debugCurrent',e=>e.textContent),fx);
      if (fx==='CHORUS') assert(await child.$('.advFxPanel input[data-effect-param="chorusDepth"]'),'chorus controls are available');
      await back();
    }
    // Effect processing remains real, not a visual mock-up.
    await mouse(await page.$('#debugOptions [data-effect="DISTORTION"]'));await wait(100);
    async function offline(){return child.evaluate(async()=>{const c=new OfflineAudioContext(1,12000,48000),o=c.createOscillator(),g=c.createGain();o.type='sawtooth';o.frequency.value=440;g.gain.value=.3;o.connect(g);g.connect(__mixerOutput(c,1,c.destination));o.start();o.stop(.22);const a=(await c.startRendering()).getChannelData(0),r=Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);__disposeOfflineMixer(c);return r})}
    const distorted=await offline();await child.select('#insertSlots .insertSlot:first-child select','');const dry=await offline();
    assert(Math.abs(distorted-dry)>.002);assert.equal(await page.$eval('#debugCurrent',e=>e.textContent),'EMPTY');await back();
    await open('mixer');await mouse(await page.$('#debugActions button:first-child'));await wait(400);
    const cv=await child.$('#eqCanvas');await cv.scrollIntoView();const r=await cv.boundingBox();
    const x=r.x+r.width*Math.log(900/20)/Math.log(1000),y=r.y+r.height*.5;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-40,{steps:6});await page.mouse.up();await wait(120);
    const eq=await child.evaluate(()=>({gain:__masterEQ.bands[3].g,live:__masterEQ.nodes.get(actx)[3].gain.value}));assert(eq.gain>5&&Math.abs(eq.gain-eq.live)<.05);
    await back();
    // Each registered interface appears on its own; mixer is paired with its rack.
    for (const id of ['playlist','channel','trackeq','piano','synth','drum','fx']) {
      await open(id);const opened=await child.evaluate(()=>__vwin.ids().filter(i=>__vwin.isOpen(i)));
      assert.deepEqual(opened,id==='trackeq'?['mixer','trackeq']:[id]);
      if(id==='synth'){await mouse(await child.$('#synthAdvanced'),child);assert(await child.$eval('#synthAdvanced',e=>e.getAttribute('aria-pressed')==='true'))}
      if(id==='drum'){await mouse(await child.$('#padGrid .pad[data-pad="1"]'),child);assert(!(await child.$eval('#inspMeta',e=>e.textContent)).includes('[OBJECT OBJECT]'))}
      await back();
    }
    await open('sampler-instrument');assert(await child.$eval('#samplerPanel',e=>getComputedStyle(e).display!=='none'));await back();
    await open('ambient');assert(await child.$eval('#ambientPanel',e=>getComputedStyle(e).display!=='none'));await back();
    // Future registered windows are discovered on returning to the picker.
    await open('synth');await child.evaluate(()=>{const el=document.createElement('section');el.id='debug-test-plugin';el.innerHTML='<button id="debug-test-action">TRY</button>';document.querySelector('#stage').appendChild(el);el.querySelector('button').onclick=()=>{window.__debugTestClicked=true};__vwin.register({id:'debug-test-plugin',el,title:'TEST PLUGIN',frac:[.15,.15,.4,.4],minW:300,minH:160});const o=document.createElement('option');o.value=o.textContent='FUTURE EFFECT';document.querySelector('#insertSlots select').appendChild(o)});
    await back();assert(await page.$('#debugOptions [data-effect="FUTURE EFFECT"]'));await open('debug-test-plugin');await mouse(await child.$('#debug-test-action'),child);assert(await child.evaluate(()=>window.__debugTestClicked));
    await child.evaluate(()=>{localStorage.setItem('debug-test-sentinel','changed');saveCurrentPresetAs('test only')});
    assert.equal(await page.evaluate(()=>localStorage.getItem('debug-test-sentinel')),'main');assert.equal(await page.evaluate(()=>localStorage.getItem('vanta-daw-autosave-v1')),'existing project');
    // Reset discards test settings. Back at the picker cannot reveal the DAW.
    await mouse(await page.$('#debugActions button:nth-child(3)'));
    await page.waitForFunction(()=>document.querySelectorAll('#debugOptions .debugOption').length>=24,{timeout:15000});
    child=page.frames().find(f=>f.url().includes('debug-copy=1'));assert(child);
    assert.equal(await child.evaluate(()=>localStorage.getItem('debug-test-sentinel')),null);assert.equal(await child.evaluate(()=>getCustomPresets().length),0);
    assert.equal(await child.evaluate(()=>__mixTracks[1].slots[0].fx),'');
    assert.equal(await page.$eval('#debugBack',e=>e.disabled),true);
    await page.keyboard.press('Escape');assert(await page.$('#debugLab'));
    assert.equal(await page.$('#toolbar'),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('vanta-daw-autosave-v1')),'existing project');
    // The underlying DAW shell still operates and retains its own existing menu behavior.
    await page.evaluate(()=>localStorage.removeItem('vanta-daw-autosave-v1'));
    const studio=await browser.newPage();studio.on('pageerror',e=>errors.push(e.message));
    await studio.setViewport({width:1366,height:768});
    await studio.goto(new URL('index.html',page.url()).href,{waitUntil:'networkidle2'});await studio.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
    await studio.waitForFunction(()=>window.__vwinBooted);
    const project=await studio.evaluate(()=>JSON.stringify(projectData()));
    assert(await studio.$('#toolbar'), 'root must show the DAW');
    assert.equal(await studio.$('#debugLab'),null, 'debug menu should not open automatically');
    const options = await studio.evaluateHandle(() => [...document.querySelectorAll('#menuBar button')].find(e => e.textContent === 'OPTIONS'));
    const optionBox = await options.boundingBox();
    await studio.mouse.click(optionBox.x + optionBox.width/2, optionBox.y + optionBox.height/2);
    const debugItem = await studio.evaluateHandle(() => [...document.querySelectorAll('#menuPanel .mi')].find(e => e.textContent === 'Open Vanta Debug Fix'));
    const itemBox = await debugItem.boundingBox(); assert(itemBox, 'Options must contain debug menu');
    assert(await studio.evaluate((item, pos) => item.contains(document.elementFromPoint(pos.x,pos.y)), debugItem, {x:itemBox.x+itemBox.width/2,y:itemBox.y+itemBox.height/2}), 'debug menu must be clickable');
    await studio.mouse.click(itemBox.x + itemBox.width/2, itemBox.y + itemBox.height/2);
    await studio.waitForFunction(()=>document.querySelectorAll('#debugOptions .debugOption').length>=24,{timeout:15000});
    assert.equal(await studio.$eval('#debugBack',e=>e.disabled),false);
    const mixerBox = await (await studio.$('#debugOptions [data-debug-id="mixer"]')).boundingBox();
    await studio.mouse.click(mixerBox.x+mixerBox.width/2, mixerBox.y+mixerBox.height/2);
    await studio.waitForFunction(()=>document.querySelector('#debugPicker').hidden);
    assert.equal(await studio.$eval('#debugCurrent', e=>e.textContent), 'MIXER');
    const pickerBack = await (await studio.$('#debugBack')).boundingBox();
    await studio.mouse.click(pickerBack.x+pickerBack.width/2, pickerBack.y+pickerBack.height/2);
    assert(await studio.$eval('#debugPicker',e=>!e.hidden));
    const backBox = await (await studio.$('#debugBack')).boundingBox();
    await studio.mouse.click(backBox.x+backBox.width/2, backBox.y+backBox.height/2);assert.equal(await studio.$('#debugLab'),null);
    assert.equal(await studio.evaluate(()=>JSON.stringify(projectData())),project);
    await studio.close();
    assert.deepEqual(errors,[]);console.log('Options menu entry, isolated interfaces and effects, audio, EQ, back, reset and project isolation: passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
