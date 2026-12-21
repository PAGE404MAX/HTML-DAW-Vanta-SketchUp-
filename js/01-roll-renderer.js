/* ---------------------------------------------------------------
   4. PIANO ROLL RENDERER
   --------------------------------------------------------------- */
const rollCv = $("#roll");
const rctx = rollCv.getContext("2d");
const velCv = $("#vel");
const vctx = velCv.getContext("2d", { alpha: false });

let DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
let RW = 0, RH = 0, VW = 0, VH = 0;
let hoverKey = -1;
let dirtyRoll = true, dirtyLane = true;

function fitCanvas(cv, ctx, w, h) {
  if (w <= 0 || h <= 0) return;
  DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  cv.width = Math.round(w * DPR);
  cv.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function layoutCanvas() {
  const rw = $("#rollWrap");
  RW = Math.max(1, rw.clientWidth);
  RH = Math.max(1, rw.clientHeight);
  fitCanvas(rollCv, rctx, RW, RH);
  const vw = $("#laneWrap");
  VW = Math.max(1, vw.clientWidth);
  VH = Math.max(1, vw.clientHeight);
  fitCanvas(velCv, vctx, VW, VH);
  clampScroll();
  dirtyRoll = dirtyLane = true;
}

function requestDraw() { dirtyRoll = true; }
function requestLaneDraw() { dirtyLane = true; }

function visibleBeats() { return RW / (PR.pb * state.zoom); }

function clampScroll() {
  const maxX = Math.max(0, totalBeats() - visibleBeats() * 0.35);
  state.scrollX = clamp(state.scrollX, -0.5, maxX);
  // vertical scroll is in pixels: total roll height minus the visible viewport
  const maxY = Math.max(0, numRows() * PR.rowH - (RH - PR.gutterTop));
  state.scrollY = clamp(state.scrollY, 0, maxY);
}

/* ---------------------------------------------------------------
   THEME TOKENS for canvas painting — every canvas colour is read from
   the CSS custom properties, so switching body[data-theme] re-skins
   the piano roll, ruler, keyboard and velocity lane instantly.
   --------------------------------------------------------------- */
const T = (function() {
  let cache = {}, stamp = null;
  const FB = {
    cvBg:"#000000", cvRowA:"#0D0D0D", cvRowB:"#070707", cvRowLine:"#151515",
    cvRowLine2:"#232323", cvOct:"#2C2C2C", cvGrid:"#121212", cvGridBar:"#141414",
    cvBarLine:"#2E2E2E", cvBeatLine:"#1D1D1D", cvGutter:"#0A0A0A", cvGutterLine:"#1E1E1E",
    cvKeyW:"#DEDEDE", cvKeyW2:"#8E8E8E", cvKeyB:"#1C1C1C", cvKeyB2:"#C4C4C4",
    cvKeyHov:"#FFFFFF", cvKbEdge:"#333333", cvSub:"#181818", cvSub2:"#0A0A0A",
    cvGhost:"#3A3A3A", cvGridSub:"#121212", cvBarTxt:"#FFFFFF", hot:"255,30,30", red:"#FF1E1E", red2:"#D90429", white:"#FFFFFF", black:"#000000",
    dim:"#6A6A6A", dim2:"#4A4A4A", dim3:"#5E5E5E", line:"#1E1E1E", line2:"#2A2A2A", hot:"255,30,30",
    line3:"#3A3A3A", txt:"#D2D2D2", hi:"#DEDEDE", hiDim:"#8E8E8E", panel2:"#141414",
    card:"#0D0D0D", accentLine:"#3A0A0A", accentTxt:"#FF6A6A", ink:"#0A0A0A", shade:"#000000"
  };
  const read = function() {
    const cs = getComputedStyle(document.body), out = {};
    Object.keys(FB).forEach(function(k) {
      const v = cs.getPropertyValue("--" + k).trim();
      out[k] = v || FB[k];
    });
    return out;
  };
  const fn = function() {
    const theme = document.body.getAttribute("data-theme") || "vanta";
    if (theme !== stamp) { cache = read(); stamp = theme; }
    return cache;
  };
  fn.v = function(name) { return fn()[name] || FB[name] || "#888888"; };
  fn.refresh = function() { stamp = null; fn(); };
  return fn;
})();

/* turn a theme colour into an rgba() veil */
function shade(col, a) {
  const str = String(col || "#000000").trim();
  let r = 0, g = 0, b = 0;
  if (str.charAt(0) === "#") {
    const h = str.slice(1);
    const full = h.length === 3 ? h.split("").map(function(c) { return c + c; }).join("") : h;
    r = parseInt(full.slice(0, 2), 16) || 0;
    g = parseInt(full.slice(2, 4), 16) || 0;
    b = parseInt(full.slice(4, 6), 16) || 0;
  } else {
    // rgb() / rgba() — take the first three numbers
    const n = str.match(/[\d.]+/g) || [0, 0, 0];
    r = +n[0] || 0; g = +n[1] || 0; b = +n[2] || 0;
  }
  return "rgba(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + "," + a + ")";
}

