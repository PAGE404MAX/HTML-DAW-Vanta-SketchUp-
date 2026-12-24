/* =========================================================================
   js/10-side-browser.js — LEFT sample browser (F8, #flBrowser built in 09).

   The shell (head, search, KIT/SAMPLES/PRESETS tabs) lives in 09; this file
   owns the KIT tab machinery:
     · folder import (#kitLoad / #kitInput / drop onto #kitTree)
     · IndexedDB persistence — the folder is re-loaded on every boot
     · inline waveform previews (decode queue, peaks cached per node)
     · drag source: drag a sample row onto a drum-machine pad
   Sample rows are rendered by renderKitTree() in 03 (rewritten to target
   #kitTree with waveforms + draggable rows).
   ========================================================================= */

/* ---------------------------- layout / style ---------------------------- */
(function() {
  var st = document.createElement("style");
  st.id = "sideBrowserStyle";
  st.textContent = [
    /* push the app right while the left browser is open */
    "body.flb-open #app{padding-left:300px}",
    "body.flb-open #drumPanel{left:300px}",
    /* tab panels */
    "#flbList.hidden,#kitTree.hidden{display:none!important}",
    "#kitTree{flex:1;min-height:0;max-height:none;border-bottom:none}",
    "#kitTree:focus{outline:none}",
    "#kitName{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:8px;letter-spacing:.08em;color:var(--dim);text-align:right}",
    /* kit rows: name can shrink so the waveform + size fit */
    ".knode{user-select:none}",
    ".knode .kn{flex:1;min-width:0}",
    ".knode.sample{cursor:grab}",
    ".knode.sample.dragging{opacity:.45}",
    ".knode .kw{width:64px;height:14px;flex:0 0 auto;background:var(--panel);border:1px solid var(--line)}",
    ".kEmpty2{padding:16px 12px;font-size:8px;line-height:1.8;letter-spacing:.06em;color:var(--dim)}",
    ".kEmpty2 b{color:var(--accentTxt2)}",
    ".kEmpty2 button{display:block;margin:10px auto 2px;height:22px;font-size:8px;padding:0 14px}"
  ].join("\n");
  document.head.appendChild(st);
})();

/* --------------------------- waveform previews -------------------------- */
/* Peaks only are cached (tiny); the AudioBuffer is decoded, measured and
   dropped so a big folder never balloons memory.  One decode at a time in
   the background — rows fill in progressively, never blocking the UI.     */
var sideWave = { peaks: new WeakMap(), queued: new Set(), q: [], busy: false };

function sideWaveAccent() {
  try {
    var v = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    if (v) return v;
  } catch (e) { /* fall through */ }
  return "#5ad1ff";
}

function sideWaveDraw(cv, peaks) {
  var ctx = cv.getContext("2d");
  if (!ctx) return;
  var w = cv.width, h = cv.height, mid = h / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = sideWaveAccent();
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (var x = 0; x < w; x++) {
    var mn = peaks[x * 2], mx = peaks[x * 2 + 1];
    ctx.moveTo(x + 0.5, mid - mx * mid * 0.92);
    ctx.lineTo(x + 0.5, mid - mn * mid * 0.92);
  }
  ctx.stroke();
}

function sideWavePlaceholder(cv) {
  var ctx = cv.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = "rgba(255,255,255,.16)";
  ctx.beginPath();
  ctx.moveTo(0, cv.height / 2);
  ctx.lineTo(cv.width, cv.height / 2);
  ctx.stroke();
}

