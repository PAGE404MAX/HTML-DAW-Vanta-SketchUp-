/* ============================================================================
   09-fl-features.js — FL Studio muscle-memory feature batch
   ----------------------------------------------------------------------------
   · Swing engine (state.swing) — triangular shuffle, applied in 00 scheduleWindow
     and 03 exportWav toT. 100% = full triplet grid, downbeats never move.
   · Metronome click track (state.metro) — hooked onto scheduleWindow (live only).
   · Channel Rack: step velocity drag/wheel, velocity fill, channel context menu
     (fill every 2/4, clear, random velocity), live step-column playhead.
   · Playlist: PENCIL / BRUSH / SLICE / MUTE / DELETE tools + zoom buttons.
   · Mixer: fader double-click reset (peak-hold caps live in 04 startMixMeters).
   · F8 browser drawer: KIT / SAMPLES / PRESETS / MIDI tabs.
   · Piano roll: chord STAMP select + SCALE SNAP toggle (drawn notes only).
   · Tools: Arp Up / Arp Down / Staccato / Humanize (wired via 02 runCmd).
   · Undo / Redo buttons in the core bar.
   Styling follows the repo rules: 1px borders, radius <= 4px, theme tokens.
   ========================================================================== */

window.__stamp = null;
window.__scaleSnap = false;
window.__plTool = "pencil";

/* ------------------------------------------------------------------ helpers */
function flWhen(sel, fn) {
  var tries = 0;
  function check() {
    var el = typeof sel === "string" ? document.querySelector(sel) : sel;
    if (el) { fn(el); return; }
    if (++tries < 240) setTimeout(check, 50);
  }
  check();
}
function flStyle(css) {
  var st = document.createElement("style");
  st.id = "flFeaturesStyle";
  st.textContent = css;
  document.head.appendChild(st);
}

flStyle([
  /* core bar */
  "#btnUndo,#btnRedo{font-size:8px;padding:3px 7px;letter-spacing:.06em}",
  "#btnBrowser{font-size:8px;padding:4px 8px;letter-spacing:.06em;margin-left:3px}",
  "#btnMetro{font-size:8px;padding:3px 7px;letter-spacing:.06em}",
  "#btnMetro.on{border-color:var(--red);color:var(--accentTxt2);background:var(--accentSoft)}",
  /* channel rack: velocity fill + live step column */
  ".crStep{position:relative;overflow:hidden}",
  ".crStep.on::after{content:\"\";position:absolute;left:0;right:0;bottom:0;height:calc(var(--v,1) * 100%);background:rgba(0,0,0,.35);pointer-events:none}",
  ".crStep.live{outline:2px solid var(--hi);outline-offset:-2px}",
  "#channelRows .crRow.flSel{background:var(--sel);box-shadow:inset 3px 0 0 var(--red)}",
  "#channelRackView .viewHead label#swingCtl{display:inline-flex;align-items:center;gap:5px;font-size:8px;color:var(--dim)}",
  "#swingSlider{width:90px;accent-color:var(--red)}",
  /* mixer peak-hold cap */
  ".mixStrip .meter u{position:absolute;left:0;right:0;height:2px;background:#fff;opacity:.9;pointer-events:none}",
  /* playlist tools + zoom */
  "#plToolBar{display:inline-flex;gap:3px;align-items:center;margin-left:10px}",
  "#plToolBar b{font-size:7px;color:var(--dim);letter-spacing:.1em}",
  "#plToolBar button{font-size:7px;padding:2px 7px;border:1px solid var(--line2);background:var(--field);color:var(--txt);cursor:pointer;border-radius:2px;letter-spacing:.06em}",
  "#plToolBar button:hover{border-color:var(--red)}",
  "#plToolBar button.on{border-color:var(--red);color:var(--accentTxt2);background:var(--accentSoft)}",
  ".plClip.muted{opacity:.4;filter:grayscale(.7)}",
  /* piano strip: stamp + scale snap */
  "#stampCtl{display:inline-flex;align-items:center;gap:4px;font-size:8px;color:var(--dim)}",
  "#stampCtl select{height:20px;font-size:7.5px;background:var(--field);color:var(--txt);border:1px solid var(--line2);border-radius:2px}",
  "#scaleSnapBtn{font-size:7.5px;padding:3px 8px;border:1px solid var(--line2);background:var(--field);color:var(--txt);cursor:pointer;border-radius:2px;letter-spacing:.08em}",
  "#scaleSnapBtn.on{border-color:var(--red);color:var(--accentTxt2);background:var(--accentSoft)}",
  /* floating context menu (rack channel menu) */
  ".flCtx{position:fixed;z-index:400;background:var(--panel);border:1px solid var(--line2);box-shadow:0 8px 24px rgba(0,0,0,.5);min-width:180px;padding:3px}",
  ".flCtx .mi{padding:6px 9px;font-size:8.5px;letter-spacing:.06em;color:var(--txt);cursor:pointer;display:flex;justify-content:space-between;gap:14px}",
  ".flCtx .mi:hover{background:var(--accentSoft);color:var(--accentTxt2)}",
  /* F8 browser drawer — docked LEFT; body.flb-open (10) shifts the app right */
  "#flBrowser{position:fixed;top:0;left:0;bottom:0;width:300px;background:var(--panel);border-right:1px solid var(--line2);z-index:300;display:flex;flex-direction:column}",
  "#flBrowser.hidden{display:none}",
  ".flbHead{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-bottom:1px solid var(--line2);font-size:9px;letter-spacing:.14em;color:var(--hi)}",
  ".flbHead button{font-size:9px;padding:1px 7px;border:1px solid var(--line2);background:var(--field);color:var(--txt);cursor:pointer;border-radius:2px}",
  "#flbSearch{margin:8px 8px 6px;height:25px;background:var(--field);border:1px solid var(--line2);color:var(--txt);padding:0 8px;font-size:9px;border-radius:2px;letter-spacing:.05em}",
  "#flbSearch:focus{outline:none;border-color:var(--red)}",
  ".flbTabs{display:flex;gap:4px;padding:0 8px 8px}",
  ".flbTabs button{flex:1;font-size:8px;padding:5px;border:1px solid var(--line2);background:var(--field);color:var(--txt);cursor:pointer;border-radius:2px;letter-spacing:.12em}",
  ".flbTabs button.on{border-color:var(--red);color:var(--accentTxt2);background:var(--accentSoft)}",
  "#flbList{flex:1;overflow-y:auto;padding:0 8px 14px}",
  ".flbGroup{font-size:7.5px;letter-spacing:.14em;color:var(--dim);margin:10px 0 3px;border-bottom:1px solid var(--line);padding-bottom:3px}",
  ".flbRow{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;font-size:9px;color:var(--txt);border:1px solid transparent;cursor:pointer;border-radius:2px;letter-spacing:.03em}",
  ".flbRow:hover{background:var(--accentSoft);color:var(--accentTxt2)}",
  ".flbRow.on{border-color:var(--red)}",
  ".flbRow i{font-style:normal;font-size:7px;color:var(--dim);letter-spacing:.1em}",
  ".flbEmpty{font-size:8px;color:var(--dim);padding:14px 6px;line-height:1.6}"
].join("\n"));

/* ================================================================= SWING ===
   delay = swing/100 * tri(frac) beats — triangle peaking at frac 0.5 (1/6 beat
   = triplet feel at 100%). Downbeats (frac 0) never move, so loops stay locked.
   Straight 16ths {0,.25,.5,.75} map to {0, 1/12, 1/6, 1/12} added — exactly
   the triplet grid at 100%. Applied in 00 (live) and 03 (offline render).     */
window.__swingDelay = function(beat) {
  var s = (+state.swing || 0) / 100;
  if (s <= 0) return 0;
  var f = beat - Math.floor(beat);
  var tri = f <= 0.5 ? f / 3 : (1 - f) / 3;
  return s * tri;
};
window.__swingBeat = function(beat) {
  return beat + window.__swingDelay(beat);
};

/* ============================================================ METRONOME ===
   Wrapped around scheduleWindow — exportWav never calls scheduleWindow, so the
   click track can never leak into a rendered WAV.                          */
window.__metroWindow = function(fromBeat, toBeat) {
  if (!state.metro || !state.playing) return;
  try {
    var c = ac();
    if (!c || c.state !== "running") return;
    var dst = masterChain(c);
    var first = Math.ceil(fromBeat - 1e-6), last = Math.floor(toBeat - 1e-6);
    for (var b = Math.max(0, first); b <= last; b++) {
      var t = beatToTime(b, c);
      if (t < c.currentTime || t > c.currentTime + 3) continue;
      var acc = (b % 4) === 0;
      var o = c.createOscillator(), g = c.createGain();
      o.type = "square";
      o.frequency.value = acc ? 1760 : 1100;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(acc ? 0.16 : 0.09, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g); g.connect(dst);
      o.start(t); o.stop(t + 0.07);
    }
  } catch (e) { /* audio not ready — next window retries */ }
};
(function() {
  var orig = window.scheduleWindow;
  if (typeof orig !== "function") return;
  window.scheduleWindow = function(f, t) {
    orig.call(this, f, t);
    if (window.__metroWindow) window.__metroWindow(f, t);
  };
})();

/* metronome button (static in index.html — wire immediately) */
(function() {
  var mb = document.getElementById("btnMetro");
  if (!mb) return;
  mb.addEventListener("click", function() {
    state.metro = !state.metro;
    mb.classList.toggle("on", !!state.metro);
    toast("METRONOME " + (state.metro ? "ON" : "OFF"));
  });
  window.__syncMetroUI = function() { mb.classList.toggle("on", !!state.metro); };
  window.__syncMetroUI();
})();

/* ======================================================== PIANO ROLL TOOLS == */
function flToolNotes() {
  return (sel.count() ? sel.notes() : activeNotes()).slice();
}
function toolArpUp() { flToolArp(1); }
function toolArpDn() { flToolArp(-1); }
function flToolArp(dir) {
  var s = flToolNotes().filter(function(n) { return !n.slide; });
  if (s.length < 2) { toast("SELECT 2+ NOTES TO ARPEGGIATE"); return; }
  pushHistory(dir > 0 ? "arp up" : "arp down");
  var L = layer();
  var lo = Math.min.apply(null, s.map(function(n) { return n.start; }));
  var hi = Math.max.apply(null, s.map(function(n) { return n.start + n.len; }));
  var pitches = [];
  s.forEach(function(n) { if (pitches.indexOf(n.pitch) < 0) pitches.push(n.pitch); });
  pitches.sort(function(a, b) { return a - b; });
  if (dir < 0) pitches.reverse();
  var velAvg = Math.round(s.reduce(function(a, n) { return a + n.vel; }, 0) / s.length);
  s.forEach(function(n) { L.notes = L.notes.filter(function(x) { return x !== n; }); });
  var made = [], i = 0;
  for (var t = lo; t < hi - 1e-6 && i < 64; t += 0.25, i++) {
    var nn = makeNote(pitches[i % pitches.length], t, 0.24, velAvg, { color: state.noteColor });
    L.notes.push(nn);
    made.push(nn);
  }
  sel.set(made.map(function(n) { return n.id; }));
  commitHistory();
  requestDraw(); requestLaneDraw();
  toast((dir > 0 ? "ARP UP" : "ARP DOWN") + " · " + made.length + " NOTES");
}
function toolStaccato() {
  var s = flToolNotes();
  if (!s.length) { toast("NO NOTES"); return; }
  pushHistory("staccato");
  s.forEach(function(n) { n.len = Math.max(0.0625, n.len * 0.5); });
  commitHistory();
  requestDraw(); requestLaneDraw();
  toast("STACCATO · " + s.length + " NOTES");
}
function toolHumanize() {
  var s = flToolNotes();
  if (!s.length) { toast("NO NOTES"); return; }
  pushHistory("humanize");
  s.forEach(function(n) {
    n.start = Math.max(0, n.start + (Math.random() * 0.03 - 0.015));
    n.vel = clamp(Math.round(n.vel + (Math.random() * 24 - 12)), 1, 127);
  });
  commitHistory();
  requestDraw(); requestLaneDraw();
  toast("HUMANIZED · " + s.length + " NOTES");
}

/* ======================================================= PIANO STRIP UI ==== */
flWhen("#scaleRoot", function() {
  if (document.getElementById("stampCtl")) return;
  var strip = document.getElementById("pianoStrip");
  if (!strip) return;
  var lab = document.createElement("label");
  lab.id = "stampCtl";
  lab.title = "Chord stamp — arm it, then click the roll to place a chord";
  lab.innerHTML = 'STAMP <select id="stampSel">' +
    '<option value="">OFF</option>' +
    '<option value="0,4,7">TRIAD MAJ</option>' +
    '<option value="0,3,7">TRIAD MIN</option>' +
    '<option value="0,4,7,10">DOM7</option>' +
    '<option value="0,4,7,11">MAJ7</option>' +
    '<option value="0,5,7">SUS4</option>' +
    '<option value="0,7">POWER</option>' +
    '<option value="0,12">OCTAVE</option></select>';
  var snap = document.createElement("button");
  snap.id = "scaleSnapBtn";
  snap.textContent = "SNAP";
  snap.title = "Snap drawn notes to the highlighted scale";
  strip.append(lab, snap);
  lab.querySelector("#stampSel").addEventListener("change", function(e) {
    window.__stamp = e.target.value ? e.target.value.split(",").map(Number) : null;
    toast(window.__stamp ? "STAMP ARMED" : "STAMP OFF");
  });
  snap.addEventListener("click", function() {
    var sc = window.__scaleTint && window.__scaleTint();
    if (!window.__scaleSnap && !sc) { toast("PICK A SCALE FIRST"); return; }
    window.__scaleSnap = !window.__scaleSnap;
    snap.classList.toggle("on", !!window.__scaleSnap);
    toast("SCALE SNAP " + (window.__scaleSnap ? "ON" : "OFF"));
  });
});

