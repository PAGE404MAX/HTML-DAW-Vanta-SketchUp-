/* ============================================================
   LAG FINDER (js/11-lag-finder.js)
   Watches the main thread three ways:
     1. rAF frame times      — single frozen frames + rolling FPS
     2. PerformanceObserver  — 'longtask' busy time per window
     3. setInterval drift     — event-loop stalls (queued callbacks,
                                request overflows, IDB/import pumps)
   After a short boot warm-up, any sustained hiccup pops a themed
   sticker in the bottom-left corner (over the DAW, views and
   dialogs) naming the detected cause and pointing at the README.
   Click the sticker to dismiss it. Console helpers:
     __lagFinder.show('anything')  force it open
     __lagFinder.hide()            close it
   ============================================================ */
(function () {
  "use strict";

  var WARMUP_MS = 4000;             /* skip boot cost */
  var SHOW_COOLDOWN_MS = 20000;     /* min gap between sticker appearances */
  var VISIBLE_MS = 14000;           /* auto-hide after this */
  var FRAME_STALL_MS = 350;         /* one frame this late = freeze */
  var LOOP_STALL_MS = 300;          /* timer drift this big = event-loop stall */
  var LONGTASK_BUSY_MS = 700;       /* long-task time per 1.5s window */
  var LONGTASK_SPAN_MS = 1500;
  var MIN_FPS = 30;                 /* rolling average below this = lag */
  var MIN_SAMPLE_MS = 1200;         /* need this much frame history first */

  var boot = performance.now();
  var lastShow = -1e9;
  var events = 0;
  var hideTimer = 0;
  var badge = null;

  /* ---------------- the sticker ---------------- */
  function ensureBadge() {
    if (badge && badge.isConnected) return badge;
    badge = document.getElementById("lagBadge");
    if (!badge) {
      badge = document.createElement("div");
      badge.id = "lagBadge";
      badge.setAttribute("role", "status");
      badge.title = "Lag detected — click to dismiss";
      badge.innerHTML =
        "<b>OOF \u2014 LAG SPIKE!</b>" +
        "<span>Playback or display may be under load.</span>" +
        "<u>See README for performance notes.</u>" +
        '<i id="lagFound">Found: \u2026</i>';
      document.body.appendChild(badge);
      badge.addEventListener("click", hide);
    }
    return badge;
  }

  function setFound(reason) {
    var el = document.getElementById("lagFound");
    if (el) el.textContent = "Found: " + reason + " \u00b7 event #" + events;
  }

  function show(reason) {
    var el = ensureBadge();
    setFound(reason);
    el.classList.add("show");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, VISIBLE_MS);
  }

  function hide() {
    clearTimeout(hideTimer);
    if (badge) badge.classList.remove("show");
  }

  function noteLag(reason) {
    var now = performance.now();
    if (now - boot < WARMUP_MS) return;
    if (window.__audioDiagnostics) window.__audioDiagnostics.recordLag(reason, now);
    /* already visible: refresh the cause line, don't restart the timer */
    if (badge && badge.classList.contains("show")) {
      events++;
      setFound(reason);
      return;
    }
    if (now - lastShow < SHOW_COOLDOWN_MS) return;
    lastShow = now;
    events++;
    show(reason);
  }

  /* ---------------- 1. frame times ---------------- */
  var lastFrame = 0;
  var frames = [];                  /* {t, d} inside a 2s window */
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden) { lastFrame = 0; frames.length = 0; return; }
    if (!lastFrame) { lastFrame = t; return; }
    var dt = t - lastFrame;
    lastFrame = t;
    if (dt > 5000) return;          /* suspended tab, not real lag */
    frames.push({ t: t, d: dt });
    while (frames.length && t - frames[0].t > 2000) frames.shift();

    if (dt >= FRAME_STALL_MS) {
      noteLag("frame drop " + Math.round(dt) + "ms");
      return;
    }
    if (frames.length >= 20) {
      var span = t - frames[0].t;
      if (span >= MIN_SAMPLE_MS) {
        var sum = 0;
        for (var i = 0; i < frames.length; i++) sum += frames[i].d;
        var fps = 1000 / (sum / frames.length);
        if (fps < MIN_FPS) noteLag("low fps " + Math.round(fps));
      }
    }
  }
  requestAnimationFrame(frame);

  /* ---------------- 2. long tasks ---------------- */
  var longTasks = [];
  try {
    new PerformanceObserver(function (list) {
      var added = 0;
      for (var i = 0; i < list.getEntries().length; i++) {
        var e = list.getEntries()[i];
        longTasks.push({ t: e.startTime, d: e.duration });
        added += e.duration;
      }
      var now = performance.now();
      while (longTasks.length && now - longTasks[0].t > LONGTASK_SPAN_MS) longTasks.shift();
      var busy = 0;
      for (var j = 0; j < longTasks.length; j++) busy += longTasks[j].d;
      if (busy >= LONGTASK_BUSY_MS) noteLag("long task " + Math.round(added) + "ms");
    }).observe({ entryTypes: ["longtask"] });
  } catch (err) { /* observer unsupported — frames still cover us */ }

  /* ---------------- 3. event-loop drift ---------------- */
  var lastTick = performance.now();
  setInterval(function () {
    var now = performance.now();
    var drift = now - lastTick - 100;
    lastTick = now;
    if (document.hidden) return;
    if (drift >= LOOP_STALL_MS) noteLag("event-loop stall " + Math.round(drift) + "ms");
  }, 100);

  /* tab came back: reset baselines so the resume hitch isn't "lag" */
  document.addEventListener("visibilitychange", function () {
    lastFrame = 0;
    frames.length = 0;
    lastTick = performance.now();
  });

  /* ---------------- console helpers ---------------- */
  window.__lagFinder = {
    show: function (reason) {
      ensureBadge();
      lastShow = performance.now();
      events++;
      show(reason || "manual test");
    },
    hide: hide,
    note: noteLag
  };
})();
