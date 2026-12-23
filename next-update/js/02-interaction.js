/* ---------------------------------------------------------------
   5. INTERACTION: mouse, keyboard, note editing
   --------------------------------------------------------------- */
var drag = null;                // active pointer operation
let lastTouched = { len: 0.5, pitch: 60 };
let dragKeyPitch = -1, dragKeyVoice = null;
let eraseArmed = false;

const canvasPos = (e, cv) => {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

function noteAt(x, y) {
  const notes = activeNotes();
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    const nx = beatsToX(n.start), nw = Math.max(3, n.len * PR.pb * state.zoom);
    const ny = pitchToY(n.pitch);
    if (x >= nx && x <= nx + nw && y >= ny + 1 && y <= ny + PR.rowH - 1) return n;
  }
  return null;
}
function nearRightEdge(n, x) {
  const nx = beatsToX(n.start), nw = Math.max(3, n.len * PR.pb * state.zoom);
  return x > nx + nw - 6 && x <= nx + nw + 2 && nw > 10;
}
function notesInRect(x0, y0, x1, y1) {
  const bx0 = xToBeats(Math.min(x0, x1)), bx1 = xToBeats(Math.max(x0, x1));
  const py0 = yToPitch(Math.max(y0, y1)), py1 = yToPitch(Math.min(y0, y1));
  const lo = Math.min(py0, py1), hi = Math.max(py0, py1);
  const res = [];
  activeNotes().forEach(function(n) {
    if (n.start + n.len >= bx0 && n.start <= bx1 && n.pitch >= lo - 0.001 && n.pitch <= hi + 0.001) res.push(n.id);
  });
  return res;
}

/* ---------------- pointer down on piano roll ---------------- */
/* double-tap / double-click erase bookkeeping: a "tap" is a press+release
   that barely moved; the second clean tap on the SAME note within ~450 ms
   erases it. eraseSuppress swallows an accidental 3rd press so a triple-tap
   cannot immediately redraw the note we just deleted. */
let tapDownPos = null, lastTap = null, eraseSuppress = null;

rollCv.addEventListener("pointerdown", function(e) {
  closeMenu(); hideNoteProps();
  const p = canvasPos(e, rollCv);
  tapDownPos = e.button === 0
    ? { x: p.x, y: p.y, shift: e.shiftKey, alt: e.altKey, mod: e.ctrlKey || e.metaKey }
    : null;
  ac();
  if (e.button === 2) e.preventDefault();

  /* --- keyboard gutter --- */
  if (p.x < PR.x0 && p.y > PR.gutterTop) {
    const pitch = clamp(yToPitch(p.y), PITCH_MIN, PITCH_MAX);
    if (isDrumLayer(layer())) {                    // click a pad to hear it
      playDrumVoice(ac(), masterChain(ac()), PITCH_MAX - pitch, ac().currentTime, 118, {});
      return;
    }
    const v = auditionOn(state.active, pitch, ac().currentTime, null, {});
    dragKeyPitch = pitch; dragKeyVoice = v;
    rollCv.setPointerCapture(e.pointerId);
    return;
  }
  /* --- ruler --- */
  if (p.y <= PR.gutterTop) {
    if (p.x < PR.x0) return;
    const bs = snapVal(xToBeats(p.x));
    const lx0 = beatsToX(state.loopStart), lx1 = beatsToX(state.loopEnd);
    if (Math.abs(p.x - lx0) < 6) {
      drag = { mode: "loopStart", x: p.x };
    } else if (Math.abs(p.x - lx1) < 6) {
      drag = { mode: "loopEnd", x: p.x };
    } else {
      seekTo(clamp(bs, 0, totalBeats()));
      drag = { mode: "scrub" };
    }
    rollCv.setPointerCapture(e.pointerId);
    requestDraw();
    return;
  }

  /* --- grid --- */
  const n = noteAt(p.x, p.y);
  const mod = e.ctrlKey || e.metaKey;

  /* swallow the trailing press of an accidental triple-tap right after an
     erase — otherwise it would land on the empty grid and redraw the note */
  if (e.button === 0 && eraseSuppress &&
      performance.now() - eraseSuppress.t < 400 &&
      Math.abs(p.x - eraseSuppress.x) < 24 && Math.abs(p.y - eraseSuppress.y) < 24) {
    eraseSuppress = null;
    return;
  }

  // right button: on a note = erase (drag to sweep), on empty grid = marquee box
  if (e.button === 2) {
    if (n) {
      pushHistory("erase");
      removeNote(n.id);
      eraseArmed = true;
      drag = { mode: "erase" };
      rollCv.setPointerCapture(e.pointerId);
      requestDraw(); requestLaneDraw();
    } else {
      drag = { mode: "marquee", x0: p.x, y0: p.y, x1: p.x, y1: p.y, additive: e.shiftKey, moved: false, base: new Set(sel.ids) };
      rollCv.setPointerCapture(e.pointerId);
      requestDraw();
    }
    return;
  }
  // middle button / ctrl+drag: marquee
  if (e.button === 1 || mod) {
    drag = { mode: "marquee", x0: p.x, y0: p.y, x1: p.x, y1: p.y, additive: e.shiftKey, moved: false };
    if (!e.shiftKey) sel.clear();
    rollCv.setPointerCapture(e.pointerId);
    requestDraw();
    return;
  }

  if (window.__pianoSlice && e.button === 0 && !e.altKey && !e.shiftKey && !mod) {
    tapDownPos = null; lastTap = null;
    if (!n) return;
    const cut = state.snap ? snapVal(xToBeats(p.x)) : xToBeats(p.x);
    const end = n.start + n.len;
    if (cut <= n.start + 0.009 || cut >= end - 0.009) { toast("SLICE INSIDE THE NOTE"); return; }
    pushHistory("slice note");
    const right = Object.assign({}, n, { id: uid(), start: cut, len: end - cut });
    n.len = cut - n.start; layer().notes.push(right);
    sel.set([n.id, right.id]);
    if (isDrumLayer(layer())) syncPatternFromRoll();
    commitHistory(); requestDraw(); requestLaneDraw(); toast("NOTE SLICED");
    return;
  }

  if (n) {
    // alt+click toggles slide
    if (e.altKey) {
      pushHistory("slide");
      const ids = sel.count() > 1 && sel.has(n.id) ? sel.notes() : [n];
      const target = !n.slide;
      ids.forEach(function(x) {
        x.slide = target;
        x.slideType = target ? "smooth" : "pitch";
        x.slideSemis = 0;
        if (target) ensureSlideTarget(x);
      });
      state.slideMode = target;
      syncToolbarToggles();
      requestDraw();
      toast(target ? "SLIDE ON" : "SLIDE OFF");
      return;
    }
    if (e.shiftKey) {
      sel.toggle(n.id);
      requestDraw();
      return;
    }
    if (!sel.has(n.id)) sel.set([n.id]);
    lastTouched = { len: n.len, pitch: n.pitch };
    pushHistory(nearRightEdge(n, p.x) ? "resize" : "move");
    const orig = sel.notes().map(function(x) { return { id: x.id, pitch: x.pitch, start: x.start, len: x.len }; });
    drag = {
      mode: nearRightEdge(n, p.x) ? "resize" : "move",
      startX: p.x, startY: p.y,
      orig: orig,
      noteId: n.id,
      minStart: Math.min.apply(null, orig.map(function(o) { return o.start; })),
      maxEnd: Math.max.apply(null, orig.map(function(o) { return o.start + o.len; }))
    };
    rollCv.setPointerCapture(e.pointerId);
    requestDraw();
    return;
  }

  // empty grid: draw a new note
  if (e.shiftKey) {
    drag = { mode: "marquee", x0: p.x, y0: p.y, x1: p.x, y1: p.y, additive: true, moved: false };
    rollCv.setPointerCapture(e.pointerId);
    requestDraw();
    return;
  }
  const beat = snapDown(Math.max(0, xToBeats(p.x)));
  let pitch = clamp(yToPitch(p.y), PITCH_MIN, PITCH_MAX);
  if (window.__scaleSnap && window.__scaleTint) {
    const sc = window.__scaleTint();
    if (sc && sc.length) {
      const root = window.__scaleRoot || 0;
      const pc = ((pitch - root) % 12 + 12) % 12;
      if (sc.indexOf(pc) < 0) {
        let best = pitch, bd = 99;
        for (let d = 1; d <= 6; d++) {
          if (sc.indexOf((pc + d) % 12) >= 0 && d < bd) { best = pitch + d; bd = d; }
          if (sc.indexOf(((pc - d) % 12 + 12) % 12) >= 0 && d < bd) { best = pitch - d; bd = d; }
        }
        pitch = clamp(best, PITCH_MIN, PITCH_MAX);
      }
    }
  }
  pushHistory("draw");
  const dur = state.slideMode ? Math.max(state.snap || 0.25, lastTouched.len || 0.5) : (lastTouched.len || 0.5);
  const stamp = (window.__stamp && window.__stamp.length) ? window.__stamp : null;
  const made = [];
  let newSlideHostId = null;
  if (stamp) {
    stamp.forEach(function(off) {
      const np = clamp(pitch + off, PITCH_MIN, PITCH_MAX);
      const n2 = makeNote(np, beat, dur, 100, { slide: false, slideType: "pitch", slideSemis: 0, color: state.noteColor });
      layer().notes.push(n2);
      made.push(n2);
    });
  } else {
    const nn = makeNote(pitch, beat, dur, 100, {
      slide: state.slideMode && !isDrumLayer(layer()),
      slideType: state.slideMode ? "smooth" : "pitch",
      slideSemis: 0,
      color: state.noteColor
    });
    layer().notes.push(nn);
    if (nn.slide) {
      const before = layer().notes.length;
      const target = ensureSlideTarget(nn, lastTouched.pitch !== pitch ? lastTouched.pitch : undefined);
      if (target && layer().notes.length > before) newSlideHostId = target.id;
      if (target) toast("SLIDE ON " + noteName(target.pitch));
    }
    made.push(nn);
  }
  sel.set(made.map(function(n) { return n.id; }));
  lastTouched = { len: made[0].len, pitch: pitch };
  if (stamp) {
    /* stamp exits drag cleanly — commit right here so history never keeps a
       dangling pending snapshot (endDrag only commits when drag is set) */
    commitHistory();
    if (isDrumLayer(layer())) syncPatternFromRoll();
    drag = null;
  } else {
    drag = { mode: "draw", noteId: made[0].id, startX: p.x, startBeat: beat, startLen: made[0].len, autoHostId: newSlideHostId };
  }
  rollCv.setPointerCapture(e.pointerId);
  requestDraw(); requestLaneDraw();
});