/* color resolution for a note */
function noteColorOf(n) {
  const c = n.color || (layer() ? layer().color : "red");
  return COLORS.indexOf(c) >= 0 ? c : "red";
}
function noteStyle(n, selected) {
  const d = colorDef(noteColorOf(n));
  const ink = lumInk(d.fill);                    // auto black / white label
  const sel = ink === "#000000" ? "#FFFFFF" : d.fill === "#FFFFFF" ? T.v("red") : "#FFFFFF";
  return { fill: d.fill, fill2: d.fill2, stroke: d.stroke, ink: ink, tri: ink, sel: sel };
}

/* ---------- main draw ---------- */
function drawRoll() {
  const ctx = rctx;
  const w = RW, h = RH;
  const pbz = PR.pb * state.zoom;
  const rowH = PR.rowH;
  const top = PR.gutterTop;
  const ks = PR.x0;

  // background
  ctx.fillStyle = T.v("cvBg");
  ctx.fillRect(0, 0, w, h);

  // ---- row backgrounds (key stripes)
  const rowsVisTop = state.scrollY / rowH;
  const firstRow = Math.max(0, Math.floor(rowsVisTop));
  const lastRow = Math.min(numRows() - 1, Math.ceil(rowsVisTop + (h - top) / rowH));
  const drumMode = isDrumLayer(layer());
  const padRows = Math.ceil(state.drums.length || 10);
  for (let r = firstRow; r <= lastRow; r++) {
    const p = PITCH_MAX - r;
    const y = top + r * rowH - state.scrollY;
    if (drumMode) {
      // pad lanes: alternate shading so each pad reads as a track
      ctx.fillStyle = (r % 2 === 0) ? T.v("cvRowB") : T.v("cvSub2");
      ctx.fillRect(ks, y, w - ks, rowH);
      ctx.fillStyle = T.v("line");
      ctx.fillRect(ks, y + rowH - 1, w - ks, 1);
      continue;
    }
    const black = isBlackPitch(p);
    ctx.fillStyle = black ? T.v("cvRowB") : T.v("cvRowA");
    ctx.fillRect(ks, y, w - ks, rowH);
    // row separator
    ctx.fillStyle = (p % 12 === 0) ? T.v("cvRowLine2") : T.v("cvRowLine");
    ctx.fillRect(ks, y + rowH - 1, w - ks, 1);
  }
  if (!drumMode && window.__scaleTint) {
    const scale = window.__scaleTint();
    if (scale) for (let r = firstRow; r <= lastRow; r++) {
      const pitch = PITCH_MAX - r, pc = ((pitch - (window.__scaleRoot || 0)) % 12 + 12) % 12;
      if (scale.indexOf(pc) < 0) { const yy = top + r * rowH - state.scrollY; ctx.fillStyle = "rgba(" + T.v("hot") + ",.055)"; ctx.fillRect(ks, yy, w - ks, rowH); }
    }
  }
  if (drumMode) {
    const deadTop = PR.gutterTop + padRows * rowH - state.scrollY;
    ctx.fillStyle = shade(T.v("shade"), 0.62);
    ctx.fillRect(ks, PR.gutterTop, w - ks, Math.max(0, deadTop - PR.gutterTop));
  }
  // octave edge emphasis
  for (let r = firstRow; r <= lastRow; r++) {
    const p = PITCH_MAX - r;
    if (p % 12 === 0) {
      const y = top + r * rowH - state.scrollY;
      ctx.fillStyle = T.v("cvOct");
      ctx.fillRect(ks, y, w - ks, 1);
    }
  }

  // ---- vertical grid
  const b0 = Math.floor(state.scrollX), b1 = Math.ceil(state.scrollX + visibleBeats());
  const sub = state.snap > 0 ? Math.min(state.snap, 1) : 0.25;
  // fine subdivisions
  ctx.fillStyle = T.v("cvGridSub");
  const stepPx = sub * pbz;
  if (stepPx >= 5) {
    for (let b = Math.floor(state.scrollX / sub) * sub; b <= b1; b += sub) {
      const x = Math.round(beatsToX(b)) + 0.5;
      if (x < ks) continue;
      const isBeat = Math.abs(b - Math.round(b)) < 1e-6;
      if (isBeat) continue;
      ctx.fillStyle = T.v("cvGridBar");
      ctx.fillRect(x, top, 1, h - top);
    }
  }
  // beats
  for (let b = b0; b <= b1; b += 1) {
    const x = Math.round(beatsToX(b)) + 0.5;
    if (x < ks) continue;
    const isBar = ((b % state.beatsPerBar) + state.beatsPerBar) % state.beatsPerBar === 0;
    ctx.fillStyle = isBar ? T.v("cvBarLine") : T.v("cvBeatLine");
    ctx.fillRect(x, top, 1, h - top);
  }
  // end-of-loop shade
  const loopEndX = beatsToX(state.loopEnd);
  if (loopEndX < w) {
    ctx.fillStyle = shade(T.v("shade"), 0.55);
    ctx.fillRect(Math.max(ks, loopEndX), top, w - Math.max(ks, loopEndX), h - top);
  }
  const loopStartX = beatsToX(state.loopStart);
  if (loopStartX > ks) {
    ctx.fillStyle = shade(T.v("shade"), 0.55);
    ctx.fillRect(ks, top, Math.min(w, loopStartX) - ks, h - top);
  }

  // ---- ghost notes from other layers
  if (state.ghost && !drumMode) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ks, top, w - ks, h - top);
    ctx.clip();
    state.layers.forEach(function(L, li) {
      if (li === state.active) return;
      const col = L.color;
      L.notes.forEach(function(n) {
        const x = beatsToX(n.start);
        const wd = n.len * pbz;
        if (x + wd < ks || x > w) return;
        const y = pitchToY(n.pitch);
        if (y + rowH < top || y > h) return;
        // faint greyscale silhouette of the other layers' notes
        ctx.fillStyle = "rgba(255,255,255,.022)";
        ctx.fillRect(x, y + 1, Math.max(1, wd), rowH - 2);
        ctx.strokeStyle = "rgba(150,150,150,.20)";
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 1.5, Math.max(1, Math.round(wd)) - 1, rowH - 3);
        if (n.slide && wd > 9) {
          const t = Math.min(rowH - 5, 7);
          ctx.beginPath();
          ctx.moveTo(x + wd - 4 - t, y + rowH / 2 - t / 2 + 1);
          ctx.lineTo(x + wd - 4, y + rowH / 2 + 1);
          ctx.lineTo(x + wd - 4 - t, y + rowH / 2 + t / 2 + 1);
          ctx.closePath();
          ctx.fillStyle = "rgba(190,190,190,.42)";
          ctx.fill();
        }
      });
    });
    ctx.restore();
  }

  // ---- notes (active layer)
  ctx.save();
  ctx.beginPath();
  ctx.rect(ks, top, w - ks, h - top);
  ctx.clip();
  const notes = activeNotes();
  notes.forEach(function(n) {
    const x = beatsToX(n.start);
    const wd = Math.max(2, n.len * pbz);
    if (x + wd < ks - 2 || x > w) return;
    const y = pitchToY(n.pitch);
    if (y + rowH < top || y > h) return;
    // an orphaned slide note has no target note, so it makes no sound: dim it
    const orphan = n.slide && !hostFor(notes, n);
    const drawW = isDrumLayer(layer()) ? Math.max(PR.rowH + 4, wd) : wd;
    drawNote(ctx, n, x, y, drawW, PR.rowH, sel.has(n.id), orphan, notes);
  });
  ctx.restore();

  // Chord suggestions are a non-interactive overlay, never part of the note
  // model or hit testing. They disappear when the generator is dismissed.
  if (!drumMode && window.__chordGenerator) {
    const ghosts = window.__chordGenerator.preview();
    if (ghosts.length) {
      ctx.save(); ctx.beginPath(); ctx.rect(ks, top, w - ks, h - top); ctx.clip();
      ctx.globalAlpha = 0.55; ctx.setLineDash([3, 2]); ctx.lineWidth = 1;
      ghosts.forEach(function(n) {
        const x = beatsToX(n.start), y = pitchToY(n.pitch), wd = Math.max(2, n.len * pbz);
        if (x + wd < ks || x > w || y + rowH < top || y > h) return;
        const st = noteStyle(n, false);
        ctx.fillStyle = st.fill; ctx.strokeStyle = st.stroke;
        ctx.fillRect(Math.round(x), Math.round(y) + 1, Math.round(wd), rowH - 2);
        ctx.strokeRect(Math.round(x) + .5, Math.round(y) + 1.5, Math.max(1, Math.round(wd) - 1), rowH - 3);
      });
      ctx.restore();
    }
  }

  // ---- slide guides (FL-style: show the slide region inside the base note and
  //      link it to the slide note below/above, so the overlap is obvious)
  ctx.save();
  ctx.beginPath();
  ctx.rect(ks, top, w - ks, h - top);
  ctx.clip();
  notes.forEach(function(n) {
    if (!n.slide) return;
    const host = hostFor(notes, n);
    if (!host) return;
    const hot = sel.has(n.id) || sel.has(host.id);
    const x0 = beatsToX(Math.max(n.start, host.start));
    const x1 = beatsToX(Math.min(n.start + n.len, host.start + host.len));
    if (x1 <= ks || x0 >= w) return;
    const hostY = pitchToY(host.pitch) + PR.rowH / 2;
    const slideY = pitchToY(n.pitch) + PR.rowH / 2;
    if ((hostY < top && slideY < top) || (hostY > h && slideY > h)) return;
    ctx.strokeStyle = hot ? "rgba(" + T.v("hot") + ",.95)" : "rgba(180,180,180,.42)";
    ctx.fillStyle = hot ? "rgba(" + T.v("hot") + ",.16)" : "rgba(190,190,190,.07)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);

    // 1. the slide region, drawn inside the base note
    const hy = pitchToY(host.pitch);
    ctx.fillRect(x0, hy + 1, Math.max(1, x1 - x0), PR.rowH - 2);
    ctx.strokeRect(x0 + 0.5, hy + 1.5, Math.max(1, x1 - x0) - 1, PR.rowH - 3);

    // 2. the glide path: down/up to the slide note's row, then along it
    const dir = slideY > hostY ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.5, hostY);
    ctx.lineTo(x0 + 0.5, slideY);
    ctx.lineTo(x1, slideY);
    ctx.stroke();

    // 3. arrow head at the end of the glide
    const ah = Math.min(5, Math.max(3, PR.rowH / 2));
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x1, slideY);
    ctx.lineTo(x1 - ah, slideY - ah * 0.8 * dir);
    ctx.lineTo(x1 - ah, slideY + ah * 0.8 * dir);
    ctx.closePath();
    ctx.fillStyle = hot ? "rgba(" + T.v("hot") + ",.95)" : "rgba(180,180,180,.6)";
    ctx.fill();
    // start tick
    ctx.fillStyle = hot ? "rgba(" + T.v("hot") + ",.95)" : "rgba(180,180,180,.5)";
    ctx.fillRect(x0, slideY - 2.5, 1.5, 5);
  });
  ctx.restore();

  // ---- marquee
  if (drag && drag.mode === "marquee" && drag.moved) {
    const a = drag;
    ctx.save();
    ctx.fillStyle = "rgba(" + T.v("hot") + ",.10)";
    ctx.strokeStyle = T.v("red");
    ctx.lineWidth = 1;
    const x = Math.min(a.x0, a.x1), y = Math.min(a.y0, a.y1);
    const ww = Math.abs(a.x1 - a.x0), hh = Math.abs(a.y1 - a.y0);
    ctx.fillRect(x + 0.5, y + 0.5, ww, hh);
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(x + 0.5, y + 0.5, ww, hh);
    ctx.restore();
  }

  // ---- keyboard gutter
  drawKeyboard(ctx, w, h);

  // ---- ruler
  drawRuler(ctx, w);

  // ---- playhead
  const ph = state.playing ? currentPlayhead() : state.playhead;
  const px = Math.round(beatsToX(ph)) + 0.5;
  if (px >= ks - 1 && px <= w) {
    ctx.fillStyle = T.v("red");
    ctx.fillRect(px - 0.5, 0, 1.5, h);
    // head
    ctx.beginPath();
    ctx.moveTo(px - 4.5, 0);
    ctx.lineTo(px + 4.5, 0);
    ctx.lineTo(px + 4.5, 7);
    ctx.lineTo(px, 12);
    ctx.lineTo(px - 4.5, 7);
    ctx.closePath();
    ctx.fill();
  }

  // ---- footer readout
  ctx.fillStyle = T.v("line3");
  ctx.font = "9px ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(state.active + 1 + "/" + state.layers.length + "  " + (layer() ? layer().name : ""), w - 8, h - 6);
}

