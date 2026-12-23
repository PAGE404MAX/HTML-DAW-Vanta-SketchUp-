(function(){
const A=window.__advancedPlaylist={audio:[],automation:[],appearance:'accent',fill:'detail',customColor:'#00e5ff'};
const ambient=window.__ambient={enabled:false,mode:'aesthetic',level:.12,sensitivity:.6,space:.35,tone:2800,duck:.35,mute:false};
const buffers=new Map(), decodedAudio=new Map(), wavePeaks=new WeakMap(), reversedBuffers=new WeakMap(), assets=new Map(), chainRefs=[],fxNodes=new WeakMap(),sidechainDetectors=new WeakMap(),sidechainRoutes=new WeakMap();let audId=0,autoId=0,renderQueued=false,selectedAudio=0,advancedTimelineBeats=null;
const colors={aqua:['#00E5FF','#041318'],accent:['var(--accentTxt2)','var(--panel)'],mono:['#AAB2BD','#080B10'],crimson:['#E11D48','#FFF1F2'],rage:['#FF2D95','#160312'],custom:['#00E5FF','#041318']};
const styleText=`#brandTitle{font-size:8px;letter-spacing:.16em;color:var(--accentTxt2);white-space:nowrap;padding:0 7px;border-right:1px solid var(--line2)}#app button,#app select,#app input[type=number],#app input[type=file],#mainMenu,.dropdown,#synth,#drumBox,#newSeq,#ambientPanel,#playlistView,#mixerView,#channelRackView,#eqCanvas,#miniVis,#rollWrap,#laneWrap{border-radius:4px}#synth,#drumBox,#ambientPanel{border-radius:9px}.advClip{position:absolute;inset:3px 1px 2px;border:1px solid var(--line3);border-radius:5px;overflow:hidden;z-index:4;cursor:grab;box-shadow:0 2px 8px var(--shadow);font:700 7px/1.2 ui-monospace,monospace;touch-action:none}.advClip .advHead{position:absolute;top:0;left:0;right:0;height:15px;padding:2px 4px;z-index:2;display:flex;gap:5px;align-items:center;white-space:nowrap;overflow:hidden}.advClip .advName{overflow:hidden;text-overflow:ellipsis;flex:1}.advClip .advCanvas{position:absolute;left:0;right:0;top:15px;bottom:0;width:100%;height:calc(100% - 15px);pointer-events:none}.advClip.aqua{background:linear-gradient(180deg,#8FF7FF 0%,#00E5FF 45%,#06B6D4 100%);color:#041318;border-color:#06B6D4;box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -1px 0 rgba(4,19,24,.25),0 0 12px rgba(0,229,255,.5),0 2px 8px var(--shadow)}.advClip.accent{background:var(--accentSoft);color:var(--accentTxt2);border-color:var(--red)}.advClip.mono{background:#AAB2BD;color:#080B10;border-color:#7D8794}.advClip.crimson{background:#E11D48;color:#FFF1F2;border-color:#9F1239}.advClip.rage{background:#FF2D95;color:#160312;border-color:#B70068}.advClip.custom{color:#041318;border-color:var(--red)}.advClip.glass{background:linear-gradient(135deg,rgba(255,255,255,.30) 0%,rgba(255,255,255,.10) 38%,rgba(0,229,255,.16) 100%);-webkit-backdrop-filter:blur(10px) saturate(1.5);backdrop-filter:blur(10px) saturate(1.5);border-color:rgba(255,255,255,.48);color:#FFFFFF;text-shadow:0 1px 3px rgba(0,0,0,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -8px 16px rgba(255,255,255,.08),0 4px 18px rgba(0,229,255,.22),0 2px 8px var(--shadow)}.advClip.outline{background:transparent!important;color:var(--hi)!important;box-shadow:inset 0 0 0 1px currentColor}.advClip.detail{box-shadow:0 0 0 1px var(--accentLine),0 2px 8px var(--shadow)}.advClip .resize{position:absolute;right:0;top:0;bottom:0;width:7px;z-index:5;background:currentColor;opacity:.45;cursor:ew-resize}.advTools{display:flex;gap:5px;align-items:center}.advTools button,.advTools select{height:23px;font-size:8px}.advTools input[type=color]{width:27px;height:23px;padding:0;border:0;background:transparent}.advAudioPanel{display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin:5px 0;padding:5px;border:1px solid var(--line2);background:var(--panel);font-size:7px;color:var(--dim)}.advAudioPanel input[type=range]{width:72px}.advAutomation{position:absolute;inset:3px 1px 2px;z-index:5;border:1px solid #FFB84D;border-radius:5px;background:color-mix(in srgb,#FFB84D 15%,transparent);touch-action:none;overflow:hidden}.advAutomation svg{width:100%;height:100%;position:absolute;inset:0}.advAutomation .autoLabel{position:absolute;z-index:2;left:4px;top:2px;font:700 7px ui-monospace,monospace;color:#FFE0A3}.advAutomation circle{fill:#fff;stroke:#FFB84D;stroke-width:1.5;cursor:ns-resize}.ambWrap{margin:8px 0;padding:9px;border:1px solid var(--line2);background:var(--panel);color:var(--txt);display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.ambWrap .ambTitle{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;color:var(--hi);font-size:9px;letter-spacing:.16em}.ambWrap label{display:flex;flex-direction:column;gap:4px;font-size:7px;color:var(--dim);letter-spacing:.08em}.ambWrap input,.ambWrap select{width:100%;height:22px}.ambWrap .ambWide{grid-column:1/-1}.ambWrap .ambMode{display:flex;gap:5px}.ambWrap button{height:23px;font-size:8px}.advAudioFile{display:none!important}@media(max-width:680px){.ambWrap{grid-template-columns:repeat(2,minmax(0,1fr))}.advAudioPanel input[type=range]{width:58px}.advClip .advHead{font-size:6px}}`;
window.__resetSidechainDetectors=function(ctx,target){const m=sidechainDetectors.get(ctx);if(m)m.delete(target);window.__refreshSidechainRoutes(ctx)};window.__registerSidechainDetector=function(ctx,target,input,analyser){let m=sidechainDetectors.get(ctx);if(!m){m=new Map();sidechainDetectors.set(ctx,m)}let a=m.get(target);if(!a){a=[];m.set(target,a)}if(!a.some(x=>x.input===input))a.push({input,analyser});window.__refreshSidechainRoutes(ctx)};window.__refreshSidechainRoutes=function(onlyCtx){const buses=window.__mixerBusList||[],contexts=onlyCtx?[onlyCtx]:Array.from(new Set(buses.map(b=>b.ctx)));contexts.forEach(ctx=>{const prev=sidechainRoutes.get(ctx)||[];prev.forEach(r=>{try{r.source.meter.disconnect(r.dest)}catch(e){}});const next=[],det=sidechainDetectors.get(ctx)||new Map();buses.filter(b=>b.ctx===ctx).forEach(source=>{const target=+(window.__mixTracks[source.insert]?.sidechainTo||0);if(!target)return;(det.get(target)||[]).forEach(d=>{try{source.meter.connect(d.input);next.push({source,dest:d.input})}catch(e){}})});sidechainRoutes.set(ctx,next)})};window.__cleanupSidechainContext=ctx=>{sidechainDetectors.delete(ctx);sidechainRoutes.delete(ctx);(window.__mixTracks||[]).forEach(t=>(t.slots||[]).forEach(sl=>{if(!sl)return;const m=fxNodes.get(sl);if(m&&sl._nodes===m.get(ctx)){const liveNodes=actx&&m.get(actx);if(liveNodes)sl._nodes=liveNodes;else delete sl._nodes}if(m)m.delete(ctx)}))};function analyzerRms(an){if(!an)return 0;const a=new Uint8Array(an.fftSize||512);an.getByteTimeDomainData(a);let s=0;for(let i=0;i<a.length;i++){const v=(a[i]-128)/128;s+=v*v}return Math.sqrt(s/a.length)}
function addCss(){if(document.getElementById('advancedPlaylistCss'))return;const s=document.createElement('style');s.id='advancedPlaylistCss';s.textContent=styleText;document.head.appendChild(s)}
function barAt(){return Math.max(0,Math.floor((state.playing?currentPlayhead():state.playhead)/4))}
function safeTrack(t){return Math.max(0,Math.min(15,t|0))}
function asDataURL(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}
async function decodeAsset(data,id){if(!data)return null;let b=buffers.get(id);if(b)return b;let pending=decodedAudio.get(data);if(!pending){pending=(async()=>{const raw=await (await fetch(data)).arrayBuffer();return await (actx||ac()).decodeAudioData(raw)})();decodedAudio.set(data,pending);pending.catch(()=>{if(decodedAudio.get(data)===pending)decodedAudio.delete(data)})}b=await pending;buffers.set(id,b);return b}
// A shared asset is decoded and measured once, including both stereo channels.
// Duplicates, undo and project reload can then reuse the same compact peaks.
function peaks(buffer,n=400){
 if(n===400&&wavePeaks.has(buffer))return wavePeaks.get(buffer);
 const work=(async()=>{const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i)),p=[],step=Math.max(1,Math.ceil(buffer.length/n));let budget=0;
  for(let i=0;i<buffer.length;i+=step){let v=0,end=Math.min(i+step,buffer.length);for(let j=i;j<end;j++){for(const d of channels)v=Math.max(v,Math.abs(d[j]));if(++budget>=65536){budget=0;await new Promise(resolve=>setTimeout(resolve,0))}}p.push(v)}return p})();
 if(n===400)wavePeaks.set(buffer,work);return work;
}
async function addAudio(file,track,bar){if(!file)return;try{const data=await asDataURL(file),id=++audId,b=await decodeAsset(data,id),wave=await peaks(b);const item={id,name:file.name.replace(/\.[^.]+$/,''),data,type:'audio',track:safeTrack(track),bar:Math.max(0,bar|0),len:Math.max(1,Math.ceil((b.duration/(60/state.bpm))/4)),duration:b.duration,rate:1,gain:1,trimStart:0,trimEnd:1,loop:true,reverse:false,insert:0,style:A.appearance,fill:'detail',color:null,peaks:wave};pushHistory('audio clip');A.audio.push(item);assets.set(id,data);commitHistory();renderAdvanced();toast('AUDIO CLIP ADDED');}catch(e){console.error(e);toast('AUDIO DECODE FAILED')}}
function destination(ctx,insert){const out=typeof outNode==='function'?outNode():masterGain;if(insert&&window.__mixerOutput)return window.__mixerOutput(ctx,insert,out);return out}
// Schedule one audio source for the actual clip/transport intersection, not
// just the scheduler's short look-ahead window. offsetSec is measured from
// the beginning of the clip on the timeline (before applying playback rate).
function scheduleAudio(ctx,cl,baseOut,atTime,durationSec,offsetSec){
  const b=buffers.get(cl.id);if(!b)return null;
  try{
    const rate=Math.max(.125,Math.min(4,cl.rate||1));
    const minSpan=Math.min(.01,b.duration);
    let lo=Math.max(0,Math.min(b.duration-minSpan,(cl.trimStart||0)*b.duration));
    let hi=Math.max(lo+minSpan,Math.min(b.duration,(cl.trimEnd==null?1:cl.trimEnd)*b.duration));
    let buffer=b;
    if(cl.reverse){
      buffer=reversedBuffers.get(b);
      if(!buffer){
        buffer=ctx.createBuffer(b.numberOfChannels,b.length,b.sampleRate);
        for(let c=0;c<b.numberOfChannels;c++){const a=b.getChannelData(c),d=buffer.getChannelData(c);for(let i=0;i<a.length;i++)d[i]=a[a.length-1-i]}
        reversedBuffers.set(b,buffer);
      }
      const start=b.duration-hi;hi=b.duration-lo;lo=start;
    }
    // If a live scheduling callback runs late, advance the sample position
    // rather than moving the clip's end beyond its intended timeline boundary.
    const late=Math.max(0,ctx.currentTime-atTime),t=Math.max(ctx.currentTime,atTime);
    let dur=durationSec-late;if(dur<=0)return null;
    const span=hi-lo,elapsed=Math.max(0,(+cl.sourceOffset||0)+Math.max(0,offsetSec+late)*rate);
    if(!cl.loop&&elapsed>=span)return null;
    const offset=lo+(cl.loop?elapsed%span:elapsed);
    if(!cl.loop)dur=Math.min(dur,(hi-offset)/rate);
    if(dur<=0)return null;
    const src=ctx.createBufferSource();src.buffer=buffer;src.playbackRate.value=rate;src.loop=!!cl.loop;
    src.loopStart=lo;src.loopEnd=hi;
    const g=ctx.createGain();g.gain.value=cl.gain==null?1:cl.gain;
    const p=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();
    src.connect(g);g.connect(p);p.connect(cl.insert?window.__mixerOutput(ctx,cl.insert,baseOut):baseOut);
    src.start(t,offset);src.stop(t+dur);src.stopAt=t+dur;
    src._playlistAudioId=cl.id;
    src.stopNow=tt=>{try{src.stop(tt==null?ctx.currentTime:tt)}catch(e){}};
    src.onended=()=>{try{src.disconnect();g.disconnect();p.disconnect()}catch(e){}};
    return src;
  }catch(e){console.warn('audio clip scheduling',e);return null}
}
window.__schedulePlaylistAudio=function(ctx,out,renderStart,renderEnd,spb,offline){
  const tracks=window.__playlistTrackFlags||[],any=tracks.some(x=>x.solo);
  // Live windows determine *which* clip starts to enqueue, but a source must
  // play through its clip end (or the song loop end), not the window end.
  const rangeEnd=offline?renderEnd:(state.loopSel?state.loopEnd:totalBeats());
  const windowEnd=Math.min(renderEnd,rangeEnd);
  const cycleStart=!offline&&typeof seq!=='undefined'&&Math.abs(renderStart-seq.startBeat)<1e-7;
  A.audio.forEach(cl=>{
    const f=tracks[cl.track]||{};if(f.mute||(any&&!f.solo))return;
    const start=cl.bar*4,end=start+cl.len*4;
    if(end<=renderStart||start>=windowEnd)return;
    // On seek/start and every song-loop restart, also start clips already in
    // progress at the corresponding sample offset. Subsequent ticks only
    // schedule newly reached clip starts, avoiding duplicate sources.
    if(!offline&&start<renderStart-1e-7&&!cycleStart)return;
    const startBeat=Math.max(start,renderStart),endBeat=Math.min(end,rangeEnd);
    if(endBeat<=startBeat)return;
    const t=offline?Math.max(0,(startBeat-renderStart)*spb):beatToTime(startBeat,ctx);
    const src=scheduleAudio(ctx,cl,out,t,(endBeat-startBeat)*spb,(startBeat-start)*spb);
    if(!offline&&src&&typeof seq!=='undefined')seq.voices.push(src);
  });
};
// Update only edited audio sources; do not interrupt synths, effects or the
// transport. Clips already queued in the look-ahead window are re-queued too.
function refreshEditedAudio(ids){
 if(!state.playing||state.transportMode!=='song'||typeof seq==='undefined')return;
 const ctx=ac(),now=ctx.currentTime;
 seq.voices=seq.voices.filter(v=>{if(ids.includes(v._playlistAudioId)){v.stopNow(now);return false}return true});
 const pos=currentPlayhead(),horizon=seq.scheduledTo,rangeEnd=state.loopSel?state.loopEnd:totalBeats(),tracks=window.__playlistTrackFlags||[],solo=tracks.some(t=>t.solo);
 A.audio.forEach(cl=>{
  if(!ids.includes(cl.id))return;
  const f=tracks[cl.track]||{};if(f.mute||(solo&&!f.solo))return;
  const start=cl.bar*4,end=Math.min(start+cl.len*4,rangeEnd);
  if(end<=pos||start>=horizon)return;
  const at=Math.max(pos,start),spb=60/state.bpm;
  const v=scheduleAudio(ctx,cl,outNode(),Math.max(now,beatToTime(at,ctx)),(end-at)*spb,(at-start)*spb);
  if(v)seq.voices.push(v);
 });
}
function makeImpulse(ctx,seconds,decay){const len=Math.max(1,Math.floor(ctx.sampleRate*seconds)),b=ctx.createBuffer(2,len,ctx.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,decay)}return b}
function waveshaperCurve(amount,bit){const n=1024,c=new Float32Array(n);for(let i=0;i<n;i++){let x=i*2/(n-1)-1;if(bit){const q=Math.max(2,Math.round(8+bit*120));x=Math.round(x*q)/q}c[i]=Math.tanh(x*(1+amount*16))}return c}
function waveshaper(ctx,amount,bit){const w=ctx.createWaveShaper();w.curve=waveshaperCurve(amount,bit);w.oversample='2x';return w}
// Independent Vanta transfer curves; shared by live and offline graphs.
function colorFxCurve(kind,threshold){
 const size=4096,curve=new Float32Array(size),t=Math.max(.1,Math.min(.95,threshold));
 for(let i=0;i<size;i++){const x=i*2/(size-1)-1,a=Math.abs(x);let y;
  if(kind==='VANTA FUSE')y=Math.tanh(x*2.4)/Math.tanh(2.4);
  else y=Math.sign(x)*(a<=t?a:t+(1-t)*Math.tanh((a-t)/(1-t)));
  curve[i]=y;
 }return curve;
}
function colorFxValues(kind,p){
 const val=(key,fallback)=>Number.isFinite(+p[key])?Math.max(0,Math.min(1,+p[key])):fallback;
 const d=val('drive',kind==='VANTA FUSE'?.28:.18),mix=val('mix',1),output=val('output',.5);
 return {drive:1+d*(kind==='VANTA FUSE'?15:7),mix,output:output*2,
  threshold:.1+val('threshold',.62)*.85,tone:400*Math.pow(50,val('tone',.9))};
}
function buildColorFx(ctx,prev,next,sl,kind){
 const v=colorFxValues(kind,sl.params),drive=ctx.createGain(),shaper=ctx.createWaveShaper(),tone=kind==='VANTA FUSE'?ctx.createBiquadFilter():null,wet=ctx.createGain(),dry=ctx.createGain(),out=ctx.createGain();
 drive.gain.value=v.drive;shaper.curve=colorFxCurve(kind,v.threshold);shaper.oversample='2x';if(tone){tone.type='lowpass';tone.frequency.value=v.tone;tone.Q.value=.707}
 wet.gain.value=v.mix;dry.gain.value=1-v.mix;out.gain.value=v.output;
 prev.connect(drive);drive.connect(shaper);if(tone){shaper.connect(tone);tone.connect(wet)}else shaper.connect(wet);wet.connect(out);prev.connect(dry);dry.connect(out);out.connect(next);
 rememberFxNodes(sl,ctx,{drive,shaper,tone,wet,dry,out});
}
function rememberFxNodes(slot,ctx,nodes){let m=fxNodes.get(slot);if(!m){m=new WeakMap();fxNodes.set(slot,m)}m.set(ctx,nodes);slot._nodes=nodes}
// Mixer controls store normalized values; absent keys retain legacy sound.
function fxUnit(p,key,fallback){const n=Number(p[key]);return p[key]==null||!Number.isFinite(n)?fallback:Math.max(0,Math.min(1,n))}
function updateModernMixerFx(fx,p,n,ctx){if(!n||!ctx)return;const t=ctx.currentTime,apply=(param,value)=>{if(param)param.setTargetAtTime(value,t,.015)};
 if(fx==='CHORUS'){apply(n.wet&&n.wet.gain,fxUnit(p,'chorusMix',.7));apply(n.lfo&&n.lfo.frequency,.05+fxUnit(p,'chorusRate',.09)*4.95);apply(n.depth&&n.depth.gain,fxUnit(p,'chorusDepth',0)*.012)}
 if(fx==='PHASER'){const f=100+fxUnit(p,'phaserFreq',(650-100)/7900)*7900,m=fxUnit(p,'phaserMix',1);apply(n.filter&&n.filter.frequency,f);apply(n.dry&&n.dry.gain,1-m);apply(n.wet&&n.wet.gain,m);apply(n.lfo&&n.lfo.frequency,.05+fxUnit(p,'phaserRate',.09)*4.95);apply(n.depth&&n.depth.gain,Math.min(f-20,3000)*fxUnit(p,'phaserDepth',0))}
 if(fx==='COMPRESSOR'){const c=n.compressor;if(!c)return;apply(c.threshold,-60+60*fxUnit(p,'compThreshold',2/3));apply(c.ratio,1+19*fxUnit(p,'compRatio',3/19));apply(c.knee,40*fxUnit(p,'compKnee',.75));apply(c.attack,fxUnit(p,'compAttack',.003));apply(c.release,fxUnit(p,'compRelease',.25))}
}
// Vanta Gross: a 16-step time-offset envelope and independent volume envelope.
// New slots use this engine; old projects retain their original DSP until upgraded.
function grossValues(p,key,fallback){const a=p[key];return Array.from({length:16},(_,i)=>Array.isArray(a)&&Number.isFinite(+a[i])?Math.max(0,Math.min(1,+a[i])):fallback)}
function buildGross(ctx,prev,next,sl,p){const delay=ctx.createDelay(4),envelope=ctx.createGain(),wet=ctx.createGain(),dry=ctx.createGain(),mix=fxUnit(p,'mix',1);delay.delayTime.value=0;envelope.gain.value=1;wet.gain.value=mix;dry.gain.value=1-mix;prev.connect(delay);delay.connect(envelope);envelope.connect(wet);wet.connect(next);prev.connect(dry);dry.connect(next);const nodes={delay,envelope,wet,dry};rememberFxNodes(sl,ctx,nodes);return nodes}
function scheduleGrossRange(ctx,from,to,spb,clock){
 if(!(to>from)||!Number.isFinite(clock)||!Number.isFinite(spb)||spb<=0)return;
 const now=ctx.currentTime;if(clock<now){from+=(now-clock)/spb;clock=now}if(!(to>from))return;
 (window.__mixTracks||[]).forEach(track=>(track.slots||[]).forEach(sl=>{
  if(!sl||!sl.on||sl.fx!=='VANTA GROSS'||sl.params?.grossVersion!==1)return;
  const map=fxNodes.get(sl),n=map&&map.get(ctx);if(!n||!n.delay||!n.envelope)return;
  const times=grossValues(sl.params,'grossTime',0),levels=grossValues(sl.params,'grossVolume',1),dp=n.delay.delayTime,gp=n.envelope.gain;
  dp.cancelScheduledValues(clock);gp.cancelScheduledValues(clock);
  const first=Math.floor(from*4+1e-8),last=Math.ceil(to*4-1e-8);
  for(let step=first;step<last&&step-first<100000;step++){
   const a=Math.max(from,step/4),b=Math.min(to,(step+1)/4);if(b<=a)continue;
   const index=((step%16)+16)%16,next=(index+1)%16,at=clock+(a-from)*spb,end=clock+(b-from)*spb;
   const startFrac=a*4-step,endFrac=b*4-step,scale=Math.min(4,4*spb),start=(times[index]+(times[next]-times[index])*startFrac)*scale,finish=(times[index]+(times[next]-times[index])*endFrac)*scale;
   dp.setValueAtTime(Math.max(0,Math.min(4,start)),at);dp.linearRampToValueAtTime(Math.max(0,Math.min(4,finish)),end);
   gp.setTargetAtTime(levels[index],at,.003);
  }
 }))
}
window.__scheduleGrossRange=scheduleGrossRange;
// When transport is stopped, keep live keyboard audition responsive as well.
setInterval(()=>{if(typeof actx==='undefined'||!actx||actx.state!=='running'||state.playing)return;const spb=60/(state.bpm||120),beat=actx.currentTime/spb;scheduleGrossRange(actx,beat,beat+.25/spb,spb,actx.currentTime)},120);
function mixerAmount(p,fallback){return p.amountV2===1?fxUnit(p,'amount',fallback):(p.amount||fallback)}
function reverbValue(p,key,fallback){const flag=key==='space'?'revSpaceV1':key==='damp'?'revDampV1':'revPreV1';return p[flag]===1?Math.min(key==='preDelay'?.22:1,Math.max(0,Number.isFinite(+p[key])&&p[key]!=null?+p[key]:fallback)):(p[key]||fallback)}
function insertEqGain(p){return p.eqVersion===2?(p.amount==null?0:(p.amount-.5)*18):(p.amount?((p.amount-.5)*18):0)}
function buildEffectChain(ctx,input,output,track,index){try{input.disconnect()}catch(e){}if(window.__resetSidechainDetectors)window.__resetSidechainDetectors(ctx,index);let prev=input;const ownedSources=[],ownedFeedback=[],ownedGross=[],slots=track.slots||[];slots.forEach((sl,i)=>{if(!sl||!sl.fx||!sl.on)return;const p=sl.params||(sl.params=(sl.fx==='VANTA FUSE'||sl.fx==='VANTA SOFT CLIP'?{}:{mix:.35,amount:.4,depth:.55,rate:.5}));let next=ctx.createGain(),fx=sl.fx,node=null;
if(fx==='VANTA FUSE'||fx==='VANTA SOFT CLIP'){buildColorFx(ctx,prev,next,sl,fx)}
else if(fx==='VANTA LAGGIFY'){const ws=waveshaper(ctx,p.amount||.35,.5),d=ctx.createDelay(1);d.delayTime.value=Math.max(.02,Math.min(.8,p.time||.18));const wet=ctx.createGain();wet.gain.value=p.mix==null?.32:p.mix;rememberFxNodes(sl,ctx,{wet,delay:d,shaper:ws});prev.connect(ws);ws.connect(d);d.connect(wet);wet.connect(next);prev.connect(next)}
else if(fx==='VANTA SIDECHAIN'){node=ctx.createGain();const detector=ctx.createAnalyser(),sideInput=sl.params&&sl.params.low?ctx.createBiquadFilter():ctx.createGain(),silent=ctx.createGain();detector.fftSize=512;if(sideInput.type) {sideInput.type='lowpass';sideInput.frequency.value=180}silent.gain.value=0;sideInput.connect(detector);detector.connect(silent);silent.connect(ctx.destination);rememberFxNodes(sl,ctx,{pump:node.gain,detector,sideInput});if(window.__registerSidechainDetector)window.__registerSidechainDetector(ctx,index,sideInput,detector);prev.connect(node);node.connect(next);const a=node.gain,spb=60/(state.bpm||120),depth=Math.max(0,Math.min(.95,p.depth==null?.55:p.depth)),atk=Math.max(.005,p.attack||.025),rel=Math.max(.02,p.release||.24),period=Math.max(.125,(p.sideRateV1===1&&p.rate===0?0:(p.rate||.5))*spb*4),OC=window.OfflineAudioContext||window.webkitOfflineAudioContext,end=OC&&ctx instanceof OC?ctx.length/ctx.sampleRate:ctx.currentTime+30;if(p.mode!=='audio')for(let t=ctx.currentTime;t<end;t+=period){a.setValueAtTime(1-depth,t);a.linearRampToValueAtTime(1,t+atk);a.setValueAtTime(1,t+Math.max(atk,period-rel));a.linearRampToValueAtTime(1-depth,t+period)}}
else if(fx==='VANTA CLIP'){node=waveshaper(ctx,mixerAmount(p,.5),false);rememberFxNodes(sl,ctx,{shaper:node});prev.connect(node);node.connect(next)}
else if(fx==='VANTA GROSS'&&p.grossVersion===1){ownedGross.push(buildGross(ctx,prev,next,sl,p))}
else if(fx==='VANTA GROSS'){node=ctx.createGain();prev.connect(node);node.connect(next);const a=node.gain,spb=60/(state.bpm||120),period=spb/4,OC=window.OfflineAudioContext||window.webkitOfflineAudioContext,end=OC&&ctx instanceof OC?ctx.length/ctx.sampleRate:ctx.currentTime+30;for(let t=ctx.currentTime;t<end;t+=period*16){for(let k=0;k<16;k++){const val=(k%4===3||k%7===6)?0.12:1;a.setValueAtTime(val,t+k*period);a.setValueAtTime(val,t+(k+1)*period-.005)}}}
else if(fx==='VANTA GOODIZER'){const mode={A:.75,B:1,C:1.3,D:1.7}[p.mode||'A']||1;node=ctx.createDynamicsCompressor();node.threshold.value=-26+mixerAmount(p,.5)*10;node.ratio.value=4+mixerAmount(p,.5)*10*mode;node.knee.value=10;prev.connect(node);const ws=waveshaper(ctx,Math.min(1,mixerAmount(p,.4)*mode),false);rememberFxNodes(sl,ctx,{compressor:node,shaper:ws});node.connect(ws);ws.connect(next)}
else if(fx==='VANTA REVERB 2'||fx==='REVERB'){const pre=ctx.createDelay(.25),conv=ctx.createConvolver(),damp=ctx.createBiquadFilter(),wet=ctx.createGain(),dry=ctx.createGain();pre.delayTime.value=Math.max(0,Math.min(.22,reverbValue(p,'preDelay',.025)));conv.buffer=makeImpulse(ctx,.4+(p.time||.3)*2+reverbValue(p,'space',.4)*1.5,1.1+reverbValue(p,'damp',.3)*2);damp.type='lowpass';damp.frequency.value=1600+(1-reverbValue(p,'damp',.3))*15000;wet.gain.value=p.mix==null?.3:p.mix;dry.gain.value=p.dry==null?.75:p.dry;rememberFxNodes(sl,ctx,{wet,dry,pre,damp});prev.connect(pre);pre.connect(conv);conv.connect(damp);damp.connect(wet);wet.connect(next);prev.connect(dry);dry.connect(next)}
else if(fx==='VANTA FACE CAM'){prev.connect(next)} // visual-only: no camera or audio processing in the graph
else if(fx==='VANTA VISUALIZER'){node=ctx.createAnalyser();node.fftSize=512;prev.connect(node);node.connect(next);window.__visualizerInsert=window.__visualizerInsert||{};window.__visualizerInsert[index]=node}
else if(fx==='PARAMETRIC EQ'){node=ctx.createBiquadFilter();node.type='peaking';node.frequency.value=p.freq==null?1000:20+Math.max(0,Math.min(1,p.freq))*19980;node.Q.value=p.q==null?1:(20+Math.max(0,Math.min(1,p.q))*1180)/100;node.gain.value=insertEqGain(p);rememberFxNodes(sl,ctx,{filter:node});prev.connect(node);node.connect(next)}
else if(fx==='DISTORTION'){node=waveshaper(ctx,mixerAmount(p,.4),false);rememberFxNodes(sl,ctx,{shaper:node});prev.connect(node);node.connect(next)}
else if(fx==='CHORUS'){const d=ctx.createDelay(.05),wet=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain();d.delayTime.value=.018;wet.gain.value=fxUnit(p,'chorusMix',.7);lfo.frequency.value=.05+fxUnit(p,'chorusRate',.09)*4.95;depth.gain.value=fxUnit(p,'chorusDepth',0)*.012;lfo.connect(depth);depth.connect(d.delayTime);lfo.start();ownedSources.push(lfo);prev.connect(d);d.connect(wet);wet.connect(next);prev.connect(next);rememberFxNodes(sl,ctx,{wet,delay:d,lfo,depth})}
else if(fx==='PHASER'){node=ctx.createBiquadFilter();node.type='allpass';const freq=100+fxUnit(p,'phaserFreq',(650-100)/7900)*7900,mix=fxUnit(p,'phaserMix',1),wet=ctx.createGain(),dry=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain();node.frequency.value=freq;wet.gain.value=mix;dry.gain.value=1-mix;lfo.frequency.value=.05+fxUnit(p,'phaserRate',.09)*4.95;depth.gain.value=Math.min(freq-20,3000)*fxUnit(p,'phaserDepth',0);lfo.connect(depth);depth.connect(node.frequency);lfo.start();ownedSources.push(lfo);prev.connect(node);node.connect(wet);wet.connect(next);prev.connect(dry);dry.connect(next);rememberFxNodes(sl,ctx,{filter:node,wet,dry,lfo,depth})}
else if(fx==='DELAY'){const d=ctx.createDelay(2),wet=ctx.createGain(),feedback=ctx.createGain();d.delayTime.value=p.time==null?.28:p.time;wet.gain.value=p.mix==null?.28:p.mix;feedback.gain.value=.9*fxUnit(p,'delayFeedback',0);rememberFxNodes(sl,ctx,{wet,delay:d,feedback});prev.connect(d);d.connect(wet);wet.connect(next);d.connect(feedback);feedback.connect(d);ownedFeedback.push(feedback);prev.connect(next)}
else if(fx==='COMPRESSOR'){node=ctx.createDynamicsCompressor();node.threshold.value=-60+60*fxUnit(p,'compThreshold',2/3);node.ratio.value=1+19*fxUnit(p,'compRatio',3/19);node.knee.value=40*fxUnit(p,'compKnee',.75);node.attack.value=fxUnit(p,'compAttack',.003);node.release.value=fxUnit(p,'compRelease',.25);prev.connect(node);node.connect(next);rememberFxNodes(sl,ctx,{compressor:node})}else{prev.connect(next)}prev=next});prev.connect(output);const ref={ctx,input,output,track,index,sources:ownedSources,feedback:ownedFeedback,gross:ownedGross},OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!(OC&&ctx instanceof OC))chainRefs.push(ref);return ref}
window.__mixerEffectChain=(ctx,input,output,track,index)=>buildEffectChain(ctx,input,output,track,index);
window.__rebuildMixerEffects=function(){chainRefs.splice(0).forEach(r=>{(r.sources||[]).forEach(source=>{try{source.stop();source.disconnect()}catch(e){}});(r.feedback||[]).forEach(node=>{try{node.disconnect()}catch(e){}});(r.gross||[]).forEach(nodes=>{['delay','envelope','wet','dry'].forEach(key=>{try{nodes[key].disconnect()}catch(e){}})});try{r.input.disconnect()}catch(e){}buildEffectChain(r.ctx,r.input,r.output,r.track,r.index)});if(window.__refreshSidechainRoutes)window.__refreshSidechainRoutes()};
// New instrument clips follow their layer ID, not an index that can move when layers are edited.
function autoLayerIndex(cl){return cl.layerId ? state.layers.findIndex(L=>L.id===cl.layerId) : (cl.target|0)}
function instrumentAutoTarget(cl){const i=autoLayerIndex(cl),L=state.layers[i];if(!L||!L.patch)return null;
 if(cl.param==='chipCutoff'&&L.patch.engine!=='chipbox')return null;
 if(cl.param==='samplerCutoff'&&L.patch.engine!=='sampler')return null;
 if(cl.param==='chipFmDepth'&&(L.patch.engine!=='chipbox'||!L.patch.chipbox||L.patch.chipbox.type!=='fm'))return null;
 return {index:i,layer:L};}
