"use strict";
/* ==================================================================
   VANTA SKETCHUP  ·  single-file DAW
   Sections: 1 utils/state · 2 synthesis engine · 3 sequencer
             4 piano roll canvas · 5 velocity lane · 6 interaction
             7 synth UI · 8 toolbar/transport · 9 persistence/export
   ================================================================== */

/* ---------------------------------------------------------------
   1. UTILITIES & STATE
   --------------------------------------------------------------- */
const $  = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp  = (a, b, t) => a + (b - a) * t;
const uid   = () => (uid._n = (uid._n || 0) + 1, "n" + Date.now().toString(36) + "_" + uid._n);
const NOTE_NAMES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const isBlackPitch = (p) => [1,3,6,8,10].indexOf(((p % 12) + 12) % 12) >= 0;
const noteName = (p) => NOTE_NAMES[((p % 12) + 12) % 12] + (Math.floor(p / 12) - 1);
const freqOf   = (p) => 440 * Math.pow(2, (p - 69) / 12);

/* Note pitch range: C1 (24) .. B7 — "C1 to C7" keyboard scrolling window */
const PITCH_MIN = 24, PITCH_MAX = 107;

/* note colours — curated high-contrast palette.
   `ink`/`tri` are chosen automatically from the fill luminance. */
/* ---------------------------------------------------------------
   NOTE PALETTES
   ---------------------------------------------------------------
   The six slots are fixed (red, black, white, steel, maroon, ghost) because
   they are the identities saved inside every project — but the GRAPHIC for
   each slot belongs to the active theme:

     VANTA   red family            MONO    greyscale, white -> dark grey
     PAPER   black / red editorial CHROME  steel blue-grey
     LIME    green family, light -> dark

   So a note keeps its slot through a theme change and simply re-renders in
   that theme's hue family.
   --------------------------------------------------------------- */
const NOTE_PALETTES = {
  vanta: {
    red:    { label: "CRIMSON",  short: "RED", fill: "#FF1E1E", fill2: "#B80E0E", stroke: "#5A0505" },
    black:  { label: "PITCH",    short: "BLK", fill: "#050505", fill2: "#000000", stroke: "#FFFFFF" },
    white:  { label: "STARK",    short: "WHT", fill: "#FFFFFF", fill2: "#C9C9C9", stroke: "#000000" },
    steel:  { label: "STEEL",    short: "STL", fill: "#9EA7B3", fill2: "#78828F", stroke: "#000000" },
    maroon: { label: "MAROON",   short: "MRN", fill: "#7A0010", fill2: "#4E000A", stroke: "#FF5A5A" },
    ghost:  { label: "GHOST",    short: "GST", fill: "#3A3A3A", fill2: "#262626", stroke: "#9A9A9A" }
  },
  /* greyscale ladder: white -> dark grey */
  mono: {
    red:    { label: "PAPER",    short: "PAP", fill: "#FFFFFF", fill2: "#D6D6D6", stroke: "#000000" },
    black:  { label: "INK",      short: "INK", fill: "#161616", fill2: "#0A0A0A", stroke: "#8C8C8C" },
    white:  { label: "CHALK",    short: "CHL", fill: "#E2E2E2", fill2: "#B4B4B4", stroke: "#000000" },
    steel:  { label: "GREY",     short: "GRY", fill: "#8A8A8A", fill2: "#6A6A6A", stroke: "#000000" },
    maroon: { label: "GRAPHITE", short: "GRP", fill: "#4A4A4A", fill2: "#333333", stroke: "#B4B4B4" },
    ghost:  { label: "DARKGREY", short: "DK",  fill: "#2A2A2A", fill2: "#1C1C1C", stroke: "#7A7A7A" }
  },
  paper: {
    red:    { label: "VERMILION",short: "RED", fill: "#D90429", fill2: "#B00320", stroke: "#6A0010" },
    black:  { label: "INK",      short: "BLK", fill: "#111111", fill2: "#000000", stroke: "#FFFFFF" },
    white:  { label: "PAPER",    short: "WHT", fill: "#FFFFFF", fill2: "#DCDCDC", stroke: "#111111" },
    steel:  { label: "SLATE",    short: "STL", fill: "#8A8A8A", fill2: "#6C6C6C", stroke: "#111111" },
    maroon: { label: "CRIMSON",  short: "MRN", fill: "#7A0016", fill2: "#52000E", stroke: "#D90429" },
    ghost:  { label: "FADED",    short: "GST", fill: "#C4C4C4", fill2: "#AEAEAE", stroke: "#4A4A4A" }
  },
  chrome: {
    red:    { label: "SIGNAL",   short: "SIG", fill: "#D8E1E8", fill2: "#A9B6C1", stroke: "#46525E" },
    black:  { label: "GUNMETAL", short: "BLK", fill: "#161B21", fill2: "#0A0D10", stroke: "#8C98A4" },
    white:  { label: "CHROME",   short: "CHR", fill: "#F2F7FA", fill2: "#C2CDD6", stroke: "#3F4A56" },
    steel:  { label: "TITANIUM", short: "STL", fill: "#8C98A4", fill2: "#6C7A88", stroke: "#0A0C0F" },
    maroon: { label: "BLUESTEEL",short: "BLU", fill: "#4A5A6A", fill2: "#344250", stroke: "#C2CDD6" },
    ghost:  { label: "SHADOW",   short: "GST", fill: "#2C353E", fill2: "#1E252C", stroke: "#7A8794" }
  },
  /* green ladder: light -> dark */
  lime: {
    red:    { label: "LIME",     short: "LIM", fill: "#75E600", fill2: "#4FB300", stroke: "#1F3A0C" },
    black:  { label: "FOREST",   short: "BLK", fill: "#12200E", fill2: "#0B1408", stroke: "#9DC48C" },
    white:  { label: "SAGE",     short: "WHT", fill: "#EAF7E2", fill2: "#C4DDB8", stroke: "#4FB300" },
    steel:  { label: "MOSS",     short: "MOS", fill: "#8FBF6A", fill2: "#6E9B4C", stroke: "#1F3A0C" },
    maroon: { label: "PINE",     short: "MRN", fill: "#3E8A00", fill2: "#2E6B00", stroke: "#EAF7E2" },
    ghost:  { label: "OLIVE",    short: "GST", fill: "#5C7A4A", fill2: "#445C36", stroke: "#C4DDB8" }
  }
};
const NOTE_COLORS = Object.keys(NOTE_PALETTES.vanta).map(function(k) {
  return Object.assign({ id: k }, NOTE_PALETTES.vanta[k]);
});
const COLORS = NOTE_COLORS.map(function(c) { return c.id; });

/* which hue family each theme draws its notes in */
const PALETTE_FAMILY = { vanta: "red", mono: "grey", paper: "press", chrome: "steel", lime: "green" };
const PALETTE_NAME = { red: "RED FAMILY", grey: "GREYSCALE", press: "BLACK + RED", steel: "STEEL", green: "GREEN FAMILY" };