/* ---------------- pointer move ---------------- */
rollCv.addEventListener("pointermove", function(e) {
  const p = canvasPos(e, rollCv);

  if (dragKeyVoice) {
    const pitch = clamp(yToPitch(p.y), PITCH_MIN, PITCH_MAX);
    if (pitch !== dragKeyPitch) {
      auditionOff(dragKeyVoice, ac().currentTime);
      dragKeyPitch = pitch;
      dragKeyVoice = auditionOn(state.active, pitch, ac().currentTime, null, {});
    }
  }
  // hover state for keyboard / cursor
  let hk = -1;
  if (p.x < PR.x0 && p.y > PR.gutterTop) hk = yToPitch(p.y);
  if (hk !== hoverKey) { hoverKey = hk; requestDraw(); }

  if (!drag) { updateCursor(p); return; }

  switch (drag.mode) {
    case "scrub": {
      seekTo(clamp(snapVal(xToBeats(p.x)), 0, totalBeats()));
      requestDraw();
      break;
    }
    case "loopStart": {
      const b = clamp(snapVal(xToBeats(p.x)), 0, state.loopEnd - 0.25);
      drag.loop = true;
      if (state.loopStart !== b) { state.loopStart = b; state.playhead = clamp(state.playhead, b, state.loopEnd - 0.1); onLoopRangeChanged(); requestDraw(); }
      break;
    }
    case "loopEnd": {
      const b = clamp(snapVal(xToBeats(p.x)), state.loopStart + 0.25, totalBeats());
      if (state.loopEnd !== b) { state.loopEnd = b; onLoopRangeChanged(); requestDraw(); }
      break;
    }
    case "marquee": {
      drag.x1 = p.x; drag.y1 = p.y;
      if (Math.abs(drag.x1 - drag.x0) > 2 || Math.abs(drag.y1 - drag.y0) > 2) drag.moved = true;
      const ids = notesInRect(drag.x0, drag.y0, drag.x1, drag.y1);
      if (drag.additive) {
        const base = drag.base || (drag.base = new Set(sel.ids));
        sel.ids = new Set(base);
        ids.forEach(function(id) { sel.add(id); });
      } else {
        sel.set(ids);
      }
      requestDraw();
      break;
    }
    case "erase": {
      const n = noteAt(p.x, p.y);
      if (n) { removeNote(n.id); requestDraw(); requestLaneDraw(); }
      break;
    }
    case "move": {
      const dBeatsRaw = xToBeats(p.x) - xToBeats(drag.startX);
      const dPitch = Math.round((drag.startY - p.y) / PR.rowH);
      let dBeats = state.snap ? Math.round(dBeatsRaw / state.snap) * state.snap : dBeatsRaw;
      // keep in bounds
      let minS = Infinity, maxE = -Infinity;
      drag.orig.forEach(function(o) { minS = Math.min(minS, o.start); maxE = Math.max(maxE, o.start + o.len); });
      if (minS + dBeats < 0) dBeats = -minS;
      if (maxE + dBeats > totalBeats()) dBeats = totalBeats() - maxE;
      drag.orig.forEach(function(o) {
        const nt = byId(o.id);
        if (!nt) return;
        nt.start = Math.max(0, o.start + dBeats);
        nt.pitch = clamp(o.pitch + dPitch, PITCH_MIN, PITCH_MAX);
      });
      drag.dBeats = dBeats; drag.dPitch = dPitch;
      requestDraw(); requestLaneDraw();
      break;
    }
    case "resize": {
      const dBeatsRaw = xToBeats(p.x) - xToBeats(drag.startX);
      drag.orig.forEach(function(o) {
        const nt = byId(o.id);
        if (!nt) return;
        let l = o.len + dBeatsRaw;
        if (state.snap) l = Math.max(state.snap, Math.round(l / state.snap) * state.snap);
        else l = Math.max(0.02, l);
        l = Math.min(l, totalBeats() - o.start);
        nt.len = Math.max(0.02, l);
        lastTouched.len = nt.len;
      });
      requestDraw(); requestLaneDraw();
      break;
    }
    case "draw": {
      const nt = byId(drag.noteId);
      if (!nt) break;
      const cur = xToBeats(p.x);
      let l = cur - drag.startBeat;
      if (state.snap) l = Math.max(state.snap, Math.round(l / state.snap) * state.snap);
      l = Math.max(0.02, Math.min(l, totalBeats() - drag.startBeat));
      nt.len = l;
      if (drag.autoHostId) {
        const base = byId(drag.autoHostId), step = state.snap > 0 ? state.snap : 0.25;
        if (base) base.len = Math.max(step, Math.min(totalBeats(), nt.start + l + step) - base.start);
      }
      lastTouched.len = l;
      requestDraw(); requestLaneDraw();
      break;
    }
  }
});