function autoInstrumentValue(cl,v){v=Math.max(0,Math.min(1,v));return cl.param==='chipCutoff'?100+v*19900:cl.param==='samplerCutoff'?20+v*19980:v*8;}
function applyAutoAt(beat){const tracks=window.__mixTracks||[],flags=window.__playlistTrackFlags||[];A.automation.forEach(cl=>{const start=cl.bar*4,len=cl.len*4;if(beat<start||beat>start+len)return;const x=(beat-start)/len,pts=cl.points||[];if(!pts.length)return;let a=pts[0],b=pts[pts.length-1];for(let i=1;i<pts.length;i++)if(x<=pts[i].x){a=pts[i-1];b=pts[i];break}const q=b.x===a.x?0:(x-a.x)/(b.x-a.x),v=a.y+(b.y-a.y)*Math.max(0,Math.min(1,q));if(cl.param==='mixerVol'){const t=tracks[cl.target|0];if(t){t.vol=Math.max(0,Math.min(2,v*2));if(cl.target===0){state.master=t.vol;if(window.__setMixerMaster)window.__setMixerMaster(t.vol)}if(window.__refreshMixNodes)window.__refreshMixNodes()}}else if(cl.param==='mixerPan'){const t=tracks[cl.target|0];if(t){t.pan=(v*2-1)*100;if(cl.target===0&&masterPanner&&masterPanner.pan)masterPanner.pan.setTargetAtTime(t.pan/100,masterPanner.context.currentTime,.015);if(window.__refreshMixNodes)window.__refreshMixNodes()}}else if(cl.param==='filter'||cl.param==='filterCutoff'){const li=cl.target==null?state.active:cl.target,L=state.layers[li],hz=cl.param==='filterCutoff'?cutoffFromSlider(v):200+v*17800;if(L&&L.patch.filter)L.patch.filter.cutoff=hz;if(L&&L.patch.sampler)L.patch.sampler.cutoff=hz;(seq.voices||[]).forEach(voice=>{if(voice.layerIndex===li&&voice.filt)voice.filt.frequency.setTargetAtTime(hz,voice.ctx.currentTime,.025)});Object.values(live.voices||{}).forEach(voice=>{if(voice.layerIndex===li&&voice.filt)voice.filt.frequency.setTargetAtTime(hz,voice.ctx.currentTime,.025)})}else if(cl.param==='chipCutoff'||cl.param==='samplerCutoff'||cl.param==='chipFmDepth'){const hit=instrumentAutoTarget(cl);if(!hit)return;const L=hit.layer,value=autoInstrumentValue(cl,v);if(cl.param==='chipCutoff')L.patch.filter.cutoff=value;else if(cl.param==='samplerCutoff'){if(!L.patch.sampler)return;L.patch.sampler.cutoff=value}else L.patch.chipbox.depth=value;
 const voices=(seq.voices||[]).concat(Object.values(live.voices||{}));voices.forEach(voice=>{if(voice.patch ? voice.patch!==L.patch : voice.layerIndex!==hit.index)return;const param=cl.param==='chipFmDepth'?voice.chipFmDepth:voice.filt&&voice.filt.frequency;if(param)param.setTargetAtTime(value,voice.ctx.currentTime,.025)})
 }else if(cl.param==='lagMix'||cl.param==='sideDepth'){const t=tracks[cl.target|0],sl=t&&t.slots.find(s=>s.fx===(cl.param==='lagMix'?'VANTA LAGGIFY':'VANTA SIDECHAIN'));if(sl){sl.params=sl.params||{};sl.params[cl.param==='lagMix'?'mix':'depth']=v;if(cl.param==='lagMix'&&sl._nodes&&sl._nodes.wet)sl._nodes.wet.gain.setTargetAtTime(v,sl._nodes.wet.context.currentTime,.015);if(cl.param==='sideDepth'&&sl._nodes&&sl._nodes.pump)sl._nodes.pump.gain.setTargetAtTime(1-v,sl._nodes.pump.context.currentTime,.015)}}else if(cl.param==='fxParam'&&cl.effect){const sp=cl.effect,t=tracks[cl.target|0],sl=effectAutoSlot(cl,t);if(sl&&sl.on&&sl.fx===sp.fx){sl.params=sl.params||{};sl.params[sp.key]=sp.ms?(sp.min+v*(sp.max-sp.min))/1000:v;const ctx=actx,hit=ctx&&effectAutoNode(cl,ctx);if(hit)hit.node.setTargetAtTime(effectAutoValue(sp,v),ctx.currentTime,.015)}}})}
