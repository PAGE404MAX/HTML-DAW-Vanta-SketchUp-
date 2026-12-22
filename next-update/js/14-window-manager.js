/* ============================================================================
   js/14-window-manager.js — FL-style magnetic floating window system
   ----------------------------------------------------------------------------
   Every studio window (Playlist, Piano Roll, Channel Rack, Mixer, Track/EQ,
   Vanta Synth, Sampler, FX Rack) becomes a draggable, resizable, edge- and
   window-snapping floating window inside #stage:

     · drag by the title bar, resize from 8 edges/corners
     · magnetic snap to workspace edges and to other windows (guide lines)
     · click-to-focus z-index stacking + viewport clamping
     · instant refit (ResizeObserver + devicePixelRatio canvas reflow)
     · positions / sizes / open-closed persisted in localStorage
     · Options > Reset Window Layout restores the default arrangement
   The left Browser stays a docked panel (toggle only).
   Zero dependencies · relative paths · desktop only.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "vanta-winlayout-v1";
  var stage = document.getElementById("stage");
  if (!stage) return;

  var defs = {}, order = [], savedLayout = null, zTop = 100;
  var snapT = 10;                 /* magnetic threshold, px */
  var saveTimer = 0;
  var mixerDock = null, mixerDockContent = null, dockWasOpen = false;
  // Reuse the actual insert rack (never a duplicate) while the mixer fills the stage.
  function syncMixerDock() {
    var m = defs.mixer, t = defs.trackeq;
    if (!m || !t || !mixerDock) return;
    var want = m.state.open && m.mode === "maximized";
    if (want && !mixerDockContent) {
      mixerDockContent = t.el.querySelector(".vwin-content");
      if (!mixerDockContent) return;
      dockWasOpen = t.state.open;
      if (window.__stopFaceCams) window.__stopFaceCams();
      if (t.state.open) close("trackeq");
      mixerDock.appendChild(mixerDockContent);
      mixerDock.hidden = false;
      m.el.classList.add("mix-docked");
      requestAnimationFrame(function () { if (window.__renderEQ) window.__renderEQ(); });
    } else if (!want && mixerDockContent) {
      if (window.__stopFaceCams) window.__stopFaceCams();
      t.el.insertBefore(mixerDockContent, t.el.querySelector(".vwin-rs"));
      mixerDockContent = null;
      mixerDock.hidden = true;
      m.el.classList.remove("mix-docked");
      var restore = dockWasOpen; dockWasOpen = false;
      if (restore) open("trackeq");
      requestAnimationFrame(function () { if (restore && t.state.open && !mixerDockContent) focus(t); if (window.__renderEQ) window.__renderEQ(); });
    }
  }

  /* ---------------------------------------------------------------- state */
  function loadSaved() {
    if (savedLayout) return savedLayout;
    try { savedLayout = JSON.parse(localStorage.getItem(KEY) || "null") || {}; }
    catch (e) { savedLayout = {}; }
    return savedLayout;
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var out = {};
      for (var i = 0; i < order.length; i++) {
        var d = defs[order[i]], s = d.state;
        out[d.id] = { x: Math.round(s.x), y: Math.round(s.y),
                      w: Math.round(s.w), h: Math.round(s.h), open: !!s.open,
                      mode: d.mode, minimizedFrom: d.minimizedFrom };
      }
      try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {}
    }, 220);
  }
  function stageSize() { return { w: stage.clientWidth || 1200, h: stage.clientHeight || 700 }; }

  function fracRect(fr) {
    var ss = stageSize();
    return { x: Math.round(fr[0] * ss.w), y: Math.round(fr[1] * ss.h),
             w: Math.round(fr[2] * ss.w), h: Math.round(fr[3] * ss.h) };
  }

  function clampState(d, fit) {
    var ss = stageSize(), s = d.state;
    s.w = Math.max(Math.min(d.minW, ss.w), Math.min(s.w, ss.w));
    s.h = Math.max(Math.min(d.minH, ss.h), Math.min(s.h, ss.h));
    /* keep the title bar reachable at all times */
    s.x = Math.max(-s.w + 96, Math.min(s.x, ss.w - 96));
    s.y = Math.max(0, Math.min(s.y, Math.max(0, ss.h - 28)));
    // On a collapsed bar, keep the right-hand restore and close buttons visible.
    if (d.mode === "minimized" && s.x + s.w > ss.w) s.x = Math.max(-s.w + 96, ss.w - s.w);
    /* placement paths (open / register / reset / resize / viewport refit):
       minW can outgrow the stored fraction or saved rect — never let a
       window hang off the right/bottom edge (mixer at default sizes).
       Dragging keeps the looser titlebar-only rule above on purpose. */
    if (fit) {
      if (s.x + s.w > ss.w) s.x = Math.max(-s.w + 96, ss.w - s.w);
      if (s.y + s.h > ss.h) s.y = Math.max(0, ss.h - s.h);
    }
  }
  function applyGeom(d) {
    var el = d.el, r = visualRect(d);
    el.style.left = Math.round(r.x) + "px";
    el.style.top = Math.round(r.y) + "px";
    el.style.width = Math.round(r.w) + "px";
    el.style.height = Math.round(r.h) + "px";
  }

  // The stored rectangle is always the normal (restorable) rectangle.
  // Maximized and collapsed geometry is derived, not written over it.
  function visualRect(d) {
    var s = d.state, ss = stageSize();
    if (d.mode === "maximized") return { x: 0, y: 0, w: ss.w, h: ss.h };
    return { x: s.x, y: s.y, w: s.w, h: d.mode === "minimized" ? 26 : s.h };
  }
  function syncMode(d) {
    var min = d.bar.querySelector(".vwin-min"), max = d.bar.querySelector(".vwin-max");
    var collapsed = d.mode === "minimized", maximized = d.mode === "maximized";
    d.el.classList.toggle("vminimized", collapsed);
    d.el.classList.toggle("vmaximized", maximized);
    min.title = (collapsed ? "Restore " : "Minimize ") + d.title;
    min.setAttribute("aria-label", min.title);
    min.setAttribute("aria-expanded", String(!collapsed));
    max.title = (maximized ? "Restore " : "Maximize ") + d.title;
    max.setAttribute("aria-label", max.title);
    max.setAttribute("aria-pressed", String(maximized));
    max.innerHTML = maximized ? "&#9635;" : "&#9633;";
    applyGeom(d);
    if (d.id === "mixer") syncMixerDock();
  }
  function minimize(d) {
    if (d.mode === "minimized") {
      d.mode = d.minimizedFrom === "maximized" ? "maximized" : "normal";
    } else {
      d.minimizedFrom = d.mode;
      d.mode = "minimized";
      clampState(d);
    }
    if (d.mode === "normal") clampState(d, 1);
    syncMode(d); focus(d); save();
    if (d.mode !== "minimized") requestAnimationFrame(function () { refit(d); });
  }
  function maximize(d) {
    d.mode = d.mode === "maximized" ? "normal" : "maximized";
    if (d.mode === "normal") clampState(d, 1);
    d.minimizedFrom = "normal";
    syncMode(d); focus(d); save();
    requestAnimationFrame(function () { refit(d); });
  }

  /* ------------------------------------------------------------- refits */
  function refit(d) {
    if (!d || !d.state.open || d.mode === "minimized") return;
    try { if (d.refit) d.refit(); } catch (e) {}
  }
  function refitAllOpen() {
    for (var i = 0; i < order.length; i++) refit(defs[order[i]]);
  }
  function scheduleRefit(d) {
    if (!d) return;
    clearTimeout(d.refitTimer);
    d.refitTimer = setTimeout(function () { refit(d); }, 60);
  }

  /* ------------------------------------------------------------ guides */
  var guideV = null, guideH = null;
  function ensureGuides() {
    if (guideV) return;
    guideV = document.createElement("i"); guideV.className = "vwin-guide gv";
    guideH = document.createElement("i"); guideH.className = "vwin-guide gh";
    stage.appendChild(guideV); stage.appendChild(guideH);
  }
  function showGuides(gx, gy) {
    ensureGuides();
    if (gx == null) guideV.style.display = "none";
    else { guideV.style.display = "block"; guideV.style.left = Math.round(gx) + "px"; }
    if (gy == null) guideH.style.display = "none";
    else { guideH.style.display = "block"; guideH.style.top = Math.round(gy) + "px"; }
  }
  function hideGuides() {
    if (guideV) { guideV.style.display = "none"; guideH.style.display = "none"; }
  }

  /* -------------------------------------------------------------- focus */
  function syncToggles() {
    var btns = document.querySelectorAll("#viewToggles button");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i], id = b.dataset.win || b.dataset.view;
      var d = defs[id];
      b.classList.toggle("active", !!(d && d.state.open));
    }
  }
  function focus(d) {
    if (!d) return;
    zTop += 1;
    if (zTop > 199) {                  /* stay under snap guides (250) + dock (300) */
      zTop = 101;
      order.forEach(function (id) { if (defs[id] !== d) defs[id].el.style.zIndex = "100"; });
    }
    d.el.style.zIndex = String(zTop);
    if (d.view) {
      document.body.dataset.view = d.view;
      syncToggles();
    }
  }

  /* ---------------------------------------------------------- open/close */
  function open(id) {
    var d = defs[id];
    if (!d) return;
    if (id === "trackeq" && mixerDockContent) { focus(defs.mixer); mixerDockContent.scrollTop = 0; return; }
    if (!d.state.open) {
      d.state.open = true;
      d.el.classList.add("vopen");
      clampState(d, 1); applyGeom(d);
      focus(d);
      try { if (d.onOpen) d.onOpen(); } catch (e) {}
      /* refit after layout has real sizes */
      requestAnimationFrame(function () { refit(d); });
    } else focus(d);
    if (d.mode === "minimized") minimize(d);
    if (id === "mixer") syncMixerDock();
    syncToggles(); save();
  }
  function close(id) {
    var d = defs[id];
    if (!d || !d.state.open) return;
    d.state.open = false;
    d.el.classList.remove("vopen");
    try { if (d.onClose) d.onClose(); } catch (e) {}
    if (id === "mixer") syncMixerDock();
    syncToggles(); save();
  }
  function set(id, on) { on ? open(id) : close(id); }
  function toggle(id, force) {
    var d = defs[id];
    if (!d) return;
    var next = (force === undefined) ? !d.state.open : !!force;
    set(id, next);
  }
  function isOpen(id) { return !!(defs[id] && defs[id].state.open); }

  /* --------------------------------------------------------------- snap */
  function snapAxis(pos, size, spans, lo, hi) {
    /* spans = [{l,r}] of other windows on this axis.
       Candidates are leading-edge positions; guide = the snapped edge line. */
    var cands = [{ v: lo, g: lo }, { v: hi - size, g: hi }];
    for (var i = 0; i < spans.length; i++) {
      var l = spans[i].l, r = spans[i].r;
      cands.push({ v: l, g: l });          /* left edges align        */
      cands.push({ v: r, g: r });          /* our left touches their right */
      cands.push({ v: l - size, g: l });   /* our right touches their left */
      cands.push({ v: r - size, g: r });   /* right edges align       */
    }
    var best = null, bestD = snapT + 1;
    for (var k = 0; k < cands.length; k++) {
      var dd = Math.abs(pos - cands[k].v);
      if (dd < bestD) { bestD = dd; best = cands[k]; }
    }
    if (best && bestD <= snapT) return { v: best.v, guide: best.g };
    return { v: pos, guide: null };
  }

  function snapMove(d, x, y) {
    var ss = stageSize(), s = d.state;
    var spansX = [], spansY = [];
    for (var i = 0; i < order.length; i++) {
      var o = defs[order[i]];
      if (o === d || !o.state.open) continue;
      var r = visualRect(o);
      spansX.push({ l: r.x, r: r.x + r.w });
      spansY.push({ l: r.y, r: r.y + r.h });
    }
    var sx = snapAxis(x, s.w, spansX, 0, ss.w);
    var sy = snapAxis(y, visualRect(d).h, spansY, 0, ss.h);
    return { x: sx.v, y: sy.v, gx: sx.guide, gy: sy.guide };
  }

  /* -------------------------------------------------------------- drag */
  function startDrag(d, e) {
    if (e.button !== 0 || d.mode === "maximized") return;
    var t = e.target;
    if (t.closest && t.closest("button,select,input,a,textarea,.vwin-x")) return;
    focus(d);
    var s = d.state, sx = e.clientX, sy = e.clientY, ox = s.x, oy = s.y;
    var bar = d.bar;
    try { bar.setPointerCapture(e.pointerId); } catch (err) {}
    var raf = 0, px = e.clientX, py = e.clientY, moved = false;
    function frame() {
      raf = 0;
      var nx = ox + (px - sx), ny = oy + (py - sy);
      var sn = snapMove(d, nx, ny);
      s.x = sn.x; s.y = sn.y;
      clampState(d); applyGeom(d);
      showGuides(sn.gx, sn.gy);
    }
    function mv(ev) {
      px = ev.clientX; py = ev.clientY;
      if (!moved) {
        if (Math.abs(px - sx) + Math.abs(py - sy) > 3) moved = true;
        else return;
      }
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function up() {
      bar.removeEventListener("pointermove", mv);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
      if (raf) { cancelAnimationFrame(raf); raf = 0; frame(); }
      hideGuides(); save();
      scheduleRefit(d);
    }
    bar.addEventListener("pointermove", mv);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
    e.preventDefault();
  }

  /* ----------------------------------------------------------- resize */
  function startResize(d, e, dir) {
    if (e.button !== 0 || d.mode !== "normal") return;
    e.preventDefault(); e.stopPropagation();
    focus(d);
    var s = d.state, sx = e.clientX, sy = e.clientY;
    var o = { x: s.x, y: s.y, w: s.w, h: s.h };
    var ss0 = stageSize();
    var minW = Math.min(d.minW, ss0.w), minH = Math.min(d.minH, ss0.h);
    var handle = e.target;
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
    var raf = 0, px = e.clientX, py = e.clientY;
    function frame() {
      raf = 0;
      var dx = px - sx, dy = py - sy;
      var x = o.x, y = o.y, w = o.w, h = o.h;
      if (dir.indexOf("e") >= 0) w = o.w + dx;
      if (dir.indexOf("s") >= 0) h = o.h + dy;
      if (dir.indexOf("w") >= 0) { w = o.w - dx; x = o.x + dx; }
      if (dir.indexOf("n") >= 0) { h = o.h - dy; y = o.y + dy; }
      /* enforce min sizes against the anchor edge */
      if (w < minW) { if (dir.indexOf("w") >= 0) x = o.x + o.w - minW; w = minW; }
      if (h < minH) { if (dir.indexOf("n") >= 0) y = o.y + o.h - minH; h = minH; }
      /* keep inside the workspace */
      if (x < 0) { w += x; x = 0; }
      if (y < 0) { h += y; y = 0; }
      if (x + w > ss0.w) w = ss0.w - x;
      if (y + h > ss0.h) h = ss0.h - y;
      s.x = x; s.y = y; s.w = Math.max(minW, w); s.h = Math.max(minH, h);
      clampState(d, 1); applyGeom(d);
    }
    function mv(ev) {
      px = ev.clientX; py = ev.clientY;
      if (!raf) { raf = requestAnimationFrame(function () { raf = 0; frame(); scheduleRefit(d); }); }
    }
    function up() {
      handle.removeEventListener("pointermove", mv);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      if (raf) { cancelAnimationFrame(raf); raf = 0; frame(); }
      save(); refit(d);
    }
    handle.addEventListener("pointermove", mv);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  }

  /* ---------------------------------------------------------- register */
  var RS_DIRS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
  function register(def) {
    var el = def.el || document.getElementById(def.id);
    if (!el || defs[def.id]) return null;
    var d = {
      id: def.id, el: el, title: def.title || def.id.toUpperCase(),
      minW: def.minW || 340, minH: def.minH || 160,
      view: def.view || null, frac: def.frac || [0.1, 0.1, 0.6, 0.6],
      openDefault: !!def.openDefault,
      onOpen: def.onOpen || null, onClose: def.onClose || null,
      refit: def.refit || null, state: null, bar: null,
      mode: "normal", minimizedFrom: "normal"
    };

    /* move into the workspace if it lives somewhere else (synth dialog…) */
    if (el.parentNode !== stage) stage.appendChild(el);

    /* Keep the window frame and its resize handles fixed while contents scroll. */
    if (def.scrollContent) {
      var content = document.createElement("div");
      content.className = "vwin-content";
      var pinned = def.pinned ? el.querySelector(def.pinned) : null;
      while (el.firstChild) {
        if (el.firstChild === pinned) break;
        content.appendChild(el.firstChild);
      }
      if (pinned) {
        while (pinned.nextSibling) content.appendChild(pinned.nextSibling);
        el.appendChild(content);
      } else el.appendChild(content);
    }

    /* Title-bar actions use the same live window; no cloned content. */
    var bar = document.createElement("div");
    bar.className = "vwin-bar";
    bar.innerHTML = '<span class="vwin-title"></span>' +
      '<button type="button" class="vwin-min" aria-label="Minimize">&#8722;</button>' +
      '<button type="button" class="vwin-max" aria-label="Maximize">&#9633;</button>' +
      '<button type="button" class="vwin-x" title="Close" aria-label="Close">&#10005;</button>';
    bar.querySelector(".vwin-title").textContent = d.title;
    bar.querySelector(".vwin-x").title = "Close " + d.title;
    bar.querySelector(".vwin-x").setAttribute("aria-label", "Close " + d.title);
    el.insertBefore(bar, el.firstChild);
    d.bar = bar;
    bar.querySelector(".vwin-min").addEventListener("click", function (e) {
      e.stopPropagation(); minimize(d);
    });
    bar.querySelector(".vwin-max").addEventListener("click", function (e) {
      e.stopPropagation(); maximize(d);
    });
    bar.querySelector(".vwin-x").addEventListener("click", function (e) {
      e.stopPropagation(); close(d.id);
    });
    bar.addEventListener("pointerdown", function (e) { startDrag(d, e); });
    // Let native keyboard activation and tabbing work for these buttons;
    // the DAW otherwise reserves Space and Tab for transport/shortcuts.
    bar.addEventListener("keydown", function (e) {
      if (e.target.tagName === "BUTTON" && (e.key === "Tab" || e.key === " ")) e.stopPropagation();
    });

    /* resize handles */
    for (var i = 0; i < RS_DIRS.length; i++) {
      var h = document.createElement("i");
      h.className = "vwin-rs vwin-rs-" + RS_DIRS[i];
      h.dataset.dir = RS_DIRS[i];
      (function (dir) {
        h.addEventListener("pointerdown", function (e) { startResize(d, e, dir); });
      })(RS_DIRS[i]);
      el.appendChild(h);
    }

    /* geometry: saved layout > default fraction */
    var sv = loadSaved()[def.id];
    d.state = sv && isFinite(sv.w)
      ? { x: +sv.x || 0, y: +sv.y || 0, w: +sv.w, h: +sv.h, open: !!sv.open }
      : (function () { var r = fracRect(d.frac); r.open = d.openDefault; return r; })();
    d.mode = sv && (sv.mode === "maximized" || sv.mode === "minimized") ? sv.mode : "normal";
    d.minimizedFrom = sv && sv.minimizedFrom === "maximized" ? "maximized" : "normal";
    clampState(d, d.mode !== "minimized"); syncMode(d);
    el.classList.add("vwin");
    if (d.state.open) el.classList.add("vopen");

    /* focus on any pointerdown inside the window */
    el.addEventListener("pointerdown", function () { focus(d); }, true);

    /* refit on resize (canvas DPR reflow, playlist re-window, …) */
    if (typeof ResizeObserver === "function") {
      var lastW = 0, lastH = 0;
      var ro = new ResizeObserver(function () {
        var r = el.getBoundingClientRect();
        if (Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 2) return;
        lastW = r.width; lastH = r.height;
        scheduleRefit(d);
      });
      ro.observe(el);
    }

    defs[def.id] = d;
    order.push(def.id);
    if (d.state.open) { try { if (d.onOpen) d.onOpen(); } catch (e) {} }
    return d;
  }

  /* ------------------------------------------------------------ reset */
  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    savedLayout = {};
    for (var i = 0; i < order.length; i++) {
      var d = defs[order[i]];
      var r = fracRect(d.frac);
      d.state = { x: r.x, y: r.y, w: r.w, h: r.h, open: d.openDefault };
      d.mode = "normal"; d.minimizedFrom = "normal";
      clampState(d, 1); syncMode(d);
      var shouldOpen = d.state.open;
      d.el.classList.toggle("vopen", shouldOpen);
      if (shouldOpen) { focus(d); try { if (d.onOpen) d.onOpen(); } catch (e) {} }
      else { try { if (d.onClose) d.onClose(); } catch (e) {} }
    }
    syncMixerDock();
    syncToggles(); save();
    requestAnimationFrame(refitAllOpen);
    if (typeof toast === "function") toast("WINDOW LAYOUT RESET");
  }

  /* ------------------------------------------------------- global resize */
  window.addEventListener("resize", function () {
    for (var i = 0; i < order.length; i++) {
      var d = defs[order[i]];
      if (d.mode !== "maximized") clampState(d, d.mode !== "minimized");
      applyGeom(d);
    }
    refitAllOpen();
  });
  // Stage dimensions can change independently of the browser viewport.
  if (typeof ResizeObserver === "function") {
    var stageObserver = new ResizeObserver(function () {
      order.forEach(function (id) {
        var d = defs[id];
        if (d.mode === "maximized") { applyGeom(d); scheduleRefit(d); }
      });
    });
    stageObserver.observe(stage);
  }

  /* ------------------------------------------------------------ api */
  window.__vwin = {
    register: register,
    open: open, close: close, toggle: toggle, set: set, focus: function (id) { focus(defs[id]); },
    isOpen: isOpen, reset: reset, save: save,
    ids: function () { return order.slice(); },
    def: function (id) { return defs[id] || null; },
    rect: function (id) { return defs[id] ? { x: defs[id].state.x, y: defs[id].state.y,
      w: defs[id].state.w, h: defs[id].state.h, open: defs[id].state.open } : null; },
    /* test/debug helper: current snap math without DOM dragging */
    _snapMove: snapMove
  };

  /* ------------------------------------------------- boot (views exist at
     different times: 04 builds playlist/mixer at init, 05 at ready+10ms…) */
  var REQUIRED = ["playlistView", "mixerView", "channelRackView",
                  "rollWrap", "synth", "drumPanel", "fxRack"];
  var tries = 0;
  function ready() {
    for (var i = 0; i < REQUIRED.length; i++) {
      if (!document.getElementById(REQUIRED[i])) return false;
    }
    return !!document.querySelector("#mixerView .mixInserts");
  }
  function boot() {
    if (!ready()) {
      if (++tries > 80) return;            /* ~4s — never hang */
      setTimeout(boot, 50);
      return;
    }
    if (window.__vwinBooted) return;
    window.__vwinBooted = true;
    build();
  }

  function build() {
    /* legacy view-switch artifacts must not offset the workspace */
    stage.style.paddingTop = "0";
    var legacyStrip = document.getElementById("pianoStrip");
    if (legacyStrip) legacyStrip.classList.remove("hidden");

    /* ---- extract sub-panels into their own windows ------------------ */
    var inserts = document.querySelector("#mixerView .mixInserts");
    var eqWin = document.createElement("section");
    eqWin.id = "trackEQView";
    eqWin.innerHTML = "";
    if (inserts) {
      while (inserts.firstChild) eqWin.appendChild(inserts.firstChild);
      inserts.remove();
    }
    stage.appendChild(eqWin);

    var fxRack = document.getElementById("fxRack");
    var fxWin = null;
    if (fxRack && fxRack.parentNode && fxRack.parentNode.id === "synth") {
      fxWin = document.createElement("section");
      fxWin.id = "fxRackView";
      stage.appendChild(fxWin);
      fxWin.appendChild(fxRack);            /* keep #fxRack id + its wiring */
    }

    /* ---- piano roll window: strip + roll + splitter + velocity lane -- */
    var pianoWin = document.createElement("section");
    pianoWin.id = "pianoRollView";
    stage.appendChild(pianoWin);
    ["pianoStrip", "rollWrap", "splitter", "laneWrap", "noteProps"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) pianoWin.appendChild(el);
    });

    /* ---- viewStage is dissolved: re-home its children first, then go --
       (playlist / mixer / channel rack were built inside #viewStage)    */
    var vs = document.getElementById("viewStage");
    if (vs) {
      while (vs.firstChild) stage.appendChild(vs.firstChild);
      vs.remove();
    }

    /* ---- common refits ------------------------------------------------ */
    function refitPlaylist() {
      if (window.__refreshPlaylist) window.__refreshPlaylist();
      if (window.__renderAdvanced) window.__renderAdvanced();
    }
    function refitPiano() {
      if (typeof layoutCanvas === "function") layoutCanvas();
      if (typeof requestDraw === "function") requestDraw();
      if (typeof requestLaneDraw === "function") requestLaneDraw();
    }
    function refitMixer() { if (window.__refreshMixer) window.__refreshMixer(); }
    function refitEQ() { if (window.__renderEQ) window.__renderEQ(); }
    function refitChannel() { if (window.__renderChannelRack) window.__renderChannelRack(); }

    /* ---- register every window --------------------------------------- */
    /* FL-flavoured default arrangement (fraction of the workspace):
       Channel Rack top-left · Mixer top-right · Playlist bottom full width.
       Piano Roll / plugins start closed (open with their shortcuts).        */
    register({ id: "playlist", el: document.getElementById("playlistView"),
      title: "PLAYLIST", view: "playlist", minW: 640, minH: 300,
      frac: [0.015, 0.33, 0.97, 0.64], openDefault: true, refit: refitPlaylist });
    register({ id: "channel", el: document.getElementById("channelRackView"),
      title: "CHANNEL RACK", view: "channel", minW: 560, minH: 200,
      frac: [0.015, 0.02, 0.44, 0.28], openDefault: true, refit: refitChannel });
    register({ id: "mixer", el: document.getElementById("mixerView"),
      title: "MIXER", view: "mixer", minW: 560, minH: 240,
      frac: [0.64, 0.02, 0.345, 0.29], openDefault: true, refit: refitMixer });
    register({ id: "trackeq", el: eqWin,
      title: "TRACK · EQ · INSERTS", minW: 250, minH: 340, scrollContent: true,
      frac: [0.70, 0.34, 0.28, 0.62], openDefault: false, refit: refitEQ });
    register({ id: "piano", el: pianoWin,
      title: "PIANO ROLL", view: "piano", minW: 560, minH: 260,
      frac: [0.24, 0.10, 0.62, 0.55], openDefault: false, refit: refitPiano,
      onOpen: refitPiano });
    register({ id: "synth", el: document.getElementById("synth"),
      title: "VANTA SYNTH", minW: 720, minH: 340, scrollContent: true, pinned: "#synthHead",
      frac: [0.14, 0.06, 0.70, 0.64], openDefault: false,
      onOpen: function () {
        state.synthOpen = true;
        if (typeof closeMenu === "function") closeMenu();
        if (typeof syncPatchUI === "function") syncPatchUI();
      },
      onClose: function () {
        state.synthOpen = false;
        if (typeof closeMenu === "function") closeMenu();
      } });
    register({ id: "drum", el: document.getElementById("drumPanel"),
      title: "SAMPLER · DRUMS", minW: 560, minH: 300,
      frac: [0.20, 0.14, 0.60, 0.68], openDefault: false,
      onOpen: function () {
        state.drumOpen = true;
        if (typeof ensureDrumLayerSafe === "function") ensureDrumLayerSafe(true);
        // PAT plays the active layer; focus the rack so its steps are audible.
        if (state.transportMode === "pattern" && typeof setLayer === "function") setLayer(drumLayerIndex());
        if (typeof renderDrumPanel === "function") renderDrumPanel();
      },
      onClose: function () {
        state.drumOpen = false;
        if (typeof closeSampleBrowser === "function") closeSampleBrowser();
      } });
    if (fxWin) {
      register({ id: "fx", el: fxWin,
        title: "FX RACK · VITAL-STYLE 6-UNIT CHAIN", minW: 460, minH: 260, scrollContent: true,
        frac: [0.30, 0.20, 0.55, 0.60], openDefault: false });
    }

    mixerDock = document.createElement("aside");
    mixerDock.id = "mixDock";
    mixerDock.setAttribute("aria-label", "Mixer effects and master EQ");
    mixerDock.hidden = true;
    document.querySelector("#mixerView .mixLayout").appendChild(mixerDock);
    syncMixerDock();

    /* ---- view toggles / setView all route through the manager --------- */
    document.querySelectorAll("#viewToggles button").forEach(function (b) {
      var id = b.dataset.win || b.dataset.view;
      b.addEventListener("click", function () { open(id); });   /* FL: focus, never close */
    });
    window.__setAppView = function (v) {
      var map = { piano: "piano", playlist: "playlist", mixer: "mixer", channel: "channel" };
      if (map[v]) open(map[v]);
    };

    /* mixer header button opens the floating Track / EQ / Inserts window */
    var teBtn = document.getElementById("btnTrackEq");
    if (teBtn) teBtn.addEventListener("click", function () { if (mixerDockContent) { mixerDockContent.scrollTop = 0; focus(defs.mixer); } else toggle("trackeq"); });

    /* first paint: open windows then focus the Channel Rack (FL does this) */
    if (isOpen("playlist")) requestAnimationFrame(refitPlaylist);
    if (isOpen("channel")) requestAnimationFrame(refitChannel);
    if (isOpen("mixer")) requestAnimationFrame(refitMixer);
    focus(defs.channel && defs.channel.state.open ? defs.channel :
          (defs.playlist || defs.channel));
    syncToggles();

    if (typeof toast === "function") toast("WINDOWS READY · DRAG TITLE BARS · OPTIONS > RESET LAYOUT");
  }

  /* ---- fullscreen: the APP decides (F11 · Alt+Enter), ChromeOS-aware ---- */
  var fsDocEl = document.documentElement;
  var isCrOS = /CrOS/.test(navigator.userAgent) ||
    (navigator.userAgentData && navigator.userAgentData.platform === "Chrome OS");
  function toggleAppFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      var ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) { try { ex.call(document); } catch (err) {} }
      return;
    }
    var rq = fsDocEl.requestFullscreen || fsDocEl.webkitRequestFullscreen;
    if (!rq) { if (typeof toast === "function") toast("FULLSCREEN NOT SUPPORTED HERE"); return; }
    try {
      /* navigationUI:"hide" — ChromeOS otherwise pins its own exit pill */
      var p = rq.call(fsDocEl, { navigationUI: "hide" });
      if (p && typeof p.catch === "function") p.catch(function () {
        if (typeof toast === "function") toast("FULLSCREEN BLOCKED BY BROWSER");
      });
    } catch (err2) {
      if (typeof toast === "function") toast("FULLSCREEN BLOCKED BY BROWSER");
    }
  }
  document.addEventListener("keydown", function (e) {
    if (e.repeat) return; /* a held F11 must not rapid-toggle */
    var isF11 = e.code === "F11" || e.key === "F11";
    var isAltEnter = e.altKey && !e.ctrlKey && !e.metaKey &&
      (e.code === "Enter" || e.key === "Enter");
    if (!isF11 && !isAltEnter) return;
    /* take the key from the browser: ChromeOS/Chrome would otherwise flip
       chrome-level fullscreen behind the app's back — the app decides */
    e.preventDefault();
    e.stopPropagation();
    toggleAppFullscreen();
  }, true);
  function fsSync() {
    if (typeof toast !== "function") return;
    var on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    toast(on
      ? (isCrOS ? "FULLSCREEN ON · CHROMEOS · F11 OR ESC TO EXIT"
                : "FULLSCREEN ON · ESC OR F11 TO EXIT")
      : "FULLSCREEN OFF");
  }
  document.addEventListener("fullscreenchange", fsSync);
  document.addEventListener("webkitfullscreenchange", fsSync);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  /* views are created asynchronously by 04/05 — keep polling briefly */
  setTimeout(boot, 60); setTimeout(boot, 250); setTimeout(boot, 600);
})();