function updateCursor(p) {
  if (p.x < PR.x0) { rollCv.style.cursor = p.y > PR.gutterTop ? "pointer" : "default"; return; }
  if (p.y <= PR.gutterTop) { rollCv.style.cursor = "col-resize"; return; }
  if (window.__pianoSlice) { rollCv.style.cursor = "crosshair"; return; }
  const n = noteAt(p.x, p.y);
  if (!n) { rollCv.style.cursor = "crosshair"; return; }
  rollCv.style.cursor = nearRightEdge(n, p.x) ? "ew-resize" : "move";
}

/* ---------------- pointer up ---------------- */
function endDrag() {
  tapDownPos = null;
  if (dragKeyVoice) {
    auditionOff(dragKeyVoice, ac().currentTime);
    dragKeyVoice = null; dragKeyPitch = -1;
  }
  if (drag) {
    commitHistory();
    if (isDrumLayer(layer())) syncPatternFromRoll();
    if (drag.mode === "draw" || drag.mode === "move" || drag.mode === "resize") requestLaneDraw();
    if (drag.mode === "marquee" && !drag.moved) {
      if (!drag.additive) sel.clear();
      requestDraw();
    }
    drag = null;
    eraseArmed = false;
    requestDraw();
  }
}
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);
rollCv.addEventListener("contextmenu", function(e) { e.preventDefault(); });
velCv.addEventListener("contextmenu", function(e) { e.preventDefault(); });

/* ---------------- tap bookkeeping + double click: erase ---------------- */
/* pointerup records a clean tap (≤8 px movement, no modifiers). The next
   press on the SAME note within 450 ms erases it — this is the touch path;
   the dblclick below covers mice whose click gap outlives that window.
   A press that moves (a real drag) clears the pair, so tap-then-drag to
   move a note can never erase it. */
rollCv.addEventListener("pointerup", function(e) {
  if (e.button !== 0 || !tapDownPos) return;
  const down = tapDownPos;
  tapDownPos = null;
  const up = canvasPos(e, rollCv);
  const isTap = Math.abs(up.x - down.x) <= 8 && Math.abs(up.y - down.y) <= 8;
  const clean = !down.shift && !down.alt && !down.mod;
  const inGrid = down.x >= PR.x0 && down.y > PR.gutterTop;
  if (!isTap || !clean || !inGrid) { lastTap = null; return; }
  const n = noteAt(down.x, down.y);
  const now = performance.now();
  if (n && lastTap && lastTap.id != null && lastTap.id === n.id &&
      now - lastTap.t < 450 &&
      Math.abs(down.x - lastTap.x) < 24 && Math.abs(down.y - lastTap.y) < 24) {
    lastTap = null;
    eraseSuppress = { t: now, x: down.x, y: down.y };
    /* the press above already pushed a move snapshot (no movement happened);
       removing now lets endDrag's commitHistory record the erase in one step */
    removeNote(n.id);
    if (isDrumLayer(layer())) syncPatternFromRoll();
    requestDraw(); requestLaneDraw();
    toast("ERASED");
    return;
  }
  lastTap = { t: now, x: down.x, y: down.y, id: n ? n.id : null };
});

rollCv.addEventListener("dblclick", function(e) {
  const p = canvasPos(e, rollCv);
  if (p.x < PR.x0 || p.y < PR.gutterTop) return;
  const n = noteAt(p.x, p.y);
  if (!n) return;
  if (e.shiftKey) {
    /* Shift+double-click keeps the old behaviour: note properties */
    if (!sel.has(n.id)) sel.set([n.id]);
    openNoteProps(n, e.clientX, e.clientY);
    requestDraw();
    return;
  }
  if (e.altKey || e.ctrlKey || e.metaKey) return; /* slide / marquee own these */
  /* only erase when this really is a double click on the same note —
     the recorder above has usually erased already (n would be null) */
  const now = performance.now();
  if (!lastTap || lastTap.id == null || lastTap.id !== n.id ||
      now - lastTap.t >= 450 ||
      Math.abs(p.x - lastTap.x) >= 24 || Math.abs(p.y - lastTap.y) >= 24) return;
  lastTap = null;
  eraseSuppress = { t: now, x: p.x, y: p.y };
  pushHistory("erase");
  removeNote(n.id);
  commitHistory();
  if (isDrumLayer(layer())) syncPatternFromRoll();
  requestDraw(); requestLaneDraw();
  toast("ERASED");
});

/* ---------------- wheel: scroll / zoom ---------------- */
/* ---------------------------------------------------------------
   WHEEL ZOOM — anchored on the pointer
   ---------------------------------------------------------------
   The beat/pitch under the cursor stays exactly under the cursor while zooming,
   on both axes independently (or together with SHIFT for a free zoom).
   --------------------------------------------------------------- */
function zoomAtPoint(f, px, py, both) {
  px = px == null ? PR.x0 + Math.min(400, RW * 0.4) : px;
  py = py == null ? (PR.gutterTop + (RH - PR.gutterTop) / 2) : py;
  // horizontal: keep the beat under px fixed
  const beatAt = xToBeats(px);
  state.zoom = clamp(state.zoom * f, 0.3, 24);
  const beatAfter = xToBeats(px);
  state.scrollX += beatAt - beatAfter;
  // vertical: keep the pitch under py fixed
  if (both !== false) {
    const pitchAt = yToPitch(py);
    PR.rowH = clamp(PR.rowH * f, 6, 40);
    const pitchAfter = yToPitch(py);
    state.scrollY += (pitchAfter - pitchAt) * PR.rowH;
  }
  clampScroll();
  syncZoomLabel();
  requestDraw(); requestLaneDraw();
}
/* kept for the + / - buttons and keyboard: zooms around the view centre */
function zoomAt(f) { zoomAtPoint(f, PR.x0 + (RW - PR.x0) / 2, PR.gutterTop + (RH - PR.gutterTop) / 2, true); }

function wheelZoom(e, bothAxes) {
  if (e.ctrlKey || e.metaKey || e.altKey) bothAxes = false;   // time axis only
  const p = canvasPos(e, rollCv);
  const f = Math.pow(1.0015, -e.deltaY * (e.deltaMode === 1 ? 16 : 1));
  zoomAtPoint(f, clamp(p.x, PR.x0, RW), p.y, !!bothAxes);
}
function wheelScroll(e) {
  const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
  const dy = e.shiftKey ? 0 : e.deltaY;
  state.scrollX += dx / (PR.pb * state.zoom);
  if (dy) state.scrollY += dy / PR.rowH;
  clampScroll(); requestDraw(); requestLaneDraw();
}

rollCv.addEventListener("wheel", function(e) {
  e.preventDefault();
  // SHIFT+WHEEL is the only gesture that zooms — anchored on the pointer, both
  // axes. A plain wheel scrolls normally (most trackpads send shift+wheel for
  // horizontal panning, so a single-axis delta falls back to scrolling).
  const sx = e.deltaX || 0, sy = e.deltaY || 0;
  const shiftOnly = e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
  if (e.ctrlKey || e.metaKey || e.altKey) wheelZoom(e, false);        // time axis at cursor
  else if (shiftOnly && Math.abs(sy) >= Math.abs(sx) - 1e-6) wheelZoom(e, true);  // both axes
  else wheelScroll(e);                                                // normal scrolling
}, { passive: false });

