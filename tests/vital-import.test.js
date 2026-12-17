/* Run with node tests/vital-import.test.js (no dependencies). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = fs.readFileSync('js/00-core-engine.js', 'utf8');
const ui = fs.readFileSync('js/03-synth-ui.js', 'utf8');
const normalize = ui.slice(ui.indexOf('function normalizePatch(p) {'), ui.indexOf('\nfunction loadProject(e)'));
const context = vm.createContext({ console, window: {}, document: {}, setTimeout, clearTimeout });
vm.runInContext(core + '\n' + normalize, context);
function convert(settings) { context.fixture = { preset_name: 'Test', settings }; return vm.runInContext('vitalPresetToPatch(fixture)', context); }
assert.equal(convert({}), null);
assert.equal(vm.runInContext('vitalPresetToPatch({layers: []})', context), null);
let p = convert({ osc_1_on: 1, osc_1_level: 0.5, osc_1_tune: -0.3, osc_1_transpose: 12,
  filter_1_on: 1, filter_1_cutoff: 69, filter_1_blend: 2,
  env_1_attack: 1, env_1_decay: 0.5, env_1_sustain: 0.25, env_1_release: 1,
  env_2_attack: 0, polyphony: 1, osc_1_unison_voices: 8, osc_1_unison_detune: 2,
  reverb_on: 1, reverb_dry_wet: 0.4, wavetables: [{ name: 'Square' }],
  modulations: [{ source: 'lfo_1', destination: 'chorus_level' }, { source: 'lfo_2', destination: 'osc_1_tune' }, { source: 'env_2', destination: 'filter_1_cutoff' }],
  modulation_1_amount: 1, modulation_2_amount: 0.4, modulation_3_amount: 0.25, env_2_decay: 0.5,
  lfo_2_frequency: 2, lfo_2_sync: 0, lfos: [{}, { name: 'Triangle' }] }).patch;
assert.equal(p.osc[0].wave, 'square'); assert.equal(p.osc[0].mix, 0.25); assert.equal(p.osc[0].fine, -30);
assert.equal(p.env.a, 1); assert.equal(p.env.d, 0.0625); assert.equal(p.env.s, 0.25); assert.equal(p.env.r, 1);
assert.equal(p.filter.type, 'highpass'); assert.ok(Math.abs(p.filter.cutoff - 440) < 0.001);
assert.equal(p.poly, 'mono'); assert.equal(p.mod.unison.voices, 4);
assert.equal(p.mod.lfo.target, 'pitch'); assert.equal(p.mod.lfo.rate, 4); assert.equal(p.mod.lfo.shape, 'triangle');
assert.equal(p.mod.fenv.amount, 0.5); assert.equal(p.mod.fenv.decay, 0.0625); assert.equal(p.fx.rev.mix, 0.4);
p = convert({ osc_1_on: 1, filter_1_on: 0, filter_1_cutoff: 8,
  modulations: [{source:'lfo_1', destination:'osc_1_level'}], modulation_1_amount: 1, modulation_1_bypass: 1 }).patch;
assert.equal(p.filter.cutoff, 20000); assert.equal(p.mod.lfo.on, false);
p = convert({sample_on: 1, osc_1_on: 0, osc_2_on: 0, osc_3_on: 0}).patch;
assert.ok(p.osc.every(o => !o.on)); // unsupported sample is never silently replaced
console.log('Vital conversion tests passed');