function paletteOf(themeId) {
  return NOTE_PALETTES[themeId] || NOTE_PALETTES[state.theme] || NOTE_PALETTES.vanta;
}
function colorDef(id) {
  const pal = paletteOf(state.theme);
  if (pal[id]) return Object.assign({ id: id }, pal[id]);
  return Object.assign({ id: "red" }, pal.red);
}
/* WCAG contrast: pick whichever of black / white reads sharper on this fill */
function lumInk(hex) {
  const h = String(hex).replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const lin = function(c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const onWhite = 1.05 / (L + 0.05);      // contrast against white text
  const onBlack = (L + 0.05) / 0.05;      // contrast against black text
  return onBlack >= onWhite ? "#000000" : "#FFFFFF";
}

const state = {
  layers: [],
  active: 0,
  bpm: 128,
  bars: 4,
  beatsPerBar: 4,
  snap: 0.25,
  noteColor: "red",
  slideMode: false,
  ghost: true,
  zoom: 1,
  scrollX: 0,
  scrollY: 0,
  laneH: 118,
  laneMode: "velocity",
  playing: false,
  playhead: 0,
  typingKeys: false,          // BandLab-style typing keyboard playability
  transportMode: "pattern",   // "pattern" = loop the working section, "song" = play the whole project
  loopStart: 0,
  loopEnd: 16,
  loopSel: false,        // playlist ruler selection loops SONG playback
  behindClips: "cel",     // Playlist ▸ View ▸ Behind clips (nothing|plain|cel|glass|aqua|solid|solid2)
  glassHeaders: false,    // optional liquid-glass playlist track headers
  master: 0.78,
  swing: 0,             // 0-100 FL-style shuffle of off-beat 16ths (100 = triplets)
  metro: false,         // metronome click track
  drumGroup: "",        // pad display-filter group ("" = ALL)
  clipboard: null,
  synthOpen: false,
  drumOpen: false,
  drumVel: 100,
  drums: [],
  /* drum PATTERN / SONG: patterns are complete 32-step drum arrangements;
     in SONG mode the arrangement timeline chains them into a drum song */
  drumSong: {
    mode: "pattern",   // "pattern" | "song"
    current: 0,
    patterns: [],      // [{ id, name, steps: {PADKEY: [{step, vel}]} }]
    arrangement: []    // [{ pattern: <id>, repeats: 1 }]
  }
};

const vel = { follow: false, followLeft: 0 };
const keys = { space: false, shift: false, ctrl: false, alt: false };

/* ---- time <-> x mapping (in beats) ---- */
const PR = { pb: 44, x0: 62, rowH: 11, gutterTop: 24 };
function beatsToX(b) { return (b - state.scrollX) * PR.pb * state.zoom + PR.x0; }
function xToBeats(x) { return (x - PR.x0) / (PR.pb * state.zoom) + state.scrollX; }
function pitchToY(p) { // p = midi pitch; row of top edge
  const rows = numRows();
  return PR.gutterTop + (PITCH_MAX - p) * PR.rowH - state.scrollY;
}
function yToPitch(y) {
  return PITCH_MAX - Math.floor((y - PR.gutterTop + state.scrollY) / PR.rowH);
}
function numRows() { return PITCH_MAX - PITCH_MIN + 1; }
function totalBeats() { return state.bars * state.beatsPerBar; }

function snapVal(v) {
  if (!state.snap) return v;
  return Math.round(v / state.snap) * state.snap;
}
function snapDown(v) {
  if (!state.snap) return v;
  return Math.floor(v / state.snap + 1e-6) * state.snap;
}

/* ---------------------------------------------------------------
   DEFAULT PATCH (3x Osc)
   --------------------------------------------------------------- */
function defaultOsc(i) {
  const base = [
    { wave: "sawtooth", coarse: 0,  fine: 0,   mix: 0.72, detune: 8 },
    { wave: "square",   coarse: 0,  fine: -7,  mix: 0.28, detune: 14 },
    { wave: "triangle", coarse: 12, fine: 4,   mix: 0.12, detune: 22 }
  ][i];
  return Object.assign({ on: i === 0 }, base);
}
/* Vital-style per-layer EFFECTS CHAIN.
   Order is fixed: distortion -> chorus -> phaser -> delay -> reverb -> compressor.
   Every unit has an `on` flag and a small set of parameters; all of them are
   plain numbers so they serialise straight into the project file. */
function defaultFX() {
  return {
    dist:  { on: false, drive: 0.35, shape: "soft",   tone: 0.5,  mix: 1.0,  level: 0.85 },
    chor:  { on: false, rate: 0.6,   depth: 0.4,  voices: 2, spread: 0.6, mix: 0.45 },
    phas:  { on: false, rate: 0.25,  depth: 0.55, stages: 4, feedback: 0.3, mix: 0.5 },
    dly:   { on: false, time: 0.32,  sync: "1/8", feedback: 0.35, pingpong: 1, mix: 0.25, damp: 4200 },
    rev:   { on: false, size: 0.55,  damp: 0.5,  predelay: 0.02, mix: 0.22, width: 0.8 },
    comp:  { on: false, thresh: -18, ratio: 4,   attack: 0.006, release: 0.14, makeup: 0.2, mix: 1.0 }
  };
}
function normalizeFX(fx) {
  const out = defaultFX();
  if (!fx) return out;
  Object.keys(out).forEach(function(k) {
    const src = fx[k];
    if (!src) return;
    Object.keys(out[k]).forEach(function(p) {
      if (src[p] === undefined) return;
      out[k][p] = (typeof out[k][p] === "number") ? clamp(+src[p], -2000, 20000) : src[p];
    });
  });
  return out;
}
/* Compact Vital-style modulation: one LFO, one filter envelope, and unison.
   Kept deliberately small so the synth window stays uncrowded. */
function defaultMod() {
  return {
    lfo: { on: false, rate: 2, depth: 0, target: "cutoff", shape: "sine" },
    fenv: { amount: 0, decay: 0.25 },
    unison: { voices: 1, detune: 12, spread: 0.5 }
  };
}
function normalizeMod(mod) {
  const out = defaultMod();
  if (!mod) return out;
  const lfo = mod.lfo || {};
  out.lfo.on = !!lfo.on;
  out.lfo.rate = clamp(lfo.rate != null ? +lfo.rate : out.lfo.rate, 0.02, 20);
  out.lfo.depth = clamp(lfo.depth != null ? +lfo.depth : out.lfo.depth, 0, 1);
  out.lfo.target = ["cutoff", "pitch", "pan", "level"].indexOf(lfo.target) >= 0 ? lfo.target : out.lfo.target;
  out.lfo.shape = ["sine", "triangle", "sawtooth", "square"].indexOf(lfo.shape) >= 0 ? lfo.shape : out.lfo.shape;
  const fenv = mod.fenv || {};
  out.fenv.amount = clamp(fenv.amount != null ? +fenv.amount : out.fenv.amount, -1, 1);
  out.fenv.decay = clamp(fenv.decay != null ? +fenv.decay : out.fenv.decay, 0.01, 2);
  const unison = mod.unison || {};
  out.unison.voices = clamp(Math.round(unison.voices != null ? +unison.voices : out.unison.voices), 1, 4);
  out.unison.detune = clamp(unison.detune != null ? +unison.detune : out.unison.detune, 0, 50);
  out.unison.spread = clamp(unison.spread != null ? +unison.spread : out.unison.spread, 0, 1);
  return out;
}
function defaultPatch() {
  return {
    osc: [defaultOsc(0), defaultOsc(1), defaultOsc(2)],
    filter: { type: "lowpass", cutoff: 2400, q: 0.7 },
    env: { a: 0.004, d: 0.22, s: 0.7, r: 0.18 },
    glide: 0,
    phase: 0,
    poly: "poly",
    level: 0.8,
    drive: 0,
    fx: defaultFX(),
    mod: defaultMod()
  };
}

/* ---------------------------------------------------------------
   PRESET INSTRUMENTS — full 3x Osc patches
   --------------------------------------------------------------- */
function P(oscs, filter, env, extra) {
  const base = defaultPatch();
  return Object.assign(base, {
    osc: oscs.map(function(o) {
      return Object.assign({ on: true, wave: "sine", coarse: 0, fine: 0, mix: 0.6, detune: 0 }, o);
    }),
    filter: Object.assign({ type: "lowpass", cutoff: 2400, q: 0.7 }, filter || {}),
    env: Object.assign({ a: 0.004, d: 0.22, s: 0.7, r: 0.18 }, env || {})
  }, extra || {});
}

/* build an FX chain from the defaults, overriding only what a patch needs.
   Organic patches lean on this: body resonance, breath and room do far more
   for realism than the oscillators alone. */
function FX(o) {
  const base = defaultFX();
  Object.keys(o || {}).forEach(function(k) {
    base[k] = Object.assign(base[k], { on: true }, o[k] || {});
  });
  return base;
}

const PRESETS = [
  { id: "init", name: "INIT 3x OSC", cat: "BASIC", color: "red",
    patch: P([{ wave: "sine", mix: 1 }, { on: false }, { on: false }], {}, {}, { level: 0.7 }) },

  { id: "sawlead", name: "SAW LEAD", cat: "LEAD", color: "red",
    patch: P([
      { wave: "sawtooth", mix: 0.62, detune: 16 },
      { wave: "sawtooth", coarse: -12, fine: 6, mix: 0.30, detune: 26 },
      { wave: "square", fine: -9, mix: 0.14, detune: 34 }
    ], { type: "lowpass", cutoff: 3100, q: 2.4 }, { a: 0.006, d: 0.30, s: 0.55, r: 0.16 },
       { poly: "poly", level: 0.62, drive: 0.25, phase: 0.15 }) },

  { id: "square", name: "SQUARE BASS", cat: "BASS", color: "black",
    patch: P([
      { wave: "square", coarse: -12, mix: 0.75 },
      { wave: "sawtooth", coarse: -12, fine: 8, mix: 0.22 },
      { wave: "sine", coarse: -24, mix: 0.35 }
    ], { type: "lowpass", cutoff: 900, q: 3.2 }, { a: 0.003, d: 0.18, s: 0.35, r: 0.09 },
       { poly: "mono", glide: 0.05, level: 0.8, drive: 0.35 }) },

  { id: "sub808", name: "808 SUB", cat: "BASS", color: "white",
    patch: P([
      { wave: "sine", coarse: -12, mix: 1 },
      { wave: "triangle", coarse: -12, fine: 4, mix: 0.18 },
      { on: false }
    ], { type: "lowpass", cutoff: 420, q: 0.9 }, { a: 0.002, d: 0.5, s: 0.85, r: 0.24 },
       { poly: "mono", glide: 0.12, level: 0.95 }) },

  { id: "pluck", name: "PLUCK", cat: "KEYS", color: "steel",
    patch: P([
      { wave: "triangle", mix: 0.7 },
      { wave: "square", coarse: 12, fine: 3, mix: 0.18 },
      { on: false }
    ], { type: "lowpass", cutoff: 2600, q: 4.5 }, { a: 0.001, d: 0.16, s: 0.0, r: 0.12 },
       { level: 0.72, drive: 0.1 }) },

  { id: "pad", name: "WARM PAD", cat: "PAD", color: "maroon",
    patch: P([
      { wave: "sawtooth", fine: -7, mix: 0.5, detune: 12 },
      { wave: "sawtooth", fine: 7, mix: 0.5, detune: 12 },
      { wave: "triangle", coarse: -12, mix: 0.25 }
    ], { type: "lowpass", cutoff: 1500, q: 1.2 }, { a: 0.55, d: 1.6, s: 0.75, r: 1.5 },
       { level: 0.55 }) },

  { id: "keys", name: "E-PIANO", cat: "KEYS", color: "ghost",
    patch: P([
      { wave: "sine", mix: 0.7 },
      { wave: "sine", coarse: 12, fine: 2, mix: 0.22 },
      { wave: "triangle", fine: -6, mix: 0.12 }
    ], { type: "lowpass", cutoff: 4200, q: 0.8 }, { a: 0.002, d: 0.85, s: 0.25, r: 0.45 },
       { level: 0.7 }) },

  { id: "bell", name: "BELL FM", cat: "KEYS", color: "white",
    patch: P([
      { wave: "sine", mix: 0.6 },
      { wave: "sine", coarse: 19, mix: 0.3 },
      { wave: "sine", coarse: 24, fine: 5, mix: 0.16 }
    ], { type: "highpass", cutoff: 260, q: 0.6 }, { a: 0.001, d: 1.4, s: 0.0, r: 1.1 },
       { level: 0.6 }) },

  { id: "acid", name: "ACID LEAD", cat: "LEAD", color: "red",
    patch: P([
      { wave: "sawtooth", mix: 0.9 },
      { wave: "square", coarse: 0, fine: 11, mix: 0.15 },
      { on: false }
    ], { type: "lowpass", cutoff: 900, q: 11 }, { a: 0.002, d: 0.14, s: 0.18, r: 0.08 },
       { poly: "mono", glide: 0.06, level: 0.7, drive: 0.55 }) },

  { id: "brass", name: "BRASS STAB", cat: "LEAD", color: "steel",
    patch: P([
      { wave: "sawtooth", mix: 0.55, detune: 8 },
      { wave: "sawtooth", coarse: 12, mix: 0.2, detune: 14 },
      { wave: "square", coarse: -12, mix: 0.3 }
    ], { type: "lowpass", cutoff: 2200, q: 1.8 }, { a: 0.04, d: 0.32, s: 0.5, r: 0.22 },
       { level: 0.6, drive: 0.3 }) },

  { id: "organ", name: "ORGAN", cat: "KEYS", color: "maroon",
    patch: P([
      { wave: "sine", mix: 0.5 },
      { wave: "sine", coarse: 12, mix: 0.3 },
      { wave: "sine", coarse: 19, mix: 0.2 }
    ], { type: "lowpass", cutoff: 5200, q: 0.5 }, { a: 0.01, d: 0.05, s: 1.0, r: 0.1 },
       { level: 0.6 }) },

  { id: "theremin", name: "GLIDE LEAD", cat: "LEAD", color: "ghost",
    patch: P([
      { wave: "triangle", mix: 0.8 },
      { wave: "sine", coarse: 12, mix: 0.12 },
      { on: false }
    ], { type: "lowpass", cutoff: 3400, q: 1.4 }, { a: 0.08, d: 0.3, s: 0.8, r: 0.5 },
       { poly: "mono", glide: 0.35, level: 0.65 }) },

  /* ===================== ORGANIC INSTRUMENTS =====================
     Real instruments are not just waveforms: what sells them is the body
     resonance (filter), the noise transient (a breath / rosin / pick layer)
     and the room they sit in.  Each patch below stacks all three.
     ================================================================ */

  { id: "grand", name: "GRAND PIANO", cat: "ORGANIC", color: "white",
    patch: P([
      { wave: "triangle", mix: 0.62 },
      { wave: "sine", coarse: 12, fine: 3, mix: 0.26, detune: 6 },   // hammer / string 2
      { wave: "noise", mix: 0.05 }                                    // felt attack
    ], { type: "lowpass", cutoff: 5200, q: 0.9 }, { a: 0.002, d: 1.1, s: 0.10, r: 0.42 },
       { level: 0.68, poly: "poly",
         fx: FX({ dly: { sync: "1/8", mix: 0.10, feedback: 0.22 },
                  rev: { size: 0.42, mix: 0.20, predelay: 0.012 } }) }) },

  { id: "guitar", name: "NYLON GUITAR", cat: "ORGANIC", color: "maroon",
    patch: P([
      { wave: "triangle", mix: 0.55 },
      { wave: "sawtooth", coarse: 12, fine: -4, mix: 0.18, detune: 9 },  // nylon brightness
      { wave: "noise", mix: 0.07 }                                        // pick / nail
    ], { type: "lowpass", cutoff: 3400, q: 1.6 }, { a: 0.003, d: 0.55, s: 0.08, r: 0.30 },
       { level: 0.66,
         fx: FX({ dist: { drive: 0.10, shape: "soft", tone: 0.62, mix: 0.35, level: 0.9 },
                  chor: { rate: 0.35, depth: 0.22, voices: 2, mix: 0.18 },
                  rev: { size: 0.34, mix: 0.16 } }) }) },

  { id: "strings", name: "STRING ENSEMBLE", cat: "ORGANIC", color: "steel",
    patch: P([
      { wave: "sawtooth", fine: -9, mix: 0.46, detune: 18 },
      { wave: "sawtooth", fine: 9, mix: 0.46, detune: 18 },
      { wave: "triangle", coarse: -12, mix: 0.16 }
    ], { type: "lowpass", cutoff: 2600, q: 0.7 }, { a: 0.34, d: 0.5, s: 0.85, r: 0.9 },
       { level: 0.66,
         fx: FX({ chor: { rate: 0.28, depth: 0.55, voices: 3, spread: 0.85, mix: 0.42 },
                  rev: { size: 0.72, mix: 0.30, predelay: 0.028 } }) }) },

  { id: "brassens", name: "BRASS SECTION", cat: "ORGANIC", color: "steel",
    patch: P([
      { wave: "sawtooth", mix: 0.55, detune: 14 },
      { wave: "sawtooth", coarse: 12, fine: 6, mix: 0.22, detune: 18 },
      { wave: "square", coarse: -12, mix: 0.18 }
    ], { type: "lowpass", cutoff: 1800, q: 1.4 }, { a: 0.09, d: 0.4, s: 0.72, r: 0.16 },
       { level: 0.58, drive: 0.18,
         fx: FX({ comp: { thresh: -20, ratio: 3.5, attack: 0.008, release: 0.18, makeup: 0.22 },
                  rev: { size: 0.30, mix: 0.14 } }) }) },

  { id: "flute", name: "FLUTE", cat: "ORGANIC", color: "ghost",
    patch: P([
      { wave: "sine", mix: 0.78 },
      { wave: "triangle", coarse: 12, mix: 0.10 },
      { wave: "noise", mix: 0.12 }                                    // breath
    ], { type: "lowpass", cutoff: 4200, q: 1.1 }, { a: 0.07, d: 0.2, s: 0.88, r: 0.26 },
       { level: 0.6, poly: "mono", glide: 0.05,
         fx: FX({ chor: { rate: 0.5, depth: 0.25, voices: 2, mix: 0.16 },
                  rev: { size: 0.55, mix: 0.24 } }) }) },

  { id: "clarinet", name: "CLARINET", cat: "ORGANIC", color: "black",
    patch: P([
      { wave: "square", mix: 0.58 },
      { wave: "sine", coarse: 12, mix: 0.16 },
      { wave: "noise", mix: 0.035 }
    ], { type: "lowpass", cutoff: 2600, q: 1.3 }, { a: 0.045, d: 0.18, s: 0.8, r: 0.14 },
       { level: 0.62, poly: "mono", glide: 0.03,
         fx: FX({ rev: { size: 0.40, mix: 0.18 } }) }) },

  { id: "organchurch", name: "CHURCH ORGAN", cat: "ORGANIC", color: "maroon",
    patch: P([
      { wave: "sine", mix: 0.52 },
      { wave: "sine", coarse: 12, mix: 0.30 },
      { wave: "sine", coarse: 19, fine: 4, mix: 0.22 }
    ], { type: "lowpass", cutoff: 5600, q: 0.4 }, { a: 0.02, d: 0.6, s: 1.0, r: 0.35 },
       { level: 0.55,
         fx: FX({ chor: { rate: 0.16, depth: 0.35, voices: 3, mix: 0.30 },
                  rev: { size: 0.92, mix: 0.42, predelay: 0.045 } }) }) },

  { id: "marimba", name: "MARIMBA", cat: "ORGANIC", color: "steel",
    patch: P([
      { wave: "sine", mix: 0.7 },
      { wave: "sine", coarse: 24, mix: 0.14 },                        // wooden 4th harmonic
      { wave: "noise", mix: 0.03 }                                     // mallet
    ], { type: "lowpass", cutoff: 3000, q: 2.2 }, { a: 0.001, d: 0.48, s: 0.0, r: 0.24 },
       { level: 0.7,
         fx: FX({ rev: { size: 0.36, mix: 0.20 } }) }) },

  { id: "harp", name: "HARP", cat: "ORGANIC", color: "white",
    patch: P([
      { wave: "triangle", mix: 0.66 },
      { wave: "sine", coarse: 12, fine: -5, mix: 0.20 },
      { wave: "noise", mix: 0.04 }
    ], { type: "lowpass", cutoff: 4600, q: 1.1 }, { a: 0.001, d: 0.9, s: 0.05, r: 0.5 },
       { level: 0.62,
         fx: FX({ rev: { size: 0.50, mix: 0.26 } }) }) },

  { id: "epiano", name: "RHODES", cat: "ORGANIC", color: "red",
    patch: P([
      { wave: "sine", mix: 0.66 },
      { wave: "sine", coarse: 12, fine: 7, mix: 0.18 },
      { wave: "triangle", coarse: 19, mix: 0.08 }                     // tine bark
    ], { type: "lowpass", cutoff: 3400, q: 1.0 }, { a: 0.003, d: 0.9, s: 0.22, r: 0.4 },
       { level: 0.66, drive: 0.12,
         fx: FX({ chor: { rate: 0.42, depth: 0.30, voices: 2, mix: 0.22 },
                  rev: { size: 0.34, mix: 0.16 } }) }) },

  { id: "mandolin", name: "MANDOLIN", cat: "ORGANIC", color: "ghost",
    patch: P([
      { wave: "sawtooth", mix: 0.42 },
      { wave: "triangle", coarse: 12, mix: 0.30 },
      { wave: "noise", mix: 0.09 }                                    // plectrum scrape
    ], { type: "lowpass", cutoff: 3200, q: 2.4 }, { a: 0.001, d: 0.22, s: 0.0, r: 0.16 },
       { level: 0.72,
         fx: FX({ dly: { sync: "1/8D", mix: 0.16, feedback: 0.26 },
                  rev: { size: 0.40, mix: 0.20 } }) }) },

  { id: "choir", name: "CHOIR AAH", cat: "ORGANIC", color: "white",
    patch: P([
      { wave: "sawtooth", fine: -12, mix: 0.36, detune: 20 },
      { wave: "triangle", mix: 0.40, detune: 16 },
      { wave: "sine", coarse: 12, mix: 0.16 }
    ], { type: "lowpass", cutoff: 2000, q: 1.5 }, { a: 0.28, d: 0.6, s: 0.9, r: 0.7 },
       { level: 0.64,
         fx: FX({ chor: { rate: 0.22, depth: 0.6, voices: 3, spread: 0.9, mix: 0.44 },
                  rev: { size: 0.85, mix: 0.38, predelay: 0.035 } }) }) },

  { id: "bassacoustic", name: "UPRIGHT BASS", cat: "ORGANIC", color: "maroon",
    patch: P([
      { wave: "sine", coarse: -12, mix: 0.72 },
      { wave: "triangle", mix: 0.26, detune: 6 },
      { wave: "noise", mix: 0.05 }                                    // finger noise
    ], { type: "lowpass", cutoff: 1100, q: 1.8 }, { a: 0.006, d: 0.6, s: 0.30, r: 0.20 },
       { level: 0.8, poly: "mono", glide: 0.04,
         fx: FX({ comp: { thresh: -22, ratio: 3, attack: 0.012, release: 0.2, makeup: 0.18 },
                  rev: { size: 0.26, mix: 0.12 } }) }) },

  { id: "wobblebass", name: "WOBBLE BASS", cat: "BASS", color: "red",
    patch: P([
      { wave: "sawtooth", mix: 0.72, detune: 10 },
      { wave: "square", coarse: -12, mix: 0.24, detune: 16 },
      { wave: "sine", coarse: -12, mix: 0.30 }
    ], { type: "lowpass", cutoff: 850, q: 7 }, { a: 0.003, d: 0.22, s: 0.62, r: 0.10 },
       { level: 0.78, poly: "mono", glide: 0.02,
         mod: { lfo: { on: true, rate: 2.2, depth: 0.62, target: "cutoff", shape: "sine" },
                fenv: { amount: 0.35, decay: 0.18 },
                unison: { voices: 2, detune: 10, spread: 0.35 } },
         fx: FX({ dist: { drive: 0.28, mix: 0.35 }, comp: { thresh: -20, ratio: 3.5, makeup: 0.18 } }) }) },

  { id: "supersaw", name: "SUPER SAW", cat: "LEAD", color: "white",
    patch: P([
      { wave: "sawtooth", mix: 0.78, detune: 14 },
      { wave: "sawtooth", coarse: 12, mix: 0.18, detune: 20 },
      { wave: "square", mix: 0.10, detune: 8 }
    ], { type: "lowpass", cutoff: 5200, q: 0.8 }, { a: 0.004, d: 0.28, s: 0.72, r: 0.16 },
       { level: 0.66, poly: "poly",
         mod: { lfo: { on: false, rate: 4, depth: 0, target: "pitch", shape: "sine" },
                fenv: { amount: 0.18, decay: 0.30 },
                unison: { voices: 4, detune: 18, spread: 0.85 } },
         fx: FX({ chor: { rate: 0.8, depth: 0.45, voices: 3, spread: 0.8, mix: 0.32 },
                  rev: { size: 0.45, mix: 0.20 }, dly: { sync: "1/8D", mix: 0.14, feedback: 0.25 } }) }) }
];

const CUSTOM_PRESET_KEY = "vanta-custom-presets-v1";
function escapePresetText(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, function(c) {
    return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
  });
}
function cleanPresetName(name, fallback) {
  const n = String(name == null ? "" : name).trim().replace(/\s+/g, " ").slice(0, 32);
  return n || fallback || "CUSTOM";
}
function getCustomPresets() {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESET_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr.filter(function(p) { return p && p.id && p.name && p.patch; }).map(function(p) {
      return {
        id: String(p.id),
        name: cleanPresetName(p.name, "CUSTOM"),
        cat: "CUSTOM",
        color: p.color || "red",
        custom: true,
        patch: normalizePatch(clonePatch(p.patch))
      };
    });
  } catch (e) { return []; }
}
function setCustomPresets(list) {
  try {
    localStorage.setItem(CUSTOM_PRESET_KEY, JSON.stringify((list || []).map(function(p) {
      return { id: p.id, name: p.name, cat: "CUSTOM", color: p.color || "red", patch: p.patch };
    })));
  } catch (e) {}
  if (typeof renderPresetMenu === "function") renderPresetMenu();
  if (typeof syncLayerUI === "function") syncLayerUI();
}
function allPresets() { return PRESETS.concat(getCustomPresets()); }
function presetByID(id) {
  const list = allPresets();
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}
function clonePatch(p) { return JSON.parse(JSON.stringify(p)); }
function saveCurrentPresetAs(name) {
  const L = layer();
  if (!L) return null;
  const clean = cleanPresetName(name, "MY PRESET");
  const list = getCustomPresets();
  const id = "user-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  const pr = { id: id, name: clean, cat: "CUSTOM", color: L.color || "red", custom: true, patch: normalizePatch(clonePatch(L.patch)) };
  list.push(pr);
  setCustomPresets(list);
  L.preset = id;
  L.name = clean.length > 14 ? clean.slice(0, 14) : clean;
  syncLayerUI(); syncPatchUI();
  toast("PRESET SAVED · " + clean);
  return pr;
}
function renameCustomPreset(id, name) {
  const list = getCustomPresets();
  const pr = list.filter(function(p) { return p.id === id; })[0];
  if (!pr) return null;
  pr.name = cleanPresetName(name, pr.name);
  setCustomPresets(list);
  const L = layer();
  if (L && L.preset === id) {
    L.name = pr.name.length > 14 ? pr.name.slice(0, 14) : pr.name;
    syncLayerUI();
  }
  toast("PRESET RENAMED · " + pr.name);
  return pr;
}
function deleteCustomPreset(id) {
  const list = getCustomPresets().filter(function(p) { return p.id !== id; });
  setCustomPresets(list);
  const L = layer();
  if (L && L.preset === id) {
    L.preset = null;
    L.name = "CUSTOM";
    syncLayerUI();
  }
  toast("PRESET DELETED");
  return true;
}

/* ---------------------------------------------------------------
   VITAL PRESET IMPORT (.vital = bare JSON with a settings object)
   Vital is a wavetable synth; Vanta approximates each preset with the
   closest 3-oscillator patch: wavetable name -> wave, filter/envelope/
   LFO/unison/FX mapped by parameter name. Sample audio is skipped.
   --------------------------------------------------------------- */
