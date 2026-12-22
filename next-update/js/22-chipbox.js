/* CHIPBOX: compact original instruments inspired by BeepBox's instrument families.
   Uses Web Audio, not BeepBox's synthesizer or preset data. */
(function () {
  'use strict';
  const types = ['chip','pulse','supersaw','harmonics','string','spectrum','fm','noise','drumset'];
  const titles = ['Chip wave','Pulse width','Supersaw','Harmonics','Picked string','Spectrum','FM','Noise','Drumset'];
  const defaults = { type:'chip', wave:'square', width:.25, spread:20, shape:0, ratio:2, depth:2, decay:1.2,
    noise:'white', harmonics:[1,.4,.25,.15,.1,.06,.03,.02], spectrum:[1,.7,.5,.35,.25,.18,.1,.05] };
  const waveCache = new WeakMap(), noiseCache = new WeakMap(), stringCache = new WeakMap();
  function config(p) {
    if (!p.chipbox) p.chipbox = JSON.parse(JSON.stringify(defaults));
    const c=p.chipbox;
    if (!types.includes(c.type)) c.type='chip';
    if (!Array.isArray(c.harmonics)) c.harmonics=defaults.harmonics.slice();
    if (!Array.isArray(c.spectrum)) c.spectrum=defaults.spectrum.slice();
    return c;
  }
  window.__ensureChipbox=config;
  function number(v,fallback,min,max) { v=Number(v);return Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback; }
  function cacheFor(map,ctx) {let cache=map.get(ctx);if(!cache){cache=new Map();map.set(ctx,cache)}return cache;}
  function pulseWave(ctx,width) {
    width=number(width,.25,.05,.95);const key='pulse:'+width.toFixed(3), cache=cacheFor(waveCache,ctx);
    if(cache.has(key))return cache.get(key);
    const re=new Float32Array(65),im=new Float32Array(65);
    for(let n=1;n<65;n++){re[n]=Math.sin(2*Math.PI*n*width)/(Math.PI*n);im[n]=(1-Math.cos(2*Math.PI*n*width))/(Math.PI*n)}
    const wave=ctx.createPeriodicWave(re,im);cache.set(key,wave);if(cache.size>80)cache.delete(cache.keys().next().value);return wave;
  }
  function partialWave(ctx,values,spectrum) {
    const vals=Array.from({length:8},(_,i)=>number(values[i],0,0,1));
    const key=(spectrum?'s:':'h:')+vals.join(','),cache=cacheFor(waveCache,ctx);if(cache.has(key))return cache.get(key);
    const re=new Float32Array(65),im=new Float32Array(65);
    if(spectrum){const limits=[1,3,5,8,12,19,31,64];for(let n=1;n<65;n++){const band=limits.findIndex(limit=>n<=limit);im[n]=vals[band]/Math.sqrt(n)}}
    else vals.forEach((v,i)=>{im[i+1]=v});
    // A zero spectrum is intentionally silent, rather than normalized to an arbitrary wave.
    const wave=ctx.createPeriodicWave(re,im,{disableNormalization:false});cache.set(key,wave);if(cache.size>80)cache.delete(cache.keys().next().value);return wave;
  }
  function noiseBuffer(ctx,color) {
    const cache=cacheFor(noiseCache,ctx),key=color||'white';if(cache.has(key))return cache.get(key);
    const b=ctx.createBuffer(1,Math.round(ctx.sampleRate*2),ctx.sampleRate),a=b.getChannelData(0);let seed=0x1248357, low=0;
    for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/2147483648-1;low=.985*low+.15*white;a[i]=key==='pink'?Math.max(-1,Math.min(1,low)):key==='metal'?(white>0?1:-1)*.65:white}
    cache.set(key,b);return b;
  }
  function stringBuffer(ctx,pitch,decay) {
    const cache=cacheFor(stringCache,ctx),key=Math.round(pitch)+':'+number(decay,1.2,.2,3).toFixed(2);if(cache.has(key))return cache.get(key);
    const hz=freqOf(pitch),period=Math.max(2,Math.round(ctx.sampleRate/hz)),len=Math.round(ctx.sampleRate*2),b=ctx.createBuffer(1,len,ctx.sampleRate),a=b.getChannelData(0);
    let seed=(pitch*991+12345)>>>0;for(let i=0;i<period;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=(seed/2147483648-1)*.6}
    const damp=Math.pow(.001,period/(ctx.sampleRate*number(decay,1.2,.2,3)));
    for(let i=period;i<len;i++)a[i]=(a[i-period]+a[i-period+1])*.5*damp;
    cache.set(key,b);if(cache.size>32)cache.delete(cache.keys().next().value);return b;
  }
  function createChipVoice(ctx,out,patch,pitch,when,opts) {
    opts=opts||{};const c=config(patch),t=when==null?ctx.currentTime:when,base=freqOf(pitch),sources=[],tuned=[],sum=ctx.createGain();let filter, fmDepthParam=null;sum.gain.value=1;
    function osc(type,ratio,amount,wave,detune) {
      const src=ctx.createOscillator(),g=ctx.createGain();if(wave)src.setPeriodicWave(wave);else src.type=type;
      src.frequency.setValueAtTime(Math.max(1,base*ratio),t);src.detune.value=detune||0;g.gain.value=amount;src.connect(g);g.connect(sum);sources.push(src);tuned.push({param:src.frequency,ratio});src.start(t);return src;
    }
    function noise(color,amount,loop) {const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=noiseBuffer(ctx,color);src.loop=!!loop;g.gain.value=amount;src.connect(g);g.connect(sum);sources.push(src);src.start(t);return src;}
    const width=number(c.width,.25,.05,.95);
    if(c.type==='chip')osc(['square','triangle','sawtooth','sine'].includes(c.wave)?c.wave:'square',1,.65);
    else if(c.type==='pulse')osc('sine',1,.65,pulseWave(ctx,width));
    else if(c.type==='supersaw') {
      const spread=number(c.spread,20,0,50),shape=number(c.shape,0,0,1),pw=shape>.5?pulseWave(ctx,width):null;
      for(let i=-2;i<=2;i++)osc('sawtooth',1,.16,pw,i*spread/2);
    } else if(c.type==='harmonics'||c.type==='spectrum')osc('sine',1,.65,partialWave(ctx,c[c.type],c.type==='spectrum'));
    else if(c.type==='string') {const src=ctx.createBufferSource();src.buffer=stringBuffer(ctx,pitch,c.decay);src.connect(sum);sources.push(src);tuned.push({param:src.playbackRate,ratio:1/base});src.start(t);}
    else if(c.type==='fm') {
      const car=osc('sine',1,.65),ratio=number(c.ratio,2,.5,8),depth=number(c.depth,2,0,8),mod=ctx.createOscillator(),gain=ctx.createGain(),hzScale=ctx.createGain();
      mod.frequency.value=base*ratio;gain.gain.value=depth;hzScale.gain.value=base;fmDepthParam=gain.gain;mod.connect(gain);gain.connect(hzScale);hzScale.connect(car.frequency);sources.push(mod);tuned.push({param:mod.frequency,ratio},{param:hzScale.gain,ratio:1});mod.start(t);
    } else if(c.type==='noise')noise(['white','pink','metal'].includes(c.noise)?c.noise:'white',.4,true);
    else {
      const pc=((Math.round(pitch)%12)+12)%12;
      const kind=pc===0?'kick':pc===2?'snare':pc===9?'tom':'hat';
      if(kind==='kick'||kind==='tom') {const src=osc('sine',1,.7);const start=kind==='kick'?150:210,end=kind==='kick'?48:100;src.frequency.setValueAtTime(start,t);src.frequency.exponentialRampToValueAtTime(end,t+.14);}
      else {noise('white',kind==='snare'?.48:.28,false);if(kind==='snare')osc('triangle',.65,.22)}
      const hit=ctx.createGain(),dec=kind==='hat'?.055:kind==='snare'?.18:.32;hit.gain.setValueAtTime(1,t);hit.gain.exponentialRampToValueAtTime(.0001,t+dec);sum.connect(hit); // route through the drum's own transient envelope
      hit.connect(filterInput());
    }
    function filterInput(){if(!filter){filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=number(patch.filter&&patch.filter.cutoff,10000,20,20000);filter.Q.value=number(patch.filter&&patch.filter.q,.7,.1,24)}return filter;}
    if(c.type!=='drumset')sum.connect(filterInput());
    const amp=ctx.createGain(),panner=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();filter.connect(amp);amp.connect(panner);
    if(panner.pan)panner.pan.value=clamp((opts.pan||0)+((patch.pan||0)/100),-1,1);
    if(patch.mixerInsert&&window.__mixerOutput)out=window.__mixerOutput(ctx,patch.mixerInsert,out);
    if(patch.fx&&opts.bypassFX!==true)panner.connect(fxBus(ctx,patch,out));else panner.connect(out);
    const env=patch.env||{},A=number(env.a,.004,.001,2),D=number(env.d,.2,.005,3),S=number(env.s,.7,0,1),R=number(env.r,.18,.004,4),peak=Math.max(0,number(opts.level,patch.level==null?.8:patch.level,0,1)*number(opts.vel,1,0,1)*.85),g=amp.gain;
    if(peak===0)g.setValueAtTime(0,t);else{g.setValueAtTime(.0001,t);g.linearRampToValueAtTime(peak,t+A);g.linearRampToValueAtTime(Math.max(.0001,peak*S),t+A+D)}
    const v={ctx,patch,pitch,start:t,amp,panner,filt:filter,oscs:sources.map(src=>({src})),released:false,stopAt:0,chipFmDepth:fmDepthParam,level:peak,velocity:opts.vel==null?1:opts.vel};
    function stop(at){sources.forEach(src=>{try{src.stop(at)}catch(e){}})}
    v.release=function(at,tail){if(!Number.isFinite(at))return;at=Math.max(t,at);if(!v.released){v.released=true;const elapsed=at-t,cv=elapsed<A?Math.max(.0001,peak*elapsed/A):elapsed<A+D?Math.max(.0001,peak*(1-(1-S)*(elapsed-A)/D)):Math.max(.0001,peak*S);if(peak>0){g.cancelScheduledValues(at);g.setValueAtTime(cv,at);g.exponentialRampToValueAtTime(.0001,at+R)}v.stopAt=at+R+.02;v.silentAt=at+R}if(tail&&tail+R+.02>v.stopAt)v.stopAt=tail+R+.02;stop(v.stopAt)};
    v.stopNow=function(at){at=Math.max(t,at==null?ctx.currentTime:at);try{if(peak>0){g.cancelScheduledValues(at);g.setValueAtTime(Math.max(.0001,g.value),at);g.exponentialRampToValueAtTime(.0001,at+.008)}}catch(e){}v.stopAt=at+.02;stop(v.stopAt)};
    v.glideTo=function(target,duration,at){at=Math.max(t,at==null?ctx.currentTime:at);const from=freqOf(v.pitch),to=freqOf(target);tuned.forEach(o=>{try{o.param.cancelScheduledValues(at);o.param.setValueAtTime(Math.max(.001,from*o.ratio),at);o.param.exponentialRampToValueAtTime(Math.max(.001,to*o.ratio),at+Math.max(.008,duration||.05))}catch(e){}});v.pitch=target};
    v.setGlideHz=function(hz){v.glideTo(69+12*Math.log2(Math.max(1,hz)/440),.02,ctx.currentTime)};
    v.cutoff=(hz,at)=>filter.frequency.setTargetAtTime(clamp(hz,20,20000),at==null?ctx.currentTime:at,.01);
    v.pan=(p,at)=>{if(panner.pan)panner.pan.setValueAtTime(clamp(p,-1,1),at==null?ctx.currentTime:at)};
    if(ctx===actx&&sources.length){let left=sources.length;sources.forEach(src=>src.addEventListener('ended',()=>{if(--left===0)queueFinishedSynthVoice(ctx,panner,filter)},{once:true}))}
    return v;
  }
  const oldVoice=createVoice;
  createVoice=function(ctx,out,patch,pitch,when,opts){return patch&&patch.engine==='chipbox'?createChipVoice(ctx,out,patch,pitch,when,opts):oldVoice(ctx,out,patch,pitch,when,opts)};

  let panel;
  const byId=id=>document.getElementById(id);
  const active=()=>layer()&&layer().patch;
  const typeInfo={
    chip:'Classic oscillator waves for melodies and bass.',
    pulse:'Adjust the pulse duty cycle for a hollow or buzzy tone.',
    supersaw:'Five detuned oscillators; choose saw or pulse shape.',
    harmonics:'Mix the first eight harmonics of a pitched waveform.',
    string:'A short synthesized plucked string with adjustable decay.',
    spectrum:'Shape eight logarithmic harmonic bands of a pitched spectrum.',
    fm:'Two-operator frequency modulation: carrier and modulator.',
    noise:'Continuous noise shaped by the envelope and filter.',
    drumset:'C = kick · D = snare · A = tom · other notes = hi-hat (repeats each octave).'
  };
  function sync() {
    if(!panel)return;const p=active(),on=!!p&&p.engine==='chipbox';panel.style.display=on?'block':'none';if(!on)return;
    const c=config(p);byId('chipType').value=c.type;byId('chipDescription').textContent=typeInfo[c.type];
    panel.querySelectorAll('[data-chip-modes]').forEach(el=>{el.hidden=!el.dataset.chipModes.split(' ').includes(c.type)});
    panel.querySelectorAll('[data-chip-field]').forEach(el=>{const key=el.dataset.chipField;el.value=c[key]==null?defaults[key]:c[key];const out=el.parentNode.querySelector('output');if(out)out.textContent=el.value});
    panel.querySelectorAll('[data-chip-env]').forEach(el=>{const key=el.dataset.chipEnv;el.value=p.env[key];el.parentNode.querySelector('output').textContent=el.value});
    const cutoff=byId('chipCutoff');cutoff.value=p.filter.cutoff;cutoff.parentNode.querySelector('output').textContent=Math.round(p.filter.cutoff)+' Hz';
    panel.querySelectorAll('[data-chip-partial]').forEach(el=>{const group=el.dataset.group,ix=+el.dataset.chipPartial;el.value=number(c[group][ix],0,0,1);el.parentNode.querySelector('output').textContent=el.value});
  }
  window.__syncChipboxUI=sync;
  function startEdit(label){pushHistory(label);window.__chipboxEditing=true}
  function endEdit(){window.__chipboxEditing=false;commitHistory()}
  function control(el,apply){
    el.addEventListener('pointerdown',()=>startEdit('chipbox control'));
    el.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))pushHistory('chipbox control')});
    el.addEventListener('input',()=>{const p=active();if(!p||p.engine!=='chipbox')return;if(hist.pending===null)pushHistory('chipbox control');apply(p,el);const o=el.parentNode.querySelector('output');if(o)o.textContent=el===byId('chipCutoff')?el.value+' Hz':el.value});
    el.addEventListener('change',()=>{endEdit();sync()});el.addEventListener('pointercancel',endEdit);
    el.addEventListener('pointerup',()=>setTimeout(()=>{if(window.__chipboxEditing)endEdit()},0));
  }
  function boot() {
    const sampler=byId('samplerPanel');if(!sampler||!byId('engineMode'))return setTimeout(boot,50);
    panel=document.createElement('section');panel.id='chipboxPanel';
    panel.innerHTML=`<div class="chip-head"><strong>CHIPBOX</strong><span>BEEPBOX-INSPIRED · VANTA SYNTHESIS</span><label>INSTRUMENT <select id="chipType">${types.map((v,i)=>`<option value="${v}">${titles[i].toUpperCase()}</option>`).join('')}</select></label><button id="chipAudition">▶ AUDITION C4</button></div>
      <div id="chipDescription"></div><div class="chip-controls">
      <label data-chip-modes="chip">WAVE<select data-chip-field="wave"><option value="square">SQUARE</option><option value="triangle">TRIANGLE</option><option value="sawtooth">SAW</option><option value="sine">SINE</option></select></label>
      <label data-chip-modes="pulse supersaw">PULSE WIDTH<input data-chip-field="width" type="range" min="0.05" max="0.95" step="0.01"><output></output></label>
      <label data-chip-modes="supersaw">SPREAD · CENTS<input data-chip-field="spread" type="range" min="0" max="50" step="1"><output></output></label>
      <label data-chip-modes="supersaw">SHAPE<select data-chip-field="shape"><option value="0">SAW</option><option value="1">PULSE</option></select></label>
      <label data-chip-modes="fm">FM RATIO<input data-chip-field="ratio" type="range" min="0.5" max="8" step="0.1"><output></output></label>
      <label data-chip-modes="fm">FM DEPTH<input data-chip-field="depth" type="range" min="0" max="8" step="0.1"><output></output></label>
      <label data-chip-modes="string">STRING DECAY · SEC<input data-chip-field="decay" type="range" min="0.2" max="3" step="0.05"><output></output></label>
      <label data-chip-modes="noise">NOISE COLOR<select data-chip-field="noise"><option value="white">WHITE</option><option value="pink">PINK</option><option value="metal">METAL</option></select></label>
      <label>LOW-PASS · HZ<input id="chipCutoff" type="range" min="100" max="20000" step="100"><output></output></label>
      </div>
      <div class="chip-bandwrap" data-chip-modes="harmonics"><div class="chip-caption">HARMONIC LEVELS</div><div class="chip-bands">${Array.from({length:8},(_,i)=>`<label>${i+1}<input data-chip-partial="${i}" data-group="harmonics" type="range" min="0" max="1" step="0.05"><output></output></label>`).join('')}</div></div>
      <div class="chip-bandwrap" data-chip-modes="spectrum"><div class="chip-caption">SPECTRUM BANDS · LOW TO HIGH</div><div class="chip-bands">${Array.from({length:8},(_,i)=>`<label>${i+1}<input data-chip-partial="${i}" data-group="spectrum" type="range" min="0" max="1" step="0.05"><output></output></label>`).join('')}</div></div>
      <div class="chip-caption">AMPLITUDE ENVELOPE</div><div class="chip-controls">${[['a','ATTACK · SEC',.001,2,.005],['d','DECAY · SEC',.005,3,.005],['s','SUSTAIN',0,1,.01],['r','RELEASE · SEC',.005,4,.005]].map(a=>`<label>${a[1]}<input data-chip-env="${a[0]}" type="range" min="${a[2]}" max="${a[3]}" step="${a[4]}"><output></output></label>`).join('')}</div>`;
    sampler.parentNode.insertBefore(panel,sampler.nextSibling);
    const style=document.createElement('style');style.textContent=`#chipboxPanel{display:none;padding:10px;background:var(--ink);border-top:1px solid var(--line2)}#chipboxPanel .chip-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#chipboxPanel .chip-head strong,#chipboxPanel .chip-caption{color:var(--accentTxt2);font-size:9px;letter-spacing:.1em}#chipboxPanel .chip-head span{flex:1;color:var(--hi);font-size:8px}#chipboxPanel .chip-head label{display:flex;align-items:center;gap:5px;min-width:210px}#chipDescription{color:var(--hi);font-size:9px;padding:10px 0}#chipboxPanel .chip-controls,#chipboxPanel .chip-bands{display:flex;flex-wrap:wrap;gap:8px}#chipboxPanel .chip-controls label,#chipboxPanel .chip-bands label{display:flex;flex-direction:column;gap:3px;flex:1;min-width:95px;color:var(--hi);font-size:8px}#chipboxPanel .chip-bands label{min-width:45px}#chipboxPanel input[type=range]{width:100%}#chipboxPanel output{color:var(--accentTxt2)}#chipboxPanel .chip-caption{margin:12px 0 5px}#chipboxPanel [hidden]{display:none!important}`;document.head.appendChild(style);
    byId('chipType').addEventListener('change',e=>{const p=active();if(!p)return;pushHistory('chipbox instrument');config(p).type=e.target.value;commitHistory();sync()});
    panel.querySelectorAll('[data-chip-field]').forEach(el=>control(el,(p,e)=>{config(p)[e.dataset.chipField]=e.tagName==='SELECT'&&e.dataset.chipField!=='shape'?e.value:+e.value}));
    panel.querySelectorAll('[data-chip-env]').forEach(el=>control(el,(p,e)=>{p.env[e.dataset.chipEnv]=+e.value}));
    panel.querySelectorAll('[data-chip-partial]').forEach(el=>control(el,(p,e)=>{config(p)[e.dataset.group][+e.dataset.chipPartial]=+e.value}));
    control(byId('chipCutoff'),(p,e)=>{p.filter.cutoff=+e.value});
    byId('chipAudition').addEventListener('click',()=>{const p=active();if(!p)return;const ctx=ac();if(ctx.state==='suspended')ctx.resume();const v=createVoice(ctx,masterChain(ctx),p,60,ctx.currentTime,{vel:.8});v.release(ctx.currentTime+.45)});
    sync();
  }
  boot();
})();
