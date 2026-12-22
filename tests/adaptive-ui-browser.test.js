/* Optional Chromium integration: serve app; set NODE_PATH and CHROME_PATH. */
const assert=require('node:assert/strict'),puppeteer=require('puppeteer-core'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const appUrl=process.env.VANTA_URL||'http://127.0.0.1:8000/',appOrigin=new URL(appUrl).origin;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-adaptive-')),wav=path.join(dir,'tone.wav'),rate=44100,n=rate*4,data=Buffer.alloc(44+n*2);
 data.write('RIFF',0);data.writeUInt32LE(36+n*2,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)data.writeInt16LE(Math.round(12000*Math.sin(2*Math.PI*440*i/rate)),44+i*2);fs.writeFileSync(wav,data);
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 async function run(cores,memory){
  const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(appOrigin+'/')&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))external.push(r.url())});
  await page.evaluateOnNewDocument((c,m)=>{Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>c});Object.defineProperty(navigator,'deviceMemory',{get:()=>m});window.__visPaints=0;const orig=CanvasRenderingContext2D.prototype.fillRect;CanvasRenderingContext2D.prototype.fillRect=function(){if(this.canvas.id==='miniVis')window.__visPaints++;return orig.apply(this,arguments)}},cores,memory);
  async function click(sel){const el=await page.$(sel);assert(el,'missing '+sel);const r=await el.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width/2,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{const hit=document.elementFromPoint(x,y);return e===hit||e.contains(hit)},el,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(100)}
  try{
   await page.setViewport({width:1600,height:1000});await page.goto(appUrl,{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});await page.waitForFunction(()=>window.__vwin?.ids().length>=8&&window.__uiPerformance);
   assert.equal(await page.evaluate(()=>__uiPerformance.light),cores<=4);
   await page.evaluate(()=>{window.__rollPaints=0;window.__meterPaints=0;const fn=drawRoll;drawRoll=function(){window.__rollPaints++;return fn.apply(this,arguments)}});
   const chooser=page.waitForFileChooser();await click('[data-adv="audio"]');await(await chooser).accept([wav]);await page.waitForFunction(()=>__advancedPlaylist.audio.length===1);await click('#trModeSeg [data-tmode="song"]');await page.evaluate(()=>{const original=Element.prototype.querySelector;Element.prototype.querySelector=function(sel){if(sel==='.meter i'&&this.classList.contains('mixStrip'))__meterPaints++;return original.call(this,sel)}});
   await click('#btnPlay');let sound=0;for(let i=0;i<12;i++){await wait(90);sound=Math.max(sound,await page.evaluate(()=>{const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)}))}assert(sound>.001,'playback audio not present');
   await page.evaluate(()=>{__visPaints=0;__rollPaints=0;__meterPaints=0});await wait(1100);const stats=await page.evaluate(()=>({vis:__visPaints,roll:__rollPaints,meter:__meterPaints}));assert.equal(stats.roll,0,'closed piano roll should not redraw');assert(stats.meter>2,'visible mixer meter should update');
   // Feed sustained 25fps samples to the real profile controller; loading,
   // playback and all window actions use real mouse input. Check both normal
   // and already-light devices can reduce work further under sustained load.
   await page.evaluate(()=>{const start=performance.now()+5000;for(let t=start;t<start+5600;t+=40)__uiPerformance.frame(t)});
   assert.equal(await page.evaluate(()=>__uiPerformance.critical),true,'25fps should activate the stronger profile');
   await page.evaluate(()=>{__visPaints=0;__meterPaints=0});await wait(1100);
   const adapted=await page.evaluate(()=>({vis:__visPaints,meter:__meterPaints,playing:state.playing}));
   assert(adapted.playing&&adapted.vis<stats.vis*.7&&adapted.meter<stats.meter*.7,'adaptation did not reduce visual work: '+JSON.stringify({stats,adapted}));
   await click('#mixerView .vwin-x');assert(!(await page.evaluate(()=>__vwin.isOpen('mixer'))));await page.evaluate(()=>__meterPaints=0);await wait(200);assert.equal(await page.evaluate(()=>__meterPaints),0,'closed mixer meter should not update');await click('#viewToggles [data-view="mixer"]');
   await click('#viewToggles [data-view="piano"]');await wait(200);await page.evaluate(()=>__rollPaints=0);await wait(500);assert(await page.evaluate(()=>__rollPaints)>2,'open piano roll must redraw during playback');
   await click('#pianoRollView .vwin-min');await wait(100);await page.evaluate(()=>__rollPaints=0);await wait(350);assert.equal(await page.evaluate(()=>__rollPaints),0,'minimized piano roll should not redraw');
   await click('#pianoRollView .vwin-min');await wait(200);assert(await page.evaluate(()=>__rollPaints)>0,'restoring piano should redraw');
   await click('#btnStop');await click('#menuBar button[title="OPTIONS menu"]');const option=await page.$$('#menuPanel .mi');let found=false;for(const e of option){if((await e.evaluate(x=>x.textContent)).includes('UI performance')){const r=await e.boundingBox();await page.mouse.click(r.x+r.width/2,r.y+r.height/2);found=true;break}}assert(found);await wait(50);assert((await page.$eval('#toast',e=>e.textContent)).includes('LIGHT'),'auto profile status');
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);return stats;
  }finally{await context.close()}
 }
 try{const normal=await run(8,8),light=await run(2,2);assert(light.vis<normal.vis*.65,`visualizer refresh not reduced: ${JSON.stringify({normal,light})}`);assert(light.meter<normal.meter*.65,`meter refresh not reduced: ${JSON.stringify({normal,light})}`);console.log('Real-mouse adaptive UI, measured drawing and playback:',{normal,light})}finally{await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
