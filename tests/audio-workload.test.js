/* Optional browser integration: serve the app and set NODE_PATH/CHROME_PATH. */
const assert=require('node:assert/strict'),fs=require('node:fs'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 async function click(sel){const e=await page.$(sel);assert(e,'missing '+sel);await e.scrollIntoView();const r=await e.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width/2,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{const a=document.elementFromPoint(x,y);return a===e||e.contains(a)},e,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(150)}
 try{
  await page.setViewport({width:1600,height:1000});await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});await page.waitForFunction(()=>window.__vwinBooted);
  page.once('dialog',d=>d.accept(fs.readFileSync('demo file','utf8')));await click('#menuBar button[title="FILE menu"]');
  const items=await page.$$('#menuPanel .mi');let paste;for(const e of items)if((await e.evaluate(n=>n.textContent)).includes('Paste Song Data'))paste=e;assert(paste);const r=await paste.boundingBox();await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('PROJECT LOADED')&&state.bpm===145&&__playlistClips.length===2);
  await page.evaluate(()=>{window.work={impulses:0,updates:0};const imp=makeImpulse,up=updateFXBus;makeImpulse=function(...a){work.impulses++;return imp(...a)};updateFXBus=function(...a){work.updates++;return up(...a)}});
  await click('#btnPlay');await page.waitForFunction(()=>currentPlayhead()>16,{timeout:15000});
  let status=await page.evaluate(()=>{const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return {beat:currentPlayhead(),rms:Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length),...work}});
  assert(status.rms>.01,'demo silent after bar 4: '+JSON.stringify(status));assert.equal(status.impulses,0,'disabled FX should not build convolution');assert.equal(status.updates,0,'disabled FX should not update a full rack');
  await click('#channelRows .crRow:nth-child(1) .crName button');await click('#synthFx');await click('#fxUnits [data-fxpwr="dist"]');
  await page.waitForFunction(()=>work.updates===1,{timeout:4000});await wait(700);
  status=await page.evaluate(()=>({...work,active:state.layers[0].patch.fx.dist.on}));assert(status.active);assert.equal(status.impulses,1);assert.equal(status.updates,1,'unchanged FX should not be updated for every voice');
  await click('#fxUnits [data-fxpwr="dist"]');await page.waitForFunction(()=>work.updates===2,{timeout:4000});await wait(300);assert.equal(await page.evaluate(()=>work.updates),2,'bypass should update only once');
  await click('#fxUnits [data-fxpwr="dist"]');await page.waitForFunction(()=>work.updates===3,{timeout:4000});await click('#btnStop');
  // Real WAV export with FX enabled, not a bypassed patch. Sharing a rack per
  // patch/context avoids building hundreds of convolvers for this demo.
  await page.evaluate(()=>{downloadBlob=(blob,name)=>{window.__workBlob=blob;window.__workName=name}});
  await click('#menuBar button[title="FILE menu"]');await click('#menuPanel .mi:nth-child(6)');await page.waitForFunction(()=>window.__workBlob,{timeout:60000});
  const bounce=await page.evaluate(async()=>{const d=await actx.decodeAudioData(await __workBlob.arrayBuffer()),a=d.getChannelData(0),i=Math.floor(18*60/state.bpm*d.sampleRate),j=Math.min(i+d.sampleRate/4,a.length);let sum=0;for(let n=i;n<j;n++)sum+=a[n]*a[n];return {name:__workName,rms:Math.sqrt(sum/(j-i)),...work}});
  assert(bounce.name.endsWith('.wav')&&bounce.rms>.005,'FX WAV export missing audio: '+JSON.stringify(bounce));assert.equal(bounce.impulses,2,'offline voices should share one enabled FX rack');
  await page.evaluate(()=>__lagFinder.show('low fps test'));assert((await page.$eval('#lagBadge',e=>e.textContent)).includes('may be under load'),'lag warning should not claim a cause');await click('#lagBadge');assert(!(await page.$eval('#lagBadge',e=>e.classList.contains('show'))),'lag warning did not dismiss with mouse');assert.deepEqual(errors,[]);
  console.log('Demo playback, disabled FX workload, live FX switching, shared FX WAV export and lag warning passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
