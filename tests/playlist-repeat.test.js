/* Optional browser integration: serve the app and set NODE_PATH/CHROME_PATH. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-repeat-'));
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error('browser:',m.text())}});
 async function click(sel,f=.5){const el=await page.$(sel);assert(el,'missing '+sel);await el.scrollIntoView();const r=await el.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width*f,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{let h=document.elementFromPoint(x,y);return h===e||e.contains(h)},el,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(120)}
 async function events(){return page.evaluate(()=>buildEvents().map(e=>({layer:e.layer,start:e.n.start,pitch:e.n.pitch,id:e.n.id})))}
 try{
  await page.setViewport({width:1600,height:1000});await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});await page.waitForFunction(()=>window.__vwinBooted);
  // A small deterministic score, while all arrangement and transport actions
  // below use actual mouse/keyboard input.
  await page.evaluate(()=>{state.layers[0].notes=[0,1,2,3].map((b,i)=>makeNote(68+i,b,.8,100,{}));state.layers[1].notes=[0,1,2,3].map((b,i)=>makeNote(55+i,b,.8,100,{}));});
  await click('#bars');await page.keyboard.press('End');await page.keyboard.press('Enter');await wait(120);assert.equal(await page.evaluate(()=>state.bars),8);
  await click('#viewToggles [data-view="playlist"]');await click('.plCell[data-track="0"][data-bar="0"]');await click('#trModeSeg [data-tmode="song"]');
  assert.equal(await page.evaluate(()=>totalBeats()),32,'song must cover selected eight bars');
  let es=await events();assert.equal(es.length,32);assert.deepEqual(es.map(e=>e.start),Array.from({length:32},(_,i)=>i));assert.equal(new Set(es.map(e=>e.id)).size,32,'repeated note IDs must be unique');
  assert.equal(await page.$$eval('.plRepeat',x=>x.length),7,'repeat regions should be visible');
  // Bounded live windows must contain exactly the same events as the full map.
  const windowed=await page.evaluate(()=>Array.from({length:32},(_,i)=>buildEvents(undefined,i,i+1)).flat().map(e=>e.n.id));assert.deepEqual(windowed,es.map(e=>e.id));
  const sliced=await page.evaluate(()=>{const all=buildEvents();return Array.from({length:30},(_,i)=>{const from=i*.91,to=from+.37;return JSON.stringify(all.filter(e=>e.n.start>=from-1e-9&&e.n.start<to-1e-9).map(e=>e.n.id))===JSON.stringify(buildEvents(undefined,from,to).map(e=>e.n.id))}).every(Boolean)});assert(sliced,'partial live scheduling windows differed from full map');
  const overlap=await page.evaluate(()=>{const arr=__playlistClips,old=arr.slice();try{arr.splice(0,arr.length,{id:101,track:0,bar:0,len:4,layer:0},{id:102,track:0,bar:2,len:1,layer:1});return {earlier:__playlistNotesForLayer(0).map(n=>n.start),later:__playlistNotesForLayer(1).map(n=>n.start)}}finally{arr.splice(0,arr.length,...old)}});assert.deepEqual(overlap.earlier,[0,1,2,3],'explicit overlap must not be repeated past its authored end');assert.equal(overlap.later[0],8);assert.equal(overlap.later.at(-1),31);
  await click('#btnPlay');await wait(350);let result=await page.evaluate(()=>{const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return {beat:currentPlayhead(),rms:Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)}});assert(result.rms>.01,'first pattern silent');
  await click('#scrubBar',.55);await wait(300);result=await page.evaluate(()=>{const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return {beat:currentPlayhead(),rms:Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length),playing:state.playing}});assert(result.playing&&result.beat>16&&result.rms>.01,'automatic repeat silent in second half');await click('#btnStop');
  // Place a different pattern on the same track at bar five: it takes over
  // without doubling up with the previous clip's generated repeat.
  await click('#channelRows .crRow:nth-child(2) .crName button');await click('#synth .vwin-x');await click('.plCell[data-track="0"][data-bar="4"]');es=await events();
  assert.equal(es.filter(e=>e.layer===0).length,16);assert.equal(es.filter(e=>e.layer===1).length,16);assert(es.filter(e=>e.layer===0).every(e=>e.start<16));assert(es.filter(e=>e.layer===1).every(e=>e.start>=16));
  assert.equal(await page.$$eval('.plRepeat',x=>x.length),6);await click('#btnUndo');assert.equal((await events()).filter(e=>e.layer===0).length,32,'undo should restore repeat');await click('#btnRedo');assert.equal((await events()).filter(e=>e.layer===1).length,16,'redo should restore replacement');
  // Muting the track must suppress repeats just like authored clips.
  await click('.plRow[data-track="0"] .trM');assert.equal((await events()).length,0);await click('.plRow[data-track="0"] .trM');assert.equal((await events()).length,32);
  // Actual WAV export must use the same repeated event map.
  await page.evaluate(()=>{state.layers.forEach(l=>{l.patch.fx=null});downloadBlob=(blob,name)=>{window.__repeatBlob=blob;window.__repeatName=name}});await click('#menuBar button[title="FILE menu"]');await click('#menuPanel .mi:nth-child(6)');await page.waitForFunction(()=>window.__repeatBlob,{timeout:20000});
  const bounce=await page.evaluate(async()=>{const d=await actx.decodeAudioData(await __repeatBlob.arrayBuffer()),a=d.getChannelData(0),i=Math.floor(18*60/state.bpm*d.sampleRate),j=Math.min(i+d.sampleRate/4,a.length);let sum=0;for(let n=i;n<j;n++)sum+=a[n]*a[n];return {name:__repeatName,rms:Math.sqrt(sum/(j-i))}});assert(bounce.name.endsWith('.wav')&&bounce.rms>.005,'WAV export missing second-half repeat: '+JSON.stringify(bounce));
  const project=await page.evaluate(()=>{__playlistClips[1].tScale=.5;__playlistClips[1].tOff=.25;__playlistClips[1].muted=true;return JSON.stringify(projectData())});const file=path.join(dir,'project.json');fs.writeFileSync(file,project);await(await page.$('#fileInput')).uploadFile(file);await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('PROJECT LOADED'));assert.deepEqual(await page.evaluate(()=>{const c=__playlistClips[1];return [c.tScale,c.tOff,c.muted]}),[.5,.25,true],'reload lost clip controls');assert.equal((await events()).filter(e=>e.layer===1).length,0,'muted replacement must stay muted on reload');
  // New clips cover the full source pattern, instead of silently dropping
  // notes authored after its first bar.
  await page.evaluate(()=>{state.layers[2].notes=[makeNote(72,0,.5,100,{}),makeNote(74,12,.5,100,{})]});await click('#channelRows .crRow:nth-child(3) .crName button');await click('#synth .vwin-x');await click('.plCell[data-track="2"][data-bar="0"]');assert.equal(await page.evaluate(()=>__playlistClips.find(c=>c.track===2).len),4,'new pattern clip is shorter than its notes');
  // A long imported audio clip can lengthen the song: dashed previews must
  // track the new end even though audio clips themselves are not auto-extended.
  const sr=44100,n=sr*20,wav=Buffer.alloc(44+n*2);wav.write('RIFF',0);wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);const wavPath=path.join(dir,'long.wav');fs.writeFileSync(wavPath,wav);
  const chooser=page.waitForFileChooser();await click('[data-adv="audio"]');await(await chooser).accept([wavPath]);await page.waitForFunction(()=>__advancedPlaylist.audio.length===1&&totalBeats()===44);await page.waitForFunction(()=>document.querySelectorAll('.plRepeat').length===11);
  await click('#trModeSeg [data-tmode="pattern"]');assert.equal(await page.$$eval('.plRepeat',x=>x.length),0,'automatic repeats should only appear in SONG mode');
  if(process.env.REPEAT_SCREENSHOT)await page.screenshot({path:process.env.REPEAT_SCREENSHOT});assert.deepEqual(errors,[]);console.log('Playlist repeat: real mouse, 8 bars, replacement, undo/redo, mute, WAV and project reload passed');
 }finally{await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