function vNum(s, key, def) {
  const v = s ? s[key] : undefined;
  return typeof v === "number" && Number.isFinite(v) ? v : def;
}
function vOn(s, key) { return vNum(s, key, 0) > 0.5; }
function vEnvTime(stored) { return clamp(Math.pow(Math.max(0, stored || 0), 4), 0.001, 32); }
function vCutoffHz(stored) { return clamp(8.1757989156 * Math.pow(2, (stored == null ? 60 : stored) / 12), 20, 20000); }
function vExpHz(stored) { return clamp(Math.pow(2, stored == null ? 1 : stored), 0.02, 20); }
function vWaveFromName(name) {
  const n = typeof name === "string" ? name.toLowerCase() : "";
  if (n.indexOf("noise") >= 0) return "noise";
  if (n.indexOf("saw") >= 0) return "sawtooth";
  if (n.indexOf("square") >= 0 || n.indexOf("pulse") >= 0) return "square";
  if (n.indexOf("tri") >= 0) return "triangle";
  if (n.indexOf("sin") >= 0) return "sine";
  return "sawtooth";
}
function vLfoShape(name) {
  const n = typeof name === "string" ? name.toLowerCase() : "";
  if (n.indexOf("tri") >= 0) return "triangle";
  if (n.indexOf("saw") >= 0 || n.indexOf("ramp") >= 0) return "sawtooth";
  if (n.indexOf("square") >= 0 || n.indexOf("sqr") >= 0) return "square";
  return "sine";
}
function vitalPresetToPatch(data) {
  if (!data || typeof data !== "object") return null;
  const s = data.settings;
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  if (!["osc_1_on", "osc_2_on", "osc_3_on", "sample_on", "filter_1_cutoff", "env_1_attack"].some(function(k) { return typeof s[k] === "number" && Number.isFinite(s[k]); })) return null;
  const patch = defaultPatch();
  const wts = Array.isArray(s.wavetables) ? s.wavetables : [];
  const lfos = Array.isArray(s.lfos) ? s.lfos : [];
  const mods = Array.isArray(s.modulations) ? s.modulations : [];

  /* oscillators */
  for (let i = 1; i <= 3; i++) {
    const lvl = clamp(vNum(s, "osc_" + i + "_level", 0.70710678119), 0, 1);
    patch.osc[i - 1] = {
      on: vNum(s, "osc_" + i + "_on", i === 1 ? 1 : 0) > 0.5,
      wave: vWaveFromName(wts[i - 1] && wts[i - 1].name),
      coarse: clamp(Math.round(vNum(s, "osc_" + i + "_transpose", 0)), -24, 24),
      fine: clamp(Math.round(vNum(s, "osc_" + i + "_tune", 0) * 100), -100, 100),
      mix: clamp(lvl * lvl, 0, 1),
      detune: 0,
      pan: clamp(vNum(s, "osc_" + i + "_pan", 0), -1, 1),
      phase: clamp(vNum(s, "osc_" + i + "_phase", 0.5), 0, 1)
    };
  }
  /* sub oscillator rides on OSC 3 when that slot is free */
  if (vOn(s, "sub_on") && !patch.osc[2].on) {
    const subWaves = ["sine", "sine", "triangle", "square", "square", "sawtooth"];
    const sl = clamp(vNum(s, "sub_level", 0.7071), 0, 1);
    patch.osc[2] = {
      on: true,
      wave: subWaves[clamp(Math.round(vNum(s, "sub_waveform", 0)), 0, 5)],
      coarse: clamp(Math.round(vNum(s, "sub_transpose", 0)), -24, 24),
      fine: clamp(Math.round(vNum(s, "sub_tune", 0) * 100), -100, 100),
      mix: clamp(sl * sl, 0, 1),
      detune: 0,
      pan: clamp(vNum(s, "sub_pan", 0), -1, 1),
      phase: 0.5
    };
  }

  /* filter: prefer filter 1, fall back to filter 2 */
  const fN = vOn(s, "filter_1_on") || !vOn(s, "filter_2_on") ? 1 : 2;
  const fStyle = Math.round(vNum(s, "filter_" + fN + "_style", 0));
  const fModel = Math.round(vNum(s, "filter_" + fN + "_model", 0));
  const blend = vNum(s, "filter_" + fN + "_blend", 0);
  patch.filter.type = (fStyle === 2 || fStyle === 3) ? "notch"
    : (fStyle === 4 || fModel === 5 || fModel === 6 || fModel === 7) ? "bandpass"
    : blend > 1.5 ? "highpass" : blend > 0.5 ? "bandpass" : "lowpass";
  if (vOn(s, "filter_" + fN + "_on")) {
    patch.filter.cutoff = vCutoffHz(vNum(s, "filter_" + fN + "_cutoff", 60));
    patch.filter.q = clamp(0.5 + vNum(s, "filter_" + fN + "_resonance", 0.5) * 8, 0.1, 24);
  } else {
    /* Vanta always has a filter; an open low-pass approximates bypass. */
    patch.filter.type = "lowpass"; patch.filter.cutoff = 20000; patch.filter.q = 0.1;
  }

  /* Vital Env 1 is permanently wired to voice amplitude. */
  patch.env.a = vEnvTime(vNum(s, "env_1_attack", 0.1495));
  patch.env.d = vEnvTime(vNum(s, "env_1_decay", 1));
  patch.env.s = clamp(vNum(s, "env_1_sustain", 1), 0, 1);
  patch.env.r = vEnvTime(vNum(s, "env_1_release", 0.5476));

  /* voice */
  patch.poly = vNum(s, "polyphony", 8) <= 1 ? "mono" : "poly";
  patch.glide = clamp(Math.pow(2, vNum(s, "portamento_time", -10)), 0, 1.2);
  patch.level = clamp(vNum(s, "voice_amplitude", 1), 0, 1);

  /* Modulation: first supported LFO and envelope routes. */
  const destTarget = function(dest) {
    if (/^filter_[12]_cutoff$/.test(dest)) return "cutoff";
    if (/^osc_[123]_(tune|transpose)$/.test(dest) || dest === "voice_tune") return "pitch";
    if (/^osc_[123]_pan$/.test(dest)) return "pan";
    if (/^osc_[123]_level$/.test(dest) || dest === "voice_amplitude") return "level";
    return null;
  };
  let lfoPicked = false, envPicked = false;
  mods.forEach(function(m, idx) {
    if (!m || vOn(s, "modulation_" + (idx + 1) + "_bypass")) return;
    const src = typeof m.source === "string" ? m.source : "";
    const dest = typeof m.destination === "string" ? m.destination : "";
    const amt = vNum(s, "modulation_" + (idx + 1) + "_amount", 0);
    const lm = src.match(/^lfo_([1-8])$/), tgt = destTarget(dest);
    if (!lfoPicked && lm && tgt && Math.abs(amt) > 0.001) {
      const n = +lm[1], sync = Math.round(vNum(s, "lfo_" + n + "_sync", 1));
      const tempo = clamp(Math.round(vNum(s, "lfo_" + n + "_tempo", 7)), 1, 12);
      let rate = vExpHz(vNum(s, "lfo_" + n + "_frequency", 1));
      if (sync >= 1 && sync <= 3) {
        rate = clamp((state.bpm || 120) / 240 * Math.pow(2, tempo - 6) * (sync === 2 ? 2 / 3 : sync === 3 ? 1.5 : 1), 0.02, 20);
      }
      patch.mod.lfo = { on: true, rate: rate, depth: clamp(Math.abs(amt), 0, 1),
        target: tgt, shape: vLfoShape(lfos[n - 1] && lfos[n - 1].name) };
      lfoPicked = true;
    }
    const em = src.match(/^env_([1-6])$/);
    if (!envPicked && em && /^filter_[12]_cutoff$/.test(dest) && Math.abs(amt) > 0.001) {
      patch.mod.fenv.amount = clamp(amt * 2, -1, 1);
      patch.mod.fenv.decay = clamp(vEnvTime(vNum(s, "env_" + em[1] + "_decay", 1)), 0.01, 2);
      envPicked = true;
    }
  });

  /* unison (global, from OSC 1) */
  const uDet = vNum(s, "osc_1_unison_detune", 4.4721);
  patch.mod.unison = {
    voices: clamp(Math.round(vNum(s, "osc_1_unison_voices", 1)), 1, 4),
    detune: clamp(uDet * uDet * 2, 0, 50),
    spread: clamp(vNum(s, "osc_1_stereo_spread", 1), 0, 1)
  };

  /* effects */
  const fx = patch.fx;
  if (vOn(s, "distortion_on")) {
    const types = ["soft", "hard", "fold", "fold", "hard", "soft"];
    fx.dist.on = true;
    fx.dist.drive = clamp(0.35 + vNum(s, "distortion_drive", 0) / 40, 0, 1);
    fx.dist.mix = clamp(vNum(s, "distortion_mix", 1), 0, 1);
    fx.dist.shape = types[clamp(Math.round(vNum(s, "distortion_type", 0)), 0, 5)];
  }
  if (vOn(s, "chorus_on") || vOn(s, "flanger_on")) {
    const src = vOn(s, "chorus_on") ? "chorus" : "flanger";
    fx.chor.on = true;
    fx.chor.rate = vExpHz(vNum(s, src + "_frequency", -3));
    fx.chor.depth = clamp(vNum(s, src + "_mod_depth", 0.5), 0, 1);
    fx.chor.voices = clamp(Math.round(vNum(s, src + "_voices", 2)), 1, 3);
    fx.chor.spread = clamp(vNum(s, src + "_spread", 1), 0, 1);
    fx.chor.mix = clamp(vNum(s, src + "_dry_wet", 0.5), 0, 1);
  }
  if (vOn(s, "phaser_on")) {
    fx.phas.on = true;
    fx.phas.rate = vExpHz(vNum(s, "phaser_frequency", -3));
    fx.phas.depth = clamp(vNum(s, "phaser_mod_depth", 24) / 48, 0, 1);
    fx.phas.feedback = clamp(vNum(s, "phaser_feedback", 0.5), 0, 0.92);
    fx.phas.mix = clamp(vNum(s, "phaser_dry_wet", 1), 0, 1);
  }
  if (vOn(s, "delay_on")) {
    fx.dly.on = true;
    fx.dly.time = clamp(1 / Math.pow(2, vNum(s, "delay_frequency", 2)), 0.02, 1.5);
    fx.dly.feedback = clamp(Math.abs(vNum(s, "delay_feedback", 0.5)), 0, 0.92);
    fx.dly.mix = clamp(vNum(s, "delay_dry_wet", 0.33), 0, 1);
    fx.dly.pingpong = Math.round(vNum(s, "delay_style", 0)) >= 2 ? 1 : 0;
    const sync = Math.round(vNum(s, "delay_sync", 0));
    const tempo = Math.round(vNum(s, "delay_tempo", 9));
    const tempoMap = { 7: "1/2", 8: "1/4", 9: "1/8", 10: "1/16" };
    if (sync === 0 || !tempoMap[tempo]) fx.dly.sync = "free";
    else if (sync === 2 && tempo === 9) fx.dly.sync = "1/8D";
    else if (sync === 3 && tempo === 9) fx.dly.sync = "1/8T";
    else fx.dly.sync = tempoMap[tempo];
  }
  if (vOn(s, "reverb_on")) {
    const decaySecs = Math.pow(2, vNum(s, "reverb_decay_time", 0));
    fx.rev.on = true;
    fx.rev.size = clamp((decaySecs - 0.35) / 4.2, 0, 1);
    fx.rev.predelay = clamp(vNum(s, "reverb_delay", 0), 0, 0.15);
    fx.rev.mix = clamp(vNum(s, "reverb_dry_wet", 0.25), 0, 1);
  }
  if (vOn(s, "compressor_on")) {
    fx.comp.on = true;
    fx.comp.thresh = clamp(vNum(s, "compressor_band_upper_threshold", -25), -60, 0);
    fx.comp.ratio = clamp(1 + vNum(s, "compressor_band_upper_ratio", 0.857) * 9, 1, 20);
    fx.comp.attack = clamp(0.001 + vNum(s, "compressor_attack", 0.5) * 0.5, 0.001, 1);
    fx.comp.release = clamp(0.01 + vNum(s, "compressor_release", 0.5), 0.01, 1);
    fx.comp.makeup = clamp(vNum(s, "compressor_band_gain", 11.7) / 30, 0, 1);
  }

  const styleColors = { Bass: "red", Lead: "white", Keys: "steel", Pad: "ghost", Percussion: "maroon", Sequence: "black", Experiment: "red", SFX: "maroon", Template: "steel" };
  return {
    name: cleanPresetName(typeof data.preset_name === "string" ? data.preset_name : "", "VITAL IMPORT"),
    color: (typeof data.preset_style === "string" && styleColors[data.preset_style]) || "red",
    patch: normalizePatch(patch)
  };
}
function importVitalPreset(data, fileName) {
  const conv = vitalPresetToPatch(data);
  const L = layer();
  if (!conv || !L) { toast("NOT A VITAL PRESET"); return null; }
  if ((typeof data.preset_name !== "string" || !data.preset_name.trim()) && fileName) conv.name = cleanPresetName(fileName.replace(/\.(vital|json)$/i, ""), "VITAL IMPORT");
  pushHistory("vital import");
  L.patch = conv.patch;
  L.color = conv.color || L.color;
  L.notes.forEach(function(n) { n.color = null; });
  state.noteColor = L.color;
  let saved = saveCurrentPresetAs(conv.name);
  if (saved && !getCustomPresets().some(function(p) { return p.id === saved.id; })) {
    /* Storage can be disabled or full; the patch still applies to this layer. */
    L.preset = null; saved = null; syncLayerUI(); syncPatchUI();
  }
  commitHistory();
  window.__preCat = "CUSTOM";
  renderPresetMenu();
  toast(saved ? "VITAL IMPORTED (APPROX.)" + (vOn(data.settings, "sample_on") ? " · SAMPLE SKIPPED" : "")
    : "IMPORTED · PRESET NOT SAVED (STORAGE FULL)");
  return saved;
}
function handleVitalFiles(fileListObj) {
  const f = fileListObj && fileListObj[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = function() {
    let data;
    try { data = JSON.parse(String(rd.result).replace(/^\uFEFF/, "")); }
    catch (e) { toast("INVALID VITAL JSON"); return; }
    importVitalPreset(data, f.name);
  };
  rd.onerror = function() { toast("COULD NOT READ PRESET"); };
  rd.readAsText(f);
}

/* apply a preset to the active layer (keeps the notes) */
function applyPreset(id, silent) {
  const pr = presetByID(id);
  const L = layer();
  if (!pr || !L) return;
  pushHistory("preset");
  L.patch = clonePatch(pr.patch);
  L.preset = pr.id;
  L.name = pr.name.length > 14 ? pr.name.slice(0, 14) : pr.name;
  L.color = pr.color || L.color;
  L.notes.forEach(function(n) { n.color = null; });
  state.noteColor = L.color;
  commitHistory();
  syncLayerUI(); syncPatchUI();
  const nm = $("#presetName");
  if (nm) nm.textContent = pr.name;
  requestDraw(); requestLaneDraw();
  if (!silent) toast("PRESET \u00b7 " + pr.name);
}

/* ---------------------------------------------------------------
   MIDI IMPORT — Standard MIDI File (.mid / .midi) parser
   ---------------------------------------------------------------
   Reads format 0/1 files, decodes running status, tempo and time-signature
   meta events, splits by track AND channel, merges sustained note-ons, and
   lays the result out as layers on the piano roll.
   --------------------------------------------------------------- */
function midiReadVar(data, pos) {          // variable-length quantity
  let v = 0, b = 0, n = 0;
  do {
    if (pos.p >= data.length) throw new Error("VARLEN EOF");
    b = data[pos.p++];
    v = (v << 7) | (b & 0x7f);
    n++;
  } while ((b & 0x80) && n < 5);
  return v;
}
function midiStr(data, pos, len) {
  let out = "";
  for (let i = 0; i < len; i++) out += String.fromCharCode(data[pos.p++]);
  return out;
}

function parseMIDI(buffer) {
  const data = new Uint8Array(buffer);
  const pos = { p: 0 };
  if (midiStr(data, pos, 4) !== "MThd") throw new Error("NOT A MIDI FILE");
  const hlen = (data[pos.p] << 24 | data[pos.p + 1] << 16 | data[pos.p + 2] << 8 | data[pos.p + 3]) >>> 0;
  pos.p += 4;
  const fmt = (data[pos.p] << 8) | data[pos.p + 1];
  const ntrk = (data[pos.p + 2] << 8) | data[pos.p + 3];
  const div = (data[pos.p + 4] << 8) | data[pos.p + 5];
  pos.p += hlen;

  const ticksPerBeat = (div & 0x8000) ? 480 : (div || 480);   // SMPTE -> fallback
  const out = { format: fmt, ticksPerBeat: ticksPerBeat, tempoBPM: 120, beatsPerBar: 4,
                tracks: [], noteCount: 0 };

  for (let t = 0; t < ntrk; t++) {
    if (pos.p + 8 > data.length) break;
    const id = midiStr(data, pos, 4);
    const len = (data[pos.p] << 24 | data[pos.p + 1] << 16 | data[pos.p + 2] << 8 | data[pos.p + 3]) >>> 0;
    pos.p += 4;
    const end = Math.min(data.length, pos.p + len);
    if (id !== "MTrk") { pos.p = end; continue; }

    const track = { name: "", channels: {}, notes: 0 };
    const open = {};              // "ch:pitch" -> [tick, vel]
    let tick = 0, running = 0;
    while (pos.p < end) {
      tick += midiReadVar(data, pos);
      let status = data[pos.p];
      if (status & 0x80) { pos.p++; if (status < 0xf0) running = status; }
      else status = running;                   // running status
      if (!status) { pos.p++; continue; }

      const hi = status & 0xf0, ch = status & 0x0f;

      if (status === 0xff) {                   // meta
        const type = data[pos.p++];
        let mlen = midiReadVar(data, pos);
        if (pos.p + mlen > end) mlen = Math.max(0, end - pos.p);   // corrupt length guard
        if (type === 0x03) {
          let nm = "";
          for (let i = 0; i < mlen; i++) nm += String.fromCharCode(data[pos.p + i]);
          track.name = nm.trim();
        } else if (type === 0x51 && mlen >= 3) {
          const us = (data[pos.p] << 16) | (data[pos.p + 1] << 8) | data[pos.p + 2];
          if (us > 0) out.tempoBPM = Math.round(60000000 / us);
        } else if (type === 0x58 && mlen >= 2) {
          if (data[pos.p]) out.beatsPerBar = data[pos.p];
        } else if (type === 0x2f) { pos.p += mlen; break; }
        pos.p += mlen;
        continue;
      }
      if (status === 0xf0 || status === 0xf7) { // sysex
        let slen = midiReadVar(data, pos);
        if (pos.p + slen > end) slen = Math.max(0, end - pos.p);
        pos.p += slen;
        continue;
      }

      if (hi === 0x90 || hi === 0x80) {        // note on / off
        const pitch = data[pos.p++], vel = data[pos.p++];
        const key = ch + ":" + pitch;
        if (hi === 0x90 && vel > 0) {
          open[key] = [tick, vel];
        } else if (open[key]) {
          const st = open[key][0], v = open[key][1];
          delete open[key];
          (track.channels[ch] = track.channels[ch] || []).push({
            pitch: pitch, start: st / ticksPerBeat,
            len: Math.max(1 / 32, (tick - st) / ticksPerBeat), vel: v
          });
          track.notes++;
          out.noteCount++;
        }
        continue;
      }
      if (hi === 0xa0 || hi === 0xb0 || hi === 0xe0) { pos.p += 2; continue; }
      if (hi === 0xc0 || hi === 0xd0) { pos.p += 1; continue; }
      pos.p++;                                  // unknown -> skip a byte
    }
    // close any hanging notes at the end of the track
    Object.keys(open).forEach(function(k) {
      const ch = +k.split(":")[0], pitch = +k.split(":")[1];
      (track.channels[ch] = track.channels[ch] || []).push({
        pitch: pitch, start: open[k][0] / ticksPerBeat, len: 1, vel: open[k][1]
      });
      out.noteCount++;
      track.channels[ch].sort(function(a, b) { return a.start - b.start; });
    });
    pos.p = end;
    if (track.notes || Object.keys(track.channels).length) out.tracks.push(track);
  }
  return out;
}

/* turn a parsed MIDI file into layers (one per track+channel, up to 8) */
const MIDI_COLORS = ["red", "white", "black", "steel", "maroon", "ghost"];
function midiToLayers(parsed, opts) {
  opts = opts || {};
  const parts = [];
  parsed.tracks.forEach(function(tr, ti) {
    Object.keys(tr.channels).forEach(function(ch) {
      const notes = tr.channels[ch];
      if (!notes.length) return;
      let lo = 127, hi = 0;
      notes.forEach(function(n) { lo = Math.min(lo, n.pitch); hi = Math.max(hi, n.pitch); });
      parts.push({
        name: (tr.name || ("TRK " + (ti + 1))) + " · CH" + (+ch + 1),
        notes: notes, lo: lo, hi: hi
      });
    });
  });
  parts.sort(function(a, b) { return b.notes.length - a.notes.length; });
  const keep = parts.slice(0, 8);
  if (!keep.length) return [];

  // keep the pitches inside the roll's range
  let end = 0;
  keep.forEach(function(p) { p.notes.forEach(function(n) { end = Math.max(end, n.start + n.len); }); });
  const layers = keep.map(function(p, i) {
    const L = makeLayer(p.name.slice(0, 16), MIDI_COLORS[i % MIDI_COLORS.length]);
    L.preset = null;
    if (opts.presetID) { const pr = presetByID(opts.presetID); if (pr) L.patch = clonePatch(pr.patch); }
    // transpose whole octaves until the part fits the roll's C1..C7 keyboard
    let shift = 0;
    while (p.hi + shift > PITCH_MAX) shift -= 12;
    while (p.lo + shift < PITCH_MIN) shift += 12;
    if (p.lo + shift < PITCH_MIN) shift = PITCH_MIN - p.lo;   // wider than the keyboard
    if (p.hi + shift > PITCH_MAX) shift = PITCH_MAX - p.hi;
    L.notes = p.notes.map(function(n) {
      return makeNote(clamp(n.pitch + shift, PITCH_MIN, PITCH_MAX), n.start, n.len, clamp(n.vel, 1, 127));
    });
    return L;
  });
  return { layers: layers, end: end };
}

function importMIDI(buffer, fileName) {
  let parsed;
  try { parsed = parseMIDI(buffer); }
  catch (err) { toast("MIDI IMPORT FAILED \u00b7 " + (err.message || "BAD FILE")); return; }
  if (!parsed.noteCount) { toast("MIDI FILE HAS NO NOTES"); return; }
  const res = midiToLayers(parsed, {});
  if (!res.layers.length) { toast("NOTHING TO IMPORT"); return; }

  pushHistory("midi import");
  // append as new layers so an existing melody is never destroyed
  res.layers.forEach(function(L) { state.layers.push(L); });
  state.active = state.layers.length - res.layers.length;
  sel.clear();

  // tempo + length
  if (parsed.tempoBPM >= 60 && parsed.tempoBPM <= 220) {
    state.bpm = parsed.tempoBPM;
    $("#bpm").value = String(state.bpm);
  } else if (parsed.tempoBPM) {
    const tagged = parsed.tempoBPM;
    state.bpm = tagged < 60 ? 60 : 220;
    $("#bpm").value = String(state.bpm);
  }
  const needBeats = Math.ceil(res.end / state.beatsPerBar) * state.beatsPerBar;
  const needBars = Math.max(1, Math.round(needBeats / state.beatsPerBar));
  state.bars = needBars <= 1 ? 1 : needBars <= 2 ? 2 : needBars <= 4 ? 4 : 8;
  $("#bars").value = String(state.bars);
  state.loopStart = 0;
  state.loopEnd = totalBeats();
  state.playhead = 0;
  clampScroll();

  commitHistory();
  syncLayerUI(); syncPatchUI(); syncTransportUI();
  fitView();
  requestDraw(); requestLaneDraw();
  toast("MIDI \u00b7 " + (fileName || "IMPORT") + " \u00b7 " + res.layers.length + " LAYERS \u00b7 " + parsed.noteCount + " NOTES");
}

function openMidiPicker() { $("#midiInput").click(); }

function renderPresetMenu() {
  const menu = $("#presetMenu");
  if (!menu) return;
  /* category tab bar (FL-style clean preset tabs) + filtered list */
  if (!window.__preCat) window.__preCat = "ALL";
  const list = allPresets();
  const cats = ["ALL"];
  list.forEach(function(pr) {
    const c = pr.cat || "OTHER";
    if (cats.indexOf(c) < 0) cats.push(c);
  });
  if (cats.indexOf("CUSTOM") < 0 && getCustomPresets().length) cats.push("CUSTOM");
  const curPreset = layer() ? presetByID(layer().preset) : null;
  const curCustom = !!(curPreset && curPreset.custom);
  let html = '<div class="preTabs">';
  cats.forEach(function(c) {
    html += '<button type="button" class="preTab' + (c === window.__preCat ? " on" : "") +
      '" data-cat="' + escapePresetText(c) + '">' + escapePresetText(c) + '</button>';
  });
  html += '</div>';
  html += '<div class="preActions">' +
    '<button type="button" data-preact="save">SAVE AS…</button>' +
    '<button type="button" data-preact="import" title="Import a Vital preset as an approximate Vanta patch; samples and custom wavetables are not imported">IMPORT VITAL…</button>' +
    '<button type="button" data-preact="rename"' + (curCustom ? "" : " disabled") + '>RENAME</button>' +
    '<button type="button" data-preact="delete"' + (curCustom ? "" : " disabled") + '>DELETE</button>' +
    '</div>';
  list.forEach(function(pr) {
    const cat = pr.cat || "OTHER";
    if (window.__preCat !== "ALL" && cat !== window.__preCat) return;
    const cur = layer() && (layer().preset === pr.id);
    html += '<div class="mi' + (cur ? " on" : "") + '" data-preset="' + escapePresetText(pr.id) + '">' +
      '<span>' + escapePresetText(pr.name) + '</span><span class="k">' + escapePresetText(cat) + '</span></div>';
  });
  menu.innerHTML = html;
  $$("#presetMenu .preTab").forEach(function(el) {
    el.addEventListener("click", function(e) {
      e.stopPropagation();
      window.__preCat = el.dataset.cat;
      renderPresetMenu();
    });
  });
  $$("#presetMenu .mi").forEach(function(el) {
    el.addEventListener("click", function(e) {
      e.stopPropagation();
      applyPreset(el.dataset.preset);
      menu.classList.add("hidden");
    });
  });
  $$("#presetMenu [data-preact]").forEach(function(el) {
    el.addEventListener("click", function(e) {
      e.stopPropagation();
      const act = el.dataset.preact;
      const L = layer();
      if (act === "save") {
        const name = window.prompt ? window.prompt("Preset name", curPreset ? curPreset.name : "MY PRESET") : null;
        if (name != null && String(name).trim()) {
          saveCurrentPresetAs(name);
          window.__preCat = "CUSTOM";
          renderPresetMenu();
        }
      } else if (act === "import") {
        const inp = document.getElementById("vitalInput");
        if (inp) inp.click();
      } else if (act === "rename" && curCustom) {
        const name = window.prompt ? window.prompt("Rename preset", curPreset.name) : null;
        if (name != null && String(name).trim()) {
          renameCustomPreset(curPreset.id, name);
          renderPresetMenu();
        }
      } else if (act === "delete" && curCustom) {
        deleteCustomPreset(curPreset.id);
        renderPresetMenu();
      }
    });
  });
}

function makeLayer(name, color) {
  return {
    id: uid(),
    name: name,
    color: color || "red",
    notes: [],
    muted: false,
    solo: false,
    preset: null,
    patch: defaultPatch()
  };
}
function makeNote(pitch, start, len, velocity, extra) {
  return Object.assign({
    id: uid(),
    pitch: pitch,
    start: start,
    len: Math.max(len, 0.01),
    vel: velocity == null ? 100 : velocity,
    pan: 0,
    slide: false,
    /* FL slide-note types:
       "pitch"  - slides by `slideSemis` semitones relative to the target note
       "smooth" - curved (eased) slide to the note's own pitch
       "hold"   - slides to the note's own pitch and stays there          */
    slideType: "pitch",
    slideSemis: 0,
    color: null
  }, extra || {});
}

/* ---------------------------------------------------------------
   FL STUDIO SLIDE-NOTE SEMANTICS
   ---------------------------------------------------------------
   · A slide note never sounds on its own: it modulates the MONOPHONIC voice
     of the note it slides from.
   · The base note must be the note that is already sounding, i.e. it must
     START BEFORE the slide note and still be held when the slide begins
     (FL calls these "target notes").
   · The glide always goes UP from the sounding pitch to the slide target —
     a slide note placed BELOW its base glides UP to that lower pitch, it does
     not jump.
   · When the slide note ends while the base note is still held, the pitch
     RETURNS to the base note's pitch (pitch/smooth). Only "hold" keeps the
     slid pitch for the rest of the base note.
   · A slide note with no target note is silent (it is drawn dimmed).
   --------------------------------------------------------------- */
const SLIDE_TYPES = ["pitch", "smooth", "hold"];
function slideTypeOf(n) {
  return n && SLIDE_TYPES.indexOf(n.slideType) >= 0 ? n.slideType : "pitch";
}
/* the base (target) note a slide note modulates, or null when orphaned */
function hostFor(notes, n) {
  let host = null;
  for (let i = 0; i < notes.length; i++) {
    const b = notes[i];
    if (b === n || b.slide) continue;
    if (b.start < n.start - 1e-6 && b.start + b.len > n.start + 1e-6) {
      if (!host || b.start > host.start) host = b;   // the most recent one wins
    }
  }
  return host;
}
/* the pitch the voice glides to, per slide type */
function slideTargetPitch(n, host) {
  const t = slideTypeOf(n);
  if (t === "pitch") {
    const base = host ? host.pitch : n.pitch;
    return clamp(base + (n.slideSemis || 0), PITCH_MIN, PITCH_MAX);
  }
  return clamp(n.pitch, PITCH_MIN, PITCH_MAX);   // smooth / hold use the drawn pitch
}
/* start/length of the glide, clipped to the life of the base note */
function slidePlan(notes, n) {
  const host = hostFor(notes, n);
  const startBeat = host ? Math.max(n.start, host.start) : n.start;
  const endBeat = host ? Math.min(n.start + n.len, host.start + host.len) : n.start + n.len;
  return {
    host: host,
    type: slideTypeOf(n),
    targetPitch: slideTargetPitch(n, host),
    startBeat: startBeat,
    endBeat: endBeat,
    durBeats: Math.max(0.01, endBeat - startBeat)
  };
}
/* ---------------------------------------------------------------
   AUTO TARGET
   ---------------------------------------------------------------
   A slide note is pitch automation, so on its own it is silent (FL rule).
   To keep drawing a slide a one-drag action, this creates the base note the
   slide rides on when there is none: it starts one grid step before the slide
   and runs one step past its end, so the glide has somewhere to return to.
   Returns the base note (existing or freshly created).
   --------------------------------------------------------------- */
function ensureSlideTarget(note, basePitchHint) {
  if (!note || !note.slide) return null;
  const L = layer();
  if (!L) return null;
  const existing = hostFor(L.notes, note);
  if (existing) return existing;
  const step = state.snap > 0 ? state.snap : 0.25;
  let basePitch = basePitchHint;
  if (basePitch == null) basePitch = clamp(note.pitch - 5, PITCH_MIN, PITCH_MAX);
  basePitch = clamp(Math.round(basePitch), PITCH_MIN, PITCH_MAX);
  const startB = Math.max(0, note.start - step);
  const endB = Math.min(totalBeats(), note.start + note.len + step);
  const base = makeNote(basePitch, startB, Math.max(step, endB - startB), note.vel || 100, {
    slide: false,
    color: note.color,
    pan: note.pan || 0
  });
  L.notes.push(base);
  return base;
}

/* how far past its own end a base note must keep sounding because a slide
   note it owns runs longer than it does (beats) */
function slideTailBeats(notes, host) {
  let ext = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.slide) continue;
    if (hostFor(notes, n) !== host) continue;
    const plan = slidePlan(notes, n);
    ext = Math.max(ext, plan.endBeat - (host.start + host.len));
  }
  return Math.max(0, ext);
}

