/* Browser regression: serve the app; set NODE_PATH and CHROME_PATH. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vanta-playlist-audio-'));
 const wav=path.join(dir,'four-second-tone.wav'),sr=44100,count=sr*4,data=Buffer.alloc(44+count*2);
 data.write('RIFF',0);data.writeUInt32LE(36+count*2,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(sr,24);data.writeUInt32LE(sr*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(count*2,40);
 for(let i=0;i<count;i++)data.writeInt16LE(Math.round(12000*Math.sin(2*Math.PI*(i<sr*2?440:660)*i/sr)),44+i*2);fs.writeFileSync(wav,data);
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 const context=await browser.createBrowserContext(),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.evaluateOnNewDocument(()=>{
   window.__audioStarts=[];const orig=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(when,offset,duration){if(this.buffer&&this.buffer.duration>3.9&&this.buffer.duration<4.1){this.__record={when,offset:offset||0,duration,loop:this.loop,rate:this.playbackRate.value,offline:this.context instanceof OfflineAudioContext};window.__audioStarts.push(this.__record)}return orig.apply(this,arguments)};
   const stop=AudioBufferSourceNode.prototype.stop;AudioBufferSourceNode.prototype.stop=function(when){if(this.__record)this.__record.stop=when;return stop.apply(this,arguments)};
 });
 async function click(sel,f=.5){const el=await page.$(sel);assert(el,'missing '+sel);await el.scrollIntoView();const r=await el.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width*f,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{let h=document.elementFromPoint(x,y);return h===e||e.contains(h)},el,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(100)}
 async function audio(){return page.evaluate(()=>{const a=new Float32Array(masterAnalyser.fftSize);masterAnalyser.getFloatTimeDomainData(a);return {rms:Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length),beat:currentPlayhead(),playing:state.playing}})}
 async function seek(f){await click('#scrubBar',f);await wait(100)}
 try{
  await page.setViewport({width:1600,height:1000});await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});
  await page.waitForFunction(()=>window.__vwin?.ids().length>=8&&document.querySelector('[data-adv="audio"]'));
  // Silence starter instruments so the analyser measures the imported file only.
  await page.evaluate(()=>state.layers.forEach(l=>l.muted=true));
  await click('#viewToggles [data-view="playlist"]');const chooser=page.waitForFileChooser();await click('[data-adv="audio"]');await(await chooser).accept([wav]);
  await page.waitForFunction(()=>window.__advancedPlaylist.audio.length===1);await click('#trModeSeg [data-tmode="song"]');
  const info=await page.evaluate(()=>({duration:__advancedPlaylist.audio[0].duration,beats:__advancedPlaylist.audio[0].len*4,bpm:state.bpm,total:totalBeats()}));
  assert.equal(info.duration,4);assert.equal(info.beats,12);assert.equal(info.total,16);
  await click('#btnPlay');await wait(1250);let a=await audio();assert(a.playing&&a.rms>.02,'clip cut off after first look-ahead window');
  await wait(1700);a=await audio();assert(a.playing&&a.rms>.02,'long clip did not keep playing');
  let starts=await page.evaluate(()=>__audioStarts.filter(x=>!x.offline));assert.equal(starts.length,1,'normal playback must not duplicate sources');
  // Seek with the actual scrubber during playback; the sample must resume at
  // the matching position, not restart at the beginning or stay silent.
  await seek(.25);await wait(250);a=await audio();assert(a.playing&&a.rms>.02,'audio silent after mid-clip seek');
  starts=await page.evaluate(()=>__audioStarts.filter(x=>!x.offline));assert.equal(starts.length,2);
  const actualSeek=await page.evaluate(()=>seq.startBeat);assert(Math.abs(actualSeek-info.total*.25)<.15,'scrub click jumped when stopping playback');
  assert(Math.abs(starts.at(-1).offset-(actualSeek*60/info.bpm))<.08,'seek offset incorrect: '+starts.at(-1).offset);
  let bar=await (await page.$('#scrubBar')).boundingBox();await page.mouse.move(bar.x+bar.width*.25,bar.y+bar.height/2);await page.mouse.down();bar=await (await page.$('#scrubBar')).boundingBox();await page.mouse.move(bar.x+bar.width*.5,bar.y+bar.height/2,{steps:5});await page.mouse.up();await wait(150);
  assert(Math.abs(await page.evaluate(()=>seq.startBeat)-info.total*.5)<.15,'scrub drag did not follow the moved bar');
  await click('#btnPlay');const paused=await page.evaluate(()=>state.playhead);await wait(100);await click('#btnPlay');await wait(200);a=await audio();assert(a.playing&&a.rms>.02,'resume inside clip is silent');
  starts=await page.evaluate(()=>__audioStarts.filter(x=>!x.offline));assert.equal(starts.length,4);assert(Math.abs(starts.at(-1).offset-paused*60/info.bpm)<.08,'resume offset incorrect');
  await click('#btnStop');await wait(200);a=await audio();assert(!a.playing&&a.rms<.001,'stop left audio playing');
  // Exercise the actual File > Export WAV action and inspect the exported sound.
  await page.evaluate(()=>{downloadBlob=(blob,name)=>{window.__exportedBlob=blob;window.__exportedName=name}});
  await click('#menuBar button[title="FILE menu"]');await click('#menuPanel .mi:nth-child(6)');await page.waitForFunction(()=>window.__exportedBlob,{timeout:20000});
  const bounce=await page.evaluate(async()=>{const decoded=await actx.decodeAudioData(await __exportedBlob.arrayBuffer()),a=decoded.getChannelData(0);let s=0;for(let i=44100*2;i<44100*3;i++)s+=a[i]*a[i];return {name:__exportedName,rms:Math.sqrt(s/44100)}});
  assert(bounce.name.endsWith('.wav')&&bounce.rms>.02,'actual WAV export truncated the clip');
  // Playlist ruler drags must no longer create loop selections; clicks seek.
  // Previously saved song loops must still play correctly.
  const ruler=await page.$eval('.plHead',e=>{const r=e.getBoundingClientRect(),track=e.querySelector('div').getBoundingClientRect(),cell=parseFloat(getComputedStyle(document.querySelector('#playlistView')).getPropertyValue('--plCell'))||36;return {x:r.x+track.width,y:r.y+r.height/2,cell}});
  await page.mouse.move(ruler.x+ruler.cell*1,ruler.y);await page.mouse.down();await page.mouse.move(ruler.x+ruler.cell*2,ruler.y,{steps:8});await page.mouse.up();await wait(100);
  assert(!(await page.evaluate(()=>state.loopSel)),'ruler drag created a loop');
  await page.mouse.click(ruler.x+ruler.cell*1,ruler.y);await wait(100);
  assert(Math.abs(await page.evaluate(()=>state.playhead)-4)<.2,'ruler click did not seek');
  await click('#btnStop');
  await page.evaluate(()=>__restorePlaylist({loopSel:true,loopStart:4,loopEnd:8}));
  const loop=await page.evaluate(()=>({on:state.loopSel,start:state.loopStart,end:state.loopEnd}));
  await click('#btnPlay');await wait(2300);a=await audio();assert(a.playing&&a.rms>.02,'audio failed after song loop boundary');
  starts=await page.evaluate(()=>__audioStarts.filter(x=>!x.offline));assert(starts.length>=6,'loop did not reschedule source');
  for(const s of starts.slice(4))assert(Math.abs(s.offset-loop.start*60/info.bpm)<.08,'loop source did not seek into clip');
  assert(Math.abs(starts[4].stop-starts[5].when)<.005,'song loop sources overlap or have a gap');
  await click('#btnStop');
  // Clear loop with a real right click on the ruler.
  await page.mouse.click(ruler.x+ruler.cell*1.5,ruler.y,{button:'right'});await wait(100);assert(!(await page.evaluate(()=>state.loopSel)));
  // Adjust the audio properties and test rate, trim and reverse offsets, both
  // when seeking and during offline rendering.
  await click('.advClip.audio');
  async function range(sel,part){const e=await page.$(sel),r=await e.boundingBox();assert(r,sel);await page.mouse.click(r.x+7+(r.width-14)*part,r.y+r.height/2);await wait(80)}
  await range('#advAudioDetail [data-k="trimStart"]',.27);await range('#advAudioDetail [data-k="trimEnd"]',.74);await range('#advAudioDetail [data-k="rate"]',.47);
  await click('#advAudioDetail [data-k="reverse"]');
  const cfg=await page.evaluate(()=>{const c=__advancedPlaylist.audio[0];return {trimStart:c.trimStart,trimEnd:c.trimEnd,rate:c.rate,reverse:c.reverse,loop:c.loop}});
  assert(cfg.trimStart>.1&&cfg.trimEnd<.9&&cfg.rate>1&&cfg.reverse&&cfg.loop,JSON.stringify(cfg));
  await seek(.25);await click('#btnPlay');await wait(250);a=await audio();assert(a.rms>.02,'trimmed/reversed seek silent');
  starts=await page.evaluate(()=>__audioStarts.filter(x=>!x.offline));const last=starts.at(-1),span=(cfg.trimEnd-cfg.trimStart)*4,expected=4*(1-cfg.trimEnd)+((info.total*.25*60/info.bpm*cfg.rate)%span);
  assert(Math.abs(last.offset-expected)<.1,`reverse/rate offset ${last.offset} expected ${expected}`);await click('#btnStop');
  // Offline render beginning mid-clip must use the same computed offset.
  const offline=await page.evaluate(async()=>{const c=new OfflineAudioContext(1,44100,44100);__schedulePlaylistAudio(c,c.destination,3,5,60/state.bpm,true);const b=await c.startRendering(),a=b.getChannelData(0);return Math.sqrt(a.slice(2000,18000).reduce((s,x)=>s+x*x,0)/16000)});
  assert(offline>.02,'offline mid-clip render silent');
  const os=await page.evaluate(()=>__audioStarts.filter(x=>x.offline).at(-1));const offlineExpected=4*(1-cfg.trimEnd)+((3*60/info.bpm*cfg.rate)%span);assert(Math.abs(os.offset-offlineExpected)<.1,'offline offset mismatch');
  // One-shot with trim end: the portion after the trimmed region is silent.
  await click('#advAudioDetail [data-k="loop"]');
  const oneShot=await page.evaluate(async()=>{const c=new OfflineAudioContext(1,44100*3,44100);__schedulePlaylistAudio(c,c.destination,0,8,60/state.bpm,true);const b=await c.startRendering(),a=b.getChannelData(0);function rms(i,j){let z=0;for(let n=i;n<j;n++)z+=a[n]*a[n];return Math.sqrt(z/(j-i))}return {early:rms(2000,10000),late:rms(44100*2,44100*2+12000)}});
  assert(oneShot.early>.02&&oneShot.late<.0001,'one-shot did not stop at trim end: '+JSON.stringify(oneShot));
  // A clip starting later on the timeline must be queued once at its own start.
  const clip=await page.$('.advClip.audio'),r=await clip.boundingBox();await page.mouse.move(r.x+r.width*.5,r.y+r.height*.5);await page.mouse.down();await page.mouse.move(r.x+r.width*.5+ruler.cell,r.y+r.height*.5,{steps:8});await page.mouse.up();await wait(100);
  const later=await page.evaluate(()=>__advancedPlaylist.audio[0].bar);assert(Math.abs(later-1)<.05,'clip drag failed: '+later);
  const before=await page.evaluate(()=>__audioStarts.length);await click('#btnPlay');await wait(700);assert.equal(await page.evaluate(()=>__audioStarts.length),before,'late clip triggered too early');
  await wait(1500);a=await audio();assert(a.rms>.02,'late clip did not start');const laterStarts=await page.evaluate(()=>__audioStarts.filter(x=>!x.offline));assert.equal(laterStarts.length,starts.length+1,'late clip duplicated');await click('#btnStop');
  assert.deepEqual(errors,[]);console.log('Playlist audio: full-length playback, mouse seek/pause, loops, trim/reverse/rate, late clip, one-shot and WAV export passed');
 }finally{await context.close();await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
