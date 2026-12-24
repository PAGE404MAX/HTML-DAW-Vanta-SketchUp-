/* Separate, opt-in editor for the imported eight-voice test. */
(function () {
  'use strict';
  const dialog = document.getElementById('importSynthStatus');
  if (!dialog) return;
  const notice = document.getElementById('importSynthNotice');
  const panel = document.getElementById('importSynthPanel');
  const frame = document.getElementById('importSynthFrame');
  const warning = document.getElementById('importSynthWarning');
  document.getElementById('importSynthCancel').addEventListener('click', () => dialog.close());
  document.getElementById('importSynthClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    // Unloading the frame stops its AudioContext and table worker.
    frame.removeAttribute('src');
    panel.hidden = true;
    notice.hidden = false;
    warning.textContent = '';
    dialog.classList.remove('is-running');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog.open && !panel.hidden) dialog.close();
  });
  document.getElementById('importSynthStart').addEventListener('click', () => {
    if (typeof state !== 'undefined' && state.playing) {
      warning.textContent = 'Stop DAW playback before starting this separate test.';
      return;
    }
    warning.textContent = '';
    if (!window.AudioContext && !window.webkitAudioContext || !window.AudioWorkletNode) {
      warning.textContent = 'This browser does not support the required AudioWorklet.';
      return;
    }
    notice.hidden = true;
    panel.hidden = false;
    dialog.classList.add('is-running');
    frame.src = new URL('./third-party/imported-synth/web/full/', document.baseURI).href;
    document.getElementById('importSynthClose').focus();
  });
})();