/* ---------------------------------------------------------------
   DRUM MACHINE  (channel rack)
   ---------------------------------------------------------------
   A drum pad is just a shorter piano-roll note on the reserved DRUM layer, but
   drawn as a pad and played from the `state.drums` bank instead of the synth.
   Each bank entry carries a decoded AudioBuffer (user file or synthesised
   fallback) so projects stay portable and always make a sound.
   --------------------------------------------------------------- */
const DRUM_LAYER_ID = "__drums__";
const DRUM_NAMES = ["KICK", "SNARE", "CLAP", "HAT CL", "HAT OP", "RIM", "TOM LO", "TOM HI", "PERC", "CRASH"];

function drumLayer() {
  for (let i = 0; i < state.layers.length; i++) if (state.layers[i].id === DRUM_LAYER_ID) return state.layers[i];
  return null;
}
function drumLayerIndex() {
  for (let i = 0; i < state.layers.length; i++) if (state.layers[i].id === DRUM_LAYER_ID) return i;
  return -1;
}
function isDrumLayer(L) { return !!L && L.id === DRUM_LAYER_ID; }

function makeDrum(i, opt) {
  return Object.assign({
    id: "d" + i + "_" + Math.random().toString(36).slice(2, 7),
    name: DRUM_NAMES[i] || ("PAD " + (i + 1)),
    src: "SYNTH",
    gain: 0.9,
    pan: 0,
    pitch: 0,
    muted: false,
    mixerInsert: 0,
    buffer: null,
    error: null
  }, opt || {});
}

function ensureDrumLayer(withPattern) {
  let L = drumLayer();
  if (!L) {
    L = makeLayer("DRUMS", "red");
    L.id = DRUM_LAYER_ID;
    L.color = "white";
    L.isDrum = true;
    state.layers.push(L);
  }
  if (!state.drums.length) {
    state.drums = [];
    for (let i = 0; i < DRUM_NAMES.length; i++) state.drums.push(makeDrum(i));
    synthFallbackDrums();
    if (withPattern !== false) {
      if (!state.drumSong.patterns.length) initDrumPatterns();
    }
  }
  return L;
}

/* a simple FL-ish 4-bar beat so the rack is immediately audible */
function buildStarterDrums(L) {
  L.notes = [];
  const kick = [0, 1.5, 4, 5.5, 8, 9.5, 12, 13.25, 14];
  const snare = [2, 6, 10, 14];
  const hat = [];
  for (let b = 0; b < 16; b += 0.5) if (b % 0.5 === 0) hat.push(b);
  kick.forEach(function(b, i) { L.notes.push(makeDrumNote(0, b, i % 3 === 0 ? 118 : 104)); });
  snare.forEach(function(b, i) { L.notes.push(makeDrumNote(1, b, i === 3 ? 112 : 100)); });
  hat.forEach(function(b) {
    const open = Math.abs(b % 2) < 1e-6 && b % 4 !== 0;
    L.notes.push(makeDrumNote(open ? 4 : 3, b, open ? 70 : 52 + (b % 1 ? 14 : 0)));
  });
  L.notes.push(makeDrumNote(2, 6.75, 84));
  L.notes.push(makeDrumNote(2, 14.75, 88));
  [0, 4, 8, 12].forEach(function(b) { L.notes.push(makeDrumNote(9, b, 76)); });
  L.notes.push(makeDrumNote(6, 7.5, 90), makeDrumNote(7, 7.75, 94));
  L.notes.push(makeDrumNote(8, 11.5, 88));
}
/* ---------------------------------------------------------------
   DRUM PATTERNS & SONG ARRANGEMENT
   ---------------------------------------------------------------
   A pattern stores one 2-bar drum block as {pattern: [[step, vel], ...]} per pad.
   PATTERN mode loops the current pattern; SONG mode plays the arrangement —
   a chain of patterns (with repeat counts) written into the drum layer as
   real notes, so the piano roll, WAV export and loop region all keep working.
   --------------------------------------------------------------- */
const PATTERN_LEN = 8;   // beats per pattern = 32 sixteenth steps = 2 bars of 4/4

function makePattern(name, blocks) {
  return { id: "p" + Math.random().toString(36).slice(2, 8), name: name, blocks: blocks || {} };
}
function cloneBlocks(b) { return JSON.parse(JSON.stringify(b || {})); }

