/* ---------------------------------------------------------------
   6. SYNTH MODAL UI
   --------------------------------------------------------------- */
const WAVES = [
  { id: "sine",     label: "SINE",     path: "M0,6 Q5.5,-1 11,6 T22,6" },
  { id: "triangle", label: "TRIANGLE", path: "M0,6 L5.5,1 L16.5,11 L22,6" },
  { id: "sawtooth", label: "SAWTOOTH", path: "M0,11 L11,1 L11,11 L22,1" },
  { id: "square",   label: "SQUARE",   path: "M0,11 L0,1 L11,1 L11,11 L21,11 L21,1" },
  { id: "noise",    label: "NOISE",    path: "M0,6 L2,2 L4,9 L6,3 L8,10 L10,4 L12,8 L14,2 L16,9 L18,5 L20,10 L22,3" }
];

function waveIcon(w) {
  return '<svg viewBox="0 0 22 12" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="' + w.path + '" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}

function knobCell(i, label, key, min, max, step) {
  /* FL-style knob cell — the range input keeps every existing data pipeline
     (input handler / updateOscReadouts / preset sync) untouched */
  return '<div class="ctl ctlKnob ' + (key === 'mix' || key === 'coarse' ? 'oscBasic' : 'oscAdvanced') + '"><i class="vknob" aria-hidden="true" data-knob="' + i + '_' + key + '"></i>' +
    '<div class="ctlTop"><span class="lbl">' + label + '</span>' +
    '<span class="v" data-out="' + i + '_' + key + '"></span></div>' +
    '<input type="range" data-osc="' + i + '" data-key="' + key + '" min="' + min +
    '" max="' + max + '" step="' + step + '" value="0" aria-label="Oscillator ' + (i + 1) + ' ' + label + '"></div>';
}
function paintKnob(k) {
  const inp = k.parentElement && k.parentElement.querySelector("input[type=range]");
  if (!inp) return;
  const min = +inp.min, max = +inp.max, v = +inp.value;
  k.style.setProperty("--p", Math.max(0, Math.min(1, (v - min) / ((max - min) || 1))));
  const key = inp.dataset.key;
  let t;
  if (key === "pan") t = v === 0 ? "C" : (v < 0 ? Math.round(-v) + "L" : Math.round(v) + "R");
  else if (key === "coarse" || key === "fine") t = (v > 0 ? "+" : "") + Math.round(v);
  else t = String(Math.round(v));
  k.dataset.v = t;
  if (k.__vantaKnob) k.__vantaKnob.refresh();
}
function paintOscKnobs() {
  document.querySelectorAll("#oscBank .vknob").forEach(paintKnob);
}
function buildOscBank() {
  const bank = $("#oscBank");
  let html = "";
  for (let i = 0; i < 3; i++) {
    html += '<div class="oscCol" data-i="' + i + '">' +
      '<div class="oscHead"><span class="t">OSC ' + (i + 1) + '</span>' +
      '<button class="oscOn" data-on="' + i + '" aria-label="Toggle oscillator ' + (i + 1) + '" style="height:16px;padding:0 5px;font-size:8px">ON</button>' +
      '<span class="lv" data-lv="' + i + '">0%</span></div>' +
      '<div class="waveRow">';
    WAVES.forEach(function(w) {
      html += '<button class="wbtn" data-wave="' + w.id + '" data-osc="' + i + '" title="' + w.label + '" aria-label="Oscillator ' + (i + 1) + ' ' + w.label + '">' + waveIcon(w) + '</button>';
    });
    html += '</div>';
    html += '<div class="oscKnobs">' +
      knobCell(i, "PITCH", "coarse", -24, 24, 1) +
      knobCell(i, "FINE", "fine", -100, 100, 1) +
      knobCell(i, "PAN", "pan", -100, 100, 1) +
      knobCell(i, "DETUNE", "detune", 0, 100, 1) +
      knobCell(i, "LEVEL", "mix", 0, 100, 1) +
      knobCell(i, "PHASE", "phase", 0, 100, 1) +
      '</div>';
    html += '</div>';
  }
  bank.innerHTML = html;

  // Share dial interaction while keeping the original inputs and patch bindings.
  $$("#oscBank .vknob").forEach(function(k) {
    const inp=k.parentElement.querySelector('input[type=range]'),i=+inp.dataset.osc,key=inp.dataset.key,base=defaultOsc(i);
    const def=key==='pan'||key==='phase'?0:key==='mix'?base.mix*100:base[key];
    VantaKnob.attach(inp,{dial:k,defaultValue:def,label:'Oscillator '+(i+1)+' '+key,bipolar:key==='coarse'||key==='fine'||key==='pan',onReset:key==='pan'?function(){delete layer().patch.osc[i].pan;updateOscReadouts()}:undefined,format:function(v){return key==='pan'?(layer().patch.osc[i].pan==null?'Auto':v===0?'Center':Math.abs(v)+'% '+(v<0?'L':'R')):key==='mix'||key==='phase'?v+'%':v+(key==='coarse'?' st':' ct')}});
  });

  $$("#oscBank .wbtn").forEach(function(b) {
    b.addEventListener("click", function() {
      const i = +b.dataset.osc;
      const p = layer().patch.osc[i];
      p.wave = b.dataset.wave;
      syncPatchUI();
      previewPing();
    });
  });
  $$("#oscBank .oscOn").forEach(function(b) {
    b.addEventListener("click", function() {
      const i = +b.dataset.on;
      const p = layer().patch.osc[i];
      p.on = !p.on;
      if (p.on && p.mix <= 0) p.mix = 0.3;
      syncPatchUI();
    });
  });
  $$("#oscBank input[type=range]").forEach(function(inp) {
    inp.addEventListener("input", function() {
      const i = +inp.dataset.osc, key = inp.dataset.key;
      let v = +inp.value;
      if (key === "mix") v = v / 100;
      if (key === "pan" || key === "phase") v = v / 100;
      layer().patch.osc[i][key] = v;
      updateOscReadouts();
    });
  });
}

/* ---- live oscilloscope wall (three small scopes, one per oscillator) ---- */
const scopes = [];
function buildScopes() {
  const bank = $("#scopeBank");
  let html = "";
  for (let i = 0; i < 3; i++) {
    html += '<div class="scopeCol" data-s="' + i + '">' +
      '<div class="st"><span>SCOPE ' + (i + 1) + '</span><b data-sw="' + i + '">SAW</b></div>' +
      '<canvas data-scope="' + i + '"></canvas></div>';
  }
  bank.innerHTML = html;
  scopes.length = 0;
  for (let i = 0; i < 3; i++) {
    scopes.push({ cv: $('canvas[data-scope="' + i + '"]'), ctx: null });
  }
  scopes.forEach(function(s) { s.ctx = s.cv.getContext("2d"); });
}
function drawScopes() {
  if (!state.synthOpen) return;
  const P = layer() ? layer().patch : null;
  if (!P) return;
  const wv = WAVES;
  scopes.forEach(function(s, i) {
    const cv = s.cv;
    if (!cv.clientWidth) return;
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    const c = s.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = T.v("black"); c.fillRect(0, 0, w, h);
    // grid
    c.fillStyle = T.v("panel2");
    c.fillRect(0, Math.round(h / 2), w, 1);
    for (let g = 1; g < 4; g++) c.fillRect(Math.round(w * g / 4), 0, 1, h);
    const o = P.osc[i];
    const on = o.on && o.mix > 0.001;
    const lbl = $('[data-sw="' + i + '"]');
    if (lbl) lbl.textContent = on ? o.wave.toUpperCase() : "OFF";
    const col = on ? T.v("red") : T.v("dim2");
    c.strokeStyle = col; c.lineWidth = 1.4;
    c.beginPath();
    const cyc = 2, amp = (h / 2 - 5) * (on ? Math.max(0.25, Math.min(1, 0.3 + o.mix)) : 1);
    for (let x = 0; x <= w; x += 1) {
      const t = (x / w) * cyc * Math.PI * 2 * (1 + (o.coarse || 0) / 24);
      let yy;
      if (!on) yy = 0;
      else if (o.wave === "sine") yy = Math.sin(t);
      else if (o.wave === "triangle") yy = 2 / Math.PI * Math.asin(Math.sin(t));
      else if (o.wave === "sawtooth") yy = 2 * ((t / (Math.PI * 2)) % 1) - 1;
      else if (o.wave === "square") yy = Math.sin(t) >= 0 ? 1 : -1;
      else yy = (Math.random() * 2 - 1) * 0.8;
      const py = h / 2 - yy * amp;
      if (x === 0) c.moveTo(x, py); else c.lineTo(x, py);
    }
    c.stroke();
    // glow
    c.globalAlpha = 0.18; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1;
  });
}

function sliderRow(i, label, key, min, max, step, unit) {
  return '<div class="ctl"><div class="ctlTop"><span class="lbl">' + label + '</span>' +
    '<span class="v" data-out="' + i + '_' + key + '"></span></div>' +
    '<input type="range" data-osc="' + i + '" data-key="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="0"></div>';
}

function fmtCents(v) { return (v > 0 ? "+" : "") + Math.round(v) + " ct"; }
function updateOscReadouts() {
  const P = layer().patch;
  if (state.synthOpen) drawScopes();
  for (let i = 0; i < 3; i++) {
    const o = P.osc[i];
    const col = $('#oscBank .oscCol[data-i="' + i + '"]');
    if (!col) continue;
    col.classList.toggle("active", !!o.on);
    $$(".wbtn", col).forEach(function(b) { const on = b.dataset.wave === o.wave; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    $(".oscOn", col).classList.toggle("on", !!o.on);
    $(".oscOn", col).setAttribute("aria-pressed", String(!!o.on));
    $(".oscOn", col).textContent = o.on ? "ON" : "OFF";
    $('[data-lv="' + i + '"]').textContent = Math.round(o.mix * 100) + "%";
    $('[data-out="' + i + '_coarse"]').textContent = (o.coarse > 0 ? "+" : "") + Math.round(o.coarse) + " st";
    $('[data-out="' + i + '_fine"]').textContent = fmtCents(o.fine);
    $('[data-out="' + i + '_mix"]').textContent = Math.round(o.mix * 100) + "%";
    $('[data-out="' + i + '_detune"]').textContent = Math.round(o.detune) + " ct";
    const sl = $('input[data-osc="' + i + '"][data-key="mix"]', col);
    if (sl) sl.value = Math.round(o.mix * 100);
    const sc = $('input[data-osc="' + i + '"][data-key="coarse"]', col);
    if (sc) sc.value = o.coarse;
    const sf = $('input[data-osc="' + i + '"][data-key="fine"]', col);
    if (sf) sf.value = o.fine;
    const sd = $('input[data-osc="' + i + '"][data-key="detune"]', col);
    if (sd) sd.value = o.detune;
    const po = $('[data-out="' + i + '_pan"]');
    if (po) po.textContent = (o.pan == null || !isFinite(o.pan)) ? "AUTO"
      : (o.pan === 0 ? "C" : (o.pan < 0 ? Math.round(-o.pan * 100) + "L" : Math.round(o.pan * 100) + "R"));
    const ph = $('[data-out="' + i + '_phase"]');
    if (ph) ph.textContent = Math.round((o.phase || 0) * 100) + "%";
    const spa = $('input[data-osc="' + i + '"][data-key="pan"]', col);
    if (spa) spa.value = Math.round((o.pan == null ? 0 : o.pan) * 100);
    const sph = $('input[data-osc="' + i + '"][data-key="phase"]', col);
    if (sph) sph.value = Math.round((o.phase || 0) * 100);
  }
  paintOscKnobs();
}

/* ---------------------------------------------------------------
   FX RACK UI
   --------------------------------------------------------------- */
const FX_DEFS = [
  { key: "dist", name: "DISTORTION", params: [
      { k: "drive", label: "Drive", min: 0, max: 1, fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "tone",  label: "Tone",  min: 0, max: 1, fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "mix",   label: "Mix",   min: 0, max: 1, fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "level", label: "Level", min: 0, max: 1, fmt: function(v) { return Math.round(v * 100) + "%"; } }
    ], sel: { k: "shape", label: "Shape", opts: [["soft", "SOFT / TAPE"], ["hard", "HARD CLIP"], ["fold", "WAVE FOLD"]] } },

  { key: "chor", name: "CHORUS", params: [
      { k: "rate",   label: "Rate",  min: 0.02, max: 8,  fmt: function(v) { return v.toFixed(2) + " Hz"; } },
      { k: "depth",  label: "Depth", min: 0, max: 1,     fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "voices", label: "Voices", min: 1, max: 3, step: 1, fmt: function(v) { return Math.round(v) + " V"; } },
      { k: "spread", label: "Spread", min: 0, max: 1,    fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "mix",    label: "Mix",   min: 0, max: 1,     fmt: function(v) { return Math.round(v * 100) + "%"; } }
    ] },

  { key: "phas", name: "PHASER", params: [
      { k: "rate",     label: "Rate",     min: 0.02, max: 8, fmt: function(v) { return v.toFixed(2) + " Hz"; } },
      { k: "depth",    label: "Depth",    min: 0, max: 1,    fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "feedback", label: "Feedback", min: 0, max: 0.92, fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "mix",      label: "Mix",      min: 0, max: 1,    fmt: function(v) { return Math.round(v * 100) + "%"; } }
    ] },

  { key: "dly", name: "DELAY", params: [
      { k: "time",     label: "Time",     min: 0.02, max: 1.5, fmt: function(v) { return Math.round(v * 1000) + " ms"; } },
      { k: "feedback", label: "Feedback", min: 0, max: 0.92,   fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "damp",     label: "Damp",     min: 300, max: 16000, fmt: function(v) { return fmtHzShort(v); } },
      { k: "mix",      label: "Mix",      min: 0, max: 1,      fmt: function(v) { return Math.round(v * 100) + "%"; } }
    ], sel: { k: "sync", label: "Sync", opts: [["1/16", "1/16"], ["1/8T", "1/8 TRIPLET"], ["1/8", "1/8"],
        ["1/8D", "1/8 DOTTED"], ["1/4", "1/4"], ["1/2", "1/2"], ["free", "FREE TIME"]] },
    toggle: { k: "pingpong", label: "PING-PONG" } },

  { key: "rev", name: "REVERB", params: [
      { k: "size",     label: "Size",     min: 0, max: 1, fmt: function(v) { return (0.35 + v * 4.2).toFixed(1) + " s"; } },
      { k: "damp",     label: "Damp",     min: 0, max: 1, fmt: function(v) { return Math.round(v * 100) + "%"; } },
      { k: "predelay", label: "Predelay", min: 0, max: 0.15, fmt: function(v) { return Math.round(v * 1000) + " ms"; } },
      { k: "mix",      label: "Mix",      min: 0, max: 1, fmt: function(v) { return Math.round(v * 100) + "%"; } }
    ] },

  { key: "comp", name: "COMP", params: [
      { k: "thresh",  label: "Thresh", min: -60, max: 0,  fmt: function(v) { return Math.round(v) + " dB"; } },
      { k: "ratio",   label: "Ratio",  min: 1, max: 20,   fmt: function(v) { return v.toFixed(1) + ":1"; } },
      { k: "attack",  label: "Attack", min: 0.001, max: 0.5, fmt: function(v) { return fmtMs(v); } },
      { k: "release", label: "Release", min: 0.01, max: 1,  fmt: function(v) { return Math.round(v * 1000) + " ms"; } },
      { k: "makeup",  label: "Makeup", min: 0, max: 1,    fmt: function(v) { return "+" + (v * 12).toFixed(1) + " dB"; } }
    ] }
];

function fxOf() { return layer().patch.fx || (layer().patch.fx = defaultFX()); }

function renderFXRack() {
  const box = $("#fxUnits");
  if (!box) return;
  const fx = fxOf();
  let html = "";
  FX_DEFS.forEach(function(def) {
    const u = fx[def.key];
    html += '<div class="fxu' + (u.on ? " on" : "") + '" data-fx="' + def.key + '">' +
      '<div class="fxuTop"><span class="nm">' + def.name + '</span>' +
      '<button class="pwr" data-fxpwr="' + def.key + '" title="Enable / bypass ' + def.name + '">' + (u.on ? "ON" : "OFF") + '</button></div>';
    if (def.sel) {
      html += '<select data-fxsel="' + def.key + '" data-fxkey="' + def.sel.k + '">' +
        def.sel.opts.map(function(o) {
          return '<option value="' + o[0] + '"' + (u[def.sel.k] === o[0] ? " selected" : "") + '>' + o[1] + '</option>';
        }).join("") + '</select>';
    }
    html += '<div class="fxParams">';
    def.params.forEach(function(p) {
      const val = u[p.k];
      const min = p.min, max = p.max, step = p.step || ((max - min) / 1000);
      html += '<div class="ctl"><div class="ctlTop"><span>' + p.label + '</span>' +
        '<span class="v" data-fxv="' + def.key + "." + p.k + '">' + p.fmt(val) + '</span></div>' +
        '<input type="range" data-fxp="' + def.key + '" data-fxk="' + p.k + '" min="' + min + '" max="' + max +
        '" step="' + step + '" value="' + val + '"></div>';
    });
    html += '</div>';
    if (def.toggle) {
      html += '<button class="ghost-on" data-fxtog="' + def.key + "." + def.toggle.k + '" style="height:16px;font-size:7.5px;' +
        (u[def.toggle.k] ? "" : "opacity:.55") + '">' + def.toggle.label + '</button>';
    }
    html += '</div>';
  });
  box.innerHTML = html;

  // power
  $$("#fxUnits .pwr").forEach(function(b) {
    b.addEventListener("click", function(e) {
      e.stopPropagation();
      const k = b.dataset.fxpwr;
      pushHistory("fx power");
      fxOf()[k].on = !fxOf()[k].on;
      commitHistory();
      renderFXRack(); syncPatchUI(); toast(k.toUpperCase() + (fxOf()[k].on ? " ON" : " BYPASSED"));
    });
  });
  // selects
  $$("#fxUnits select[data-fxsel]").forEach(function(sel) {
    sel.addEventListener("change", function() {
      pushHistory("fx select");
      fxOf()[sel.dataset.fxsel][sel.dataset.fxkey] = sel.value;
      commitHistory(); syncPatchUI();
    });
  });
  // sliders
  $$("#fxUnits input[data-fxp]").forEach(function(inp) {
    inp.addEventListener("input", function() {
      const k = inp.dataset.fxp, p = inp.dataset.fxk;
      const v = +inp.value;
      fxOf()[k][p] = v;
      const def = FX_DEFS.filter(function(d) { return d.key === k; })[0];
      const pd = def.params.filter(function(x) { return x.k === p; })[0];
      const lbl = box.querySelector('[data-fxv="' + k + "." + p + '"]');
      if (lbl) lbl.textContent = pd.fmt(v);
      syncPatchUI({skipFX:true});
    });
    inp.addEventListener("pointerdown", function(e) { if (e.button === 0) pushHistory("fx"); });
    inp.addEventListener("change", function() { commitHistory(); });
    const def=FX_DEFS.find(d=>d.key===inp.dataset.fxp),param=def.params.find(p=>p.k===inp.dataset.fxk);
    VantaKnob.attach(inp,{defaultValue:defaultFX()[def.key][param.k],label:def.name+' '+param.label,format:param.fmt});
  });
  // toggles
  $$("#fxUnits [data-fxtog]").forEach(function(b) {
    b.addEventListener("click", function() {
      const parts = b.dataset.fxtog.split(".");
      pushHistory("fx toggle");
      fxOf()[parts[0]][parts[1]] = fxOf()[parts[0]][parts[1]] ? 0 : 1;
      commitHistory(); renderFXRack(); syncPatchUI();
    });
  });
}

function fxRandomize() {
  const fx = fxOf();
  const chance = function(p) { return Math.random() < p; };
  fx.dist.on = chance(0.6);
  fx.dist.drive = 0.1 + Math.random() * 0.7;
  fx.dist.shape = ["soft", "hard", "fold"][Math.floor(Math.random() * 3)];
  fx.chor.on = chance(0.5); fx.chor.rate = 0.1 + Math.random() * 2; fx.chor.depth = 0.2 + Math.random() * 0.6;
  fx.chor.voices = 1 + Math.floor(Math.random() * 3); fx.chor.mix = 0.2 + Math.random() * 0.4;
  fx.phas.on = chance(0.35); fx.phas.rate = 0.05 + Math.random() * 1.2; fx.phas.feedback = 0.1 + Math.random() * 0.5;
  fx.dly.on = chance(0.7); fx.dly.sync = ["1/16", "1/8", "1/8D", "1/4"][Math.floor(Math.random() * 4)];
  fx.dly.feedback = 0.2 + Math.random() * 0.4; fx.dly.mix = 0.12 + Math.random() * 0.25;
  fx.rev.on = chance(0.6); fx.rev.size = 0.2 + Math.random() * 0.7; fx.rev.mix = 0.1 + Math.random() * 0.3;
  fx.comp.on = chance(0.4); fx.comp.thresh = -30 + Math.random() * 20; fx.comp.ratio = 2 + Math.random() * 6;
  fx.comp.makeup = 0.1 + Math.random() * 0.3;
  syncPatchUI(); renderFXRack();
  toast("FX CHAIN RANDOMISED");
}
function fxBypassAll() {
  const fx = fxOf();
  Object.keys(fx).forEach(function(k) { fx[k].on = false; });
  syncPatchUI(); renderFXRack();
  toast("ALL FX BYPASSED");
}
function wireFX() {
  const c = $("#fxClear"), r = $("#fxRandom");
  if (c && !c.__wired) { c.__wired = true; c.addEventListener("click", function() { pushHistory("fx bypass"); fxBypassAll(); commitHistory(); }); }
  if (r && !r.__wired) { r.__wired = true; r.addEventListener("click", function() { pushHistory("fx random"); fxRandomize(); commitHistory(); }); }
}

function syncPatchUI(options) {
  if (!layer()) return;
  const P = layer().patch;
  updateOscReadouts();
  if (state.synthOpen) drawScopes();
  // filter
  $$("#fltSeg button").forEach(function(b) { b.classList.toggle("on", b.dataset.ft === P.filter.type); });
  $("#cut").value = Math.round(sliderFromCutoff(P.filter.cutoff) * 1000);
  $("#res").value = Math.round(sliderFromRes(P.filter.q) * 1000);
  // env
  $("#atk").value = Math.round(Math.sqrt(P.env.a / 2) * 1000);
  $("#dec").value = Math.round(Math.sqrt(P.env.d / 3) * 1000);
  $("#sus").value = Math.round(P.env.s * 1000);
  $("#rel").value = Math.round(Math.sqrt(P.env.r / 4) * 1000);
  // voice
  $("#glide").value = Math.round(Math.sqrt(clamp(P.glide / 1.2, 0, 1)) * 1000);
  $("#phase").value = Math.round(P.phase * 1000);
  $("#lvl").value = Math.round(P.level * 1000);
  $("#drv").value = Math.round(P.drive * 1000);
  $$("#polySeg button").forEach(function(b) { b.classList.toggle("on", b.dataset.poly === P.poly); });
  // compact mod
  const M = P.mod || (P.mod = defaultMod());
  const modRateEl = $("#modRate"), modAmtEl = $("#modAmt"), modFenvAmtEl = $("#modFenvAmt"), modFenvDecEl = $("#modFenvDec");
  const modUniVoicesEl = $("#modUniVoices"), modUniWidthEl = $("#modUniWidth");
  if (modRateEl) modRateEl.value = Math.round((Math.log(Math.max(0.02, M.lfo.rate) / 0.02) / Math.log(1000)) * 1000);
  if (modAmtEl) modAmtEl.value = Math.round(M.lfo.depth * 1000);
  if (modFenvAmtEl) modFenvAmtEl.value = Math.round((M.fenv.amount + 1) / 2 * 1000);
  if (modFenvDecEl) modFenvDecEl.value = Math.round(Math.sqrt(clamp(M.fenv.decay / 2, 0, 1)) * 1000);
  if (modUniVoicesEl) modUniVoicesEl.value = String(M.unison.voices);
  if (modUniWidthEl) modUniWidthEl.value = Math.round(clamp((M.unison.detune / 50 + M.unison.spread) / 2, 0, 1) * 1000);
  const modLfoOn = $("#modLfoOn"), modTarget = $("#modTarget"), modShape = $("#modShape");
  if (modLfoOn) modLfoOn.classList.toggle("on", !!M.lfo.on);
  if (modTarget) modTarget.value = M.lfo.target;
  if (modShape) modShape.value = M.lfo.shape;
  // labels
  $("#cutV").textContent = fmtHz(P.filter.cutoff);
  $("#resV").textContent = P.filter.q.toFixed(2);
  $("#atkV").textContent = fmtMs(P.env.a);
  $("#decV").textContent = fmtMs(P.env.d);
  $("#susV").textContent = Math.round(P.env.s * 100) + "%";
  $("#relV").textContent = fmtMs(P.env.r);
  $("#glideV").textContent = Math.round(P.glide * 1000) + " ms";
  $("#phaseV").textContent = Math.round(P.phase * 360) + "\u00b0";
  $("#lvlV").textContent = Math.round(P.level * 100) + "%";
  $("#drvV").textContent = Math.round(P.drive * 100) + "%";
  $("#polyRead").textContent = P.poly === "poly" ? "POLY" : "MONO LEGATO";
  $("#fltRead").textContent = (P.filter.type === "lowpass" ? "LP " : P.filter.type === "highpass" ? "HP " : P.filter.type === "notch" ? "NT " : "BP ") + fmtHzShort(P.filter.cutoff);
  const M2 = P.mod || defaultMod();
  const modRateV = $("#modRateV"), modAmtV = $("#modAmtV"), modFenvAmtV = $("#modFenvAmtV"), modFenvDecV = $("#modFenvDecV");
  const modUniVoicesV = $("#modUniVoicesV"), modUniWidthV = $("#modUniWidthV"), modRead = $("#modRead");
  if (modRateV) modRateV.textContent = M2.lfo.rate.toFixed(2) + " Hz";
  if (modAmtV) modAmtV.textContent = Math.round(M2.lfo.depth * 100) + "%";
  if (modFenvAmtV) modFenvAmtV.textContent = Math.round(M2.fenv.amount * 100) + "%";
  if (modFenvDecV) modFenvDecV.textContent = fmtMs(M2.fenv.decay);
  if (modUniVoicesV) modUniVoicesV.textContent = String(M2.unison.voices);
  if (modUniWidthV) modUniWidthV.textContent = Math.round(clamp((M2.unison.detune / 50 + M2.unison.spread) / 2, 0, 1) * 100) + "%";
  if (modRead) modRead.textContent = M2.lfo.on ? ("LFO " + M2.lfo.target.toUpperCase() + " " + Math.round(M2.lfo.depth * 100) + "%") : "LFO OFF";
  $("#synthLayerTxt").textContent = "LAYER " + (state.active + 1) + " \u00b7 " + layer().name;
  if (!options || !options.skipFX) { renderFXRack(); wireFX(); }
  $$("#synthBody input.vantaKnobInput").forEach(function(input){if(input.__vantaKnob)input.__vantaKnob.refresh()});
  $("#synthDot").style.background = colorHex(layer().color);
  $("#sMute").classList.toggle("on", layer().muted);
  $("#sSolo").classList.toggle("on", layer().solo);
  drawEnv();
}

function fmtHz(hz) { return hz >= 1000 ? (hz / 1000).toFixed(2) + " kHz" : Math.round(hz) + " Hz"; }
function fmtHzShort(hz) { return hz >= 1000 ? (hz / 1000).toFixed(1) + "k" : Math.round(hz) + ""; }
function fmtMs(s) { return s >= 1 ? s.toFixed(2) + " s" : Math.round(s * 1000) + " ms"; }
function colorHex(c) { return colorDef(c).fill; }

/* Each note colour button wears the actual swatch it will draw, and the label
   follows the theme's name for that slot (RED / PAPER / LIME ...). */
function syncColorSwatches() {
  const pal = paletteOf(state.theme);
  const targets = ["#colorSeg button", "#npColorSeg button", "#synthColorSeg button"];
  targets.forEach(function(q) {
    $$(q).forEach(function(b) {
      const id = b.dataset.color;
      const d = colorDef(id);
      const on = b.classList.contains("on");
      b.style.background = d.fill;
      b.style.borderColor = on ? T.v("red") : T.v("line2");
      b.style.color = lumInk(d.fill);
      if (d.short) b.textContent = d.short;
      b.title = d.label + " notes (C to cycle)";
    });
  });
}

/* re-render the roll whenever the palette family changes */
function repaintPalette() {
  syncColorSwatches();
  requestDraw();
  requestLaneDraw();
  try { if (typeof syncLayerUI === "function") syncLayerUI(); } catch (e) {}
}

/* env curve */
function drawEnv() {
  const cv = $("#envCanvas");
  if (!cv || !cv.clientWidth) return;
  const w = cv.clientWidth, h = cv.clientHeight || 62;
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = T.v("cvBg");
  ctx.fillRect(0, 0, w, h);
  // grid
  ctx.fillStyle = T.v("cvGrid");
  for (let i = 1; i < 8; i++) ctx.fillRect(Math.round(w * i / 8) + 0.5, 0, 1, h);
  for (let i = 1; i < 4; i++) ctx.fillRect(0, Math.round(h * i / 4) + 0.5, w, 1);

  const P = layer() ? layer().patch.env : { a: 0.01, d: 0.2, s: 0.7, r: 0.2 };
  const pad = 3, iw = w - pad * 2, ih = h - pad * 2;
  const total = P.a + P.d + 0.9 + P.r;
  const aw = (P.a / total) * iw, dw = (P.d / total) * iw, sw = (0.9 / total) * iw, rw = (P.r / total) * iw;
  const x0 = pad, ya = pad, ys = pad + ih * (1 - P.s);
  ctx.beginPath();
  ctx.moveTo(x0, pad + ih);
  ctx.lineTo(x0 + aw, ya);
  ctx.lineTo(x0 + aw + dw, ys);
  ctx.lineTo(x0 + aw + dw + sw, ys);
  ctx.lineTo(x0 + aw + dw + sw + rw, pad + ih);
  ctx.strokeStyle = T.v("red");
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineTo(x0 + aw + dw + sw + rw, pad + ih);
  ctx.lineTo(x0, pad + ih);
  ctx.closePath();
  ctx.fillStyle = "rgba(" + T.v("hot") + ",.11)";
  ctx.fill();
  // handles
  [[x0 + aw, ya], [x0 + aw + dw, ys], [x0 + aw + dw + sw, ys], [x0 + aw + dw + sw + rw, pad + ih]].forEach(function(p) {
    ctx.fillStyle = T.v("hi");
    ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3);
  });
  // labels
  ctx.fillStyle = T.v("line3");
  ctx.font = "7px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText("A", x0 + 1, h - 3);
  ctx.textAlign = "right";
  ctx.fillText("R", w - 3, h - 3);
}

/* wire filter / env / voice controls */
function wireSynthControls() {
  // Two views only change presentation, never the layer patch or its audio.
  const synthBody = $("#synthBody"), sound = $("#synthSound"), advanced = $("#synthAdvanced");
  function setSynthView(isAdvanced) {
    synthBody.classList.toggle("advanced", isAdvanced);
    sound.classList.toggle("on", !isAdvanced); advanced.classList.toggle("on", isAdvanced);
    sound.setAttribute("aria-pressed", String(!isAdvanced));
    advanced.setAttribute("aria-pressed", String(isAdvanced));
    $("#synthNavHint").textContent = isAdvanced ? "OSCILLATOR DETAILS · MODULATION · VOICE" : "OSCILLATORS · FILTER · ENVELOPE";
    const scroller = $("#synth .vwin-content"); if (scroller) scroller.scrollTop = 0;
    if (typeof drawScopes === "function") drawScopes();
  }
  sound.addEventListener("click", function() { setSynthView(false); });
  advanced.addEventListener("click", function() { setSynthView(true); });
  $("#synthFx").addEventListener("click", function() { $("#btnFx").click(); });
  $$("#fltSeg button").forEach(function(b) {
    b.addEventListener("click", function() {
      layer().patch.filter.type = b.dataset.ft;
      syncPatchUI();
    });
  });
  const bind = function(sel, fn, histLabel) {
    const el = $(sel);
    el.addEventListener("pointerdown", function(e) { if (e.button === 0) pushHistory(histLabel || "patch"); });
    el.addEventListener("input", function() { fn(+el.value / 1000); syncPatchUI(); });
  };
  bind("#cut", function(v) { layer().patch.filter.cutoff = clamp(cutoffFromSlider(v), 20, 20000); });
  bind("#res", function(v) { layer().patch.filter.q = clamp(resFromSlider(v), 0.1, 24); });
  bind("#atk", function(v) { layer().patch.env.a = clamp(v * v * 2, 0.001, 2); });
  bind("#dec", function(v) { layer().patch.env.d = clamp(v * v * 3, 0.005, 3); });
  bind("#sus", function(v) { layer().patch.env.s = clamp(v, 0, 1); });
  bind("#rel", function(v) { layer().patch.env.r = clamp(v * v * 4, 0.005, 4); });
  bind("#glide", function(v) { layer().patch.glide = clamp(v * v * 1.2, 0, 1.2); });
  bind("#phase", function(v) { layer().patch.phase = clamp(v, 0, 1); });
  bind("#lvl", function(v) { layer().patch.level = clamp(v, 0, 1); });
  bind("#drv", function(v) { layer().patch.drive = clamp(v, 0, 1); });
  bind("#modRate", function(v) { layer().patch.mod.lfo.rate = clamp(0.02 * Math.pow(1000, v), 0.02, 20); });
  bind("#modAmt", function(v) { layer().patch.mod.lfo.depth = clamp(v, 0, 1); });
  bind("#modFenvAmt", function(v) { layer().patch.mod.fenv.amount = clamp(v * 2 - 1, -1, 1); });
  bind("#modFenvDec", function(v) { layer().patch.mod.fenv.decay = clamp(v * v * 2, 0.01, 2); });
  bind("#modUniWidth", function(v) {
    layer().patch.mod.unison.detune = clamp(v * 50, 0, 50);
    layer().patch.mod.unison.spread = clamp(v, 0, 1);
  });
  const defaults=defaultPatch();
  const knobDefaults={cut:Math.round(sliderFromCutoff(defaults.filter.cutoff)*1000),res:Math.round(sliderFromRes(defaults.filter.q)*1000),atk:Math.round(Math.sqrt(defaults.env.a/2)*1000),dec:Math.round(Math.sqrt(defaults.env.d/3)*1000),sus:defaults.env.s*1000,rel:Math.round(Math.sqrt(defaults.env.r/4)*1000),glide:0,phase:0,lvl:800,drv:0,modRate:Math.round(Math.log(defaults.mod.lfo.rate/.02)/Math.log(1000)*1000),modAmt:0,modFenvAmt:500,modFenvDec:Math.round(Math.sqrt(defaults.mod.fenv.decay/2)*1000),modUniVoices:1,modUniWidth:Math.round((defaults.mod.unison.detune/50+defaults.mod.unison.spread)/2*1000)};
  function resetSynthKnob(id){const p=layer().patch,d=defaults;switch(id){case 'cut':p.filter.cutoff=d.filter.cutoff;break;case 'res':p.filter.q=d.filter.q;break;case 'atk':p.env.a=d.env.a;break;case 'dec':p.env.d=d.env.d;break;case 'sus':p.env.s=d.env.s;break;case 'rel':p.env.r=d.env.r;break;case 'glide':p.glide=d.glide;break;case 'phase':p.phase=d.phase;break;case 'lvl':p.level=d.level;break;case 'drv':p.drive=d.drive;break;case 'modRate':p.mod.lfo.rate=d.mod.lfo.rate;break;case 'modAmt':p.mod.lfo.depth=d.mod.lfo.depth;break;case 'modFenvAmt':p.mod.fenv.amount=d.mod.fenv.amount;break;case 'modFenvDec':p.mod.fenv.decay=d.mod.fenv.decay;break;case 'modUniVoices':p.mod.unison.voices=d.mod.unison.voices;break;case 'modUniWidth':p.mod.unison.detune=d.mod.unison.detune;p.mod.unison.spread=d.mod.unison.spread;break}syncPatchUI({skipFX:true})}
  Object.keys(knobDefaults).forEach(function(id){const input=document.getElementById(id);if(!input)return;const cell=input.closest('.ctl'),label=cell.querySelector('.lbl'),read=cell.querySelector('.v');cell.classList.add('synthRotary');VantaKnob.attach(input,{defaultValue:knobDefaults[id],label:'Synth '+(label?label.textContent:id),bipolar:id==='modFenvAmt',center:id==='modFenvAmt'?500:0,onReset:function(){resetSynthKnob(id)},format:function(v){return read&&read.textContent||String(v)}})});
  const modLfoOn = $("#modLfoOn"), modTarget = $("#modTarget"), modShape = $("#modShape"), modUniVoices = $("#modUniVoices");
  if (modLfoOn) modLfoOn.addEventListener("click", function() {
    pushHistory("mod lfo");
    layer().patch.mod.lfo.on = !layer().patch.mod.lfo.on;
    if (layer().patch.mod.lfo.on && layer().patch.mod.lfo.depth <= 0.001) layer().patch.mod.lfo.depth = 0.35;
    commitHistory(); syncPatchUI();
  });
  if (modTarget) modTarget.addEventListener("change", function() {
    pushHistory("mod target");
    layer().patch.mod.lfo.target = this.value;
    commitHistory(); syncPatchUI();
  });
  if (modShape) modShape.addEventListener("change", function() {
    pushHistory("mod shape");
    layer().patch.mod.lfo.shape = this.value;
    commitHistory(); syncPatchUI();
  });
  if (modUniVoices) {
    modUniVoices.addEventListener("pointerdown", function(e) { if (e.button === 0) pushHistory("mod unison"); });
    modUniVoices.addEventListener("input", function() {
      layer().patch.mod.unison.voices = clamp(Math.round(+this.value), 1, 4);
      syncPatchUI();
    });
    modUniVoices.addEventListener("change", function() { commitHistory(); });
  }
  $$("#polySeg button").forEach(function(b) {
    b.addEventListener("click", function() {
      layer().patch.poly = b.dataset.poly;
      syncPatchUI();
      toast(b.dataset.poly === "poly" ? "POLYPHONIC" : "MONO LEGATO");
    });
  });
  $("#sClose").addEventListener("click", function() { toggleSynth(false); });
  $("#sMute").addEventListener("click", toggleMute);
  $("#sSolo").addEventListener("click", toggleSolo);
  $("#sPrev").addEventListener("click", function() { switchLayer(-1); });
  $("#sNext").addEventListener("click", function() { switchLayer(1); });
  $("#sPlus").addEventListener("click", addLayer);
  $("#sMinus").addEventListener("click", deleteLayer);
  $("#backdrop").addEventListener("pointerdown", function(e) {
    if (e.target === $("#backdrop")) toggleSynth(false);
  });
}

function previewPing() {
  const ctx = ac();
  const P = layer().patch;
  const v = createVoice(ctx, masterChain(ctx), P, 60, ctx.currentTime, { vel: 0.8 });
  v.release(ctx.currentTime + 0.18);
}

function toggleSynth(force) {
  if (typeof closeMenu === "function") closeMenu();
  const open = force === undefined ? !state.synthOpen : force;
  if (window.__vwin) {                 /* floating-window system (14) */
    __vwin.toggle("synth", open);
    if (open) syncPatchUI();
    if (!open && live.lastMono) { live.lastMono.stopNow(ac().currentTime); live.lastMono = null; }
    return;
  }
  state.synthOpen = open;
  $("#backdrop").classList.toggle("show", open);
  if (open) syncPatchUI();
  if (!open && live.lastMono) { live.lastMono.stopNow(ac().currentTime); live.lastMono = null; }
}

/* ---------------------------------------------------------------
   DRUM MACHINE PANEL (rendering + interaction)
   --------------------------------------------------------------- */
const drumUI = { sel: 0, hit: {}, hitTimers: {} };

function ensureDrumLayerSafe(withPattern) {
  const had = !!drumLayer();
  const L = ensureDrumLayer(withPattern);
  if (!had) {
    // keep the drum layer last so layer switching stays guitar-hero simple
    const i = drumLayerIndex();
    if (i >= 0 && i !== state.layers.length - 1) {
      state.layers.splice(i, 1);
      state.layers.push(L);
    }
    syncLayerUI();
  }
  return L;
}

function openDrums(force) {
  if (typeof closeMenu === "function") closeMenu();
  ac();
  const open = force === undefined ? !state.drumOpen : force;
  if (window.__vwin) {                 /* floating-window system (14) */
    __vwin.toggle("drum", open);
    if (!open && typeof closeSampleBrowser === "function") closeSampleBrowser();
    return;
  }
  if (open) ensureDrumLayerSafe(true);
  state.drumOpen = open;
  $("#drumPanel").classList.toggle("show", open);
  if (open) { renderDrumPanel(); }
  else { closeSampleBrowser(); }
}

function padLabel(i) {
  const d = state.drums[i];
  if (!d) return "";
  const tag = d.src === "FILE" ? "SAMPLE" : "SYNTH";
  return '<div class="pn">PAD ' + (i + 1) + ' &middot; ' + tag + '</div>' +
    '<div class="pname">' + escapeHtml(d.name) + '</div>' +
    '<div class="ps">' + (d.error ? escapeHtml(d.error) : (d.fileName ? escapeHtml(d.fileName) : "BUILT-IN")) + '</div>';
}
function escapeHtml(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, function(c) {
    return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
  });
}

function renderDrumPanel() {
  const grid = $("#padGrid");
  if (!grid) return;
  const L = drumLayer();
  let html = "";
  for (let i = 0; i < state.drums.length; i++) {
    const d = state.drums[i];
    if (state.drumGroup && (d.group || "") !== state.drumGroup) continue;
    const count = L ? L.notes.filter(function(n) { return PITCH_MAX - n.pitch === i && n.start < PATTERN_LEN * 8; }).length : 0;
    html += '<div class="pad' + (drumUI.sel === i ? " sel" : "") + (d.muted ? " muted" : "") + ((drumUI.groupSel && drumUI.groupSel.has(i)) ? " gsel" : "") +
      '" data-pad="' + i + '" role="button" tabindex="0" title="Click to preview; drop a sample; Alt-click to mute; right-click to clear notes" aria-label="Select and preview ' + escapeHtml(d.name) + '">' + padLabel(i) +
      '<div class="pi">' + (count ? "\u25cf" + count : "") + '</div>' +
      '<div class="meter"><i id="pm' + i + '"></i></div>' +
      '<div class="drop">DROP</div></div>';
  }
  grid.innerHTML = html;
  $("#drumMuteBtn").classList.toggle("on", !!(L && L.muted));
  renderInspector();
  if (window.__flbRender) window.__flbRender(); else renderKitTree();
  renderPatternBar();
  renderStepGrid();
  wireModeSwitch();
  wirePadEvents();
  if (window.__renderPadGroups) window.__renderPadGroups();
}

/* ---------- step sequencer (16ths x 2 bars) ---------- */
const STEP_RES = 0.25, STEP_COUNT = 32;

function stepIndexFor(beat) {
  const i = Math.round(beat / STEP_RES);
  return i >= 0 ? i % STEP_COUNT : -1;
}
/* paint a pattern's hits straight onto the step grid (used while a drum song
   plays, so the grid shows the pattern you are hearing without editing data) */
function paintPatternOnGrid(p, liveStep) {
  const on = {};
  Object.keys(p.blocks || {}).forEach(function(k) {
    p.blocks[k].forEach(function(h) {
      (on[+k + ":" + h[0]] = on[+k + ":" + h[0]] || []).push(h[1]);
    });
  });
  $$("#stepGrid .step").forEach(function(el) {
    const key = el.dataset.pad + ":" + el.dataset.step;
    const has = !!on[key];
    el.classList.toggle("on", has);
    if (el.getAttribute("aria-pressed") !== String(has)) el.setAttribute("aria-pressed", String(has));
    el.classList.toggle("ghost", has && on[key][0] < 70);
    el.classList.toggle("play", +el.dataset.step === liveStep);
  });
}

function patternHitCount(p) {
  let n = 0;
  Object.keys(p.blocks || {}).forEach(function(k) { n += p.blocks[k].length; });
  return n;
}

function renderPatternBar() {
  const bar = $("#patternBar");
  if (!bar) return;
  const S = state.drumSong;
  let html = "";
  S.patterns.forEach(function(p, i) {
    html += '<div class="pat' + (i === S.current && S.mode === "pattern" ? " on" : "") + '" data-pat="' + i + '">' +
      '<span class="pn">' + escapeHtml(p.name || ("PATTERN " + PATTERN_NAMES[i])) + '</span>' +
      '<span class="pc">' + patternHitCount(p) + ' HITS' + (S.mode === "pattern" && i === S.current ? " \u00b7 EDITING" : "") + '</span></div>';
  });
  html += '<div id="patBtns">' +
    '<button id="patAdd" title="New pattern">+ NEW</button>' +
    '<button id="patDup" title="Duplicate current pattern">DUPL</button>' +
    '<button id="patDel" class="danger" title="Delete current pattern">DEL</button>' +
    '<button id="patToSong" title="Append the selected pattern to the song">&#8594; SONG</button>' +
    '</div>';
  bar.innerHTML = html;
  $$("#patternBar .pat").forEach(function(el) {
    el.addEventListener("click", function() { selectPattern(+el.dataset.pat); });
  });
  $("#patAdd").addEventListener("click", addPattern);
  $("#patDup").addEventListener("click", duplicatePattern);
  $("#patDel").addEventListener("click", deletePattern);
  $("#patToSong").addEventListener("click", function() {
    if (state.drumSong.mode !== "song") setDrumMode("song");
    arrangeAdd(state.drumSong.current);
  });
  renderSongStrip();
}

function renderSongStrip() {
  const strip = $("#songStrip");
  if (!strip) return;
  const S = state.drumSong;
  let html = "";
  const cnt = $("#songCount");
  if (cnt) {
    const slots = S.arrangement.length;
    const bars = Math.ceil(PATTERN_LEN * S.arrangement.reduce(function(a, sl) { return a + (sl.repeats || 1); }, 0) / state.beatsPerBar);
    cnt.textContent = (S.mode === "song" ? slots + " SLOT" + (slots === 1 ? "" : "S") + " \u00b7 " + bars + " BAR" + (bars === 1 ? "" : "S") : "PATTERN MODE");
  }
  $("#stepWrap").classList.toggle("readonly", S.mode === "song");
  $("#drumBox").classList.toggle("drum-song-mode", S.mode === "song");
  $("#drumEditHint").textContent = S.mode === "song" ? "SWITCH TO PATTERN TO EDIT" : "CLICK STEPS TO BUILD A BEAT";
  $$("#stepGrid .step").forEach(function(el) { el.setAttribute("aria-disabled", String(S.mode === "song")); });
  if (S.mode === "pattern") {
    strip.innerHTML = '<div id="songHint">PATTERN MODE &mdash; THE DRUM MACHINE LOOPS <b style="color:var(--hi);margin:0 5px">' +
      escapeHtml((currentPattern() || {}).name || "PATTERN A") + '</b> &nbsp;&middot;&nbsp; HIT <b style="color:var(--accentTxt2);margin:0 5px">SONG</b> TO CHAIN PATTERNS INTO A SONG</div>';
    return;
  }
  S.arrangement.forEach(function(sl, i) {
    const p = findPattern(sl.pattern);
    const beatsPer = PATTERN_LEN * (sl.repeats || 1);
    html += '<div class="slot" data-slot="' + i + '" title="Click to audition this slot">' +
      '<span class="sn">' + escapeHtml(p ? p.name : "?") + '</span>' +
      '<span class="sr">' + (sl.repeats || 1) + '\u00d7 &middot; ' + (beatsPer / state.beatsPerBar).toFixed(beatsPer % state.beatsPerBar ? 1 : 0) + ' bar</span>' +
      '<span class="sx" data-rm="' + i + '" title="Remove slot">&#10005;</span>' +
      '<span class="mv"><span data-left="' + i + '" title="Move left">&#9664;</span><span data-right="' + i + '" title="Move right">&#9654;</span></span>' +
      '</div>';
  });
  if (!S.arrangement.length) html += '<div id="songHint">SONG IS EMPTY &mdash; PRESS + OR &ldquo;&#8594; SONG&rdquo; ON A PATTERN</div>';
  html += '<div id="songAdd" title="Append the selected pattern">+</div>';
  html += '<div id="songHint" style="margin-left:auto">CLICK = AUDITION &middot; &#9664;&#9654; REORDER &middot; &#10005; REMOVE</div>';
  strip.innerHTML = html;

  // highlight the slot the playhead is inside
  if (state.playing && S.mode === "song") {
    const ph = currentPlayhead();
    let acc = 0, liveSlot = -1;
    S.arrangement.forEach(function(sl, i) {
      const len = PATTERN_LEN * (sl.repeats || 1);
      if (ph >= acc && ph < acc + len) liveSlot = i;
      acc += len;
    });
    if (liveSlot >= 0) {
      const el = $$("#songStrip .slot")[liveSlot];
      if (el) el.classList.add("playing");
    }
  }
  $$("#songStrip .slot").forEach(function(el) {
    const i = +el.dataset.slot;
    el.addEventListener("click", function(e) {
      if (e.target.dataset.rm != null) { arrangeRemove(+e.target.dataset.rm); return; }
      if (e.target.dataset.left != null) { arrangeMove(+e.target.dataset.left, -1); return; }
      if (e.target.dataset.right != null) { arrangeMove(+e.target.dataset.right, 1); return; }
      // clicking the body selects the pattern and auditions the slot
      const sl = state.drumSong.arrangement[i];
      const pi = state.drumSong.patterns.findIndex(function(p) { return sl && p.id === sl.pattern; });
      if (pi >= 0) { state.drumSong.current = pi; }
      arrangeAudition(i);
      renderPatternBar();
    });
    el.addEventListener("dblclick", function() {
      // cycle the repeat count of this slot
      const sl = state.drumSong.arrangement[i];
      if (sl) arrangeSetSlot(i, null, (sl.repeats || 1) % 8 + 1);
    });
  });
  const add = $("#songAdd");
  if (add) add.addEventListener("click", function() { arrangeAdd(state.drumSong.current); });
}

function renderStepGrid() {
  const grid = $("#stepGrid");
  if (!grid) return;
  let html = "";
  for (let r = 0; r < state.drums.length; r++) {
    if (state.drumGroup && (state.drums[r].group || "") !== state.drumGroup) continue;
    for (let c = 0; c < STEP_COUNT; c++) {
      html += '<div class="step' + (c % 16 === 0 ? " bbar" : c % 4 === 0 ? " b4" : "") +
        '" data-pad="' + r + '" data-step="' + c + '" role="button" tabindex="0" aria-pressed="false" aria-label="' +
        escapeHtml(state.drums[r].name) + " · step " + (c + 1) + '" title="' +
        escapeHtml(state.drums[r].name) + " · step " + (c + 1) + '"></div>';
    }
  }
  grid.innerHTML = html;
  syncStepGrid._cur = null; // the DOM was replaced, even if the pattern is unchanged
  const S = state.drumSong;
  $("#stepRead").textContent = S.mode === "song"
    ? "SONG \u00b7 THE PATTERN UNDER THE PLAYHEAD"
    : "1/16 \u00b7 32 STEPS \u00b7 " + ((currentPattern() || {}).name || "PATTERN A") + " \u00b7 LOOPED";
  $$("#stepGrid .step").forEach(function(el) {
    function activate(e) {
      e.preventDefault();
      drumUI.sel = +el.dataset.pad;
      renderInspector();
      $$("#padGrid .pad").forEach(function(p) { p.classList.toggle("sel", +p.dataset.pad === drumUI.sel); });
      toggleStep(+el.dataset.pad, +el.dataset.step, e.shiftKey);
    }
    el.addEventListener("pointerdown", activate);
    el.addEventListener("keydown", function(e) {
      if (e.key === "Enter" || e.key === " ") activate(e);
    });
  });
  $$("#stepGrid .step").forEach(function(el) { el.setAttribute("aria-disabled", String(S.mode === "song")); });
  syncStepGrid();
}

function toggleStep(pad, step, soft) {
  const L = drumLayer();
  if (!L) return;
  if (state.drumSong.mode === "song") { toast("SONG MODE \u00b7 SWITCH TO PATTERN TO EDIT STEPS"); return; }
  const beat = step * STEP_RES;
  pushHistory("step");
  const hit = L.notes.filter(function(n) {
    return PITCH_MAX - n.pitch === pad && Math.abs(n.start - beat) < STEP_RES / 2;
  });
  if (hit.length && !soft) {
    L.notes = L.notes.filter(function(n) { return hit.indexOf(n) < 0; });
  } else {
    L.notes.push(makeDrumNote(pad, beat, soft ? Math.max(24, state.drumVel - 40) : state.drumVel));
    if (!soft) { playDrumVoice(ac(), masterChain(ac()), pad, ac().currentTime, state.drumVel, {}); flashPad(pad); }
  }
  commitHistory();
  capturePattern(state.drumSong.current);
  syncStepGrid(); renderPatternBar(); requestDraw(); requestLaneDraw();
}

function syncStepGrid() {
  const grid = $("#stepGrid");
  if (!grid || !state.drumOpen) return;
  const L = drumLayer();
  // In SONG mode show only the pattern at the current playhead, even when
  // stopped. Never fold every arrangement note onto the same 32 cells.
  if (state.drumSong.mode === "song") {
    const ph = state.playing ? currentPlayhead() : state.playhead;
    let acc = 0, patID = null, winStart = 0;
    state.drumSong.arrangement.forEach(function(sl) {
      const len = PATTERN_LEN * (sl.repeats || 1);
      if (ph >= acc && ph < acc + len) { patID = sl.pattern; winStart = acc; }
      acc += len;
    });
    const p = patID && findPattern(patID);
    const liveStep = state.playing && p ? Math.floor((ph - winStart) / STEP_RES) % STEP_COUNT : -1;
    if (!state.playing || p !== syncStepGrid._cur) {
      syncStepGrid._cur = p;
      paintPatternOnGrid(p || { blocks: {} }, liveStep);
    } else {
      $$("#stepGrid .step").forEach(function(el) {
        el.classList.toggle("play", +el.dataset.step === liveStep);
      });
    }
    return;
  }
  syncStepGrid._cur = null;
  let live = -1;
  if (state.playing) live = Math.floor((currentPlayhead() - drumPatRange().start) / STEP_RES) % STEP_COUNT;
  const on = {};
  if (L) L.notes.forEach(function(n) {
    const p = PITCH_MAX - n.pitch;
    const i = stepIndexFor(n.start);
    if (i >= 0) (on[p + ":" + i] = on[p + ":" + i] || []).push(n);
  });
  $$("#stepGrid .step").forEach(function(el) {
    const key = el.dataset.pad + ":" + el.dataset.step;
    const has = !!on[key];
    el.classList.toggle("on", has);
    if (el.getAttribute("aria-pressed") !== String(has)) el.setAttribute("aria-pressed", String(has));
    el.classList.toggle("ghost", has && on[key][0].vel < 70);
    el.classList.toggle("play", +el.dataset.step === live);
  });
}
setInterval(function() {
  if (!state.drumOpen) return;
  syncStepGrid();
  if (state.playing && state.drumSong.mode === "song") {
    const S = state.drumSong;
    const ph = currentPlayhead();
    let acc = 0, live = -1;
    S.arrangement.forEach(function(sl, i) {
      const len = PATTERN_LEN * (sl.repeats || 1);
      if (ph >= acc && ph < acc + len) live = i;
      acc += len;
    });
    $$("#songStrip .slot").forEach(function(el, i) { el.classList.toggle("playing", i === live); });
  }
}, 90);

function renderInspector() {
  const d = state.drums[drumUI.sel];
  if (!d) return;
  $("#inspName").textContent = d.name + (d.src === "FILE" ? " \u00b7 SAMPLE" : " \u00b7 SYNTH");
  $("#inspGain").value = Math.round((d.gain == null ? 0.9 : d.gain) * 100);
  $("#inspGainV").textContent = Math.round((d.gain == null ? 0.9 : d.gain) * 100) + "%";
  $("#inspPan").value = d.pan || 0;
  $("#inspPanV").textContent = (d.pan || 0) === 0 ? "C" : ((d.pan > 0 ? "R" : "L") + Math.abs(d.pan));
  $("#inspPitch").value = d.pitch || 0;
  $("#inspPitchV").textContent = (d.pitch > 0 ? "+" : "") + (d.pitch || 0) + " st";
  $("#inspMute").classList.toggle("on", !!d.muted);
  $("#inspMute").textContent = d.muted ? "UNMUTE" : "MUTE";
  $$(".pad").forEach(function(el) { el.classList.toggle("sel", +el.dataset.pad === drumUI.sel); });
}

/* ---- the FL-style sample browser list ---- */
function browserEntries() {
  const names = [];
  state.drums.forEach(function(d, i) { names.push({ i: i, n: d.name, user: d.src === "FILE", file: d.fileName }); });
  names.sort(function(a, b) { return a.n.localeCompare(b.n); });
  return names;
}
/* ---------------------------------------------------------------
   DRUM KIT FOLDER BROWSER  (FL-style tree + arrow-key audition)
   ---------------------------------------------------------------
   webkitdirectory gives us every file under the chosen folder, each with a
   webkitRelativePath. We build a real folder tree, render it collapsed, and
   walk it with the arrow keys; every sample row previews on highlight.
   --------------------------------------------------------------- */
const kit = {
  open: false,          // folder loaded?
  root: "",             // folder name
  tree: [],             // [{type:'folder'|'sample', name, path, depth, children, file, open}]
  flat: [],             // visible rows in render order (folders + samples)
  sel: -1,              // highlighted row index in `flat`
  cache: new WeakMap(), // File -> AudioBuffer
  preview: null,        // currently sounding preview node
  previewGain: null,
  previewToken: 0
};

const AUDIO_EXT = /\.(wav|mp3|ogg|oga|flac|m4a|aac|opus|aif|aiff)$/i;

/* Build the folder tree from a flat file list.
   `strip` = how many leading path segments belong to the picked folder itself
   (1 for webkitdirectory, 0 for drag-and-drop where paths are already relative). */
function buildKitTree(files, strip, rootLabel) {
  strip = strip == null ? 1 : strip;
  const root = { type: "folder", name: "", path: "", depth: 0, children: [], open: true };
  let rootName = rootLabel || "";
  Array.prototype.slice.call(files).forEach(function(f) {
    const rel = f.webkitRelativePath || f._relPath || f.name;
    const parts = rel.split("/").filter(function(x) { return x && x !== "."; });
    if (!rootName && parts.length > 1) rootName = parts[0];
    if (!AUDIO_EXT.test(f.name)) return;
    let node = root;
    for (let i = strip; i < parts.length - 1; i++) {
      const seg = parts[i];
      let next = null;
      for (let k = 0; k < node.children.length; k++) {
        if (node.children[k].type === "folder" && node.children[k].name === seg) { next = node.children[k]; break; }
      }
      if (!next) {
        next = { type: "folder", name: seg, path: parts.slice(strip, i + 1).join("/"), children: [], open: true };
        node.children.push(next);
      }
      node = next;
    }
    node.children.push({
      type: "sample", name: f.name, path: parts.slice(strip).join("/"),
      file: f, size: f.size
    });
  });
  // sort: folders first, then names
  (function sortNode(n) {
    n.children.sort(function(a, b) {
      if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    n.children.forEach(function(c) { if (c.type === "folder") sortNode(c); });
  })(root);

  /* If the picked folder only wraps a single folder ("/Kits" -> "Kits/808 Kit/...")
     drop that redundant level so the tree opens on the real kit contents. */
  let tree = root.children;
  if (tree.length === 1 && tree[0].type === "folder" && tree[0].children.length) {
    rootName = rootName + " \u203a " + tree[0].name;
    tree = tree[0].children;
  }
  kit.files = Array.prototype.slice.call(files).filter(function(f) { return AUDIO_EXT.test(f.name); });
  kit.root = rootName || "DRUM KIT";
  kit.tree = tree;
  kit.open = true;
  kit.sel = -1;
}

function flattenKit() {
  const out = [];
  if (kit.query) {
    /* search mode: a flat list of every sample whose name/path matches */
    const q = kit.query;
    (function walk(nodes) {
      nodes.forEach(function(n) {
        if (n.type === "folder") { walk(n.children); return; }
        const hay = (n.name + " " + (n.path || "")).toLowerCase();
        if (hay.indexOf(q) >= 0) { n.depth = 0; out.push(n); }
      });
    })(kit.tree);
    kit.flat = out;
    return out;
  }
  (function walk(nodes, depth) {
    nodes.forEach(function(n) {
      n.depth = depth;
      out.push(n);
      if (n.type === "folder" && n.open) walk(n.children, depth + 1);
    });
  })(kit.tree, 0);
  kit.flat = out;
  return out;
}

function kitStats() {
  let folders = 0, samples = 0;
  (function walk(nodes) {
    nodes.forEach(function(n) {
      if (n.type === "folder") { folders++; walk(n.children); } else samples++;
    });
  })(kit.tree);
  return { folders: folders, samples: samples };
}

function renderKitTree() {
  const box = $("#kitTree");
  if (!box) return;
  const nm = $("#kitName");
  if (nm) nm.textContent = kit.open ? kit.root : "NO FOLDER";
  if (!kit.open) {
    box.innerHTML = '<div class="kEmpty2">NO FOLDER LOADED. HIT <b>LOAD FOLDER&#8230;</b> AND PICK A DRUM FOLDER &mdash; OR DROP ONE HERE. SUBFOLDERS (808S, KICKS, SNARES, HATS&#8230;) BECOME THE TREE. <b>DRAG A ROW ONTO A PAD</b> TO LOAD IT &middot; CLICK TO AUDITION &middot; DBL-CLICK LOADS TO THE SELECTED PAD. THE FOLDER IS REMEMBERED ACROSS RELOADS.<br><button id="kitEmptyLoad">LOAD FOLDER&#8230;</button></div>';
    const eb = $("#kitEmptyLoad");
    if (eb) eb.addEventListener("click", function() { const kl = $("#kitLoad"); if (kl) kl.click(); });
    return;
  }
  const rows = flattenKit(); /* honors kit.query — the search box filters here */
  let html = "";
  if (!rows.length) {
    html = '<div class="kEmpty2">NO SAMPLES MATCH.</div>';
  }
  rows.forEach(function(n, i) {
    const vis = Math.min(n.depth, 5);
    const ind = "padding-left:" + (9 + vis * 10) + "px" + (n.depth > 5 ? ";opacity:.86" : "");
    if (n.type === "folder") {
      let count = 0;
      (function c(nodes) { nodes.forEach(function(x) { if (x.type === "folder") c(x.children); else count++; }); })(n.children);
      html += '<div class="knode folder' + (i === kit.sel ? " on" : "") + '" data-krow="' + i + '" style="' + ind + '">' +
        '<span class="kc">' + (n.open ? "\u25be" : "\u25b8") + '</span>' +
        '<span class="kn">' + escapeHtml(n.name) + '</span>' +
        '<span class="kz">' + count + '</span></div>';
    } else {
      html += '<div class="knode sample' + (i === kit.sel ? " on" : "") + '" data-krow="' + i + '" draggable="true" style="' + ind + '" title="' + escapeHtml(n.path || n.name) + '">' +
        '<span class="kc">\u00b7</span>' +
        '<canvas class="kw" width="128" height="28"></canvas>' +
        '<span class="kn">' + escapeHtml(n.name) + '</span>' +
        '<span class="kz">' + Math.max(1, Math.round((n.size || 0) / 1024)) + 'K</span>' +
        '<span class="kadd" data-kadd="' + i + '" title="Load into pad ' + (drumUI.sel + 1) + ' (Enter)">&#8629;</span></div>';
    }
  });
  box.innerHTML = html;
  $$("#kitTree .knode").forEach(function(el) {
    el.addEventListener("click", function(e) {
      const i = +el.dataset.krow;
      if (e.target.dataset.kadd != null) { kitLoadToPad(+e.target.dataset.kadd); return; }
      kit.sel = i;
      const n = kit.flat[i];
      if (n.type === "folder") { n.open = !n.open; renderKitTree(); }
      else { renderKitTree(); previewKitSample(i); }
      try { box.focus({ preventScroll: true }); } catch (err) { box.focus(); }
    });
    el.addEventListener("dblclick", function() { kitLoadToPad(+el.dataset.krow); });
  });
  /* inline waveform previews — decoded progressively in the background (10) */
  const fb = document.getElementById("flBrowser");
  if (window.__sideWave && fb && !fb.classList.contains("hidden") && !box.classList.contains("hidden")) {
    $$("#kitTree .knode.sample").forEach(function(el) {
      const n = kit.flat[+el.dataset.krow];
      const cv = el.querySelector("canvas.kw");
      if (n && cv) window.__sideWave(cv, n);
    });
  }
  // keep the highlighted row in view
  const on = box.querySelector(".knode.on");
  if (on) {
    const r = on.getBoundingClientRect(), br = box.getBoundingClientRect();
    if (r.top < br.top) box.scrollTop -= (br.top - r.top) + 4;
    else if (r.bottom > br.bottom) box.scrollTop += (r.bottom - br.bottom) + 4;
  }
}

/* decode once per File, then play a one-shot preview (always stops the last) */
function previewKitSample(rowIndex) {
  const n = kit.flat[rowIndex];
  if (!n || n.type !== "sample") return;
  stopKitPreview();
  const token = kit.previewToken;
  const ctx = ac();
  const out = masterChain(ctx);
  const g = ctx.createGain();
  g.gain.value = 0.85;
  g.connect(out);
  kit.previewGain = g;
  const play = function(buf) {
    if (token !== kit.previewToken || kit.previewGain !== g) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(g);
    src.start(0);
    kit.preview = src;
    src.onended = function() { if (kit.preview === src) { kit.preview = null; if (kit.previewGain === g) { try { g.disconnect(); } catch (e) {} kit.previewGain = null; } } };
    const nm = $("#previewName");
    if (nm) nm.textContent = n.name;
  };
  const cached = kit.cache.get(n.file);
  if (cached) { play(cached); return; }
  const rd = new FileReader();
  rd.onload = function() {
    ctx.decodeAudioData(rd.result.slice(0), function(buf) {
      kit.cache.set(n.file, buf);
      play(buf);
    }, function() { if (token === kit.previewToken) toast("DECODE FAILED \u00b7 " + n.name); });
  };
  rd.readAsArrayBuffer(n.file);
}
function stopKitPreview() {
  kit.previewToken++;
  if (kit.preview) {
    try { kit.preview.stop(); } catch (e) {}
    kit.preview = null;
  }
  if (kit.previewGain) {
    try { kit.previewGain.disconnect(); } catch (e) {}
    kit.previewGain = null;
  }
}

/* load the highlighted sample into the selected pad */
function kitLoadToPad(rowIndex) {
  const n = kit.flat[rowIndex == null ? kit.sel : rowIndex];
  if (!n) return;
  if (n.type === "folder") { n.open = !n.open; renderKitTree(); return; }
  if (n.type !== "sample") return;
  loadDrumFile(drumUI.sel, n.file);
  renderKitTree();
}

function kitStep(dir) {
  const rows = flattenKit();
  if (!rows.length) return;
  let i = kit.sel + dir;
  if (kit.sel < 0) i = dir > 0 ? 0 : rows.length - 1;
  if (i < 0) i = rows.length - 1;
  if (i >= rows.length) i = 0;
  kit.sel = i;
  renderKitTree();
  const n = kit.flat[i];
  if (n.type === "sample") previewKitSample(i);   // arrow keys audition
}

function kitFold(dir) {
  const n = kit.flat[kit.sel];
  if (!n) return;
  if (n.type === "folder") { n.open = dir > 0; renderKitTree(); return; }
  // for a sample row, move the highlight to its parent folder and act on it
  const want = dir > 0;
  for (let i = kit.sel - 1; i >= 0; i--) {
    if (kit.flat[i].type === "folder" && kit.flat[i].depth < n.depth) {
      kit.sel = i;
      kit.flat[i].open = want;
      renderKitTree();
      return;
    }
  }
}

/* ---------------------------------------------------------------
   DROPPED FOLDERS
   Drag-and-drop uses the (non-standard but universal) webkitGetAsEntry API,
   which is the only way to read a folder's whole tree from a drop.
   --------------------------------------------------------------- */
function entryToFiles(entry, path, out, done) {
  if (!entry) { done(); return; }
  if (entry.isFile) {
    entry.file(function(f) {
      try { f._relPath = (path ? path + "/" : "") + entry.name; } catch (e) {}
      out.push(f);
      done();
    }, function() { done(); });
    return;
  }
  if (entry.isDirectory) {
    const reader = entry.createReader();
    const base = (path ? path + "/" : "") + entry.name;
    const readBatch = function() {
      reader.readEntries(function(entries) {
        if (!entries.length) { done(); return; }
        let pending = entries.length;
        const tick = function() { if (--pending <= 0) readBatch(); };
        entries.forEach(function(en) { entryToFiles(en, base, out, tick); });
      }, function() { done(); });
    };
    readBatch();
    return;
  }
  done();
}

function readDroppedItems(dt, cb) {
  const items = dt && dt.items ? Array.prototype.slice.call(dt.items) : [];
  const useEntries = items.length && typeof items[0].webkitGetAsEntry === "function";
  if (!useEntries) {
    cb(Array.prototype.slice.call(dt && dt.files ? dt.files : []), false);
    return;
  }
  const entries = [];
  items.forEach(function(it) {
    if (it.kind !== "file") return;
    const en = it.webkitGetAsEntry && it.webkitGetAsEntry();
    if (en) entries.push(en);
  });
  if (!entries.length) { cb(Array.prototype.slice.call(dt.files || []), false); return; }
  const out = [];
  let pending = entries.length;
  entries.forEach(function(en) {
    entryToFiles(en, "", out, function() {
      if (--pending <= 0) cb(out, entries.some(function(x) { return x.isDirectory; }));
    });
  });
}

function handleKitFiles(fileListObj) {
  const files = Array.prototype.slice.call(fileListObj || []);
  if (!files.length) return;
  buildKitTree(files);
  renderKitTree();
  if (window.__sidePersistKit) window.__sidePersistKit();
  const s = kitStats();
  toast("KIT \u00b7 " + kit.root + " \u00b7 " + s.folders + " FOLDERS \u00b7 " + s.samples + " SAMPLES");
  if (state.drumOpen) renderDrumPanel();
}

/* true while the side browser's kit list should capture the arrow keys */
function kitKeysActive() {
  const t = document.getElementById("kitTree");
  const fb = document.getElementById("flBrowser");
  return !!(t && fb && !fb.classList.contains("hidden") && !t.classList.contains("hidden") &&
    kit.open && kit.flat.length > 0 &&
    (t === document.activeElement || t.contains(document.activeElement)));
}

function previewPad(i) {
  playDrumVoice(ac(), masterChain(ac()), i, ac().currentTime, 120, {});
  flashPad(i);
  const m = $("#pm" + i);
  if (m) { m.style.width = "100%"; setTimeout(function() { m.style.width = "0%"; }, 110); }
}
function flashPad(i) {
  const el = $('.pad[data-pad="' + i + '"]');
  if (!el) return;
  el.classList.add("hit");
  clearTimeout(drumUI.hitTimers[i]);
  drumUI.hitTimers[i] = setTimeout(function() { el.classList.remove("hit"); }, 110);
}

function wireModeSwitch() {
  $$("#drumModeSeg button").forEach(function(b) {
    b.classList.toggle("on", b.dataset.dmode === state.drumSong.mode);
    if (b.__wired) return;
    b.__wired = true;
    b.addEventListener("click", function(e) {
      e.preventDefault();
      e.stopPropagation();
      setDrumMode(b.dataset.dmode);
    });
  });
  const banner = $("#bannerToPattern");
  if (banner && !banner.__wired) {
    banner.__wired = true;
    banner.addEventListener("click", function() { setDrumMode("pattern"); });
  }
  syncDrumModeButton();
}

function closePatternOverwriteMenu() {}

function wirePadEvents() {
  $$("#padGrid .pad").forEach(function(el) {
    const i = +el.dataset.pad;
    el.addEventListener("pointerdown", function(e) {
      e.preventDefault();
      drumUI.sel = i;
      renderInspector();
      $$(".pad").forEach(function(p) { p.classList.toggle("sel", +p.dataset.pad === i); });
      if (e.button === 2) {                 // right click = clear this pad's notes
        if (e.shiftKey) { if (typeof togglePadGroup === "function") togglePadGroup(i); return; }
        clearPadNotes(i);
        return;
      }
      if (e.shiftKey && e.button === 0) { if (typeof togglePadSelect === "function") togglePadSelect(i); return; }
      if (e.altKey) { state.drums[i].muted = !state.drums[i].muted; renderDrumPanel(); return; }
      previewPad(i);
    });
    el.addEventListener("keydown", function(e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      drumUI.sel = i;
      renderInspector();
      $$("#padGrid .pad").forEach(function(p) { p.classList.toggle("sel", +p.dataset.pad === i); });
      previewPad(i);
    });
    el.addEventListener("contextmenu", function(e) { e.preventDefault(); });
    // drag & drop a sample onto the pad
    el.addEventListener("dragover", function(e) { e.preventDefault(); el.classList.add("drag"); });
    el.addEventListener("dragleave", function() { el.classList.remove("drag"); });
    el.addEventListener("drop", function(e) {
      e.preventDefault(); el.classList.remove("drag");
      /* a row dragged out of the side browser (10) hands over its File directly */
      const sf = window.__sideDragFile;
      if (sf) { window.__sideDragFile = null; loadDrumFiles(i, [sf]); drumUI.sel = i; return; }
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) { loadDrumFiles(i, files); drumUI.sel = i; }
    });
  });
}

function clearPadNotes(pad) {
  const L = drumLayer();
  if (!L) return;
  pushHistory("clear pad");
  L.notes = L.notes.filter(function(n) { return PITCH_MAX - n.pitch !== pad; });
  commitHistory();
  requestDraw(); requestLaneDraw();
  renderDrumPanel();
  toast("PAD " + (pad + 1) + " CLEARED");
}

/* browser mode: reuse the pad grid plus the file list as the sample library */
const sampleBrowser = { open: false, target: 0, files: [] };
function openSampleBrowser() {
  sampleBrowser.open = true;
  sampleBrowser.target = drumUI.sel;
  $("#sampleInput").click();
}
function closeSampleBrowser() { sampleBrowser.open = false; }
function handleSampleFiles(fileListObj) {
  const files = Array.prototype.slice.call(fileListObj || []);
  if (!files.length) return;
  const audio = files.filter(function(f) {
    return /^audio\//.test(f.type) || /\.(wav|mp3|ogg|m4a|aac|flac|opus|webm|aiff?)$/i.test(f.name);
  });
  if (!audio.length) { toast("NO AUDIO FILES"); return; }
  audio.forEach(function(f) { sampleBrowser.files.push({ name: f.name, size: f.size }); });
  loadDrumFiles(sampleBrowser.target, audio);
  toast("LOADING " + audio.length + " SAMPLE" + (audio.length > 1 ? "S" : ""));
}

function wireDrumUI() {
  $$("[data-drum-bar]").forEach(function(button) {
    button.addEventListener("click", function() {
      const viewport = $("#drumRackViewport");
      const target = $("#stepGrid .step[data-step=\"" + (+button.dataset.drumBar * 16) + "\"]");
      const first = $("#stepGrid .step[data-step=\"0\"]");
      if (target && first) viewport.scrollLeft = target.offsetLeft - first.offsetLeft;
    });
  });
  $("#btnDrum").addEventListener("click", function() { openDrums(); });
  $("#btnFx").addEventListener("click", function() {
    ac();
    if (window.__vwin && window.__vwinBooted) {   /* floating FX rack window */
      __vwin.open("fx");
      toast("FX CHAIN \u00b7 " + layer().name);
      return;
    }
    if (!state.synthOpen) toggleSynth(true);
    const rack = $("#fxRack");
    if (rack) setTimeout(function() { rack.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 60);
    toast("FX CHAIN \u00b7 " + layer().name);
  });
  $$("#trModeSeg button").forEach(function(b) {
    b.addEventListener("click", function(e) { e.preventDefault(); setTransportMode(b.dataset.tmode); });
  });
  syncTransportUI();
  wireThemeUI();
  wirePresetUI();
  wireMidiUI();
  applyTheme(state.theme, true);

  $("#drumClose").addEventListener("click", function() { openDrums(false); });
  $("#drumPanel").addEventListener("pointerdown", function(e) {
    if (e.target === $("#drumPanel")) openDrums(false);
  });
  $("#drumClear").addEventListener("click", function() {
    const S = state.drumSong;
    if (S.mode === "song") { toast("USE \u00d7 ON SLOTS TO EMPTY THE SONG"); return; }
    const p = currentPattern();
    if (!p) return;
    pushHistory("clear pattern");
    p.blocks = {};
    writePatternToLayer(S.current);
    commitHistory();
    renderDrumPanel(); requestDraw(); requestLaneDraw();
    toast(p.name + " CLEARED");
  });
  $("#drumMuteBtn").addEventListener("click", function() {
    const L = drumLayer();
    if (!L) return;
    L.muted = !L.muted;
    syncLayerUI(); renderDrumPanel();
  });
  $("#sampleInput").addEventListener("change", function(e) {
    handleSampleFiles(e.target.files);
    e.target.value = "";
  });
  $("#drumReset").addEventListener("click", function() {
    pushHistory("reset drum samples");
    state.drums.forEach(function(d, i) {
      d._drumImportToken = ++drumImportToken; d.sampleId = null; d.src = "SYNTH"; d.buffer = null; d.fileName = null; d.error = null;
      d.name = DRUM_NAMES[i];
      d.gain = 0.9; d.pan = 0; d.pitch = 0; d.muted = false;
    });
    synthFallbackDrums();
    commitHistory();
    renderDrumPanel();
    toast("RACK RESET TO SYNTH");
  });
  $("#drumShowRoll").addEventListener("click", function() {
    ensureDrumLayerSafe(true);
    const i = drumLayerIndex();
    if (i >= 0) setLayer(i);
    openDrums(false);
    fitView();
    toast("DRUM LAYER IN PIANO ROLL");
  });
  $("#inspGain").addEventListener("input", function() {
    state.drums[drumUI.sel].gain = +this.value / 100;
    $("#inspGainV").textContent = this.value + "%";
  });
  $("#inspPan").addEventListener("input", function() {
    const d = state.drums[drumUI.sel];
    d.pan = +this.value;
    $("#inspPanV").textContent = d.pan === 0 ? "C" : (d.pan > 0 ? "R" : "L") + Math.abs(d.pan);
  });
  $("#inspPitch").addEventListener("input", function() {
    const d = state.drums[drumUI.sel];
    d.pitch = +this.value;
    $("#inspPitchV").textContent = (d.pitch > 0 ? "+" : "") + d.pitch + " st";
  });
  $("#inspPitch").addEventListener("change", function() { previewPad(drumUI.sel); });
  $("#inspReplace").addEventListener("click", openSampleBrowser);
  $("#inspMute").addEventListener("click", function() {
    const d = state.drums[drumUI.sel];
    d.muted = !d.muted;
    renderDrumPanel();
  });
  $("#inspPlay").addEventListener("click", function() { previewPad(drumUI.sel); });

  // global drag & drop anywhere over the panel also imports
  ["#drumLeft", "#drumRight"].forEach(function(sel) {
    const el = $(sel);
    el.addEventListener("dragover", function(e) { e.preventDefault(); });
    el.addEventListener("drop", function(e) {
      if (e.target.closest && e.target.closest(".pad")) return;
      e.preventDefault();
      const sf = window.__sideDragFile;
      if (sf) { window.__sideDragFile = null; loadDrumFiles(drumUI.sel, [sf]); return; }
      if (e.dataTransfer.files && e.dataTransfer.files.length) handleSampleFiles(e.dataTransfer.files);
    });
  });

}

/* keep the pattern bank in sync after edits made directly in the piano roll */
function syncPatternFromRoll() {
  const S = state.drumSong;
  if (!S.patterns.length) return;
  if (S.mode === "pattern") {
    capturePattern(S.current);
    if (state.drumOpen) { renderPatternBar(); syncStepGrid(); }
  }
}

/* flash a pad in the panel + its row in the piano roll */
function hitFlash(pad, delayMs) {
  const run = function() {
    curveHits[pad] = 1;
    if (state.drumOpen) {
      const el = $('.pad[data-pad="' + pad + '"]');
      const m = $("#pm" + pad);
      if (el) { el.classList.add("hit"); }
      if (m) m.style.width = "100%";
    }
    if (isDrumLayer(layer())) requestDraw();
    clearTimeout(drumUI.hitTimers["h" + pad]);
    drumUI.hitTimers["h" + pad] = setTimeout(function() {
      curveHits[pad] = 0;
      const el = $('.pad[data-pad="' + pad + '"]');
      const m = $("#pm" + pad);
      if (el) el.classList.remove("hit");
      if (m) m.style.width = "0%";
      if (isDrumLayer(layer())) requestDraw();
    }, 110);
  };
  const d = delayMs || 0;
  if (d > 4) setTimeout(run, d); else run();
}

/* ---------------------------------------------------------------
   7. TOOLBAR / TRANSPORT / LAYERS
   --------------------------------------------------------------- */
function updateTransportUI() {
  syncTransportUI();
  const b = $("#btnPlay");
  b.classList.toggle("on", state.playing);
  b.innerHTML = state.playing ? "&#10074;&#10074; PAUSE" : "&#9654; PLAY";
}

function syncLayerUI() {
  const L = layer();
  if (!L) return;
  $("#layerText").textContent = "LAYER " + (state.active + 1) + " / " + state.layers.length + " \u00b7 " + L.name;
  $("#layerText").title = $("#layerText").textContent;
  $("#layerSwatch").style.background = colorHex(L.color);
  const pn = $("#presetName");
  if (pn) pn.textContent = (L.preset && presetByID(L.preset)) ? presetByID(L.preset).name : (L.preset === null || L.preset === undefined ? "CUSTOM" : "CUSTOM");
  $("#layerSwatch").style.border = "1px solid " + lumInk(colorHex(L.color));
  $("#btnMute").classList.toggle("on", !!L.muted);
  $("#btnSolo").classList.toggle("on", !!L.solo);
  const tabs = $("#layerTabs");
  tabs.innerHTML = "";
  state.layers.forEach(function(l, i) {
    const el = document.createElement("button");
    el.className = "ltab" + (i === state.active ? " active" : "") + (l.muted ? " muted" : "") + (l.solo ? " soloed" : "");
    el.textContent = String(i + 1);
    el.title = l.name + (l.muted ? " (muted)" : "");
    el.style.borderBottomColor = i === state.active ? colorHex(l.color) : "";
    el.addEventListener("click", function() { setLayer(i); });
    tabs.appendChild(el);
  });
  $$("#colorSeg button").forEach(function(b) { b.classList.toggle("on", b.dataset.color === L.color); });
  syncColorSwatches();
  updateTransportUI();
  syncPatchUI();
  if (propsNote) syncNoteProps();
}

/* scroll the viewport so a layer's notes are on screen */
function focusLayerNotes(L) {
  if (!L || !L.notes.length || RH <= 0) return;
  let lo = Infinity, hi = -Infinity;
  L.notes.forEach(function(n) { lo = Math.min(lo, n.pitch); hi = Math.max(hi, n.pitch); });
  const rowsVisible = (RH - PR.gutterTop) / PR.rowH;
  const topPitch = PITCH_MAX - Math.floor(state.scrollY / PR.rowH);
  const botPitch = topPitch - Math.floor(rowsVisible) + 1;
  if (hi > topPitch - 1 || lo < botPitch + 1) {
    const center = (lo + hi) / 2;
    state.scrollY = (PITCH_MAX - center) * PR.rowH - (RH - PR.gutterTop) / 2 + PR.rowH / 2;
    clampScroll();
  }
}

/* fit notes to the viewport on both axes */
function fitView() {
  let src = activeNotes();
  if (!src.length) state.layers.forEach(function(l) { src = src.concat(l.notes); });
  if (!src.length) {
    setZoom(1); state.scrollX = 0; state.scrollY = 0; clampScroll();
    requestDraw(); requestLaneDraw(); return;
  }
  let lo = Infinity, hi = -Infinity, bmin = Infinity, bmax = -Infinity;
  src.forEach(function(n) {
    lo = Math.min(lo, n.pitch); hi = Math.max(hi, n.pitch);
    bmin = Math.min(bmin, n.start); bmax = Math.max(bmax, n.start + n.len);
  });
  const span = Math.max(14, hi - lo + 1);
  PR.rowH = clamp((RH - PR.gutterTop - 10) / span, 7, 34);
  state.scrollY = (PITCH_MAX - hi) * PR.rowH - 10;
  const beatsVis = (RW - PR.x0 - 30) / PR.pb;
  state.zoom = clamp(beatsVis / Math.max(1, bmax - bmin + 0.5), 0.35, 9);
  state.scrollX = Math.max(-0.2, bmin - 0.15);
  clampScroll();
  syncZoomLabel();
  requestDraw(); requestLaneDraw();
}

function setLayer(i) {
  if (!state.layers.length) return;
  state.active = ((i % state.layers.length) + state.layers.length) % state.layers.length;
  if (typeof syncTransportUI === "function") syncTransportUI();
  sel.clear();
  hideNoteProps();
  state.noteColor = layer().color;
  focusLayerNotes(layer());
  syncLayerUI();
  requestDraw(); requestLaneDraw();
}
function switchLayer(dir) {
  setLayer(state.active + dir);
  toast("LAYER " + (state.active + 1) + " \u00b7 " + layer().name);
  // PAT mode solos the viewed layer: re-voice instantly so the switch is audible
  if (state.playing && state.transportMode === "pattern") retriggerTransport();
}

/* re-start the scheduler at the current position so a layer change is heard now */
function retriggerTransport() {
  const ctx = ac();
  const at = currentPlayhead();
  seq.voices.forEach(function(v) { try { v.stopNow(ctx.currentTime); } catch (e) {} });
  seq.voices = [];
  seq.startTime = ctx.currentTime + 0.03;
  seq.startBeat = at;
  seq.scheduledTo = at;
  state.playhead = at;
  schedulerTick(true);
}
function addLayer() {
  pushHistory("add layer");
  const palette = ["red", "white", "black", "steel", "maroon", "ghost"];
  const L = makeLayer("INST " + (state.layers.length + 1), palette[state.layers.length % 3]);
  L.notes = [];
  state.layers.push(L);
  setLayer(state.layers.length - 1);
  toast("LAYER ADDED");
  requestDraw();
}
function deleteLayer() {
  if (state.layers.length <= 1) { toast("LAST LAYER"); return; }
  pushHistory("delete layer");
  state.layers.splice(state.active, 1);
  state.active = clamp(state.active, 0, state.layers.length - 1);
  sel.clear();
  syncLayerUI();
  requestDraw(); requestLaneDraw();
  toast("LAYER DELETED");
}
function toggleMute() {
  const L = layer();
  L.muted = !L.muted;
  pushHistory("mute");
  syncLayerUI();
  toast("LAYER " + (state.active + 1) + (L.muted ? " MUTED" : " UNMUTED"));
}
function toggleSolo() {
  const L = layer();
  L.solo = !L.solo;
  pushHistory("solo");
  syncLayerUI();
  toast("LAYER " + (state.active + 1) + (L.solo ? " SOLO" : " UNSOLO"));
}
function cycleColor() {
  const L = layer();
  const idx = COLORS.indexOf(L.color);
  const next = COLORS[(idx + 1) % COLORS.length];
  pushHistory("color");
  if (sel.count()) {
    sel.notes().forEach(function(n) { n.color = next; });
  } else {
    L.color = next;
    L.notes.forEach(function(n) { n.color = null; });
  }
  state.noteColor = next;
  syncLayerUI();
  requestDraw();
  toast("NOTE COLOR " + next.toUpperCase());
}
function setColor(c) {
  const L = layer();
  pushHistory("color");
  if (sel.count()) {
    sel.notes().forEach(function(n) { n.color = c; });
  } else {
    L.color = c;
    L.notes.forEach(function(n) { n.color = null; });
  }
  state.noteColor = c;
  syncLayerUI();
  requestDraw();
}
function toggleGhost() {
  state.ghost = !state.ghost;
  syncToolbarToggles();
  requestDraw();
  toast("GHOST NOTES " + (state.ghost ? "ON" : "OFF"));
}
/* S only changes what the NEXT drawn note is — it never rewrites the current
   selection (that surprise turned ordinary guide notes into slides). Use
   Shift+S, Alt+click or the note panel to convert existing notes. */
function toggleSlideMode() {
  state.slideMode = !state.slideMode;
  syncToolbarToggles();
  requestDraw();
  toast(state.slideMode ? "SLIDE DRAW ON \u00b7 NEW NOTES ARE SLIDES" : "SLIDE DRAW OFF");
}
/* Shift+S — turn the selected notes into slide notes / back */
function convertSelectionToSlides() {
  const list = sel.notes();
  if (!list.length) { toast("SELECT NOTES FIRST"); return; }
  pushHistory("convert slides");
  const target = !list.every(function(n) { return n.slide; });
  list.forEach(function(n) {
    n.slide = target;
    if (target) {
      if (slideTypeOf(n) === "pitch" && !n.slideSemis) n.slideType = "smooth";
      ensureSlideTarget(n);
    } else {
      n.slideSemis = 0;
    }
  });
  state.slideMode = target;
  syncToolbarToggles();
  requestDraw(); requestLaneDraw();
  toast(target ? "CONVERTED " + list.length + " \u2192 SLIDE" : "CONVERTED " + list.length + " \u2192 NOTE");
}
function syncToolbarToggles() {
  const mb = $("#modeBadge");
  if (mb) {
    mb.textContent = state.slideMode ? "SLIDE DRAW" : "DRAW";
    mb.style.color = state.slideMode ? T.v("onInk") : "";
    mb.style.borderColor = state.slideMode ? T.v("red") : "";
    mb.style.background = state.slideMode ? T.v("red2") : "";
  }
  $("#btnSlide").classList.toggle("on", state.slideMode);
  $("#btnGhost").classList.toggle("on", state.ghost);
  $("#btnGhost").classList.toggle("ghost-on", state.ghost);
  $("#btnVelMode").textContent = state.laneMode === "velocity" ? "VELOCITY" : "PAN";
  $("#btnVelMode").classList.toggle("on", state.laneMode === "pan");
  syncZoomLabel();
}
function syncZoomLabel() { $("#zoomV").textContent = state.zoom.toFixed(2) + "x"; }

function togglePlay() {
  ac();
  if (state.playing) {
    const ph = currentPlayhead();
    stopPlay();
    state.playhead = ph;
    updateTransportUI();
  } else {
    if (state.transportMode === "song") {
      if (state.playhead >= totalBeats() - 0.001) state.playhead = 0;
      startPlay(state.playhead, false);
    } else {
      const dr = (typeof transportRange === "function") ? transportRange() : null;
      const rs = dr ? dr.start : state.loopStart;
      const re = dr ? dr.end : state.loopEnd;
      if (state.playhead >= re - 0.001 || state.playhead < rs) state.playhead = rs;
      startPlay(state.playhead);
    }
  }
  requestDraw();
}
function stopTransport() {
  stopPlay();
  const dr = (typeof transportRange === "function") ? transportRange() : null;
  state.playhead = state.transportMode === "song" ? 0 : (dr ? dr.start : state.loopStart);
  updateTransportUI();
  requestDraw(); requestLaneDraw();
}

/* ---------------- toolbar wiring ---------------- */
function wireToolbar() {
  $("#btnPlay").addEventListener("click", function() { ac(); togglePlay(); });
  $("#btnStop").addEventListener("click", function() { ac(); stopTransport(); });

  $("#bpm").addEventListener("change", function() {
    const v = clamp(Math.round(+this.value || 128), 60, 220);
    this.value = v;
    const wasPlaying = state.playing;
    if (wasPlaying) { const ph = currentPlayhead(); stopPlay(); state.bpm = v; startPlay(ph); }
    else state.bpm = v;
    toast("BPM " + v);
  });
  $("#bars").addEventListener("change", function() {
    state.bars = +this.value;
    state.loopEnd = Math.min(state.loopEnd, totalBeats());
    if (state.loopEnd <= 0) state.loopEnd = totalBeats();
    state.playhead = clamp(state.playhead, 0, totalBeats());
    if (window.__refreshPlaylist) window.__refreshPlaylist();
    clampScroll(); requestDraw(); requestLaneDraw();
  });
  $("#master").addEventListener("input", function() {
    state.master = +this.value / 100;
    if (window.__setMixerMaster) window.__setMixerMaster(state.master);
    $("#masterV").textContent = this.value;
    if (masterGain) masterGain.gain.value = window.__mixerMasterMute ? 0 : state.master;
  });

  $("#layerPrev").addEventListener("click", function() { switchLayer(-1); });
  $("#layerNext").addEventListener("click", function() { switchLayer(1); });
  $("#layerPlus").addEventListener("click", addLayer);
  $("#layerMinus").addEventListener("click", deleteLayer);
  $("#btnMute").addEventListener("click", toggleMute);
  $("#btnSolo").addEventListener("click", toggleSolo);

  $$("#colorSeg button").forEach(function(b) {
    b.addEventListener("click", function() { setColor(b.dataset.color); });
  });

  $("#btnSlide").addEventListener("click", toggleSlideMode);
  $("#btnGhost").addEventListener("click", toggleGhost);

  $("#snap").addEventListener("change", function() {
    state.snap = +this.value;
    requestDraw(); requestLaneDraw();
  });
  $("#zoomIn").addEventListener("click", function() { zoomAt(1.18); });
  $("#zoomOut").addEventListener("click", function() { zoomAt(1 / 1.18); });
  $("#zoomReset").addEventListener("click", fitView);

  $("#btnTools").addEventListener("click", function(e) {
    e.stopPropagation();
    $("#toolsMenu").classList.toggle("hidden");
  });
  $$("#toolsMenu .mi").forEach(function(el) {
    el.addEventListener("click", function() { runCmd(el.dataset.cmd); });
  });
  document.addEventListener("click", function(e) {
    if (!e.target.closest || !e.target.closest(".menu")) closeMenu();
  });

  $("#btnVelMode").addEventListener("click", function() {
    state.laneMode = state.laneMode === "velocity" ? "pan" : "velocity";
    syncToolbarToggles();
    requestLaneDraw();
  });
  $("#btnCopy").addEventListener("click", copySelection);
  $("#btnPaste").addEventListener("click", pasteClipboard);
  $("#btnSynth").addEventListener("click", function() { ac(); toggleSynth(); });
  $("#btnHelp").addEventListener("click", function() { toggleHelp(); });
  $("#helpClose").addEventListener("click", function() { toggleHelp(false); });
  $("#help").addEventListener("pointerdown", function(e) { if (e.target === $("#help")) toggleHelp(false); });
  wireNewSeq();
  $("#btnSave").addEventListener("click", saveProject);
  $("#btnLoad").addEventListener("click", function() { $("#fileInput").click(); });
  $("#fileInput").addEventListener("change", loadProject);
  $("#btnWav").addEventListener("click", exportWav);
}
function closeMenu() {
  $("#toolsMenu").classList.add("hidden");
  const pm = $("#presetMenu"), tm = $("#themeMenu");
  if (pm) pm.classList.add("hidden");
  if (tm) tm.classList.add("hidden");
}
function anyMenuOpen() {
  const ids = ["#toolsMenu", "#presetMenu", "#themeMenu"];
  return ids.some(function(id) { const el = $(id); return el && !el.classList.contains("hidden"); });
}
function toggleHelp(force) {
  const el = $("#help");
  const show = force === undefined ? !el.classList.contains("show") : force;
  el.classList.toggle("show", show);
}

/* ---------------------------------------------------------------
   8. PERSISTENCE
   --------------------------------------------------------------- */
function projectData() {
  return {
    app: "piano-roll-3xosc",
    version: 1,
    bpm: state.bpm,
    transportMode: state.transportMode,
    theme: state.theme,
    typingKeys: state.typingKeys,
    bars: state.bars,
    loopStart: state.loopStart,
    loopEnd: state.loopEnd,
    noteColor: state.noteColor,
    snap: state.snap,
    ghost: state.ghost,
    master: state.master,
    swing: state.swing || 0,
    metro: !!state.metro,
    drumGroup: state.drumGroup || "",
    active: state.active,
    customPresets: (typeof getCustomPresets === "function" ? getCustomPresets() : []),
    layers: state.layers,
    drums: state.drums.map(function(d) {
      return { id: d.id, name: d.name, src: d.src, gain: d.gain, pan: d.pan, pitch: d.pitch, muted: d.muted, fileName: d.fileName, sampleData: window.__drumSampleData ? window.__drumSampleData(d) : null, mixerInsert: d.mixerInsert || 0, group: d.group || "", env: d.env || null };
    }),
    drumSong: (function() {
      const S = state.drumSong;
      if (S.mode === "pattern") capturePattern(S.current);
      return { mode: S.mode, current: S.current, patterns: S.patterns, arrangement: S.arrangement };
    })()
  };
}
/* ---------------------------------------------------------------
   MAKE NEW SEQUENCE  (Ctrl+N / NEW button)
   ---------------------------------------------------------------
   mode "empty"   : blank layers with default patches
   mode "default" : restore the built-in 3-layer starter pattern
   mode "keep"    : wipe all notes but keep patches, names and colours
   The previous sequence is pushed onto the undo stack first, so Ctrl+Z
   brings it straight back.
   --------------------------------------------------------------- */
function makeNewSequence(mode, opts) {
  opts = opts || {};
  mode = ["empty", "default", "keep"].indexOf(mode) >= 0 ? mode : "empty";
  const layerCount = clamp(Math.round(+opts.layers || state.layers.length || 3), 1, 8);
  const bars = [1, 2, 4, 8].indexOf(+opts.bars) >= 0 ? +opts.bars : state.bars;
  const bpm = clamp(Math.round(+opts.bpm || state.bpm), 60, 220);

  stopPlay();
  pushHistory("new sequence");          // enables Ctrl+Z after creating
  const palette = ["red", "white", "black"];
  let created;

  if (mode === "default") {
    buildStarter();
  } else if (mode === "keep") {
    state.layers.forEach(function(L) { L.notes = []; });
    created = state.layers.length;
  } else {
    if (!state.drums.length) { for (let i = 0; i < DRUM_NAMES.length; i++) state.drums.push(makeDrum(i)); synthFallbackDrums(); }
    state.layers = [];
    for (let i = 0; i < layerCount; i++) {
      const L = makeLayer("INST " + (i + 1), palette[i % palette.length]);
      L.notes = [];
      L.patch = defaultPatch();
      state.layers.push(L);
    }
    created = layerCount;
  }

  // transport / grid reset
  state.active = 0;
  state.bpm = bpm;
  state.bars = bars;
  state.loopStart = 0;
  state.loopEnd = totalBeats();
  state.playhead = 0;
  state.scrollX = 0;
  state.zoom = 1;
  sel.clear();
  hideNoteProps();
  state.noteColor = state.layers[0] ? state.layers[0].color : "red";
  state.slideMode = false;

  // sync the whole UI to the new sequence
  $("#bpm").value = state.bpm;
  $("#bars").value = String(state.bars);
  $("#snap").value = String(state.snap);
  syncToolbarToggles();
  syncLayerUI();
  syncDrumModeButton();
  layoutCanvas();
  state.scrollY = Math.max(0, (PITCH_MAX - 78) * PR.rowH - (RH - PR.gutterTop) / 2);
  clampScroll();
  requestDraw(); requestLaneDraw();

  commitHistory();

  const msg = mode === "default" ? "DEFAULT SEQUENCE LOADED"
            : mode === "keep" ? "NOTES CLEARED \u00b7 SOUNDS KEPT"
            : "NEW SEQUENCE \u00b7 " + created + " LAYER" + (created > 1 ? "S" : "") + " \u00b7 " + bars + " BAR" + (bars > 1 ? "S" : "");
  toast(msg);
}

/* dialog plumbing */
const newSeqDlg = { mode: "empty" };

function openNewSeq() {
  const el = $("#newSeq");
  if (el.classList.contains("show")) return;
  $("#nsLayers").value = state.layers.length || 3;
  $("#nsBars").value = String(state.bars);
  $("#nsBpm").value = state.bpm;
  setNewSeqMode(newSeqDlg.mode);
  el.classList.add("show");
}
function closeNewSeq() { $("#newSeq").classList.remove("show"); }
function setNewSeqMode(mode) {
  newSeqDlg.mode = mode;
  $$("#nsChoices .nsChoice").forEach(function(c) {
    c.classList.toggle("sel", c.dataset.mode === mode);
  });
  // layer count only applies to the empty template
  const dis = mode !== "empty";
  $("#nsLayers").disabled = dis;
  $("#nsLayersPlus").disabled = dis;
  $("#nsLayersMinus").disabled = dis;
}
function wireNewSeq() {
  $("#btnNew").addEventListener("click", openNewSeq);
  $("#nsCancel").addEventListener("click", closeNewSeq);
  $("#nsX").addEventListener("click", closeNewSeq);
  $("#newSeq").addEventListener("pointerdown", function(e) {
    if (e.target === $("#newSeq")) closeNewSeq();
  });
  $$("#nsChoices .nsChoice").forEach(function(c) {
    c.addEventListener("click", function() { setNewSeqMode(c.dataset.mode); });
  });
  const step = function(d) {
    const i = $("#nsLayers");
    i.value = clamp((+i.value || 1) + d, 1, 8);
  };
  $("#nsLayersPlus").addEventListener("click", function() { step(1); });
  $("#nsLayersMinus").addEventListener("click", function() { step(-1); });
  $("#nsCreate").addEventListener("click", function() {
    makeNewSequence(newSeqDlg.mode, {
      layers: +$("#nsLayers").value,
      bars: +$("#nsBars").value,
      bpm: +$("#nsBpm").value
    });
    closeNewSeq();
  });
}

function saveProject() {
  const data = projectData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  downloadBlob(blob, "piano-roll-project-" + Date.now() + ".json");
  toast("PROJECT SAVED");
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(function() { URL.revokeObjectURL(url); a.remove(); }, 1200);
}
function normalizePatch(p) {
  const d = defaultPatch();
  p = p || {};
  p.fx = normalizeFX(p.fx);
  p.osc = (p.osc || d.osc).slice(0, 3);
  while (p.osc.length < 3) p.osc.push(defaultOsc(p.osc.length));
  p.osc.forEach(function(o, i) {
    const dc = defaultOsc(i);
    o.on = o.on !== undefined ? !!o.on : dc.on;
    o.wave = o.wave || dc.wave;
    o.coarse = clamp(+o.coarse || 0, -24, 24);
    o.fine = clamp(+o.fine || 0, -100, 100);
    o.mix = clamp(o.mix != null ? +o.mix : dc.mix, 0, 1);
    o.detune = clamp(+o.detune || 0, 0, 100);
    o.phase = clamp(o.phase != null && isFinite(+o.phase) ? +o.phase : 0, 0, 1);
    o.pan = (o.pan != null && isFinite(+o.pan)) ? clamp(+o.pan, -1, 1) : null;
  });
  p.filter = Object.assign({}, d.filter, p.filter || {});
  if (["lowpass", "highpass", "bandpass", "notch"].indexOf(p.filter.type) < 0) p.filter.type = d.filter.type;
  p.filter.cutoff = clamp(+p.filter.cutoff || d.filter.cutoff, 20, 20000);
  p.filter.q = clamp(+p.filter.q || d.filter.q, 0.1, 24);
  p.mod = normalizeMod(p.mod);
  p.env = Object.assign({}, d.env, p.env || {});
  p.env.a = clamp(+p.env.a, 0.001, 2);
  p.env.d = clamp(+p.env.d, 0.005, 3);
  p.env.s = clamp(+p.env.s, 0, 1);
  p.env.r = clamp(+p.env.r, 0.005, 4);
  p.glide = clamp(+p.glide || 0, 0, 1.2);
  p.phase = clamp(+p.phase || 0, 0, 1);
  p.poly = p.poly === "mono" ? "mono" : "poly";
  p.level = clamp(p.level != null ? +p.level : 0.8, 0, 1);
  p.drive = clamp(+p.drive || 0, 0, 1);
  return p;
}
function loadProject(e) {
  window.__loadProject = loadProject;   /* Song Data (15) routes through here */
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = function() {
    try {
      const d = JSON.parse(rd.result);
      if (!d || !Array.isArray(d.layers) || !d.layers.length) throw new Error("bad file");
      stopPlay();
      const setupLoopStart = state.loopStart;
      state.transportMode = d.transportMode === "song" ? "song" : "pattern";
      if (d.theme) applyTheme(d.theme, true);
      state.bpm = clamp(+d.bpm || 128, 60, 220);
      state.bars = [1, 2, 4, 8].indexOf(+d.bars) >= 0 ? +d.bars : 4;
      state.loopStart = clamp(+d.loopStart || 0, 0, totalBeats());
      state.loopEnd = clamp(+d.loopEnd || totalBeats(), 0.25, totalBeats());
      state.snap = d.snap != null ? +d.snap : 0.25;
      state.ghost = d.ghost !== false;
      if (window.__wireTypingKeys) { toggleTypingKeys(!!d.typingKeys); window.__wireTypingKeys(); }
      state.master = clamp(d.master != null ? +d.master : 0.78, 0, 1);
  state.swing = clamp(+d.swing || 0, 0, 100);
  state.metro = !!d.metro;
  state.drumGroup = d.drumGroup || "";
  if (window.__syncSwingUI) window.__syncSwingUI();
  if (window.__syncMetroUI) window.__syncMetroUI();
      if (Array.isArray(d.customPresets) && typeof setCustomPresets === "function") {
        setCustomPresets(d.customPresets.map(function(p) {
          return { id: String(p.id), name: cleanPresetName(p.name, "CUSTOM"), cat: "CUSTOM", color: p.color || "red", patch: normalizePatch(p.patch) };
        }).filter(function(p) { return p.id && p.patch; }));
      }
      state.layers = d.layers.map(function(L) {
        return {
          id: L.id || uid(),
          name: L.name || "LAYER",
          color: COLORS.indexOf(L.color) >= 0 ? L.color : "red",
          preset: L.preset || null,
          muted: !!L.muted,
          solo: !!L.solo,
          patch: normalizePatch(L.patch),
          notes: (L.notes || []).map(function(n) {
            return makeNote(clamp(+n.pitch, PITCH_MIN, PITCH_MAX), Math.max(0, +n.start),
              Math.max(0.01, +n.len), clamp(+n.vel || 100, 1, 127),
              { slide: !!n.slide,
                slideType: SLIDE_TYPES.indexOf(n.slideType) >= 0 ? n.slideType : "pitch",
                slideSemis: clamp(Math.round(+n.slideSemis || 0), -24, 24),
                autoSlideKey: typeof n.autoSlideKey === "string" ? n.autoSlideKey : null,
                color: COLORS.indexOf(n.color) >= 0 ? n.color : null,
                pan: clamp(+n.pan || 0, -100, 100) });
          })
        };
      });
      // older projects stored slide notes by drawn pitch only: recover the
      // pitch offset so they behave the same under the FL rules
      state.layers.forEach(function(L) {
        L.notes.forEach(function(n) {
          if (!n.slide || n.slideType !== "pitch" || n.slideSemis) return;
          const host = hostFor(L.notes, n);
          if (host) n.slideSemis = clamp(n.pitch - host.pitch, -24, 24);
        });
      });
      if (window.__restoreSamplerData) window.__restoreSamplerData();
      if (window.__prepareSlicer) window.__prepareSlicer().then(function () { if (window.__syncSlicerUI) window.__syncSlicerUI(); }).catch(function () { toast("SLICER SAMPLE COULD NOT BE DECODED"); });
      // Embedded samples are decoded asynchronously; legacy files fall back to synth pads.
      state.drums = [];
      const saved = Array.isArray(d.drums) ? d.drums : [];
      for (let i = 0; i < DRUM_NAMES.length; i++) {
        const src = saved[i] || {};
        state.drums.push(makeDrum(i, {
          name: src.name || DRUM_NAMES[i],
          src: "SYNTH",
          fileName: src.fileName || null,
          gain: clamp(src.gain != null ? +src.gain : 0.9, 0, 1),
          pan: clamp(+src.pan || 0, -100, 100),
          pitch: clamp(Math.round(+src.pitch || 0), -24, 24),
          muted: !!src.muted, mixerInsert: clamp(Math.round(+src.mixerInsert || 0), 0, 16),
          group: src.group || "", env: src.env || null
        }));
      }
      synthFallbackDrums();
      if (window.__restoreDrumSamples) window.__restoreDrumSamples(saved);
      // rebuild the pattern bank: unknown patterns are captured from the roll
      const ds = d.drumSong;
      state.drumSong.mode = ds && ds.mode === "song" ? "song" : "pattern";
      state.drumSong.patterns = (ds && Array.isArray(ds.patterns) && ds.patterns.length)
        ? ds.patterns.map(function(p) {
          const restored = makePattern(p.name || "PATTERN", cloneBlocks(p.blocks));
          if (p.id) restored.id = String(p.id);
          return restored;
        }) : [];
      state.drumSong.arrangement = (ds && Array.isArray(ds.arrangement) ? ds.arrangement : []).filter(function(sl) { return sl && sl.pattern; })
        .map(function(sl) { return { pattern: sl.pattern, repeats: clamp(Math.round(+sl.repeats || 1), 1, 16) }; });
      state.drumSong.current = clamp(ds && Number.isFinite(+ds.current) ? +ds.current : 0, 0, Math.max(0, state.drumSong.patterns.length - 1));
      if (!state.drumSong.patterns.length && drumLayer()) {
        const L2 = drumLayer();
        const blocks = {};
        L2.notes.forEach(function(n) {
          const pad = PITCH_MAX - n.pitch;
          const step = Math.round((n.start - (setupLoopStart || 0)) / STEP_RES);
          (blocks[pad] = blocks[pad] || []).push([((step % STEP_COUNT) + STEP_COUNT) % STEP_COUNT, n.vel, (((n.start - (setupLoopStart || 0)) % PATTERN_LEN) + PATTERN_LEN) % PATTERN_LEN, n.len, n.pan || 0]);
        });
        state.drumSong.patterns.push(makePattern("PATTERN A", blocks));
      }
      // The drum arrangement is now loaded, so its full length is available.
      state.loopStart = Math.max(0, +d.loopStart || 0);
      state.loopEnd = Math.max(0.25, +d.loopEnd || totalBeats());
      state.active = clamp(+d.active || 0, 0, state.layers.length - 1);
      state.playhead = 0;
      sel.clear();
      resetHistory();
      $("#bpm").value = state.bpm;
      $("#bars").value = String(state.bars);
      $("#master").value = Math.round(state.master * 100);
      $("#masterV").textContent = Math.round(state.master * 100);
      if (masterGain) masterGain.gain.value = window.__mixerMasterMute ? 0 : state.master;
      $("#snap").value = String(state.snap);
      syncToolbarToggles();
      syncLayerUI();
      if (window.__renderChannelRack) window.__renderChannelRack();
      clampScroll();
      requestDraw(); requestLaneDraw();
      if (window.__restorePlaylist && d.playlist) window.__restorePlaylist(d.playlist);
      if (window.__restoreMixer && d.mixer) window.__restoreMixer(d.mixer);
      if (window.__restoreAdvanced) window.__restoreAdvanced(d);
      state.loopStart = clamp(state.loopStart, 0, Math.max(0, totalBeats() - 0.25));
      state.loopEnd = clamp(state.loopEnd, state.loopStart + 0.25, totalBeats());
      if (state.drumOpen) renderDrumPanel();
      syncDrumModeButton();
      updateTransportUI();
      const missingDrums = state.drums.filter(d => d.error === "SAMPLE MISSING · RELOAD FILE").length;
      toast(missingDrums ? "PROJECT LOADED · " + missingDrums + " DRUM SAMPLE" + (missingDrums === 1 ? "" : "S") + " MISSING" : "PROJECT LOADED");
    } catch (err) {
      toast("INVALID PROJECT FILE");
    }
    e.target.value = "";
  };
  rd.readAsText(f);
}

/* ---------------------------------------------------------------
   9. OFFLINE WAV RENDER
   --------------------------------------------------------------- */
function encodeWav(buffer) {
  const numCh = buffer.numberOfChannels;
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const bytes = 44 + len * numCh * 2;
  const ab = new ArrayBuffer(bytes);
  const dv = new DataView(ab);
  const ws = function(off, s) { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
  ws(0, "RIFF");
  dv.setUint32(4, bytes - 8, true);
  ws(8, "WAVE");
  ws(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, numCh, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * numCh * 2, true);
  dv.setUint16(32, numCh * 2, true);
  dv.setUint16(34, 16, true);
  ws(36, "data");
  dv.setUint32(40, len * numCh * 2, true);
  const chans = [];
  for (let c = 0; c < numCh; c++) chans.push(buffer.getChannelData(c));
  let off = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < numCh; c++) {
      let s = chans[c][i];
      s = clamp(s, -1, 1);
      dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      off += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

async function exportWav() {
  const btn = $("#btnWav");
  btn.textContent = "RENDERING\u2026";
  btn.disabled = true;
  await new Promise(function(r) { setTimeout(r, 30); });
  try {
    if (window.__prepareSlicer) await window.__prepareSlicer();
    if (window.__prepareDrumSamples) await window.__prepareDrumSamples();
    if (window.__preparePlaylistAudio) await window.__preparePlaylistAudio();
    const sr = 44100;
    const spb = 60 / state.bpm;
    // SONG bounces the whole project from bar 1, PATTERN bounces the working section
    const songMode = state.transportMode === "song";
    const renderStart = songMode ? 0 : state.loopStart;
    const renderEnd = songMode ? totalBeats() : state.loopEnd;
    const loopLen = Math.max(0.25, renderEnd - renderStart);
    const tail = 2.2;
    const dur = loopLen * spb + tail;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OAC(2, Math.ceil(sr * dur), sr);

    const master = off.createGain();
    master.gain.value = window.__mixerMasterMute ? 0 : state.master;
    const comp = off.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 8;
    comp.attack.value = 0.002; comp.release.value = 0.12;
    const mphase=off.createGain(),mpan=off.createStereoPanner?off.createStereoPanner():off.createGain();mphase.gain.value=window.__mixerMasterPhase?-1:1;if(mpan.pan)mpan.pan.value=(window.__mixerMasterPan||0)/100;master.connect(mphase);mphase.connect(mpan);mpan.connect(comp);let masterFxOut=comp;if(window.__mixerEffectChain&&window.__mixTracks&&window.__mixTracks[0]){masterFxOut=off.createGain();window.__mixerEffectChain(off,comp,masterFxOut,window.__mixTracks[0],0)}if (typeof buildMasterEQ === "function") buildMasterEQ(off, masterFxOut, off.destination); else masterFxOut.connect(off.destination);

    // same scheduling code as live playback, rendered offline
    const sB = window.__swingBeat || function(b) { return b; };
    const toT = function(beat) { return Math.max(0, (sB(beat) - renderStart) * spb); };
    const loopStart = renderStart, loopEndB = renderEnd;

    window.__offlineVoices = [];
    state.layers.forEach(function(L, li) {
      if (!layerAudible(L)) return;
      const P = L.patch;
      const voices = [];
      const playlistClips = (songMode && window.__playlistClips) ? window.__playlistClips : [];
      const notes = (songMode && playlistClips.length && window.__playlistNotesForLayer)
        ? window.__playlistNotesForLayer(li) : L.notes;

      if (isDrumLayer(L)) {
        notes.forEach(function(n) {
          const t0 = toT(n.start);
          if (n.start >= loopEndB || t0 >= dur) return;
          playDrumVoice(off, master, PITCH_MAX - n.pitch, t0, n.vel, { pan: n.pan });
        });
        return;
      }
      // base notes
      notes.forEach(function(n) {
        if (n.slide) return;
        if (n.start >= loopEndB) return;
        const t0 = toT(n.start);
        if (t0 >= dur) return;
        const v = createVoice(off, master, P, n.pitch, t0, { vel: n.vel / 127, pan: (n.pan || 0) / 100 });
        v.noteId = n.id;
        v.layerIndex = li;
        window.__offlineVoices.push(v);
        const tail = slideTailBeats(notes, n) * spb;
        v.release(t0 + Math.max(0.02, n.len * spb), t0 + n.len * spb + tail);
        voices.push(v);
      });
      // FL slide automation — identical rules to live playback
      notes.forEach(function(n) {
        if (!n.slide) return;
        const plan = slidePlan(notes, n);
        if (!plan.host) return;                       // orphaned slides are silent
        if (plan.startBeat >= loopEndB) return;
        let hv = null;
        for (let i = 0; i < voices.length; i++) if (voices[i].noteId === plan.host.id) hv = voices[i];
        if (!hv) return;
        const tGlide = toT(plan.startBeat);
        const gDur = Math.max(0.02, plan.durBeats * spb);
        applyGlidePlanOffline(off, hv, plan, tGlide, gDur);
      });
      void loopStart;
    });

    if (window.__schedulePlaylistAudio && songMode) window.__schedulePlaylistAudio(off, master, renderStart, renderEnd, spb, true);
    if (window.__scheduleAmbientOffline) window.__scheduleAmbientOffline(off, master, renderStart, renderEnd, spb);
    if (window.__scheduleAdvancedAutomation) window.__scheduleAdvancedAutomation(off, renderStart, renderEnd, spb, master, mpan);
    if (window.__scheduleOfflineSidechain) window.__scheduleOfflineSidechain(off, renderStart, renderEnd, spb, master);
    const rendered = await off.startRendering();
    window.__offlineVoices = [];
    if (window.__disposeOfflineMixer) window.__disposeOfflineMixer(off);
    const blob = encodeWav(rendered);
    downloadBlob(blob, "piano-roll-" + (songMode ? "song" : "pattern") + "-" + state.bpm + "bpm.wav");
    toast("WAV EXPORTED \u00b7 " + rendered.duration.toFixed(1) + "s");
  } catch (err) {
    console.error(err);
    toast("EXPORT FAILED");
  }
  btn.textContent = "EXPORT WAV";
  btn.disabled = false;
}

/* ---------------------------------------------------------------
   10. INIT
   --------------------------------------------------------------- */
function init() {
  buildStarter();
  buildOscBank();
  buildScopes();
  wireSynthControls();
  wireToolbar();
  wireDrumUI();
  resetHistory();
  state.noteColor = layer().color;
  syncToolbarToggles();
  syncLayerUI();
  layoutCanvas();
  // center the view on the starter pattern's register
  state.scrollY = (PITCH_MAX - 78) * PR.rowH - (RH - PR.gutterTop) / 2;
  clampScroll();
  focusLayerNotes(layer());
  requestDraw(); requestLaneDraw();
  requestAnimationFrame(tick);

  let rt = null;
  const ro = new ResizeObserver(function() {
    if (rt) cancelAnimationFrame(rt);
    rt = requestAnimationFrame(function() { layoutCanvas(); requestDraw(); requestLaneDraw(); });
  });
  ro.observe($("#rollWrap"));
  ro.observe($("#laneWrap"));
  window.addEventListener("resize", function() { layoutCanvas(); requestDraw(); requestLaneDraw(); });

  // first interaction unlocks audio
  const unlock = function() {
    ac();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);

  setTimeout(function() { toast("PRESS SPACE TO PLAY \u00b7 TAB FOR SYNTH"); }, 500);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
else init();