/* A clip targets the exact effect slot and a parameter that has a real-time
   Web Audio parameter. Never create a clip for an unsupported control. */
function effectAutoSupported(fx,key){
 return (fx==='VANTA LAGGIFY'&&(key==='mix'||key==='time'))||
  ((fx==='VANTA REVERB 2'||fx==='REVERB')&&['mix','dry','preDelay','damp'].includes(key))||
  (fx==='DELAY'&&(key==='mix'||key==='time'));
}
function effectAutoSlot(cl,track){const spec=cl.effect,slots=track&&track.slots||[];
 return spec.slotId?slots.find(s=>s&&s.params&&s.params._automationId===spec.slotId):slots[spec.slot];
}
function effectAutoNode(cl,ctx){
 const spec=cl.effect,t=(window.__mixTracks||[])[cl.target|0],sl=effectAutoSlot(cl,t);
 if(!sl||!sl.on||sl.fx!==spec.fx)return null;
 const map=fxNodes.get(sl),n=map&&map.get(ctx);if(!n)return null;
 const node=spec.key==='mix'?n.wet&&n.wet.gain:spec.key==='dry'?n.dry&&n.dry.gain:
  spec.key==='preDelay'?n.pre&&n.pre.delayTime:spec.key==='time'?n.delay&&n.delay.delayTime:
  spec.key==='damp'?n.damp&&n.damp.frequency:spec.key==='depth'?n.pump:null;
 return node?{node,sl}:null;
}
function effectAutoValue(spec,v){const raw=spec.min+v*(spec.max-spec.min);
 const p=spec.ms?raw/1000:v;
 return spec.key==='depth'?1-p:spec.key==='damp'?1600+(1-p)*15000:p;
}
function findAutomationTrack(preferred,bar,len){
 const clips=A.automation.concat(A.audio,window.__playlistClips||[]),flags=window.__playlistTrackFlags||[];
 for(let i=0;i<16;i++){const track=(safeTrack(preferred)+i)%16;if(flags[track]&&flags[track].lock)continue;
  if(!clips.some(c=>c.track===track&&c.bar<bar+len&&c.bar+c.len>bar))return track}
 return -1;
}
function addAutomation(param,target,label,range,barOv,effect){
 const bar=barOv==null?barAt():Math.max(0,Math.floor(+barOv||0)),startValue=range?Math.max(0,Math.min(1,(range.value-range.min)/(range.max-range.min))):.5;
 const track=findAutomationTrack(target<0?0:target,bar,4);if(track<0){toast('NO FREE PLAYLIST TRACK FOR AUTOMATION');return}
 const cl={id:++autoId,type:'automation',track,bar,len:4,target,param,label,points:[{x:0,y:startValue},{x:1,y:startValue}]};
 if(['chipCutoff','samplerCutoff','chipFmDepth'].includes(param)&&state.layers[target])cl.layerId=state.layers[target].id;
 pushHistory('automation clip');
 if(effect){const t=(window.__mixTracks||[])[target],slot=t&&t.slots&&t.slots[effect.slot];if(slot){slot.params=slot.params||{};slot.params._automationId=slot.params._automationId||uid();effect.slotId=slot.params._automationId}cl.effect=effect;}
 A.automation.push(cl);commitHistory();window.__setAppView&&window.__setAppView('playlist');renderAdvanced();if(window.__renderPlPicker)window.__renderPlPicker();toast('AUTOMATION CLIP · '+label);
}
window.__placeAutomationClip=function(id,track,bar){const src=A.automation.find(c=>c.id===+id);if(!src)return;
 pushHistory('place automation clip');const cl=Object.assign({},src,{id:++autoId,track:safeTrack(track),bar:Math.max(0,Math.floor(+bar||0)),sel:false,points:src.points.map(p=>Object.assign({},p))});if(src.effect)cl.effect=Object.assign({},src.effect);A.automation.push(cl);commitHistory();renderAdvanced();toast('AUTOMATION CLIP PLACED')};
window.__placeAudioClip=function(srcId,track,bar){
 const src=A.audio.find(x=>x.id===+srcId);if(!src){toast('SOURCE AUDIO CLIP NOT FOUND');return}
 pushHistory('place audio clip');
 const c=Object.assign({},src,{id:++audId,track:safeTrack(track),bar:Math.max(0,Math.floor(+bar||0)),sel:false});
 A.audio.push(c);assets.set(c.id,c.data);
 commitHistory();renderAdvanced();
 decodeAsset(c.data,c.id).then(async b=>{if(b)c.peaks=await peaks(b);renderAdvanced()}).catch(()=>{});
 toast('AUDIO CLIP PLACED');
};
// Keep the original audio asset and loop range intact. sourceOffset is the
// elapsed source time at the left edge, so looping and reversed clips retain
// their phase across a split and in live/offline scheduling alike.
window.__sliceAudioClip=function(id,cut){
 const cl=A.audio.find(c=>c.id===+id),flags=window.__playlistTrackFlags||[];
 if(!cl)return;
 if(state.playing&&state.transportMode==='song'&&state.loopSel){toast('STOP SONG LOOP TO SLICE AUDIO');return}
 if(flags[cl.track]&&flags[cl.track].lock){toast('TRACK LOCKED');return}
 const min=.01,end=cl.bar+cl.len;
 if(cut<=cl.bar+min||cut>=end-min){toast('SLICE INSIDE THE CLIP');return}
 pushHistory('slice audio clip');
 const right=Object.assign({},cl,{id:++audId,bar:cut,len:end-cut,sel:false,
   sourceOffset:(+cl.sourceOffset||0)+(cut-cl.bar)*4*60/state.bpm*Math.max(.125,Math.min(4,cl.rate||1))});
 cl.len=cut-cl.bar;A.audio.push(right);assets.set(right.id,right.data);
 const b=buffers.get(cl.id);if(b)buffers.set(right.id,b);
 else decodeAsset(right.data,right.id).then(()=>renderAdvanced()).catch(()=>{});
 selectedAudio=right.id;commitHistory();refreshEditedAudio([cl.id,right.id]);renderAdvanced();toast('AUDIO CLIP SLICED');
};
window.__addAutomationClip=addAutomation;window.__scheduleAdvancedAutomation=function(ctx,renderStart,renderEnd,spb,masterOut,masterPan){scheduleGrossRange(ctx,renderStart,renderEnd,spb,0);const tracks=window.__mixTracks||[];A.automation.forEach(cl=>{const st=cl.bar*4,end=st+cl.len*4;if(end<=renderStart||st>=renderEnd)return;const pts=(cl.points||[]).map(p=>({beat:st+p.x*cl.len*4,value:p.y}));if(cl.param==='mixerVol'){if(window.__scheduleMixerVolumeAutomation)window.__scheduleMixerVolumeAutomation(ctx,cl.target|0,pts,renderStart,spb,masterOut)}else if(cl.param==='mixerPan'){if(window.__scheduleMixerPanAutomation)window.__scheduleMixerPanAutomation(ctx,cl.target|0,pts,renderStart,spb,masterOut,masterPan)}else if(cl.param==='filter'||cl.param==='filterCutoff'){const target=cl.target|0,valueAt=b=>{let a=pts[0]||{beat:st,value:.5},z=pts[pts.length-1]||a;for(let i=1;i<pts.length;i++)if(b<=pts[i].beat){a=pts[i-1];z=pts[i];break}return a.value+(z.value-a.value)*(z.beat===a.beat?0:Math.max(0,Math.min(1,(b-a.beat)/(z.beat-a.beat))))};(window.__offlineVoices||[]).forEach(v=>{if(v.layerIndex!==target||!v.filt)return;const beat=Math.max(st,renderStart+v.start/spb);if(beat>end)return;const at=Math.max(v.start,(beat-renderStart)*spb),freq=x=>cl.param==='filterCutoff'?cutoffFromSlider(x):200+x*17800;v.filt.frequency.setValueAtTime(freq(valueAt(beat)),at);pts.filter(p=>p.beat>beat&&p.beat<=Math.min(end,renderEnd)).forEach(p=>v.filt.frequency.linearRampToValueAtTime(freq(p.value),Math.max(at,(p.beat-renderStart)*spb)))})}else if(cl.param==='chipCutoff'||cl.param==='samplerCutoff'||cl.param==='chipFmDepth'){const hit=instrumentAutoTarget(cl);if(!hit)return;const valueAt=b=>{let a=pts[0]||{beat:st,value:.5},z=pts[pts.length-1]||a;for(let i=1;i<pts.length;i++)if(b<=pts[i].beat){a=pts[i-1];z=pts[i];break}return a.value+(z.value-a.value)*(z.beat===a.beat?0:Math.max(0,Math.min(1,(b-a.beat)/(z.beat-a.beat))))};
 (window.__offlineVoices||[]).forEach(v=>{if(v.layerIndex!==hit.index)return;const param=cl.param==='chipFmDepth'?v.chipFmDepth:v.filt&&v.filt.frequency;if(!param)return;const beat=Math.max(st,renderStart+v.start/spb);if(beat>end)return;const at=Math.max(v.start,(beat-renderStart)*spb),val=x=>autoInstrumentValue(cl,x);param.setValueAtTime(val(valueAt(beat)),at);pts.filter(p=>p.beat>beat&&p.beat<=Math.min(end,renderEnd)).forEach(p=>param.linearRampToValueAtTime(val(p.value),Math.max(at,(p.beat-renderStart)*spb)))})
 }else if(cl.param==='lagMix'||cl.param==='sideDepth'){const ti=cl.target|0,t=tracks[ti];if(t&&window.__mixerOutput)window.__mixerOutput(ctx,ti,masterOut);const slot=t&&(t.slots||[]).find(s=>s.fx===(cl.param==='lagMix'?'VANTA LAGGIFY':'VANTA SIDECHAIN')),node=slot&&slot._nodes&&(cl.param==='lagMix'?slot._nodes.wet&&slot._nodes.wet.gain:slot._nodes.pump);if(node){pts.forEach((p,i)=>{const at=Math.max(0,(p.beat-renderStart)*spb),v=cl.param==='lagMix'?p.value:1-p.value;if(!i)node.setValueAtTime(v,at);else node.linearRampToValueAtTime(v,at)})}}else if(cl.param==='fxParam'&&cl.effect){const ti=cl.target|0;if(ti&&window.__mixerOutput)window.__mixerOutput(ctx,ti,masterOut);const hit=effectAutoNode(cl,ctx);if(hit&&pts.length){const beat=Math.max(st,renderStart),last=Math.min(end,renderEnd);let a=pts[0],z=pts[pts.length-1];for(let i=1;i<pts.length;i++)if(beat<=pts[i].beat){a=pts[i-1];z=pts[i];break}const q=z.beat===a.beat?0:Math.max(0,Math.min(1,(beat-a.beat)/(z.beat-a.beat))),value=a.value+(z.value-a.value)*q;hit.node.setValueAtTime(effectAutoValue(cl.effect,value),Math.max(0,(beat-renderStart)*spb));pts.filter(p=>p.beat>beat&&p.beat<=last).forEach(p=>hit.node.linearRampToValueAtTime(effectAutoValue(cl.effect,p.value),Math.max(0,(p.beat-renderStart)*spb)))}}})};