function findPattern(id) {
  const ps = state.drumSong.patterns;
  for (let i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
  return null;
}
function currentPattern() {
  const S = state.drumSong;
  return S.patterns[S.current] || S.patterns[0] || null;
}

/* read the drum layer's notes that fall inside pattern p's window (pattern a
   is authored at beats 0..PATTERN_LEN, so any window works by normalising) */
function capturePattern(index) {
  const L = drumLayer();
  const S = state.drumSong;
  const p = S.patterns && S.patterns[index];
  if (!L || !p || !S.patterns.length) return;
  const blocks = {};
  L.notes.forEach(function(n) {
    const pad = PITCH_MAX - n.pitch;
    let step = Math.round(n.start / STEP_RES);
    if (step < 0 || step >= STEP_COUNT) step = ((step % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;
    (blocks[pad] = blocks[pad] || []).push([step, n.vel]);
  });
  p.blocks = blocks;
}

/* write a pattern's blocks into the drum layer at `atBeat` */
function applyPatternBlocks(blocks, atBeat) {
  const L = drumLayer();
  if (!L) return;
  Object.keys(blocks).forEach(function(k) {
    const pad = +k;
    blocks[k].forEach(function(hit) {
      L.notes.push(makeDrumNote(pad, atBeat + hit[0] * STEP_RES, hit[1]));
    });
  });
}

function writePatternToLayer(index) {
  const L = drumLayer();
  const S = state.drumSong;
  const p = S.patterns[index];
  if (!L || !p) return;
  L.notes = [];
  // patterns always sit at the top of the project; PATTERN mode picks the
  // section by looping, it never relocates the notes
  applyPatternBlocks(p.blocks, 0);
}

/* build the whole song arrangement into the drum layer */
function writeSongToLayer() {
  const L = drumLayer();
  const S = state.drumSong;
  if (!L) return;
  L.notes = [];
  let beat = 0;
  S.arrangement.forEach(function(slot) {
    const p = findPattern(slot.pattern);
    if (!p) return;
    for (let r = 0; r < (slot.repeats || 1); r++) {
      applyPatternBlocks(p.blocks, beat);
      beat += PATTERN_LEN;
    }
  });
  // make sure the loop/roll can show the whole song
  const needBars = Math.max(1, Math.ceil(beat / state.beatsPerBar));
  if (needBars > state.bars) {
    state.bars = [1, 2, 4, 8].indexOf(needBars) >= 0 ? needBars : 8;
    $("#bars").value = String(state.bars);
  }
  state.loopEnd = Math.max(state.loopEnd, Math.min(totalBeats(), beat || state.loopEnd));
}

function rebuildDrumLayerFromMode() {
  const S = state.drumSong;
  if (S.mode === "song" && S.arrangement.length) writeSongToLayer();
  else writePatternToLayer(S.current);
}

function setDrumMode(mode) {
  const S = state.drumSong;
  if (S.mode === mode) return;
  closePatternOverwriteMenu();
  pushHistory("drum mode");
  if (S.mode === "pattern") capturePattern(S.current);
  S.mode = mode;
  if (mode === "song" && !S.arrangement.length) {
    // seed the arrangement with the current pattern 4x
    const cur = currentPattern();
    if (cur) S.arrangement = [{ pattern: cur.id, repeats: 4 }];
  }
  rebuildDrumLayerFromMode();
  commitHistory();
  // keep the transport switch in step with the drum switch
  state.transportMode = mode;
  renderDrumPanel();
  syncTransportUI();
  requestDraw(); requestLaneDraw();
  if (mode === "song") {
    const bars = Math.ceil((S.arrangement.length ? PATTERN_LEN * S.arrangement.reduce(function(a, sl) { return a + (sl.repeats || 1); }, 0) : 0) / state.beatsPerBar);
    toast("DRUM SONG \u00b7 " + S.arrangement.length + " SLOT" + (S.arrangement.length === 1 ? "" : "S") + " \u00b7 " + bars + " BAR" + (bars === 1 ? "" : "S"));
    // make sure the whole arrangement is on screen so the switch is obvious
    if (state.drumOpen) { state.scrollX = 0; clampScroll(); requestDraw(); requestLaneDraw(); }
  } else {
    // clip the working section to this one pattern so only it loops
    const r = drumPatRange();
    state.loopStart = r.start;
    state.loopEnd = r.end;
    if (!state.playing) state.playhead = r.start;
    toast("DRUM PATTERN \u00b7 " + (currentPattern() ? currentPattern().name : "A") + " LOOPS ALONE");
    requestDraw(); requestLaneDraw();
  }
  if (state.playing) retriggerTransport();
  syncDrumModeButton();
}

/* the toolbar mirrors the drum mode so it is visible with the panel closed */
function syncDrumModeButton() {
  $$("#drumModeSeg button").forEach(function(x) { x.classList.toggle("on", x.dataset.dmode === state.drumSong.mode); });
}

function selectPattern(index, silent) {
  const S = state.drumSong;
  if (!S.patterns[index]) return;
  if (S.mode === "pattern") capturePattern(S.current);
  S.current = index;
  if (S.mode === "pattern") {
    // PAT = the focused pattern loops; move the transport onto it if it is placed
    const slot = drumFocusSlot();
    state.playhead = 0;
    if (!state.playing) state.playhead = slot ? slot.start : 0;
    rebuildDrumLayerFromMode();
    if (state.playing) retriggerTransport();
    requestDraw(); requestLaneDraw();
  }
  renderDrumPanel();
  syncTransportUI();
  if (!silent) toast("PATTERN " + (index + 1) + " \u00b7 " + S.patterns[index].name);
}

const PATTERN_NAMES = ["A", "B", "C", "D", "E", "F", "G", "H"];

function addPattern() {
  const S = state.drumSong;
  if (S.patterns.length >= PATTERN_NAMES.length) { toast("PATTERN BANK FULL"); return; }
  pushHistory("add pattern");
  const p = makePattern("PATTERN " + PATTERN_NAMES[S.patterns.length]);
  // start a new pattern as a copy of the current one unless it is the first
  if (S.patterns.length) p.blocks = cloneBlocks(currentPattern() ? currentPattern().blocks : {});
  S.patterns.push(p);
  S.current = S.patterns.length - 1;
  if (S.mode === "pattern") rebuildDrumLayerFromMode();
  commitHistory();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
  toast("PATTERN " + PATTERN_NAMES[S.current] + " CREATED");
}

function duplicatePattern() {
  const S = state.drumSong;
  if (S.patterns.length >= PATTERN_NAMES.length) { toast("PATTERN BANK FULL"); return; }
  pushHistory("duplicate pattern");
  if (S.mode === "pattern") capturePattern(S.current);
  const src = currentPattern();
  const p = makePattern("PATTERN " + PATTERN_NAMES[S.patterns.length], cloneBlocks(src ? src.blocks : {}));
  S.patterns.push(p);
  S.current = S.patterns.length - 1;
  if (S.mode === "pattern") rebuildDrumLayerFromMode();
  commitHistory();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
  toast("DUPLICATED \u2192 " + PATTERN_NAMES[S.current]);
}

function deletePattern() {
  const S = state.drumSong;
  if (S.patterns.length <= 1) { toast("LAST PATTERN"); return; }
  pushHistory("delete pattern");
  const gone = S.patterns[S.current];
  S.patterns.splice(S.current, 1);
  S.arrangement = S.arrangement.filter(function(sl) { return sl.pattern !== (gone && gone.id); });
  S.current = clamp(S.current, 0, S.patterns.length - 1);
  rebuildDrumLayerFromMode();
  commitHistory();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
  toast("PATTERN DELETED");
}

/* ---- song arrangement editing ---- */
function arrangeAdd(patternIndex) {
  const S = state.drumSong;
  const p = S.patterns[patternIndex == null ? S.current : patternIndex];
  if (!p) return;
  pushHistory("arrange");
  if (!S.arrangement.length) {
    S.arrangement.push({ pattern: p.id, repeats: 1 });
  } else {
    const last = S.arrangement[S.arrangement.length - 1];
    if (last.pattern === p.id) last.repeats = (last.repeats || 1) + 1;
    else S.arrangement.push({ pattern: p.id, repeats: 1 });
  }
  rebuildDrumLayerFromMode();
  commitHistory();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
}
function arrangeSetSlot(i, patternId, repeats) {
  const S = state.drumSong;
  if (!S.arrangement[i]) return;
  if (patternId != null) S.arrangement[i].pattern = patternId;
  if (repeats != null) S.arrangement[i].repeats = clamp(repeats, 1, 16);
  rebuildDrumLayerFromMode();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
}
function arrangeRemove(i) {
  const S = state.drumSong;
  pushHistory("arrange");
  S.arrangement.splice(i, 1);
  rebuildDrumLayerFromMode();
  commitHistory();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
}
function arrangeMove(i, dir) {
  const S = state.drumSong, a = S.arrangement;
  const j = i + dir;
  if (j < 0 || j >= a.length) return;
  pushHistory("arrange");
  const t = a[i]; a[i] = a[j]; a[j] = t;
  rebuildDrumLayerFromMode();
  commitHistory();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
}
function arrangeClear() {
  const S = state.drumSong;
  pushHistory("clear song");
  S.arrangement = [];
  rebuildDrumLayerFromMode();
  commitHistory();
  renderDrumPanel(); requestDraw(); requestLaneDraw();
  toast("SONG CLEARED");
}
/* jump the loop/playhead to a slot so it can be auditioned */
function arrangeAudition(i) {
  const S = state.drumSong;
  let beat = 0;
  for (let k = 0; k < i; k++) beat += PATTERN_LEN * (S.arrangement[k].repeats || 1);
  const len = PATTERN_LEN * (S.arrangement[i] ? (S.arrangement[i].repeats || 1) : 1);
  state.loopStart = beat;
  state.loopEnd = Math.min(totalBeats(), beat + len);
  state.playhead = beat;
  if (state.playing) { stopPlay(); startPlay(beat); } else seekTo(beat);
  onLoopRangeChanged();
  scrollToBeat(beat);
  requestDraw(); requestLaneDraw();
}

/* pattern bank: blank PATTERN A — no starter beat (new projects start empty) */
function initDrumPatterns() {
  const S = state.drumSong;
  if (S.patterns.length) return;
  ensureDrumLayerSafe(true);
  // new projects start empty - one blank pattern, no starter beat
  S.patterns.push(makePattern("PATTERN A", {}));
  S.current = 0;
  S.mode = "pattern";
  capturePattern(0);
  writePatternToLayer(0);
}

function makeDrumNote(pad, start, vel) {
  return makeNote(PITCH_MAX - pad, start, 0.25, vel == null ? 100 : vel, { color: null });
}

/* ---------- synthesised fallbacks (used until you load your own files) ---------- */
function synthFallbackDrums() {
  const SR = 44100;
  function buf(sec, fn) {
    const n = Math.floor(SR * sec), b = new Float32Array(n);
    let seed = 987654321;
    const rnd = function() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x3fffffff) - 1; };
    for (let i = 0; i < n; i++) b[i] = fn(i / SR, rnd, i);
    return { data: b, sr: SR };
  }
  const expEnv = function(t, k) { return Math.exp(-t * k); };
  const P = {};
  P[0] = buf(0.55, function(t, r) {                       // KICK
    const f = 46 + 130 * expEnv(t, 34);
    const body = Math.sin(2 * Math.PI * f * t) * expEnv(t, 7);
    const click = r() * expEnv(t, 320) * 0.5;
    return Math.tanh((body + click) * 1.7) * 0.92;
  });
  P[1] = buf(0.32, function(t, r) {                       // SNARE
    const n = r() * expEnv(t, 20);
    const tone = (Math.sin(2 * Math.PI * 186 * t) + Math.sin(2 * Math.PI * 278 * t) * 0.6) * expEnv(t, 26) * 0.5;
    return Math.tanh((n * 0.75 + tone) * 1.4) * 0.85;
  });
  P[2] = buf(0.30, function(t, r) {                       // CLAP
    const bursts = [0, 0.011, 0.023, 0.036];
    let e = 0;
    for (let i = 0; i < bursts.length; i++) if (t >= bursts[i]) e += Math.exp(-(t - bursts[i]) * 150) * 0.55;
    e += expEnv(t, 22) * 0.35;
    return r() * e * 0.8;
  });
  P[3] = buf(0.10, function(t, r) { return r() * expEnv(t, 70) * 0.52; });   // CLOSED HAT
  P[4] = buf(0.42, function(t, r) { return r() * expEnv(t, 14) * 0.44; });   // OPEN HAT
  P[5] = buf(0.20, function(t, r) {                                          // RIM
    const a = Math.sin(2 * Math.PI * 1720 * t) * expEnv(t, 90);
    const b2 = Math.sin(2 * Math.PI * 830 * t) * expEnv(t, 60);
    return (a * 0.6 + b2 * 0.4 + r() * expEnv(t, 220) * 0.3) * 0.6;
  });
  P[6] = buf(0.42, function(t) {                                             // TOM LO
    const f = 96 + 70 * expEnv(t, 22);
    return Math.sin(2 * Math.PI * f * t) * expEnv(t, 12) * 0.8;
  });
  P[7] = buf(0.34, function(t) {                                             // TOM HI
    const f = 168 + 90 * expEnv(t, 26);
    return Math.sin(2 * Math.PI * f * t) * expEnv(t, 15) * 0.75;
  });
  P[8] = buf(0.30, function(t, r) {                                          // PERC
    const a = Math.sin(2 * Math.PI * 420 * t) * expEnv(t, 16);
    const b2 = Math.sin(2 * Math.PI * 631 * t) * expEnv(t, 22) * 0.5;
    return (a + b2 + r() * expEnv(t, 120) * 0.25) * 0.6;
  });
  P[9] = buf(1.10, function(t, r) {                                          // CRASH
    const shimmer = (Math.sin(2 * Math.PI * 5210 * t) + Math.sin(2 * Math.PI * 7330 * t)) * 0.12;
    return (r() * 0.8 + shimmer) * expEnv(t, 2.4) * 0.5;
  });
  state.drums.forEach(function(d, i) {
    if (d.src === "FILE" && d.buffer) return;          // keep user samples
    d.synth = P[i] || P[0];
    d.src = "SYNTH";
  });
}

/* Per-pad volume envelope (FL channel-settings INS tab). Applied inside
   playDrumVoice so live playback, previews and the offline WAV render all
   hear it. The FL one-shot defaults (A 0 / S 100% / R 0) are transparent —
   no automation is scheduled unless the user actually shapes the env. */
function applyDrumEnv(g, d, dur, t) {
  const E = d.env;
  if (!E || !(dur > 0)) return;
  const a = Math.max(0, +E.a || 0), dec = Math.max(0.001, +E.d || 0.01),
        s = Math.max(0, Math.min(1, E.s == null ? 1 : +E.s)), r = Math.max(0, +E.r || 0);
  if (a < 0.002 && s > 0.98 && r < 0.005) return;   // FL one-shot defaults: pass-through
  const lv = g.gain.value;
  try {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(a >= 0.002 ? 0.0001 : lv, t);
    if (a >= 0.002) g.gain.linearRampToValueAtTime(lv, t + a);
    const dEnd = t + a + dec;
    g.gain.linearRampToValueAtTime(Math.max(0.0001, lv * s), dEnd);
    if (r >= 0.005) {
      const rs = Math.min(Math.max(dEnd, t + dur - r), t + dur);
      if (rs < t + dur - 0.001) {
        g.gain.setValueAtTime(Math.max(0.0001, lv * s), rs);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
      }
    }
  } catch (e) { /* automation rejected — dry voice still plays */ }
}
function playDrumVoice(ctx, out, padIndex, when, velocity, opts) {
  const d = state.drums[padIndex];
  if (!d || d.muted) return null;
  if (d.mixerInsert && window.__mixerOutput) out = window.__mixerOutput(ctx, d.mixerInsert, out);
  opts = opts || {};
  const t = Math.max(when || ctx.currentTime, ctx.currentTime);
  const g = ctx.createGain();
  const level = (velocity == null ? 1 : velocity / 127) * (d.gain == null ? 0.9 : d.gain);
  g.gain.value = level * (opts.level != null ? opts.level : 1);
  const pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pn) pn.pan.value = clamp(((opts.pan != null ? opts.pan : d.pan) || 0) / 100, -1, 1);
  if (pn) { g.connect(pn); pn.connect(out); } else g.connect(out);

  const src = (d.buffer && d.src === "FILE") ? "file" : "synth";
  let node;
  if (src === "file") {
    node = ctx.createBufferSource();
    node.buffer = d.buffer;
    node.playbackRate.value = Math.pow(2, (d.pitch || 0) / 12);
  } else {
    const sb = d.synth || (state.drums[0] && state.drums[0].synth);
    if (!sb) return null;
    const nb = ctx.createBuffer(1, sb.data.length, sb.sr);
    nb.getChannelData(0).set(sb.data);
    node = ctx.createBufferSource();
    node.buffer = nb;
    node.playbackRate.value = Math.pow(2, (d.pitch || 0) / 12);
  }
  node.connect(g);
  applyDrumEnv(g, d, node.buffer ? node.buffer.duration : 0, t);
  try { node.start(t); } catch (e) { return null; }
  return { stopNow: function(w) { try { node.stop(w || ctx.currentTime); } catch (e) {} }, stopAt: t + (node.buffer ? node.buffer.duration : 1) };
}

/* ---------- decode a user file into a pad ---------- */
function loadDrumFile(padIndex, file) {
  const ctx = ac();
  const rd = new FileReader();
  rd.onload = function() {
    ctx.decodeAudioData(rd.result.slice(0), function(buffer) {
      const d = state.drums[padIndex];
      d.name = file.name.replace(/\.[^.]+$/, "").slice(0, 22).toUpperCase();
      d.fileName = file.name;
      d.buffer = buffer;
      d.src = "FILE";
      d.error = null;
      pushHistory("load sample");
      commitHistory();
      if (state.drumOpen) renderDrumPanel();
      toast("PAD " + (padIndex + 1) + " \u2190 " + file.name);
      playDrumVoice(ac(), masterChain(ac()), padIndex, ac().currentTime, 120, {});
    }, function() {
      state.drums[padIndex].error = "DECODE FAILED";
      if (state.drumOpen) renderDrumPanel();
      toast("CANNOT DECODE " + file.name);
    });
  };
  rd.readAsArrayBuffer(file);
}
/* batch import: load N files onto the selected pad and the following pads */
function loadDrumFiles(padIndex, files) {
  let i = padIndex;
  Array.prototype.slice.call(files).forEach(function(f) {
    if (i >= state.drums.length) return;
    if (/^audio\//.test(f.type) || /\.(wav|mp3|ogg|m4a|aac|flac|opus|webm)$/i.test(f.name)) {
      loadDrumFile(i, f);
      i++;
    }
  });
}

const layer = () => state.layers[state.active];
function activeNotes() { const L = layer(); return L ? L.notes : []; }

/* ---------------------------------------------------------------
   STARTER PATTERN — 3 contrasting layers
   --------------------------------------------------------------- */
function buildStarter() {
  const L1 = makeLayer("LEAD", "red");
  L1.patch = {
    osc: [
      { on: true,  wave: "sawtooth", coarse: 0,  fine: 0,   mix: 0.62, detune: 16 },
      { on: true,  wave: "sawtooth", coarse: -12, fine: 6,  mix: 0.30, detune: 26 },
      { on: true,  wave: "square",   coarse: 0,  fine: -9,  mix: 0.14, detune: 34 }
    ],
    filter: { type: "lowpass", cutoff: 3100, q: 2.4 },
    env: { a: 0.006, d: 0.30, s: 0.55, r: 0.16 },
    glide: 0, phase: 0.15, poly: "poly", level: 0.62, drive: 0.25
  };
  /* the starter LEAD is byte-for-byte the SAW LEAD preset — tag it so the
     preset chooser shows and highlights the right entry instead of CUSTOM */
  L1.preset = "sawlead";
  /* 4-bar starter riff removed - new projects start empty */

  const L2 = makeLayer("808 SUB", "white");
  L2.patch = {
    osc: [
      { on: true,  wave: "sine",     coarse: 0,  fine: 0, mix: 0.94, detune: 0 },
      { on: true,  wave: "triangle", coarse: -12, fine: 0, mix: 0.22, detune: 3 },
      { on: false, wave: "sine",     coarse: 12, fine: 0, mix: 0.0,  detune: 0 }
    ],
    filter: { type: "lowpass", cutoff: 420, q: 1.1 },
    env: { a: 0.004, d: 0.55, s: 0.62, r: 0.30 },
    glide: 0.055, phase: 0, poly: "mono", level: 0.82, drive: 0.05
  };
  /* starter 808 line removed */

  const L3 = makeLayer("PLUCK", "black");
  L3.patch = {
    osc: [
      { on: true,  wave: "triangle", coarse: 12, fine: 0,  mix: 0.60, detune: 10 },
      { on: true,  wave: "sine",     coarse: 24, fine: 5,  mix: 0.28, detune: 18 },
      { on: false, wave: "noise",    coarse: 0,  fine: 0,  mix: 0.0,  detune: 0 }
    ],
    filter: { type: "highpass", cutoff: 780, q: 0.9 },
    env: { a: 0.002, d: 0.16, s: 0.05, r: 0.12 },
    glide: 0, phase: 0.4, poly: "poly", level: 0.55, drive: 0
  };
  /* starter pluck arp removed */

  [L1, L2, L3].forEach(function(l) { l.patch.fx = normalizeFX(l.patch.fx); });
  state.layers = [L1, L2, L3];
  state.active = 0;
  state.loopStart = 0;
  state.loopEnd = 16;
}

/* ---------------------------------------------------------------
   2. SYNTHESIS ENGINE
   --------------------------------------------------------------- */
let actx = null;
function ac() {
  if (!actx) {
    const C = window.AudioContext || window.webkitAudioContext;
    actx = new C({ latencyHint: "interactive" });
  }
  if (actx.state === "suspended") actx.resume();
  return actx;
}

