/* Optional browser integration: serve the app and set NODE_PATH/CHROME_PATH. */
const assert=require('node:assert/strict'),fs=require('node:fs'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 async function click(sel){const e=await page.$(sel);assert(e,'missing '+sel);await e.scrollIntoView();const r=await e.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width/2,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{const h=document.elementFromPoint(x,y);return h===e||e.contains(h)},e,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(120)}
 async function loadDemo(){page.once('dialog',d=>d.accept(fs.readFileSync('demo file','utf8')));await click('#menuBar button[title="FILE menu"]');let item;for(const e of await page.$$('#menuPanel .mi'))if((await e.evaluate(n=>n.textContent)).includes('Paste Song Data'))item=e;assert(item);const r=await item.boundingBox();await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('PROJECT LOADED')&&state.bpm===145&&__playlistClips.length===2)}
 try{
  await page.setViewport({width:1600,height:1000});await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});await page.waitForFunction(()=>window.__vwinBooted);await loadDemo();
  await click('#btnPlay');await page.waitForFunction(()=>state.playing&&currentPlayhead()>11&&currentPlayhead()<13,{timeout:15000});
  // Simulate the reported clock jump by forcing the next scheduling window to
  // span nine already-elapsed beats. All interaction to load/start is real.
  const result=await page.evaluate(()=>{
    const ctx=actx,spb=60/state.bpm,lead=state.layers[0],pluck=state.layers[2];
    lead.notes.push(makeNote(96,3,10,100,{})); // Started long ago, still held.
    pluck.patch.env.r=1.5;pluck.notes.push(makeNote(97,9,.25,100,{})); // Still in release.
    const prev=seq.scheduledTo;seq.scheduledTo=Math.max(0,timeToBeat(ctx.currentTime)-9);
    const events=buildEvents(undefined,seq.scheduledTo,timeToBeat(ctx.currentTime+.16)),now=ctx.currentTime;
    const expired=events.filter(e=>{const p=state.layers[e.layer].patch,t0=beatToTime((window.__swingBeat||function(x){return x})(e.n.start),ctx),tail=slideTailBeats(state.layers[e.layer].notes,e.n)*spb;return t0+Math.max(.02,e.n.len*spb,e.n.len*spb+tail)+Math.max(.004,p.env.r)+.02<now});
    const calls=[],original=createVoice;createVoice=function(c,o,p,pitch,t,opts){calls.push({pitch,time:t});return original(c,o,p,pitch,t,opts)};
    const t=performance.now();try{schedulerTick();return {events:events.length,expired:expired.length,calls,elapsed:performance.now()-t}}finally{createVoice=original;seq.scheduledTo=Math.max(prev,seq.scheduledTo)}
  });
  assert(result.events>60&&result.expired>40,'test did not create a meaningful backlog: '+JSON.stringify(result));
  assert(result.calls.length<=result.events-result.expired,'expired notes still created voices: '+JSON.stringify(result));
  assert(result.calls.some(x=>x.pitch===96),'still-held note was incorrectly discarded');assert(result.calls.some(x=>x.pitch===97),'note still in release was incorrectly discarded');
  // Isolate the sampler end-time decision with a stub voice; the separate
  // add-instrument suite checks actual sample loading and playback.
  const sampler=await page.evaluate(()=>{const L=state.layers[2],lead=state.layers[0],oldNotes=L.notes,oldEngine=L.patch.engine,oldEnv=L.patch.env.r,oldRelease=L.patch.sampler.volEnv.release,oldMute=lead.muted,oldScheduled=seq.scheduledTo,orig=createVoice,heard=[];try{lead.muted=true;L.patch.engine='sampler';L.patch.env.r=.1;L.patch.sampler.volEnv.release=2.5;L.notes=[makeNote(98,7,.25,100,{}),makeNote(99,2,.25,100,{})];seq.scheduledTo=0;createVoice=function(c,o,p,pitch){heard.push(pitch);return {testCatchup:true,release(){},stopNow(){},stopAt:c.currentTime+.1}};schedulerTick();return heard}finally{createVoice=orig;L.notes=oldNotes;L.patch.engine=oldEngine;L.patch.env.r=oldEnv;L.patch.sampler.volEnv.release=oldRelease;lead.muted=oldMute;seq.scheduledTo=oldScheduled;seq.voices=seq.voices.filter(v=>!v.testCatchup)}});
  assert(sampler.includes(98),'sampler note still in its release was discarded');assert(!sampler.includes(99),'expired sampler note was scheduled');
  // PAT mode: a host with a slide, an expired note, and a future note in the
  // same catch-up window. Stub voices make glide scheduling observable.
  const slide=await page.evaluate(()=>{const L=state.layers[0],oldNotes=L.notes,oldMode=state.transportMode,oldActive=state.active,orig=createVoice,oldVoices=seq.voices,beat=timeToBeat(actx.currentTime),heard=[],glides=[];try{state.transportMode='pattern';state.active=0;const host=makeNote(100,beat-1,3,100,{}),target=makeNote(102,beat-.5,1,100,{slide:true,slideType:'smooth'});L.notes=[host,target,makeNote(101,beat-4,.1,100,{}),makeNote(103,beat+.08,.2,100,{})];seq.voices=[];createVoice=function(c,o,p,pitch){heard.push(pitch);return {glideTo(target){glides.push(target)},release(){},stopNow(){},stopAt:c.currentTime+2}};scheduleWindow(beat-5,beat+.15);return {heard,glides}}finally{createVoice=orig;L.notes=oldNotes;state.transportMode=oldMode;state.active=oldActive;seq.voices=oldVoices}});
  assert(slide.heard.includes(100)&&slide.glides.includes(102),'held slide host or glide was discarded: '+JSON.stringify(slide));assert(!slide.heard.includes(101),'expired PAT note was scheduled');assert(slide.heard.includes(103),'future PAT note was discarded');
  await wait(300);const a=await page.evaluate(()=>{const v=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)});assert(a>.01,'audio did not continue after catch-up');await click('#btnStop');
  // Restore the unmodified project, play through the real end, and restart
  // once with Space, as in the user's report.
  await loadDemo();await click('#btnPlay');await page.waitForFunction(()=>state.playing&&currentPlayhead()>30,{timeout:20000});await page.waitForFunction(()=>!state.playing,{timeout:8000});await page.keyboard.press('Space');await page.waitForFunction(()=>state.playing&&currentPlayhead()>17,{timeout:15000});
  const replay=await page.evaluate(()=>{const v=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(v);return {beat:currentPlayhead(),rms:Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length),context:actx.state}});assert(replay.rms>.01&&replay.context==='running','second run silent: '+JSON.stringify(replay));
  await click('#btnStop');assert.deepEqual(errors,[]);console.log('Scheduler catch-up skips expired voices, retains sustained/release notes, and demo replays with Space: passed',JSON.stringify({events:result.events,expired:result.expired,created:result.calls.length}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
