/* Optional Chromium integration test: serve app and set NODE_PATH/CHROME_PATH. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-add-instrument-'));
 const wav=path.join(dir,'tone.wav'), rate=44100,n=rate/4, data=Buffer.alloc(44+n*2);
 data.write('RIFF',0);data.writeUInt32LE(36+n*2,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)data.writeInt16LE(Math.round(12000*Math.sin(2*Math.PI*440*i/rate)),44+i*2);fs.writeFileSync(wav,data);
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 async function click(sel){const el=await page.$(sel);assert(el,'missing '+sel);const r=await el.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width/2,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{const h=document.elementFromPoint(x,y);return h===e||e.contains(h)},el,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(120)}
 async function closeSynth(){if(await page.evaluate(()=>__vwin.isOpen('synth')))await click('#synth .vwin-x')}
 async function add(engine){await closeSynth();await click('#rackAdd');await click('#rackAddMenu [data-add-engine="'+engine+'"]')}
 async function rms(){return page.evaluate(async()=>{const c=new OfflineAudioContext(1,11025,44100),v=createVoice(c,c.destination,layer().patch,72,.01,{vel:1,bypassFX:true});v.release(.18);const b=await c.startRendering(),a=b.getChannelData(0);return Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)})}
 try{
  await page.setViewport({width:1024,height:800});await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});await page.waitForFunction(()=>window.__vwin?.def('synth')&&document.querySelector('#rackAdd'));
  const initial=await page.evaluate(()=>state.layers.length);
  const pos=await page.evaluate(()=>{let r=document.querySelector('#rackAdd').getBoundingClientRect(),p=document.querySelector('#channelRackView').getBoundingClientRect();return r.left>=p.left&&r.right<=p.right&&r.bottom<=p.bottom});assert(pos,'plus visible in rack');
  await page.$eval('#channelRows',e=>{e.scrollLeft=e.scrollWidth});await click('#rackAdd');assert.equal(await page.$eval('#rackAdd',e=>e.getAttribute('aria-expanded')),'true');await page.keyboard.press('Escape');assert.equal(await page.$eval('#rackAddMenu',e=>e.hidden),true);assert.equal(await page.evaluate(()=>document.activeElement.id),'rackAdd');
  await page.$eval('#channelRows',e=>{e.scrollLeft=0});await add('osc');
  let result=await page.evaluate(()=>({count:state.layers.length,name:layer().name,engine:layer().patch.engine,notes:layer().notes.length,open:__vwin.isOpen('synth'),rows:[...document.querySelectorAll('#channelRows .crName button')].map(x=>x.textContent)}));
  assert.deepEqual([result.count,result.name,result.engine,result.notes,result.open],[initial+1,'VANTA SYNTH','osc',0,true]);assert(result.rows.includes('VANTA SYNTH'));assert(await page.evaluate(()=>{const box=document.querySelector('#channelRows').getBoundingClientRect(),el=[...document.querySelectorAll('#channelRows .crRow')].find(r=>r.querySelector('.crName button').textContent==='VANTA SYNTH'),r=el.getBoundingClientRect();return r.top>=box.top-2&&r.bottom<=box.bottom+2}),'new row revealed');assert(await rms()>.001,'new oscillator produces audio');
  await page.keyboard.down('Control');await page.keyboard.press('KeyZ');await page.keyboard.up('Control');await wait(100);assert.equal(await page.evaluate(()=>state.layers.length),initial);assert(!(await page.$$eval('#channelRows .crName button',xs=>xs.some(x=>x.textContent==='VANTA SYNTH'))),'undo refreshes rack');
  await page.keyboard.down('Control');await page.keyboard.press('KeyY');await page.keyboard.up('Control');await wait(100);assert.equal(await page.evaluate(()=>layer().patch.engine),'osc');assert(await page.$$eval('#channelRows .crName button',xs=>xs.some(x=>x.textContent==='VANTA SYNTH')),'redo refreshes rack');
  await add('sampler');assert.equal(await page.evaluate(()=>state.layers.length),initial+2);assert.equal(await page.evaluate(()=>layer().patch.engine),'sampler');assert(await page.$eval('#samplerPanel',e=>getComputedStyle(e).display!=='none'));assert.equal(await rms(),0,'empty new sampler is silent');
  const chooser=page.waitForFileChooser();await click('#smpLoad');await (await chooser).accept([wav]);await page.waitForFunction(()=>layer().patch.sampler?.data&&layer().patch.sampler.name==='tone.wav');assert(await rms()>.001,'loaded sampler plays audio');
  const project=await page.evaluate(()=>JSON.stringify(projectData()));const json=path.join(dir,'project.json');fs.writeFileSync(json,project);
  await add('osc');assert.equal(await page.evaluate(()=>layer().name),'VANTA SYNTH 2');
  await (await page.$('#fileInput')).uploadFile(json);await page.waitForFunction(()=>layer().name==='SAMPLER'&&layer().patch.sampler?.name==='tone.wav');await wait(300);
  assert.equal(await page.evaluate(()=>state.layers.length),initial+2);assert(await page.$$eval('#channelRows .crName button',xs=>xs.some(x=>x.textContent==='SAMPLER')),'load refreshes rack');assert(await rms()>.001,'sample survives project reload');
  await closeSynth();await click('#rackAdd');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.dataset.addEngine),'sampler');await page.keyboard.press('Escape');
  await click('#btnPlay');assert(await page.evaluate(()=>state.playing));await add('osc');assert(await page.evaluate(()=>state.playing),'adding while playing does not stop transport');await click('#btnStop');
  assert.deepEqual(errors,[]);console.log('Real-mouse channel add, undo/redo, oscillator audio, silent empty sampler, sample playback and project reload: passed');
 }finally{await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