/* master chain */
let masterGain = null, masterComp = null, masterAnalyser = null, masterPhase = null, masterPanner = null;
function masterChain(ctx) {
  if (masterGain) return masterGain;
  masterGain = ctx.createGain();
  masterGain.gain.value = window.__mixerMasterMute ? 0 : state.master;
  masterComp = ctx.createDynamicsCompressor();
  masterComp.threshold.value = -12;
  masterComp.knee.value = 8;
  masterComp.ratio.value = 8;
  masterComp.attack.value = 0.002;
  masterComp.release.value = 0.12;
  masterAnalyser = ctx.createAnalyser();
  masterAnalyser.fftSize = 2048;
  masterPhase = ctx.createGain();
  masterPanner = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  masterPhase.gain.value = window.__mixerMasterPhase ? -1 : 1;
  if (masterPanner.pan && window.__mixerMasterPan != null) masterPanner.pan.value = window.__mixerMasterPan / 100;
  masterGain.connect(masterPhase);
  masterPhase.connect(masterPanner);
  masterPanner.connect(masterComp);
  if (typeof buildMasterEQ === "function") buildMasterEQ(ctx, masterComp, masterAnalyser); else masterComp.connect(masterAnalyser);
  masterAnalyser.connect(ctx.destination);
  return masterGain;
}

/* waveform -> PeriodicWave cache (per audio context: PeriodicWave objects are
   bound to the context that created them, so offline renders need their own) */
const waveCacheMaps = new WeakMap();
function waveCacheFor(ctx) {
  let m = waveCacheMaps.get(ctx);
  if (!m) { m = {}; waveCacheMaps.set(ctx, m); }
  return m;
}
function periodicWave(ctx, type) {
  const cache = waveCacheFor(ctx);
  if (cache[type] && cache[type] !== -1) return cache[type];
  if (cache[type] === -1) return null;
  const N = 48;
  const real = new Float32Array(N), imag = new Float32Array(N);
  for (let n = 1; n < N; n++) {
    if (type === "sawtooth") { imag[n] = (1 / n) * (n % 2 ? 1 : -1) * 1; }
    else if (type === "square") { if (n % 2) imag[n] = (1 / n); }
    else if (type === "triangle") { if (n % 2) imag[n] = (1 / (n * n)) * ((n % 4 === 1) ? 1 : -1); }
    else return null;
  }
  const w = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  cache[type] = w;
  return w;
}

/* Noise buffer (per-context, deterministic LCG so renders are reproducible) */
const noiseBufs = new WeakMap();
function getNoise(ctx) {
  let noiseBuf = noiseBufs.get(ctx);
  if (noiseBuf) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 2);
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    d[i] = (seed / 0x3fffffff) - 1;
  }
  noiseBufs.set(ctx, noiseBuf);
  return noiseBuf;
}

/* filter mapping helpers */
function cutoffFromSlider(v01) { // 0..1 -> 20..20000 exponential
  return 20 * Math.pow(1000, v01);
}
function sliderFromCutoff(hz) { return Math.log(Math.max(20, hz) / 20) / Math.log(1000); }
function resFromSlider(v01) { return 0.1 + v01 * v01 * 24; } // Q 0.1 .. 24
function sliderFromRes(q) { return Math.sqrt(Math.max(0, (q - 0.1) / 24)); }

/* ---------- Voice ---------- */
/* A voice mirrors the 3x Osc: 3 oscillator sources -> gains -> filter -> amp env.
   Slide notes call voice.glideTo(targetHz, timeConstant). */
/* ---------------------------------------------------------------
   LAYER FX RACK (Vital-style effects chain)
   ---------------------------------------------------------------
   A voice no longer connects straight to the mixer; it goes through the
   layer's FX bus, built once per audio context:

       voice -> dist -> chorus -> phaser -> delay -> reverb -> comp -> sum

   The same builder runs on the OfflineAudioContext used for WAV export, so
   a rendered file sounds identical to what you hear.
   --------------------------------------------------------------- */
const fxBuses = typeof WeakMap === "function" ? new WeakMap() : null;

function makeDistCurve(kind, amount) {
  const n = 2048, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    let y;
    if (kind === "hard") y = Math.max(-1, Math.min(1, x * (1 + amount * 24))) / (1 + amount * 0.5);
    else if (kind === "fold") y = Math.sin(x * (1 + amount * 12) * Math.PI * 0.5);
    else y = Math.tanh(x * (1 + amount * 18));           // soft / tape
    curve[i] = y;
  }
  return curve;
}

function fxActive(fx) {
  if (!fx) return false;
  return Object.keys(fx).some(function(k) { return fx[k] && fx[k].on; });
}

function fxBus(ctx, patch, out) {
  const fx = patch.fx || defaultFX();
  // an offline context must never reuse a live bus
  const live = (typeof ac === "function") && ctx === ac();
  if (live && fxBuses) {
    const hit = fxBuses.get(patch);
    if (hit && hit.ctx === ctx) {
      if (out && hit.out !== out) { try { hit.sum.disconnect(); } catch (e) {} hit.sum.connect(out); hit.out = out; }
      updateFXBus(hit, fx);
      return hit.input;
    }
  }

  const input = ctx.createGain();
  const sum = ctx.createGain();
  let node = input;

  // ---- DISTORTION / SATURATION
  const shaper = ctx.createWaveShaper();
  shaper.oversample = "4x";
  const distTone = ctx.createBiquadFilter();
  distTone.type = "lowpass";
  const distWet = ctx.createGain(), distDry = ctx.createGain();
  const distSum = ctx.createGain();
  node.connect(distDry); distDry.connect(distSum);
  node.connect(shaper); shaper.connect(distTone); distTone.connect(distWet); distWet.connect(distSum);
  shaper.connect(distTone);

  // ---- CHORUS (N detuned delay taps, LFO modulated, stereo spread)
  const chorIn = ctx.createGain(), chorOut = ctx.createGain();
  const chorDry = ctx.createGain(), chorWet = ctx.createGain();
  const chorTaps = [];
  for (let i = 0; i < 3; i++) {
    const d = ctx.createDelay(0.1);
    d.delayTime.value = 0.012 + i * 0.007;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.6 + i * 0.13;
    const amt = ctx.createGain();
    amt.gain.value = 0.002;
    lfo.connect(amt); amt.connect(d.delayTime);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = (i - 1) * 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.33;
    chorIn.connect(d); d.connect(pan); pan.connect(g); g.connect(chorWet);
    try { lfo.start(0); } catch (e) {}
    chorTaps.push({ d: d, lfo: lfo, amt: amt, pan: pan, g: g });
  }
  chorIn.connect(chorDry); chorDry.connect(chorOut);
  chorWet.connect(chorOut);

  // ---- PHASER (allpass ladder with feedback)
  const phasIn = ctx.createGain(), phasOut = ctx.createGain();
  const phasDry = ctx.createGain(), phasWet = ctx.createGain();
  const phasStages = [];
  for (let i = 0; i < 6; i++) {
    const ap = ctx.createBiquadFilter();
    ap.type = "allpass"; ap.frequency.value = 400 + i * 350; ap.Q.value = 0.7;
    phasStages.push(ap);
  }
  const phasFb = ctx.createGain(); phasFb.gain.value = 0.3;
  const phasLfo = ctx.createOscillator(); phasLfo.frequency.value = 0.25;
  const phasLfoAmt = ctx.createGain(); phasLfoAmt.gain.value = 380;
  phasLfo.connect(phasLfoAmt);
  phasStages.forEach(function(ap) { phasLfoAmt.connect(ap.frequency); });
  try { phasLfo.start(0); } catch (e) {}
  let prev = phasIn;
  phasStages.forEach(function(ap) { prev.connect(ap); prev = ap; });
  prev.connect(phasWet); prev.connect(phasFb); phasFb.connect(phasStages[0]);
  phasIn.connect(phasDry); phasDry.connect(phasOut); phasWet.connect(phasOut);

  // ---- DELAY (ping-pong, damped feedback)
  const dlyIn = ctx.createGain(), dlyOut = ctx.createGain();
  const dlyDry = ctx.createGain(), dlyWet = ctx.createGain();
  const dL = ctx.createDelay(2.0), dR = ctx.createDelay(2.0);
  const fbL = ctx.createGain(), fbR = ctx.createGain();
  const dampL = ctx.createBiquadFilter(), dampR = ctx.createBiquadFilter();
  dampL.type = dampR.type = "lowpass";
  const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  if (panL.pan) { panL.pan.value = -0.85; panR.pan.value = 0.85; }
  dlyIn.connect(dlyDry); dlyDry.connect(dlyOut);
  dlyIn.connect(dL);
  dL.connect(dampL); dampL.connect(fbL); fbL.connect(dR);
  dR.connect(dampR); dampR.connect(fbR); fbR.connect(dL);
  dL.connect(panL); panL.connect(dlyWet);
  dR.connect(panR); panR.connect(dlyWet);
  dlyWet.connect(dlyOut);

  // ---- REVERB (generated impulse response)
  const revIn = ctx.createGain(), revOut = ctx.createGain();
  const revDry = ctx.createGain(), revWet = ctx.createGain();
  const pre = ctx.createDelay(0.2);
  const conv = ctx.createConvolver();
  conv.buffer = makeImpulse(ctx, 1.8, 0.55, 2.4);
  revIn.connect(revDry); revDry.connect(revOut);
  revIn.connect(pre); pre.connect(conv); conv.connect(revWet); revWet.connect(revOut);

  // ---- COMPRESSOR
  const compIn = ctx.createGain(), compOut = ctx.createGain();
  const compDry = ctx.createGain(), compWet = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  const makeup = ctx.createGain();
  compIn.connect(compDry); compDry.connect(compOut);
  compIn.connect(comp); comp.connect(makeup); makeup.connect(compWet); compWet.connect(compOut);

  // ---- serial wiring
  distSum.connect(chorIn);
  chorOut.connect(phasIn);
  phasOut.connect(dlyIn);
  dlyOut.connect(revIn);
  revOut.connect(compIn);
  compOut.connect(sum);

  const bus = {
    ctx: ctx, patch: patch, input: input, sum: sum, out: out || null,
    dist: { shaper: shaper, tone: distTone, wet: distWet, dry: distDry },
    chor: { in: chorIn, wet: chorWet, dry: chorDry, taps: chorTaps },
    phas: { stages: phasStages, fb: phasFb, lfo: phasLfo, lfoAmt: phasLfoAmt, wet: phasWet, dry: phasDry },
    dly:  { L: dL, R: dR, fbL: fbL, fbR: fbR, dampL: dampL, dampR: dampR, wet: dlyWet, dry: dlyDry },
    rev:  { conv: conv, pre: pre, wet: revWet, dry: revDry, size: 1.8, damp: 0.55 },
    comp: { node: comp, makeup: makeup, wet: compWet, dry: compDry }
  };
  if (out) sum.connect(out);
  if (live && fxBuses) fxBuses.set(patch, bus);
  updateFXBus(bus, fx);
  return input;
}

function makeImpulse(ctx, seconds, damp, decay) {
  const sr = ctx.sampleRate || 44100;
  const len = Math.max(1, Math.floor(sr * seconds));
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, Math.max(0.4, decay)) * (1 - damp * 0.5);
    }
  }
  return buf;
}

/* push the patch's FX values into the live nodes */
function updateFXBus(bus, fx) {
  const now = bus.ctx.currentTime || 0;
  const set = function(param, v) { try { param.setTargetAtTime(v, now, 0.01); } catch (e) { param.value = v; } };

  // distortion
  const D = fx.dist;
  if (bus.dist.shaper.curve === null || bus._distKey !== (D.shape + ":" + D.drive.toFixed(2))) {
    bus.dist.shaper.curve = makeDistCurve(D.shape, D.drive);
    bus._distKey = D.shape + ":" + D.drive.toFixed(2);
  }
  set(bus.dist.tone.frequency, 400 + D.tone * D.tone * 15000);
  set(bus.dist.wet.gain, D.on ? D.mix * D.level : 0);
  set(bus.dist.dry.gain, D.on ? (1 - D.mix) : 1);

  // chorus
  const C = fx.chor;
  bus.chor.taps.forEach(function(t, i) {
    const on = i < Math.round(C.voices);
    set(t.g.gain, (C.on && on) ? 0.42 : 0);
    set(t.lfo.frequency, Math.max(0.01, C.rate * (1 + i * 0.22)));
    set(t.amt.gain, C.depth * 0.006);
    if (t.pan.pan) set(t.pan.pan, on ? clamp((i - (C.voices - 1) / 2) * C.spread, -1, 1) : 0);
  });
  set(bus.chor.wet.gain, C.on ? C.mix : 0);
  set(bus.chor.dry.gain, C.on ? (1 - C.mix * 0.5) : 1);

  // phaser
  const P = fx.phas;
  bus.phas.stages.forEach(function(ap, i) {
    set(ap.frequency, clamp(200 + i * 520 + P.depth * 900, 40, 12000));
  });
  set(bus.phas.fb.gain, clamp(P.feedback, 0, 0.92));
  set(bus.phas.lfo.frequency, Math.max(0.01, P.rate));
  set(bus.phas.lfoAmt.gain, 120 + P.depth * 2400);
  set(bus.phas.wet.gain, P.on ? P.mix : 0);
  set(bus.phas.dry.gain, P.on ? 1 - P.mix * 0.4 : 1);

  // delay
  const L = fx.dly;
  const dtime = clamp(delaySeconds(L.sync, state.bpm, L.time), 0.01, 1.9);
  set(bus.dly.L.delayTime, dtime);
  set(bus.dly.R.delayTime, L.pingpong ? dtime : dtime * 1.001);
  set(bus.dly.fbL.gain, L.pingpong ? clamp(L.feedback, 0, 0.92) : 0);
  set(bus.dly.fbR.gain, clamp(L.feedback, 0, 0.92));
  set(bus.dly.dampL.frequency, clamp(L.damp, 200, 18000));
  set(bus.dly.dampR.frequency, clamp(L.damp, 200, 18000));
  set(bus.dly.wet.gain, L.on ? L.mix : 0);
  set(bus.dly.dry.gain, L.on ? 1 - L.mix * 0.35 : 1);

  // reverb
  const R = fx.rev;
  if (bus._revKey !== R.size.toFixed(2) + ":" + R.damp.toFixed(2)) {
    bus.rev.conv.buffer = makeImpulse(bus.ctx, 0.35 + R.size * 4.2, R.damp, 3.4 - R.size * 1.6);
    bus._revKey = R.size.toFixed(2) + ":" + R.damp.toFixed(2);
  }
  set(bus.rev.pre.delayTime, clamp(R.predelay, 0, 0.15));
  set(bus.rev.wet.gain, R.on ? R.mix : 0);
  set(bus.rev.dry.gain, R.on ? 1 - R.mix * 0.5 : 1);

  // compressor
  const K = fx.comp;
  set(bus.comp.node.threshold, clamp(K.thresh, -60, 0));
  set(bus.comp.node.ratio, clamp(K.ratio, 1, 20));
  set(bus.comp.node.attack, clamp(K.attack, 0.001, 1));
  set(bus.comp.node.release, clamp(K.release, 0.01, 1));
  const mk = Math.pow(10, (K.makeup * 12) / 20);
  set(bus.comp.makeup.gain, K.on ? mk : 1);
  set(bus.comp.wet.gain, (K.on && K.mix > 0.999) ? 1 : (K.on ? K.mix : 0));
  set(bus.comp.dry.gain, (K.on && K.mix > 0.999) ? 0 : (K.on ? 1 - K.mix : 1));
}

function delaySeconds(sync, bpm, free) {
  const spb = 60 / (bpm || 120);
  if (!sync || sync === "free") return free;
  const table = { "1/32": 0.125, "1/16": 0.25, "1/8T": 1 / 3, "1/16D": 0.375, "1/8": 0.5,
                  "1/4T": 2 / 3, "1/8D": 0.75, "1/4": 1, "1/4D": 1.5, "1/2": 2, "1/1": 4 };
  const mul = table[sync];
  return mul ? spb * mul : free;
}