velCv.addEventListener("wheel", function(e) {
  e.preventDefault();
  const sx = e.deltaX || 0, sy = e.deltaY || 0;
  const shiftOnly = e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
  if (shiftOnly && Math.abs(sy) >= Math.abs(sx) - 1e-6) {
    const p = canvasPos(e, velCv);
    const f = Math.pow(1.0015, -e.deltaY * (e.deltaMode === 1 ? 16 : 1));
    zoomAtPoint(f, clamp(p.x, PR.x0, VW), null, false);   // time axis at cursor
  } else {
    state.scrollX += (sx || sy) / (PR.pb * state.zoom);
    clampScroll(); requestDraw(); requestLaneDraw();
  }
}, { passive: false });

/* trackpad pinch arrives as ctrl+wheel on the roll; handled above */
function setZoom(z) { state.zoom = clamp(z, 0.35, 9); clampScroll(); syncZoomLabel(); requestDraw(); requestLaneDraw(); }

/* ---------------- seek ---------------- */
function seekTo(beat) {
  if (state.transportMode === "pattern") {
    const dr = (typeof transportRange === "function") ? transportRange() : null;
    const rs = dr ? dr.start : state.loopStart;
    const re = dr ? dr.end : state.loopEnd;
    state.playhead = clamp(beat, rs, Math.max(rs, re - 0.001));
  } else {
    state.playhead = clamp(beat, 0, totalBeats());
  }
  if (state.playing) {
    stopPlay(true);
    startPlay(state.playhead);
  }
  requestDraw(); requestLaneDraw();
}

/* ---------------- velocity lane interaction ---------------- */
function laneValueFromY(y) {
  const head = lane.head, usable = VH - head - 12;
  const t = clamp((head + 6 + usable - y) / usable, 0, 1);
  return Math.round(t * 127);
}
function panValueFromY(y) {
  const head = lane.head, usable = VH - head - 12;
  const mid = head + 6 + usable / 2;
  return Math.round(clamp((mid - y) / (usable / 2), -1, 1) * 100);
}
function laneNoteAt(x) {
  let best = null, bestD = 1e9;
  activeNotes().forEach(function(n) {
    const nx = beatsToX(n.start), nw = Math.max(3, n.len * PR.pb * state.zoom);
    const d = (x >= nx && x <= nx + nw) ? 0 : Math.min(Math.abs(x - nx), Math.abs(x - (nx + nw)));
    if (d < bestD) { bestD = d; best = n; }
  });
  return bestD <= 14 ? best : null;
}
velCv.addEventListener("pointerdown", function(e) {
  if (e.button === 2) return;
  const p = canvasPos(e, velCv);
  if (p.y < lane.head || p.x < PR.x0) return;
  const n = laneNoteAt(p.x);
  if (!n) return;
  if (!sel.has(n.id)) sel.set([n.id]);
  pushHistory("velocity");
  const targets = sel.count() > 1 ? sel.notes() : [n];
  drag = { mode: "lane", targets: targets };
  applyLaneValue(p.y, targets);
  velCv.setPointerCapture(e.pointerId);
  requestDraw(); requestLaneDraw();
});
velCv.addEventListener("pointermove", function(e) {
  const p = canvasPos(e, velCv);
  if (!drag || drag.mode !== "lane") {
    velCv.style.cursor = p.y > lane.head ? "ns-resize" : "default";
    return;
  }
  applyLaneValue(p.y, drag.targets);
});
function applyLaneValue(y, targets) {
  if (isDrumLayer(layer()) && state.laneMode !== "pan") { /* drums use velocity */ }
  if (state.laneMode === "pan") {
    const v = panValueFromY(y);
    targets.forEach(function(n) { n.pan = v; });
  } else {
    const v = clamp(laneValueFromY(y), 1, 127);
    targets.forEach(function(n) { n.vel = v; });
    if (propsNote) syncNoteProps();
  }
  requestDraw(); requestLaneDraw();
}
velCv.addEventListener("pointerup", function() { if (drag && drag.mode === "lane") { drag = null; requestDraw(); } });

/* ---------------- splitter ---------------- */
(function() {
  const sp = $("#splitter"), wrap = $("#laneWrap");
  let sdrag = false;
  sp.addEventListener("pointerdown", function(e) {
    sdrag = true; sp.setPointerCapture(e.pointerId); e.preventDefault();
  });
  sp.addEventListener("pointermove", function(e) {
    if (!sdrag) return;
    const stageR = $("#stage").getBoundingClientRect();
    const h = clamp(stageR.bottom - e.clientY, 72, stageR.height - 140);
    wrap.style.height = h + "px";
    requestAnimationFrame(layoutCanvas);
  });
  sp.addEventListener("pointerup", function() { sdrag = false; });
  window.addEventListener("pointerup", function() { if (sdrag) { sdrag = false; layoutCanvas(); } });
})();

