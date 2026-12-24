// Functional test of the local WASM engine; does not require a browser.
import assert from 'node:assert/strict';
import createEngine from '../next-update/third-party/imported-synth/web/engine.mjs';

const engine = await createEngine();
engine.ccall('vs_init', null, ['number'], [48000]);
const params = JSON.parse(engine.ccall('vs_params_json', 'string', [], []));
assert.equal(params.find(p => p.id === 'polyphony').max, 8);
assert.ok(engine.HEAPF32.buffer.byteLength < 150 * 1024 * 1024, 'initial engine memory remains below 150 MiB');
assert.equal(engine.ccall('vs_set_param', 'number', ['string', 'number'], ['filter_1_on', 1]), 1);
assert.equal(engine.ccall('vs_get_param', 'number', ['string'], ['filter_1_on']), 1);
for (let i = 0; i < 16; i++) engine._vs_note_on(40 + i, 0.7);
let peak = 0, power = 0;
for (let block = 0; block < 375; block++) {
  engine._vs_process(128);
  const offset = engine._vs_left() >> 2;
  for (let i = 0; i < 128; i++) {
    const sample = engine.HEAPF32[offset + i];
    assert.ok(Number.isFinite(sample), 'audio is finite');
    peak = Math.max(peak, Math.abs(sample)); power += sample * sample;
  }
}
assert.ok(peak > 0.01 && power > 1, 'notes produce audio');
assert.ok(engine._vs_active_voices() <= 8, 'eight-voice cap is enforced');
engine._vs_all_notes_off(); engine._vs_process(128);
assert.equal(engine._vs_active_voices(), 0, 'all notes off clears the voices');
engine._vs_note_on(60, 0.7);
function filterRms(cutoff) {
  engine.ccall('vs_set_param', 'number', ['string', 'number'], ['filter_1_cutoff', cutoff]);
  let sum = 0, count = 0;
  for (let block = 0; block < 150; block++) {
    engine._vs_process(128);
    if (block < 75) continue;
    const offset = engine._vs_left() >> 2;
    for (let i = 0; i < 128; i++) { const sample = engine.HEAPF32[offset + i]; sum += sample * sample; count++; }
  }
  return Math.sqrt(sum / count);
}
const low = filterRms(8), high = filterRms(136);
assert.ok(high > low * 5, `filter audibly changes the real output: low=${low}, high=${high}`);
engine._vs_note_off(60);
for (let i = 0; i < 750; i++) engine._vs_process(128);
assert.equal(engine._vs_active_voices(), 0, 'released note eventually stops');
console.log('Imported synth audio, real filter response, memory, voice cap and note cleanup: passed');