function colorFor(cl){if(cl.color)return [cl.color,'#041318'];const c=colors[cl.style||A.appearance]||colors.aqua;return c.map(v=>v.startsWith('var(')?getComputedStyle(document.body).getPropertyValue(v.slice(4,-1)).trim()||'#FFFFFF':v)}
function setClipStyle(el,cl){const style=cl.style||A.appearance,fill=cl.fill||A.fill;el.classList.add(style,fill);const pvC=document.getElementById('playlistView');const blockOnC=!!pvC&&!!pvC.dataset.blockTheme&&pvC.dataset.blockTheme!=='matched';if(style==='custom'&&!blockOnC){el.style.background=cl.color||'#00E5FF';el.style.color='#041318'}if(fill==='glass')el.style.opacity='.78';if(fill==='outline')el.style.background='transparent';}
function drawAudioClip(cl,cell){const el=document.createElement('div');el.className='advClip audio '+(cl.style||A.appearance)+' '+(cl.fill||A.fill)+(cl.sel?' sel':'');el.dataset.aid=cl.id;el.style.zIndex=String(window.__plZOf?window.__plZOf('audio'):5);el.addEventListener('click',e=>{e.stopPropagation();selectedAudio=cl.id;renderAudioPanel()});el.style.left='calc(142px + var(--plCell,36px) * '+cl.bar+' + 1px)';el.style.right='auto';el.style.width='calc(var(--plCell,36px) * '+cl.len+' - 3px)';setClipStyle(el,cl);const [fill,ink0]=colorFor(cl);const pvI=document.getElementById('playlistView');const btI=pvI&&pvI.dataset.blockTheme;const ink=btI==='aqua'?'#0F4C5C':btI==='liquid-glass'?'#333D4A':(cl.style||A.appearance)==='accent'?getComputedStyle(document.body).getPropertyValue('--hi').trim()||'#ffffff':ink0;el.innerHTML='<div class="advHead"><b>♫</b><span class="advName">'+escapeHtml(cl.name||'AUDIO')+'</span><span>'+cl.rate.toFixed(2)+'x</span></div><canvas class="advCanvas" width="400" height="48"></canvas><i class="trim-left" title="Drag to trim the start"></i><i class="resize" title="Drag to trim the end; enable STRETCH to change speed and pitch"></i>';const c=el.querySelector('canvas'),cx=c.getContext('2d'),arr=cl.peaks||[];cx.strokeStyle=ink;cx.fillStyle=ink;cx.globalAlpha=.8;cx.beginPath();const dur=cl.duration||1,lo=(cl.trimStart||0)*dur,hi=(cl.trimEnd==null?1:cl.trimEnd)*dur,span=Math.max(.001,hi-lo),rate=Math.max(.125,Math.min(4,cl.rate||1));
for(let i=0;i<c.width&&arr.length;i++){let elapsed=(+cl.sourceOffset||0)+(i/c.width)*cl.len*4*60/state.bpm*rate;if(!cl.loop&&elapsed>=span)continue;if(cl.loop)elapsed=((elapsed%span)+span)%span;let pos=cl.reverse?hi-elapsed:lo+elapsed;const idx=Math.max(0,Math.min(arr.length-1,Math.floor(pos/dur*arr.length))),y=arr[idx]*c.height*.42;cx.moveTo(i,c.height/2-y);cx.lineTo(i,c.height/2+y)}cx.stroke();el.addEventListener('contextmenu',e=>{e.preventDefault();if(confirm('Remove this audio clip?')){pushHistory('remove audio clip');A.audio=A.audio.filter(x=>x!==cl);commitHistory();renderAdvanced()}});el.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.button===2)return;
 const tool=window.__plTool||'pencil';
 if(tool!=='pencil'&&tool!=='brush'&&tool!=='slip')return;
 const flags=window.__playlistTrackFlags||[];if(flags[cl.track]&&flags[cl.track].lock){toast('TRACK LOCKED');return}
 const leftTrim=e.target.classList.contains('trim-left'),resizing=e.target.classList.contains('resize'),sx=e.clientX,sy=e.clientY,old=cl.bar,oldTrack=cl.track,oldLen=cl.len,r0=cl.rate,ts=cl.trimStart,te=cl.trimEnd,offset0=+cl.sourceOffset||0;
 if((leftTrim||resizing)&&state.playing&&state.transportMode==='song'&&state.loopSel){toast('STOP SONG LOOP TO EDIT AUDIO EDGES');return}
 const snapQ=window.__plSnapQ||(v=>v);
 const set=window.__plMoveSet?window.__plMoveSet(cl):[cl];
 set.forEach(o=>{o._b0=o.bar});
 pushHistory(leftTrim?'trim audio clip start':resizing?'resize audio clip':(tool==='slip'?'slip audio clip':'move audio clip'));
 el.setPointerCapture(e.pointerId);
 const mv=ev=>{
  const cw=plCellPx();
  const dx=(ev.clientX-sx)/cw;
  if(leftTrim){
   const perBar=4*60/(state.bpm||128)*Math.max(.125,Math.min(4,r0||1));
   const nb=Math.max(0,old-offset0/perBar,Math.min(old+oldLen-.01,snapQ(old+dx)));
   cl.bar=nb;cl.len=old+oldLen-nb;cl.sourceOffset=Math.max(0,offset0+(nb-old)*perBar);
   el.style.left='calc(142px + var(--plCell,36px) * '+nb+' + 1px)';
   el.style.width='calc(var(--plCell,36px) * '+cl.len+' - 3px)';
  }else if(resizing){
   let nl=Math.max(0.01,+snapQ(oldLen+dx).toFixed(4));
   if(window.__plStretch&&oldLen>0){
    nl=Math.max(oldLen*r0/4,Math.min(oldLen*r0/.125,nl));
    cl.rate=r0*oldLen/nl;
   }
   cl.len=nl;
   el.style.width='calc(var(--plCell,36px) * '+nl+' - 3px)';
   const rn=el.querySelector('.advHead span:last-child');if(rn)rn.textContent=cl.rate.toFixed(2)+'x';
  }else if(tool==='slip'){
   const span=Math.max(.01,(te-ts)),dur=cl.duration||1;
   const dNorm=(dx*4*60/(state.bpm||128))*(cl.rate||1)/dur;
   const ns=Math.max(0,Math.min(1-span,ts+dNorm));
   cl.trimStart=ns;cl.trimEnd=ns+span;
  }else{
   const nb=Math.max(0,+snapQ(old+dx).toFixed(4));
   cl.bar=nb;
   el.style.left='calc(142px + var(--plCell,36px) * '+nb+' + 1px)';
   const dt=Math.round((ev.clientY-sy)/34);
   if(dt)cl.track=safeTrack(oldTrack+dt);
   set.forEach(o=>{if(o===cl)return;
    o.bar=Math.max(0,+snapQ((o._b0==null?o.bar:o._b0)+dx).toFixed(4));
    const gel=document.querySelector('.plGrid .advClip[data-aid="'+o.id+'"]');
    if(gel)gel.style.transform='translateX('+(dx*cw)+'px)';});
  }
 };
 const up=()=>{el.removeEventListener('pointermove',mv);
  set.forEach(o=>{delete o._b0;const gel=document.querySelector('.plGrid .advClip[data-aid="'+o.id+'"]');if(gel)gel.style.transform=''});
  selectedAudio=cl.id;commitHistory();if(!state.loopSel)refreshEditedAudio(set.filter(o=>A.audio.includes(o)).map(o=>o.id));renderAdvanced()};
 el.addEventListener('pointermove',mv);
 el.addEventListener('pointerup',up,{once:true});
});cell.appendChild(el);}
function drawAutomation(cl,cell){const el=document.createElement('div');el.className='advAutomation'+(cl.sel?' sel':'');el.dataset.automation=cl.id;el.style.zIndex=String(window.__plZOf?window.__plZOf('auto'):6);el.style.left='calc(142px + var(--plCell,36px) * '+cl.bar+' + 1px)';el.style.right='auto';el.style.width='calc(var(--plCell,36px) * '+cl.len+' - 3px)';el.innerHTML='<span class="autoLabel">↗ '+cl.label+'</span><svg viewBox="0 0 400 48" preserveAspectRatio="none"><path fill="none" stroke="#FFB84D" stroke-width="2"/><g></g></svg><i class="resize"></i>';const svg=el.querySelector('svg'),path=svg.querySelector('path'),g=svg.querySelector('g');let drag=-1;function paint(){const pts=cl.points.map(p=>[p.x*400,(1-p.y)*42+4]);path.setAttribute('d',pts.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(' '));g.innerHTML='';cl.points.forEach((p,i)=>{const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',p.x*400);c.setAttribute('cy',(1-p.y)*42+4);c.setAttribute('r','4');c.dataset.point=i;g.appendChild(c)})}paint();svg.addEventListener('pointerdown',e=>{const c=e.target.closest('circle');if(!c)return;e.stopPropagation();drag=+c.dataset.point;pushHistory('automation point');window.__automationEditing=true;svg.setPointerCapture(e.pointerId)});svg.addEventListener('pointermove',e=>{if(drag<0)return;const r=svg.getBoundingClientRect(),pt=cl.points[drag],lo=drag?cl.points[drag-1].x+.005:0,hi=drag<cl.points.length-1?cl.points[drag+1].x-.005:1;pt.x=Math.max(lo,Math.min(hi,(e.clientX-r.left)/r.width));pt.y=Math.max(0,Math.min(1,1-(e.clientY-r.top)/r.height));paint()});function endPointDrag(){if(drag>=0){drag=-1;window.__automationEditing=false;commitHistory()}}svg.addEventListener('pointerup',endPointDrag);svg.addEventListener('pointercancel',endPointDrag);svg.addEventListener('lostpointercapture',endPointDrag);el.addEventListener('dblclick',e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=1-(e.clientY-r.top)/r.height;pushHistory('automation breakpoint');cl.points.push({x:Math.max(0,Math.min(1,x)),y:Math.max(0,Math.min(1,y))});cl.points.sort((a,b)=>a.x-b.x);commitHistory();paint()});el.addEventListener('contextmenu',e=>{e.preventDefault();pushHistory('remove automation');A.automation=A.automation.filter(x=>x!==cl);commitHistory();renderAdvanced()});
 el.addEventListener('pointerdown',e=>{
  if(e.target.closest('circle')||e.target.closest('.resize'))return;
  if(e.button===2)return;
  const tool=window.__plTool||'pencil';
  if(tool!=='pencil'&&tool!=='brush'&&tool!=='slip')return;
  const flags=window.__playlistTrackFlags||[];if(flags[cl.track]&&flags[cl.track].lock){toast('TRACK LOCKED');return}
  const sx=e.clientX,sy=e.clientY,old=cl.bar,oldTrack=cl.track,oldLen=cl.len;let moved=false;
  const pts0=cl.points.map(q=>({x:q.x,y:q.y}));
  const snapQ=window.__plSnapQ||(v=>v);
  const set=window.__plMoveSet?window.__plMoveSet(cl):[cl];
  set.forEach(o=>{o._b0=o.bar});
  pushHistory(tool==='slip'?'slip automation clip':'move automation clip');
  el.setPointerCapture(e.pointerId);
  const mv=ev=>{
   if(!moved&&Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)<3)return;moved=true;
   const cw=plCellPx();
   const dx=(ev.clientX-sx)/cw;
   if(tool==='slip'){
    const dX=oldLen>0?dx/oldLen:0;
    cl.points.forEach((q,i)=>{q.x=Math.max(0,Math.min(1,pts0[i].x+dX))});
    paint();
   }else{
    const nb=Math.max(0,+snapQ(old+dx).toFixed(4));
    cl.bar=nb;
    el.style.left='calc(142px + var(--plCell,36px) * '+nb+' + 1px)';
    const dt=Math.round((ev.clientY-sy)/34);
    if(dt)cl.track=safeTrack(oldTrack+dt);
    set.forEach(o=>{if(o===cl)return;
     o.bar=Math.max(0,+snapQ((o._b0==null?o.bar:o._b0)+dx).toFixed(4));
     const gel=document.querySelector('.plGrid .advAutomation[data-automation="'+o.id+'"]');
     if(gel)gel.style.transform='translateX('+(dx*cw)+'px)';});
   }
  };
  const up=()=>{el.removeEventListener('pointermove',mv);
   set.forEach(o=>{delete o._b0;const gel=document.querySelector('.plGrid .advAutomation[data-automation="'+o.id+'"]');if(gel)gel.style.transform=''});
   commitHistory();if(moved)renderAdvanced()};
  el.addEventListener('pointermove',mv);
  el.addEventListener('pointerup',up,{once:true});
 });
 const rz=el.querySelector('.resize');
 rz.addEventListener('pointerdown',e=>{
  e.stopPropagation();e.preventDefault();
  const sx=e.clientX,oldLen=cl.len;
  const snapQ=window.__plSnapQ||(v=>v);
  pushHistory('resize automation clip');
  el.setPointerCapture(e.pointerId);
  const mv=ev=>{
   const cw=plCellPx();
   const nl=Math.max(0.25,+snapQ(oldLen+(ev.clientX-sx)/cw).toFixed(4));
   cl.len=nl;
   el.style.width='calc(var(--plCell,36px) * '+nl+' - 3px)';
  };
  const up=()=>{el.removeEventListener('pointermove',mv);commitHistory();renderAdvanced()};
  el.addEventListener('pointermove',mv);
  el.addEventListener('pointerup',up,{once:true});
 });
 cell.appendChild(el)}
function renderAudioPanel(){const view=document.getElementById('playlistView');if(!view)return;let panel=view.querySelector('#advAudioDetail');if(!panel){panel=document.createElement('div');panel.id='advAudioDetail';panel.className='advAudioPanel';const tools=view.querySelector('.advTools');const head=view.querySelector('.viewHead');if(tools)tools.insertAdjacentElement('afterend',panel);else if(head)head.insertAdjacentElement('afterend',panel);else view.prepend(panel)}const cl=A.audio.find(x=>x.id===selectedAudio);if(!cl){panel.innerHTML='<span>SELECT AN AUDIO CLIP TO EDIT</span>';return}panel.innerHTML='<b>'+escapeHtml(cl.name)+'</b><label>GAIN <input data-k="gain" type="range" min="0" max="200" value="'+Math.round(cl.gain*100)+'"></label><label>RATE <input data-k="rate" type="range" min="25" max="400" value="'+Math.round(cl.rate*100)+'"></label><label>START <input data-k="trimStart" type="range" min="0" max="95" value="'+Math.round(cl.trimStart*100)+'"></label><label>END <input data-k="trimEnd" type="range" min="5" max="100" value="'+Math.round(cl.trimEnd*100)+'"></label><label><input data-k="reverse" type="checkbox" '+(cl.reverse?'checked':'')+'> REVERSE</label><label><input data-k="loop" type="checkbox" '+(cl.loop?'checked':'')+'> LOOP</label><label>INSERT <select data-k="insert"><option value="0">---</option>'+Array.from({length:16},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('')+'</select></label><label>TRACK <input data-k="track" type="number" min="1" max="16" value="'+(cl.track+1)+'"></label><label>LOOK <select data-k="style"><option>aqua</option><option>accent</option><option>mono</option><option>crimson</option><option>rage</option><option>custom</option></select></label><label>FILL <select data-k="fill"><option>detail</option><option>solid</option><option>glass</option><option>outline</option></select></label><label>COLOR <input data-k="color" type="color" value="'+(cl.color||'#00e5ff')+'"></label>'; panel.querySelector('[data-k=insert]').value=cl.insert||0;panel.querySelector('[data-k=style]').value=cl.style||A.appearance;panel.querySelector('[data-k=fill]').value=cl.fill||A.fill;panel.querySelectorAll('[data-k]').forEach(e=>{const key=e.dataset.k;e.addEventListener('pointerdown',()=>pushHistory('audio clip control'));e.addEventListener('input',()=>{cl[key]=e.type==='checkbox'?e.checked:key==='track'?safeTrack(+e.value-1):key==='insert'?+e.value:(key==='style'||key==='fill'||key==='color'?e.value:+e.value/100);if(key==='trimStart'&&cl.trimStart>=cl.trimEnd-.03)cl.trimStart=cl.trimEnd-.03;if(key==='trimEnd'&&cl.trimEnd<=cl.trimStart+.03)cl.trimEnd=cl.trimStart+.03;if(key==='track')cl.track=safeTrack(+e.value-1);if(key==='insert')cl.insert=+e.value});e.addEventListener('change',()=>{commitHistory();if(!state.loopSel&&['gain','rate','trimStart','trimEnd','reverse','loop','insert','track'].includes(key))refreshEditedAudio([cl.id]);renderAdvanced()})})}
function plCellPx(){const pv=document.getElementById('playlistView');const v=pv?getComputedStyle(pv).getPropertyValue('--plCell'):'';return parseFloat(v)||36}
function renderAdvanced(){const grid=document.getElementById('plGrid');if(!grid)return;grid.querySelectorAll('.advClip,.advAutomation').forEach(x=>x.remove());const win=window.__plWin||{start:0,end:1e9};const inWin=cl=>cl.bar<win.end&&cl.bar+cl.len>win.start;A.audio.forEach(cl=>{if(!inWin(cl))return;const cell=grid.querySelector('.plRow[data-track="'+cl.track+'"]');if(cell)drawAudioClip(cl,cell)});A.automation.forEach(cl=>{if(!inWin(cl))return;const cell=grid.querySelector('.plRow[data-track="'+cl.track+'"]');if(cell)drawAutomation(cl,cell)});const btEl0=document.getElementById('playlistView');const blockOn0=!!btEl0&&!!btEl0.dataset.blockTheme&&btEl0.dataset.blockTheme!=='matched';grid.querySelectorAll('.plClip').forEach(el=>{el.classList.add(A.appearance,A.fill);if(A.appearance==='aqua'&&!blockOn0){el.style.background='#00E5FF';el.style.color='#041318';el.style.borderColor='#06B6D4'}else if(A.appearance==='mono'){el.style.background='#AAB2BD';el.style.color='#080B10'}else if(A.appearance==='crimson'){el.style.background='#E11D48';el.style.color='#FFF1F2'}else if(A.appearance==='rage'){el.style.background='#FF2D95';el.style.color='#160312'}else if(A.appearance==='accent'){el.style.background='var(--accentSoft)';el.style.color='var(--accentTxt2)'}else if(A.appearance==='custom'){el.style.background=A.customColor;el.style.color='#041318'}if(A.fill==='outline')el.style.background='transparent';if(A.fill==='glass')el.style.opacity='.8'});renderAudioPanel();
 // An imported, moved, or restored audio/automation clip can change the song
 // end, so regenerate the dashed pattern repeats when that end changes.
 const end=typeof totalBeats==='function'?totalBeats():null;
 if(end!==advancedTimelineBeats){advancedTimelineBeats=end;if(window.__refreshPlaylist)window.__refreshPlaylist()}
}
window.__renderAdvanced=renderAdvanced;
function addToolbar(){const view=document.getElementById('playlistView');if(!view||view.querySelector('.advTools'))return;const head=view.querySelector('.viewHead');if(!head)return;const tool=document.createElement('div');tool.className='advTools';tool.innerHTML='<button data-adv="audio">+ AUDIO</button><select id="advAppearance" aria-label="Clip color"><option value="aqua">AQUA</option><option value="accent">THEME ACCENT</option><option value="mono">MONO / GREYSCALE</option><option value="crimson">CRIMSON / VANTA</option><option value="rage">RAGE / NEON</option><option value="custom">CUSTOM</option></select><select id="advFill" aria-label="Clip fill"><option value="detail">DETAIL / PREVIEW</option><option value="solid">SOLID FILL</option><option value="glass">GLASS</option><option value="outline">OUTLINE</option></select><input type="color" id="advColor" value="#00e5ff" title="Custom clip color">';head.appendChild(tool);const f=document.createElement('input');f.type='file';f.accept='.wav,.mp3,.ogg,.flac,.m4a,audio/*';f.multiple=true;f.className='advAudioFile';view.appendChild(f);tool.querySelector('[data-adv=audio]').onclick=()=>f.click();f.onchange=()=>Array.from(f.files||[]).forEach(file=>addAudio(file,0,barAt()));const app=tool.querySelector('#advAppearance'),fill=tool.querySelector('#advFill'),color=tool.querySelector('#advColor');app.value=A.appearance;fill.value=A.fill;app.onchange=()=>{A.appearance=app.value;A.audio.forEach(x=>x.style=app.value);renderAdvanced()};fill.onchange=()=>{A.fill=fill.value;A.audio.forEach(x=>x.fill=fill.value);renderAdvanced()};color.oninput=()=>{const active=app.value==='custom';A.customColor=color.value;if(active){A.audio.forEach(x=>{x.style='custom';x.color=color.value});renderAdvanced()}};const scroll=view.querySelector('.plScroll');scroll.addEventListener('dragover',e=>{e.preventDefault();scroll.classList.add('dropHot')});scroll.addEventListener('dragleave',()=>scroll.classList.remove('dropHot'));scroll.addEventListener('drop',e=>{e.preventDefault();scroll.classList.remove('dropHot');const files=Array.from(e.dataTransfer.files||[]).filter(f=>/\.(wav|mp3|ogg|flac|m4a)$/i.test(f.name));const r=scroll.getBoundingClientRect(),bar=Math.max(0,Math.floor((e.clientX-r.left+scroll.scrollLeft-142)/plCellPx())),track=safeTrack(Math.floor((e.clientY-r.top-24)/34));files.forEach(f=>addAudio(f,track,bar))});}
function observePlaylist(){const grid=document.getElementById('plGrid');if(!grid)return;if(!grid.__advancedObserver){grid.__advancedObserver=new MutationObserver(records=>{const onlyAdvanced=records.every(r=>[...r.addedNodes,...r.removedNodes].every(n=>n.nodeType!==1||n.matches('.advClip,.advAutomation')));if(onlyAdvanced||renderQueued)return;renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;renderAdvanced()})});grid.__advancedObserver.observe(grid,{childList:true,subtree:false})}addToolbar();renderAdvanced()}
function makeAmbient(ctx,out,t,dur,cfg,energy,density){if(!cfg.enabled||cfg.mute)return;const aest=cfg.mode!=="industrial",level=Math.max(0,Math.min(.8,cfg.level||.12)),sens=cfg.sensitivity||0,duck=cfg.duck||0,energyAdj=Math.max(.2,Math.min(1.5,1-energy*duck+density*sens*.12)),gain=ctx.createGain(),filter=ctx.createBiquadFilter();filter.type=aest?"lowpass":"bandpass";filter.frequency.value=cfg.tone||2800;filter.Q.value=aest?.6:1.8;const a=state.layers[state.active],root=(a&&a.notes[0]?a.notes[0].pitch:60)+(window.__scaleRoot||0)-60,f0=Math.max(35,Math.min(1000,440*Math.pow(2,(root-69)/12)));const o1=ctx.createOscillator(),o2=ctx.createOscillator();o1.type=aest?"sine":"sawtooth";o2.type=aest?"triangle":"square";o1.frequency.value=f0;o2.frequency.value=f0*(aest?1.498:2.01);const blend=ctx.createGain();blend.gain.value=aest?.18:.12;const g=gain.gain,base=level*energyAdj;g.setValueAtTime(.0001,t);g.linearRampToValueAtTime(base,t+.35);g.setValueAtTime(base,t+Math.max(.4,dur-.4));g.linearRampToValueAtTime(.0001,t+dur);o1.connect(filter);o2.connect(blend);blend.connect(filter);const noise=ctx.createBufferSource(),nb=ctx.createBuffer(1,Math.max(1,Math.floor(ctx.sampleRate*Math.max(1,dur))),ctx.sampleRate),nd=nb.getChannelData(0);for(let ni=0;ni<nd.length;ni++)nd[ni]=(Math.random()*2-1)*(aest?.08:.24);noise.buffer=nb;const nf=ctx.createBiquadFilter(),ng=ctx.createGain();nf.type=aest?'highpass':'bandpass';nf.frequency.value=aest?1800:900;nf.Q.value=aest?.35:2.2;ng.gain.value=aest?.10:.55;noise.connect(nf);nf.connect(ng);ng.connect(filter);filter.connect(gain);if(aest){gain.connect(out);if(cfg.space>.01){const d=ctx.createDelay(2),fb=ctx.createGain(),wet=ctx.createGain();d.delayTime.value=.22+cfg.space*.4;fb.gain.value=Math.min(.55,cfg.space*.55);wet.gain.value=cfg.space*.45;gain.connect(d);d.connect(fb);fb.connect(d);d.connect(wet);wet.connect(out)}}else{const sh=waveshaper(ctx,.78,.7),gr=ctx.createGain();gr.gain.value=.24;gain.connect(sh);sh.connect(gr);gr.connect(out)}o1.start(t);o2.start(t);noise.start(t);o1.stop(t+dur+.02);o2.stop(t+dur+.02);noise.stop(t+dur+.02);return {gain,o1,o2,noise,ctx,base,density,stopAt:t+dur}}
const ambientBars=new Set(),activeAmbient=[];setInterval(()=>{const e=liveEnergy();for(let i=activeAmbient.length-1;i>=0;i--){const v=activeAmbient[i];if(!v||v.ctx.currentTime>v.stopAt+.1){activeAmbient.splice(i,1);continue}const target=ambient.enabled&&!ambient.mute?v.base*Math.max(.15,Math.min(1.5,1-e*(ambient.duck||0)+v.density*(ambient.sensitivity||0)*.12)):0;try{v.gain.gain.setTargetAtTime(Math.max(.0001,target),v.ctx.currentTime,.06)}catch(err){}}},90);
function liveEnergy(){if(!masterAnalyser)return 0;const a=new Uint8Array(masterAnalyser.fftSize||256);masterAnalyser.getByteTimeDomainData(a);let e=0;for(let i=0;i<a.length;i++){const x=(a[i]-128)/128;e+=x*x}return Math.sqrt(e/a.length)}
function scheduleLiveAmbient(ctx,from,to){if(!ambient.enabled||ambient.mute)return;const spb=60/(state.bpm||120),start=Math.ceil(from/4)*4,ev=buildEvents();for(let beat=start;beat<to;beat+=4){const t=beatToTime(beat,ctx),key=Math.round(t*100)+'_'+beat;if(ambientBars.has(key))continue;ambientBars.add(key);const density=Math.min(1,ev.filter(e=>e.n.start>=beat&&e.n.start<beat+4).length/12),dur=4*spb,energy=liveEnergy();const voice=makeAmbient(ctx,outNode(),t,dur,ambient,energy,density);if(voice)activeAmbient.push(voice)}for(const k of ambientBars)if(+k.split('_')[0]<ctx.currentTime*100-10000)ambientBars.delete(k)}
window.__scheduleAmbientOffline=function(ctx,out,from,end,spb){if(!ambient.enabled||ambient.mute)return;for(let beat=Math.ceil(from/4)*4;beat<end;beat+=4){const dens=Math.min(1,buildEvents().filter(e=>e.n.start>=beat&&e.n.start<beat+4).length/12);makeAmbient(ctx,out,Math.max(0,(beat-from)*spb),Math.min(4*spb,(end-beat)*spb)+.5,ambient,.18,dens)}};
// Face cam owns only a local video-only stream. Nothing is requested on load,
// stored in the project, sent over the network, or included in an audio graph.
const faceCamViews=new Set();
function faceCamVisible(){const w=window.__vwin&&window.__vwin.def('trackeq'),m=window.__vwin&&window.__vwin.def('mixer'),dock=document.querySelector('#mixDock:not([hidden])');return !document.hidden&&!!((dock&&m&&m.state.open&&m.mode==='maximized')||(w&&w.state.open&&w.mode!=='minimized'))}
function cleanFaceCams(){faceCamViews.forEach(v=>{if(!v.panel.isConnected)v.destroy();else if(!faceCamVisible()||!v.slot.on)v.stop('CAMERA OFF · START AGAIN TO VIEW')})}
function stopAllFaceCams(){faceCamViews.forEach(v=>v.stop('CAMERA OFF · START AGAIN TO VIEW'))}
window.__stopFaceCams=stopAllFaceCams;
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAllFaceCams()});
window.addEventListener('pagehide',stopAllFaceCams);
function renderFaceCam(row,slot){
 const panel=document.createElement('div');panel.className='advFxPanel faceCam';
 panel.innerHTML='<div class="faceCam__head"><span class="faceCam__mark" aria-hidden="true">▦</span><div><strong>VANTA FACE CAM</strong><small>PIXEL PREVIEW · VISUAL ONLY</small></div><span class="faceCam__live" hidden>● LIVE</span></div><div class="faceCam__screen"><canvas width="128" height="96" aria-label="Pixelated camera preview"></canvas><div class="faceCam__empty" aria-hidden="true"><b>▦</b><span>YOUR CAMERA, YOUR CONTROL</span></div></div><div class="faceCam__bottom"><span class="faceCam__status" role="status" aria-live="polite">CAMERA OFF</span><button type="button" class="faceCam__toggle">START CAMERA</button></div><p class="faceCam__privacy">Local video only · No microphone, recording or upload. Stops when the tab or window is hidden or the slot changes.</p>';
 const video=document.createElement('video');video.muted=true;video.playsInline=true;
 const canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d'),empty=panel.querySelector('.faceCam__empty'),status=panel.querySelector('.faceCam__status'),button=panel.querySelector('.faceCam__toggle'),badge=panel.querySelector('.faceCam__live');
 let stream=null,pending=false,disposed=false,token=0,raf=0,lastFrame=0,windowObserver=null;
 function stop(message){
  ++token;pending=false;if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0;
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}video.pause();video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);
  empty.hidden=false;badge.hidden=true;button.textContent='START CAMERA';button.disabled=!slot.on;status.textContent=message||(!slot.on?'ENABLE SLOT TO START':'CAMERA OFF');
 }
 const view={panel,slot,stop,destroy(){if(disposed)return;disposed=true;stop();if(windowObserver)windowObserver.disconnect();faceCamViews.delete(view)}};panel.__stopFaceCam=()=>view.stop('CAMERA OFF · START AGAIN TO VIEW');
 function draw(now){
  if(disposed||!stream||!panel.isConnected||!slot.on||!faceCamVisible()){stop('CAMERA OFF · START AGAIN TO VIEW');return}
  const perf=window.__uiPerformance,delay=perf&&perf.light?(perf.critical?250:160):100;
  if(now-lastFrame>=delay&&video.readyState>=2&&video.videoWidth&&video.videoHeight){
   const w=canvas.width,h=canvas.height,vw=video.videoWidth,vh=video.videoHeight,ratio=w/h;
   const sw=Math.min(vw,vh*ratio),sh=Math.min(vh,vw/ratio),sx=(vw-sw)/2,sy=(vh-sh)/2;
   ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(w,0);ctx.scale(-1,1);ctx.drawImage(video,sx,sy,sw,sh,0,0,w,h);ctx.restore();
   ctx.save();ctx.globalAlpha=.12;ctx.fillStyle=getComputedStyle(document.body).getPropertyValue('--accentTxt2').trim()||'#ff6b6b';ctx.fillRect(0,0,w,h);ctx.restore();lastFrame=now;
  }
  raf=requestAnimationFrame(draw);
 }
 async function start(){
  if(!slot.on){stop('ENABLE SLOT TO START');return}
  if(!faceCamVisible()){stop('OPEN TRACK · EQ TO START');return}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){stop('CAMERA REQUIRES HTTPS AND BROWSER SUPPORT');return}
  const id=++token;pending=true;button.textContent='CANCEL';status.textContent='WAITING FOR CAMERA PERMISSION…';
  try{
   const candidate=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:320},height:{ideal:240},frameRate:{ideal:12,max:15}},audio:false});
   if(id!==token||disposed||!panel.isConnected||!slot.on||!faceCamVisible()){candidate.getTracks().forEach(t=>t.stop());return}
   stream=candidate;video.srcObject=stream;await video.play();
   if(id!==token||disposed||!panel.isConnected||!slot.on||!faceCamVisible()){if(stream===candidate)stop('CAMERA OFF');else candidate.getTracks().forEach(t=>t.stop());return}
   pending=false;empty.hidden=true;badge.hidden=false;status.textContent='CAMERA LIVE · LOCAL PREVIEW';button.textContent='STOP CAMERA';
   candidate.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(stream===candidate)stop('CAMERA DISCONNECTED')} ,{once:true}));
   raf=requestAnimationFrame(draw);
  }catch(err){if(id!==token||disposed)return;const denied=err&&(err.name==='NotAllowedError'||err.name==='SecurityError');stop(denied?'CAMERA PERMISSION DENIED':'CAMERA UNAVAILABLE');}
 }
 button.addEventListener('click',()=>{if(stream||pending)stop();else start()});
 row.insertAdjacentElement('afterend',panel);faceCamViews.add(view);const owner=panel.closest('#trackEQView, #mixerView');if(owner){windowObserver=new MutationObserver(()=>{if(!faceCamVisible())stop('CAMERA OFF · START AGAIN TO VIEW')});windowObserver.observe(owner,{attributes:true,attributeFilter:['class']})}if(!slot.on)stop('ENABLE SLOT TO START');
}
// Compact, keyboard-accessible insert panels with an illustrated transfer curve.
function renderColorFx(row,sl,index){
 const kind=sl.fx,soft=kind==='VANTA SOFT CLIP',p=sl.params||(sl.params={}),panel=document.createElement('div');
 panel.className='advFxPanel colorFx '+(soft?'colorFx--clip':'colorFx--fuse');
 const controls=soft?[['drive','DRIVE',18],['threshold','KNEE',62],['mix','MIX',100],['output','OUTPUT',50]]:[['drive','DRIVE',28],['tone','TONE',90],['mix','MIX',100],['output','OUTPUT',50]];
 panel.innerHTML='<div class="colorFx__head"><span class="colorFx__mark">'+(soft?'◒':'✦')+'</span><div><strong>'+kind+'</strong><small>'+(soft?'SOFT KNEE CLIPPER':'SATURATION / DISTORTION')+'</small></div><span class="colorFx__badge">VANTA AUDIO</span></div><div class="colorFx__body"><canvas width="160" height="82" aria-label="Transfer curve illustration"></canvas><div class="colorFx__controls"></div></div><div class="colorFx__foot">'+(soft?'ROUND THE PEAKS · KEEP THE BODY':'ADD COLOR · SHAPE THE EDGE')+'</div>';
 const list=panel.querySelector('.colorFx__controls'),canvas=panel.querySelector('canvas');
 function draw(){const x=canvas.getContext('2d'),w=canvas.width,h=canvas.height,v=colorFxValues(kind,p),c=colorFxCurve(kind,v.threshold),theme=getComputedStyle(document.body);x.clearRect(0,0,w,h);x.fillStyle=theme.getPropertyValue('--field').trim();x.fillRect(0,0,w,h);x.strokeStyle=theme.getPropertyValue('--line2').trim();x.lineWidth=1;x.beginPath();x.moveTo(w/2,0);x.lineTo(w/2,h);x.moveTo(0,h/2);x.lineTo(w,h/2);x.stroke();x.strokeStyle=theme.getPropertyValue('--red').trim();x.lineWidth=2;x.beginPath();for(let i=0;i<w;i++){const sample=Math.max(-1,Math.min(1,(i/(w-1)*2-1)*v.drive));const ix=Math.round((sample+1)/2*(c.length-1));const y=h/2-c[ix]*(h*.43);if(i)x.lineTo(i,y);else x.moveTo(i,y)}x.stroke()}
 function update(){const v=colorFxValues(kind,p),nodes=actx&&fxNodes.get(sl)?.get(actx);if(nodes){const t=actx.currentTime;nodes.drive.gain.setTargetAtTime(v.drive,t,.01);if(nodes.tone)nodes.tone.frequency.setTargetAtTime(v.tone,t,.01);nodes.wet.gain.setTargetAtTime(v.mix,t,.01);nodes.dry.gain.setTargetAtTime(1-v.mix,t,.01);nodes.out.gain.setTargetAtTime(v.output,t,.01);if(soft)nodes.shaper.curve=colorFxCurve(kind,v.threshold)}draw()}
 controls.forEach(([key,label,def])=>{const wrap=document.createElement('label');wrap.className='colorFx__control';const title=document.createElement('span');title.textContent=label;const value=document.createElement('output');const input=document.createElement('input');input.type='range';input.min='0';input.max='100';input.step='1';input.dataset.effectParam=key;input.dataset.fxIndex=index;input.setAttribute('aria-label',kind+' '+label);input.value=String(Math.round((Number.isFinite(+p[key])?Math.max(0,Math.min(1,+p[key])):def/100)*100));value.textContent=input.value+'%';
  input.addEventListener('pointerdown',e=>{if(e.button===0){pushHistory(kind+' '+label);window.__colorFxEditing=true}});input.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key)&&hist.pending===null)pushHistory(kind+' '+label)});
  input.addEventListener('input',()=>{if(hist.pending===null)pushHistory(kind+' '+label);p[key]=+input.value/100;value.textContent=input.value+'%';update()});function finishEdit(){window.__colorFxEditing=false;commitHistory()}input.addEventListener('change',finishEdit);input.addEventListener('pointercancel',finishEdit);input.addEventListener('pointerup',()=>setTimeout(()=>{if(window.__colorFxEditing)finishEdit()},0));input.addEventListener('blur',()=>{if(window.__colorFxEditing)finishEdit()});
  input.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();toast('THIS CONTROL CANNOT BE AUTOMATED YET')});wrap.append(title,input,value);list.appendChild(wrap)});
 panel.__refreshFxDesign=draw;row.insertAdjacentElement('afterend',panel);draw();
}
// Gross editor uses the same stored time and volume steps that drive audio.
function renderGrossFx(row,sl,index){
 const p=sl.params, panel=document.createElement('div');panel.className='advFxPanel grossFx';
 panel.innerHTML='<div class="grossFx__top"><div><strong>VANTA GROSS</strong><small>16-STEP TIME + VOLUME</small></div><label>PRESET <select aria-label="Vanta Gross preset"><option value="">CUSTOM</option><option value="pass">PASS</option><option value="gate">GATE</option><option value="stutter">STUTTER</option><option value="reverse">REVERSE SLICES</option><option value="half">HALF SPEED</option></select></label></div><div class="grossFx__tabs"><button type="button" data-mode="time">TIME</button><button type="button" data-mode="volume">VOLUME</button><span>ONE BAR · 16 STEPS</span></div><canvas width="512" height="120" aria-label="Vanta Gross time or volume envelope"></canvas><div class="grossFx__steps"></div><div class="grossFx__mix"><label>MIX <input type="range" min="0" max="100" value="100" aria-label="Vanta Gross Mix" data-effect-param="mix"><output></output></label><small>TIME: 0–4 BEATS OF DELAY · VOLUME: 0–100%</small></div>';
 const canvas=panel.querySelector('canvas'),steps=panel.querySelector('.grossFx__steps'),preset=panel.querySelector('select'),mix=panel.querySelector('[data-effect-param="mix"]'),out=panel.querySelector('output');let mode='time';
 function key(){return mode==='time'?'grossTime':'grossVolume'}
 function draw(){const x=canvas.getContext('2d'),w=canvas.width,h=canvas.height,t=getComputedStyle(document.body),color=k=>t.getPropertyValue(k).trim(),a=grossValues(p,key(),mode==='time'?0:1);x.fillStyle=color('--field');x.fillRect(0,0,w,h);x.strokeStyle=color('--line2');x.lineWidth=1;for(let i=1;i<16;i++){x.beginPath();x.moveTo(i*w/16,0);x.lineTo(i*w/16,h);x.stroke()}for(let i=1;i<4;i++){x.beginPath();x.moveTo(0,i*h/4);x.lineTo(w,i*h/4);x.stroke()}x.strokeStyle=color('--red');x.fillStyle=color('--red');x.lineWidth=2;x.beginPath();x.moveTo(0,(1-a[0])*(h-12)+6);for(let i=0;i<16;i++){const next=a[(i+1)%16],xx=(i+1)*w/16;if(mode==='volume'){x.lineTo(xx,(1-a[i])*(h-12)+6);x.lineTo(xx,(1-next)*(h-12)+6)}else x.lineTo(xx,(1-next)*(h-12)+6)}x.stroke();a.forEach((v,i)=>{x.beginPath();x.arc(mode==='time'?Math.max(3,i*w/16):(i+.5)*w/16,(1-v)*(h-12)+6,3,0,Math.PI*2);x.fill()})}
 function fillSteps(){steps.replaceChildren();const values=grossValues(p,key(),mode==='time'?0:1);values.forEach((v,i)=>{const label=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span');input.type='range';input.min='0';input.max='100';input.value=String(Math.round(v*100));input.dataset.grossStep=String(i);input.setAttribute('aria-label','Gross '+mode+' step '+(i+1));caption.textContent=String(i+1);label.append(input,caption);steps.appendChild(label);input.addEventListener('pointerdown',e=>{if(e.button===0)pushHistory('gross '+mode+' envelope')});input.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key)&&hist.pending===null)pushHistory('gross '+mode+' envelope')});input.addEventListener('input',()=>{if(hist.pending===null)pushHistory('gross '+mode+' envelope');p[key()]=grossValues(p,key(),mode==='time'?0:1);p[key()][i]=+input.value/100;preset.value='';draw()});input.addEventListener('change',()=>commitHistory())});panel.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode));draw()}
 panel.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;fillSteps()}));
 preset.addEventListener('change',()=>{if(!preset.value)return;pushHistory('gross preset');const time=Array(16).fill(0),volume=Array(16).fill(1);if(preset.value==='gate')for(let i=0;i<16;i++)volume[i]=i%4===3?.08:1;if(preset.value==='stutter')for(let i=0;i<16;i++)time[i]=(i%4)*.0625;if(preset.value==='reverse')for(let i=0;i<16;i++)time[i]=(i%4)*.125;if(preset.value==='half')for(let i=0;i<16;i++)time[i]=i*.03125;p.grossTime=time;p.grossVolume=volume;fillSteps();commitHistory()});
 mix.value=String(Math.round(fxUnit(p,'mix',1)*100));out.textContent=mix.value+'%';mix.addEventListener('pointerdown',()=>pushHistory('gross mix'));mix.addEventListener('input',()=>{if(hist.pending===null)pushHistory('gross mix');p.mix=+mix.value/100;out.textContent=mix.value+'%';const n=actx&&fxNodes.get(sl)?.get(actx);if(n){n.wet.gain.setTargetAtTime(p.mix,actx.currentTime,.015);n.dry.gain.setTargetAtTime(1-p.mix,actx.currentTime,.015)}});mix.addEventListener('change',()=>commitHistory());mix.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();toast('THIS CONTROL CANNOT BE AUTOMATED YET')});
 panel.__refreshFxDesign=draw;row.insertAdjacentElement('afterend',panel);fillSteps();
}
// Small truthful diagrams use the selected effect's own parameters.
function addFxIllustration(panel,sl){
 const kind=sl.fx;if(!['DISTORTION','VANTA CLIP','VANTA GOODIZER','VANTA SIDECHAIN','VANTA REVERB 2','REVERB','DELAY'].includes(kind))return;
 const c=document.createElement('canvas');c.className='insertFxGraph';c.width=480;c.height=150;c.setAttribute('aria-label',kind+' effect illustration');panel.prepend(c);
 function draw(){const x=c.getContext('2d'),w=c.width,h=c.height,p=sl.params||{},theme=getComputedStyle(document.body),color=k=>theme.getPropertyValue(k).trim();x.fillStyle=color('--field');x.fillRect(0,0,w,h);x.strokeStyle=color('--line2');x.lineWidth=1;for(let i=1;i<8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}for(let i=1;i<4;i++){x.beginPath();x.moveTo(0,i*h/4);x.lineTo(w,i*h/4);x.stroke()}x.strokeStyle=color('--red');x.lineWidth=2;x.beginPath();
 if(kind==='DISTORTION'||kind==='VANTA CLIP'||kind==='VANTA GOODIZER'){const mode=kind==='VANTA GOODIZER'?({A:.75,B:1,C:1.3,D:1.7}[p.mode||'A']||1):1,amount=Math.min(1,mixerAmount(p,kind==='VANTA CLIP'?.5:.4)*mode);for(let i=0;i<=240;i++){const v=(i/240*2-1),y=h/2-Math.tanh(v*(1+amount*16))*h*.44;if(i)x.lineTo(i*w/240,y);else x.moveTo(0,y)}}
 else if(kind==='DELAY'){const m=fxUnit(p,'mix',.28),fb=.9*fxUnit(p,'delayFeedback',0);for(let i=0;i<7;i++){const xx=15+i*(w-30)/7,amplitude=i===0?1:m*Math.pow(fb,i-1);x.moveTo(xx,h-8);x.lineTo(xx,h-8-amplitude*(h-20))}}
 else if(kind==='VANTA SIDECHAIN'){const d=Math.max(0,Math.min(.95,p.depth==null?.55:p.depth)),atk=Math.max(.005,p.attack||.025),rel=Math.max(.02,p.release||.24),period=Math.max(.125,(p.sideRateV1===1&&p.rate===0?0:(p.rate||.5))*60/(state.bpm||120)*4);for(let i=0;i<=240;i++){const t=i/240*period,level=t<atk?1-d+d*t/atk:t<period-rel?1:1-d*Math.min(1,(t-(period-rel))/rel),y=h-10-level*(h-20);if(i)x.lineTo(i*w/240,y);else x.moveTo(0,y)}}
 else{const decay=1.1+reverbValue(p,'damp',.3)*2;for(let i=0;i<=240;i++){const v=Math.pow(1-i/240,decay)*(p.mix==null?.3:p.mix),y=h/2-v*h*.43;if(i)x.lineTo(i*w/240,y);else x.moveTo(0,y)}for(let i=240;i>=0;i--){const v=Math.pow(1-i/240,decay)*(p.mix==null?.3:p.mix);x.lineTo(i*w/240,h/2+v*h*.43)}}x.stroke()}
 panel.__refreshFxDesign=draw;draw();
}
function installFxPanels(){cleanFaceCams();const container=document.getElementById('insertSlots');if(!container)return;const strips=Array.from(document.querySelectorAll('.mixStrip')),trackIndex=Math.max(0,strips.findIndex(x=>x.classList.contains('sel'))),tracks=window.__mixTracks||[];Array.from(container.querySelectorAll('.insertSlot')).forEach((row,j)=>{const select=row.querySelector('select'),sl=tracks[trackIndex]?.slots[j];if(!select||!sl)return;let panel=row.nextElementSibling;if(panel&&panel.classList.contains('advFxPanel'))return;if(!sl.fx)return;if(sl.fx==='VANTA FACE CAM'){renderFaceCam(row,sl);return}if(sl.fx==='VANTA GROSS'&&sl.params?.grossVersion===1){renderGrossFx(row,sl,j);return}if(sl.fx==='VANTA FUSE'||sl.fx==='VANTA SOFT CLIP'){renderColorFx(row,sl,j);return}panel=document.createElement('div');panel.className='advFxPanel';panel.style.cssText='display:flex;gap:7px;flex-wrap:wrap;align-items:center;padding:5px;border:1px solid var(--line);background:var(--field);font-size:7px;color:var(--dim)';const defs=sl.fx==='VANTA LAGGIFY'?[['mix','MIX',0,100,35],['amount','GRIT',0,100,40],['time','STUTTER',30,500,180]]:sl.fx==='VANTA SIDECHAIN'?[['depth','DEPTH',0,95,55],['attack','ATTACK',5,120,25],['release','RELEASE',30,600,240],['rate','RATE',12,100,50]]:sl.fx==='VANTA CLIP'||sl.fx==='VANTA GOODIZER'||sl.fx==='DISTORTION'?[['amount','AMOUNT',0,100,50]]:sl.fx==='VANTA REVERB 2'?[['mix','WET',0,100,30],['dry','DRY',0,100,75],['space','ROOM',0,100,40],['time','DECAY',30,1000,500],['preDelay','PRE',0,220,25],['damp','DAMP',0,100,35]]:sl.fx==='DELAY'?[['mix','WET',0,100,30],['delayFeedback','FEEDBACK',0,90,0],['time','TIME',30,1000,280]]:sl.fx==='REVERB'?[['mix','WET',0,100,30],['space','SPACE',0,100,40],['time','TIME',30,1000,280]]:sl.fx==='VANTA GROSS'?[['amount','CHOP',0,100,70]]:sl.fx==='PARAMETRIC EQ'?[['freq','FREQ',20,20000,1000],['q','WIDTH',20,1200,100],['amount','GAIN',0,100,50]]:sl.fx==='CHORUS'?[['chorusRate','RATE',0,100,9],['chorusDepth','DEPTH',0,100,0],['chorusMix','WET',0,100,70]]:sl.fx==='PHASER'?[['phaserFreq','CENTER',0,100,7],['phaserRate','RATE',0,100,9],['phaserDepth','DEPTH',0,100,0],['phaserMix','MIX',0,100,100]]:sl.fx==='COMPRESSOR'?[['compThreshold','THRESHOLD',-60,0,-20],['compRatio','RATIO',1,20,4],['compKnee','KNEE',0,40,30],['compAttack','ATTACK',0,1000,3],['compRelease','RELEASE',0,1000,250]]:[];sl.params=sl.params||{};defs.forEach(([key,label,min,max,def])=>{const isMs=key==='time'||key==='attack'||key==='release'||key==='preDelay';let value=sl.params[key];if(value==null)value=def;else if(isMs)value*=1000;else value=value*(max-min)+min;const wrap=document.createElement('label');wrap.textContent=label+' ';const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.value=Math.round(value);input.style.width='70px';input.addEventListener('pointerdown',e=>{if(e.button===0)pushHistory('mixer effect parameter')});wrap.appendChild(input);const out=document.createElement('b');function formatValue(){const v=+input.value;if(sl.fx==='PARAMETRIC EQ'){if(key==='freq')return Math.round(v)+' Hz';if(key==='q')return 'Q '+(v/100).toFixed(2);if(v===0&&sl.params.eqVersion!==2)return '0.0 dB (legacy)';return (v/100*18-9).toFixed(1)+' dB'}if(sl.fx==='CHORUS'){if(key==='chorusRate')return (.05+v/100*4.95).toFixed(2)+' Hz';if(key==='chorusDepth')return (v/100*12).toFixed(1)+' ms';return v+'%'}if(sl.fx==='PHASER'){if(key==='phaserFreq')return Math.round(100+v/100*7900)+' Hz';if(key==='phaserRate')return (.05+v/100*4.95).toFixed(2)+' Hz';return v+'%'}if(sl.fx==='COMPRESSOR'){if(key==='compRatio')return v+':1';if(key==='compThreshold'||key==='compKnee')return v+' dB';return v+' ms'}if(isMs)return v+' ms';return v+'%'}out.textContent=formatValue();wrap.appendChild(out);input.dataset.effectParam=key;input.dataset.fxIndex=j;input.setAttribute('aria-label',sl.fx+' '+label);input.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();
 if(!trackIndex||!effectAutoSupported(sl.fx,key)){toast('THIS CONTROL CANNOT BE AUTOMATED YET');return}
 addAutomation('fxParam',trackIndex,sl.fx+' '+label,input,null,{slot:j,fx:sl.fx,key,min,max,ms:isMs});});input.addEventListener('input',()=>{sl.params[key]=isMs?+input.value/1000:(+input.value-min)/(max-min);if(sl.fx==='PARAMETRIC EQ'&&key==='amount')sl.params.eqVersion=2;if(['VANTA CLIP','VANTA GOODIZER','DISTORTION'].includes(sl.fx)&&key==='amount')sl.params.amountV2=1;if(sl.fx==='VANTA SIDECHAIN'&&key==='rate')sl.params.sideRateV1=1;if(['REVERB','VANTA REVERB 2'].includes(sl.fx)){if(key==='space')sl.params.revSpaceV1=1;if(key==='damp')sl.params.revDampV1=1;if(key==='preDelay')sl.params.revPreV1=1}out.textContent=formatValue();if(key==='mix'&&sl._nodes&&sl._nodes.wet)sl._nodes.wet.gain.setTargetAtTime(sl.params.mix,sl._nodes.wet.context.currentTime,.01);if(key==='dry'&&sl._nodes&&sl._nodes.dry)sl._nodes.dry.gain.setTargetAtTime(sl.params.dry,sl._nodes.dry.context.currentTime,.01);if(key==='preDelay'&&sl._nodes&&sl._nodes.pre)sl._nodes.pre.delayTime.setTargetAtTime(sl.params.preDelay,sl._nodes.pre.context.currentTime,.01);if(key==='damp'&&sl._nodes&&sl._nodes.damp)sl._nodes.damp.frequency.setTargetAtTime(1600+(1-reverbValue(sl.params,'damp',.3))*15000,sl._nodes.damp.context.currentTime,.01);if(key==='depth'&&sl._nodes&&sl._nodes.pump)sl._nodes.pump.setTargetAtTime(1-sl.params.depth,sl._nodes.pump.context.currentTime,.02);if(sl.fx==='PARAMETRIC EQ'&&sl._nodes&&sl._nodes.filter){const filter=sl._nodes.filter,t=filter.context.currentTime;filter.frequency.setTargetAtTime(sl.params.freq==null?1000:20+sl.params.freq*19980,t,.012);filter.Q.setTargetAtTime(sl.params.q==null?1:(20+sl.params.q*1180)/100,t,.012);filter.gain.setTargetAtTime(insertEqGain(sl.params),t,.012)}if(key==='amount'&&sl._nodes&&sl._nodes.shaper&&['DISTORTION','VANTA CLIP','VANTA GOODIZER','VANTA LAGGIFY'].includes(sl.fx)){const n=sl._nodes,p=sl.params,mode=sl.fx==='VANTA GOODIZER'?({A:.75,B:1,C:1.3,D:1.7}[p.mode||'A']||1):1,amount=sl.fx==='VANTA LAGGIFY'?(p.amount||.35):mixerAmount(p,sl.fx==='VANTA CLIP'?.5:.4);n.shaper.curve=waveshaperCurve(Math.min(1,amount*mode),sl.fx==='VANTA LAGGIFY'?.5:false);if(n.compressor){const t=n.compressor.context.currentTime;n.compressor.threshold.setTargetAtTime(-26+mixerAmount(p,.5)*10,t,.01);n.compressor.ratio.setTargetAtTime(4+mixerAmount(p,.5)*10*mode,t,.01)}}if(sl.fx==='DELAY'&&sl._nodes){const n=sl._nodes,c=n.delay&&n.delay.context;if(c&&key==='time')n.delay.delayTime.setTargetAtTime(sl.params.time,c.currentTime,.015);if(c&&key==='delayFeedback'&&n.feedback)n.feedback.gain.setTargetAtTime(.9*sl.params.delayFeedback,c.currentTime,.015)}if(['CHORUS','PHASER','COMPRESSOR'].includes(sl.fx)&&sl._nodes)updateModernMixerFx(sl.fx,sl.params,sl._nodes,sl._nodes.compressor?.context||sl._nodes.wet?.context);if(panel.__refreshFxDesign)panel.__refreshFxDesign()});input.addEventListener('change',()=>{commitHistory();if(window.__rebuildMixerEffects)window.__rebuildMixerEffects()});panel.appendChild(wrap)});if(sl.fx==='VANTA SIDECHAIN'){const mode=document.createElement('select');mode.innerHTML='<option value="beat">BEAT PUMP</option><option value="audio">AUDIO TRIGGER</option>';mode.value=sl.params.mode||'beat';mode.onchange=()=>{sl.params.mode=mode.value;window.__rebuildMixerEffects&&window.__rebuildMixerEffects()};panel.append(' ',mode);const low=document.createElement('label');low.innerHTML='<input type="checkbox"> LOW-BAND KEY';low.querySelector('input').checked=!!sl.params.low;low.querySelector('input').onchange=()=>{sl.params.low=low.querySelector('input').checked;window.__rebuildMixerEffects&&window.__rebuildMixerEffects()};panel.append(' ',low)}if(sl.fx==='VANTA GOODIZER'){const mode=document.createElement('select');mode.innerHTML='<option>A</option><option>B</option><option>C</option><option>D</option>';mode.value=sl.params.mode||'A';mode.onchange=()=>{sl.params.mode=mode.value;window.__rebuildMixerEffects&&window.__rebuildMixerEffects();if(panel.__refreshFxDesign)panel.__refreshFxDesign()};panel.append(' MODE ',mode)}if(['CHORUS','PHASER','COMPRESSOR'].includes(sl.fx)){
 const cv=document.createElement('canvas');cv.className='insertFxGraph';cv.width=480;cv.height=160;cv.setAttribute('aria-label',sl.fx==='CHORUS'?'Chorus modulation illustration':sl.fx==='PHASER'?'Phaser response illustration':'Compressor transfer illustration');panel.prepend(cv);
 let graphFilter=null;try{const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(OC)graphFilter=new OC(1,1,44100).createBiquadFilter()}catch(e){}
 function drawModernGraph(){const x=cv.getContext('2d'),w=cv.width,h=cv.height,p=sl.params||{},t=getComputedStyle(document.body),color=n=>t.getPropertyValue(n).trim();x.fillStyle=color('--field');x.fillRect(0,0,w,h);x.lineWidth=1;x.strokeStyle=color('--line2');for(let i=1;i<6;i++){x.beginPath();x.moveTo(0,i*h/6);x.lineTo(w,i*h/6);x.stroke()}for(let i=1;i<8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}x.beginPath();x.strokeStyle=color('--red');x.lineWidth=2;
 if(sl.fx==='CHORUS'){const d=fxUnit(p,'chorusDepth',0),r=.05+fxUnit(p,'chorusRate',.09)*4.95;for(let i=0;i<=240;i++){const y=h*.5-Math.sin(i/240*Math.PI*2*(1+r*.8))*d*h*.42;if(i)x.lineTo(i*w/240,y);else x.moveTo(0,y)}}
 else if(sl.fx==='PHASER'&&graphFilter){const freq=100+fxUnit(p,'phaserFreq',(650-100)/7900)*7900,mix=fxUnit(p,'phaserMix',1),f=new Float32Array(160),m=new Float32Array(160),a=new Float32Array(160);graphFilter.type='allpass';graphFilter.frequency.value=freq;for(let i=0;i<f.length;i++)f[i]=20*Math.pow(1000,i/(f.length-1));graphFilter.getFrequencyResponse(f,m,a);for(let i=0;i<f.length;i++){const real=(1-mix)+mix*m[i]*Math.cos(a[i]),imag=mix*m[i]*Math.sin(a[i]),db=20*Math.log10(Math.max(.001,Math.hypot(real,imag))),y=(6-Math.max(-18,Math.min(6,db)))/24*h;if(i)x.lineTo(i*w/(f.length-1),y);else x.moveTo(0,y)}}
 else if(sl.fx==='COMPRESSOR'){const th=-60+60*fxUnit(p,'compThreshold',2/3),ratio=1+19*fxUnit(p,'compRatio',3/19),k=40*fxUnit(p,'compKnee',.75);for(let i=0;i<=240;i++){const db=-60+60*i/240,above=db-th;let gain=0;if(k&&above>-k/2&&above<k/2)gain=(1/ratio-1)*(above+k/2)*(above+k/2)/(2*k);else if(above>=k/2)gain=(1/ratio-1)*above;const y=h-(Math.max(-60,Math.min(0,db+gain))+60)/60*h;if(i)x.lineTo(i*w/240,y);else x.moveTo(0,y)}}
 x.stroke()}
 panel.__refreshFxDesign=drawModernGraph;drawModernGraph();
 }addFxIllustration(panel,sl);if((sl.fx==='VANTA LAGGIFY'||sl.fx==='VANTA GROSS')&&sl.params.grossVersion!==1){const legacy=document.createElement('button');legacy.type='button';legacy.textContent='UPGRADE TO VANTA GROSS';legacy.title='Replace this legacy effect with the new time and volume editor';legacy.onclick=()=>{if(!confirm('Replace this legacy effect with Vanta Gross? Its sound and legacy effect automation may change.'))return;pushHistory('upgrade gross');sl.fx='VANTA GROSS';sl.params={grossVersion:1,mix:1,grossTime:Array(16).fill(0),grossVolume:Array(16).fill(1)};commitHistory();if(window.__rebuildMixerEffects)window.__rebuildMixerEffects();if(window.__refreshMixer)window.__refreshMixer()};panel.appendChild(legacy)}if(sl.fx==='PARAMETRIC EQ'){
 const cv=document.createElement('canvas');cv.className='insertEqGraph';cv.width=480;cv.height=160;cv.setAttribute('aria-label','Selected insert EQ frequency response');panel.prepend(cv);
 let graphFilter=null;try{const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(OC)graphFilter=new OC(1,1,44100).createBiquadFilter()}catch(e){}
 function drawInsertEQ(){const x=cv.getContext('2d'),w=cv.width,h=cv.height,t=getComputedStyle(document.body),color=n=>t.getPropertyValue(n).trim();x.fillStyle=color('--field');x.fillRect(0,0,w,h);x.strokeStyle=color('--line2');x.lineWidth=1;for(let i=1;i<6;i++){x.beginPath();x.moveTo(0,i*h/6);x.lineTo(w,i*h/6);x.stroke()}for(let i=1;i<8;i++){x.beginPath();x.moveTo(i*w/8,0);x.lineTo(i*w/8,h);x.stroke()}if(!graphFilter)return;const p=sl.params||{},f=new Float32Array(160),m=new Float32Array(160),phase=new Float32Array(160);graphFilter.type='peaking';graphFilter.frequency.value=p.freq==null?1000:20+p.freq*19980;graphFilter.Q.value=p.q==null?1:(20+p.q*1180)/100;graphFilter.gain.value=insertEqGain(p);for(let i=0;i<f.length;i++)f[i]=20*Math.pow(1000,i/(f.length-1));graphFilter.getFrequencyResponse(f,m,phase);x.strokeStyle=color('--red');x.lineWidth=2;x.beginPath();for(let i=0;i<f.length;i++){const db=20*Math.log10(Math.max(1e-9,m[i])),y=(9-Math.max(-9,Math.min(9,db)))/18*h;if(i)x.lineTo(i*w/(f.length-1),y);else x.moveTo(0,y)}x.stroke()}
 panel.__refreshFxDesign=drawInsertEQ;drawInsertEQ();
 }if(sl.fx==='VANTA VISUALIZER'){const cv=document.createElement('canvas');cv.width=240;cv.height=56;cv.style.cssText='width:100%;height:44px;border:1px solid var(--line2);background:var(--field)';panel.appendChild(cv);const draw=()=>{if(!cv.isConnected)return;const x=cv.getContext('2d'),w=cv.width,h=cv.height;x.clearRect(0,0,w,h);const an=window.__visualizerInsert&&window.__visualizerInsert[trackIndex];if(an){const a=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(a);x.fillStyle=getComputedStyle(document.body).getPropertyValue('--red');for(let i=0;i<48;i++){const v=a[Math.floor(i/48*a.length)]||0;x.fillRect(i*w/48,h-v/255*h,w/48-1,v/255*h)}}setTimeout(draw,80)};draw()}row.insertAdjacentElement('afterend',panel)});}
