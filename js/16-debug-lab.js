/* Isolated, live copies of the app for UI and mixer testing. */
(function () {
  'use strict';

  if (window.__isDebugCopy) {
    function ready() {
      if (!window.__vwinBooted || !window.__mixTracks || !window.__installFxPanels) {
        setTimeout(ready, 100); return;
      }
      // A quiet two-bar melody with harmonics for auditioning filters and FX.
      const L = state.layers[0];
      L.name = 'TEST LOOP'; L.preset = null; L.patch = defaultPatch();
      L.patch.osc[0].wave = 'sawtooth'; L.patch.osc[0].mix = 0.65;
      L.patch.osc[1].on = false; L.patch.osc[2].on = false;
      L.patch.filter.cutoff = 9000; L.patch.filter.q = 0.7;
      L.patch.level = 0.35; L.patch.mixerInsert = 1;
      L.notes = [60, 64, 67, 64, 65, 69, 72, 69, 57, 60, 64, 60, 55, 59, 62, 59].map(function (pitch, i) {
        return makeNote(pitch, i * 0.5, 0.38, 72);
      });
      [48, 53, 45, 43].forEach(function (pitch, i) {
        L.notes.push(makeNote(pitch, i * 2, 1.65, 72));
      });
      state.active = 0; state.bpm = 110; state.bars = 2;
      state.loopStart = 0; state.loopEnd = 8; state.playhead = 0;
      state.master = 0.55; state.layers.slice(1).forEach(function (l) { l.notes = []; });
      document.getElementById('bpm').value = state.bpm;
      document.getElementById('bars').value = state.bars;
      syncLayerUI(); syncPatchUI(); syncTransportUI();
      if (window.__refreshMixer) window.__refreshMixer();
      if (window.__refreshUpgradeUI) window.__refreshUpgradeUI();
      requestDraw(); requestLaneDraw();
      __vwin.ids().forEach(function (id) { __vwin.close(id); });
      __vwin.open('mixer');
      const strip = document.querySelector('#mixStrips .mixStrip:nth-child(2) h4');
      if (strip) strip.click();
      __vwin.open('trackeq');
      // Give the mixer and rack useful side-by-side space in the test copy only.
      const stage = document.getElementById('stage');
      const w = stage.clientWidth, h = stage.clientHeight;
      if (w >= 850 && h >= 360) {
        const rackW = Math.max(270, Math.min(330, Math.round(w * 0.27)));
        function place(id, x, y, width, height) {
          const d = __vwin.def(id); if (!d) return;
          Object.assign(d.state, {x:x, y:y, w:width, h:height});
          Object.assign(d.el.style, {left:x+'px', top:y+'px', width:width+'px', height:height+'px'});
        }
        place('mixer', 8, 8, w-rackW-24, h-16);
        place('trackeq', w-rackW-8, 8, rackW, h-16);
      }
      window.__debugCopy = {
        play: function () {
          if (state.playing) stopPlay();
          state.active = 0;
          state.layers[0].patch.mixerInsert = 1;
          if (state.transportMode !== 'pattern') setTransportMode('pattern', true);
          state.loopStart = 0; state.loopEnd = 8; state.playhead = 0;
          syncLayerUI(); syncTransportUI(); startPlay(0);
        },
        stop: function () { if (state.playing) stopPlay(); },
        open: function (id) { __vwin.open(id); }
      };
      window.dispatchEvent(new Event('debug-copy-ready'));
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
    else ready();
    return;
  }

  let lab = null, frame = null, priorFocus = null;
  function addButton(parent, label, action, title) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    if (title) b.title = title;
    b.addEventListener('click', action); parent.appendChild(b); return b;
  }
  function loadCopy() {
    const host = lab.querySelector('#debugFrameHost');
    host.textContent = '';
    lab.querySelector('#debugWindows').textContent = '';
    delete lab.querySelector('#debugWindows').dataset.signature;
    lab.querySelector('#debugStatus').textContent = 'Loading isolated copy…';
    frame = document.createElement('iframe');
    frame.title = 'Isolated Vanta UI test copy';
    frame.src = './index.html?debug-copy=1';
    frame.allow = 'autoplay';
    const instance = frame;
    frame.addEventListener('load', function () {
      if (!lab || frame !== instance) return;
      const child = instance.contentWindow;
      if (!child || !child.__isDebugCopy) {
        lab.querySelector('#debugStatus').textContent = 'Could not isolate test copy. Close and retry over HTTP.'; return;
      }
      function showReady() {
        if (!lab || frame !== instance || !child.__debugCopy) return;
        lab.querySelector('#debugStatus').textContent = (state.playing ? 'MAIN TRANSPORT ALSO PLAYING · ' : '') + 'ISOLATED COPY · PLAY LOOP → INSERT 1 → MASTER EQ · CLOSE DISCARDS CHANGES';
        refreshWindows();
      }
      if (child.__debugCopy) showReady();
      else child.addEventListener('debug-copy-ready', showReady, {once:true});
      setTimeout(function () {
        if (lab && frame === instance && !child.__debugCopy)
          lab.querySelector('#debugStatus').textContent = 'Test copy did not finish loading. Reset or close and retry.';
      }, 15000);
    });
    host.appendChild(frame);
  }
  function refreshWindows() {
    if (!lab || !frame || !frame.contentWindow.__debugCopy) return;
    const child = frame.contentWindow, list = lab.querySelector('#debugWindows');
    const ids = child.__vwin.ids(), signature = JSON.stringify(ids.map(id => [id, child.__vwin.def(id).title]));
    if (list.dataset.signature === signature) return;
    list.dataset.signature = signature; list.textContent = '';
    ids.forEach(function (id) {
      const def = child.__vwin.def(id);
      addButton(list, def.title, function () { child.__debugCopy.open(id); }, 'Open test copy of ' + def.title);
    });
  }
  function close() {
    if (!lab) return;
    // Removing the iframe disposes its audio context, timers and in-memory data.
    lab.remove(); lab = null; frame = null;
    if (priorFocus && priorFocus.isConnected) priorFocus.focus();
  }
  window.__openDebugLab = function () {
    if (lab) return;
    priorFocus = document.activeElement;
    lab = document.createElement('dialog'); lab.id = 'debugLab';
    lab.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    lab.setAttribute('aria-label', 'Isolated UI test lab');
    lab.innerHTML = '<div id="debugHeader"><strong>DEBUG · UI TEST LAB</strong><span id="debugStatus" role="status"></span><div id="debugActions"></div></div>' +
      '<div id="debugNav"><span>OPEN COPY:</span><div id="debugWindows"></div></div><div id="debugFrameHost"></div>';
    document.body.appendChild(lab); lab.showModal();
    lab.querySelector('#debugNav').addEventListener('mouseenter', refreshWindows);
    lab.querySelector('#debugNav').addEventListener('focusin', refreshWindows);
    const actions = lab.querySelector('#debugActions');
    addButton(actions, '▶ PLAY LOOP', function () { if (frame && frame.contentWindow.__debugCopy) frame.contentWindow.__debugCopy.play(); }, 'Play the test melody through mixer insert 1');
    addButton(actions, '■ STOP', function () { if (frame && frame.contentWindow.__debugCopy) frame.contentWindow.__debugCopy.stop(); });
    addButton(actions, 'RESET COPY', loadCopy, 'Discard this copy and load a fresh one');
    const closeButton = addButton(actions, 'CLOSE ✕', close, 'Close the test lab and discard its changes');
    closeButton.focus(); loadCopy();
  };
})();