function drawNote(ctx, n, x, y, wd, hgt, isSel, orphan, allNotes) {
  const st = noteStyle(n, isSel);
  if (orphan) { ctx.globalAlpha = 0.34; }
  const y0 = Math.round(y) + 1;
  const hh = Math.max(3, hgt - 2);
  const x0 = Math.round(x);
  const ww = Math.max(2, Math.round(wd));
  const darkNote = lumInk(st.fill) === "#FFFFFF"; // fill is dark -> white ink

  // FL-style enamel body: vertical gradient fill -> fill2 (palette-preserving)
  const radius = (ww < 7 || hh < 6) ? 0 : Math.min(3, Math.max(1, Math.floor(3 * Math.min(1, ww / 14, hh / 10))));
  const path = function() {
    ctx.beginPath();
    if (radius && ctx.roundRect) ctx.roundRect(x0, y0, ww, hh, radius); else ctx.rect(x0, y0, ww, hh);
  };
  path();
  if (hh > 4 && ww > 4) {
    const g = ctx.createLinearGradient(0, y0, 0, y0 + hh);
    g.addColorStop(0, st.fill);
    g.addColorStop(1, st.fill2 || st.fill);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = st.fill;
  }
  ctx.fill();

  // clipped sheen + shade so highlights follow the rounded corners
  if (hh > 6 && ww > 4) {
    ctx.save();
    path();
    ctx.clip();
    // top sheen: white fade over upper half
    const sheenH = Math.max(2, hh * 0.45);
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + sheenH);
    sg.addColorStop(0, darkNote ? "rgba(255,255,255,.20)" : "rgba(255,255,255,.28)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(x0, y0, ww, sheenH);
    // bottom shade: black fade over lower third
    const shadeH = Math.max(2, hh * 0.38);
    const bg = ctx.createLinearGradient(0, y0 + hh - shadeH, 0, y0 + hh);
    bg.addColorStop(0, "rgba(0,0,0,0)");
    bg.addColorStop(1, darkNote ? "rgba(0,0,0,.22)" : "rgba(0,0,0,.14)");
    ctx.fillStyle = bg;
    ctx.fillRect(x0, y0 + hh - shadeH, ww, shadeH);
    // hairline top edge for crispness
    ctx.fillStyle = darkNote ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.55)";
    ctx.fillRect(x0, y0, ww, 1);
    ctx.restore();
  }

  // slim FL edge: 1px stroke in the note's stroke colour, rounded
  ctx.lineWidth = 1;
  ctx.strokeStyle = st.stroke;
  path();
  ctx.stroke();

  // velocity meter: inset 2px strip at the bottom (FL-style brightness cue)
  const vw = clamp((n.vel || 100) / 127, 0, 1);
  if (hh >= 7 && ww >= 8) {
    const vy = y0 + hh - 3;
    const vx = x0 + 2;
    const vwpx = Math.max(0, ww - 4);
    ctx.fillStyle = darkNote ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.18)";
    ctx.fillRect(vx, vy, vwpx, 2);
    ctx.fillStyle = st.ink;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(vx, vy, Math.round(vwpx * vw), 2);
    ctx.globalAlpha = 1;
  }

  // selection: FL-style white outline + corner handles
  if (isSel) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = st.sel;
    ctx.strokeRect(x0 - 0.5, y0 - 0.5, ww + 1, hh + 1);
    // corner handles (4px squares, white fill / dark edge)
    const hs = 4;
    const corners = [[x0 - 1, y0 - 1], [x0 + ww - hs + 1, y0 - 1], [x0 - 1, y0 + hh - hs + 1], [x0 + ww - hs + 1, y0 + hh - hs + 1]];
    for (let i = 0; i < corners.length; i++) {
      ctx.fillStyle = st.sel;
      ctx.fillRect(corners[i][0], corners[i][1], hs, hs);
      ctx.strokeStyle = "rgba(0,0,0,.65)";
      ctx.strokeRect(corners[i][0] + 0.5, corners[i][1] + 0.5, hs - 1, hs - 1);
    }
  }

  // slide glyph: FL triangle, plus the slide type / offset when there is room
  const triW = Math.min(hh - 3, 9);
  const hasSlide = !!(n.slide && ww > triW + 6);
  if (hasSlide) {
    const cx = x0 + ww - 4;
    const cy = y0 + hh / 2;
    ctx.beginPath();
    ctx.moveTo(cx - triW, cy - triW * 0.62);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx - triW, cy + triW * 0.62);
    ctx.closePath();
    ctx.fillStyle = st.tri;
    ctx.fill();
    if (ww > 46 && hh >= 9) {
      ctx.font = "8px ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = st.ink;
      ctx.globalAlpha = 0.75;
      const tag = slideTypeOf(n) === "hold" ? "HOLD"
                : slideTypeOf(n) === "smooth" ? "SMTH"
                : (n.slideSemis > 0 ? "+" : "") + (n.slideSemis || 0);
      ctx.fillText(tag, cx - triW - 3, cy + 0.5);
      ctx.globalAlpha = 1;
    }
  }

  // label: clipped to the note so it never spills into neighbours
  if (ww > 28 && hh >= 9) {
    ctx.save();
    path();
    ctx.clip();
    ctx.font = "9px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = st.ink;
    const dLayer = isDrumLayer(layer());
    const dIdx = PITCH_MAX - n.pitch;
    const dName = dLayer && state.drums[dIdx] ? state.drums[dIdx].name : null;
    const name = dName || noteName(n.pitch);
    const label = ww > 62 ? name + " \u00b7 " + Math.round(n.vel) : name;
    const maxX = hasSlide ? x0 + ww - triW - 10 : x0 + ww - 4;
    ctx.fillText(label, x0 + 5, y0 + hh / 2 + 0.5, Math.max(0, maxX - (x0 + 5)));
    ctx.restore();
  }

  ctx.globalAlpha = 1;
}