function createVoice(ctx, out, patch, pitch, when, opts) {
  opts = opts || {};
  if (patch && patch.mixerInsert && window.__mixerOutput) out = window.__mixerOutput(ctx, patch.mixerInsert, out);
  const t0 = when || ctx.currentTime;
  const base = freqOf(pitch);
  const oscs = [];
  const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  if (panner.pan) panner.pan.value = clamp((opts.pan || 0) + ((patch && patch.pan) || 0) / 100, -1, 1);
  const filt = ctx.createBiquadFilter();
  filt.type = patch.filter.type;
  filt.frequency.value = opts.openFilter ? patch.filter.cutoff : patch.filter.cutoff;
  filt.Q.value = Math.max(0.0001, patch.filter.q);
  const amp = ctx.createGain();
  amp.gain.value = 0;

  const sum = ctx.createGain();
  sum.gain.value = 1;

  let driveNode = null;
  if (patch.drive > 0.001) {
    driveNode = ctx.createWaveShaper();
    const k = 1 + patch.drive * 60;
    const n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = (1 + k) * x / (1 + k * Math.abs(x));
    }
    driveNode.curve = curve;
    driveNode.oversample = "2x";
  }

  const mod = normalizeMod(patch.mod);
  const uni = mod.unison;
  for (let i = 0; i < 3; i++) {
    const o = patch.osc[i];
    if (!o || !o.on || o.mix <= 0.001) continue;
    const uVoices = o.wave === "noise" ? 1 : clamp(Math.round(uni.voices || 1), 1, 4);
    for (let uv = 0; uv < uVoices; uv++) {
      const uOff = uVoices > 1 ? (uv - (uVoices - 1) / 2) : 0;
      let src;
      if (o.wave === "noise") {
        src = ctx.createBufferSource();
        src.buffer = getNoise(ctx);
        src.loop = true;
      } else {
        src = ctx.createOscillator();
        const pw = periodicWave(ctx, o.wave);
        if (pw) src.setPeriodicWave(pw); else src.type = o.wave;
        const det = (o.detune || 0) + uOff * (uni.detune || 0);
        const cents = o.coarse * 100 + o.fine + (opts.pitchBend || 0);
        // NOTE: the pitch lives in `frequency`; coarse/fine/detune are cents offsets
        src.frequency.value = base;
        src.detune.value = cents + (det ? det : 0);
        src._basePitch = pitch;
      }
      const g = ctx.createGain();
      g.gain.value = o.mix / uVoices;
      if (src.connect) src.connect(g);
      // per-oscillator stereo spread; the global PHASE control rotates the
      // stereo image of the three oscillators around the centre
      const spr = (o.detune || 0) / 100;
      const ph = (patch.phase || 0) * Math.PI * 2;
      const autoPan = Math.cos(ph + i * 2.1) * spr * ((i === 0) ? 0.7 : 1) + uOff * (uni.spread || 0) * 0.45;
      const panPos = (typeof o.pan === "number" && isFinite(o.pan))
        ? clamp(o.pan + uOff * (uni.spread || 0) * 0.45, -1, 1) : clamp(autoPan, -1, 1);
      let sp = null;
      if (ctx.createStereoPanner && Math.abs(panPos) > 0.002) {
        sp = ctx.createStereoPanner();
        sp.pan.value = clamp(panPos, -1, 1);
        g.connect(sp); sp.connect(sum);
      } else {
        g.connect(sum);
      }
      const spread = spr;
      const C = { src: src, gain: g, pan: sp, o: o, isNoise: o.wave === "noise", spread: spread, baseDetune: (o.detune || 0) + uOff * (uni.detune || 0) };
      oscs.push(C);
      let phOff = 0;
      if (typeof o.phase === "number" && isFinite(o.phase) && o.phase > 0) {
        const P = Math.min(0.999, Math.max(0, o.phase));
        phOff = src.buffer ? P * (src.buffer.duration || 0)
                           : (base > 0 ? P / base : 0);
      }
      try { src.start(t0, phOff); } catch (e) { try { src.start(t0); } catch (e2) {} }
    }
  }

  if (driveNode) { sum.connect(driveNode); driveNode.connect(filt); }
  else sum.connect(filt);
  filt.connect(amp);
  amp.connect(panner);
  // through the layer's FX rack, then into the mixer
  if (patch.fx && (opts.bypassFX !== true)) panner.connect(fxBus(ctx, patch, out));
  else panner.connect(out);

  const v = {
    ctx: ctx, oscs: oscs, filt: filt, amp: amp, panner: panner,
    patch: patch, pitch: pitch, start: t0, released: false,
    base: base, level: (opts.level != null ? opts.level : patch.level),
    velocity: (opts.vel != null ? opts.vel : 1)
  };

  // ---- envelope: attack -> decay -> sustain
  const A = Math.max(0.001, patch.env.a), D = Math.max(0.001, patch.env.d);
  const S = clamp(patch.env.s, 0, 1);
  const peak = v.level * v.velocity * 0.85;
  const g = amp.gain;
  g.cancelScheduledValues(t0);
  g.setValueAtTime(0.0001, t0);
  g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + A);
  g.exponentialRampToValueAtTime(Math.max(0.0001, peak * S), t0 + A + D);

  v.peak = peak;
  v.mod = mod;

  /* compact filter envelope: start offset from the static cutoff, then settle */
  if (mod.fenv && Math.abs(mod.fenv.amount) > 0.001) {
    const startHz = clamp(patch.filter.cutoff * Math.pow(2, mod.fenv.amount * 3), 20, 20000);
    try {
      filt.frequency.cancelScheduledValues(t0);
      filt.frequency.setValueAtTime(startHz, t0);
      filt.frequency.exponentialRampToValueAtTime(clamp(patch.filter.cutoff, 20, 20000), t0 + Math.max(0.01, mod.fenv.decay));
    } catch (e) {}
  }

  /* one LFO, routed to a single destination — Vital-style without the matrix */
  let lfoOsc = null, lfoGain = null;
  if (mod.lfo && mod.lfo.on && mod.lfo.depth > 0.001) {
    try {
      lfoOsc = ctx.createOscillator();
      lfoOsc.type = mod.lfo.shape || "sine";
      lfoOsc.frequency.value = clamp(mod.lfo.rate || 2, 0.02, 20);
      lfoGain = ctx.createGain();
      const target = mod.lfo.target || "cutoff";
      if (target === "cutoff") {
        lfoGain.gain.value = mod.lfo.depth * patch.filter.cutoff * 0.9;
        lfoGain.connect(filt.frequency);
      } else if (target === "pitch") {
        lfoGain.gain.value = mod.lfo.depth * 100;
        oscs.forEach(function(c) { if (!c.isNoise && c.src.detune) lfoGain.connect(c.src.detune); });
      } else if (target === "pan" && panner.pan) {
        lfoGain.gain.value = mod.lfo.depth;
        lfoGain.connect(panner.pan);
      } else if (target === "level") {
        lfoGain.gain.value = mod.lfo.depth * peak * 0.5;
        lfoGain.connect(amp.gain);
      }
      lfoOsc.connect(lfoGain);
      lfoOsc.start(t0);
    } catch (e) { lfoOsc = null; lfoGain = null; }
  }
  v.lfo = lfoOsc;
  v.stopLFO = function(when) {
    if (!lfoOsc) return;
    try { lfoOsc.stop(when); } catch (e) {}
  };

  /* release(when, extraTail) — when the note ends, the envelope drops to zero
     over `R`. Slide notes may stretch the sounding tail past the note end, so
     `tailUntil` can extend the oscillator stop time. */
  v.release = function(when, tailUntil) {
    if (!isFinite(when)) return;
    const R = Math.max(0.004, patch.env.r);
    if (!v.released) {
      v.released = true;
      const t = Math.max(when, t0);
      try {
        // compute the envelope value at the release instant analytically
        let cv;
        if (t <= t0 + A) cv = Math.max(0.0002, peak * (t - t0) / A);
        else if (t <= t0 + A + D) {
          const k = (t - t0 - A) / D;
          cv = Math.max(0.0002, peak * Math.pow(Math.max(0.0001, S), k));
        } else cv = Math.max(0.0002, peak * S);
        g.cancelScheduledValues(t);
        g.setValueAtTime(cv, t);
        g.exponentialRampToValueAtTime(0.0001, t + R);
      } catch (e) {}
      v.stopAt = t + R + 0.02;
      v.silentAt = t + R;
    }
    if (tailUntil && tailUntil + R + 0.02 > (v.stopAt || 0)) {
      // keep oscs running for a delayed release
      v.stopAt = tailUntil + R + 0.02;
      v.silentAt = tailUntil + R;
    }
    // schedule oscillator stop for the furthest point seen
    v.oscs.forEach(function(c) {
      try { c.src.stop(v.stopAt); } catch (e) {}
    });
    if (v.stopLFO) v.stopLFO(v.stopAt);
  };
  v.stopNow = function(when) {
    const t = when || ctx.currentTime;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(0.0001, g.value), t);
      g.exponentialRampToValueAtTime(0.0001, t + 0.008);
    } catch (e) {}
    v.oscs.forEach(function(c) { try { c.src.stop(t + 0.02); } catch (e) {} });
    if (v.stopLFO) v.stopLFO(t + 0.02);
    v.stopAt = t + 0.02;
  };
  /* glide all oscillators to a new pitch.
     Uses setTargetAtTime style exponential slewing for instant starts and a
     scheduled exponential ramp when the target is known ahead of time. */
  v.glideTo = function(targetPitch, dur, whenParam, smooth) {
    const t = Math.max(whenParam != null ? whenParam : ctx.currentTime, t0); // never before the note starts
    const d = Math.max(0.008, dur || patch.glide || 0.06);
    const targetHz = clamp(freqOf(targetPitch), 20, 20000);
    const fromHz = clamp(freqOf(v.pitch != null ? v.pitch : pitch), 20, 20000);
    v.pitch = targetPitch;
    v.oscs.forEach(function(c) {
      if (c.isNoise || !c.src.frequency) return;
      const p = c.src.frequency;
      try {
        p.cancelScheduledValues(t);
        // anchor the ramp explicitly at the voice's current pitch so scheduled
        // glides are exact even when scheduled ahead of the audio clock
        p.setValueAtTime(fromHz, t);
        if (smooth && p.exponentialRampToValueAtTime) {
          // eased (curved) slide. Long slides need more segments or the curve
          // becomes audible stair-steps, so scale the count with the duration.
          const steps = clamp(Math.round(d * 16), 4, 64);
          for (let i = 1; i <= steps; i++) {
            const k = i / steps;
            const eased = k * k * (3 - 2 * k);
            p.exponentialRampToValueAtTime(fromHz * Math.pow(targetHz / fromHz, eased), t + d * k);
          }
          p.setValueAtTime(targetHz, t + d);
        } else if (p.exponentialRampToValueAtTime) {
          p.exponentialRampToValueAtTime(targetHz, t + d);
        } else {
          p.linearRampToValueAtTime(targetHz, t + d);
        }
      } catch (e) {}
    });
  };
  v.setGlideHz = function(hz) { // for live mono glide / legato
    const t = ctx.currentTime;
    v.oscs.forEach(function(c) {
      if (c.isNoise) return;
      try {
        c.src.frequency.cancelScheduledValues(t);
        c.src.frequency.setTargetAtTime(Math.max(20, hz), t, Math.max(0.001, (v.patch.glide || 0.02) / 3));
      } catch (e) {}
    });
  };
  v.pan = function(p, whenParam) {
    if (!v.panner.pan) return;
    const t = whenParam != null ? whenParam : ctx.currentTime;
    try { v.panner.pan.setValueAtTime(clamp(p, -1, 1), t); } catch (e) {}
  };
  v.cutoff = function(hz, whenParam) {
    const t = whenParam != null ? whenParam : ctx.currentTime;
    try { v.filt.frequency.setValueAtTime(clamp(hz, 20, 20000), t); } catch (e) {}
  };
  return v;
}

/* live voices for the active layer (mouse auditioning / mono legato) */
const live = { voices: {}, lastMono: null, monoPitch: null };

function auditionOn(layerIndex, pitch, when, dur, opts) {
  const ctx = ac();
  const out = masterChain(ctx);
  const L = state.layers[layerIndex];
  if (!L || L.muted) return null;
  if (anySolo() && !L.solo) return null;
  const patch = L.patch;
  if (patch.poly === "mono" && live.lastMono) {
    // legato: slide existing voice
    live.lastMono.glideTo(pitch, opts && opts.dur != null ? opts.dur : (patch.glide || 0.04), when);
    return live.lastMono;
  }
  const v = createVoice(ctx, out, patch, pitch, when);
  if (patch.poly === "mono") live.lastMono = v;
  v._liveKey = "v" + (++uid._n) + "_" + pitch;
  live.voices[v._liveKey] = v;
  return v;
}
function auditionOff(v, when) {
  if (!v) return;
  v.release(when != null ? when : ac().currentTime);
  if (v._liveKey) { delete live.voices[v._liveKey]; v._liveKey = null; }
  if (live.lastMono === v) {
    setTimeout(function() { if (live.lastMono === v) live.lastMono = null; }, 600);
  }
}
function anySolo() { return state.layers.some(function(l) { return l.solo; }); }
/* PAT mode solos whatever layer the user is viewing; SONG plays everything
   that is not muted (respecting an explicit solo). */
function layerAudible(L) {
  const i = state.layers.indexOf(L);
  if (state.transportMode === "pattern") {
    if (i !== state.active) return false;            // active layer only
  }
  return !L.muted && (!anySolo() || L.solo);
}

/* ---------------------------------------------------------------
   3. SEQUENCER  (lookahead scheduler)
   ---------------------------------------------------------------
   Timeline is expressed in beats. The scheduler wakes every 25ms, looks
   140ms ahead and schedules every event whose absolute position falls in
   [seq.scheduledTo, horizon). Events are built once per tick from the
   active project data so live edits are picked up immediately.
   --------------------------------------------------------------- */
const seq = {
  startTime: 0,      // ctx time corresponding to `startBeat`
  startBeat: 0,
  scheduledTo: 0,    // beat position already scheduled
  voices: [],        // live scheduled voices
  timer: null,
  pendingSlides: []  // slides waiting for their host voice
};
const LOOKAHEAD = 0.16;
const TICK_MS = 25;

function beatToTime(beat, ctx) {
  return seq.startTime + (beat - seq.startBeat) * (60 / state.bpm);
}
function timeToBeat(t) {
  return seq.startBeat + (t - seq.startTime) * (state.bpm / 60);
}
function outNode() { return masterChain(ac()); }

/* ---------------------------------------------------------------
   SEQUENCER — scheduling window
   ---------------------------------------------------------------
   Base notes are ordinary voices. Slide notes are pitch automation applied to
   the voice of their target note (FL Studio rule), so they are scheduled in
   the same pass as the notes but never create a voice of their own.
   --------------------------------------------------------------- */
function buildEvents(layerIndex) {
  const evs = [];
  state.layers.forEach(function(L, li) {
    if (layerIndex != null && li !== layerIndex) return;
    if (!layerAudible(L) || isDrumLayer(L)) return;
    L.notes.forEach(function(n) {
      if (n.slide) return;                       // slides follow their host
      evs.push({ kind: "note", layer: li, n: n });
    });
  });
  evs.sort(function(a, b) { return a.n.start - b.n.start; });
  return evs;
}
function buildSlideEvents(layerIndex) {
  const evs = [];
  state.layers.forEach(function(L, li) {
    if (layerIndex != null && li !== layerIndex) return;
    if (!layerAudible(L) || isDrumLayer(L)) return;
    L.notes.forEach(function(n) {
      if (!n.slide) return;
      const plan = slidePlan(L.notes, n);
      if (!plan.host) return;                    // orphaned: silent by FL rules
      evs.push({ kind: "slide", layer: li, n: n, plan: plan });
    });
  });
  evs.sort(function(a, b) { return a.plan.startBeat - b.plan.startBeat; });
  return evs;
}

function scheduleWindow(fromBeat, toBeat) {
  if (toBeat <= fromBeat) return;
  const ctx = ac();
  const out = outNode();
  const spb = 60 / state.bpm;
  seq.voices = seq.voices.filter(function(v) { return !v.stopAt || v.stopAt > ctx.currentTime - 0.1; });

  // ---- base notes (+ any glide time they must stay alive for)
  // ---- drum pads
  state.layers.forEach(function(L, dli) {
    if (!isDrumLayer(L) || !layerAudible(L)) return;
    const drumEvents = (state.transportMode === "song" && window.__playlistClips && window.__playlistClips.length && window.__playlistNotesForLayer)
      ? window.__playlistNotesForLayer(dli) : L.notes;
    drumEvents.forEach(function(n) {
      if (n.start < fromBeat - 1e-9 || n.start >= toBeat - 1e-9) return;
      const pad = PITCH_MAX - n.pitch;
      const tHit = beatToTime((window.__swingBeat || function(b) { return b; })(n.start), ctx);
      const v = playDrumVoice(ctx, out, pad, tHit, n.vel, { pan: n.pan });
      if (v) {
        v.layerIndex = dli; v.noteId = n.id; seq.voices.push(v);
        hitFlash(pad, (tHit - ctx.currentTime) * 1000);
      }
    });
  });

  buildEvents().forEach(function(ev) {
    const n = ev.n;
    if (n.start < fromBeat - 1e-9 || n.start >= toBeat - 1e-9) return;
    const L = state.layers[ev.layer];
    if (!L || isDrumLayer(L)) return;
    const t0 = beatToTime((window.__swingBeat || function(b) { return b; })(n.start), ctx);
    const v = createVoice(ctx, out, L.patch, n.pitch, t0, { vel: n.vel / 127, pan: (n.pan || 0) / 100 });
    v.layerIndex = ev.layer;
    v.noteId = n.id;
    v.noteStart = n.start;
    v.noteEnd = n.start + n.len;
    const tail = slideTailBeats(L.notes, n) * spb;
    // the release of the base note is authored by the glide schedule below
    v.release(t0 + Math.max(0.02, n.len * spb), t0 + n.len * spb + tail);
    seq.voices.push(v);
  });

  // ---- slide automation on those voices
  buildSlideEvents().forEach(function(ev) {
    const p = ev.plan;
    if (p.startBeat < fromBeat - 1e-9 || p.startBeat >= toBeat - 1e-9) return;
    const L = state.layers[ev.layer];
    if (!L || isDrumLayer(L)) return;
    let hostV = null;
    for (let i = seq.voices.length - 1; i >= 0; i--) {
      const v = seq.voices[i];
      if (v.layerIndex === ev.layer && v.noteId === p.host.id) { hostV = v; break; }
    }
    if (!hostV) return;                           // host finished before the slide
    const tGlide = beatToTime((window.__swingBeat || function(b) { return b; })(p.startBeat), ctx);
    const gDur = Math.max(0.02, p.durBeats * spb);
    const glideBack = (p.type !== "hold");
    applyGlidePlan(ctx, hostV, p, tGlide, gDur, glideBack);
  });
  if (window.__metroWindow) window.__metroWindow(fromBeat, toBeat);
}

/* Offline (WAV render) variant: absolute times, no relative clock maths. */
function applyGlidePlanOffline(ctx, hostV, plan, tGlide, gDur) {
  const spb = 60 / state.bpm;
  hostV.glideTo(plan.targetPitch, gDur, tGlide, plan.type === "smooth");
  const slideEnd = tGlide + gDur;
  if (plan.type !== "hold") {
    const hostEndSec = tGlide + (plan.host.start + plan.host.len - plan.startBeat) * spb;
    if (hostEndSec > slideEnd + 0.005) {
      hostV.glideTo(plan.host.pitch, Math.max(0.012, Math.min(hostEndSec - slideEnd, 0.25)), slideEnd, plan.type === "smooth");
    }
  }
}

/* Schedule one slide onto a voice: glide up to the slide target over the slide
   note, then (unless the type is HOLD) return to the base pitch. Releases are
   re-authored here so the voice never dies mid-glide. */
function applyGlidePlan(ctx, hostV, plan, tGlide, gDur, glideBack) {
  const spb = 60 / state.bpm;
  const hostEndBeat = plan.host.start + plan.host.len;
  const slideEndBeat = plan.startBeat + plan.durBeats;
  hostV.glideTo(plan.targetPitch, gDur, tGlide, plan.type === "smooth");
  const slideEnd = tGlide + gDur;
  if (glideBack && hostEndBeat > slideEndBeat + 1e-6) {
    const backDur = Math.min(hostEndBeat - slideEndBeat, 0.25) * spb;
    hostV.glideTo(plan.host.pitch, Math.max(0.012, backDur), slideEnd, plan.type === "smooth");
  }
  // make sure the voice sounds for the whole modulated region, then releases
  const soundedUntil = Math.max(hostEndBeat, slideEndBeat) * spb + (hostV.start - seq.startTime);
  hostV.release(Math.max(slideEnd, soundedUntil - (glideBack ? 0 : 0)), soundedUntil);
}

function scrollToBeat(beat) {
  const x = beatsToX(beat);
  if (x < PR.x0 + 8 || x > RW - 60) state.scrollX = Math.max(-0.5, beat - 1);
  clampScroll(); requestDraw(); requestLaneDraw();
}

/* ---------------------------------------------------------------
   THEMES
   --------------------------------------------------------------- */
const THEMES = [
  { id: "vanta", name: "VANTA" }, { id: "mono", name: "MONO" },
  { id: "lime", name: "LIME" }, { id: "paper", name: "PAPER" },
  { id: "chrome", name: "CHROME" }, { id: "aqua", name: "AQUA / CYBER" },
  { id: "amber", name: "AMBER CRT" }, { id: "ultraviolet", name: "ULTRAVIOLET / PHONK" },
  { id: "cobalt", name: "COBALT / FL CLASSIC" }, { id: "bloodstone", name: "BLOODSTONE / GRUNGE" }
];
state.theme = state.theme || "vanta";

