/* ============================================================================
   js/15-song-data.js — BeepBox-style SONG DATA
   ----------------------------------------------------------------------------
   One click copies the ENTIRE song as one portable compact string:
     VANTA1.{ "v":1, "data":<full project JSON>, "assets":[…embedded blobs…] }
   Paste it into a new project (File > Paste Song Data) and the whole thing is
   reconstructed: tempo · patterns · clips · stretch flags · notes+slides ·
   synth · sampler · FX · mixer · automation.

   · project JSON rides through the EXISTING loadProject pipeline — full
     validation (bad data surfaces as loadProject's INVALID PROJECT FILE)
   · session-bound blob: samples are embedded as data-URLs and rehydrated to
     fresh object URLs on load; anything missing falls back to the closest
     built-in default (08's installFallbackSample already covers clips)
   · the compact string is sanitized for <>& so it can never break an HTML
     context it is pasted into
   · zero dependencies · relative paths
   ========================================================================== */
(function () {
  "use strict";

  var MAGIC = "VANTA1";

  /* ------------------------------------------------------------- utils */
  function safeJson(obj) {
    /* single-line JSON with <>& escaped as \uXXXX — JSON.parse reverses
       these natively, so the round trip is lossless */
    return JSON.stringify(obj)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026");
  }

  function walkUrls(node, cb, depth) {
    if (!node || typeof node !== "object" || (depth || 0) > 12) return;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) walkUrls(node[i], cb, (depth || 0) + 1);
      return;
    }
    for (var k in node) {
      if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
      var v = node[k];
      if (k === "url" && typeof v === "string") cb(v, node);
      else if (v && typeof v === "object") walkUrls(v, cb, (depth || 0) + 1);
    }
  }

  function dataUrlToBlob(u) {
    var m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(u);
    if (!m) throw new Error("BAD DATA URL");
    var bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: m[1] || "application/octet-stream" });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(new Error("READ FAILED")); };
      fr.readAsDataURL(blob);
    });
  }

  /* ------------------------------------------------------- asset embedding */
  function collectAssets(data) {
    /* only session-bound blob: URLs need embedding — network/relative sample
       paths stay as-is (they are portable; missing files fall back later) */
    var seen = {}, refs = [];
    walkUrls(data, function (url) {
      if (url && url.indexOf("blob:") === 0 && !seen[url]) {
        seen[url] = 1; refs.push(url);
      }
    });
    return Promise.all(refs.map(function (url) {
      return fetch(url)
        .then(function (r) { return r.ok ? r.blob() : Promise.reject(); })
        .then(blobToDataUrl)
        .then(function (d) { return { id: url, name: "sample", data: d }; })
        .catch(function () { return null; });   /* missing → default later */
    })).then(function (list) {
      return list.filter(Boolean);
    });
  }

  /* ------------------------------------------------------------ build */
  function build() {
    if (typeof projectData !== "function") throw new Error("PROJECT DATA NOT READY");
    var data = projectData();
    return collectAssets(data).then(function (assets) {
      var payload = { v: 1, t: Date.now(), data: data, assets: assets };
      return MAGIC + "." + safeJson(payload);
    });
  }

  /* ------------------------------------------------------------ apply */
  function apply(txt) {
    txt = String(txt == null ? "" : txt).trim();
    if (!txt) throw new Error("PASTE CAME BACK EMPTY");
    if (txt.slice(0, MAGIC.length + 1) !== MAGIC + ".")
      throw new Error("NOT VANTA SONG DATA (missing VANTA1 header)");
    var payload;
    try { payload = JSON.parse(txt.slice(MAGIC.length + 1)); }
    catch (e) { throw new Error("SONG DATA IS CORRUPT (bad JSON)"); }
    if (!payload || typeof payload !== "object")
      throw new Error("SONG DATA IS CORRUPT (bad payload)");
    var d = payload.data;
    if (!d || typeof d !== "object") throw new Error("SONG DATA HAS NO PROJECT INSIDE");
    if (d.version == null) throw new Error("SONG DATA MISSING PROJECT VERSION");

    /* rehydrate embedded samples to fresh object URLs */
    var map = {};
    (payload.assets || []).forEach(function (a) {
      if (!a || !a.id || !a.data) return;
      try { map[a.id] = URL.createObjectURL(dataUrlToBlob(a.data)); }
      catch (e) { /* unparsable sample → built-in default path */ }
    });
    if (Object.keys(map).length) {
      walkUrls(d, function (url, owner) {
        if (owner && map[url]) owner.url = map[url];
      });
    }

    /* hand the project to the EXISTING loader (full validation there) */
    var input = document.getElementById("fileInput");
    if (!input) throw new Error("PROJECT LOADER NOT READY");
    var blob = new Blob([JSON.stringify(d)], { type: "application/json" });
    var file = new File([blob], "song-data.json", { type: "application/json" });
    if (typeof DataTransfer === "function") {
      var dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      /* environments without DataTransfer (jsdom) — same pipeline, direct */
      var loader = window.__loadProject ||
        (typeof loadProject === "function" ? loadProject : null);
      if (!loader) throw new Error("NO PROJECT LOADER AVAILABLE");
      loader(file);
    }
    return true;
  }

  /* ----------------------------------------------------------- clipboard */
  function legacyCopy(txt) {
    var ta = document.createElement("textarea");
    ta.value = txt;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (!ok) window.prompt("Copy the Song Data string:", txt);
  }

  function copy() {
    return build().then(function (txt) {
      var done = function () {
        if (typeof toast === "function")
          toast("SONG DATA COPIED · " + txt.length + " CHARS · PASTE ANYWHERE");
        return txt;
      };
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false) {
        return navigator.clipboard.writeText(txt).then(done, function () {
          legacyCopy(txt); return done();
        });
      }
      legacyCopy(txt);
      return done();
    });
  }

  function paste() {
    var txt = window.prompt("Paste Song Data (VANTA1 string):", "");
    if (txt == null) return false;             /* user cancelled */
    try {
      apply(txt);
      if (typeof toast === "function") toast("SONG DATA LOADED");
      return true;
    } catch (e) {
      if (typeof toast === "function") toast("SONG DATA ERROR · " + e.message);
      else window.alert("Song Data error: " + e.message);
      console.warn("[song-data]", e);
      return false;
    }
  }

  window.__songData = { build: build, apply: apply, copy: copy, paste: paste, MAGIC: MAGIC };

  /* toolbar button (index.html) */
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.getElementById("btnSongData");
    if (b) b.addEventListener("click", function () {
      copy().catch(function (e) {
        if (typeof toast === "function") toast("EXPORT FAILED · " + e.message);
      });
    });
  });
})();