/* ======================================================= CHANNEL RACK ====== */
function rackChannels() {
  var out = [];
  state.layers.forEach(function(L, i) { if (!isDrumLayer(L)) out.push({ kind: "synth", ix: i, L: L }); });
  var dL = null;
  try { dL = drumLayer(); } catch (e) { /* no kit yet */ }
  if (dL) state.drums.forEach(function(d, i) { out.push({ kind: "drum", ix: i, L: dL }); });
  return out;
}
function rackStepNote(ch, st) {
  var beat = st * 0.25;
  var pitch = ch.kind === "drum" ? PITCH_MAX - ch.ix : 60;
  var found = null;
  ch.L.notes.forEach(function(n) {
    if (found) return;
    if (Math.abs(n.start - beat) < 0.03 && (ch.kind === "drum" ? PITCH_MAX - n.pitch === ch.ix : n.pitch === pitch)) found = n;
  });
  return found;
}
function rackRowChannel(row) {
  if (!row) return null;
  var rows = document.querySelectorAll("#channelRows .crRow");
  var idx = Array.prototype.indexOf.call(rows, row);
  if (idx < 0) return null;
  return rackChannels()[idx] || null;
}

flWhen("#channelRows", function(box) {
  /* ---- channel selection: Alt+click toggles a row, Alt+LMB drag = range ---- */
  var flRackSel = new Set();
  function rackSelKey(ch) { return ch ? ch.kind + ":" + ch.ix : null; }
  function syncRackSel() {
    var rows = box.querySelectorAll(".crRow");
    var chans = rackChannels();
    for (var i = 0; i < rows.length; i++) {
      var k = rackSelKey(chans[i]);
      rows[i].classList.toggle("flSel", !!(k && flRackSel.has(k)));
    }
  }
  window.__flRackSelectedChannels = function() {
    var out = [], chans = rackChannels();
    for (var i = 0; i < chans.length; i++) {
      var k = rackSelKey(chans[i]);
      if (k && flRackSel.has(k)) out.push(chans[i]);
    }
    return out;
  };
  function selToast() {
    if (flRackSel.size) toast(flRackSel.size + " CHANNEL" + (flRackSel.size > 1 ? "S" : "") + " SELECTED");
  }
  var rowDrag = null;
  var rowSelGuard = 0;
  /* Alt-select must not also toggle the step / open the channel: swallow the
     click that follows the gesture (capture runs before the step listeners) */
  box.addEventListener("click", function(e) {
    if (!rowSelGuard || performance.now() - rowSelGuard > 800) { rowSelGuard = 0; return; }
    rowSelGuard = 0;
    e.stopPropagation();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  function applyRowRange(rows, a, b, additive, base) {
    var chans = rackChannels();
    var lo = Math.min(a, b), hi = Math.max(a, b);
    var next = additive ? new Set(base) : new Set();
    for (var i = lo; i <= hi; i++) {
      var k = rackSelKey(chans[i]);
      if (k) next.add(k);
    }
    flRackSel = next;
    syncRackSel();
  }
  box.addEventListener("pointerdown", function(e) {
    if (e.button !== 0 || !e.altKey) return;
    var row = e.target.closest(".crRow");
    if (!row) return;
    e.preventDefault();
    var rows = Array.prototype.slice.call(box.querySelectorAll(".crRow"));
    var idx = rows.indexOf(row);
    if (idx < 0) return;
    rowDrag = { rows: rows, anchor: idx, moved: false, shift: e.shiftKey, base: new Set(flRackSel) };
    rowSelGuard = performance.now();
    if (!e.shiftKey) flRackSel.clear();
    try { box.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ }
  });
  box.addEventListener("pointermove", function(e) {
    if (!rowDrag) return;
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var row = el && el.closest ? el.closest(".crRow") : null;
    if (!row) return;
    var idx = rowDrag.rows.indexOf(row);
    if (idx < 0) return;
    if (idx !== rowDrag.anchor) rowDrag.moved = true;
    if (rowDrag.moved) applyRowRange(rowDrag.rows, rowDrag.anchor, idx, rowDrag.shift, rowDrag.base);
  });
  function endRowDrag() {
    if (!rowDrag) return;
    var d = rowDrag;
    rowDrag = null;
    if (!d.moved) {
      var k = rackSelKey(rackChannels()[d.anchor]);
      if (k) {
        if (!d.shift) flRackSel.clear();
        if (flRackSel.has(k)) flRackSel.delete(k);
        else flRackSel.add(k);
        syncRackSel();
      }
    }
    selToast();
  }
  box.addEventListener("pointerup", endRowDrag);
  box.addEventListener("pointercancel", endRowDrag);

  /* ---- velocity fill: repaint --v whenever the rack re-renders ---- */
  function paintVelocities() {
    var chans = rackChannels();
    var rowEls = box.querySelectorAll(".crRow");
    for (var r = 0; r < rowEls.length; r++) {
      var ch = chans[r];
      if (!ch) continue;
      var steps = rowEls[r].querySelectorAll(".crStep");
      for (var st = 0; st < steps.length && st < 16; st++) {
        var n = rackStepNote(ch, st);
        steps[st].style.setProperty("--v", ((n ? n.vel : 127) / 127).toFixed(3));
      }
    }
    syncRackSel();
  }
  var paintQueued = false;
  var mo = new MutationObserver(function() {
    if (paintQueued) return;
    paintQueued = true;
    requestAnimationFrame(function() { paintQueued = false; paintVelocities(); });
  });
  mo.observe(box, { childList: true, subtree: true });
  paintVelocities();

  /* ---- step velocity: vertical drag + wheel ---- */
  var velDrag = null, crClickGuard = false, wheelPushed = false, wheelTimer = 0;
  box.addEventListener("pointerdown", function(e) {
    if (e.button !== 0) return;
    if (e.altKey) return; /* Alt+LMB owns channel selection, not velocity */
    var step = e.target.closest(".crStep");
    if (!step) return;
    var row = step.closest(".crRow");
    var ch = rackRowChannel(row);
    if (!ch) return;
    var steps = Array.prototype.slice.call(row.querySelectorAll(".crStep"));
    var st = steps.indexOf(step);
    if (st < 0) return;
    var note = rackStepNote(ch, st);
    if (!note) return;
    velDrag = { note: note, step: step, y0: e.clientY, v0: note.vel, pushed: false, moved: false };
    try { step.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ }
  });
  box.addEventListener("pointermove", function(e) {
    if (!velDrag) return;
    var dy = velDrag.y0 - e.clientY;
    if (!velDrag.moved && Math.abs(dy) < 4) return;
    if (!velDrag.pushed) { pushHistory("step velocity"); velDrag.pushed = true; }
    velDrag.moved = true;
    var nv = clamp(Math.round(velDrag.v0 + dy * 0.7), 1, 127);
    if (nv !== velDrag.note.vel) {
      velDrag.note.vel = nv;
      velDrag.step.style.setProperty("--v", (nv / 127).toFixed(3));
      velDrag.step.title = "VELOCITY " + nv;
      requestLaneDraw();
    }
  });
  function endVelDrag() {
    if (!velDrag) return;
    var moved = velDrag.moved;
    if (velDrag.pushed) commitHistory();
    velDrag = null;
    if (moved) crClickGuard = true;
  }
  box.addEventListener("pointerup", endVelDrag);
  box.addEventListener("pointercancel", endVelDrag);
  /* swallow the click that follows a velocity drag (capture runs before the
     step's own toggle listener) */
  box.addEventListener("click", function(e) {
    if (!crClickGuard) return;
    crClickGuard = false;
    e.stopPropagation();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  box.addEventListener("wheel", function(e) {
    var step = e.target.closest(".crStep");
    if (!step) return;
    var row = step.closest(".crRow");
    var ch = rackRowChannel(row);
    if (!ch) return;
    var steps = Array.prototype.slice.call(row.querySelectorAll(".crStep"));
    var st = steps.indexOf(step);
    if (st < 0) return;
    var note = rackStepNote(ch, st);
    if (!note) return;
    e.preventDefault();
    if (!wheelPushed) { pushHistory("step velocity"); wheelPushed = true; }
    note.vel = clamp(note.vel + (e.deltaY < 0 ? 4 : -4), 1, 127);
    step.style.setProperty("--v", (note.vel / 127).toFixed(3));
    step.title = "VELOCITY " + note.vel;
    requestLaneDraw();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function() {
      if (wheelPushed) { commitHistory(); wheelPushed = false; }
    }, 500);
  }, { passive: false });

  /* ---- floating context menu ---- */
  function closeFlCtx() {
    var m = document.getElementById("flCtxMenu");
    if (m) m.remove();
  }
  function showFlCtx(x, y, items) {
    closeFlCtx();
    var m = document.createElement("div");
    m.id = "flCtxMenu";
    m.className = "flCtx";
    items.forEach(function(it) {
      var r = document.createElement("div");
      r.className = "mi";
      r.textContent = it.label;
      r.addEventListener("click", function() { closeFlCtx(); it.fn(); });
      m.appendChild(r);
    });
    document.body.appendChild(m);
    var w = 190, h = m.offsetHeight;
    m.style.left = Math.min(x, window.innerWidth - w - 6) + "px";
    m.style.top = Math.min(y, window.innerHeight - h - 6) + "px";
    setTimeout(function() {
      document.addEventListener("mousedown", function onDoc(ev) {
        if (!m.contains(ev.target)) { closeFlCtx(); document.removeEventListener("mousedown", onDoc); }
      });
      document.addEventListener("keydown", function onKey(ev) {
        if (ev.key === "Escape") { closeFlCtx(); document.removeEventListener("keydown", onKey); }
      });
    }, 0);
  }

  function fillSteps(ch, every) {
    pushHistory("fill steps");
    var added = 0;
    for (var st = 0; st < 16; st += every) {
      if (rackStepNote(ch, st)) continue;
      var beat = st * 0.25;
      if (ch.kind === "drum") ch.L.notes.push(makeDrumNote(ch.ix, beat, 100));
      else ch.L.notes.push(makeNote(60, beat, 0.24, 100, { color: state.noteColor }));
      added++;
    }
    commitHistory();
    requestDraw();
    if (window.__renderChannelRack) window.__renderChannelRack();
    toast("FILL EVERY " + every + " · +" + added);
  }
  function clearSteps(ch) {
    pushHistory("clear steps");
    if (ch.kind === "drum") {
      ch.L.notes = ch.L.notes.filter(function(n) { return PITCH_MAX - n.pitch !== ch.ix; });
    } else {
      ch.L.notes = ch.L.notes.filter(function(n) {
        var grid = n.start / 0.25;
        return !(n.pitch === 60 && n.start < 4 && Math.abs(grid - Math.round(grid)) < 0.02);
      });
    }
    commitHistory();
    requestDraw();
    if (window.__renderChannelRack) window.__renderChannelRack();
    toast("STEPS CLEARED");
  }
  function randomVel(ch) {
    pushHistory("random velocity");
    var count = 0;
    ch.L.notes.forEach(function(n) {
      var grid = n.start / 0.25;
      var onGrid = Math.abs(grid - Math.round(grid)) < 0.02 && n.start < 4;
      var mine = ch.kind === "drum" ? (PITCH_MAX - n.pitch === ch.ix) : (n.pitch === 60);
      if (onGrid && mine) { n.vel = 60 + Math.floor(Math.random() * 68); count++; }
    });
    commitHistory();
    requestDraw();
    if (window.__renderChannelRack) window.__renderChannelRack();
    toast("RANDOM VELOCITY · " + count);
  }

  box.addEventListener("contextmenu", function(e) {
    var btn = e.target.closest(".crName button");
    if (!btn) return;
    e.preventDefault();
    var ch = rackRowChannel(btn.closest(".crRow"));
    if (!ch) return;
    /* with a multi-selection active, the menu runs on every selected channel */
    var sel = window.__flRackSelectedChannels ? window.__flRackSelectedChannels() : [];
    var multi = sel.length > 1 && sel.indexOf(ch) >= 0;
    var targets = multi ? sel : [ch];
    var sfx = targets.length > 1 ? " (" + targets.length + ")" : "";
    var each = function(fn) { targets.forEach(fn); };
    showFlCtx(e.clientX, e.clientY, [
      { label: "FILL EVERY 2 STEPS" + sfx, fn: function() { each(function(t) { fillSteps(t, 2); }); } },
      { label: "FILL EVERY 4 STEPS" + sfx, fn: function() { each(function(t) { fillSteps(t, 4); }); } },
      { label: "CLEAR STEPS" + sfx, fn: function() { each(function(t) { clearSteps(t); }); } },
      { label: "RANDOM VELOCITY" + sfx, fn: function() { each(function(t) { randomVel(t); }); } },
      { label: "CLONE CHANNEL" + sfx, fn: function() { each(function(t) { cloneChannel(t); }); } }
    ]);
  });

  /* ---- double-click a rack fader to reset it (FL muscle memory) ---- */
  box.addEventListener("dblclick", function(e) {
    var inp = e.target.closest("input[type=range]");
    if (!inp) return;
    var row = inp.closest(".crRow");
    var ch = rackRowChannel(row);
    if (!ch) return;
    var inputs = row.querySelectorAll("input[type=range]");
    var isPan = inputs.length > 1 && inputs[1] === inp;
    pushHistory("reset channel fader");
    if (isPan) inp.value = 0;
    else inp.value = ch.kind === "drum" ? 100 : 80; /* drum gain 1.0 · synth level .8 */
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    commitHistory();
    toast(isPan ? "PAN RESET" : "VOLUME RESET");
  });

  /* ---- live step-column playhead (rack view + playing only) ---- */
  var lastLive = -1;
  function clearLive() {
    var lit = box.querySelectorAll(".crStep.live");
    for (var i = 0; i < lit.length; i++) lit[i].classList.remove("live");
    lastLive = -1;
  }
  setInterval(function() {
    if (!state.playing || document.body.dataset.view !== "channel") {
      if (lastLive >= 0) clearLive();
      return;
    }
    var beat = currentPlayhead();
    var step = Math.floor((((beat % 4) + 4) % 4) * 4) % 16;
    if (step === lastLive) return;
    clearLive();
    lastLive = step;
    var rowEls = box.querySelectorAll(".crRow");
    for (var r = 0; r < rowEls.length; r++) {
      var s = rowEls[r].querySelectorAll(".crStep")[step];
      if (s) s.classList.add("live");
    }
  }, 60);
});

/* ---- swing slider in the rack header ---- */
flWhen("#channelRackView .viewHead", function(head) {
  if (document.getElementById("swingCtl")) return;
  var lab = document.createElement("label");
  lab.id = "swingCtl";
  lab.title = "FL-style shuffle — delays off-beat 16ths (100% = triplet feel)";
  lab.innerHTML = 'SWING <span class="knobWrap"><input type="range" id="swingSlider" min="0" max="100" value="0"><i class="vknob" id="swingKnob"></i></span> <b id="swingVal" style="color:var(--accentTxt2)">0%</b>';
  head.insertBefore(lab, head.lastElementChild);
  var sl = lab.querySelector("#swingSlider");
  var val = lab.querySelector("#swingVal");
  var knob = lab.querySelector("#swingKnob");
  function paintKnob() {
    if (!knob) return;
    var v = Math.max(0, Math.min(100, +sl.value || 0));
    knob.style.setProperty("--p", v / 100);
    knob.dataset.v = Math.round(v);
  }
  if (knob) knob.addEventListener("pointerdown", function(e) {
    e.preventDefault();
    var sy = e.clientY, start = +sl.value;
    knob.setPointerCapture(e.pointerId);
    var mv = function(ev) {
      var v = Math.max(0, Math.min(100, Math.round(start + (sy - ev.clientY) * 0.8)));
      sl.value = String(v);
      sl.dispatchEvent(new Event("input", { bubbles: true }));
      paintKnob();
    };
    var up = function() { knob.removeEventListener("pointermove", mv); knob.removeEventListener("pointerup", up); };
    knob.addEventListener("pointermove", mv);
    knob.addEventListener("pointerup", up, { once: true });
  });
  sl.addEventListener("input", function() {
    state.swing = +sl.value;
    val.textContent = sl.value + "%";
    paintKnob();
  });
  window.__syncSwingUI = function() {
    sl.value = state.swing || 0;
    val.textContent = (state.swing || 0) + "%";
    paintKnob();
  };
  window.__syncSwingUI();
});

/* ======================================================= PLAYLIST TOOLS ==== */
flWhen("#playlistView .viewHead", function(head) {
  if (document.getElementById("plToolBar")) return;
  var bar = document.createElement("span");
  bar.id = "plToolBar";
  var tools = ["pencil", "brush", "delete", "mute", "slip", "slice", "select", "zoom", "playback"];
  var titles = {
    pencil: "Draw — click the grid to place clips",
    brush: "Paint — drag to place clips back to back",
    delete: "Delete clips",
    mute: "Mute clips",
    slip: "Slip — drag clip content left/right inside the window",
    slice: "Slice clips at the click point",
    select: "Select — marquee or click, then drag the selection",
    zoom: "Zoom in (Alt+click = out)",
    playback: "Playback / scrub the timeline"
  };
  var html = "<b>TOOL</b>";
  tools.forEach(function(t) {
    html += '<button data-tool="' + t + '" title="' + titles[t] + '"' + (t === "pencil" ? ' class="on"' : "") + ">" +
      (t === "playback" ? "SCRUB" : t.toUpperCase()) + "</button>";
  });
  html += '<b style="margin-left:8px">SNAP</b><select id="plSnapSel" title="Playlist snap-to-grid (Line / Cell / 1/2 / 1/4 / 1/6 / None)">' +
    '<option value="1">LINE</option><option value="1">CELL</option>' +
    '<option value="0.125">1/2</option><option value="0.0625">1/4</option>' +
    '<option value="0.0416666667">1/6</option><option value="0">NONE</option></select>';
  html += '<button id="plStretchBtn" title="Stretch mode — drag the right edge to stretch; audio speed and pitch change together (Shift+M)">STRETCH</button>';
  html += '<b style="margin-left:8px">ZOOM</b><button id="plZoomOut" title="Zoom out">&#8722;</button><button id="plZoomIn" title="Zoom in">+</button>';
  bar.innerHTML = html;
  head.appendChild(bar);

  /* ---- globals used by the 04 / 08 clip handlers ---- */
  window.__plSnap = 1;
  window.__plSnapQ = function(v) {
    var s = window.__plSnap;
    return s ? Math.round(v / s) * s : v;
  };
  window.__plStretch = false;
  window.__plMoveSet = function(cl) {
    var out = [cl];
    var flags = window.__playlistTrackFlags || [];
    var t = cl.track;
    var partner = -1;
    if (flags[t] && flags[t].group && t > 0) partner = t - 1;
    else if (flags[t + 1] && flags[t + 1].group && t + 1 < 15) partner = t + 1;
    var all = (window.__playlistClips || []).slice();
    var A = window.__advancedPlaylist;
    if (A) all = all.concat(A.audio, A.automation);
    var sel = all.filter(function(c) { return c.sel; });
    if (sel.length) {
      if (sel.indexOf(cl) < 0) sel.push(cl);
      return sel;
    }
    if (partner >= 0) {
      all.forEach(function(c) { if (c.track === partner && out.indexOf(c) < 0) out.push(c); });
    }
    return out;
  };

  var levels = [16, 24, 36, 48, 72];
  var zi = 2;
  function applyZoom() {
    var pv = document.getElementById("playlistView");
    if (pv) pv.style.setProperty("--plCell", levels[zi] + "px");
    if (window.__flPlaylist && window.__flPlaylist.render) window.__flPlaylist.render();
    if (window.__renderAdvanced) window.__renderAdvanced();
    toast("PLAYLIST ZOOM · " + Math.round((levels[zi] / 36) * 100) + "%");
  }
  window.__plZoom = function(d) {
    zi = Math.max(0, Math.min(levels.length - 1, zi + d));
    applyZoom();
  };

  var stretchBtn = bar.querySelector("#plStretchBtn");
  function setStretch(on) {
    window.__plStretch = !!on;
    stretchBtn.classList.toggle("on", !!on);
    toast("STRETCH " + (on ? "ON — DRAG CLIP EDGES TO STRETCH" : "OFF — EDGES TRIM"));
  }
  stretchBtn.addEventListener("click", function() { setStretch(!window.__plStretch); });
  document.addEventListener("keydown", function(e) {
    if (e.target.matches("input,select,textarea,[contenteditable=true]")) return;
    if (e.shiftKey && e.code === "KeyM") {
      e.preventDefault();
      setStretch(!window.__plStretch);
    }
  });

  var snapSel = bar.querySelector("#plSnapSel");
  snapSel.addEventListener("change", function() {
    window.__plSnap = +snapSel.value;
    toast("SNAP · " + snapSel.options[snapSel.selectedIndex].text);
  });

  bar.addEventListener("click", function(e) {
    var t = e.target.closest("[data-tool]");
    if (t) {
      window.__plTool = t.dataset.tool;
      bar.querySelectorAll("button[data-tool]").forEach(function(b) { b.classList.toggle("on", b === t); });
      toast("PLAYLIST TOOL · " + (t.dataset.tool === "playback" ? "SCRUB" : t.dataset.tool.toUpperCase()));
      return;
    }
    if (e.target.id === "plZoomOut") window.__plZoom(-1);
    if (e.target.id === "plZoomIn") window.__plZoom(1);
  });
});

flWhen("#plGrid", function(grid) {
  if (grid.__flTools) return;
  grid.__flTools = true;

  function clips() { return window.__playlistClips || []; }
  function clipById(id) {
    var found = null;
    clips().forEach(function(c) { if (!found && String(c.id) === String(id)) found = c; });
    return found;
  }
  function newClipId() {
    return window.__playlistClipId ? window.__playlistClipId() : (Date.now() % 1000000 + Math.floor(Math.random() * 1000));
  }
  function refresh() { if (window.__refreshPlaylist) window.__refreshPlaylist(); }
  function adv() { return window.__advancedPlaylist || { audio: [], automation: [] }; }
  function resolveClip(el) {
    if (!el) return null;
    if (el.classList.contains("plClip")) { var c = clipById(el.dataset.cid); return c ? { o: c, el: el } : null; }
    if (el.dataset.aid != null) {
      var a = adv().audio.filter(function(x) { return String(x.id) === String(el.dataset.aid); })[0];
      return a ? { o: a, el: el } : null;
    }
    if (el.dataset.automation != null) {
      var u = adv().automation.filter(function(x) { return String(x.id) === String(el.dataset.automation); })[0];
      return u ? { o: u, el: el } : null;
    }
    return null;
  }
  function elOf(o) {
    if (clips().indexOf(o) >= 0) return grid.querySelector('.plClip[data-cid="' + o.id + '"]');
    if (adv().audio.indexOf(o) >= 0) return grid.querySelector('.advClip[data-aid="' + o.id + '"]');
    return grid.querySelector('.advAutomation[data-automation="' + o.id + '"]');
  }
  function clearSel() {
    clips().forEach(function(c) { c.sel = false; });
    adv().audio.forEach(function(c) { c.sel = false; });
    adv().automation.forEach(function(c) { c.sel = false; });
  }
  function cellGeom() {
    var tr = grid.querySelector(".plTrack");
    var pv = document.getElementById("playlistView");
    var v = pv ? parseFloat(getComputedStyle(pv).getPropertyValue("--plCell")) : 0;
    return {
      tw: tr ? tr.getBoundingClientRect().width || 142 : 142,
      cw: v || 36
    };
  }
  function placeArmed(track, bar) {
    var a = window.__plArmed;
    if (!a) return;
    if (a.type === "pattern") {
      pushHistory("place pattern clip");
      clips().push({ id: newClipId(), track: track, bar: bar, len: window.__patternClipLength ? window.__patternClipLength(a.layer) : 1, layer: a.layer });
      commitHistory(); refresh();
      toast("CLIP PLACED");
    } else if (a.type === "audio") {
      if (window.__placeAudioClip) window.__placeAudioClip(a.ref, track, bar);
    } else if (a.type === "auto") {
      if (window.__placeAutomationClip) window.__placeAutomationClip(a.ref, track, bar);
    }
  }

  /* capture phase: runs before the cell/clip handlers bound in renderPlaylist */
  grid.addEventListener("click", function(e) {
    if (window.__plArmed) {
      var cellA = e.target.closest(".plCell");
      if (!cellA) return;
      e.stopPropagation(); e.preventDefault(); e.stopImmediatePropagation();
      placeArmed(+cellA.dataset.track, +cellA.dataset.bar);
      return;
    }
    var tool = window.__plTool || "pencil";
    if (tool === "select" || tool === "zoom" || tool === "playback") {
      /* acted on pointerdown — swallow the click so no cell is added */
      if (e.target.closest(".plCell")) {
        e.stopPropagation(); e.preventDefault(); e.stopImmediatePropagation();
      }
      return;
    }
    if (tool === "brush") {
      /* the stroke already painted on pointerdown — swallow the click */
      if (e.target.closest(".plCell")) {
        e.stopPropagation(); e.preventDefault(); e.stopImmediatePropagation();
      }
      return;
    }
    if (tool === "pencil") return;
    var audioEl = e.target.closest(".advClip.audio");
    if (tool === "slice" && audioEl && window.__sliceAudioClip) {
      e.stopPropagation(); e.preventDefault(); e.stopImmediatePropagation();
      var audio = (window.__advancedPlaylist.audio || []).find(function(c) { return c.id === +audioEl.dataset.aid; });
      if (audio) {
        var cut = audio.bar + (e.clientX - audioEl.getBoundingClientRect().left) / cellGeom().cw;
        window.__sliceAudioClip(audio.id, (window.__plSnapQ || function(v) { return v; })(cut));
      }
      return;
    }
    /* slice / mute / delete: block the pencil cell-add inside the grid */
    if (!e.target.closest(".plCell")) return;
    e.stopPropagation(); e.preventDefault(); e.stopImmediatePropagation();
    var clipEl = e.target.closest(".plClip");
    if (!clipEl) return;
    var cl = clipById(clipEl.dataset.cid);
    if (!cl) return;
    if (tool === "mute") {
      pushHistory("mute playlist clip");
      cl.muted = !cl.muted;
      commitHistory();
      refresh();
      toast(cl.muted ? "CLIP MUTED" : "CLIP UNMUTED");
      return;
    }
    if (tool === "delete") {
      pushHistory("delete playlist clip");
      var arr = clips(), i = arr.indexOf(cl);
      if (i >= 0) arr.splice(i, 1);
      commitHistory();
      refresh();
      toast("CLIP DELETED");
      return;
    }
    if (tool === "slice") {
      if (cl.len < 2) { toast("CLIP TOO SHORT TO SLICE"); return; }
      var cw = cellGeom().cw;
      var rel = e.clientX - clipEl.getBoundingClientRect().left;
      var cut = cl.bar + Math.round(rel / cw);
      cut = Math.max(cl.bar + 1, Math.min(cl.bar + cl.len - 1, cut));
      if (cut <= cl.bar || cut >= cl.bar + cl.len) { toast("SLICE AT A BAR LINE"); return; }
      pushHistory("slice playlist clip");
      var right = { id: newClipId(), track: cl.track, bar: cut, len: cl.bar + cl.len - cut, layer: cl.layer, muted: cl.muted };
      cl.len = cut - cl.bar;
      clips().push(right);
      commitHistory();
      refresh();
      toast("CLIP SLICED");
      return;
    }
  }, true);

  /* ---- pointerdown: pencil + slip pass through to the clip elements ---- */
  var painting = false;
  function paintAt(cell) {
    var t = +cell.dataset.track, b = +cell.dataset.bar;
    if (!(t >= 0) || !(b >= 0)) return;
    var arr = clips();
    var exists = arr.some(function(c) { return c.track === t && c.bar === b; });
    if (exists) return;
    arr.push({ id: newClipId(), track: t, bar: b, len: window.__patternClipLength ? window.__patternClipLength(state.active) : 1, layer: state.active });
  }
  grid.addEventListener("pointerdown", function(e) {
    var tool = window.__plTool || "pencil";
    if (tool === "pencil" || tool === "slip") return;   /* clip elements own draw + slip */
    if (!e.target.closest(".plCell")) return;            /* ruler seek + track M/S keep working */
    e.stopPropagation(); e.stopImmediatePropagation();
    if (e.button !== 0) return;
    var g = cellGeom();
    var snapQ = window.__plSnapQ || function(v) { return v; };

    if (tool === "brush") {
      if (e.target.closest(".plClip")) return;    /* no clip dragging while painting */
      e.preventDefault();
      pushHistory("paint clips");
      paintAt(e.target.closest(".plCell"));
      painting = true;
      return;
    }

    if (tool === "select") {
      var clipEl = e.target.closest(".plClip,.advClip,.advAutomation");
      var tgt = resolveClip(clipEl);
      var sx = e.clientX, sy = e.clientY, moved = false;
      if (tgt) {
        if (e.shiftKey) {
          tgt.o.sel = !tgt.o.sel;
          tgt.el.classList.toggle("sel", !!tgt.o.sel);
          return;
        }
        if (!tgt.o.sel) {
          clearSel();
          grid.querySelectorAll(".plClip.sel,.advClip.sel,.advAutomation.sel").forEach(function(x) { x.classList.remove("sel"); });
          tgt.o.sel = true;
          tgt.el.classList.add("sel");
        }
        var set = (window.__plMoveSet ? window.__plMoveSet(tgt.o) : [tgt.o]);
        set.forEach(function(o) { o._b0 = o.bar; });
        tgt.o._t0 = tgt.o.track;
        pushHistory("move clips");
        var mv = function(ev) {
          var dx = (ev.clientX - sx) / g.cw;
          if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 4) moved = true;
          if (!moved) return;
          set.forEach(function(o) {
            o.bar = Math.max(0, +snapQ((o._b0 == null ? o.bar : o._b0) + dx).toFixed(4));
            var el = elOf(o);
            if (el) el.style.transform = "translateX(" + (dx * g.cw) + "px)";
          });
          var dt = Math.round((ev.clientY - sy) / 34);
          if (dt) tgt.o.track = Math.max(0, Math.min(15, tgt.o._t0 + dt));
        };
        var up = function() {
          window.removeEventListener("pointermove", mv);
          window.removeEventListener("pointerup", up);
          set.forEach(function(o) { delete o._b0; var el = elOf(o); if (el) el.style.transform = ""; });
          delete tgt.o._t0;
          if (moved) { commitHistory(); refresh(); }
        };
        window.addEventListener("pointermove", mv);
        window.addEventListener("pointerup", up);
        return;
      }
      /* marquee over empty grid */
      var sc0 = document.querySelector(".plScroll");
      if (!sc0) return;
      var r0 = sc0.getBoundingClientRect();
      var mq = document.createElement("div");
      mq.className = "plMarquee";
      sc0.appendChild(mq);
      var x0 = e.clientX, y0 = e.clientY;
      var mv2 = function(ev) {
        var l = Math.min(x0, ev.clientX), t = Math.min(y0, ev.clientY);
        mq.style.left = (l - r0.left + sc0.scrollLeft) + "px";
        mq.style.top = (t - r0.top + sc0.scrollTop) + "px";
        mq.style.width = Math.abs(ev.clientX - x0) + "px";
        mq.style.height = Math.abs(ev.clientY - y0) + "px";
      };
      var up2 = function() {
        window.removeEventListener("pointermove", mv2);
        window.removeEventListener("pointerup", up2);
        var mr = mq.getBoundingClientRect();
        mq.remove();
        if (mr.width < 4 && mr.height < 4) {
          clearSel();
          grid.querySelectorAll(".plClip.sel,.advClip.sel,.advAutomation.sel").forEach(function(x) { x.classList.remove("sel"); });
          return;
        }
        pushHistory("select clips");
        clearSel();
        grid.querySelectorAll(".plClip,.advClip,.advAutomation").forEach(function(el) {
          var rr = el.getBoundingClientRect();
          if (rr.left < mr.right && rr.right > mr.left && rr.top < mr.bottom && rr.bottom > mr.top) {
            var t2 = resolveClip(el);
            if (t2) { t2.o.sel = true; el.classList.add("sel"); }
          }
        });
        commitHistory();
      };
      window.addEventListener("pointermove", mv2);
      window.addEventListener("pointerup", up2);
      return;
    }

    if (tool === "zoom") {
      window.__plZoom(e.altKey ? -1 : 1);
      return;
    }

    if (tool === "playback") {
      var wasPlaying = state.playing;
      if (state.playing) stopPlay();
      var seek = function(ev) {
        var scP = document.querySelector(".plScroll");
        if (!scP) return;
        var rp = scP.getBoundingClientRect();
        var gg = cellGeom();
        state.playhead = Math.max(0, ((ev.clientX - rp.left + scP.scrollLeft - gg.tw) / gg.cw) * 4);
        requestDraw();
      };
      seek(e);
      var mv3 = function(ev) { seek(ev); };
      var up3 = function() {
        window.removeEventListener("pointermove", mv3);
        window.removeEventListener("pointerup", up3);
        if (wasPlaying) startPlay(state.playhead, false);
      };
      window.addEventListener("pointermove", mv3);
      window.addEventListener("pointerup", up3);
      return;
    }
    /* mute / delete / slice: no dragging — the click path above handles them */
  }, true);

  function endPaint() {
    if (!painting) return;
    painting = false;
    commitHistory();
    refresh();
  }
  document.addEventListener("pointerup", endPaint);
  document.addEventListener("pointercancel", endPaint);
});

/* ======================================================= MIXER ============== */
flWhen("#mixStrips", function(strips) {
  if (strips.__flMix) return;
  strips.__flMix = true;
  strips.addEventListener("dblclick", function(e) {
    var inp = e.target.closest("input[type=range]");
    if (!inp) return;
    pushHistory("reset mixer fader");
    if (inp.classList.contains("pan")) inp.value = 0;
    else inp.value = 100; /* 0..200 range → 100 = 0 dB unity */
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    commitHistory();
    toast("FADER RESET");
  });
});

/* ======================================================= F8 BROWSER ======== */
var flbTab = "kit";
(function buildFlBrowser() {
  var el = document.createElement("aside");
  el.id = "flBrowser";
  el.className = "hidden";
  el.innerHTML =
    '<div class="flbHead"><strong>BROWSER</strong><button id="flbClose" title="Close (Esc)">&#10005;</button></div>' +
    '<input id="flbSearch" placeholder="SEARCH&#8230;" spellcheck="false">' +
    '<div class="flbTabs"><button data-tab="kit" class="on">KIT</button><button data-tab="samples">SAMPLES</button><button data-tab="presets">PRESETS</button><button data-tab="midi">MIDI</button></div>' +
    '<div id="kitBar"><button id="kitLoad" title="Pick a drum folder — its subfolders become the tree">LOAD FOLDER&#8230;</button>' +
    '<button id="kitClear" title="Clear the folder from the browser">&#10005;</button><span id="kitName">NO FOLDER</span></div>' +
    '<div id="flbList"></div>' +
    '<div id="kitTree" tabindex="-1"></div>' +
    '<section id="midiBrowser" aria-label="MIDI browser" hidden></section>';
  document.body.appendChild(el);

  function renderFlBrowser() {
    var list = document.getElementById("flbList");
    var tree = document.getElementById("kitTree");
    var qEl = document.getElementById("flbSearch");
    var q = ((qEl && qEl.value) || "").trim().toLowerCase();
    var midi = document.getElementById("midiBrowser"), kitBar = document.getElementById("kitBar");
    if (midi) midi.hidden = flbTab !== "midi";
    if (kitBar) kitBar.hidden = flbTab === "midi";
    if (flbTab === "midi") {
      if (list) list.classList.add("hidden");
      if (tree) tree.classList.add("hidden");
      if (window.__midiBrowse) window.__midiBrowse.render(q);
      return;
    }
    if (flbTab === "kit") {
      if (list) list.classList.add("hidden");
      if (tree) tree.classList.remove("hidden");
      kit.query = q;
      renderKitTree();
      return;
    }
    if (!list) return;
    if (tree) {
      tree.classList.add("hidden");
      if (tree.contains(document.activeElement)) tree.blur();
    }
    kit.query = "";
    var html = "";
    if (flbTab === "presets") {
      var groups = {};
      (typeof allPresets === "function" ? allPresets() : PRESETS).forEach(function(p) {
        var cat = p.cat || "OTHER";
        (groups[cat] = groups[cat] || []).push(p);
      });
      Object.keys(groups).forEach(function(cat) {
        var rows = groups[cat].filter(function(p) {
          return !q || p.name.toLowerCase().indexOf(q) >= 0 || cat.toLowerCase().indexOf(q) >= 0;
        });
        if (!rows.length) return;
        html += '<div class="flbGroup">' + escapeHtml(cat) + "</div>";
        rows.forEach(function(p) {
          html += '<div class="flbRow" data-preset="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + "</div>";
        });
      });
      if (!html) html = '<div class="flbEmpty">NO PRESETS MATCH.</div>';
    } else {
      var entries = browserEntries().filter(function(e) { return !q || e.n.toLowerCase().indexOf(q) >= 0; });
      entries.forEach(function(e) {
        html += '<div class="flbRow' + (e.i === drumUI.sel ? " on" : "") + '" data-elt="' + e.i + '">' +
          escapeHtml(e.n) + (e.user ? "<i>USER</i>" : "<i>SYNTH</i>") + "</div>";
      });
      if (!html) html = '<div class="flbEmpty">NO SAMPLES. LOAD YOUR OWN FILES FROM THE DRUM KIT.</div>';
    }
    list.innerHTML = html;
    list.classList.remove("hidden");   /* KIT tab hides the list — bring it back */
  }

  function previewPreset(id) {
    try {
      var p = presetByID(id);
      if (!p) return;
      var c = ac();
      if (!c) return;
      if (c.state === "suspended") c.resume();
      var t = c.currentTime;
      var v = createVoice(c, outNode(), p.patch, 60, t + 0.02, { vel: 0.75 });
      setTimeout(function() { try { v.release(t + 0.45, t + 0.75); } catch (e) {} }, 470);
    } catch (e) { /* audition is a bonus — never block the click */ }
  }

  el.querySelector("#flbList").addEventListener("click", function(e) {
    var pr = e.target.closest("[data-preset]");
    if (pr) {
      applyPreset(pr.dataset.preset);
      previewPreset(pr.dataset.preset);
      renderFlBrowser();
      return;
    }
    var sm = e.target.closest("[data-elt]");
    if (sm) {
      var i = +sm.dataset.elt;
      drumUI.sel = i;
      if (typeof renderInspector === "function") renderInspector();
      try { previewPad(i); } catch (err) {}
      renderFlBrowser();
    }
  });
  el.querySelector("#flbSearch").addEventListener("input", renderFlBrowser);
  el.querySelector("#flbClose").addEventListener("click", function() { window.__toggleFlBrowser(false); });
  el.querySelector(".flbTabs").addEventListener("click", function(e) {
    var b = e.target.closest("[data-tab]");
    if (!b) return;
    if (flbTab === "midi" && b.dataset.tab !== "midi" && window.__midiBrowse) window.__midiBrowse.stop();
    if (flbTab !== "midi" && b.dataset.tab === "midi" && typeof stopKitPreview === "function") stopKitPreview();
    flbTab = b.dataset.tab;
    el.querySelectorAll(".flbTabs button").forEach(function(x) { x.classList.toggle("on", x === b); });
    renderFlBrowser();
  });

  window.__flbRender = renderFlBrowser;
  window.__flbTab = function() { return flbTab; };
  window.__flBrowserOpen = function() { return !el.classList.contains("hidden"); };
  window.__toggleFlBrowser = function(force) {
    var open = (force === undefined) ? el.classList.contains("hidden") : !!force;
    if (!open && window.__midiBrowse) window.__midiBrowse.stop();
    el.classList.toggle("hidden", !open);
    document.body.classList.toggle("flb-open", open);
    if (open) {
      renderFlBrowser();
      var s = el.querySelector("#flbSearch");
      if (s) s.focus();
    }
  };
})();

/* BROWSER button next to the view toggles (not inside #viewToggles, so the
   existing data-view click wiring never touches it) */
flWhen("#viewToggles", function(vt) {
  if (document.getElementById("btnBrowser")) return;
  var b = document.createElement("button");
  b.id = "btnBrowser";
  b.textContent = "BROWSER [F8]";
  b.title = "Left browser — kit, samples, presets & MIDI (F8)";
  b.addEventListener("click", function() { if (window.__toggleFlBrowser) window.__toggleFlBrowser(); });
  vt.parentNode.insertBefore(b, vt.nextSibling);
});

/* ======================================================= CORE BAR ========== */
flWhen("#coreBar", function(bar) {
  if (document.getElementById("btnUndo")) return;
  var vt = document.getElementById("viewToggles");
  function mk(id, txt, title, fn) {
    var b = document.createElement("button");
    b.id = id;
    b.textContent = txt;
    b.title = title;
    b.addEventListener("click", fn);
    return b;
  }
  var u = mk("btnUndo", "UNDO", "Undo (Ctrl+Z)", function() { undo(); });
  var r = mk("btnRedo", "REDO", "Redo (Ctrl+Y)", function() { redo(); });
  // The menu-bar upgrade may already have moved the view toggles elsewhere.
  if (vt && vt.parentNode === bar) {
    bar.insertBefore(u, vt);
    bar.insertBefore(r, vt);
  } else {
    bar.appendChild(u);
    bar.appendChild(r);
  }
  /* the static METRO button starts inside .tb-row, which initUpgrade hides —
     relocate it next to the transport (listeners survive the move) */
  var metro = document.getElementById("btnMetro");
  var stop = document.getElementById("btnStop");
  if (metro && stop && metro.parentNode !== bar) {
    stop.parentNode.insertBefore(metro, stop.nextSibling);
  }
});

/* ============================================================================
   FL revamp · Drum-machine channel settings + Sampler + pad groups
   ----------------------------------------------------------------------------
   · Alt+G ......... FL "Group selected channels" — name popup (typing-safe)
   · Shift+RMB ..... quick-group a pad · Shift+click = multi-select for Alt+G
   · PgUp/PgDn ..... cycle pad groups while the rack/drum machine is focused
   · SEPARATE BY CHANNEL — playlist clip menu splits a drum clip per pad
   · flKnobify ..... FL-style rotary knobs over the existing range inputs
   ========================================================================== */

/* ---------------------- shared right-click menu helper -------------------- */
var flCtxMenu = null;
function flCtxClose() { if (flCtxMenu) { flCtxMenu.remove(); flCtxMenu = null; } }
function flCtxOpen(x, y, items) {
  flCtxClose();
  var m = document.createElement("div");
  m.className = "flCtx";
  items.forEach(function(it) {
    if (it === "-") {
      var s = document.createElement("div");
      s.className = "mi";
      s.style.cssText = "pointer-events:none;opacity:.35;margin:3px 0;border-top:1px solid var(--line2)";
      m.appendChild(s);
      return;
    }
    var b = document.createElement("div");
    b.className = "mi" + (it.cls ? " " + it.cls : "");
    b.textContent = it.label;
    b.addEventListener("click", function() { flCtxClose(); it.fn(); });
    m.appendChild(b);
  });
  document.body.appendChild(m);
  var mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.max(4, Math.min(window.innerWidth - mw - 6, x)) + "px";
  m.style.top = Math.max(4, Math.min(window.innerHeight - mh - 6, y)) + "px";
  flCtxMenu = m;
}
document.addEventListener("pointerdown", function(e) {
  if (flCtxMenu && !flCtxMenu.contains(e.target)) flCtxClose();
}, true);

/* ------------------------------ pad groups -------------------------------- */
function flPadGroups() {
  var seen = {}, out = [];
  (state.drums || []).forEach(function(d) {
    var g = d && d.group;
    if (g && !seen[g]) { seen[g] = 1; out.push(g); }
  });
  return out;
}
function togglePadGroup(i) {
  var d = state.drums[i];
  if (!d) return;
  pushHistory("group pad");
  if (!state.drumGroup) {
    var gs = flPadGroups();
    if (gs.length) {
      d.group = gs[0];
      state.drumGroup = gs[0];
      toast("PAD " + (i + 1) + " → " + gs[0] + " · SHIFT+RMB AGAIN TO CYCLE");
    } else {
      d.group = "DRUMS";
      state.drumGroup = "DRUMS";
      toast("GROUPED · DRUMS — ALT+G TO RENAME");
    }
  } else if ((d.group || "") === state.drumGroup) {
    d.group = "";
    state.drumGroup = "";
    toast("UNGROUPED · SHOWING ALL PADS");
  } else {
    d.group = state.drumGroup;
    toast("PAD " + (i + 1) + " → " + state.drumGroup);
  }
  commitHistory();
  renderDrumPanel();
}
function togglePadSelect(i) {
  if (!drumUI.groupSel) drumUI.groupSel = new Set();
  var s = drumUI.groupSel;
  if (s.has(i)) s.delete(i); else s.add(i);
  renderDrumPanel();
  toast(s.size ? s.size + " PAD(S) SELECTED — ALT+G TO GROUP" : "SELECTION CLEARED");
}
window.togglePadGroup = togglePadGroup;
window.togglePadSelect = togglePadSelect;

/* --------------------- Alt+G · FL group-name popup ------------------------ */
function flEnsurePrompt() {
  if (document.getElementById("flPrompt")) return;
  var box = document.createElement("div");
  box.id = "flPrompt";
  box.className = "hidden";
  box.innerHTML =
    '<div id="flPromptBox">' +
    '<div class="flCwBar"><span class="flCwDot"></span><strong>GROUP SELECTED CHANNELS</strong></div>' +
    '<input id="flPromptInput" placeholder="GROUP NAME" maxlength="18" spellcheck="false" autocomplete="off">' +
    '<div class="flBtnRow"><button id="flPromptOk" class="primary">CREATE</button><button id="flPromptCancel">CANCEL</button></div>' +
    "</div>";
  document.body.appendChild(box);
  var input = document.getElementById("flPromptInput");
  document.getElementById("flPromptOk").addEventListener("click", flPromptApply);
  document.getElementById("flPromptCancel").addEventListener("click", function() { box.classList.add("hidden"); });
  input.addEventListener("keydown", function(e) {
    if (e.key === "Enter") { e.preventDefault(); e.stopImmediatePropagation(); flPromptApply(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); box.classList.add("hidden"); }
    else if (e.key === "Tab") { e.preventDefault(); e.stopImmediatePropagation(); }
  });
  box.addEventListener("pointerdown", function(e) { if (e.target === box) box.classList.add("hidden"); });
}
function openPadGroupPrompt() {
  if (!state.drumOpen && document.body.dataset.view !== "channel") {
    toast("OPEN THE DRUM MACHINE OR CHANNEL RACK FIRST (ALT+G)");
    return;
  }
  flEnsurePrompt();
  if (!drumUI.groupSel) drumUI.groupSel = new Set();
  if (!drumUI.groupSel.size && drumUI.sel != null && state.drums[drumUI.sel]) drumUI.groupSel.add(drumUI.sel);
  if (!drumUI.groupSel.size) { toast("SELECT PADS FIRST"); return; }
  renderDrumPanel();
  var input = document.getElementById("flPromptInput");
  var shared = "";
  drumUI.groupSel.forEach(function(i) {
    var g = state.drums[i] && state.drums[i].group;
    if (!g) shared = "";
    else if (!shared) shared = g;
    else if (shared !== g) shared = "";
  });
  input.value = shared;
  document.getElementById("flPrompt").classList.remove("hidden");
  setTimeout(function() { input.focus(); input.select(); }, 0);
}
function flPromptApply() {
  var box = document.getElementById("flPrompt");
  var name = (document.getElementById("flPromptInput").value || "").trim().toUpperCase().slice(0, 18);
  box.classList.add("hidden");
  if (!name) { toast("GROUP NAME REQUIRED"); return; }
  pushHistory("group channels");
  var sel = drumUI.groupSel || [];
  sel.forEach(function(i) { if (state.drums[i]) state.drums[i].group = name; });
  if (drumUI.groupSel) drumUI.groupSel.clear();
  state.drumGroup = name; /* FL: the rack jumps to the new group */
  commitHistory();
  renderDrumPanel();
  toast("GROUPED · " + name);
}
window.openPadGroupPrompt = openPadGroupPrompt;

/* ------------------- PgUp/PgDn = switch channel group -------------------- */
window.flPadGroupCycle = function(dir) {
  if (!state.drumOpen && document.body.dataset.view !== "channel") return false;
  var groups = flPadGroups();
  if (!groups.length) return false;
  var list = [""].concat(groups);
  var idx = list.indexOf(state.drumGroup);
  if (idx < 0) idx = 0;
  idx = (idx + dir + list.length) % list.length;
  state.drumGroup = list[idx];
  renderDrumPanel();
  toast(state.drumGroup ? "GROUP · " + state.drumGroup : "GROUP · ALL");
  return true;
};

/* ------------------------- group chip bar (pads) -------------------------- */
window.__renderPadGroups = function() {
  var bar = document.getElementById("padGroups");
  if (!bar) return;
  var groups = flPadGroups();
  var html = '<span class="pgLbl">GROUPS</span><button class="pgChip' + (!state.drumGroup ? " on" : "") + '" data-g="">ALL</button>';
  groups.forEach(function(g) {
    html += '<button class="pgChip' + (state.drumGroup === g ? " on" : "") + '" data-g="' + escapeHtml(g) + '">' + escapeHtml(g) + "</button>";
  });
  if (!groups.length) html += '<span class="pgHint">SHIFT+RMB A PAD · ALT+G TO NAME A GROUP</span>';
  bar.innerHTML = html;
  Array.prototype.forEach.call(bar.querySelectorAll(".pgChip"), function(b) {
    b.addEventListener("click", function() {
      state.drumGroup = b.dataset.g || "";
      renderDrumPanel();
      toast(state.drumGroup ? "GROUP FILTER · " + state.drumGroup : "SHOWING ALL PADS");
    });
  });
};

/* --------------------------- FL rotary knobs ------------------------------ */
function flKnobify(dc, opts) {
  if (!dc || dc._flKnob) return null;
  opts = opts || {};
  var input = dc.querySelector("input[type=range]");
  if (!input) return null;
  dc._flKnob = true;
  dc.classList.add("flKnob");
  var top = dc.querySelector(".top");
  if (!top) {
    top = document.createElement("div");
    top.className = "top";
    dc.insertBefore(top, dc.firstChild);
  }
  var valEl = top.querySelector("b:not(:empty)") || top.querySelector("output");
  var own = false;
  if (!valEl) {
    valEl = document.createElement("output");
    top.appendChild(valEl);
    own = true;
  }
  var defV = +input.value; /* double-click returns to the value at bind time */
  var dial = document.createElement("div");
  dial.className = "flKnobDial";
  var ptr = document.createElement("div");
  ptr.className = "flKnobPtr";
  dial.appendChild(ptr);
  dc.insertBefore(dial, dc.firstChild);
  var fmt = opts.fmt || function(v) { return String(v); };
  function paint() {
    var min = +input.min || 0, max = +input.max || 100;
    var v = +input.value;
    var f = max > min ? (v - min) / (max - min) : 0;
    ptr.style.setProperty("--rot", (-135 + f * 270) + "deg");
    dial.style.setProperty("--fill", (f * 100) + "%");
    if (own) valEl.textContent = fmt(v);
  }
  var dragging = false, sy = 0, sv = 0;
  dc.addEventListener("pointerdown", function(e) {
    if (e.button !== 0) return;
    dragging = true; sy = e.clientY; sv = +input.value;
    try { dc.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  dc.addEventListener("pointermove", function(e) {
    if (!dragging) return;
    var min = +input.min || 0, max = +input.max || 100;
    var range = max - min;
    var v = sv + (sy - e.clientY) / 130 * range;
    v = Math.max(min, Math.min(max, v));
    input.value = v;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    paint();
  });
  function stop(e) {
    if (!dragging) return;
    dragging = false;
    try { dc.releasePointerCapture(e.pointerId); } catch (err) {}
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  dc.addEventListener("pointerup", stop);
  dc.addEventListener("pointercancel", stop);
  dc.addEventListener("dblclick", function(e) {
    e.preventDefault();
    input.value = opts.def != null ? opts.def : defV;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    paint();
  });
  dc.addEventListener("wheel", function(e) {
    e.preventDefault();
    var min = +input.min || 0, max = +input.max || 100;
    var range = max - min;
    var step = (range > 40 ? range / 100 : Math.max(1, range / 50)) * (e.shiftKey ? 10 : 1);
    var v = +input.value + (e.deltaY < 0 ? step : -step);
    v = Math.max(min, Math.min(max, v));
    input.value = v;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    paint();
    clearTimeout(dc.__wh);
    dc.__wh = setTimeout(function() { input.dispatchEvent(new Event("change", { bubbles: true })); }, 400);
  }, { passive: false });
  dc._flPaint = paint;
  paint();
  return dc;
}

/* ------------------- inspector / sampler canvas painting ------------------ */
function flPaintWaveTo(cv, data, synth) {
  if (!cv) return;
  var g;
  try { g = cv.getContext("2d"); } catch (e) { return; }
  if (!g) return;
  var W = cv.width, H = cv.height, mid = H / 2, amp = H / 2 - 5;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "#0a0b0d";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(255,255,255,.10)";
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, mid); g.lineTo(W, mid); g.stroke();
  if (data && data.length) {
    g.fillStyle = "#FFAA28";
    for (var px = 0; px < W; px++) {
      var i0 = Math.floor(px * data.length / W);
      var i1 = Math.min(data.length, i0 + Math.max(1, Math.floor(data.length / W)));
      var sub = Math.max(1, Math.floor((i1 - i0) / 12));
      var mn = 0, mx = 0;
      for (var i = i0; i < i1; i += sub) {
        var v = data[i];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      g.fillRect(px, mid - mx * amp, 1, Math.max(1, (mx - mn) * amp));
    }
  } else {
    var isHat = synth === "hat", isSnare = synth === "snare";
    var freq = isHat ? 7 : isSnare ? 2.4 : 1.2;
    var dec = isHat ? 14 : isSnare ? 7 : 4.2;
    g.beginPath();
    g.moveTo(0, mid);
    for (var x = 0; x < W; x++) {
      var t = x / W;
      var env = Math.exp(-t * dec);
      var noise = Math.sin(x * 12.9898) * 43758.5453;
      noise = (noise - Math.floor(noise)) * 2 - 1;
      var s = Math.sin(t * Math.PI * 2 * freq * 6);
      var v2 = (isSnare || isHat ? s * 0.35 + noise * 0.65 : s) * env;
      g.lineTo(x, mid - v2 * amp);
    }
    g.strokeStyle = "#FFAA28";
    g.lineWidth = 1.4;
    g.stroke();
  }
  g.strokeStyle = "rgba(255,255,255,.05)";
  for (var k = 1; k < 8; k++) {
    g.beginPath(); g.moveTo(W * k / 8, 0); g.lineTo(W * k / 8, H); g.stroke();
  }
}
function flPaintEnvGraph() {
  var cv = document.getElementById("inspEnv");
  if (!cv) return;
  var g;
  try { g = cv.getContext("2d"); } catch (e) { return; }
  if (!g) return;
  var d = state.drums[drumUI.sel];
  var E = (d && d.env) || { a: 0, d: 0.05, s: 1, r: 0 };
  var a = Math.max(0, +E.a || 0), dec = Math.max(0.001, +E.d || 0.05),
      s = Math.max(0, Math.min(1, E.s == null ? 1 : +E.s)), r = Math.max(0, +E.r || 0);
  var hold = 0.35;
  var total = Math.max(0.5, a + dec + hold + r);
  var W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "#0a0b0d";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(255,255,255,.06)";
  g.lineWidth = 1;
  for (var i = 1; i < 4; i++) {
    g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke();
  }
  function X(t) { return 4 + (t / total) * (W - 8); }
  function Y(v) { return H - 6 - v * (H - 14); }
  g.strokeStyle = "#7CFC9B";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X(0), Y(a >= 0.002 ? 0 : 1));
  if (a >= 0.002) g.lineTo(X(a), Y(1));
  g.lineTo(X(a + dec), Y(s));
  g.lineTo(X(a + dec + hold), Y(s));
  g.lineTo(X(total), Y(r >= 0.005 ? 0 : s));
  g.stroke();
  g.fillStyle = "rgba(255,255,255,.45)";
  g.font = "9px monospace";
  g.fillText("A " + Math.round(a * 1000) + "  D " + Math.round(dec * 1000) + "  S " + Math.round(s * 100) + "%  R " + Math.round(r * 1000), 6, 12);
}
function flPaintSamplerEnv() {
  var cv = document.getElementById("smpEnvGraph");
  if (!cv) return;
  var g;
  try { g = cv.getContext("2d"); } catch (e) { return; }
  if (!g) return;
  var L = typeof layer === "function" ? layer() : null;
  var E = (L && L.patch && L.patch.sampler && L.patch.sampler.volEnv) || {};
  var dly = +E.delay || 0, at = +E.attack || 0.002, hld = +E.hold || 0,
      dec = +E.decay || 0.05, sus = E.sustain == null ? 0.85 : +E.sustain, rel = +E.release || 0.08;
  var hold = 0.25;
  var total = Math.max(0.5, dly + at + hld + dec + hold + rel);
  var W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "#0a0b0d";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(255,255,255,.06)";
  g.lineWidth = 1;
  for (var i = 1; i < 4; i++) {
    g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke();
  }
  function X(t) { return 4 + (t / total) * (W - 8); }
  function Y(v) { return H - 6 - v * (H - 14); }
  g.strokeStyle = "#7CFC9B";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X(0), Y(0));
  g.lineTo(X(dly), Y(0));
  g.lineTo(X(dly + at), Y(1));
  g.lineTo(X(dly + at + hld), Y(1));
  g.lineTo(X(dly + at + hld + dec), Y(sus));
  g.lineTo(X(dly + at + hld + dec + hold), Y(sus));
  g.lineTo(X(total), Y(0));
  g.stroke();
  g.fillStyle = "rgba(255,255,255,.45)";
  g.font = "9px monospace";
  g.fillText("DAHDSR", 6, 12);
}
function flSyncEnvInput(id, v, unit) {
  var el = document.getElementById(id);
  if (!el) return;
  var min = +el.min || 0, max = +el.max || 100;
  var raw = Math.max(min, Math.min(max, Math.round(v)));
  el.value = raw;
  var b = el.parentElement && el.parentElement.querySelector(".top b");
  if (b) b.textContent = raw + (unit === "%" ? "%" : " ms");
}
function flPaintInsp() {
  var cv = document.getElementById("inspWave");
  if (!cv) return;
  var d = state.drums[drumUI.sel];
  if (!d) return;
  var meta = document.getElementById("inspMeta");
  if (meta) {
    var duration = d.buffer && d.buffer.duration || (!d.fileName && d.synth && d.synth.data && d.synth.sr ? d.synth.data.length / d.synth.sr : 0);
    var ms = Math.round(duration * 1000);
    meta.textContent = d.fileName
      ? d.fileName + " · " + ms + " MS"
      : "SYNTH " + String(d.name || "PAD").toUpperCase() + " · " + ms + " MS";
  }
  var grp = document.getElementById("inspGroup");
  if (grp) grp.textContent = d.group || "—";
  var src = document.getElementById("inspSrc");
  if (src) src.textContent = d.fileName ? "SAMPLE" : "BUILT-IN";
  var data = null;
  try { if (d.buffer && d.buffer.getChannelData) data = d.buffer.getChannelData(0); } catch (e) {}
  flPaintWaveTo(cv, data, d.synth);
  var E = d.env || { a: 0, d: 0.05, s: 1, r: 0 };
  flSyncEnvInput("inspA", (E.a == null ? 0 : E.a) * 1000, "ms");
  flSyncEnvInput("inspD", (E.d == null ? 0.05 : E.d) * 1000, "ms");
  flSyncEnvInput("inspS", (E.s == null ? 1 : E.s) * 100, "%");
  flSyncEnvInput("inspR", (E.r == null ? 0 : E.r) * 1000, "ms");
  flPaintEnvGraph();
}
function flBindEnvKnob(id, key, scale, fmt) {
  var el = document.getElementById(id);
  if (!el || el.__flEnv) return;
  el.__flEnv = true;
  var pend = false;
  el.addEventListener("input", function() {
    var d = state.drums[drumUI.sel];
    if (!d) return;
    if (!pend) { pushHistory("pad envelope"); pend = true; }
    if (!d.env) d.env = { a: 0, d: 0.05, s: 1, r: 0 };
    d.env[key] = (+el.value) * scale;
    var b = el.parentElement && el.parentElement.querySelector(".top b");
    if (b) b.textContent = fmt(+el.value);
    try { flPaintEnvGraph(); } catch (e) {}
    clearTimeout(el.__flT);
    el.__flT = setTimeout(function() { if (pend) { pend = false; commitHistory(); } }, 450);
  });
}
function flSyncKnobs() {
  var L = typeof layer === "function" ? layer() : null;
  var lvl = document.getElementById("smpLevel"), pnp = document.getElementById("smpPan");
  if (L && L.patch) {
    if (lvl) lvl.value = Math.round(Math.max(0, Math.min(1, L.patch.level == null ? 0.8 : L.patch.level)) * 100);
    if (pnp) pnp.value = Math.max(-100, Math.min(100, Math.round(L.patch.pan || 0)));
  }
  var cut = document.getElementById("smpCutV");
  if (cut && L && L.patch) {
    var cfg = L.patch.sampler;
    cut.textContent = (cfg && cfg.cut === false) ? "OFF" : "ON";
  }
  Array.prototype.forEach.call(document.querySelectorAll(".flKnob"), function(k) {
    if (k._flPaint) k._flPaint();
  });
}

/* ------------------- drum inspector → FL Channel Settings ------------------ */
flWhen("#drumInsp", function() {
  Array.prototype.forEach.call(document.querySelectorAll("#inspTabs button"), function(b) {
    b.addEventListener("click", function() {
      Array.prototype.forEach.call(document.querySelectorAll("#inspTabs button"), function(x) {
        x.classList.toggle("on", x === b);
      });
      var map = { smp: "inspSmp", ins: "inspIns", misc: "inspMisc" };
      ["inspSmp", "inspIns", "inspMisc"].forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.classList.toggle("hidden", id !== map[b.dataset.itab]);
      });
      if (b.dataset.itab === "ins") { try { flPaintEnvGraph(); } catch (e) {} }
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("#drumInsp .dc"), function(dc) {
    flKnobify(dc);
  });
  flBindEnvKnob("inspA", "a", 0.001, function(v) { return Math.round(v) + " ms"; });
  flBindEnvKnob("inspD", "d", 0.001, function(v) { return Math.round(v) + " ms"; });
  flBindEnvKnob("inspS", "s", 0.01, function(v) { return Math.round(v) + "%"; });
  flBindEnvKnob("inspR", "r", 0.001, function(v) { return Math.round(v) + " ms"; });
  var gset = document.getElementById("inspGroupSet");
  var gclr = document.getElementById("inspGroupClr");
  if (gset) gset.addEventListener("click", function() { openPadGroupPrompt(); });
  if (gclr) gclr.addEventListener("click", function() {
    var d = state.drums[drumUI.sel];
    if (!d) return;
    if (!d.group) { toast("PAD IS NOT GROUPED"); return; }
    pushHistory("ungroup pad");
    d.group = "";
    commitHistory();
    renderDrumPanel();
    toast("UNGROUPED");
  });
});

/* ---------- keep the inspector + knobs in sync with global repaints -------- */
(function() {
  if (typeof window.renderInspector !== "function") return;
  var _ri = window.renderInspector;
  window.renderInspector = function() {
    var r = _ri.apply(this, arguments);
    try { flPaintInsp(); } catch (e) {}
    try { flSyncKnobs(); } catch (e) {}
    return r;
  };
})();
(function() {
  if (typeof window.syncPatchUI !== "function") return;
  var _sp = window.syncPatchUI;
  window.syncPatchUI = function() {
    var r = _sp.apply(this, arguments);
    try { flSyncKnobs(); } catch (e) {}
    return r;
  };
})();

/* ------------------------- sampler → FL layout ---------------------------- */
flWhen("#samplerPanel", function(panel) {
  try {
    /* top knob row: LEVEL · PAN · CUT · RES · PITCH (FL channel-settings row) */
    var top = document.createElement("div");
    top.className = "flKnobRow";
    top.id = "smpTopRow";
    panel.insertBefore(top, panel.firstChild);

    function mkKnob(id, label, min, max, val, fmt) {
      var dc = document.createElement("div");
      dc.className = "dc";
      var t = document.createElement("div");
      t.className = "top";
      t.innerHTML = "<span>" + label + "</span>";
      dc.appendChild(t);
      var input = document.createElement("input");
      input.type = "range";
      input.id = id;
      input.min = min;
      input.max = max;
      input.value = val;
      dc.appendChild(input);
      top.appendChild(dc);
      flKnobify(dc, { fmt: fmt });
      return input;
    }
    function moveKnob(inputId, title, fmt) {
      var input = document.getElementById(inputId);
      if (!input) return null;
      var holder = input.parentElement;
      var out = holder && holder.querySelector ? holder.querySelector("output") : null;
      var dc = document.createElement("div");
      dc.className = "dc";
      var t = document.createElement("div");
      t.className = "top";
      var sp = document.createElement("span");
      sp.textContent = title;
      t.appendChild(sp);
      if (out) t.appendChild(out);
      dc.appendChild(t);
      dc.appendChild(input);
      if (holder && holder.tagName === "LABEL") holder.remove();
      top.appendChild(dc);
      flKnobify(dc, { fmt: fmt });
      return dc;
    }
    var lvl = mkKnob("smpLevel", "LEVEL", 0, 100, 80, function(v) { return Math.round(v) + "%"; });
    var pnp = mkKnob("smpPan", "PAN", -100, 100, 0, function(v) {
      v = +v;
      return v === 0 ? "C" : (v < 0 ? Math.abs(v) + " L" : v + " R");
    });
    moveKnob("smpCutoff", "CUT", function(v) {
      v = +v;
      return v >= 1000 ? (v / 1000).toFixed(1) + " kHz" : Math.round(v) + " Hz";
    });
    moveKnob("smpQ", "RES", function(v) { return (+v).toFixed(1); });
    moveKnob("smpFine", "PITCH", null);

    /* LEVEL / PAN → patch (00 createVoice reads patch.level + patch.pan) */
    var lvlPend = false;
    lvl.addEventListener("input", function() {
      var L = typeof layer === "function" ? layer() : null;
      if (!L || !L.patch) return;
      if (!lvlPend) { pushHistory("channel level"); lvlPend = true; }
      L.patch.level = Math.max(0, Math.min(1, +lvl.value / 100));
      clearTimeout(lvl.__t);
      lvl.__t = setTimeout(function() { if (lvlPend) { lvlPend = false; commitHistory(); } }, 400);
    });
    var pnpPend = false;
    pnp.addEventListener("input", function() {
      var L = typeof layer === "function" ? layer() : null;
      if (!L || !L.patch) return;
      if (!pnpPend) { pushHistory("channel pan"); pnpPend = true; }
      L.patch.pan = Math.max(-100, Math.min(100, +pnp.value));
      clearTimeout(pnp.__t);
      pnp.__t = setTimeout(function() { if (pnpPend) { pnpPend = false; commitHistory(); } }, 400);
    });

    /* SMP page: file selector row (FL puts the sample name on the SMP tab) */
    var smpPage = document.getElementById("smpPage");
    var fn = document.getElementById("smpFileName");
    var ld = document.getElementById("smpLoad");
    if (smpPage && (fn || ld)) {
      var row = document.createElement("div");
      row.id = "smpMetaRow";
      if (fn) row.appendChild(fn);
      if (ld) row.appendChild(ld);
      smpPage.insertBefore(row, smpPage.firstChild);
    }

    /* MISC page: BEND + CUT ITSELF (moved, listeners survive the move) */
    var misc = document.createElement("div");
    misc.className = "smpPage";
    misc.id = "miscPage";
    var bend = document.getElementById("smpBend");
    var cut = document.getElementById("smpCut");
    var head = document.createElement("div");
    head.className = "flMetaRow";
    head.innerHTML = "<span>CHANNEL MODE</span><b>RETRIGGER</b>";
    misc.appendChild(head);
    if (bend) {
      var bendRow = document.createElement("div");
      bendRow.className = "smpCtl";
      bendRow.style.marginTop = "0";
      bendRow.appendChild(bend.closest("label") || bend);
      misc.appendChild(bendRow);
    }
    if (cut) {
      cut.style.width = "100%";
      misc.appendChild(cut);
    }
    var hint = document.createElement("div");
    hint.className = "inspHint";
    hint.textContent = "CUT ITSELF — EACH NEW NOTE STOPS THE PREVIOUS ONE (FL CUT / CUTS-SELF).";
    misc.appendChild(hint);
    panel.appendChild(misc);
    /* hidden-class compatibility (no generic .hidden rule in app.css) */
    misc.classList.add("hidden");

    /* tabs: SMP | INS | MISC — old ENV/INST button retires with its listener */
    var tabs = panel.querySelector(".smpTabs");
    if (tabs) {
      tabs.innerHTML =
        '<button class="on" data-stab="smp">SMP</button>' +
        '<button data-stab="ins">INS</button>' +
        '<button data-stab="misc">MISC</button>';
      var pages = { smp: document.getElementById("smpPage"), ins: document.getElementById("instPage"), misc: misc };
      Array.prototype.forEach.call(tabs.querySelectorAll("button"), function(b) {
        b.addEventListener("click", function() {
          Array.prototype.forEach.call(tabs.querySelectorAll("button"), function(x) {
            x.classList.toggle("on", x === b);
          });
          Object.keys(pages).forEach(function(k) {
            var p = pages[k];
            if (p) p.classList.toggle("hidden", k !== b.dataset.stab);
          });
          if (b.dataset.stab === "ins") { try { flPaintSamplerEnv(); } catch (e) {} }
        });
      });
    }

    /* INS: DAHDSR volume envelope → FL knobs + green graph
       (05's delegated #smpVolEnv listener still writes patch.sampler.volEnv) */
    var envBox = document.getElementById("smpVolEnv");
    if (envBox) {
      var graph = document.createElement("canvas");
      graph.id = "smpEnvGraph";
      graph.width = 600;
      graph.height = 88;
      envBox.appendChild(graph);
      Array.prototype.slice.call(envBox.querySelectorAll("label")).forEach(function(lbl) {
        var inp = lbl.querySelector("input[data-env]");
        if (!inp) return;
        var key = (inp.dataset.env || "").toUpperCase();
        var dc = document.createElement("div");
        dc.className = "dc";
        var t = document.createElement("div");
        t.className = "top";
        t.innerHTML = "<span>" + key + "</span>";
        dc.appendChild(t);
        dc.appendChild(inp);
        lbl.remove();
        envBox.insertBefore(dc, graph);
        flKnobify(dc, {
          fmt: function(v) {
            return inp.dataset.env === "sustain" ? Math.round(v) + "%" : Math.round(v) + " ms";
          }
        });
        var pend = false;
        inp.addEventListener("input", function() {
          if (!pend) { pushHistory("sampler envelope"); pend = true; }
          clearTimeout(inp.__t);
          inp.__t = setTimeout(function() { if (pend) { pend = false; commitHistory(); } }, 450);
          try { flPaintSamplerEnv(); } catch (e) {}
        });
      });
      try { flPaintSamplerEnv(); } catch (e) {}
    }
    try { flSyncKnobs(); } catch (e) {}
  } catch (err) {
    /* never let a sampler-layout quirk break the rest of the batch */
    if (window.console) console.warn("sampler revamp:", err);
  }
});

/* ------------- playlist clip menu + FL "Separate By Channel" -------------- */
function separateByChannel(cl) {
  var P = window.__flPlaylist;
  if (!P || !cl) return;
  var L = state.layers[cl.layer];
  if (!L) { toast("LAYER MISSING"); return; }
  var pads = [];
  if (cl.pad != null) {
    pads = [cl.pad];
  } else {
    var lo = cl.bar * 4, hi = (cl.bar + cl.len) * 4, seen = {};
    L.notes.forEach(function(n) {
      var p = PITCH_MAX - n.pitch;
      if (p >= 0 && p < state.drums.length && n.start < hi && n.start + n.len > lo) seen[p] = 1;
    });
    pads = Object.keys(seen).map(Number).sort(function(a, b) { return a - b; });
  }
  if (!pads.length) { toast("NO DRUM NOTES IN THIS CLIP"); return; }
  if (cl.pad != null && pads.length === 1) { toast("ALREADY ONE CHANNEL"); return; }
  pushHistory("separate by channel");
  cl.pad = pads[0];
  var used = {};
  P.clips.forEach(function(c) {
    if (c.id === cl.id || c.track !== cl.track) return;
    if (c.bar < cl.bar + cl.len && c.bar + c.len > cl.bar) used[c.track] = 1;
  });
  var made = 0;
  for (var k = 1; k < pads.length; k++) {
    var placed = false;
    for (var off = 1; off <= 15 && !placed; off++) {
      var t = (cl.track + off) % 16;
      if (used[t]) continue;
      var clash = P.clips.some(function(c) {
        return c.track === t && c.bar < cl.bar + cl.len && c.bar + c.len > cl.bar;
      });
      if (clash) continue;
      used[t] = 1;
      P.mk({ track: t, bar: cl.bar, len: cl.len, layer: cl.layer, pad: pads[k] });
      placed = true;
      made++;
    }
  }
  commitHistory();
  P.render();
  if (made < pads.length - 1) {
    toast("SEPARATED " + (made + 1) + " / " + pads.length + " — NO FREE TRACKS");
  } else {
    toast("SEPARATED BY CHANNEL · " + pads.length + " CLIPS");
  }
}
window.separateByChannel = separateByChannel;

flWhen("#plGrid", function(grid) {
  grid.addEventListener("contextmenu", function(e) {
    var clipEl = e.target && e.target.closest ? e.target.closest(".plClip") : null;
    if (!clipEl) { e.preventDefault(); return; }
    e.preventDefault();
    e.stopPropagation(); /* capture phase: kills 04's instant per-clip delete */
    var P = window.__flPlaylist;
    if (!P) return;
    var cid = +clipEl.dataset.cid;
    var cl = null;
    for (var i = 0; i < P.clips.length; i++) {
      if (P.clips[i].id === cid) { cl = P.clips[i]; break; }
    }
    if (!cl) return;
    var L = state.layers[cl.layer];
    var lo = cl.bar * 4, hi = (cl.bar + cl.len) * 4;
    var drumClip = cl.pad != null || !!(L && L.notes.some(function(n) {
      var p = PITCH_MAX - n.pitch;
      return p >= 0 && p < state.drums.length && n.start < hi && n.start + n.len > lo;
    }));
    var items = [];
    if (drumClip) {
      items.push({ label: "SEPARATE BY CHANNEL", cls: "flSep", fn: function() { separateByChannel(cl); } });
    }
    items.push({
      label: cl.muted ? "UNMUTE" : "MUTE",
      fn: function() {
        pushHistory("mute playlist clip");
        cl.muted = !cl.muted;
        commitHistory();
        P.render();
      }
    });
    items.push("-");
    items.push({
      label: "DELETE",
      fn: function() {
        pushHistory("delete playlist clip");
        var ix = P.clips.indexOf(cl);
        if (ix >= 0) P.clips.splice(ix, 1);
        commitHistory();
        P.render();
      }
    });
    flCtxOpen(e.clientX, e.clientY, items);
  });
});

/* ------------------------------ styles ------------------------------------ */
(function() {
  var st = document.createElement("style");
  st.id = "flRevampStyle";
  st.textContent = [
    /* pad group bar */
    "#padGroups{display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:5px 8px;background:var(--panel);border:1px solid var(--line2);border-radius:5px}",
    ".pgLbl{font-weight:700;font-size:7.5px;letter-spacing:.1em;color:var(--dim3)}",
    ".pgChip{font-weight:700;font-size:8px;line-height:1;letter-spacing:.08em;padding:4px 7px;border:1px solid var(--line2);border-radius:3px;background:var(--black);color:var(--dim);cursor:pointer;transition:.12s}",
    ".pgChip:hover{border-color:var(--red);color:var(--txt)}",
    ".pgChip.on{background:var(--red);border-color:var(--red);color:#000}",
    ".pgHint{font-weight:700;font-size:7.5px;letter-spacing:.05em;color:var(--dim3);opacity:.8}",
    ".pad.gsel{box-shadow:0 0 0 1px var(--red),0 0 10px rgba(var(--hot),.35)}",
    "#padGrid{flex:1 1 auto;min-height:0;overflow:auto}",
    "#drumInsp{max-height:66%;overflow-y:auto}",
    /* FL channel-settings chrome */
    ".flCwBar{display:flex;align-items:center;gap:6px;padding:5px 7px;background:var(--panel);border:1px solid var(--line2);border-radius:5px}",
    ".flCwDot{width:7px;height:7px;border-radius:50%;background:var(--red);flex:0 0 auto;box-shadow:0 0 6px var(--red)}",
    "#drumInsp .flCwBar .name{flex:1 1 auto;min-width:0}",
    ".flCwTag{font-weight:700;font-size:6.5px;letter-spacing:.1em;color:var(--dim3);flex:0 0 auto}",
    ".flTabs{display:flex;gap:3px}",
    ".flTabs button{flex:1;padding:5px 4px;font-weight:700;font-size:8.5px;line-height:1;letter-spacing:.1em;background:var(--black);border:1px solid var(--line2);border-radius:4px;color:var(--dim);cursor:pointer;transition:.12s}",
    ".flTabs button:hover{color:var(--txt);border-color:var(--line3)}",
    ".flTabs button.on{background:var(--red);border-color:var(--red);color:#000}",
    ".inspPage{display:flex;flex-direction:column;gap:6px}",
    ".inspPage.hidden{display:none!important}",
    "#inspWave{width:100%;height:74px;border:1px solid var(--line2);border-radius:4px;background:var(--black);display:block}",
    "#inspEnv{width:100%;height:60px;border:1px solid var(--line2);border-radius:4px;background:var(--black);display:block}",
    ".inspMeta{font-weight:700;font-size:7.5px;line-height:1.3;letter-spacing:.06em;color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#drumBtns button{height:24px}",
    ".flMetaRow{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;font-size:8px;line-height:1.3;letter-spacing:.08em;color:var(--dim)}",
    ".flMetaRow b{color:var(--hi);font-weight:700;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".flBtnRow{display:flex;gap:5px}",
    ".flBtnRow button{flex:1;padding:6px 5px;font-weight:700;font-size:8.5px;line-height:1;letter-spacing:.1em;background:var(--black);border:1px solid var(--line2);border-radius:4px;color:var(--txt);cursor:pointer;transition:.1s}",
    ".flBtnRow button:hover{border-color:var(--red);color:var(--red)}",
    ".flBtnRow button.primary{background:var(--red);border-color:var(--red);color:#000}",
    ".inspHint{font-weight:700;font-size:7px;line-height:1.45;letter-spacing:.05em;color:var(--dim3)}",
    /* FL knobs */
    ".flKnobRow{display:flex;gap:6px;align-items:stretch}",
    ".dc.flKnob{position:relative;flex:1;min-width:0;align-items:center;gap:3px;padding:6px 2px 5px;background:var(--panel);border:1px solid var(--line2);border-radius:5px;cursor:ns-resize;user-select:none;touch-action:none}",
    ".dc.flKnob input[type=range]{display:none}",
    ".flKnobDial{position:relative;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#3a3f46,#14161a 70%);border:1px solid var(--line3);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 2px 4px rgba(0,0,0,.5)}",
    ".flKnobDial::after{content:\"\";position:absolute;inset:3px;border-radius:50%;background:conic-gradient(var(--red) var(--fill,0%),rgba(255,255,255,.07) 0);-webkit-mask:radial-gradient(circle,transparent 58%,#000 60%);mask:radial-gradient(circle,transparent 58%,#000 60%)}",
    ".flKnobPtr{position:absolute;left:50%;top:4px;width:2px;height:11px;background:#fff;border-radius:1px;transform-origin:50% 13px;transform:translateX(-50%) rotate(var(--rot,0deg));z-index:1;box-shadow:0 0 3px rgba(0,0,0,.8)}",
    ".dc.flKnob .top{justify-content:center;gap:4px;width:100%;font-size:7.5px}",
    ".dc.flKnob .top output{color:var(--hi);font-weight:700}",
    /* Alt+G prompt */
    "#flPrompt{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:210}",
    "#flPrompt.hidden{display:none!important}",
    "#flPromptBox{width:min(340px,92vw);background:var(--panel);border:1px solid var(--line3);border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:9px;box-shadow:0 18px 50px rgba(0,0,0,.6)}",
    "#flPromptBox strong{font-weight:700;font-size:9px;letter-spacing:.1em;color:var(--txt)}",
    "#flPromptInput{background:var(--black);border:1px solid var(--line2);border-radius:4px;color:var(--txt);font-weight:700;font-size:12px;line-height:1;letter-spacing:.12em;padding:9px 8px;outline:none;text-transform:uppercase}",
    "#flPromptInput:focus{border-color:var(--red)}",
    /* sampler FL layout */
    "#smpTopRow{margin-bottom:2px}",
    "#smpMetaRow{display:flex;gap:6px;align-items:center;margin-top:7px}",
    "#smpMetaRow #smpFileName{flex:1;min-width:0;font-weight:700;font-size:8px;line-height:1.3;letter-spacing:.05em;color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#smpEnvGraph{flex:1 1 100%;width:100%;height:52px;border:1px solid var(--line2);border-radius:4px;background:var(--black);display:block}",
    "#miscPage{display:flex;flex-direction:column;gap:8px}",
    "#miscPage.hidden{display:none!important}",
    "#miscPage .smpCtl{margin-top:0}",
    "#miscPage .inspHint{margin-top:2px}",
    /* clip menu */
    ".flCtx .mi.flSep{color:var(--accentTxt2)}"
  ].join("\n");
  document.head.appendChild(st);
})();

/* ------------------------------ init paints -------------------------------- */
try { flPaintInsp(); } catch (e) {}
try { if (window.__renderPadGroups) window.__renderPadGroups(); } catch (e) {}
try { flSyncKnobs(); } catch (e) {}

/* =========================================================================
   TIER-2 BATCH — Randomize (FL dialog) · Flip V/H · Rack zip (Alt+Z/U) ·
   Locate channel↔insert (Alt+L) · Clone channel (RMB).  FL muscle memory.
   ========================================================================= */

/* ---- FL-style tool dialog: sliders + APPLY, Enter applies, Esc cancels ---- */
function flToolDialog(title, fields, onApply) {
  var box = document.getElementById("flToolModal");
  if (!box) {
    box = document.createElement("div");
    box.id = "flToolModal";
    box.className = "hidden";
    box.innerHTML = '<div id="flToolBox"><div class="flCwBar"><span class="flCwDot"></span><strong id="flToolTitle"></strong></div>' +
      '<div id="flToolFields"></div>' +
      '<div class="flBtnRow"><button id="flToolOk" class="primary">APPLY</button><button id="flToolCancel">CANCEL</button></div></div>';
    document.body.appendChild(box);
    box.addEventListener("click", function(e) { if (e.target === box) box.classList.add("hidden"); });
    box.addEventListener("keydown", function(ev) {
      ev.stopPropagation(); /* the modal owns the keyboard while it is open */
      if (ev.key === "Enter") { ev.preventDefault(); var ok = document.getElementById("flToolOk"); if (ok) ok.click(); }
      else if (ev.key === "Escape") { ev.preventDefault(); box.classList.add("hidden"); }
    });
  }
  document.getElementById("flToolTitle").textContent = title;
  var fieldsEl = document.getElementById("flToolFields");
  fieldsEl.innerHTML = "";
  fields.forEach(function(f) {
    var row = document.createElement("div");
    row.className = "flToolField";
    row.innerHTML = '<div class="flMetaRow"><span>' + f.label + '</span><b id="ftv_' + f.id + '">' + f.fmt(f.val) + '</b></div>' +
      '<input type="range" id="ft_' + f.id + '" min="' + f.min + '" max="' + f.max + '" value="' + f.val + '">';
    fieldsEl.appendChild(row);
    var inp = row.querySelector("input");
    inp.addEventListener("input", function() {
      document.getElementById("ftv_" + f.id).textContent = f.fmt(+inp.value);
    });
  });
  document.getElementById("flToolOk").onclick = function() {
    var vals = {};
    fields.forEach(function(f) { vals[f.id] = +document.getElementById("ft_" + f.id).value; });
    box.classList.add("hidden");
    onApply(vals);
  };
  document.getElementById("flToolCancel").onclick = function() { box.classList.add("hidden"); };
  box.classList.remove("hidden");
  setTimeout(function() {
    var first = fieldsEl.querySelector("input[type=range]");
    if (first) first.focus();
  }, 0);
}

/* ---- nearest-scale snap (mirrors the draw path's scale correction) ---- */
function flSnapPitchToScale(pitch) {
  if (!(window.__scaleSnap && window.__scaleTint)) return pitch;
  var sc = window.__scaleTint();
  if (!sc || !sc.length) return pitch;
  var root = window.__scaleRoot || 0;
  var pc = ((pitch - root) % 12 + 12) % 12;
  if (sc.indexOf(pc) >= 0) return pitch;
  var best = pitch, bd = 99;
  for (var d = 1; d <= 6; d++) {
    if (sc.indexOf((pc + d) % 12) >= 0 && d < bd) { best = pitch + d; bd = d; }
    if (sc.indexOf(((pc - d) % 12 + 12) % 12) >= 0 && d < bd) { best = pitch - d; bd = d; }
  }
  return clamp(best, PITCH_MIN, PITCH_MAX);
}

/* ---- Randomize (Alt+R): FL dialog with velocity / timing / pitch limits ---- */
function toolRandomize() {
  var s = flToolNotes();
  if (!s.length) { toast("NO NOTES"); return; }
  flToolDialog("RANDOMIZE", [
    { id: "vel", label: "VELOCITY \u00b1", min: 0, max: 100, val: 25, fmt: function(v) { return v + "%"; } },
    { id: "time", label: "TIMING \u00b1", min: 0, max: 100, val: 15, fmt: function(v) { return v + "%"; } },
    { id: "pitch", label: "PITCH \u00b1", min: 0, max: 12, val: 0, fmt: function(v) { return v + " st"; } }
  ], function(v) {
    pushHistory("randomize");
    var snap = state.snap || 0.25;
    s.forEach(function(n) {
      if (v.vel) n.vel = clamp(Math.round(n.vel + (Math.random() * 2 - 1) * (v.vel / 100) * 127), 1, 127);
      if (v.time) n.start = clamp(n.start + (Math.random() * 2 - 1) * (v.time / 100) * snap, 0, Math.max(0, totalBeats() - n.len));
      if (v.pitch) {
        n.pitch = clamp(n.pitch + Math.round((Math.random() * 2 - 1) * v.pitch), PITCH_MIN, PITCH_MAX);
        if (window.__scaleSnap) n.pitch = flSnapPitchToScale(n.pitch);
      }
    });
    commitHistory();
    requestDraw(); requestLaneDraw();
    toast("RANDOMIZED \u00b7 " + s.length + " NOTES");
  });
}

/* ---- Flip vertical / horizontal (Tools menu) ---- */
function toolFlipV() {
  var s = flToolNotes();
  if (s.length < 2) { toast("SELECT 2+ NOTES"); return; }
  pushHistory("flip vertical");
  var lo = Math.min.apply(null, s.map(function(n) { return n.pitch; }));
  var hi = Math.max.apply(null, s.map(function(n) { return n.pitch; }));
  s.forEach(function(n) { n.pitch = lo + hi - n.pitch; });
  commitHistory();
  requestDraw(); requestLaneDraw();
  toast("FLIPPED VERTICALLY");
}
function toolFlipH() {
  var s = flToolNotes();
  if (s.length < 2) { toast("SELECT 2+ NOTES"); return; }
  pushHistory("flip horizontal");
  var lo = Math.min.apply(null, s.map(function(n) { return n.start; }));
  var hi = Math.max.apply(null, s.map(function(n) { return n.start + n.len; }));
  s.forEach(function(n) { n.start = Math.max(0, lo + hi - (n.start + n.len)); });
  commitHistory();
  requestDraw(); requestLaneDraw();
  toast("FLIPPED HORIZONTALLY");
}

/* ---- Rack zip / unzip (Alt+Z / Alt+U): compact channel rows, FL style ---- */
var flRackZipped = false;
function flSetRackZip(on) {
  var box = document.getElementById("channelRows");
  if (!box) { toast("CHANNEL RACK NOT FOUND"); return; }
  on = !!on;
  if (flRackZipped === on) { toast(on ? "RACK ALREADY ZIPPED" : "RACK ALREADY UNZIPPED"); return; }
  flRackZipped = on;
  box.classList.toggle("zipped", on);
  toast(on ? "RACK ZIPPED" : "RACK UNZIPPED");
}

/* ---- Locate (Alt+L): mixer→channel when the mixer is up, channel→mixer otherwise ---- */
function flLocateChannel() {
  if (document.body.dataset.view === "mixer" && window.__mixerSelected) {
    var t = +window.__mixerSelected() || 0;
    var i;
    for (i = 0; i < state.drums.length; i++) {
      var d = state.drums[i];
      if (d && (d.mixerInsert || 0) === t) {
        drumUI.sel = i;
        openDrums(true);
        toast("LOCATED \u00b7 " + (d.name || "PAD " + (i + 1)) + " \u2192 INSERT " + t);
        return;
      }
    }
    for (i = 0; i < state.layers.length; i++) {
      var L = state.layers[i];
      if (!L || isDrumLayer(L) || !L.patch) continue;
      if ((L.patch.mixerInsert || 0) === t) {
        state.active = i;
        syncLayerUI();
        toggleSynth(true);
        toast("LOCATED \u00b7 " + (L.name || "LAYER " + (i + 1)) + " \u2192 INSERT " + t);
        return;
      }
    }
    toast("NOTHING ROUTED TO INSERT " + t);
    return;
  }
  var insert = 0, who = "";
  if (state.drumOpen) {
    var pd = state.drums[drumUI.sel];
    if (pd) { insert = pd.mixerInsert || 0; who = pd.name || "PAD " + (drumUI.sel + 1); }
  }
  if (!who) {
    var AL = layer();
    if (AL && AL.patch) { insert = AL.patch.mixerInsert || 0; who = AL.name || "LAYER"; }
  }
  if (window.__selectMixerTrack) window.__selectMixerTrack(insert);
  if (window.__setAppView) window.__setAppView("mixer");
  toast("INSERT " + insert + " \u00b7 " + (who || "MASTER"));
}

/* ---- Clone channel (RMB → CLONE CHANNEL): settings + notes, fresh ids ---- */
function cloneChannel(ch) {
  if (!ch) return;
  if (ch.kind === "drum") {
    if (!state.drums[ch.ix]) return;
    if (state.drums.length >= 80) { toast("PAD LIMIT REACHED"); return; }
  } else if (!ch.L) return;
  pushHistory("clone channel");
  if (ch.kind === "drum") {
    var src = state.drums[ch.ix];
    var newIx = state.drums.length;
    var opts = {};
    Object.keys(src).forEach(function(k) { if (k !== "id") opts[k] = src[k]; });
    var copy = makeDrum(newIx, opts);
    var added = 0;
    ch.L.notes.slice().forEach(function(n) {
      if (PITCH_MAX - n.pitch === ch.ix) {
        ch.L.notes.push(makeNote(PITCH_MAX - newIx, n.start, n.len, n.vel, {
          pan: n.pan, slide: n.slide, slideType: n.slideType, slideSemis: n.slideSemis, color: n.color
        }));
        added++;
      }
    });
    state.drums.push(copy);
    drumUI.sel = newIx;
    renderDrumPanel();
    if (window.__renderChannelRack) window.__renderChannelRack();
    commitHistory();
    toast("CLONED \u00b7 " + (copy.name || "PAD") + (added ? " \u00b7 " + added + " NOTES" : ""));
  } else {
    var L2 = ch.L;
    var copyL = makeLayer(L2.name, L2.color);
    copyL.patch = JSON.parse(JSON.stringify(L2.patch || {}));
    copyL.notes = (L2.notes || []).map(function(n) {
      return makeNote(n.pitch, n.start, n.len, n.vel, {
        pan: n.pan, slide: n.slide, slideType: n.slideType, slideSemis: n.slideSemis, color: n.color
      });
    });
    copyL.muted = !!L2.muted;
    copyL.solo = !!L2.solo;
    copyL.preset = L2.preset || null;
    state.layers.push(copyL);
    state.active = state.layers.length - 1;
    syncLayerUI();
    if (window.__renderChannelRack) window.__renderChannelRack();
    commitHistory();
    toast("CLONED \u00b7 " + copyL.name);
  }
}

/* ---- styles: tool dialog + zipped rack ---- */
(function() {
  var st = document.createElement("style");
  st.id = "flTools2Style";
  st.textContent = [
    "#flToolModal{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:210}",
    "#flToolModal.hidden{display:none!important}",
    "#flToolBox{width:min(340px,92vw);background:var(--panel);border:1px solid var(--line3);border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:9px;box-shadow:0 18px 50px rgba(0,0,0,.6)}",
    "#flToolBox strong{font-weight:700;font-size:9px;letter-spacing:.1em;color:var(--txt)}",
    "#flToolFields{display:flex;flex-direction:column;gap:8px}",
    ".flToolField .flMetaRow{display:flex;justify-content:space-between;align-items:center;font-size:8.5px;letter-spacing:.06em;color:var(--dimTxt)}",
    ".flToolField .flMetaRow b{font-size:10px;color:var(--txt);font-variant-numeric:tabular-nums}",
    ".flToolField input[type=range]{width:100%;height:18px}",
    "#channelRows.zipped .crRow{display:flex;align-items:center;height:24px;overflow:hidden;gap:4px;padding:0 4px}",
    "#channelRows.zipped .crName{flex:1;min-width:0}",
    "#channelRows.zipped .crName button{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#channelRows.zipped .crRow input,#channelRows.zipped .crRow select,#channelRows.zipped .crStep{display:none!important}"
  ].join("\n");
  document.head.appendChild(st);
})();


/* ======================================================= CLIP PICKER ====== */
flWhen("#playlistView", function(pv) {
  if (pv.__flPicker) return;
  pv.__flPicker = true;
  window.__plFocus = window.__plFocus || "pattern";
  var tabs = pv.querySelector(".plPickTabs");
  var list = pv.querySelector("#plPickList");
  if (!tabs || !list) return;
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function(c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function renderPicker() {
    tabs.querySelectorAll("button").forEach(function(b) {
      b.classList.toggle("on", b.dataset.pk === window.__plFocus);
    });
    var html = "";
    if (window.__plFocus === "pattern") {
      (state.layers || []).forEach(function(L, i) {
        html += '<div class="pkItem' + (i === state.active ? " on" : "") + '" data-layer="' + i +
          '" title="Click to arm — then click the grid to place">' + esc(L.name || ("LAYER " + (i + 1))) +
          ' <span style="color:var(--dim3)">· ' + ((L.notes || []).length) + "N</span></div>";
      });
    } else if (window.__plFocus === "audio") {
      var seen = {}, any = false;
      var A = window.__advancedPlaylist;
      (A ? A.audio : []).forEach(function(c) {
        if (seen[c.name]) return;
        seen[c.name] = 1; any = true;
        html += '<div class="pkItem' + (window.__plArmed && window.__plArmed.type === "audio" && window.__plArmed.ref === c.id ? " on" : "") +
          '" data-audio="' + c.id + '" title="Click to arm — then click the grid to place">♫ ' + esc(c.name || "AUDIO") + "</div>";
      });
      if (!any) html = '<div class="pkEmpty">NO AUDIO CLIPS YET — USE + AUDIO IN THE TOOLBAR, DROP FILES ON THE GRID, OR SEND SAMPLES FROM THE BROWSER.</div>';
    } else {
      var clips = (window.__advancedPlaylist && window.__advancedPlaylist.automation) || [];
      clips.forEach(function(cl) {
        var on = window.__plArmed && window.__plArmed.type === "auto" && window.__plArmed.ref === cl.id;
        html += '<div class="pkItem' + (on ? " on" : "") + '" data-auto="' + cl.id +
          '" title="Click to arm a copy — then click the grid">↗ ' + esc(cl.label || "AUTOMATION") + "</div>";
      });
      if (!clips.length) html = '<div class="pkEmpty">RIGHT-CLICK AN AUTOMATABLE CONTROL TO CREATE A CLIP.</div>';
    }
    list.innerHTML = html;
  }
  window.__renderPlPicker = renderPicker;
  tabs.addEventListener("click", function(e) {
    var b = e.target.closest("button[data-pk]");
    if (!b) return;
    window.__plFocus = b.dataset.pk;
    renderPicker();
    if (window.__refreshPlaylist) window.__refreshPlaylist();
  });
  list.addEventListener("click", function(e) {
    var it = e.target.closest(".pkItem");
    if (!it) return;
    if (it.dataset.layer != null) {
      state.active = +it.dataset.layer;
      if (typeof syncLayerUI === "function") syncLayerUI();
      window.__plArmed = { type: "pattern", layer: state.active };
      toast("ARMED · " + (state.layers[state.active].name || "PATTERN") + " → CLICK GRID");
    } else if (it.dataset.audio != null) {
      window.__plArmed = { type: "audio", ref: +it.dataset.audio };
      toast("ARMED · AUDIO CLIP → CLICK GRID");
    } else if (it.dataset.auto != null) {
      var clip = (window.__advancedPlaylist.automation || []).find(function(c) { return c.id === +it.dataset.auto; });
      if (!clip) return;
      window.__plArmed = { type: "auto", ref: clip.id };
      toast("ARMED · " + clip.label + " → CLICK GRID");
    }
    renderPicker();
  });
  document.addEventListener("keydown", function(e) {
    if (e.target.matches("input,select,textarea,[contenteditable=true]")) return;
    if (e.code === "Escape" && window.__plArmed) {
      window.__plArmed = null;
      renderPicker();
      toast("PLACEMENT CANCELLED");
      return;
    }
    if ((e.code === "Delete" || e.code === "Backspace") && document.body.dataset.view === "playlist") {
      var A = window.__advancedPlaylist;
      var selP = (window.__playlistClips || []).filter(function(c) { return c.sel; });
      var selA = A ? A.audio.filter(function(c) { return c.sel; }) : [];
      var selU = A ? A.automation.filter(function(c) { return c.sel; }) : [];
      if (!selP.length && !selA.length && !selU.length) return;
      e.preventDefault();
      pushHistory("delete selected clips");
      selP.forEach(function(c) {
        var ix = (window.__playlistClips || []).indexOf(c);
        if (ix >= 0) window.__playlistClips.splice(ix, 1);
      });
      if (A) {
        A.audio = A.audio.filter(function(c) { return !c.sel; });
        A.automation = A.automation.filter(function(c) { return !c.sel; });
      }
      commitHistory();
      if (window.__refreshPlaylist) window.__refreshPlaylist();
      toast("SELECTED CLIPS DELETED");
    }
  });
  renderPicker();
});
