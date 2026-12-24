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
      ["Copy Song Data", function () {
        if (window.__songData) __songData.copy().catch(function (e) { toast("EXPORT FAILED · " + e.message); });
      }],
      ["Paste Song Data…", function () { if (window.__songData) __songData.paste(); }],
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
      ["Chord Generator…", function () { if (window.__chordGenerator) window.__chordGenerator.open(); }, null, "chordgen"],
      ["-"],
      ["Flip Vertical", function () { run("flipv"); }],
      ["Flip Horizontal", function () { run("fliph"); }],
      ["-"],
      ["Up Semitone", function () { run("up1"); }],
      ["Down Semitone", function () { run("dn1"); }],
      ["Up Octave", function () { run("up12"); }],
      ["Down Octave", function () { run("dn12"); }],
      ["-"],
      ["New Pattern", function () { if (typeof addPattern === "function") addPattern(); }],
      ["Duplicate Pattern", function () { if (typeof duplicatePattern === "function") duplicatePattern(); }]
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
      ["Visualizer mode (V)", function () { click("visMode"); }],
      ["Master Visualizer…", function () { if (window.__openMasterVisualizer) window.__openMasterVisualizer(); }, null, "mastervis"]
    ],
    OPTIONS: null,   /* filled from THEMES below */
    TOOLS: "__MAIN__",  /* opens the existing #mainMenu (LEVEL / LAYER, piano tools, themes…) */
    HELP: [
      ["Shortcuts / Help", function () { click("btnHelp"); }]
    ]
  };

  if (!window.__isDebugCopy) {
    MENUS.HELP.push(["Test imported synth (lite)", function () {
      var dialog = document.getElementById("importSynthStatus");
      if (!dialog) return;
      var help = document.querySelector('#menuBar button[title="HELP menu"]');
      if (help) help.focus();
      if (!dialog.open) dialog.showModal();
    }, null, "import-synth-status"]);
    MENUS.HELP.push(["Open previous version", function () {
      if (confirm("Open the previous Vanta? Save your current project as JSON or Song Data first. Each version keeps separate browser storage.")) {
        location.href = "../legacy.html";
      }
    }, null, "previous-version"]);
    MENUS.HELP.push(["Open earlier preview data", function () {
      if (confirm("Open the earlier preview's saved data? Save this project first. The two versions use separate browser storage.")) {
        location.href = "?preview-data=1";
      }
    }, null, "earlier-preview"]);
    if (new URLSearchParams(location.search).get("preview-data") === "1") {
      MENUS.HELP.push(["Return to current Vanta", function () { location.href = "./"; }]);
    }
  }

  /* Options = the 10 Vanta themes with their 1–0 keycaps + quick toggles */
  MENUS.OPTIONS = (function () {
    var items = [];
    if (!window.__isDebugCopy) {
      items.push(["Open Vanta Debug Fix", function () { if (window.__openDebugLab) window.__openDebugLab(); }]);
      items.push(["Audio diagnostic…", function () { if (window.__audioDiagnostics) window.__audioDiagnostics.open(); }]);
      items.push(["-"]);
    }
    if (typeof THEMES !== "undefined" && Array.isArray(THEMES)) {
      THEMES.forEach(function (t, i) {
        items.push([t.name + "  [" + (i === 9 ? 0 : i + 1) + "]", function () {
          if (typeof applyTheme === "function") applyTheme(t.id);
        }]);
      });
    }
    items.push(["-"]);
    items.push(["UI performance · Auto", function () {
      var p = window.__uiPerformance;
      var level = p && p.critical ? "LIGHT+" : p && p.light ? "LIGHT" : "NORMAL";
      toast("UI PERFORMANCE · " + level + " · " + (p && p.startup === "complete" ? "STARTUP CHECK COMPLETE" : "AUTO"));
    }]);
    items.push(["Low-CPU synth drive · live only", function () {
      window.__lowCpuSynthDrive = !window.__lowCpuSynthDrive;
      toast(window.__lowCpuSynthDrive ? "LOW-CPU SYNTH DRIVE ON · NEXT NOTES" : "LOW-CPU SYNTH DRIVE OFF · NEXT NOTES");
    }, function () { return !!window.__lowCpuSynthDrive; }]);
    items.push(["Typing keyboard to piano", function () { click("btnKeys"); }]);
    items.push(["Metronome", function () { click("btnMetro"); }]);
    items.push(["-"]);
    items.push(["Reset Window Layout", function () {
      if (window.__vwin) window.__vwin.reset();
      else toast("WINDOWS NOT READY");
    }]);
    return items;
  })();

  /* ---------------- menu bar ---------------- */
  function buildMenuBar() {
    var tb = document.getElementById("toolbar");
    if (!tb || document.getElementById("menuBar")) return;
    var importStatus = document.getElementById("importSynthStatus");
    if (importStatus) {
      // Keep DAW shortcuts and keyboard notes from firing behind the modal.
      importStatus.addEventListener("keydown", function (event) { event.stopPropagation(); });
      importStatus.addEventListener("keyup", function (event) { event.stopPropagation(); });
    }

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
    // Let Tab navigate focusable menu items instead of triggering DAW shortcuts.
    panel.addEventListener("keydown", function (event) { if (event.key === "Tab") event.stopPropagation(); });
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
        if (it[3] === "chordgen" || it[3] === "mastervis" || it[3] === "import-synth-status") {
          mi.tabIndex = 0; mi.setAttribute("role", "button"); mi.dataset.menuAction = it[3];
          mi.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); anchor.focus(); mi.click(); }
            else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePanel(); anchor.focus(); }
          });
        }
        if (it[2]) {
          mi.tabIndex = 0;
          mi.setAttribute("role", "checkbox");
          mi.setAttribute("aria-checked", it[2]() ? "true" : "false");
          mi.textContent += it[2]() ? " · ON" : " · OFF";
          mi.title = it[3] === "preview" ? "Switch between the current site and the unfinished update. Save your project first." : "Reduces synth drive oversampling for new live notes. May change sound; WAV export remains full quality.";
          mi.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); mi.click(); anchor.focus(); }
            else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePanel(); anchor.focus(); }
          });
        }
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
        if ((name === "OPTIONS" || name === "HELP") && e.detail === 0) {
          var option = panel.querySelector('[role="checkbox"]');
          if (option) option.focus();
        }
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
      // Stopping changes the PLAY/PAUSE button width and can move this bar.
      // Measure before stopping so the initial seek matches the mouse click.
      var r = scrub.getBoundingClientRect();
      var was = state.playing;
      if (was && typeof stopPlay === "function") stopPlay();
      var total = (typeof totalBeats === "function") ? Math.max(1, totalBeats()) : 64;
      var seek = function (ev) {
        var pct = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
        state.playhead = pct * total;
        lastPct = -1;
        if (typeof requestDraw === "function") requestDraw();
      };
      seek(e);
      // Subsequent drag positions should follow the bar's new on-screen location.
      r = scrub.getBoundingClientRect();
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
      var ph = Math.max(0,
        (typeof currentPlayhead === "function") ? currentPlayhead() : state.playhead);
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

  /* ---------------- FL pattern selector (coreBar module) -------------- */
  function drumPatterns() {
    return (state.drumSong && state.drumSong.patterns) || [];
  }
  function updatePatternPanel() {
    var p = document.getElementById("patternPanel");
    if (!p) return;
    var ds = drumPatterns();
    var cur = (state.drumSong && state.drumSong.current) || 0;
    var idx = ds.length ? Math.min(ds.length, Math.max(1, cur + 1)) : 1;
    p.innerHTML = '<span class="parrow" data-dir="-1" title="Previous pattern">&#9664;</span>' +
      '<span>PATTERN</span><span class="pnum">' + idx + '</span>' +
      '<span>/ ' + Math.max(1, ds.length) + '</span>' +
      '<span class="parrow" data-dir="1" title="Next pattern">&#9654;</span>' +
      '<span class="parrow" data-clone="1" title="Duplicate pattern">+</span>';
  }
  function buildPatternPanel() {
    var core = document.getElementById("coreBar");
    if (!core || document.getElementById("patternPanel")) return;
    var p = document.createElement("div");
    p.id = "patternPanel";
    p.title = "Pattern selector — ◀ ▶ switch · + duplicate (Channel Rack patterns)";
    var anchor = document.getElementById("layerBox");
    if (anchor) core.insertBefore(p, anchor);
    else core.appendChild(p);
    p.addEventListener("click", function (e) {
      var t = e.target.closest("[data-dir],[data-clone]");
      if (!t) return;
      e.stopPropagation();
      if (t.dataset.clone != null) {
        if (typeof duplicatePattern === "function") duplicatePattern();
        updatePatternPanel();
        return;
      }
      var ds = drumPatterns();
      if (!ds.length) return;
      var cur = (state.drumSong && state.drumSong.current) || 0;
      var next = (cur + (+t.dataset.dir) + ds.length) % ds.length;
      if (typeof selectPattern === "function") selectPattern(next);
      else state.drumSong.current = next;
      updatePatternPanel();
      toast("PATTERN " + (next + 1) + " / " + ds.length);
    });
    updatePatternPanel();
    setInterval(updatePatternPanel, 600);
  }

  /* ---------------- FL-inspired toolbar racks ----------------------------
     Move the existing controls rather than cloning them: their handlers,
     keyboard shortcuts, state and menus remain the original DAW controls. */
  var toolbarLayoutTries = 0;
  function buildToolbarModules() {
    var core = document.getElementById("coreBar");
    var tbm = document.getElementById("tbMenus");
    var g = function (id) { return document.getElementById(id); };
    if (!core || !tbm || core.dataset.mods) return;
    // 09 creates these asynchronously; wait until they can all be placed once.
    if ((!g("btnUndo") || !g("btnRedo") || !g("btnBrowser")) && ++toolbarLayoutTries < 100) {
      setTimeout(buildToolbarModules, 30); return;
    }
    core.dataset.mods = "1";
    var toolbar = g("toolbar");
    function box(id, label) {
      var el = document.createElement("div"); el.id = id;
      if (label) el.setAttribute("aria-label", label);
      return el;
    }
    function move(id, parent) { var el = g(id); if (el) parent.appendChild(el); return el; }
    function caption(text) { var el = document.createElement("span"); el.className = "flRackLabel"; el.textContent = text; return el; }

    var deck = box("flToolbarDeck", "Main toolbar");
    toolbar.insertBefore(deck, core);
    deck.appendChild(tbm);
    var info = box("flHintRow", "Project and control hints");
    move("brandTitle", info); move("trModeStat", info); move("hintBar", info);
    tbm.appendChild(info);
    var racks = box("flToolbarRacks", "Transport and shortcuts");
    deck.appendChild(racks);
    var top = box("flTransportRow", "Transport");
    var bottom = box("flShortcutRow", "Pattern and window shortcuts");
    racks.appendChild(top); racks.appendChild(bottom);
    var transport = box("flTransport", "Playback controls");
    move("trModeSeg", transport); move("btnPlay", transport); move("btnStop", transport); move("btnRec", transport);
    top.appendChild(transport);
    var tempo = box("flTempo", "Tempo"); tempo.appendChild(caption("BPM")); move("bpm", tempo);
    var tap = document.createElement("button"); tap.id = "tapTempo"; tap.type = "button"; tap.textContent = "TAP";
    tap.title = "Tap quarter notes to set tempo; pause to start over"; tap.setAttribute("aria-label", "Tap tempo");
    tempo.appendChild(tap); top.appendChild(tempo);
    tap.addEventListener("keydown", function(e) { if (e.key === " " || e.key === "Enter") e.stopPropagation(); });
    var taps = [], applyingTap = false, bpmInput = g("bpm");
    bpmInput.addEventListener("change", function() { if (!applyingTap) taps = []; });
    tap.addEventListener("click", function() {
      var now = performance.now();
      if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
      taps.push(now); if (taps.length > 5) taps.shift();
      if (taps.length < 2) { tap.title = "Tap again to set tempo"; return; }
      var bpm = Math.max(60, Math.min(220, Math.round(60000 * (taps.length - 1) / (now - taps[0]))));
      bpmInput.value = String(bpm); applyingTap = true;
      bpmInput.dispatchEvent(new Event("change", { bubbles: true })); applyingTap = false;
      tap.title = "Tap quarter notes to set tempo; pause to start over";
    });
    var time = box("flTime", "Song position"); move("timePanel", time); top.appendChild(time);
    var output = box("flOutput", "Output visualizer"); move("miniVis", output); top.appendChild(output);
    move("btnMetro", bottom); move("patternPanel", bottom);
    move("btnBrowser", bottom);
    var views = move("viewToggles", bottom);
    if (views) ["playlist", "channel", "piano", "mixer"].forEach(function (id) {
      var button = views.querySelector('[data-view="' + id + '"]');
      if (button) views.appendChild(button);
    });
    move("btnUndo", bottom); move("btnRedo", bottom);

    // Keep the original Vanta controls in the two existing racks. Controls
    // which do not fit move into one accessible overflow panel, never clones.
    var bars = box("flBars", "Working pattern length"); bars.appendChild(caption("BARS")); move("bars", bars);
    var topExtras = [g("layerBox"), g("btnSynth"), g("btnDrum")].filter(Boolean);
    var bottomExtras = [g("btnKeys"), g("btnFx"), g("btnNew"), bars, g("visMode")].filter(Boolean);
    var toggle = document.createElement("button");
    toggle.id = "vantaOverflowButton"; toggle.type = "button"; toggle.textContent = "VANTA ▾";
    toggle.title = "More Vanta toolbar controls";
    toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-controls", "vantaOverflowPanel");
    toggle.hidden = true; deck.appendChild(toggle);
    var panel = box("vantaOverflowPanel", "More Vanta controls");
    panel.setAttribute("role", "group"); panel.hidden = true;
    var heading = document.createElement("div"); heading.className = "vantaOverflowTitle";
    heading.textContent = "VANTA CONTROLS"; panel.appendChild(heading);
    var contents = box("vantaOverflowContents"); panel.appendChild(contents); document.body.appendChild(panel);

    function closeOverflow(restoreFocus) {
      var wasOpen = !panel.hidden;
      panel.hidden = true; toggle.setAttribute("aria-expanded", "false");
      if (wasOpen && restoreFocus && !toggle.hidden) toggle.focus();
    }
    function positionOverflow() {
      var r = toggle.getBoundingClientRect();
      panel.style.top = (r.bottom + 5) + "px";
      panel.style.right = Math.max(6, window.innerWidth - r.right) + "px";
    }
    toggle.addEventListener("click", function (event) {
      event.stopPropagation();
      if (!panel.hidden) { closeOverflow(false); return; }
      positionOverflow(); panel.hidden = false; toggle.setAttribute("aria-expanded", "true");
      var first = contents.querySelector("button, select, input");
      if (first) first.focus();
    });
    panel.addEventListener("click", function (event) {
      // Leave the panel open while navigating layers or changing bar length.
      if (event.target.closest("button") && !event.target.closest("#layerBox")) closeOverflow(false);
    });
    document.addEventListener("click", function (event) {
      if (!panel.hidden && !panel.contains(event.target) && event.target !== toggle) closeOverflow(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !panel.hidden) { event.preventDefault(); event.stopPropagation(); closeOverflow(true); }
    }, true);

    function fillRack(row, controls) {
      controls.forEach(function (el) {
        row.appendChild(el);
        if (row.scrollWidth > row.clientWidth + 1) contents.appendChild(el);
      });
    }
    function layoutExtras() {
      var active = document.activeElement;
      var focusedExtra = topExtras.concat(bottomExtras).some(function (el) { return el === active || el.contains(active); });
      var focusedToggle = active === toggle;
      closeOverflow(false);
      top.classList.remove("has-vanta-overflow"); toggle.hidden = true;
      // Reset all candidates before each pass so space is used again after grow.
      topExtras.concat(bottomExtras).forEach(function (el) { contents.appendChild(el); });
      fillRack(top, topExtras); fillRack(bottom, bottomExtras);
      if (contents.children.length) {
        // Reserve space for the pinned overflow button, then measure again.
        top.classList.add("has-vanta-overflow"); toggle.hidden = false;
        topExtras.concat(bottomExtras).forEach(function (el) { contents.appendChild(el); });
        fillRack(top, topExtras); fillRack(bottom, bottomExtras);
      }
      if (focusedExtra) {
        if (!contents.contains(active)) active.focus();
        else if (!toggle.hidden) toggle.focus();
      } else if (focusedToggle && toggle.hidden) {
        var play = g("btnPlay"); if (play) play.focus();
      }
      core.dataset.extrasReady = "1";
    }
    var layoutFrame = 0;
    function scheduleExtras() {
      if (layoutFrame) cancelAnimationFrame(layoutFrame);
      layoutFrame = requestAnimationFrame(function () { layoutFrame = 0; layoutExtras(); });
    }
    layoutExtras();
    window.addEventListener("resize", scheduleExtras);
    // Keep the legacy TOOLS menu node for the existing menu-bar command.
    // Only obsolete labels and separators are removed from the hidden core.
    Array.from(core.children).forEach(function (el) {
      if (el.classList.contains("sep") || el.classList.contains("lbl")) el.remove();
    });
  }

  function buildCoreParts() {
    if (!document.getElementById("coreBar")) {
      /* 04 creates #coreBar on a timer after DOMContentLoaded — wait for it */
      setTimeout(buildCoreParts, 40);
      return;
    }
    buildTimePanel();
    buildScrubber();
    bindTempoLcd();
    bindRecord();
    buildPatternPanel();
    buildToolbarModules();
  }
  function init() {
    buildMenuBar();
    buildCoreParts();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