/* pad name column used when the DRUM layer is the active layer */
function drawDrumGutter(ctx, w, h) {
  const ks = PR.x0, top = PR.gutterTop, rowH = PR.rowH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, ks + 108, h - top);
  ctx.clip();
  ctx.fillStyle = T.v("cvSub2");
  ctx.fillRect(0, top, ks + 108, h - top);
  const first = Math.max(0, Math.floor(state.scrollY / rowH));
  const last = Math.min(numRows() - 1, Math.ceil(state.scrollY / rowH + (h - top) / rowH));
  for (let r = first; r <= last; r++) {
    const pad = r;
    const y = top + r * rowH - state.scrollY;
    const d = state.drums[pad];
    const playing = curveHits[pad] > 0;
    ctx.fillStyle = playing ? T.v("red") : (d && d.muted ? T.v("cvSub2") : T.v("panel2"));
    ctx.fillRect(0, y, ks + 108, rowH - 1);
    ctx.fillStyle = playing ? T.v("red") : T.v("line2");
    ctx.fillRect(0, y + rowH - 1, ks + 108, 1);
    if (d) {
      ctx.font = "bold " + Math.min(9, Math.max(7, rowH - 3)) + "px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = playing ? T.v("black") : T.v("hi");
      ctx.fillText(String(pad + 1).padStart(2, "0") + " " + d.name.slice(0, 12), 6, y + rowH / 2 + 0.5);
      ctx.fillStyle = playing ? T.v("accentLine") : T.v("dim2");
      ctx.textAlign = "right";
      ctx.fillText(d.src === "FILE" ? "WAV" : "SYN", ks + 102, y + rowH / 2 + 0.5);
    } else {
      ctx.fillStyle = T.v("line2");
      ctx.font = "8px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(String(pad + 1).padStart(2, "0"), 6, y + rowH / 2 + 0.5);
    }
  }
  ctx.restore();
  ctx.fillStyle = T.v("line2");
  ctx.fillRect(ks + 108, top, 1, h - top);
  ctx.fillStyle = T.v("cvGutter");
  ctx.fillRect(0, 0, ks + 108, top);
  ctx.fillStyle = T.v("red");
  ctx.font = "8px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("PAD", 6, top / 2);
  ctx.fillStyle = T.v("dim2");
  ctx.textAlign = "right";
  ctx.fillText("SRC", ks + 102, top / 2);
}
const curveHits = {};

