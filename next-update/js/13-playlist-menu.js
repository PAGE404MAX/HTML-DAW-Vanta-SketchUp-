/* ============================================================================
 * js/13-playlist-menu.js — FL Studio's Playlist window drop-down
 *
 *   Playlist ▾  >  View  >  Behind clips
 *       Nothing · Plain · Cel · Glass · Aqua · Solid · Solid (more contrast)
 *   Playlist ▾  >  View  >  Liquid glass headers  (optional toggle)
 *
 * Modes render through #plGrid[data-behind] / [data-headers] selectors in
 * css/app.css — every color is derived from the active Vanta theme tokens
 * (color-mix on --panel/--hi/--bg/--accent/…), so all 10 WCAG AA themes and
 * the core palette stay untouched. State persists via projectData.playlist
 * (see js/04-ui-upgrade.js) as state.behindClips / state.glassHeaders.
 * ========================================================================== */
(function () {
  "use strict";

  var MODES = [
    ["nothing", "Nothing"],
    ["plain",   "Plain"],
    ["cel",     "Cel"],
    ["glass",   "Glass"],
    ["aqua",    "Aqua"],
    ["solid",   "Solid"],
    ["solid2",  "Solid (more contrast)"]
  ];

  function grid() { return document.getElementById("plGrid"); }

  /* ---------------- apply helpers (global for menu + restore) -------------- */
  window.__applyBehind = function (mode) {
    var ok = MODES.some(function (m) { return m[0] === mode; });
    state.behindClips = ok ? mode : "cel";
    var g = grid();
    if (g) g.setAttribute("data-behind", state.behindClips);
    document.querySelectorAll(".flMenu [data-behind]").forEach(function (el) {
      el.classList.toggle("on", el.getAttribute("data-behind") === state.behindClips);
    });
  };

  window.__applyGlassHeaders = function (on) {
    state.glassHeaders = !!on;
    var g = grid();
    if (g) {
      if (state.glassHeaders) g.setAttribute("data-headers", "glass");
      else g.removeAttribute("data-headers");
    }
    var t = document.getElementById("plGlassToggle");
    if (t) t.classList.toggle("on", state.glassHeaders);
  };

  /* ---------------- nested menu machinery --------------------------------- */
  var panels = [];

  function mkPanel() {
    var p = document.createElement("div");
    p.className = "flMenu flSubMenu hidden";
    document.body.appendChild(p);
    panels.push(p);
    return p;
  }

  function closeAll() {
    panels.forEach(function (p) { p.classList.add("hidden"); });
    panels = [];
    var d = document.getElementById("plDrop");
    if (d) d.classList.remove("on");
  }

  function show(panel, anchor, where) {
    panel.classList.remove("hidden");
    var r = anchor.getBoundingClientRect();
    var w = panel.offsetWidth, h = panel.offsetHeight;
    var top, left;
    if (where === "under") { top = r.bottom + 2; left = r.left; }
    else { top = r.top; left = r.right + 2; }
    if (left + w > window.innerWidth - 6) {
      left = (where === "under")
        ? Math.max(6, window.innerWidth - w - 6)
        : Math.max(6, r.left - w - 2);
    }
    if (top + h > window.innerHeight - 6) {
      top = Math.max(6, window.innerHeight - h - 6);
    }
    panel.style.position = "fixed";
    panel.style.zIndex = "1700";
    panel.style.top = top + "px";
    panel.style.left = left + "px";
  }

  function mi(text, sub) {
    var el = document.createElement("div");
    el.className = "mi" + (sub ? " hasSub" : "");
    el.innerHTML = text + (sub ? ' <span class="k">&#9656;</span>' : "");
    return el;
  }

  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    if (e.target.closest(".flMenu") || e.target.closest("#plDrop")) return;
    closeAll();
  });
  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAll();
  });
  window.addEventListener("resize", closeAll);

  /* ---------------- build the drop-down ----------------------------------- */
  function build() {
    var head = document.querySelector("#playlistView .viewHead");
    if (!head || document.getElementById("plDrop")) return false;

    var drop = document.createElement("button");
    drop.id = "plDrop";
    drop.title = "Playlist menu — View ▸ Behind clips";
    drop.innerHTML = "&#9662;";
    head.insertBefore(drop, head.firstChild);

    drop.addEventListener("click", function (e) {
      e.stopPropagation();
      var top = panels[0];
      if (top && !top.classList.contains("hidden")) { closeAll(); return; }
      closeAll();
      drop.classList.add("on");

      /* level 1 — Playlist drop-down */
      var p1 = mkPanel();
      var t1 = document.createElement("div");
      t1.className = "mtitle";
      t1.textContent = "Playlist";
      p1.appendChild(t1);
      var viewItem = mi("View", true);
      p1.appendChild(viewItem);
      show(p1, drop, "under");

      viewItem.addEventListener("click", function (e2) {
        e2.stopPropagation();
        var p2 = panels[1];
        if (p2 && !p2.classList.contains("hidden")) { p2.classList.add("hidden"); closeDeep(2); return; }
        closeDeep(1);
        if (!p2) {
          p2 = mkPanel();
          var t2 = document.createElement("div");
          t2.className = "mtitle";
          t2.textContent = "View";
          p2.appendChild(t2);

          var behindItem = mi("Behind clips", true);
          p2.appendChild(behindItem);

          var glassItem = document.createElement("div");
          glassItem.id = "plGlassToggle";
          glassItem.className = "mi check" + (state.glassHeaders ? " on" : "");
          glassItem.innerHTML = 'Liquid glass headers <span class="k">&#10003;</span>';
          glassItem.addEventListener("click", function (e3) {
            e3.stopPropagation();
            window.__applyGlassHeaders(!state.glassHeaders);
          });
          p2.appendChild(glassItem);

          behindItem.addEventListener("click", function (e3) {
            e3.stopPropagation();
            var p3 = panels[2];
            if (p3 && !p3.classList.contains("hidden")) { p3.classList.add("hidden"); return; }
            closeDeep(2);
            if (!p3) {
              p3 = mkPanel();
              var t3 = document.createElement("div");
              t3.className = "mtitle";
              t3.textContent = "Behind clips";
              p3.appendChild(t3);
              MODES.forEach(function (m) {
                var it = document.createElement("div");
                it.className = "mi check" + (state.behindClips === m[0] ? " on" : "");
                it.setAttribute("data-behind", m[0]);
                it.innerHTML = m[1] + ' <span class="k">&#10003;</span>';
                it.addEventListener("click", function (e4) {
                  e4.stopPropagation();
                  window.__applyBehind(m[0]);
                  closeAll();
                });
                p3.appendChild(it);
              });
            }
            show(p3, behindItem, "right");
          });
        }
        show(p2, viewItem, "right");
      });
    });
    return true;
  }

  function closeDeep(from) {
    for (var i = from; i < panels.length; i++) panels[i].classList.add("hidden");
  }

  /* ---------------- boot: apply persisted state --------------------------- */
  function boot() {
    if (!build()) { setTimeout(boot, 60); return; }
    window.__applyBehind(state.behindClips || "cel");
    window.__applyGlassHeaders(!!state.glassHeaders);
  }
  boot();

  /* test/inspection hook */
  window.__flPlaylistMenu = { modes: MODES.map(function (m) { return m[0]; }), close: closeAll };
})();
