/* Vanta Slicer: regions are stored with the patch, so history and projects retain them. */
(function () {
  'use strict';
  const token = name => getComputedStyle(document.body).getPropertyValue(name).trim();
  const ROOT = 60, MAX = Math.min(48, PITCH_MAX - ROOT + 1), LIMIT = 16 * 1024 * 1024;
  const cache = new Map(), loading = new Map();
  // Keep sample bytes out of every history snapshot. The session registry keeps
  // old samples available to undo, while project saves still embed the bytes.
  const historyIds=new Map(), historyData=new Map();let nextHistoryId=1;
  window.__slicerHistoryEncode=function(data){if(!historyIds.has(data)){const id=nextHistoryId++;historyIds.set(data,id);historyData.set(id,data)}return {__vantaSlicerSample:historyIds.get(data)}};
  window.__slicerHistoryDecode=function(ref){return historyData.get(ref.__vantaSlicerSample)||''};
  const fresh = at => ({ at, pitch: 0, reverse: false, level: 1, pan: 0, attack: .003, decay: .05, sustain: 1, release: .08 });
  function cfg(p) { if (!p.slicer) p.slicer = { slices: [fresh(0)] }; return p.slicer; }
  window.__ensureSlicer = cfg;
  function blank(ctx,pitch,t) { return {ctx,pitch,start:t,stopAt:0,oscs:[],release(){this.released=true;this.stopAt=ctx.currentTime+.01},stopNow(){this.stopAt=ctx.currentTime+.01},glideTo(){},setGlideHz(){},cutoff(){},pan(){}}; }
  async function decode(data) {
    if (!data) return null;
    if (cache.has(data)) return cache.get(data);
    if (loading.has(data)) return loading.get(data);
    const promise = (async () => {
      const b=atob(data), bytes=new Uint8Array(b.length);
      for(let i=0;i<b.length;i++) bytes[i]=b.charCodeAt(i);
      const buffer=await ac().decodeAudioData(bytes.buffer);
      if(buffer.duration>120 || buffer.numberOfChannels>2)throw new Error('Slicer supports mono or stereo samples up to 2 minutes');
      const peaks=new Float32Array(2000), pcm=buffer.getChannelData(0), step=Math.max(1,Math.ceil(pcm.length/1000));
      for(let i=0;i<1000;i++){let lo=0,hi=0;for(let j=i*step;j<Math.min((i+1)*step,pcm.length);j++){lo=Math.min(lo,pcm[j]);hi=Math.max(hi,pcm[j])}peaks[i*2]=lo;peaks[i*2+1]=hi}
      const rev=ac().createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate);
      for(let c=0;c<buffer.numberOfChannels;c++){const src=buffer.getChannelData(c),dst=rev.getChannelData(c);for(let i=0;i<src.length;i++)dst[i]=src[src.length-1-i];}
      const result={buffer,rev,peaks}; cache.set(data,result); return result;
    })();
    loading.set(data,promise); try{return await promise}finally{loading.delete(data)}
  }
  window.__prepareSlicer = async function () { await Promise.all(state.layers.map(L=>L.patch&&L.patch.engine==='slicer'&&L.patch.slicer&&L.patch.slicer.data ? decode(L.patch.slicer.data) : null)); };
  const previousVoice=createVoice;
  createVoice=function(ctx,out,patch,pitch,when,opts){
    if(!patch || patch.engine!=='slicer')return previousVoice(ctx,out,patch,pitch,when,opts);
    opts=opts||{}; const t=when==null?ctx.currentTime:when, c=cfg(patch), entry=cache.get(c.data), i=Math.round(pitch)-ROOT, s=c.slices&&c.slices[i];
    if(!entry||!s)return blank(ctx,pitch,t);
    const start=clamp(+s.at||0,0,1), end=clamp(i+1<c.slices.length?+c.slices[i+1].at:1,start,1), duration=(end-start)*entry.buffer.duration;
    if(duration<=0)return blank(ctx,pitch,t);
    const src=ctx.createBufferSource(), amp=ctx.createGain(), pan=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();
    src.buffer=s.reverse?entry.rev:entry.buffer;
    src.playbackRate.value=Math.pow(2,clamp(+s.pitch||0,-24,24)/12);
    if(pan.pan)pan.pan.value=clamp((+s.pan||0)+(opts.pan||0),-1,1);
    const level=Math.max(0,(opts.level!=null?opts.level:patch.level)*(opts.vel!=null?opts.vel:1)*(s.level==null?1:+s.level));
    const g=amp.gain, attack=Math.max(.001,+s.attack||0), decay=Math.max(.001,+s.decay||0), sustain=clamp(s.sustain==null?1:+s.sustain,0,1);
    g.setValueAtTime(.0001,t);g.linearRampToValueAtTime(Math.max(.0001,level),t+attack);g.linearRampToValueAtTime(Math.max(.0001,level*sustain),t+attack+decay);
    src.connect(amp);amp.connect(pan);
    if(patch.mixerInsert&&window.__mixerOutput)out=window.__mixerOutput(ctx,patch.mixerInsert,out);
    if(patch.fx&&opts.bypassFX!==true)pan.connect(fxBus(ctx,patch,out));else pan.connect(out);
    src.start(t,(s.reverse?1-end:start)*entry.buffer.duration,duration);
    const voice={ctx,pitch,start:t,stopAt:0,released:false,oscs:[{src}],amp,patch,level,velocity:opts.vel||1};
    voice.release=function(at){if(voice.released)return;voice.released=true;at=Math.max(t,at==null?ctx.currentTime:at);const r=Math.max(.004,+s.release||0);try{g.cancelScheduledValues(at);g.setValueAtTime(Math.max(.0001,g.value),at);g.exponentialRampToValueAtTime(.0001,at+r);src.stop(at+r+.01)}catch(e){}voice.stopAt=at+r+.01};
    voice.stopNow=function(at){at=Math.max(t,at==null?ctx.currentTime:at);try{g.cancelScheduledValues(at);g.setValueAtTime(Math.max(.0001,g.value),at);g.exponentialRampToValueAtTime(.0001,at+.006);src.stop(at+.008)}catch(e){}voice.stopAt=at+.01};
    voice.glideTo=voice.setGlideHz=voice.cutoff=function(){};voice.pan=function(v,at){if(pan.pan)pan.pan.setValueAtTime(clamp(v,-1,1),at||ctx.currentTime)};return voice;
  };
  let panel, selected=0, currentData=null, drag=null, cursor=0;
  const active=()=>layer()&&layer().patch;
  const $s=id=>document.getElementById(id);
  function draw(){
    if(!panel)return;const cv=$s('sliceWave'),x=cv.getContext('2d'),w=cv.width,h=cv.height,p=active(),c=p&&p.slicer,entry=c&&cache.get(c.data);
    x.fillStyle=token('--panel');x.fillRect(0,0,w,h);x.strokeStyle=token('--line2');x.beginPath();x.moveTo(0,h/2);x.lineTo(w,h/2);x.stroke();
    if(!entry){x.fillStyle=token('--dim');x.font='14px monospace';x.fillText('LOAD A SAMPLE TO BEGIN',18,h/2-12);return}
    const peaks=entry.peaks;x.strokeStyle=token('--red');x.beginPath();
    for(let i=0;i<w;i++){const k=Math.min(999,Math.floor(i*1000/w));x.moveTo(i,h/2-peaks[k*2+1]*h*.43);x.lineTo(i,h/2-peaks[k*2]*h*.43)}x.stroke();
    x.strokeStyle=token('--accentTxt2');x.globalAlpha=.55;x.setLineDash([4,4]);x.beginPath();x.moveTo(cursor*w,0);x.lineTo(cursor*w,h);x.stroke();x.setLineDash([]);x.globalAlpha=1;
    c.slices.forEach((s,i)=>{let px=s.at*w, next=(c.slices[i+1]?.at??1)*w;if(i===selected){x.fillStyle=token('--accentTxt2');x.globalAlpha=.12;x.fillRect(px,0,next-px,h);x.globalAlpha=1}x.strokeStyle=i===selected?token('--accentTxt2'):token('--hi');x.beginPath();x.moveTo(px+.5,0);x.lineTo(px+.5,h);x.stroke();x.fillStyle=i===selected?token('--accentTxt2'):token('--hi');x.font='12px monospace';x.fillText(String(i+1),px+4,14)});
  }
  function sync(){if(!panel)return;const p=active(),on=p&&p.engine==='slicer';panel.style.display=on?'block':'none';if(!on)return;const c=cfg(p);if(!Array.isArray(c.slices)||!c.slices.length)c.slices=[fresh(0)];if(currentData!==c.data){selected=0;currentData=c.data}selected=clamp(selected,0,c.slices.length-1);const s=c.slices[selected];$s('sliceName').textContent=c.name||'NO SAMPLE LOADED';$s('sliceSelected').textContent='SLICE '+(selected+1)+' / '+c.slices.length+'  ·  MIDI '+(ROOT+selected)+'  ·  CURSOR '+Math.round(cursor*100)+'%';['pitch','level','pan','attack','decay','sustain','release'].forEach(k=>{const el=panel.querySelector('[data-slice-param="'+k+'"]');el.value=s[k]==null?fresh(0)[k]:s[k];el.nextElementSibling.textContent=el.value});$s('sliceReverse').classList.toggle('on',!!s.reverse);$s('sliceReverse').setAttribute('aria-pressed',String(!!s.reverse));draw();if(c.data&&!cache.has(c.data))decode(c.data).then(()=>{if(active()===p)sync()}).catch(()=>toast('COULD NOT DECODE SLICER SAMPLE'));}
  window.__syncSlicerUI=sync;
  function edit(label,fn){const p=active();if(!p||p.engine!=='slicer')return;pushHistory(label);fn(cfg(p));commitHistory();sync();}
  function pos(e){const r=$s('sliceWave').getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,.9999)}
  function boot(){
    const sampler=$s('samplerPanel');if(!sampler||!$s('engineMode'))return setTimeout(boot,50);
    panel=document.createElement('section');panel.id='slicerPanel';panel.innerHTML=`<div class="slice-row"><strong>VANTA SLICER</strong><span id="sliceName">NO SAMPLE LOADED</span><button id="sliceLoad">LOAD SAMPLE</button><input id="sliceFile" type="file" accept="audio/*" hidden></div><canvas id="sliceWave" width="1000" height="180" tabindex="0" aria-label="Slice waveform. Click to select, double-click to add a marker, drag markers to move them."></canvas><div class="slice-help">CLICK SELECT · DOUBLE-CLICK ADD · DRAG MARKER · ARROWS MOVE CURSOR · ENTER ADD · NOTES C4 UP TRIGGER SLICES</div><div class="slice-row"><button id="sliceAdd">ADD AT CURSOR</button><button id="sliceGrid">GRID × 8</button><button id="sliceTransient">DETECT TRANSIENTS</button><button id="sliceDelete">DELETE MARKER</button><button id="sliceClear">CLEAR MARKERS</button><button id="sliceDump">SEND SEQUENCE TO PIANO ROLL</button></div><div class="slice-row"><strong id="sliceSelected"></strong><button id="sliceAudition">▶ AUDITION</button><button id="sliceReverse" aria-pressed="false">REVERSE</button></div><div class="slice-controls">${[['pitch','PITCH','-24','24','1'],['level','LEVEL','0','1','0.01'],['pan','PAN','-1','1','0.01'],['attack','ATTACK s','0','2','0.01'],['decay','DECAY s','0','2','0.01'],['sustain','SUSTAIN','0','1','0.01'],['release','RELEASE s','0','2','0.01']].map(a=>`<label>${a[1]}<input type="range" data-slice-param="${a[0]}" min="${a[2]}" max="${a[3]}" step="${a[4]}"><output></output></label>`).join('')}</div>`;sampler.parentNode.insertBefore(panel,sampler.nextSibling);
    const style=document.createElement('style');style.textContent=`#slicerPanel{display:none;padding:8px;background:var(--ink);border-top:1px solid var(--line2)}#slicerPanel .slice-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:7px}#slicerPanel strong{color:var(--accentTxt2);font-size:9px}#sliceName{flex:1;color:var(--hi);font-size:9px;overflow:hidden;text-overflow:ellipsis}#sliceWave{display:block;width:100%;height:150px;background:var(--panel);border:1px solid var(--line2);touch-action:none;cursor:crosshair}#slicerPanel .slice-help{color:var(--dim);font-size:8px;margin:5px 0 8px}#slicerPanel button.on{background:var(--red2);color:var(--onInk)}#slicerPanel .slice-controls{display:flex;gap:8px;flex-wrap:wrap}#slicerPanel label{display:flex;flex-direction:column;flex:1;min-width:75px;color:var(--hi);font-size:8px;gap:3px}#slicerPanel input[type=range]{width:100%}#slicerPanel output{color:var(--accentTxt2)}`;document.head.appendChild(style);
    $s('sliceLoad').onclick=()=>$s('sliceFile').click();$s('sliceFile').onchange=async e=>{const f=e.target.files[0],p=active();e.target.value='';if(!f||!p)return;if(f.size>LIMIT){toast('SLICER SAMPLE LIMIT IS 16 MB');return}try{const bytes=await f.arrayBuffer(),u=new Uint8Array(bytes);let str='';for(let i=0;i<u.length;i+=32768)str+=String.fromCharCode.apply(null,u.subarray(i,i+32768));const data=btoa(str);await decode(data);if(!state.layers.some(L=>L.patch===p))return;pushHistory('load slicer sample');p.slicer={name:f.name,data,slices:[fresh(0)]};commitHistory();selected=0;sync();toast('SLICER SAMPLE LOADED')}catch(err){toast(err.message&&err.message.startsWith('Slicer supports')?'SLICER: MONO/STEREO, MAX 2 MINUTES':'COULD NOT DECODE AUDIO FILE')}};
    const cv=$s('sliceWave');cv.addEventListener('pointerdown',e=>{const c=active()&&active().slicer;if(!c||!cache.has(c.data))return;const v=pos(e),r=cv.getBoundingClientRect(),near=c.slices.findIndex((s,i)=>i>0&&Math.abs(s.at-v)*r.width<8);cursor=v;selected=near>=0?near:Math.max(0,c.slices.findIndex((s,i)=>v>=s.at&&v<(c.slices[i+1]?.at??1)));if(near>0){pushHistory('move slice marker');window.__slicerEditing=true;drag={p:active(),i:near};cv.setPointerCapture(e.pointerId)}sync()});cv.addEventListener('pointermove',e=>{if(!drag||active()!==drag.p)return;const a=drag.p.slicer.slices,i=drag.i;a[i].at=clamp(pos(e),a[i-1].at+.001,(a[i+1]?.at??1)-.001);sync()});function end(){if(drag){drag=null;window.__slicerEditing=false;commitHistory()}}cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);cv.addEventListener('lostpointercapture',end);
    function addAt(v){const p=active(),c=p&&p.slicer;if(!c||!cache.has(c.data)||c.slices.length>=MAX||v<.001||c.slices.some(s=>Math.abs(s.at-v)<.003))return;edit('add slice marker',c=>{c.slices.push(fresh(v));c.slices.sort((a,b)=>a.at-b.at);selected=c.slices.findIndex(s=>s.at===v)})}
    cv.addEventListener('dblclick',e=>addAt(pos(e)));$s('sliceAdd').onclick=()=>addAt(cursor);cv.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();cursor=clamp(cursor+(e.key==='ArrowLeft'?-.01:.01),0,.999);sync()}else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();addAt(cursor)}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();$s('sliceDelete').click()}});
    $s('sliceDelete').onclick=()=>{if(selected>0)edit('delete slice marker',c=>{c.slices.splice(selected,1);selected--})};$s('sliceClear').onclick=()=>edit('clear slice markers',c=>{c.slices=[c.slices[0]];selected=0});$s('sliceGrid').onclick=()=>edit('grid slice',c=>{if(!cache.has(c.data))return;c.slices=Array.from({length:8},(_,i)=>fresh(i/8));selected=0});
    $s('sliceTransient').onclick=()=>edit('detect slices',c=>{const ent=cache.get(c.data);if(!ent)return;const d=ent.buffer.getChannelData(0),win=Math.max(128,Math.round(ent.buffer.sampleRate*.01)),energy=[];for(let i=0;i<d.length;i+=win){let sum=0;for(let j=i;j<Math.min(i+win,d.length);j++)sum+=d[j]*d[j];energy.push(Math.sqrt(sum/win))}let max=0;for(const v of energy)max=Math.max(max,v);const hits=[];let last=-100;for(let i=2;i<energy.length-1;i++){if(energy[i]>max*.12&&energy[i]>energy[i-1]*1.55&&energy[i]>energy[i-2]*1.8&&i-last>=10){hits.push(i*win/d.length);last=i;if(hits.length>=MAX-1)break}}c.slices=[fresh(0),...hits.filter(v=>v>.005&&v<.995).map(fresh)];selected=0;toast((c.slices.length-1)+' TRANSIENTS FOUND')});
    $s('sliceReverse').onclick=()=>edit('reverse slice',c=>{c.slices[selected].reverse=!c.slices[selected].reverse});panel.querySelectorAll('[data-slice-param]').forEach(el=>{el.addEventListener('pointerdown',()=>{pushHistory('slice '+el.dataset.sliceParam);window.__slicerEditing=true});el.addEventListener('input',()=>{const p=active();if(!p)return;cfg(p).slices[selected][el.dataset.sliceParam]=+el.value;el.nextElementSibling.textContent=el.value});el.addEventListener('change',()=>{window.__slicerEditing=false;commitHistory();sync()});el.addEventListener('pointercancel',()=>{window.__slicerEditing=false;commitHistory()});el.addEventListener('pointerup',()=>setTimeout(()=>{if(window.__slicerEditing&&!drag){window.__slicerEditing=false;commitHistory()}},0));el.addEventListener('keydown',()=>pushHistory('slice '+el.dataset.sliceParam))});
    $s('sliceAudition').onclick=()=>{const p=active();if(!p)return;const ctx=ac();if(ctx.state==='suspended')ctx.resume();const v=createVoice(ctx,masterChain(ctx),p,ROOT+selected,ctx.currentTime,{vel:.8});setTimeout(()=>v.release(ctx.currentTime),2000)};
    $s('sliceDump').onclick=()=>{const p=active(),c=p&&p.slicer,entry=c&&cache.get(c.data);if(!entry)return;pushHistory('slice sequence');const beats=entry.buffer.duration*state.bpm/60;const L=layer();c.slices.forEach((s,i)=>{let end=c.slices[i+1]?.at??1;L.notes.push(makeNote(ROOT+i,s.at*beats,Math.max(.01,(end-s.at)*beats),100))});commitHistory();requestDraw();requestLaneDraw();toast('SLICE SEQUENCE ADDED TO PIANO ROLL')};sync();
  }
  boot();
})();