/* ---------------- note helpers / editing ops ---------------- */
function byId(id) {
  const arr = activeNotes();
  for (let i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
  return null;
}
function removeNote(id) {
  const L = layer();
  L.notes = L.notes.filter(function(n) { return n.id !== id; });
  sel.ids.delete(id);
}
function deleteSelected() {
  if (!sel.count()) { toast("NO SELECTION"); return; }
  pushHistory("delete");
  const L = layer();
  L.notes = L.notes.filter(function(n) { return !sel.has(n.id); });
  sel.clear();
  requestDraw(); requestLaneDraw();
  toast("DELETED");
}
function selectAll() {
  sel.set(activeNotes().map(function(n) { return n.id; }));
  requestDraw(); requestLaneDraw();
  toast(sel.count() + " NOTES SELECTED");
}
function copySelection() {
  const s = sel.notes();
  if (!s.length) { toast("NOTHING TO COPY"); return; }
  state.clipboard = JSON.parse(JSON.stringify(s));
  toast("COPIED " + s.length);
}
function pasteClipboard() {
  if (!state.clipboard || !state.clipboard.length) { toast("CLIPBOARD EMPTY"); return; }
  pushHistory("paste");
  const base = state.playhead > 0 ? state.playhead : Math.min.apply(null, state.clipboard.map(function(n) { return n.start; }));
  const minStart = Math.min.apply(null, state.clipboard.map(function(n) { return n.start; }));
  const ids = [];
  state.clipboard.forEach(function(n) {
    const nn = makeNote(n.pitch, n.start - minStart + base, n.len, n.vel, { slide: n.slide, slideType: n.slideType, slideSemis: n.slideSemis, autoSlideKey: n.autoSlideKey || null, color: n.color, pan: n.pan });
    layer().notes.push(nn); ids.push(nn.id);
  });
  sel.set(ids);
  requestDraw(); requestLaneDraw();
  toast("PASTED");
}
function duplicateSelection() {
  const s = sel.notes();
  if (!s.length) { toast("NOTHING TO DUPLICATE"); return; }
  pushHistory("duplicate");
  const end = Math.max.apply(null, s.map(function(n) { return n.start + n.len; }));
  const startMin = Math.min.apply(null, s.map(function(n) { return n.start; }));
  const shift = Math.max(state.snap || 0.25, end - startMin);
  const ids = [];
  s.forEach(function(n) {
    const nn = makeNote(n.pitch, n.start + shift, n.len, n.vel, { slide: n.slide, slideType: n.slideType, slideSemis: n.slideSemis, autoSlideKey: n.autoSlideKey || null, color: n.color, pan: n.pan });
    layer().notes.push(nn); ids.push(nn.id);
  });
  sel.set(ids);
  requestDraw(); requestLaneDraw();
  toast("DUPLICATED");
}
function transpose(steps) {
  const s = sel.notes();
  const targets = s.length ? s : activeNotes();
  if (!targets.length) return;
  pushHistory("transpose");
  targets.forEach(function(n) { n.pitch = clamp(n.pitch + steps, PITCH_MIN, PITCH_MAX); });
  requestDraw(); requestLaneDraw();
}
function nudgeTime(dir) {
  const s = sel.notes();
  if (!s.length) {
    seekTo(state.playhead + dir * (state.snap || 0.25));
    return;
  }
  pushHistory("nudge");
  const step = dir * (state.snap || 0.25);
  s.forEach(function(n) { n.start = clamp(n.start + step, 0, totalBeats() - n.len); });
  requestDraw(); requestLaneDraw();
}

/* ---------------- tools ---------------- */
function toolQuantize() {
  const s = sel.count() ? sel.notes() : activeNotes();
  if (!s.length) { toast("NO NOTES"); return; }
  pushHistory("quantize");
  s.forEach(function(n) { n.start = clamp(Math.round(n.start / (state.snap || 0.25)) * (state.snap || 0.25), 0, totalBeats() - 0.02); });
  requestDraw(); requestLaneDraw();
  toast("QUANTIZED " + s.length);
}
function toolLegato() {
  const L = layer();
  const s = (sel.count() ? sel.notes() : activeNotes()).slice().sort(function(a, b) { return a.start - b.start || a.pitch - b.pitch; });
  if (s.length < 1) { toast("NO NOTES"); return; }
  pushHistory("legato");
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i], b = s[i + 1];
    if (b.start > a.start) {
      a.len = Math.max(0.02, b.start - a.start);
    }
  }
  const last = s[s.length - 1];
  if (s.length > 1) last.len = Math.max(last.len, state.snap || 0.25);
  requestDraw(); requestLaneDraw();
  toast("LEGATO");
}
function toolChop() {
  const notes = (sel.count() ? sel.notes() : activeNotes()).slice();
  if (!notes.length) { toast("NO NOTES"); return; }
  const step = state.snap || 0.25, created = [];
  if (!notes.some(n => n.len > step + 0.009)) { toast("NOTES ARE SHORTER THAN THE SNAP"); return; }
  pushHistory("chop");
  const L = layer();
  notes.forEach(function(n) {
    const original = Object.assign({}, n), end = n.start + n.len;
    if (n.len <= step + 0.009) { created.push(n.id); return; }
    n.len = Math.min(step, original.len); created.push(n.id);
    for (let start = original.start + step; start < end - 0.009; start += step) {
      const c = Object.assign({}, original, { id: uid(), start: start, len: Math.min(step, end - start) });
      L.notes.push(c); created.push(c.id);
    }
  });
  sel.set(created);
  if (isDrumLayer(L)) syncPatternFromRoll();
  commitHistory(); requestDraw(); requestLaneDraw();
  toast("CHOPPED · " + created.length + " NOTES");
}
function toolStrum() {
  const L = layer();
  const s = sel.count() ? sel.notes() : activeNotes();
  if (!s.length) { toast("NO NOTES"); return; }
  pushHistory("strum");
  // group simultaneous notes, add a chromatic chord above + slight time offset
  const byStart = {};
  s.forEach(function(n) { (byStart[n.start] = byStart[n.start] || []).push(n); });
  const off = Math.max(0.02, (state.snap || 0.25) / 8);
  Object.keys(byStart).forEach(function(k) {
    byStart[k].sort(function(a, b) { return a.pitch - b.pitch; }).forEach(function(n, i) {
      n.start = Math.min(totalBeats() - n.len, n.start + i * off);
    });
  });
  requestDraw(); requestLaneDraw();
  toast("STRUMMED");
}
function toolReverse() {
  const s = (sel.count() ? sel.notes() : activeNotes()).slice();
  if (s.length < 2) { toast("NEED 2+ NOTES"); return; }
  pushHistory("reverse");
  const lo = Math.min.apply(null, s.map(function(n) { return n.start; }));
  const hi = Math.max.apply(null, s.map(function(n) { return n.start + n.len; }));
  const pitches = s.map(function(n) { return n.pitch; }).sort(function(a, b) { return a - b; });
  s.sort(function(a, b) { return a.start - b.start; }).forEach(function(n, i) {
    n.start = hi - (n.start + n.len) + lo;
    n.pitch = pitches[i];
  });
  requestDraw(); requestLaneDraw();
  toast("REVERSED");
}
function runCmd(cmd) {
  switch (cmd) {
    case "quantize": toolQuantize(); break;
    case "legato": toolLegato(); break;
    case "chop": toolChop(); break;
    case "chord": toolStrum(); break;
    case "chordgen": if (window.__chordGenerator) window.__chordGenerator.open(); break;
    case "up1": transpose(1); break;
    case "dn1": transpose(-1); break;
    case "up12": transpose(12); break;
    case "dn12": transpose(-12); break;
    case "selall": selectAll(); break;
    case "dupe": duplicateSelection(); break;
    case "reverse": toolReverse(); break;
    case "delete": deleteSelected(); break;
    case "arpup": toolArpUp(); break;
    case "arpdn": toolArpDn(); break;
    case "staccato": toolStaccato(); break;
    case "humanize": toolHumanize(); break;
    case "randomize": toolRandomize(); break;
    case "flipv": toolFlipV(); break;
    case "fliph": toolFlipH(); break;
  }
  closeMenu();
}