function drawRuler(ctx, w) {
  const ks = PR.x0, top = PR.gutterTop;
  ctx.fillStyle = T.v("cvSub2");
  ctx.fillRect(0, 0, w, top);
  ctx.fillStyle = T.v("line");
  ctx.fillRect(0, top - 1, w, 1);

  // loop region
  const lx0 = Math.max(ks, beatsToX(state.loopStart));
  const lx1 = Math.min(w, beatsToX(state.loopEnd));
  if (lx1 > lx0) {
    ctx.fillStyle = "rgba(" + T.v("hot") + ",.14)";
    ctx.fillRect(lx0, 0, lx1 - lx0, top - 1);
    ctx.fillStyle = T.v("red");
    ctx.fillRect(lx0, top - 4, lx1 - lx0, 3);
  }
  // handles
  [[lx0, state.loopStart], [lx1, state.loopEnd]].forEach(function(p, i) {
    if (p[0] < ks - 1 || p[0] > w + 1) return;
    ctx.fillStyle = T.v("red");
    ctx.fillRect(p[0] - (i ? 3 : 0), 0, 3, top - 1);
    ctx.fillStyle = T.v("onInk");
    ctx.fillRect(p[0] - (i ? 2 : 0), top - 10, 1, 6);
  });

  // ticks + bar numbers
  const b0 = Math.floor(state.scrollX), b1 = Math.ceil(state.scrollX + visibleBeats()) + 1;
  ctx.font = "9px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let b = b0; b <= b1; b++) {
    const x = Math.round(beatsToX(b)) + 0.5;
    if (x < ks) continue;
    const isBar = ((b % state.beatsPerBar) + state.beatsPerBar) % state.beatsPerBar === 0;
    if (isBar) {
      ctx.fillStyle = T.v("dim2");
      ctx.fillRect(x, 4, 1, top - 5);
      ctx.font = "bold 9.5px ui-monospace, monospace";
      ctx.fillStyle = T.v("cvBarTxt");
      ctx.fillText(String(Math.floor(b / state.beatsPerBar) + 1), x + 4, 10);
      ctx.fillStyle = T.v("red");
      ctx.fillRect(x, 0, 1, 4);
    } else {
      ctx.fillStyle = T.v("line2");
      ctx.fillRect(x, top - 8, 1, 7);
    }
  }
  // sub-beat ticks when zoomed in
  const pbz = PR.pb * state.zoom;
  if (pbz > 90) {
    for (let b = b0; b <= b1; b += 0.25) {
      const x = Math.round(beatsToX(b)) + 0.5;
      if (x < ks) continue;
      ctx.fillStyle = T.v("cvSub");
      ctx.fillRect(x, top - 4, 1, 3);
    }
  }
  // corner
  ctx.fillStyle = T.v("cvGutter");
  ctx.fillRect(0, 0, ks, top);
  ctx.fillStyle = T.v("cvGutterLine");
  ctx.fillRect(ks - 1, 0, 1, top);
  ctx.fillStyle = T.v("dim3");
  ctx.font = "8px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText("BAR", ks / 2, top / 2 + 0.5);
}