function applyTheme(id, silent) {
  const t = THEMES.filter(function(x) { return x.id === id; })[0] || THEMES[0];
  if (t.id === "vanta") document.body.removeAttribute("data-theme");
  else document.body.setAttribute("data-theme", t.id);
  state.theme = t.id;
  if (typeof T === "function" && T.refresh) T.refresh();
  const nm = $("#themeName");
  if (nm) nm.textContent = t.name;
  $$("#themeMenu .mi").forEach(function(el) {
    el.classList.toggle("on", el.dataset.themeId === t.id);
  });
  // canvases cache colours in JS -> repaint everything
  if (typeof dirtyRoll !== "undefined") { dirtyRoll = true; dirtyLane = true; }
  if (typeof drawScope === "function") { try { drawScope(); } catch (e) {} }
  if (typeof drawEnv === "function") { try { drawEnv(); } catch (e) {} }
  // the six note colours follow the theme's hue family
  if (typeof repaintPalette === "function") { try { repaintPalette(); } catch (e) {} }
  if (!silent) toast("THEME \u00b7 " + t.name + " \u00b7 NOTE COLORS RE-FIT");
}
function wirePresetUI() {
  const btn = $("#btnPreset"), menu = $("#presetMenu");
  if (!btn || btn.__wired) return;
  btn.__wired = true;
  btn.addEventListener("click", function(e) {
    e.stopPropagation();
    renderPresetMenu();
    menu.classList.toggle("hidden");
  });
  document.addEventListener("click", function() { menu.classList.add("hidden"); });
}

function wireMidiUI() {
  const b = $("#btnMidi"), inp = $("#midiInput");
  if (!b || b.__wired) return;
  b.__wired = true;
  b.addEventListener("click", function() { inp.click(); });
  inp.addEventListener("change", function() {
    const f = this.files && this.files[0];
    this.value = "";
    if (!f) return;
    const rd = new FileReader();
    rd.onload = function() { importMIDI(rd.result, f.name.replace(/\.midi?$/i, "").toUpperCase()); };
    rd.readAsArrayBuffer(f);
  });
}

function cycleTheme() {
  const i = THEMES.map(function(t) { return t.id; }).indexOf(state.theme);
  applyTheme(THEMES[(i + 1) % THEMES.length].id);
}
function wireThemeUI() {
  const btn = $("#btnTheme"), menu = $("#themeMenu");
  if (!btn || btn.__wired) return;
  btn.__wired = true;
  btn.addEventListener("click", function(e) {
    e.stopPropagation();
    menu.classList.toggle("hidden");
  });
  $$("#themeMenu .mi").forEach(function(el) {
    el.addEventListener("click", function(e) {
      e.stopPropagation();
      applyTheme(el.dataset.themeId);
      menu.classList.add("hidden");
    });
  });
  document.addEventListener("click", function() { menu.classList.add("hidden"); });
}

/* ---------------------------------------------------------------
   DRUM PATTERN / SONG  — same idea as the transport switch
   ---------------------------------------------------------------
   PAT  = loop ONLY the drum pattern you are working on (the selected slot
          of the working section), ignoring the rest of the arrangement.
   SONG = play the whole drum arrangement, in sync with the transport.
   --------------------------------------------------------------- */
function drumSongBeats() {
  return state.drumSong.arrangement.reduce(function(a, sl) { return a + PATTERN_LEN * (sl.repeats || 1); }, 0);
}

/* the pattern the step sequencer is showing / editing */
function drumFocusPatternID() {
  const S = state.drumSong;
  const p = currentPattern();
  return p ? p.id : null;
}

/* where the focused pattern sits in the arrangement, if it is placed */
function drumFocusSlot() {
  const S = state.drumSong;
  const id = drumFocusPatternID();
  let acc = 0;
  for (let i = 0; i < S.arrangement.length; i++) {
    const sl = S.arrangement[i];
    if (sl.pattern === id) return { index: i, start: acc, len: PATTERN_LEN * (sl.repeats || 1) };
    acc += PATTERN_LEN * (sl.repeats || 1);
  }
  return null;
}

/* PAT range = the working pattern (at bar 1, where patterns are authored) */
function drumPatRange() {
  return { start: 0, end: PATTERN_LEN };
}

/* SONG range = whatever the arrangement occupies */
function drumSongRange() {
  const end = Math.min(totalBeats(), Math.max(PATTERN_LEN, drumSongBeats()));
  return { start: 0, end: end };
}

/* which range should the transport loop right now? (drum state wins) */
function transportRange() {
  const S = state.drumSong;
  if (!S || !drumLayer() || !(S.patterns || []).length) return null;
  if (state.transportMode === "song") return drumSongRange();
  // PAT: loop the pattern being worked on. In drum SONG mode keep the window
  // on the whole arrangement so the transport switch stays the master control.
  return S.mode === "pattern" ? drumPatRange() : drumSongRange();
}

/* keep the drum pattern the transport plays in step with the selected pattern,
   but never while the user is playing the arrangement (that would rewrite it) */
function syncDrumFocusToTransport() {
  const S = state.drumSong;
  if (!(drumLayer() && (S.patterns || []).length)) return;
  if (S.mode === "song") return;                       // SONG plays the arrangement as written
  if (state.playing) return;                            // do not move notes under the playhead
  writePatternToLayer(S.current);
  requestDraw(); requestLaneDraw();
}

/* ---------------------------------------------------------------
   TRANSPORT: PATTERN vs SONG
   PATTERN = solo/loop the section you are working on (the loop range).
   SONG    = play the whole project from the start, ignoring the loop range.
   --------------------------------------------------------------- */
/* bar.beat label, e.g. 2.3 */
function beatLabel(beat) {
  const bpb = state.beatsPerBar;
  const bar = Math.floor(beat / bpb) + 1;
  const b = Math.floor(beat % bpb) + 1;
  return bar + "." + b;
}

function transportLen() {
  return state.transportMode === "song"
    ? totalBeats()
    : Math.max(0.25, state.loopEnd - state.loopStart);
}

/* is `beat` inside the range the transport is currently playing? */
function inTransport(beat) {
  if (state.transportMode === "song") return beat < totalBeats() - 1e-9;
  return beat >= state.loopStart - 1e-9 && beat < state.loopEnd - 1e-9;
}

function setTransportMode(mode, silent) {
  if (mode !== "pattern" && mode !== "song") return;
  if (state.transportMode === mode) return;
  const wasPlaying = state.playing;
  const at = currentPlayhead();
  stopPlay();
  state.transportMode = mode;
  // the drum machine shares the same PAT / SONG concept
  if (state.drumSong && drumLayer() && (state.drumSong.patterns || []).length) {
    const S = state.drumSong;
    if (S.mode !== mode) {
      if (S.mode === "pattern") capturePattern(S.current);
      S.mode = mode;
      if (mode === "song") {
        if (!S.arrangement.length) {
          const cur = currentPattern();
          if (cur) S.arrangement = [{ pattern: cur.id, repeats: 4 }];
        }
        writeSongToLayer();
      } else {
        const r2 = drumPatRange();
        state.loopStart = r2.start; state.loopEnd = r2.end;
        writePatternToLayer(S.current);
      }
      if (state.drumOpen) renderDrumPanel();
      requestDraw(); requestLaneDraw();
    }
  }
  if (mode === "song") {
    if (!silent) toast("SONG MODE \u00b7 PLAYS THE WHOLE PROJECT");
  } else {
    state.playhead = at >= state.loopStart && at < state.loopEnd ? at : state.loopStart;
    if (!silent) toast("PATTERN MODE \u00b7 LOOPS " + beatLabel(state.loopStart) + " \u2013 " + beatLabel(state.loopEnd));
  }
  syncTransportUI();
  if (wasPlaying) startPlay(mode === "song" ? 0 : Math.max(state.loopStart, Math.min(at, state.loopEnd - 0.01)));
  updateTransportUI(); requestDraw(); requestLaneDraw();
}

function syncTransportUI() {
  $$("#trModeSeg button").forEach(function(b) {
    b.classList.toggle("on", b.dataset.tmode === state.transportMode);
  });
  const st = $("#trModeStat");
  if (st) {
    const song = state.transportMode === "song";
    const tag = state.playing ? "PLAYING: " : "READY: ";
    st.classList.toggle("song", song);
    const S = state.drumSong;
    const drums = drumLayer() && S.patterns.length && S.mode === "pattern";
    let text;
    if (song) {
      text = "FULL SONG <b>(ALL LAYERS)</b>";
    } else if (drums) {
      const p = currentPattern();
      const slot = drumFocusSlot();
      text = "DRUM PATTERN <b>\u00b7 " + escapeHtml(p ? p.name : "") + (slot ? " \u00b7 SLOT " + (slot.index + 1) : " \u00b7 NOT PLACED") + "</b>";
    } else {
      text = "ACTIVE LAYER ONLY <b>\u00b7 " + (layer() ? escapeHtml(layer().name) : "") + "</b>";
    }
    st.innerHTML = tag + text;
  }
}

/* called when the user drags/seeks the loop markers */
function onLoopRangeChanged() {
  if (state.transportMode === "pattern" && !state.playing) {
    state.playhead = clamp(state.playhead, state.loopStart, Math.max(state.loopStart, state.loopEnd - 0.01));
  }
  updateTransportUI();
}

function startPlay(fromBeat, forceFrom) {
  const ctx = ac();
  seq.startTime = ctx.currentTime + 0.06;
  const dr = (typeof transportRange === "function") ? transportRange() : null;
  const songLoop = state.transportMode === "song" && !!state.loopSel;
  const lo = state.transportMode === "song" ? (songLoop ? state.loopStart : 0) : (dr ? dr.start : state.loopStart);
  const hi = state.transportMode === "song" ? (songLoop ? state.loopEnd : totalBeats()) : (dr ? dr.end : state.loopEnd);
  let want = fromBeat != null ? fromBeat : state.playhead;
  if (state.transportMode === "song" && forceFrom !== false && (want >= hi - 0.001 || want < lo)) want = songLoop ? lo : 0;
  seq.startBeat = clamp(want, lo, Math.max(lo, hi - 0.001));
  seq.scheduledTo = seq.startBeat;
  seq.voices.forEach(function(v) { v.stopNow(ctx.currentTime); });
  seq.voices = [];
  state.playing = true;
  state.playhead = seq.startBeat;
  if (seq.timer) clearInterval(seq.timer);
  seq.timer = setInterval(schedulerTick, TICK_MS);
  schedulerTick(true);
  updateTransportUI();
}

function schedulerTick(force) {
  if (!state.playing) return;
  const ctx = ac();
  const now = ctx.currentTime;
  const song = state.transportMode === "song";
  // a drum PAT/SONG range overrides the ruler loop markers
  const dr = (typeof transportRange === "function") ? transportRange() : null;
  const songLoop = song && !!state.loopSel;
  const rangeEnd = song ? (songLoop ? state.loopEnd : totalBeats()) : (dr ? dr.end : state.loopEnd);
  const rangeStart = song ? (songLoop ? state.loopStart : 0) : (dr ? dr.start : state.loopStart);
  const horizonBeat = timeToBeat(now + LOOKAHEAD);

  if (force) {
    scheduleWindow(seq.scheduledTo, Math.max(horizonBeat, seq.scheduledTo + 0.75));
    seq.scheduledTo = Math.max(horizonBeat, seq.scheduledTo + 0.75);
  } else if (horizonBeat > seq.scheduledTo) {
    scheduleWindow(seq.scheduledTo, horizonBeat);
    seq.scheduledTo = horizonBeat;
  }

  if (seq.scheduledTo >= rangeEnd) {
    if (song && !songLoop) {
      // SONG plays through once, then stops at the end of the project
      const stopAt = beatToTime(totalBeats(), ctx) + 0.35;
      setTimeout(function() {
        if (state.playing && state.transportMode === "song" && currentPlayhead() >= totalBeats() - 0.5) {
          stopPlay();
          state.playhead = 0;
          updateTransportUI(); requestDraw(); requestLaneDraw();
          toast("SONG END");
        }
      }, Math.max(60, (stopAt - ctx.currentTime) * 1000));
    } else {
      // PATTERN loops the working section: reset the clock at the loop end
      seq.startTime = beatToTime(rangeEnd, ctx);
      seq.startBeat = rangeStart;
      seq.scheduledTo = rangeStart;
      seq.voices = seq.voices.filter(function(v) { return !v.stopAt || v.stopAt > now; });
    }
  }
}

function stopPlay() {
  if (typeof stopKitPreview === "function") stopKitPreview();
  state.playing = false;
  if (seq.timer) { clearInterval(seq.timer); seq.timer = null; }
  const ctx = ac();
  seq.voices.forEach(function(v) { v.stopNow(ctx.currentTime); });
  seq.voices = [];
  if (live.lastMono) { live.lastMono.stopNow(ctx.currentTime); live.lastMono = null; }
  Object.keys(live.voices).forEach(function(k) {
    try { live.voices[k].stopNow(ctx.currentTime); } catch (e) {}
    delete live.voices[k];
  });
  updateTransportUI();
}

/* playhead position derived from the audio clock (never drifts) */
function currentPlayhead() {
  if (!state.playing) return state.playhead;
  const ctx = ac();
  let b = timeToBeat(ctx.currentTime);
  if (state.transportMode === "song") {
    if (state.loopSel) return clamp(b < 0 ? state.loopStart : b, state.loopStart, Math.max(state.loopStart, state.loopEnd));
    return clamp(b < 0 ? 0 : b, 0, totalBeats());
  }
  const dr = (typeof transportRange === "function") ? transportRange() : null;
  const rs = dr ? dr.start : state.loopStart;
  const re = dr ? dr.end : state.loopEnd;
  if (b < rs) b = rs;
  if (b > re) {
    b = rs + ((b - rs) % Math.max(0.25, re - rs));
  }
  return clamp(b, 0, re);
}

/* ---------------------------------------------------------------
   Undo / redo
   --------------------------------------------------------------- */
const hist = { stack: [], index: -1, limit: 90, pending: null };
function snapshot() {
  const S = state.drumSong;
  if (S.mode === "pattern" && typeof capturePattern === "function") capturePattern(S.current);
  return JSON.stringify({
    layers: state.layers,
    active: state.active,
    playlist: (window.__playlistClips ? { clips: window.__playlistClips.map(function(c) { return { track:c.track, bar:c.bar, len:c.len, layer:c.layer }; }), tracks: (window.__playlistTrackFlags || []).map(function(t) { return { mute:!!t.mute, solo:!!t.solo }; }) } : null),
    mixer: window.__mixTracks ? window.__mixTracks.map(function(t) { return { vol:t.vol, pan:t.pan, mute:t.mute, solo:t.solo, phase:t.phase, sidechainTo:t.sidechainTo||0, slots:(t.slots||[]).map(function(s) { return { fx:s.fx, on:s.on, params:s.params }; }) }; }) : null,
    drumSong: { mode: S.mode, current: S.current, patterns: S.patterns, arrangement: S.arrangement },
    advanced: window.__snapshotAdvanced ? window.__snapshotAdvanced() : null,
    drums: state.drums.map(function(d) { return { name: d.name, src: d.src, gain: d.gain, pan: d.pan, pitch: d.pitch, muted: d.muted, fileName: d.fileName, mixerInsert: d.mixerInsert || 0 }; })
  });
}
/* Call BEFORE mutating: remembers the state the user is about to leave.
   The matching `commitHistory()` (called on pointer-up and from the render
   loop) pushes both the pre-state and the post-state, so even the very first
   edit after a load / undo is undoable, and a whole drag counts as one step. */
function pushHistory(label) {
  if (hist.pending === null) hist.pending = snapshot();
  hist.lastLabel = label || "";
}
function commitHistory() {
  const pre = hist.pending;
  hist.pending = null;
  if (pre === null) return;
  const post = snapshot();
  if (post === pre) return;                       // nothing actually changed
  let stack = hist.stack.slice(0, hist.index + 1);
  if (stack.length === 0 || stack[stack.length - 1] !== pre) stack.push(pre);
  stack.push(post);
  if (stack.length > hist.limit) stack = stack.slice(stack.length - hist.limit);
  hist.stack = stack;
  hist.index = stack.length - 1;
}
/* hard reset of the history to a single baseline state */
function resetHistory() {
  hist.pending = null;
  hist.stack = [snapshot()];
  hist.index = 0;
}
function restore(s) {
  const d = JSON.parse(s);
  state.layers = d.layers;
  state.active = clamp(d.active, 0, state.layers.length - 1);
  if (d.playlist && window.__restorePlaylist) window.__restorePlaylist(d.playlist);
  if (d.mixer && window.__restoreMixer) window.__restoreMixer(d.mixer);
  if (d.advanced && window.__restoreAdvancedState) window.__restoreAdvancedState(d.advanced);
  if (d.drumSong) {
    const S = state.drumSong;
    S.mode = d.drumSong.mode === "song" ? "song" : "pattern";
    S.current = clamp(d.drumSong.current || 0, 0, Math.max(0, (d.drumSong.patterns || []).length - 1));
    S.patterns = d.drumSong.patterns || [];
    S.arrangement = d.drumSong.arrangement || [];
  }
  if (d.drums) {
    d.drums.forEach(function(src, i) {
      const t = state.drums[i];
      if (!t) return;
      t.name = src.name; t.gain = src.gain; t.pan = src.pan;
      t.pitch = src.pitch; t.muted = src.muted;
      t.fileName = src.fileName;
      if (src.src !== "FILE") { t.src = "SYNTH"; t.buffer = null; }
    });
  }
  // re-ensure ids
  state.layers.forEach(function(L) {
    L.notes.forEach(function(n) { if (!n.id) n.id = uid(); });
  });
  sel.clear();
  if (typeof hideNoteProps === "function") hideNoteProps();
  if (state.drumOpen && typeof renderDrumPanel === "function") renderDrumPanel();
  syncLayerUI(); syncPatchUI(); requestDraw(); requestLaneDraw();
}
function undo() {
  commitHistory();
  if (hist.index <= 0) { toast("NOTHING TO UNDO"); return; }
  hist.index--;
  restore(hist.stack[hist.index]);
  toast("UNDO");
}
function redo() {
  commitHistory();
  if (hist.index >= hist.stack.length - 1) { toast("NOTHING TO REDO"); return; }
  hist.index++;
  restore(hist.stack[hist.index]);
  toast("REDO");
}

/* selection */
const sel = {
  ids: new Set(),
  has(id) { return this.ids.has(id); },
  add(id) { this.ids.add(id); },
  toggle(id) { this.ids.has(id) ? this.ids.delete(id) : this.ids.add(id); },
  clear() { this.ids.clear(); },
  set(list) { this.ids = new Set(list); },
  notes() {
    const out2 = [];
    activeNotes().forEach(function(n) { if (sel.ids.has(n.id)) out2.push(n); });
    return out2;
  },
  count() {
    let c = 0;
    const s = this.ids;
    activeNotes().forEach(function(n) { if (s.has(n.id)) c++; });
    return c;
  }
};

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(function() { el.classList.remove("show"); }, 1250);
}