/* ---------------- note properties popup ---------------- */
let propsNote = null;
function openNoteProps(n, cx, cy) {
  propsNote = n;
  const el = $("#noteProps");
  el.classList.add("show");
  syncNoteProps();
  const w = 224, h = el.offsetHeight || 150;
  let left = cx + 14, top = cy + 14;
  if (left + w > window.innerWidth - 8) left = cx - w - 14;
  if (top + h > window.innerHeight - 8) top = cy - h - 14;
  el.style.left = clamp(left, 8, window.innerWidth - w - 8) + "px";
  el.style.top = clamp(top, 8, window.innerHeight - h - 8) + "px";
}
function hideNoteProps() {
  propsNote = null;
  $("#noteProps").classList.remove("show");
}
function syncNoteProps() {
  if (!propsNote) return;
  const notes = activeNotes();
  const host = propsNote.slide ? hostFor(notes, propsNote) : null;
  const isSlide = !!propsNote.slide;
  $("#npName").textContent = noteName(propsNote.pitch) + (isSlide ? " \u25B6 SLIDE" : "");
  $("#npSlideRow").style.opacity = isSlide ? "1" : ".4";
  $("#npSemisRow").style.opacity = isSlide ? "1" : ".4";
  $$("#npSlideType button").forEach(function(b) {
    b.classList.toggle("on", slideTypeOf(propsNote) === b.dataset.st);
    b.disabled = !isSlide;
  });
  $("#npSemis").disabled = !isSlide || slideTypeOf(propsNote) !== "pitch";
  $("#npSemis").value = propsNote.slideSemis || 0;
  const plan = isSlide ? slidePlan(notes, propsNote) : null;
  const info = $("#npGlideInfo");
  if (!isSlide) {
    info.textContent = "SLIDE OFF \u00b7 THIS NOTE SOUNDS NORMALLY";
  } else if (!plan.host) {
    info.textContent = "NO TARGET \u00b7 DRAG IT INSIDE A HELD NOTE";
  } else {
    const secs = plan.durBeats * 60 / state.bpm;
    info.textContent = "GLIDE " + secs.toFixed(2) + " s \u00b7 " + noteName(plan.host.pitch) +
      " \u2192 " + noteName(plan.targetPitch) +
      (plan.type === "hold" ? " \u00b7 STAYS" : " \u00b7 RETURNS");
  }
  $("#npSemisV").textContent = !isSlide ? "\u2014"
    : !plan.host ? "ORPHAN"
    : slideTypeOf(propsNote) === "pitch" ? ((propsNote.slideSemis > 0 ? "+" : "") + (propsNote.slideSemis || 0) + " st")
    : "\u2192 " + noteName(plan.targetPitch);
  $("#npPitch").value = propsNote.pitch;
  $("#npPitchV").textContent = noteName(propsNote.pitch);
  $("#npVel").value = propsNote.vel;
  $("#npVelV").textContent = propsNote.vel;
  $("#npSlide").classList.toggle("on", !!propsNote.slide);
  const c = noteColorOf(propsNote);
  $$("#npColorSeg button").forEach(function(b) { b.classList.toggle("on", b.dataset.color === c); });
}
$("#npVel").addEventListener("input", function() {
  if (!propsNote) return;
  propsNote.vel = +this.value;
  $("#npVelV").textContent = this.value;
  requestDraw(); requestLaneDraw();
});
$("#npVel").addEventListener("pointerdown", function() { if (propsNote) pushHistory("velocity"); });
$("#npPitch").addEventListener("input", function() {
  if (!propsNote) return;
  propsNote.pitch = clamp(+this.value, PITCH_MIN, PITCH_MAX);
  syncNoteProps(); requestDraw(); requestLaneDraw();
});
$("#npPitch").addEventListener("pointerdown", function() { if (propsNote) pushHistory("pitch"); });
$("#npSlide").addEventListener("click", function() {
  if (!propsNote) return;
  pushHistory("slide");
  const v = !propsNote.slide;
  const targets = sel.has(propsNote.id) && sel.count() > 1 ? sel.notes() : [propsNote];
  targets.forEach(function(n) {
    n.slide = v;
    if (v && slideTypeOf(n) === "pitch" && !n.slideSemis) n.slideType = "smooth";
    if (v) ensureSlideTarget(n);
  });
  syncNoteProps(); requestDraw(); requestLaneDraw();
  toast(v ? "SLIDE ON" : "SLIDE OFF");
});
$$("#npSlideType button").forEach(function(b) {
  b.addEventListener("click", function() {
    if (!propsNote) return;
    pushHistory("slide type");
    const targets = sel.has(propsNote.id) && sel.count() > 1 ? sel.notes() : [propsNote];
    targets.forEach(function(n) { if (n.slide) n.slideType = b.dataset.st; });
    syncNoteProps(); requestDraw(); requestLaneDraw();
  });
});
$("#npSemis").addEventListener("pointerdown", function() { if (propsNote) pushHistory("slide offset"); });
$("#npSemis").addEventListener("input", function() {
  if (!propsNote) return;
  propsNote.slideSemis = clamp(+this.value, -24, 24);
  syncNoteProps(); requestDraw();
  const plan = slidePlan(activeNotes(), propsNote);
  if (plan.host) toast("SLIDE " + (propsNote.slideSemis > 0 ? "+" : "") + propsNote.slideSemis + " ST \u2192 " + noteName(plan.targetPitch));
  else toast("NO TARGET NOTE \u00b7 START IT INSIDE A HELD NOTE");
});
$("#npDupe").addEventListener("click", duplicateSelection);
$("#npClose").addEventListener("click", hideNoteProps);
$$("#npColorSeg button").forEach(function(b) {
  b.addEventListener("click", function() {
    if (!propsNote) return;
    pushHistory("color");
    const targets = sel.has(propsNote.id) && sel.count() > 1 ? sel.notes() : [propsNote];
    targets.forEach(function(n) { n.color = b.dataset.color; });
    syncNoteProps(); requestDraw();
  });
});

/* ---------------- keyboard ---------------- */
/* ---------------------------------------------------------------
   FL STUDIO TYPING KEYBOARD
   ---------------------------------------------------------------
   BandLab's keyboard spans the full width of a QWERTY board: black keys on
   the row above (W E _ T Y U _ O P), white keys on the home row
   (A S D F G H J K L ;), with [ and ] topping out the range.  Playback is
   polyphonic per key and holds until key-up.  Octave follows Z / X; F1..F8
   jump straight to an octave.  The number row is deliberately left alone so
   the theme keys (1-5) and the zoom keys keep working while you play.

       black:   W E   T Y U   O P
       white:  A S D F G H J K L ;
                C D E F G A B C D E
   --------------------------------------------------------------- */
/* BandLab's layout: the board spans the full width of the keyboard —
   white keys on the home row  A S D F G H J K L ;  '  (11 keys, C..F)
   black keys on the row above   W E   T Y U   O P     (8 keys)
   `[` and `]` sit on a third row so the full 29-key range is reachable. */
const FL_KEYMAP = {
  /* white — A S D F G H J K L ; */
  KeyA: 0, KeyS: 2, KeyD: 4, KeyF: 5, KeyG: 7, KeyH: 9, KeyJ: 11,
  KeyK: 12, KeyL: 14, Semicolon: 16,
  /* the trailing apostrophe is left out: it is a poor key cap and sits where
     right-hand shortcut fingers live */
  /* black — W E  T Y U  O P */
  KeyW: 1, KeyE: 3, KeyT: 6, KeyY: 8, KeyU: 10, KeyO: 13, KeyP: 15,
  /* third row tops out the range */
  BracketLeft: 18, BracketRight: 19
  /* Deliberately NOT mapped: Space (transport), the number row (1-5 pick
     themes) and the = / - zoom keys.  The board is the two letter rows plus
     [ ], so no shortcut is swallowed while you play. */
};
/* the visual map — `null` keeps the gaps between the black-key groups.
   Each cell is the event.code, so the diagram and the engine can never drift. */
/* white-key slot positions for the keyboard diagram (C D E F G A B C D E) */
const FL_WHITE_KEYS = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon"];

/* Every playable key, checked at load time against the shortcuts that must
   keep working: the theme keys 1-5, zoom +/- and transport Space.
   If this ever trips, a key was added that would swallow an editor shortcut. */
const FL_RESERVED = /^Digit[0-9]$|^(Minus|Equal|Space)$/;
Object.keys(FL_KEYMAP).forEach(function(code) {
  if (FL_RESERVED.test(code)) console.warn("typing keyboard: reserved key mapped", code);
});

const flKeys = { base: 48, held: {}, shown: {} };