function drawKeyboard(ctx, w, h) {
  const ks = PR.x0, top = PR.gutterTop, rowH = PR.rowH;
  if (isDrumLayer(layer())) { drawDrumGutter(ctx, w, h); return; }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, ks, h - top);
  ctx.clip();

  const firstRow = Math.max(0, Math.floor(state.scrollY / rowH));
  const lastRow = Math.min(numRows() - 1, Math.ceil(state.scrollY / rowH + (h - top) / rowH));
  for (let r = firstRow; r <= lastRow; r++) {
    const p = PITCH_MAX - r;
    const y = top + r * rowH - state.scrollY;
    const black = isBlackPitch(p);
    const hov = (hoverKey === p);
    // White keys span the full gutter; black keys are short insets sitting on
    // the C/right edge so the keyboard reads like a real 88-note keybed.
    if (black) {
      ctx.fillStyle = hov ? T.v("cvKeyHov") : T.v("cvKeyB2");
      ctx.fillRect(0, y, ks - 1, rowH);
      ctx.fillStyle = T.v("black");
      ctx.fillRect(0, y, ks * 0.60, rowH);
      ctx.fillStyle = hov ? T.v("dim2") : T.v("cvKeyB");
      ctx.fillRect(0, y, ks * 0.60, rowH - 1);
      ctx.fillStyle = hov ? T.v("red") : T.v("cvKbEdge");
      ctx.fillRect(0, y + rowH - 1, ks - 1, 1);
    } else {
      ctx.fillStyle = hov ? T.v("cvKeyHov") : T.v("cvKeyW2");
      ctx.fillRect(0, y, ks - 1, rowH);
      ctx.fillStyle = hov ? T.v("white") : T.v("cvKeyW");
      ctx.fillRect(0, y, ks - 1, rowH - 1);
      ctx.fillStyle = hov ? T.v("hiDim") : T.v("dim");
      ctx.fillRect(0, y + rowH - 1, ks - 1, 1);
    }
    // right edge / key separator
    ctx.fillStyle = T.v("cvGrid");
    ctx.fillRect(ks - 1, y, 1, rowH);

    if (p % 12 === 0 && rowH >= 10) {
      ctx.fillStyle = T.v("red");
      ctx.fillRect(0, y, 2, rowH);
      ctx.fillStyle = T.v("black");
      ctx.font = "bold " + Math.min(9, rowH - 2) + "px ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(noteName(p), ks - 5, y + rowH / 2 + 0.5);
    }
  }
  // gutter separator
  ctx.fillStyle = T.v("line2");
  ctx.fillRect(ks - 1, top, 1, h - top);
  ctx.restore();

  // gutter shadow over grid
  const g = ctx.createLinearGradient(ks, 0, ks + 10, 0);
  g.addColorStop(0, shade(T.v("shade"), 0.55));
  g.addColorStop(1, shade(T.v("shade"), 0));
  ctx.fillStyle = g;
  ctx.fillRect(ks, top, 10, h - top);
}