function setup(){addCss();const pv=document.getElementById('playlistView');if(pv)observePlaylist();let waveThemeFrame=0;new MutationObserver(()=>{if(waveThemeFrame)return;waveThemeFrame=requestAnimationFrame(()=>{waveThemeFrame=0;if(A.audio.length)renderAdvanced()})}).observe(document.body,{attributes:true,attributeFilter:['data-theme']});const bpm=document.getElementById('bpm');if(bpm)bpm.addEventListener('change',renderAdvanced)
window.__installFxPanels=installFxPanels;const slots=document.getElementById('insertSlots');if(slots){new MutationObserver(()=>installFxPanels()).observe(slots,{childList:true,subtree:false});installFxPanels()}const strips=document.getElementById('mixStrips');if(strips)new MutationObserver(()=>setTimeout(installFxPanels,0)).observe(strips,{childList:true,subtree:true});const mixHead=document.querySelector('#mixerView .viewHead');if(mixHead&&!document.getElementById('sidechainRoute')){const wrap=document.createElement('label');wrap.id='sidechainRoute';wrap.style.cssText='display:flex;align-items:center;gap:5px;margin-left:auto;font-size:7px;color:var(--dim);letter-spacing:.08em';wrap.innerHTML='SC SEND <select aria-label="Route selected Mixer insert to sidechain" style="height:22px;font-size:7px"><option value="0">OFF</option>'+Array.from({length:16},(_,i)=>'<option value="'+(i+1)+'">INSERT '+(i+1)+'</option>').join('')+'</select>';mixHead.insertBefore(wrap,mixHead.querySelector('#openAmbient'));const select=wrap.querySelector('select');window.__syncSidechainUi=()=>{const i=Math.max(0,Array.from(document.querySelectorAll('.mixStrip')).findIndex(x=>x.classList.contains('sel')));select.value=String((window.__mixTracks[i]&&window.__mixTracks[i].sidechainTo)||0);select.disabled=i===0;select.title=i?'Send Insert '+i+' audio to a SIDECHAIN effect on the chosen insert':'Choose an Insert strip to configure a sidechain send'};select.onpointerdown=()=>pushHistory('sidechain routing');select.onchange=()=>{const i=Math.max(0,Array.from(document.querySelectorAll('.mixStrip')).findIndex(x=>x.classList.contains('sel')));if(window.__mixTracks[i])window.__mixTracks[i].sidechainTo=+select.value;commitHistory();window.__refreshSidechainRoutes&&window.__refreshSidechainRoutes()};window.__syncSidechainUi();const ms=document.getElementById('mixStrips');if(ms)new MutationObserver(()=>window.__syncSidechainUi&&window.__syncSidechainUi()).observe(ms,{childList:true,subtree:true})}if(mixHead&&!document.getElementById('openAmbient')){const btn=document.createElement('button');btn.id='openAmbient';btn.textContent='VANTA BED / AMBIENT';mixHead.appendChild(btn);btn.onclick=()=>{const p=document.getElementById('ambientPanel');p.classList.toggle('hidden')}}
const amb=document.createElement('section');amb.id='ambientPanel';amb.className='ambWrap hidden';amb.innerHTML='<div class="ambTitle"><span>VANTA BED / AMBIENT</span><button id="ambBypass">BYPASS</button></div><div class="ambMode ambWide"><button data-mode="aesthetic" class="on">AESTHETIC</button><button data-mode="industrial">INDUSTRIAL · RAGE</button><label><input type="checkbox" id="ambEnable"> ENABLE BED</label></div><label>LEVEL / MIX <input id="ambLevel" type="range" min="0" max="40" value="12"><output>12%</output></label><label>SENSITIVITY / REACTIVITY <input id="ambSensitivity" type="range" min="0" max="100" value="60"><output>60%</output></label><label>SPACE / REVERB <input id="ambSpace" type="range" min="0" max="100" value="35"><output>35%</output></label><label>FILTER / TONE <input id="ambTone" type="range" min="200" max="12000" value="2800"><output>2800 Hz</output></label><label>DUCKING <input id="ambDuck" type="range" min="0" max="100" value="35"><output>35%</output></label><div class="ambWide" style="font-size:7px;color:var(--dim)">PROJECT LISTENING · ENERGY + NOTE DENSITY · SAME LIVE / WAV ENGINE</div>';const mixView=document.getElementById('mixerView');if(mixView)mixView.insertBefore(amb,mixView.querySelector('.mixLayout'));
const synthHead=document.getElementById('synthHead');if(synthHead&&!document.getElementById('ambientSynthBtn')){const b=document.createElement('button');b.id='ambientSynthBtn';b.textContent='VANTA BED';b.title='Ambient project-listening texture synth';synthHead.appendChild(b);b.onclick=()=>{document.getElementById('ambientPanel').classList.toggle('hidden');if(document.body.dataset.view!=='mixer'){document.getElementById('sClose')?.click();window.__setAppView('mixer')}}}
const menu=document.getElementById('mainMenu');if(menu){const b=document.createElement('div');b.className='mi';b.textContent='VANTA BED / AMBIENT';b.onclick=()=>{window.__setAppView('mixer');document.getElementById('ambientPanel').classList.remove('hidden')};menu.appendChild(b)}
const bind=(id,key,scale,unit)=>{const e=document.getElementById(id);if(!e)return;e.value=key==='level'?Math.round(ambient[key]*100):key==='tone'?ambient[key]:Math.round(ambient[key]*100);e.nextElementSibling&&(e.nextElementSibling.textContent=e.value+(unit||'%'));e.oninput=()=>{ambient[key]=+e.value/scale;if(key==='tone')ambient[key]=+e.value;if(e.nextElementSibling)e.nextElementSibling.textContent=e.value+(unit||'%')}};
bind('ambLevel','level',100,'%');bind('ambSensitivity','sensitivity',100,'%');bind('ambSpace','space',100,'%');bind('ambTone','tone',1,' Hz');bind('ambDuck','duck',100,'%');document.getElementById('ambEnable').onchange=e=>ambient.enabled=e.target.checked;document.getElementById('ambBypass').onclick=()=>{ambient.mute=!ambient.mute;document.getElementById('ambBypass').textContent=ambient.mute?'BYPASSED':'BYPASS'};amb.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{ambient.mode=b.dataset.mode;amb.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('on',x===b))});
document.addEventListener('contextmenu',e=>{
 const knob=e.target.closest('.vknob,.flKnobDial');
 const input=e.target.closest('input[type=range]')||(knob&&knob.parentElement.querySelector('input[type=range]'));
 if(!input)return;
 const mix=input.closest('.mixStrip');
 if(mix){e.preventDefault();const idx=Array.from(document.querySelectorAll('.mixStrip')).indexOf(mix);if(idx<0)return;
  const pan=input.classList.contains('pan');addAutomation(pan?'mixerPan':'mixerVol',idx,(idx?'INSERT '+idx:'MASTER')+(pan?' PAN':' LEVEL'),input);return}
 if(input.id==='master'){e.preventDefault();addAutomation('mixerVol',0,'MASTER LEVEL',input);return}
 if(input.id==='cut'){e.preventDefault();addAutomation('filterCutoff',state.active,'FILTER CUTOFF',input);return}
 if(input.id==='chipCutoff'){e.preventDefault();addAutomation('chipCutoff',state.active,'CHIPBOX FILTER',input);return}
 if(input.id==='smpCutoff'){e.preventDefault();addAutomation('samplerCutoff',state.active,'SAMPLER FILTER',input);return}
 if(input.matches('#chipboxPanel [data-chip-field="depth"]')){e.preventDefault();addAutomation('chipFmDepth',state.active,'CHIPBOX FM DEPTH',input);return}
 if(input.closest('#synth,#fxRackView,#drumPanel')){e.preventDefault();toast('THIS CONTROL CANNOT BE AUTOMATED YET')}
});
const originalSched=scheduleWindow;scheduleWindow=function(from,to){originalSched(from,to);const ctx=ac();scheduleGrossRange(ctx,from,to,60/(state.bpm||120),beatToTime(from,ctx));if(state.transportMode==='song'&&window.__playlistClips){window.__schedulePlaylistAudio(ctx,outNode(),from,to,60/state.bpm,false)}scheduleLiveAmbient(ctx,from,to);applyAutoAt(currentPlayhead());if(state.playing)(window.__mixTracks||[]).forEach(t=>(t.slots||[]).forEach(sl=>{if(sl.fx==='VANTA SIDECHAIN'&&sl.params&&sl.params.mode==='audio'&&sl._nodes&&sl._nodes.pump){let rms=sl._nodes.detector?analyzerRms(sl._nodes.detector):liveEnergy();if(rms<.002)rms=liveEnergy();const v=1-(sl.params.depth||0)*Math.min(1,rms*4);sl._nodes.pump.setTargetAtTime(v,ctx.currentTime,Math.max(.01,sl.params.attack||.04))}}))};
const oldData=projectData;projectData=function(){const d=oldData();d.mixer=(window.__mixTracks||[]).map(t=>({vol:t.vol,pan:t.pan,mute:t.mute,solo:t.solo,phase:t.phase,sidechainTo:t.sidechainTo||0,slots:(t.slots||[]).map(q=>({fx:q.fx,on:q.on,params:q.params}))}));d.advancedPlaylist={audio:A.audio.map(({peaks,...x})=>x),automation:A.automation,appearance:A.appearance,fill:A.fill,customColor:A.customColor};d.ambient=ambient;return d};
window.__scheduleOfflineSidechain=function(ctx,renderStart,renderEnd,spb,masterOut){
 const tracks=window.__mixTracks||[],events=[];
 try{buildEvents().forEach(ev=>{const L=state.layers[ev.layer],ix=+(L&&L.patch&&L.patch.mixerInsert||0);if(ix>0)events.push({insert:ix,beat:ev.n.start,pitch:ev.n.pitch})})}catch(e){}
 state.layers.forEach((L,li)=>{if(!isDrumLayer(L))return;const ns=state.transportMode==='song'&&window.__playlistClips&&window.__playlistClips.length&&window.__playlistNotesForLayer?window.__playlistNotesForLayer(li):L.notes;ns.forEach(n=>{const pad=PITCH_MAX-n.pitch,d=state.drums[pad];if(d&&d.mixerInsert)events.push({insert:d.mixerInsert,beat:n.start,pitch:n.pitch})})});
 A.audio.forEach(c=>{if(!c.insert)return;const peaksA=c.peaks||[];if(!peaksA.length){events.push({insert:c.insert,beat:c.bar*4,pitch:36});return}const stride=Math.max(1,Math.floor(peaksA.length/24));let last=-999;for(let i=1;i<peaksA.length-1;i+=stride){if(peaksA[i]>.24&&peaksA[i]>=peaksA[i-1]&&peaksA[i]>=peaksA[i+1]&&i-last>stride*2){events.push({insert:c.insert,beat:c.bar*4+(i/peaksA.length)*c.len*4,pitch:36});last=i}}});
 tracks.forEach((source,ti)=>{if(!ti||!source.sidechainTo)return;const dst=+source.sidechainTo,chain=tracks[dst];if(!chain)return;window.__mixerOutput(ctx,dst,masterOut);(chain.slots||[]).forEach(sl=>{if(!sl||sl.fx!=='VANTA SIDECHAIN'||!sl.on||!sl.params||sl.params.mode!=='audio')return;const param=sl._nodes&&sl._nodes.pump;if(!param)return;const depth=Math.max(0,Math.min(.95,sl.params.depth==null?.55:sl.params.depth)),attack=Math.max(.005,sl.params.attack||.025),release=Math.max(.02,sl.params.release||.24);events.filter(ev=>ev.insert===ti&&ev.beat>=renderStart&&ev.beat<renderEnd&&(!sl.params.low||ev.pitch==null||ev.pitch<=48)).forEach(ev=>{const t=Math.max(0,(ev.beat-renderStart)*spb);param.setValueAtTime(1,t);param.linearRampToValueAtTime(1-depth,t+attack);param.setValueAtTime(1-depth,t+attack+.005);param.linearRampToValueAtTime(1,t+attack+release)})})})};
