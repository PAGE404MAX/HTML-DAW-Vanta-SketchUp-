/* Separate, opt-in sound test for the imported eight-voice engine. */
(function () {
  'use strict';
  const dialog = document.getElementById('importSynthStatus');
  if (!dialog) return;
  const notice = document.getElementById('importSynthNotice');
  const panel = document.getElementById('importSynthPanel');
  const status = document.getElementById('importSynthState');
  const warning = document.getElementById('importSynthWarning');
  const controls = Array.from(panel.querySelectorAll('[data-import-param], [data-note]'));
  let context = null, node = null, generation = 0, timeout = 0;
  const held = new Set();
  const defaults = controls.map(control => control.value);

  function enableControls(enabled) { controls.forEach(control => { control.disabled = !enabled; }); }
  function allOff() {
    if (node) node.port.postMessage({type: 'allOff'});
    held.clear();
    panel.querySelectorAll('[data-note].on').forEach(button => button.classList.remove('on'));
  }
  function dispose() {
    generation++;
    clearTimeout(timeout); timeout = 0;
    allOff();
    if (node) { node.port.onmessage = null; node.disconnect(); node.port.close(); node = null; }
    if (context) { const old = context; context = null; if (old.state !== 'closed') old.close().catch(() => {}); }
    enableControls(false);
  }
  function resetView() {
    panel.hidden = true; notice.hidden = false; warning.textContent = '';
    controls.forEach((control, index) => { if (control.hasAttribute('data-import-param')) control.value = defaults[index]; });
  }
  function noteOn(button) {
    if (!node || button.disabled) return;
    const note = Number(button.dataset.note);
    if (held.has(note)) return;
    held.add(note); button.classList.add('on');
    node.port.postMessage({type: 'noteOn', note, velocity: 0.7});
  }
  function noteOff(button) {
    const note = Number(button.dataset.note);
    if (!held.delete(note)) return;
    button.classList.remove('on');
    if (node) node.port.postMessage({type: 'noteOff', note});
  }
  controls.filter(control => control.hasAttribute('data-note')).forEach(button => {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault(); button.focus();
      try { button.setPointerCapture(event.pointerId); } catch (_) {}
      noteOn(button);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => button.addEventListener(type, () => noteOff(button)));
    button.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) noteOn(button); }
    });
    button.addEventListener('keyup', event => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); noteOff(button); }
    });
    button.addEventListener('blur', () => noteOff(button));
  });
  controls.filter(control => control.hasAttribute('data-import-param')).forEach(control => {
    control.addEventListener('input', () => {
      if (node) node.port.postMessage({type: 'set', id: control.dataset.importParam, value: Number(control.value)});
    });
  });

  document.getElementById('importSynthCancel').addEventListener('click', () => dialog.close());
  document.getElementById('importSynthClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { dispose(); resetView(); });
  window.addEventListener('blur', allOff);
  document.addEventListener('visibilitychange', () => { if (document.hidden && dialog.open && !panel.hidden) dialog.close(); });

  document.getElementById('importSynthStart').addEventListener('click', async () => {
    if (typeof state !== 'undefined' && state.playing) {
      warning.textContent = 'Stop DAW playback before starting this separate test.';
      return;
    }
    warning.textContent = '';
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass || !window.AudioWorkletNode) {
      warning.textContent = 'This browser does not support the required AudioWorklet.';
      return;
    }
    const token = ++generation;
    notice.hidden = true; panel.hidden = false;
    status.textContent = 'Preparing audio…';
    document.getElementById('importSynthClose').focus();
    try {
      const ctx = new AudioContextClass(); context = ctx;
      const resumed = ctx.resume();
      await ctx.audioWorklet.addModule(new URL('./third-party/imported-synth/web/lite-worklet.js', document.baseURI));
      await resumed;
      if (generation !== token || !dialog.open) return;
      const synth = new AudioWorkletNode(ctx, 'vanta-imported-synth-lite', {numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2]});
      node = synth;
      const gain = ctx.createGain(); gain.gain.value = 0.2; synth.connect(gain).connect(ctx.destination);
      const fail = message => {
        if (generation !== token) return;
        dispose(); status.textContent = 'Unable to start the test: ' + message;
      };
      synth.onprocessorerror = () => fail('audio processor failed');
      synth.port.onmessage = event => {
        if (generation !== token) return;
        if (event.data.type === 'ready') {
          clearTimeout(timeout); timeout = 0;
          enableControls(true);
          status.textContent = 'Ready · eight voices maximum · separate test';
        } else if (event.data.type === 'error') fail(event.data.message || 'engine error');
      };
      timeout = setTimeout(() => fail('engine did not become ready'), 20000);
    } catch (error) {
      if (generation !== token) return;
      dispose(); status.textContent = 'Unable to start the test: ' + (error.message || String(error));
    }
  });
})();