function sideWavePeaks(buf, w) {
  var ch = buf.getChannelData(0);
  var out = new Float32Array(w * 2);
  var step = Math.max(1, Math.floor(ch.length / w));
  for (var x = 0; x < w; x++) {
    var mn = 0, mx = 0, s = x * step, e = Math.min(ch.length, s + step);
    for (var j = s; j < e; j++) {
      var v = ch[j];
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    out[x * 2] = mn;
    out[x * 2 + 1] = mx;
  }
  return out;
}

function sideWavePump() {
  if (sideWave.busy) return;
  var job = sideWave.q.shift();
  if (!job) return;
  sideWave.queued.delete(job.node);
  sideWave.busy = true;
  var done = function(peaks) {
    sideWave.busy = false;
    if (peaks) {
      sideWave.peaks.set(job.node, peaks);
      if (job.cv.isConnected) sideWaveDraw(job.cv, peaks);
    }
    setTimeout(sideWavePump, 0);
  };
  if (!job.cv.isConnected) { done(null); return; }
  var cached = sideWave.peaks.get(job.node);
  if (cached) { done(cached); return; }
  var kbuf = kit.cache.get(job.node.file);
  if (kbuf) { done(sideWavePeaks(kbuf, job.cv.width)); return; }
  job.node.file.arrayBuffer().then(function(ab) {
    return ac().decodeAudioData(ab);
  }).then(function(buf) {
    done(sideWavePeaks(buf, job.cv.width));
  }).catch(function() {
    done(null); /* unreadable file — keep the placeholder line */
  });
}

/* called by renderKitTree (03) for every visible sample row */
function sideWaveShow(cv, node) {
  if (!cv || !node || !node.file) return;
  var p = sideWave.peaks.get(node);
  if (p) { sideWaveDraw(cv, p); return; }
  sideWavePlaceholder(cv);
  if (sideWave.queued.has(node)) return;
  sideWave.queued.add(node);
  sideWave.q.push({ cv: cv, node: node });
  sideWavePump();
}
window.__sideWave = sideWaveShow;

/* --------------------- IndexedDB persistence (the folder) --------------- */
var sideDB = null;
function sideIdbOpen(cb) {
  if (sideDB) { cb(sideDB); return; }
  var req;
  try { req = indexedDB.open(new URLSearchParams(location.search).get("preview-data") === "1" ? "vanta-next-update-side-browser" : "vanta-main-v2-side-browser", 1); } catch (e) { cb(null); return; }
  req.onupgradeneeded = function() {
    var db = req.result;
    if (!db.objectStoreNames.contains("kit")) db.createObjectStore("kit", { keyPath: "id" });
  };
  req.onsuccess = function() { sideDB = req.result; cb(sideDB); };
  req.onerror = function() { cb(null); };
}

/* wipe + rewrite the store from the built kit tree (one folder at a time) */
function sidePersistKit() {
  if (!kit.open) return;
  var recs = [];
  (function walk(nodes) {
    nodes.forEach(function(n) {
      if (n.type === "folder") walk(n.children);
      else if (n.file && n.path) {
        recs.push({ id: n.path, name: n.name, path: n.path, root: kit.root, size: n.size || n.file.size, file: n.file });
      }
    });
  })(kit.tree);
  sideIdbOpen(function(db) {
    if (!db) return;
    try {
      var tx = db.transaction("kit", "readwrite");
      var store = tx.objectStore("kit");
      store.clear();
      recs.forEach(function(r) { store.put(r); });
    } catch (e) { /* private mode / quota — session-only then */ }
  });
}
window.__sidePersistKit = sidePersistKit;

function sidePersistClear() {
  sideIdbOpen(function(db) {
    if (!db) return;
    try { db.transaction("kit", "readwrite").objectStore("kit").clear(); } catch (e) {}
  });
}
window.__sidePersistClear = sidePersistClear;

/* rebuild the tree straight from stored post-strip paths (no re-pick) */
function sideRestoreKit() {
  sideIdbOpen(function(db) {
    if (!db) return;
    var req = db.transaction("kit", "readonly").objectStore("kit").getAll();
    req.onsuccess = function() {
      var recs = (req.result || []).filter(function(r) { return r.file; });
      if (!recs.length || kit.open) return;
      var root = { type: "folder", name: "", path: "", depth: 0, children: [], open: true };
      recs.forEach(function(r) {
        var parts = String(r.path).split("/").filter(Boolean);
        if (!parts.length) return;
        var node = root;
        for (var i = 0; i < parts.length - 1; i++) {
          var seg = parts[i], next = null;
          for (var k = 0; k < node.children.length; k++) {
            if (node.children[k].type === "folder" && node.children[k].name === seg) { next = node.children[k]; break; }
          }
          if (!next) {
            next = { type: "folder", name: seg, path: parts.slice(0, i + 1).join("/"), children: [], open: true };
            node.children.push(next);
          }
          node = next;
        }
        node.children.push({ type: "sample", name: parts[parts.length - 1], path: r.path, file: r.file, size: r.size || r.file.size });
      });
      (function sortNode(n) {
        n.children.sort(function(a, b) {
          if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
        n.children.forEach(function(c) { if (c.type === "folder") sortNode(c); });
      })(root);
      /* same single-wrap collapse buildKitTree applies */
      var tree = root.children;
      if (tree.length === 1 && tree[0].type === "folder" && tree[0].children.length) tree = tree[0].children;
      if (!tree.length) return;
      kit.tree = tree;
      kit.files = recs.map(function(r) { return r.file; });
      kit.root = (recs[0] && recs[0].root) || "DRUM KIT";
      kit.open = true;
      kit.sel = -1;
      renderKitTree();
      toast("BROWSER RESTORED \u00b7 " + recs.length + " SAMPLES");
    };
  });
}

/* ------------------------------ wiring ---------------------------------- */
flWhen("#kitBar", function(bar) {
  if (bar.__sideWired) return;
  bar.__sideWired = true;

  var kl = document.getElementById("kitLoad");
  var ki = document.getElementById("kitInput");
  var kc = document.getElementById("kitClear");

  if (kl) kl.addEventListener("click", function() { if (ki) ki.click(); });
  if (ki && !ki.__wired) {
    ki.__wired = true;
    ki.addEventListener("change", function() { handleKitFiles(this.files); this.value = ""; });
  }
  if (kc) kc.addEventListener("click", function() {
    kit.open = false; kit.tree = []; kit.flat = []; kit.sel = -1; kit.root = ""; kit.query = "";
    sidePersistClear();
    renderKitTree();
    toast("KIT FOLDER CLEARED");
  });
});

flWhen("#kitTree", function(kt) {
  if (kt.__sideWired) return;
  kt.__sideWired = true;

  /* click anywhere in the list hands the arrow keys to the browser */
  kt.addEventListener("click", function() {
    try { kt.focus({ preventScroll: true }); } catch (e) { kt.focus(); }
  });

  /* folder / loose-file drops (zip drops are claimed by 05's capture listener) */
  kt.addEventListener("dragover", function(e) {
    var fs = e.dataTransfer && e.dataTransfer.files;
    if (fs && fs.length === 1 && /\.zip$/i.test(fs[0].name)) return;
    e.preventDefault();
    kt.classList.add("dropHot");
  });
  kt.addEventListener("dragleave", function() { kt.classList.remove("dropHot"); });
  kt.addEventListener("drop", function(e) {
    kt.classList.remove("dropHot");
    var fs = e.dataTransfer && e.dataTransfer.files;
    if (fs && fs.length === 1 && /\.zip$/i.test(fs[0].name)) return; /* 05 handles zips */
    e.preventDefault();
    e.stopPropagation();
    readDroppedItems(e.dataTransfer, function(files, isFolder) {
      if (!files.length) return;
      if (isFolder) handleKitFiles(files);
      else handleSampleFiles(files);
    });
  });

  /* drag a sample row out — the drum-machine pads pick it up (03 drop) */
  kt.addEventListener("dragstart", function(e) {
    var row = e.target && e.target.closest ? e.target.closest(".knode.sample") : null;
    if (!row) return;
    var n = kit.flat[+row.dataset.krow];
    if (!n || !n.file) { e.preventDefault(); return; }
    window.__sideDragFile = n.file;
    row.classList.add("dragging");
    try { e.dataTransfer.effectAllowed = "copy"; } catch (err) {}
    try { e.dataTransfer.setData("text/plain", n.name); } catch (err) {}
    try { e.dataTransfer.items.add(n.file); } catch (err) { /* same-document handoff still works via __sideDragFile */ }
  });
  kt.addEventListener("dragend", function() {
    window.__sideDragFile = null;
    var d = kt.querySelector(".dragging");
    if (d) d.classList.remove("dragging");
  });
});

/* search box: Enter loads the highlighted/first kit hit, Up/Down walk it */
flWhen("#flbSearch", function(se) {
  if (se.__sideKeys) return;
  se.__sideKeys = true;
  se.addEventListener("keydown", function(e) {
    if (!window.__flbTab || window.__flbTab() !== "kit") return;
    if (!kit.open || !kit.flat.length) return;
    if (e.key === "Enter") {
      e.preventDefault();
      kitLoadToPad(kit.sel >= 0 ? kit.sel : 0);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      kitStep(e.key === "ArrowDown" ? 1 : -1);
    }
  });
});

/* boot: bring the folder back from IndexedDB (no re-picking) */
setTimeout(function() { try { sideRestoreKit(); } catch (e) {} }, 80);
