/* Lightweight, single-instance preview host. See ../NOTICE.md for source and licenses. */
import createEngine from './engine.mjs';

class ImportedSynthLite extends AudioWorkletProcessor {
  constructor() {
    super();
    this.engine = null;
    this.failed = false;
    this.port.onmessage = event => {
      const m = this.engine, msg = event.data || {};
      if (!m) return;
      if (msg.type === 'noteOn' && Number.isInteger(msg.note) && msg.note >= 0 && msg.note <= 127)
        m._vs_note_on(msg.note, Math.max(0, Math.min(1, Number(msg.velocity) || 0.7)));
      else if (msg.type === 'noteOff' && Number.isInteger(msg.note) && msg.note >= 0 && msg.note <= 127)
        m._vs_note_off(msg.note);
      else if (msg.type === 'allOff') m._vs_all_notes_off();
      else if (msg.type === 'set' && typeof msg.id === 'string' && Number.isFinite(msg.value))
        m.ccall('vs_set_param', 'number', ['string', 'number'], [msg.id, msg.value]);
    };
    createEngine().then(m => {
      m.ccall('vs_init', null, ['number'], [sampleRate]);
      this.engine = m;
      this.port.postMessage({type: 'ready', memory: m.HEAPF32.buffer.byteLength});
    }).catch(error => {
      this.failed = true;
      this.port.postMessage({type: 'error', message: String(error)});
    });
  }
  process(_inputs, outputs) {
    const output = outputs[0];
    if (!output || !output.length || !this.engine) return !this.failed;
    const m = this.engine;
    try {
      for (let offset = 0; offset < output[0].length; offset += 128) {
        const n = Math.min(128, output[0].length - offset);
        m._vs_process(n);
        const left = m._vs_left() >> 2, right = m._vs_right() >> 2, heap = m.HEAPF32;
        for (let i = 0; i < n; i++) {
          const l = heap[left + i], r = heap[right + i];
          // Leave headroom for summed voices; the output gain is fixed at 0.2.
          output[0][offset + i] = Number.isFinite(l) ? Math.max(-4, Math.min(4, l)) : 0;
          if (output[1]) output[1][offset + i] = Number.isFinite(r) ? Math.max(-4, Math.min(4, r)) : 0;
        }
      }
      return true;
    } catch (error) {
      this.port.postMessage({type: 'error', message: String(error)});
      return false;
    }
  }
}
registerProcessor('vanta-imported-synth-lite', ImportedSynthLite);