function flKeyLabel(code) {
  if (code.indexOf("Key") === 0) return code.slice(3);
  if (code.indexOf("Digit") === 0) return code.slice(5);
  return { Semicolon: ";", Quote: "'", Minus: "-", Equal: "=",
           BracketLeft: "[", BracketRight: "]" }[code] || "?";
}
function flSetOctave(base) {
  flKeys.base = clamp(base, 12, 96);
  const el = $("#flOct");
  if (el) el.textContent = "C" + (Math.floor(flKeys.base / 12) - 1);
  const sh = $("#flShift");
  if (sh) sh.textContent = (flKeys.base - 48 >= 0 ? "+" : "") + (flKeys.base - 48) + " ST";
  renderFLMap();
}
function flOctave(dir) {
  flSetOctave(flKeys.base + dir * 12);
  toast("KEYBOARD OCTAVE \u00b7 C" + (Math.floor(flKeys.base / 12) - 1));
}
function flNoteOn(code) {
  if (!Object.prototype.hasOwnProperty.call(FL_KEYMAP, code)) return false;
  const off = FL_KEYMAP[code];
  if (off == null) return false;
  if (flKeys.held[code]) return true;              // key repeat — already sounding
  const pitch = clamp(flKeys.base + off, PITCH_MIN, PITCH_MAX);
  const v = auditionOn(state.active, pitch, null, null, {});
  flKeys.held[code] = { v: v, pitch: pitch };
  flKeys.shown[code] = pitch;
  if (window.__recNote) { try { window.__recNote(pitch); } catch (err) { console.error(err); } }
  renderFLMap();
  return true;
}
function flNoteOff(code) {
  const h = flKeys.held[code];
  if (!h) return false;
  auditionOff(h.v);
  if (window.__recOff) { try { window.__recOff(h.pitch); } catch (err) { console.error(err); } }
  delete flKeys.held[code];
  delete flKeys.shown[code];
  renderFLMap();
  return true;
}
function flAllOff() {
  Object.keys(flKeys.held).forEach(function(c) { auditionOff(flKeys.held[c].v); });
  flKeys.held = {}; flKeys.shown = {};
  renderFLMap();
}
/* `K` toggles typing-keyboard playability.  While it is on, single-letter
   editor shortcuts step aside so nothing fires mid-performance. */
function toggleTypingKeys(force) {
  const on = force === undefined ? !state.typingKeys : !!force;
  state.typingKeys = on;
  if (!on) flAllOff();
  const b = $("#btnKeys");
  if (b) { b.classList.toggle("on", on); b.textContent = on ? "KEYS ON" : "KEYS OFF"; }
  const bar = $("#flBar");
  if (bar) bar.classList.toggle("hidden", !on);
  renderFLMap();
  toast("TYPING KEYBOARD " + (on ? "ON \u00b7 PLAY A S D F G H J K L ;" : "OFF"));
}

function renderFLMap() {
  const box = $("#flMap");
  if (!box) return;
  if (!box.__built) {
    /* C D E F G A B C D E F -> white slots 0..10
       black keys sit after slots 0,1,3,4,5,7,8,9 (no key between E/F or B/C) */
    const whites = FL_WHITE_KEYS;
    const blacks = [["KeyW", 0], ["KeyE", 1], ["KeyT", 3], ["KeyY", 4],
                    ["KeyU", 5], ["KeyO", 7], ["KeyP", 8]];
    const slot = 100 / whites.length;
    let html = '<div class="flRow">';
    whites.forEach(function(code, i) {
      html += '<span class="flKey white" data-flcode="' + code + '" style="left:' + (i * slot) +
        '%;width:' + slot + '%"><b>' + flKeyLabel(code) + '</b><i></i></span>';
    });
    blacks.forEach(function(b) {
      const code = b[0], at = b[1];
      html += '<span class="flKey black" data-flcode="' + code + '" style="left:calc(' +
        ((at + 1) * slot) + '% - ' + (slot * 0.26) + '%)"><b>' + flKeyLabel(code) + '</b><i></i></span>';
    });
    html += "</div>";
    box.innerHTML = html;
    box.__built = true;
  }
  // the note each key currently plays follows the octave
  $$("#flMap .flKey").forEach(function(el) {
    const code = el.dataset.flcode;
    const p = clamp(flKeys.base + FL_KEYMAP[code], PITCH_MIN, PITCH_MAX);
    const lab = el.querySelector("i");
    if (lab) lab.textContent = noteName(p);
    el.classList.toggle("down", flKeys.shown[code] !== undefined);
    el.classList.toggle("black", isBlackPitch(p));
    el.title = noteName(p);
  });
  const names = Object.keys(flKeys.shown).map(function(c) { return flKeys.shown[c]; });
  names.sort(function(a, b) { return a - b; });
  const readout = $("#flNotes");
  if (readout) readout.textContent = names.length ? names.map(noteName).join("  ") : "\u2014";
}
window.addEventListener("keydown", function(e) {
  if (!state.typingKeys) return;
  const t = e.target;
  if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl) return;

  // only swallow Z / X when the letter is not a modified shortcut
  if (e.code === "KeyZ" && !e.shiftKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); flOctave(-1); return; }
  if (e.code === "KeyX" && !e.shiftKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); flOctave(1); return; }
  if (e.altKey && e.code === "KeyG") {
    e.preventDefault(); e.stopImmediatePropagation();
    if (typeof openPadGroupPrompt === "function") openPadGroupPrompt();
    return;
  }
  if (/^F[1-8]$/.test(e.key)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    flSetOctave((+e.key.slice(1) + 2) * 12);
    return;
  }
  if (e.code === "Escape") { flAllOff(); return; }
  /* Alt is shortcuts-only (Alt+Q quantize, Alt+H strum, Alt+R randomize…) —
     never let a modified key trigger a playing note. */
  if (e.altKey) return;
  if (flNoteOn(e.code)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    const el = $("#app"); if (el) el.classList.add("performing");
  }
}, true);

