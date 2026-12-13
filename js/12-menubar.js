/* 12-menubar.js — FL-style desktop chrome:
   · File / Edit / Add / Patterns / View / Options / Tools / Help menu bar
   · Hint bar (mirrors the hovered control's title, FL-style)
   · Playback scrubber in the toolbar (drag to seek)
   · Tempo LCD drag-to-change on #bpm
   Zero deps, desktop-only, no added lag: menus build once, the hint bar is a
   single mouseover listener, the scrubber only writes when the playhead moves. */
(function () {
  "use strict";

  function click(id) { var x = document.getElementById(id); if (x) x.click(); }
  function run(cmd) { if (typeof runCmd === "function") runCmd(cmd); }
  function setView(v) { if (window.__setAppView) window.__setAppView(v); }
  function armPattern() {
    if (document.body.dataset.view !== "playlist") setView("playlist");
    window.__plArmed = { type: "pattern", layer: state.active };
    if (window.__renderPlPicker) window.__renderPlPicker();
    toast("ARMED · " + ((state.layers[state.active] || {}).name || "PATTERN") + " → CLICK GRID");
  }

  var MENUS = {
    FILE: [
      ["New project / sequence", function () { click("btnNew"); }],
      ["Load JSON…", function () { click("btnLoad"); }],
      ["Save JSON", function () { click("btnSave"); }],
      ["Import MIDI…", function () { click("btnMidi"); }],
      ["-"],
      ["Export WAV…", function () { click("btnWav"); }],
      ["-"],
      ["Help / Shortcuts", function () { click("btnHelp"); }]
    ],
    EDIT: [
      ["Undo (Ctrl+Z)", function () { click("btnUndo"); }],
      ["Redo (Ctrl+Y)", function () { click("btnRedo"); }],
      ["-"],
      ["Copy (Ctrl+C)", function () { click("btnCopy"); }],
      ["Paste (Ctrl+V)", function () { click("btnPaste"); }],
      ["-"],
      ["Select All (Ctrl+A)", function () { run("selall"); }],
      ["Duplicate (Ctrl+D)", function () { run("dupe"); }]
    ],
    ADD: [
      ["Add Layer", function () { if (typeof addLayer === "function") addLayer(); }],
      ["Pattern Clip — arm picker", armPattern],
      ["Audio Clip…", function () {
        setView("playlist");
        var f = document.querySelector(".advAudioFile");
        if (f) f.click();
      }],
      ["Automation · Master Level", function () {
        setView("playlist");
        if (window.__addAutomationClip) window.__addAutomationClip("mixerVol", 0, "MASTER LEVEL", null);
      }],
      ["Automation · Filter Cutoff", function () {
        setView("playlist");
        if (window.__addAutomationClip) window.__addAutomationClip("filter", -1, "FILTER CUTOFF", null);
      }]
    ],
    PATTERNS: [
      ["Quantize", function () { run("quantize"); }],
      ["Legato", function () { run("legato"); }],
      ["Arpeggiate / Chop", function () { run("chop"); }],
      ["Arp Up", function () { run("arpup"); }],
      ["Arp Down", function () { run("arpdn"); }],
      ["Staccato", function () { run("staccato"); }],
      ["Humanize", function () { run("humanize"); }],
      ["Randomize", function () { run("randomize"); }],
      ["Strum / Chord", function () { run("chord"); }],
      ["-"],
      ["Flip Vertical", function () { run("flipv"); }],
      ["Flip Horizontal", function () { run("fliph"); }],
      ["-"],
      ["Up Semitone", function () { run("up1"); }],
      ["Down Semitone", function () { run("dn1"); }],
      ["Up Octave", function () { run("up12"); }],
      ["Down Octave", function () { run("dn12"); }]
    ],
    VIEW: [
      ["Piano Roll", function () { setView("piano"); }],
      ["Channel Rack", function () { setView("channel"); }],
      ["Playlist", function () { setView("playlist"); }],
      ["Mixer", function () { setView("mixer"); }],
      ["Browser", function () { click("btnBrowser"); }],
      ["-"],
      ["Zoom In", function () { click("zoomIn"); }],
      ["Zoom Out", function () { click("zoomOut"); }],
      ["Fit Zoom", function () { click("zoomReset"); }],
      ["Visualizer mode (V)", function () { click("visMode"); }]
    ],
    OPTIONS: null,   /* filled from THEMES below */
    TOOLS: "__MAIN__",  /* opens the existing #mainMenu (LEVEL / LAYER, piano tools, themes…) */
    HELP: [
      ["Shortcuts / Help", function () { click("btnHelp"); }]
    ]
  };

  /* Options = the 10 Vanta themes with their 1–0 keycaps + quick toggles */
  MENUS.OPTIONS = (function () {
    var items = [];
    if (typeof THEMES !== "undefined" && Array.isArray(THEMES)) {
      THEMES.forEach(function (t, i) {
        items.push([t.name + "  [" + (i === 9 ? 0 : i + 1) + "]", function () {
          if (typeof applyTheme === "function") applyTheme(t.id);
        }]);
      });
    }
    items.push(["-"]);
    items.push(["Typing keyboard to piano", function () { click("btnKeys"); }]);
    items.push(["Metronome", function () { click("btnMetro"); }]);
    return items;
  })();

  /* ---------------- menu bar ---------------- */
  function buildMenuBar() {
    var tb = document.getElementById("toolbar");
    if (!tb || document.getElementById("menuBar")) return;

    var row = document.createElement("div");
    row.id = "tbMenus";
    var mb = document.createElement("div");
    mb.id = "menuBar";
    var hint = document.createElement("span");
    hint.id = "hintBar";
    hint.textContent = "READY";

    var panel = document.createElement("div");
    panel.className = "flMenu hidden";
    panel.id = "menuPanel";
    var openName = null;

    function closePanel() {
      panel.classList.add("hidden");
      openName = null;
      mb.querySelectorAll("button").forEach(function (b) { b.classList.remove("on"); });
    }
    window.__closeMenuPanel = closePanel;

    function openMain(anchor) {
      /* reuse the legacy #mainMenu built by 04 (LEVEL / LAYER lives in it) */
      var m = document.getElementById("mainMenu");
      if (!m) return;
      var wasHidden = m.classList.contains("hidden");
      if (!wasHidden) { m.classList.add("hidden"); openName = null; return; }
      document.body.appendChild(m);
      m.classList.remove("hidden");
      m.style.position = "fixed";
      m.style.zIndex = "1600";
      m.style.left = "auto";
      m.style.right = "auto";
      m.style.maxHeight = "calc(100dvh - 80px)";
      m.style.maxWidth = "min(320px, calc(100vw - 16px))";
      m.style.overflowY = "auto";
      var r = anchor.getBoundingClientRect();
      m.style.top = (r.bottom + 4) + "px";
      m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 240)) + "px";
      openName = "TOOLS";
    }

    function openPanel(name, anchor) {
      var items = MENUS[name];
      if (!items || items === "__MAIN__") return;
      panel.innerHTML = "";
      items.forEach(function (it) {
        if (it[0] === "-") {
          var d = document.createElement("div");
          d.className = "mdiv";
          panel.appendChild(d);
          return;
        }
        var mi = document.createElement("div");
        mi.className = "mi";
        mi.textContent = it[0];
        mi.addEventListener("click", function () {
          closePanel();
          try { it[1](); } catch (err) { console.error(err); }
        });
        panel.appendChild(mi);
      });
      document.body.appendChild(panel);
      panel.classList.remove("hidden");
      var r = anchor.getBoundingClientRect();
      panel.style.position = "fixed";
      panel.style.zIndex = "1600";
      panel.style.top = (r.bottom + 4) + "px";
      panel.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 260)) + "px";
      openName = name;
    }

    Object.keys(MENUS).forEach(function (name) {
      var b = document.createElement("button");
      b.textContent = name;
      b.title = name + " menu";
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var legacy = document.getElementById("mainMenu");
        if (legacy && !legacy.classList.contains("hidden")) legacy.classList.add("hidden");
        if (openName === name) { closePanel(); return; }
        closePanel();
        b.classList.add("on");
        if (name === "TOOLS") { openMain(b); return; }
        openPanel(name, b);
      });
      mb.appendChild(b);
    });

    row.appendChild(mb);
    row.appendChild(hint);
    tb.insertBefore(row, tb.firstChild);
    /* FL two-row layout: row 1 also hosts the transport status and the
       Shortcut / Window panel (5 view toggles + BROWSER) to the right of the
       live Hint Bar, exactly like the toolbar's right-hand icon cluster. */
    var stat = document.getElementById("trModeStat");
    if (stat) row.insertBefore(stat, hint);
    var vt = document.getElementById("viewToggles");
    if (vt) row.appendChild(vt);
    var bb = document.getElementById("btnBrowser");
    if (bb) row.appendChild(bb);

    /* the legacy TOOLS / MENU button is superseded by the menu bar */
    var old = document.getElementById("menuOpen");
    if (old) old.style.display = "none";

    document.addEventListener("click", function (e) {
      if (panel.contains(e.target)) return;
      if (e.target.closest && e.target.closest("#menuBar")) return;
      closePanel();
      var legacy = document.getElementById("mainMenu");
      if (legacy && !legacy.classList.contains("hidden") &&
          !(e.target.closest && e.target.closest("#mainMenu"))) {
        legacy.classList.add("hidden");
      }
    });
    window.addEventListener("resize", closePanel);

    /* ---------------- hint bar ---------------- */
    document.addEventListener("mouseover", function (e) {
      var el = e.target && e.target.closest ? e.target.closest("[title]") : null;
      if (!el) return;
      var t = (el.getAttribute("title") || "").replace(/\s+/g, " ").trim();
      if (t) hint.textContent = t.slice(0, 160);
    }, { passive: true });
  }

  /* ---------------- playback scrubber ---------------- */
  function buildScrubber() {
    if (document.getElementById("scrubBar")) return;
    var host = document.getElementById("timePanel") ||
               document.getElementById("coreBar") ||
               document.querySelector("#toolbar .tb-row");
    if (!host) return;
    var scrub = document.createElement("div");
    scrub.id = "scrubBar";
    scrub.title = "Playback scrubber — drag to seek";
    var pos = document.createElement("i");
    pos.id = "scrubPos";
    scrub.appendChild(pos);
    host.appendChild(scrub);

    var lastPct = -1;
    setInterval(function () {
      var total = (typeof totalBeats === "function") ? Math.max(1, totalBeats()) : 64;
      var b = state.playing && typeof currentPlayhead === "function" ? currentPlayhead() : state.playhead;
      var pct = Math.max(0, Math.min(1, b / total));
      if (Math.abs(pct - lastPct) < 0.0005) return;
      lastPct = pct;
      pos.style.left = (pct * 100) + "%";
      var ro = document.getElementById("timeReadout");
      if (ro) {
        var bb = Math.max(0, b);
        var bar = Math.floor(bb / 4) + 1;
        var beat = Math.floor(bb % 4) + 1;
        var tick = Math.floor((bb - Math.floor(bb)) * 1000);
        ro.textContent = String(bar).padStart(3, "0") + ":" +
                         String(beat).padStart(2, "0") + ":" +
                         String(tick).padStart(3, "0");
      }
    }, 90);

    scrub.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      var was = state.playing;
      if (was && typeof stopPlay === "function") stopPlay();
      var r = scrub.getBoundingClientRect();
      var total = (typeof totalBeats === "function") ? Math.max(1, totalBeats()) : 64;
      var seek = function (ev) {
        var pct = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
        state.playhead = pct * total;
        lastPct = -1;
        if (typeof requestDraw === "function") requestDraw();
      };
      seek(e);
      var mv = function (ev) { seek(ev); };
      var up = function () {
        window.removeEventListener("pointermove", mv);
        window.removeEventListener("pointerup", up);
        if (was && typeof startPlay === "function") startPlay(state.playhead, false);
      };
      window.addEventListener("pointermove", mv);
      window.addEventListener("pointerup", up);
    });
  }

  /* ---------------- tempo LCD drag ---------------- */
  function bindTempoLcd() {
    var bpm = document.getElementById("bpm");
    if (!bpm || bpm.__lcdBound) return;
    bpm.__lcdBound = true;
    if (!bpm.title) bpm.title = "Tempo — drag vertically to scrub, or type 60–220";
    bpm.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      var sy = e.clientY, start = +bpm.value || 128, moved = false;
      var mv = function (ev) {
        if (!moved && Math.abs(ev.clientY - sy) > 3) moved = true;
        if (!moved) return;
        var step = ev.shiftKey ? 0.2 : 1;
        var v = Math.max(60, Math.min(220, Math.round(start + (sy - ev.clientY) * step)));
        if (+bpm.value !== v) {
          bpm.value = String(v);
          bpm.dispatchEvent(new Event("input", { bubbles: true }));
          bpm.dispatchEvent(new Event("change", { bubbles: true }));
        }
      };
      var up = function () {
        window.removeEventListener("pointermove", mv);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", mv);
      window.addEventListener("pointerup", up);
    });
  }

  /* ---------------- Time Panel (bar:beat:tick LCD + scrubber) ------------- */
  function buildTimePanel() {
    var core = document.getElementById("coreBar");
    if (!core || document.getElementById("timePanel")) return;
    var tp = document.createElement("div");
    tp.id = "timePanel";
    tp.title = "Song position — bar:beat:tick · drag the scrubber to seek";
    var ro = document.createElement("span");
    ro.id = "timeReadout";
    ro.textContent = "001:01:000";
    tp.appendChild(ro);
    var anchor = document.getElementById("layerBox");
    if (anchor) core.insertBefore(tp, anchor);
    else core.appendChild(tp);
  }

  /* ---------------- Record (FL transport round red button) ---------------- */
  function bindRecord() {
    var core = document.getElementById("coreBar");
    if (!core || document.getElementById("btnRec")) return;
    var rec = document.createElement("button");
    rec.id = "btnRec";
    rec.title = "Record arm — while the transport plays, type on the BandLab keyboard (A S D F…) or click the flBar keys to record notes into the active layer";
    rec.innerHTML = "\u25cf";
    var stop = document.getElementById("btnStop");
    if (stop && stop.parentNode === core) core.insertBefore(rec, stop.nextSibling);
    else core.appendChild(rec);

    var armed = false, pend = null;
    rec.addEventListener("click", function () {
      armed = !armed;
      rec.classList.toggle("on", armed);
      if (!armed) pend = null;
      if (typeof toast === "function") {
        toast(armed ? "RECORD ARMED \u00b7 PLAY + TYPE TO RECORD INTO THE ACTIVE LAYER"
                    : "RECORD OFF");
      }
    });

    /* note-on/off hooks installed by 02-interaction (flNoteOn / flNoteOff) */
    window.__recNote = function (pitch) {
      if (!armed || !state.playing) return;
      var L = state.layers[state.active];
      if (!L) return;
      var ph = Math.max(0, Math.min(63.75,
        (typeof currentPlayhead === "function") ? currentPlayhead() : state.playhead));
      var note = makeNote(pitch, ph, Math.max(state.snap || 0.25, 0.25), 100,
        { color: state.noteColor });
      L.notes.push(note);
      pend = note;
      if (typeof requestDraw === "function") requestDraw();
    };
    window.__recOff = function (pitch) {
      if (!pend || pend.pitch !== pitch) return;
      var ph = (typeof currentPlayhead === "function") ? currentPlayhead() : state.playhead;
      var len = ph - pend.start;
      if (len > 0.1 && len <= 16) {
        pend.len = len;
        if (typeof requestDraw === "function") requestDraw();
      }
      pend = null;
    };
  }

  function init() {
    buildMenuBar();
    buildTimePanel();
    buildScrubber();
    bindTempoLcd();
    bindRecord();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
