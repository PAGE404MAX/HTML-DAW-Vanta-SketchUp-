/* Local MIDI browsing and isolated, explicitly triggered previews. */
(function () {
  'use strict';
  const box = document.getElementById('midiBrowser');
  if (!box) return;
  const MAX_BYTES = 2 * 1024 * 1024, MAX_PREVIEW_NOTES = 128, MAX_POLYPHONY = 16;
  let files = [], selected = null, loaded = null, loadToken = 0, query = '', playing = null, dragged = null;
  box.innerHTML = '<div class="midiToolbar"><button type="button" id="midiFolder">LOAD FOLDER…</button><button type="button" id="midiFiles">FILES…</button><button type="button" id="midiClear" aria-label="Clear MIDI files">×</button></div>' +
    '<input id="midiFolderInput" type="file" webkitdirectory multiple hidden><input id="midiFilesInput" type="file" accept=".mid,.midi,audio/midi,audio/x-midi" multiple hidden>' +
    '<div class="midiFileList" aria-label="MIDI files"></div><div class="midiName">SELECT A MIDI FILE</div>' +
    '<canvas id="midiPreviewCanvas" width="560" height="200" role="img" aria-label="MIDI note preview"></canvas>' +
    '<p class="midiHint">Whole file · shaded area = first 3 seconds</p><div class="midiActions"><button type="button" id="midiPlay" disabled>PREVIEW 3s</button><button type="button" id="midiStop" disabled>STOP</button><button type="button" id="midiImport" disabled>IMPORT</button></div>' +
    '<p class="midiStatus" role="status" aria-live="polite">Choose a local MIDI folder or files. Preview uses the active instrument, dry.</p>' +
    '<p class="midiHint">Drag to piano roll or IMPORT · adds layers and sets MIDI tempo. Files stay on this device for this session.</p>';
  const $ = s => box.querySelector(s), list = $('.midiFileList'), canvas = $('#midiPreviewCanvas'), status = $('.midiStatus');
  const playButton = $('#midiPlay'), stopButton = $('#midiStop'), importButton = $('#midiImport');
  function setStatus(text) { status.textContent = text; }
  function controls() { playButton.disabled = !loaded; importButton.disabled = !loaded; stopButton.disabled = !playing; }
  function stop() {
    const old = playing; playing = null;
    if (old) {
      clearTimeout(old.timer);
      const t = old.ctx.currentTime;
      try { old.gate.gain.cancelScheduledValues(t); old.gate.gain.setValueAtTime(old.gate.gain.value, t); old.gate.gain.linearRampToValueAtTime(0, t + .008); } catch (e) {}
      old.voices.forEach(v => { try { v.stopNow(t); } catch (e) {} });
      setTimeout(() => { try { old.gate.disconnect(); } catch (e) {} }, 80);
      setStatus('Preview stopped.');
    }
    controls();
  }
  // Match the existing importer: track+channel parts are ranked by note
  // count, limited to eight and octave-shifted into the roll's pitch range.
  function previewNotes(parsed) {
    const parts = [];
    parsed.tracks.forEach(tr => Object.keys(tr.channels).forEach(ch => {
      const notes = tr.channels[ch]; if (!notes.length) return;
      let lo = 127, hi = 0;
      notes.forEach(n => { lo = Math.min(lo,n.pitch); hi = Math.max(hi,n.pitch); });
      parts.push({notes,lo,hi});
    }));
    parts.sort((a,b) => b.notes.length-a.notes.length);
    const out = [];
    parts.slice(0,8).forEach((p,part) => {
      let shift=0;
      while(p.hi+shift>PITCH_MAX) shift-=12;
      while(p.lo+shift<PITCH_MIN) shift+=12;
      if(p.lo+shift<PITCH_MIN)shift=PITCH_MIN-p.lo;
      if(p.hi+shift>PITCH_MAX)shift=PITCH_MAX-p.hi;
      p.notes.forEach(n => out.push({pitch:clamp(n.pitch+shift,PITCH_MIN,PITCH_MAX),start:n.start,len:n.len,vel:n.vel,part}));
    });
    out.sort((a,b) => a.start-b.start || a.pitch-b.pitch);
    return out;
  }
  function draw() {
    const c = canvas.getContext('2d'), w=canvas.width, h=canvas.height;
    const css=getComputedStyle(document.body), color=(name,fallback)=>css.getPropertyValue(name).trim()||fallback;
    c.clearRect(0,0,w,h); c.fillStyle=color('--field','#181818'); c.fillRect(0,0,w,h);
    if (!loaded || !loaded.notes.length) { canvas.setAttribute('aria-label','No MIDI note preview'); return; }
    const notes=loaded.notes, end=notes.reduce((v,n)=>Math.max(v,n.start+n.len),0), firstBeats=3*loaded.bpm/60;
    const maxBeat=Math.max(end,firstBeats,1), lo=notes.reduce((v,n)=>Math.min(v,n.pitch),127),hi=notes.reduce((v,n)=>Math.max(v,n.pitch),0);
    const count=Math.max(hi-lo+1,12), row=h/count;
    c.fillStyle=color('--accentSoft','rgba(255,0,0,.12)'); c.fillRect(0,0,Math.min(w,firstBeats/maxBeat*w),h);
    c.strokeStyle=color('--line2','#555'); c.lineWidth=1;
    for(let i=0;i<=4;i++){const x=Math.round(w*i/4)+.5;c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
    c.fillStyle=color('--hi','#eee');
    notes.slice(0,30000).forEach(n=>{const x=n.start/maxBeat*w,y=h-(n.pitch-lo+1)*row;c.globalAlpha=.60+(n.part%3)*.14;c.fillRect(x,Math.max(0,y),Math.max(2,n.len/maxBeat*w),Math.max(2,row-1))});
    c.globalAlpha=1;
    canvas.setAttribute('aria-label','MIDI note preview: '+notes.length+' imported notes, '+loaded.bpm+' BPM. Shaded area is the first three seconds.');
  }
  function render(q) {
    query=(q||'').toLowerCase();
    const focused=list.contains(document.activeElement);
    list.textContent='';
    const matches=files.filter(f => (f.webkitRelativePath||f.name).toLowerCase().includes(query));
    if (!matches.length) {const p=document.createElement('div');p.className='midiEmpty';p.textContent=files.length?'NO MIDI FILES MATCH.':'LOAD A MIDI FOLDER OR CHOOSE MIDI FILES.';list.appendChild(p);}
    matches.forEach(f=>{
      const b=document.createElement('button'); b.type='button'; b.className='midiFile'; b.draggable=true;
      b.textContent=f.webkitRelativePath||f.name; b.title=b.textContent; b.setAttribute('aria-pressed',String(f===selected));
      b.addEventListener('click',()=>selectFile(f));
      b.addEventListener('dragstart',e=>{dragged=f;stop();try{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain',f.name)}catch(err){}});
      b.addEventListener('dragend',()=>{dragged=null});
      list.appendChild(b);
    });
    if(focused){const chosen=list.querySelector('[aria-pressed="true"]');if(chosen)chosen.focus({preventScroll:true});}
    draw();
  }
  function setFiles(input) {
    stop(); loadToken++; selected=null; loaded=null;
    files=Array.from(input).filter(f=>/\.midi?$/i.test(f.name)).sort((a,b)=>(a.webkitRelativePath||a.name).localeCompare(b.webkitRelativePath||b.name));
    $('.midiName').textContent='SELECT A MIDI FILE'; controls(); render(query);
    setStatus(files.length ? files.length+' MIDI file'+(files.length===1?'':'s')+' found. Select one to see its notes.' : 'No .mid or .midi files found.');
  }
  async function read(f) {
    if (f.size > MAX_BYTES) throw new Error('File exceeds the 2 MB preview limit.');
    const buffer=await f.arrayBuffer(), parsed=parseMIDI(buffer);
    if (!parsed.noteCount) throw new Error('This MIDI file has no notes.');
    const notes=previewNotes(parsed); if (!notes.length) throw new Error('This MIDI file has no importable notes.');
    return {buffer,parsed,notes,bpm:clamp(Math.round(parsed.tempoBPM||120),60,220)};
  }
  async function selectFile(f) {
    stop(); const token=++loadToken; selected=f; loaded=null;
    $('.midiName').textContent=f.name; controls(); render(query); setStatus('Reading MIDI…');
    try {
      const result=await read(f); if(token!==loadToken)return;
      loaded=result;controls();draw();
      setStatus(result.notes.length+' notes · '+result.bpm+' BPM · press PREVIEW to hear the active instrument.'+(result.notes.length>30000?' Display limited to 30,000 notes.':''));
    } catch(e) { if(token!==loadToken)return;setStatus('Cannot preview: '+(e.message||'invalid MIDI'));draw(); }
  }
  function preview() {
    if (!loaded) return;
    stop(); const L=layer();
    if (!L||isDrumLayer(L)) {setStatus('Select a pitched instrument layer to preview MIDI.');return;}
    if (L.muted||(anySolo()&&!L.solo)) {setStatus('Unmute the active instrument to preview MIDI.');return;}
    if (L.patch.engine==='sampler' && L.patch.sampler && L.patch.sampler.silentWhenEmpty && !L.patch.sampler.data) {setStatus('Load a sample into the active sampler to preview MIDI.');return;}
    if (!loaded.notes.some(n=>n.start*60/loaded.bpm<3)) {setStatus('No notes occur in the first 3 seconds of this MIDI.');return;}
    const ctx=ac(), gate=ctx.createGain(), t0=ctx.currentTime+.04, limit=t0+3, spb=60/loaded.bpm;
    gate.connect(outNode()); gate.gain.setValueAtTime(1,t0); gate.gain.setValueAtTime(1,limit-.01);gate.gain.linearRampToValueAtTime(0,limit);
    // Use a shallow patch copy to isolate sampler cut-self state and prevent
    // preview routing/FX from touching the project's mixer or effect buses.
    const patch=Object.assign({},L.patch,{mixerInsert:0}), candidates=loaded.notes.filter(n=>n.start*spb<3), events=candidates.slice(0,MAX_PREVIEW_NOTES);
    const run={ctx,gate,voices:[],timer:null,index:0,dropped:candidates.length-events.length};playing=run;controls();
    function pump() {
      if(playing!==run)return;
      const now=ctx.currentTime;
      run.voices=run.voices.filter(v=>!v.stopAt||v.stopAt>now);
      while(run.index<events.length && t0+events[run.index].start*spb<=now+.10){
        const n=events[run.index++],at=t0+n.start*spb,end=Math.min(limit,t0+(n.start+n.len)*spb);
        if(end<=now||run.voices.length>=MAX_POLYPHONY){run.dropped++;continue;}
        try {const v=createVoice(ctx,gate,patch,n.pitch,Math.max(at,now),{vel:clamp(n.vel,1,127)/127,bypassFX:true});v.release(Math.max(now+.01,end));run.voices.push(v)} catch(e){run.dropped++;}
      }
      if(now>=limit){const dropped=run.dropped;stop();setStatus('Preview finished'+(dropped?' · '+dropped+' dense notes skipped':'')+'.');return;}
      run.timer=setTimeout(pump,30);
    }
    setStatus('Playing first 3 seconds through '+L.name+' (dry).'+(run.dropped?' Dense preview limited.':''));pump();
  }
  function doImport(data,f) {
    if(state.playing){setStatus('Stop the transport before importing MIDI.');return;}
    stop();importMIDI(data.buffer,f.name.replace(/\.midi?$/i,'').toUpperCase());
    setStatus('Imported as new layers; MIDI tempo applied.');
  }
  $('#midiFolder').onclick=()=>$('#midiFolderInput').click(); $('#midiFiles').onclick=()=>$('#midiFilesInput').click();
  ['#midiFolderInput','#midiFilesInput'].forEach(sel=>$(sel).addEventListener('change',function(){setFiles(this.files);this.value=''}));
  $('#midiClear').onclick=()=>setFiles([]);playButton.onclick=preview;stopButton.onclick=()=>{stop();setStatus('Preview stopped.');};
  importButton.onclick=()=>{if(loaded&&selected)doImport(loaded,selected)};
  box.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key===' '||e.key==='Enter')e.stopPropagation()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  document.addEventListener('dragover',e=>{if(dragged&&e.target.closest('#pianoRollView')){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
  document.addEventListener('drop',async e=>{
    if(!dragged||!e.target.closest('#pianoRollView'))return;
    e.preventDefault();e.stopPropagation();const f=dragged;dragged=null;
    if(state.playing){setStatus('Stop the transport before importing MIDI.');return;}
    try{const data=(selected===f&&loaded)||await read(f);doImport(data,f)}catch(err){setStatus('Cannot import: '+(err.message||'invalid MIDI'))}
  },true);
  window.__midiBrowse={render,stop};controls();render('');
})();
