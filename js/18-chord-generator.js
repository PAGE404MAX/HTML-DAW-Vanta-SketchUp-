/* Mood-guided, local piano-roll chord suggestions. Preview never changes notes. */
(function () {
  'use strict';
  // Feelings are deliberately suggestions, not rules about how a chord sounds.
  const chords = [
    {id:'major', name:'Major', steps:[4,7], moods:['bright','warm']},
    {id:'minor', name:'Minor', steps:[3,7], moods:['sad','dark']},
    {id:'maj7', name:'Major 7', steps:[4,7,11], moods:['bright','warm','dreamy']},
    {id:'min7', name:'Minor 7', steps:[3,7,10], moods:['sad','warm','dreamy']},
    {id:'add9', name:'Add 9', steps:[4,7,14], moods:['bright','dreamy']},
    {id:'min9', name:'Minor 9', steps:[3,7,10,14], moods:['sad','dreamy','dark']},
    {id:'six', name:'Major 6', steps:[4,7,9], moods:['bright','warm']},
    {id:'sus2', name:'Sus 2', steps:[2,7], moods:['dreamy','warm']},
    {id:'sus4', name:'Sus 4', steps:[5,7], moods:['dreamy','tense']},
    {id:'dom7', name:'Dominant 7', steps:[4,7,10], moods:['warm','tense']},
    {id:'dim', name:'Diminished', steps:[3,6], moods:['dark','tense']},
    {id:'dim7', name:'Diminished 7', steps:[3,6,9], moods:['dark','tense']},
    {id:'aug', name:'Augmented', steps:[4,8], moods:['dark','tense']},
    {id:'minmaj7', name:'Minor major 7', steps:[3,7,11], moods:['dark','tense']}
  ];
  let panel = null, owner = null, rootId = null, chordId = null, rootsSignature = '', voices = [], syncQueued = false, returnFocus = null;
  let previewOwner = null, previewKey = '', previewNotes = [], revision = 0;
  const pc = p => ((p % 12) + 12) % 12;
  const $p = s => panel.querySelector(s);
  function stopAudition() {
    voices.forEach(v => { try { v.stopNow(v.ctx.currentTime); } catch (e) {} });
    voices = [];
  }
  function eligibleRoots() {
    const L = layer();
    if (!L || isDrumLayer(L)) return [];
    const list = $p('#cgSource').value === 'selected'
      ? sel.notes() : L.notes.filter(n => pc(n.pitch) === +$p('#cgPitch').value);
    return list.filter(n => !n.slide).slice().sort((a,b) => a.start-b.start || a.pitch-b.pitch || String(a.id).localeCompare(String(b.id)));
  }
  function root() {
    if (!panel || panel.hidden || owner !== layer() || !owner || isDrumLayer(owner)) return null;
    const n = owner.notes.find(n => n.id === rootId && !n.slide);
    if (!n) return null;
    if ($p('#cgSource').value === 'selected' && !sel.has(n.id)) return null;
    if ($p('#cgSource').value === 'pitch' && pc(n.pitch) !== +$p('#cgPitch').value) return null;
    return n;
  }
  function chord() { return chords.find(c => c.id === chordId) || null; }
  function visibleChords() {
    const mood = $p('#cgMood').value;
    return chords.filter(c => mood === 'all' || c.moods.includes(mood));
  }
  function fits(n,c) { return !!n && !!c && c.steps.every(s => n.pitch+s <= PITCH_MAX); }
  function pitchesToAdd(n,c) {
    if (!fits(n,c)) return [];
    return c.steps.map(s => n.pitch+s).filter(pitch => !owner.notes.some(other =>
      !other.slide && other.pitch === pitch && other.start < n.start+n.len-1e-9 && other.start+other.len > n.start+1e-9));
  }
  function preview() {
    const n = root(), c = chord();
    if (!n || !c || !visibleChords().includes(c)) return [];
    const key = [revision,n.id,n.pitch,n.start,n.len,n.vel,n.color,chordId,owner.notes.length].join(':');
    if (previewOwner !== owner || previewKey !== key) {
      previewOwner = owner; previewKey = key;
      previewNotes = pitchesToAdd(n,c).map(pitch => ({pitch, start:n.start, len:n.len, vel:n.vel, color:n.color || owner.color}));
    }
    return previewNotes;
  }
  function refreshChoices() {
    const n = root(), choices = visibleChords();
    if (!choices.some(c => c.id === chordId && fits(n,c))) chordId = (choices.find(c => fits(n,c)) || {}).id || null;
    const list = $p('#cgChoices'), focused = list.contains(document.activeElement), scroll = list.scrollTop; list.textContent = '';
    choices.forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.chord = c.id;
      b.disabled = !fits(n,c); b.setAttribute('aria-pressed', String(c.id === chordId));
      const name = n ? NOTE_NAMES[pc(n.pitch)] + ' ' + c.name : c.name;
      const notes = n && fits(n,c) ? [n.pitch].concat(c.steps.map(s => n.pitch+s)).map(noteName).join(' · ') : '';
      b.textContent = name + (notes ? '  /  ' + notes : '');
      if (n && !fits(n,c)) b.title = 'This voicing would exceed the piano roll range';
      b.addEventListener('click', function () { stopAudition(); chordId = c.id; refreshChoices(); });
      list.appendChild(b);
    });
    list.scrollTop = scroll;
    if (focused) { const selected = list.querySelector('[aria-pressed="true"]'); if (selected) selected.focus(); }
    const c = chord(), proposed = preview();
    $p('#cgAudition').disabled = !n || !c || !fits(n,c);
    $p('#cgPlace').disabled = !n || !c || !proposed.length;
    let message;
    if (owner && isDrumLayer(owner)) message = 'Choose an instrument layer; drum pads are not pitched chords.';
    else if (!n) message = $p('#cgSource').value === 'selected' ? 'Select root notes on the piano roll.' : 'No matching root notes on this layer.';
    else if (!c) message = 'No voicing fits above this root in the piano-roll range.';
    else if (!proposed.length) message = 'These chord tones already overlap existing notes.';
    else message = proposed.length + ' ghost note' + (proposed.length === 1 ? '' : 's') + ' · overlapping notes are skipped.';
    $p('#cgStatus').textContent = message;
    requestDraw();
  }
  function syncRoots(force) {
    if (!panel || panel.hidden) return;
    if (window.__vwin && window.__vwinBooted) {
      const piano = window.__vwin.def('piano');
      if (!window.__vwin.isOpen('piano') || (piano && piano.mode === 'minimized')) { close(); return; }
    }
    const L = layer(), list = eligibleRoots();
    const signature = [state.active, $p('#cgSource').value, $p('#cgPitch').value,
      list.map(n => [n.id,n.pitch,n.start,n.len,n.vel,n.pan].join(':')).join('|'),
      L ? L.notes.map(n => [n.id,n.pitch,n.start,n.len,n.slide].join(':')).join('|') : ''].join(';');
    if (!force && owner === L && signature === rootsSignature) return;
    revision++;
    if (owner !== L) { stopAudition(); rootId = null; }
    owner = L; rootsSignature = signature;
    if (!list.some(n => n.id === rootId)) { stopAudition(); rootId = list.length ? list[0].id : null; }
    const select = $p('#cgRoot'); select.textContent = '';
    if (!list.length) { const o = document.createElement('option'); o.textContent = 'No matching roots'; o.value = ''; select.appendChild(o); }
    list.forEach(n => {
      const o = document.createElement('option'); o.value = n.id;
      const bar = Math.floor(n.start / state.beatsPerBar) + 1, beat = n.start % state.beatsPerBar + 1;
      o.textContent = noteName(n.pitch) + ' · bar ' + bar + ', beat ' + (+beat.toFixed(2)); select.appendChild(o);
    });
    select.disabled = !list.length; if (rootId !== null) select.value = String(rootId);
    $p('#cgPitchWrap').hidden = $p('#cgSource').value !== 'pitch';
    refreshChoices();
  }
  function scheduleSync() {
    if (!panel || panel.hidden || syncQueued) return;
    syncQueued = true;
    setTimeout(function () { syncQueued = false; syncRoots(false); }, 0);
  }
  function audition() {
    const n = root(), c = chord();
    if (!n || !fits(n,c)) return;
    if (owner.muted || (anySolo() && !owner.solo)) { toast('UNMUTE THE INSTRUMENT TO AUDITION'); return; }
    stopAudition();
    const ctx = ac(), out = masterChain(ctx), when = ctx.currentTime + .02;
    const duration = Math.max(.2, Math.min(2, n.len * 60 / state.bpm));
    [n.pitch].concat(c.steps.map(s => n.pitch+s)).forEach(pitch => {
      const v = createVoice(ctx, out, owner.patch, pitch, when, {vel:(n.vel == null ? 100 : n.vel)/127, pan:(n.pan || 0)/100});
      v.release(when+duration); voices.push(v);
    });
    $p('#cgStatus').textContent = 'Auditioning ' + NOTE_NAMES[pc(n.pitch)] + ' ' + c.name + ' · no notes placed.';
  }
  function place() {
    const n = root(), c = chord(), ps = n && c ? pitchesToAdd(n,c) : [];
    if (!n || !ps.length) { refreshChoices(); return; }
    pushHistory('generate chord');
    ps.forEach(pitch => owner.notes.push(makeNote(pitch, n.start, n.len, n.vel, {pan:n.pan || 0, color:n.color || null, slide:false})));
    commitHistory(); requestDraw(); requestLaneDraw();
    $p('#cgStatus').textContent = 'Placed ' + ps.length + ' note' + (ps.length === 1 ? '' : 's') + ' around ' + noteName(n.pitch) + '.';
    $p('#cgPlace').disabled = true;
    toast('CHORD NOTES PLACED');
  }
  function close() {
    if (!panel || panel.hidden) return;
    stopAudition(); panel.hidden = true; owner = null; rootId = null; rootsSignature = ''; requestDraw();
    const opener = returnFocus && returnFocus.isConnected && returnFocus.getClientRects().length ? returnFocus : document.querySelector('#menuBar button[title="PATTERNS menu"]');
    if (opener) opener.focus(); returnFocus = null;
  }
  function build() {
    panel = document.createElement('section'); panel.id = 'chordGenerator'; panel.hidden = true;
    panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','false'); panel.setAttribute('aria-labelledby','cgTitle');
    panel.innerHTML = '<header id="cgHeader"><h2 id="cgTitle">CHORD GENERATOR</h2><button type="button" id="cgClose" aria-label="Close chord generator">×</button></header>' +
      '<p class="cgHint">Choose a root, then explore a feeling. Feelings are suggestions, not rules.</p>' +
      '<label for="cgSource">ROOTS FROM</label><select id="cgSource"><option value="selected">Selected piano-roll notes</option><option value="pitch">Match a root pitch</option></select>' +
      '<div id="cgPitchWrap" hidden><label for="cgPitch">ROOT PITCH</label><select id="cgPitch"></select></div>' +
      '<label for="cgRoot">ROOT NOTE · choose one</label><select id="cgRoot"></select>' +
      '<label for="cgMood">FEELING</label><select id="cgMood"><option value="all">All feelings</option><option value="bright">Bright / happy</option><option value="sad">Sad / reflective</option><option value="dreamy">Dreamy / floating</option><option value="warm">Warm / mellow</option><option value="dark">Dark / mysterious</option><option value="tense">Tense / dramatic</option></select>' +
      '<div class="cgListLabel">CHORD SUGGESTIONS</div><div id="cgChoices" aria-label="Chord suggestions"></div>' +
      '<p id="cgStatus" role="status" aria-live="polite"></p><div class="cgActions"><button id="cgAudition" type="button">AUDITION</button><button id="cgStop" type="button">STOP</button><button id="cgPlace" type="button">PLACE NOTES</button></div>';
    document.body.appendChild(panel);
    NOTE_NAMES.forEach((name,i) => { const o=document.createElement('option'); o.value=String(i); o.textContent=name; $p('#cgPitch').appendChild(o); });
    $p('#cgClose').addEventListener('click',close);
    $p('#cgSource').addEventListener('change',() => { stopAudition(); rootId=null; syncRoots(true); });
    $p('#cgPitch').addEventListener('change',() => { stopAudition(); rootId=null; syncRoots(true); });
    $p('#cgRoot').addEventListener('change',e => { stopAudition(); const chosen=eligibleRoots().find(n => String(n.id) === e.target.value); rootId=chosen ? chosen.id : null; refreshChoices(); });
    $p('#cgMood').addEventListener('change',() => { stopAudition(); chordId=null; refreshChoices(); });
    $p('#cgAudition').addEventListener('click',audition); $p('#cgStop').addEventListener('click',() => { stopAudition(); refreshChoices(); }); $p('#cgPlace').addEventListener('click',place);
    panel.addEventListener('keydown',e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
    });
    const header=$p('#cgHeader'); let moving=null;
    header.addEventListener('pointerdown',e => { if (e.button!==0 || e.target.closest('button')) return; const r=panel.getBoundingClientRect(); moving={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top}; header.setPointerCapture(e.pointerId); e.preventDefault(); });
    header.addEventListener('pointermove',e => { if (!moving || e.pointerId!==moving.id) return; panel.style.right='auto'; panel.style.left=Math.max(0,Math.min(innerWidth-panel.offsetWidth,e.clientX-moving.x))+'px'; panel.style.top=Math.max(0,Math.min(innerHeight-32,e.clientY-moving.y))+'px'; });
    header.addEventListener('pointerup',() => { moving=null; }); header.addEventListener('pointercancel',() => { moving=null; });
    window.addEventListener('resize',() => { if (!panel.hidden && panel.style.left) { const r=panel.getBoundingClientRect(); panel.style.left=Math.max(0,Math.min(innerWidth-panel.offsetWidth,r.left))+'px'; panel.style.top=Math.max(0,Math.min(innerHeight-32,r.top))+'px'; } });
    document.addEventListener('pointerup',scheduleSync); document.addEventListener('keyup',scheduleSync); document.addEventListener('change',scheduleSync);
  }
  function open() {
    if (!panel) build();
    if (panel.hidden) returnFocus = document.activeElement !== document.body ? document.activeElement : null;
    stopAudition();
    if (window.__vwin && window.__vwinBooted) window.__vwin.open('piano');
    panel.hidden = false; owner = null; rootId = null; chordId = null; rootsSignature = '';
    $p('#cgSource').value = 'selected'; $p('#cgMood').value = 'all'; syncRoots(true); $p('#cgSource').focus();
  }
  window.__chordGenerator = {open, close, preview};
})();
