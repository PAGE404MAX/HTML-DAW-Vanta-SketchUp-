/* Optional Chromium integration: serve app; set NODE_PATH and CHROME_PATH. */
const assert=require('node:assert/strict'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 async function click(sel){const e=await page.$(sel);assert(e,'missing '+sel);await e.scrollIntoView();const r=await e.boundingBox();assert(r);const x=r.x+r.width/2,y=r.y+r.height/2;assert(await page.evaluate((el,x,y)=>{const a=document.elementFromPoint(x,y);return a===el||el.contains(a)},e,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(100)}
 try{
  await page.setViewport({width:1600,height:1000});await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});await page.waitForFunction(()=>window.__vwinBooted);
  await click('#btnPlay');await click('#btnStop');
  // Use the real live context and actual multi-oscillator synth graph. Record
  // the moment the per-voice output is disconnected without forcing GC.
  const first=await page.evaluate(()=>{const p=JSON.parse(JSON.stringify(state.layers[0].patch));p.filter.q=2.4;p.fx=defaultFX();Object.assign(p.fx.dly,{on:true,sync:'free',time:1.6,feedback:.9,pingpong:1,mix:1,damp:12000});const t=actx.currentTime+.1,v=createVoice(actx,masterChain(actx),p,72,t,{vel:1});let old=v.panner.disconnect.bind(v.panner);window.__cleanupTest={v,disconnected:0,at:0,ended:0};v.panner.disconnect=function(){__cleanupTest.disconnected++;__cleanupTest.at=actx.currentTime;return old(...arguments)};v.oscs.forEach(c=>c.src.addEventListener('ended',()=>__cleanupTest.ended++));v.release(t+.25,t+.65);return {sources:v.oscs.length,stop:v.stopAt}});
  assert(first.sources>=2,'test needs multiple oscillators');await wait(350);assert.equal(await page.evaluate(()=>__cleanupTest.disconnected),0,'held or release-tail voice disconnected');
  await page.waitForFunction(()=>__cleanupTest.ended===__cleanupTest.v.oscs.length,{timeout:4000});const pending=await page.evaluate(()=>{const x=finishedSynthVoices.find(x=>x.output===__cleanupTest.v.panner);return x&&{at:x.at,now:actx.currentTime}});assert(pending&&pending.at-pending.now>1.5,'finished voice should wait for its filter tail');
  await page.waitForFunction(()=>__cleanupTest.disconnected===1,{timeout:5000});assert((await page.evaluate(()=>__cleanupTest.at))>=first.stop+1.9,'disconnect occurred before the tail grace period');
  // The delay bus must survive disconnection: its second echo arrives after
  // the per-voice output has gone away. Sample several windows around it.
  let echo=0;for(let i=0;i<12;i++){await wait(60);echo=Math.max(echo,await page.evaluate(()=>{const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)}))}assert(echo>.00001,'shared delay tail was cut: '+echo);
  // A suspended audio clock must not consume the grace period in wall time.
  await page.evaluate(()=>{const p=JSON.parse(JSON.stringify(state.layers[0].patch));p.fx=defaultFX();const t=actx.currentTime+.05,v=createVoice(actx,masterChain(actx),p,74,t,{vel:1});const d=v.panner.disconnect.bind(v.panner);window.__suspendTest={v,disconnected:0};v.panner.disconnect=function(){__suspendTest.disconnected++;return d(...arguments)};v.release(t+.1)});
  await page.waitForFunction(()=>finishedSynthVoices.some(x=>x.output===__suspendTest.v.panner),{timeout:4000});await page.evaluate(()=>actx.suspend());await wait(2400);assert.equal(await page.evaluate(()=>__suspendTest.disconnected),0,'suspended context lost its tail');await page.evaluate(()=>actx.resume());await page.waitForFunction(()=>__suspendTest.disconnected===1,{timeout:5000});
  // High-Q low-frequency filters get a longer grace period; stopping a note
  // early must still deliver ended events and eventually drain the queue.
  await page.evaluate(()=>{const p=JSON.parse(JSON.stringify(state.layers[0].patch));p.fx=defaultFX();p.filter.q=24;p.filter.cutoff=20;const t=actx.currentTime+.05,v=createVoice(actx,masterChain(actx),p,75,t,{vel:1});window.__resonantVoice=v;v.release(t+5);v.stopNow(t+.12)});
  await page.waitForFunction(()=>finishedSynthVoices.some(x=>x.output===__resonantVoice.panner),{timeout:4000});const highQ=await page.evaluate(()=>finishedSynthVoices.find(x=>x.output===__resonantVoice.panner).at-actx.currentTime);assert(highQ>3,'resonant filter tail was not given extra time');
  await page.waitForFunction(()=>finishedSynthVoices.length===0&&finishedSynthTimer===null,{timeout:7000});
  // Offline rendering must not register live cleanup, and a new live voice
  // must still sound after all of the previous graphs have been disconnected.
  const result=await page.evaluate(async()=>{const p=state.layers[0].patch,c=new OfflineAudioContext(1,22050,44100),off=createVoice(c,c.destination,p,72,.01,{vel:1});off.release(.2);const data=(await c.startRendering()).getChannelData(0),offlineRms=Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length),queued=finishedSynthVoices.length,t=actx.currentTime+.03,v=createVoice(actx,masterChain(actx),p,76,t,{vel:1});v.release(t+.4);await new Promise(r=>setTimeout(r,180));const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return {offlineRms,queued,rms:Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)}});assert(result.offlineRms>.001&&result.queued===0,'offline audio or queue changed: '+JSON.stringify(result));assert(result.rms>.001,'new voice silent after cleanup');assert.deepEqual(errors,[]);
  console.log('Synth voice cleanup: real context, release/glide tail, shared FX echo, suspend/resume and later voice passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