/* ---------- velocity / pan lane ---------- */
const lane = { head: 18, hit: null };

function laneNoteList() {
  return activeNotes().slice().sort(function(a, b) { return a.start - b.start; });
}

function drawLane() {
  const ctx = vctx;
  const w = VW, h = VH;
  const ks = PR.x0, head = lane.head;
  const pbz = PR.pb * state.zoom;
  ctx.fillStyle = T.v("cvBg");
  ctx.fillRect(0, 0, w, h);

  // grid
  const b1 = Math.ceil(state.scrollX + visibleBeats()) + 1;
  for (let b = Math.floor(state.scrollX); b <= b1; b++) {
    const x = Math.round(beatsToX(b)) + 0.5;
    if (x < ks) continue;
    const isBar = ((b % state.beatsPerBar) + state.beatsPerBar) % state.beatsPerBar === 0;
    ctx.fillStyle = isBar ? T.v("cvBarLine") : T.v("cvRowLine");
    ctx.fillRect(x, head, 1, h - head);
  }
  // horizontal guides
  const isPan = state.laneMode === "pan";
  ctx.fillStyle = T.v("line");
  for (let i = 0; i <= 4; i++) {
    const y = head + (h - head) * (i / 4);
    ctx.fillRect(ks, Math.round(y) + 0.5, w - ks, i === 2 && isPan ? 1 : 0);
  }
  if (isPan) {
    ctx.fillStyle = T.v("line2");
    ctx.fillRect(ks, head + (h - head) / 2, w - ks, 1);
  }

  // header strip
  ctx.fillStyle = T.v("cvGutter");
  ctx.fillRect(0, 0, w, head);
  ctx.fillStyle = T.v("cvGutterLine");
  ctx.fillRect(0, head - 1, w, 1);
  ctx.fillStyle = T.v("dim");
  ctx.font = "8px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(isPan ? "PAN" : "VELOCITY", 8, head / 2);
  ctx.fillStyle = T.v("dim3");
  ctx.textAlign = "right";
  ctx.fillText(isPan ? "L --- C --- R" : "0 --- 64 --- 127", ks - 8, head / 2);

  // note context strips
  const notes = laneNoteList();
  ctx.save();
  ctx.beginPath();
  ctx.rect(ks, 0, w - ks, h);
  ctx.clip();

  const allNotes = activeNotes();
  notes.forEach(function(n) {
    const x = beatsToX(n.start);
    const wd = Math.max(2, n.len * pbz);
    if (x + wd < ks || x > w) return;
    const isSel = sel.has(n.id);
    // note body ghost strip in header
    ctx.fillStyle = isSel ? "rgba(" + T.v("hot") + ",.55)" : "rgba(255,255,255,.13)";
    ctx.fillRect(x, head + 1, wd, 4);

    // slide notes have no voice of their own: show them as a dashed link to
    // their target note instead of a velocity stem
    if (n.slide) {
      const host = hostFor(allNotes, n);
      ctx.strokeStyle = host ? T.v("dim") : T.v("line2");
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1;
      const hy = h - 6;
      ctx.beginPath();
      ctx.moveTo(x, head + 6);
      ctx.lineTo(x, hy);
      ctx.stroke();
      if (host) {
        const hx = beatsToX(host.start) + Math.min(6, Math.max(2, host.len * pbz / 2));
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(x, hy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = T.v("hiDim");
        ctx.fillRect(hx - 2, hy - 2, 4, 4);
      }
      ctx.setLineDash([]);
      return;
    }

    const t = isPan ? clamp((n.pan || 0) / 100, -1, 1) : clamp(n.vel / 127, 0, 1);
    const cx = x + 1.5;
    let yTop;
    const usable = h - head - 12;
    if (isPan) {
      const mid = head + 6 + usable / 2;
      yTop = mid - t * (usable / 2);
      // stem from center
      ctx.fillStyle = isSel ? T.v("red") : T.v("line3");
      ctx.fillRect(cx, Math.min(mid, yTop), 1, Math.abs(mid - yTop));
      ctx.fillStyle = isSel ? T.v("red") : T.v("line3");
      ctx.fillRect(cx - 2, yTop - 2, 5, 4);
    } else {
      yTop = head + 6 + usable - t * usable;
      ctx.fillStyle = isSel ? T.v("red") : T.v("line3");
      ctx.fillRect(cx, yTop, 1, head + 6 + usable - yTop);
      // lollipop head
      ctx.fillStyle = isSel ? T.v("red") : T.v("hiDim");
      ctx.fillRect(cx - 2.5, yTop - 1.5, 6, 4);
    }
  });
  ctx.restore();

  // keyboard gutter area
  ctx.fillStyle = T.v("cvGutter");
  ctx.fillRect(0, head, ks, h - head);
  ctx.fillStyle = T.v("cvGutterLine");
  ctx.fillRect(ks - 1, head, 1, h - head);
  // gutter legend
  ctx.font = "8px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = T.v("dim");
  ctx.fillText("DRAG", 8, head + 13);
  ctx.fillStyle = T.v("dim");
  ctx.fillText("↕ EDIT", 8, head + 24);
  ctx.fillStyle = T.v("line2");
  ctx.fillText(isPan ? "CENTER=0" : "0-127", 8, head + 35);

  // playhead
  const ph = state.playing ? currentPlayhead() : state.playhead;
  const px = Math.round(beatsToX(ph)) + 0.5;
  if (px >= ks - 1 && px <= w) {
    ctx.fillStyle = T.v("red");
    ctx.fillRect(px - 0.5, 0, 1.5, h);
  }
}

/* ---------- animation loop ---------- */
let lastFollow = 0, lastPlaybackPaint = 0;
function tick(now) {
  if (window.__uiPerformance) window.__uiPerformance.frame(now);
  // flush any pending undo checkpoint once the pointer is idle
  if (hist.pending !== null && !drag && !window.__slicerEditing && !window.__chipboxEditing) commitHistory();
  // follow playhead
  if (state.playing) {
    const ph = currentPlayhead();
    state.playhead = ph;
    const px = beatsToX(ph);
    const rightEdge = RW - 40;
    if (px > rightEdge) {
      state.scrollX += (px - rightEdge) / (PR.pb * state.zoom) + 0.05;
      clampScroll();
      dirtyLane = true;
    } else if (px < PR.x0 - 4) {
      state.scrollX = Math.max(-0.5, state.scrollX - 1);
      clampScroll();
      dirtyLane = true;
    }
    // In the light profile only the automatic playhead redraw is capped;
    // explicit edits still request their own immediate redraw.
    if (!window.__uiPerformance || !window.__uiPerformance.light || now - lastPlaybackPaint >= (window.__uiPerformance.critical ? 80 : 40)) {
      dirtyRoll = true;
      dirtyLane = true;
      lastPlaybackPaint = now;
    }
  }
  // Keep pending draws while the floating piano roll is closed/minimized, so
  // reopening always paints current project state. Other windows stay live.
  const piano = window.__vwin && window.__vwin.def('piano');
  const visible = !document.hidden && (!piano || (piano.state.open && piano.mode !== 'minimized'));
  if (visible && dirtyRoll) { drawRoll(); dirtyRoll = false; }
  if (visible && dirtyLane) { drawLane(); dirtyLane = false; }
  requestAnimationFrame(tick);
}