window.addEventListener("keyup", function(e) {
  if (flNoteOff(e.code)) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);

window.addEventListener("blur", function() { if (state.typingKeys) flAllOff(); });

function wireTypingKeys() {
  const b = $("#btnKeys");
  if (b && !b.__wired) { b.__wired = true; b.addEventListener("click", function() { toggleTypingKeys(); }); }
  const up = $("#flOctUp"), dn = $("#flOctDown"), off = $("#flPanic");
  if (up && !up.__wired) { up.__wired = true; up.addEventListener("click", function() { flOctave(1); }); }
  if (dn && !dn.__wired) { dn.__wired = true; dn.addEventListener("click", function() { flOctave(-1); }); }
  if (off && !off.__wired) { off.__wired = true; off.addEventListener("click", function() { flAllOff(); toast("ALL NOTES OFF"); }); }
  const map = $("#flMap");
  if (map && !map.__wired) {
    map.__wired = true;
    const hit = function(e) {
      const el = e.target.closest ? e.target.closest(".flKey") : null;
      return el ? el.dataset.flcode : null;
    };
    map.addEventListener("pointerdown", function(e) {
      const code = hit(e);
      if (!code) return;
      e.preventDefault();
      flNoteOn(code);
      map.__ptr = code;
    });
    const up = function() {
      if (map.__ptr) { flNoteOff(map.__ptr); map.__ptr = null; }
    };
    window.addEventListener("pointerup", up);
    map.addEventListener("pointerleave", function() { if (map.__ptr) { flNoteOff(map.__ptr); map.__ptr = null; } });
  }
  flSetOctave(flKeys.base);
  const bar = $("#flBar");
  if (bar) bar.classList.toggle("hidden", !state.typingKeys);
  if (b) { b.classList.toggle("on", !!state.typingKeys); b.textContent = state.typingKeys ? "KEYS ON" : "KEYS OFF"; }
}

/* the boot script runs after this closure, so wire the strip once it is done */
window.__wireTypingKeys = wireTypingKeys;
setTimeout(function() { try { wireTypingKeys(); } catch (e) {} }, 0);

window.addEventListener("keydown", function(e) {
  const t = e.target;
  const typing = t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA");

  // Tab always handled by the app
  if (e.key === "Tab") {
    e.preventDefault();
    if (e.shiftKey) { toggleSynth(false); openDrums(); }
    else { openDrums(false); toggleSynth(); }
    return;
  }
  // Ctrl/Cmd+N is grabbed before the typing guard so the browser never opens
  // a new window while a toolbar field has focus
  if ((e.ctrlKey || e.metaKey) && (e.key === "n" || e.key === "N")) {
    e.preventDefault();
    openNewSeq();
    return;
  }
  if (typing) {
    if (e.key === "Escape") {
      if (window.__flBrowserOpen && window.__flBrowserOpen()) window.__toggleFlBrowser(false);
      t.blur(); e.preventDefault();
    }
    return;
  }

  const ctrl = e.ctrlKey || e.metaKey;
  keys.ctrl = ctrl; keys.shift = e.shiftKey; keys.alt = e.altKey;

  /* With the typing keyboard armed, every FL performance key belongs to the
     instrument.  Transport and view keys (Space, Tab, arrows, +/-, [ ]) still
     work, so you can play and keep navigating. */
  if (state.typingKeys && !ctrl && !e.altKey && FL_KEYMAP[e.code] != null) return;

  /* side browser: arrows walk the kit list, Up/Down audition instantly.
     Only active while the browser is open, a kit folder is loaded AND its
     list has focus, so none of these keys collide with piano-roll
     shortcuts otherwise. */
  if (kitKeysActive() && !ctrl && !e.altKey) {
    if (e.key === "ArrowDown") { e.preventDefault(); kitStep(1); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); kitStep(-1); return; }
    if (e.key === "ArrowRight") { e.preventDefault(); kitFold(1); return; }
    if (e.key === "ArrowLeft") { e.preventDefault(); kitFold(-1); return; }
    if (e.key === "Enter") { e.preventDefault(); kitLoadToPad(kit.sel); return; }
  }

  switch (e.key) {
    case " ":
      e.preventDefault();
      if (e.shiftKey) { stopTransport(); } else togglePlay();
      return;
    case "Escape":
      e.preventDefault();
      if (window.__flBrowserOpen && window.__flBrowserOpen()) { window.__toggleFlBrowser(false); return; }
      if (anyMenuOpen()) { closeMenu(); return; }
      if (state.drumOpen) { openDrums(false); return; }
      if ($("#newSeq").classList.contains("show")) { closeNewSeq(); return; }
      if ($("#help").classList.contains("show")) { $("#help").classList.remove("show"); return; }
      if (state.synthOpen) { toggleSynth(false); return; }
      if (propsNote) { hideNoteProps(); return; }
      closeMenu();
      return;
    case "<": case ",":
      e.preventDefault(); switchLayer(-1); return;
    case ">": case ".":
      e.preventDefault(); switchLayer(1); return;
    case "c": case "C":
      if (ctrl) { e.preventDefault(); copySelection(); return; }
      if (e.altKey) { e.preventDefault(); toolChop(); return; }
      e.preventDefault();
      if (e.shiftKey) cycleColor(); else if (window.__setAppView) window.__setAppView("channel"); else cycleColor();
      return;
    case "g": case "G":
      if (e.altKey) { e.preventDefault(); openPadGroupPrompt(); return; }
      e.preventDefault(); toggleGhost(); return;

    case "p": case "P":
      e.preventDefault();
      if (e.shiftKey) { setTransportMode(state.transportMode === "song" ? "pattern" : "song"); return; }
      if (!state.typingKeys && window.__setAppView) { window.__setAppView("playlist"); return; }
      toggleTypingKeys();
      return;
    case "t": case "T":
      if (ctrl) return;
      e.preventDefault(); cycleTheme(); return;
    case "b": case "B":
      if (ctrl) { e.preventDefault(); duplicateSelection(); return; }
      e.preventDefault(); openDrums(); return;
    case "1": case "2": case "3": case "4": case "5": case "6": case "7": case "8": case "9": case "0":
      e.preventDefault(); applyTheme(THEMES[e.key === "0" ? 9 : (+e.key - 1)].id); return;
    case "F5":
      e.preventDefault(); if (window.__setAppView) window.__setAppView("playlist"); return;
    case "F6":
      e.preventDefault(); if (window.__setAppView) window.__setAppView("channel"); return;
    case "F7":
      e.preventDefault(); if (window.__setAppView) window.__setAppView("piano"); return;
    case "F8":
      e.preventDefault(); if (window.__toggleFlBrowser) window.__toggleFlBrowser(); return;
    case "F9":
      e.preventDefault(); if (window.__setAppView) window.__setAppView("mixer"); return;
    case "r": case "R":
      if (ctrl) { e.preventDefault(); if (typeof exportWav === "function") exportWav(); }
      else if (e.altKey) { e.preventDefault(); toolRandomize(); }
      return;
    case "f": case "F":
      e.preventDefault(); fitView(); return;
    case "?": case "/":
      if (e.key === "/" && !e.shiftKey) return;
      e.preventDefault(); toggleHelp(); return;
    case "s": case "S":
      e.preventDefault();
      if (e.shiftKey) convertSelectionToSlides(); else toggleSlideMode();
      return;
    case "m": case "M":
      e.preventDefault(); toggleMute(); return;
    case "Delete": case "Backspace":
      e.preventDefault(); deleteSelected(); return;
    case "a": case "A":
      if (ctrl) { e.preventDefault(); selectAll(); }
      return;
    case "v": case "V":
      if (ctrl) { e.preventDefault(); pasteClipboard(); }
      return;
    case "d": case "D":
      if (ctrl) { e.preventDefault(); duplicateSelection(); }
      return;
    case "z": case "Z":
      if (ctrl) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (e.altKey) { e.preventDefault(); flSetRackZip(true); }
      return;
    case "u": case "U":
      if (e.altKey) { e.preventDefault(); flSetRackZip(false); }
      return;
    case "y": case "Y":
      if (ctrl) { e.preventDefault(); redo(); }
      return;
    case "q": case "Q":
      if (e.altKey) { e.preventDefault(); toolQuantize(); }
      return;
    case "l": case "L":
      if (ctrl) { e.preventDefault(); toolLegato(); }
      else if (e.altKey) { e.preventDefault(); flLocateChannel(); }
      return;
    case "h": case "H":
      if (e.altKey) { e.preventDefault(); toolStrum(); }
      return;
    case "ArrowUp":
      e.preventDefault();
      if (ctrl) transpose(12); else if (e.shiftKey) transpose(1); else transpose(1);
      return;
    case "ArrowDown":
      e.preventDefault();
      if (ctrl) transpose(-12); else if (e.shiftKey) transpose(-1); else transpose(-1);
      return;
    case "ArrowLeft":
      e.preventDefault(); nudgeTime(-1); return;
    case "ArrowRight":
      e.preventDefault(); nudgeTime(1); return;
    case "+": case "=":
      e.preventDefault();
      if (e.shiftKey) { PR.rowH = clamp(PR.rowH + 1, 7, 34); clampScroll(); requestDraw(); }
      else zoomAt(1.15);
      return;
    case "-": case "_":
      e.preventDefault();
      if (e.shiftKey) { PR.rowH = clamp(PR.rowH - 1, 7, 34); clampScroll(); requestDraw(); }
      else zoomAt(1 / 1.15);
      return;
  }
  if (e.key === "PageUp") { e.preventDefault(); if (window.flPadGroupCycle && flPadGroupCycle(-1)) return; switchLayer(-1); }
  if (e.key === "PageDown") { e.preventDefault(); if (window.flPadGroupCycle && flPadGroupCycle(1)) return; switchLayer(1); }
});
window.addEventListener("keyup", function(e) {
  keys.ctrl = e.ctrlKey || e.metaKey; keys.shift = e.shiftKey; keys.alt = e.altKey;
});
window.addEventListener("blur", function() {
  keys.ctrl = keys.shift = keys.alt = false;
});