window.__preparePlaylistAudio=()=>Promise.all(A.audio.map(c=>decodeAsset(c.data,c.id).catch(()=>null)));
window.__restoreAdvanced=function(d){if(!d)return;A.audio=[];A.automation=[];buffers.clear();const x=d.advancedPlaylist||{};A.appearance=x.appearance||'accent';A.fill=x.fill||'detail';A.customColor=x.customColor||'#00e5ff';(x.audio||[]).forEach(cl=>{const c=Object.assign({gain:1,rate:1,trimStart:0,trimEnd:1,insert:0,loop:true,style:A.appearance,fill:A.fill},cl,{id:++audId});A.audio.push(c);assets.set(c.id,c.data);decodeAsset(c.data,c.id).then(async b=>{if(!state.loopSel)refreshEditedAudio([c.id]);if(b)c.peaks=await peaks(b);renderAdvanced()}).catch(()=>{})});A.automation=(x.automation||[]).map(c=>Object.assign(c,{id:++autoId}));Object.assign(ambient,d.ambient||{});setTimeout(renderAdvanced,100)};window.__snapshotAdvanced=()=>({audio:A.audio.map(({data,peaks,...c})=>c),automation:A.automation,appearance:A.appearance,fill:A.fill,customColor:A.customColor,ambient:Object.assign({},ambient)});window.__restoreAdvancedState=x=>{if(!x)return;A.audio=(x.audio||[]).map(c=>Object.assign({},c,{data:assets.get(c.id)||null})).filter(c=>c.data);A.automation=(x.automation||[]).map(c=>Object.assign({},c));A.appearance=x.appearance||'accent';A.fill=x.fill||'detail';A.customColor=x.customColor||'#00e5ff';Object.assign(ambient,x.ambient||{});A.audio.forEach(c=>decodeAsset(c.data,c.id).then(async b=>{if(b)c.peaks=await peaks(b);renderAdvanced()}).catch(()=>{}));renderAdvanced()};
const f=document.querySelector('#kitToSampler')?.parentElement;if(f&&!document.getElementById('kitToPlaylist')){const b=document.createElement('button');b.id='kitToPlaylist';b.textContent='SEND TO PLAYLIST';b.onclick=()=>{const n=kit.flat[kit.sel];if(n&&n.file){window.__setAppView('playlist');addAudio(n.file,0,barAt())}else toast('SELECT A SAMPLE FIRST')};f.insertBefore(b,document.getElementById('kitToSampler'))}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(setup,220));else setTimeout(setup,220);
})();
