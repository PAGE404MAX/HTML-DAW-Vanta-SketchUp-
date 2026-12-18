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
      // Only the chosen UI is visible; the copied app's audio and event handlers
      // remain in the same isolated document, not cloned inert markup.
      document.body.classList.add('debug-isolated');
      function place(id, x, y, width, height) {
        const d = __vwin.def(id); if (!d) return;
        Object.assign(d.state, {x:x, y:y, w:width, h:height});
        Object.assign(d.el.style, {left:x+'px', top:y+'px', width:width+'px', height:height+'px'});
      }
      function selectInsertOne() {
        __vwin.open('mixer');
        const strip = document.querySelector('#mixStrips .mixStrip:nth-child(2) h4');
        if (strip) strip.click();
      }
      const slotRoot = document.getElementById('insertSlots');
      function explainEmptyPanel() {
        if (!document.body.classList.contains('debug-effect') || !slotRoot) return;
        const row = slotRoot.querySelector('.insertSlot:first-child'), panel = row && row.nextElementSibling;
        if (panel && panel.classList.contains('advFxPanel') && !panel.querySelector('input,select,canvas,button,.debugFxEmpty')) {
          const note = document.createElement('span'); note.className = 'debugFxEmpty';
          note.textContent = 'No additional controls for this effect in the current UI.'; panel.appendChild(note);
        }
      }
      if (slotRoot) {
        new MutationObserver(explainEmptyPanel).observe(slotRoot, {childList:true});
        slotRoot.addEventListener('change', function (e) {
          if (!document.body.classList.contains('debug-effect') || !e.target.matches('.insertSlot:first-child select')) return;
          explainEmptyPanel();
          if (window.__debugCopy.onEffectChange) window.__debugCopy.onEffectChange(e.target.value || 'EMPTY');
        });
      }
      function show(id, effect) {
        __vwin.ids().forEach(function (win) { __vwin.close(win); });
        document.body.classList.toggle('debug-effect', !!effect);
        document.body.classList.toggle('debug-ambient', id === 'ambient');
        const ambient = document.getElementById('ambientPanel');
        if (ambient) ambient.classList.toggle('hidden', id !== 'ambient');
        const stage = document.getElementById('stage');
        const w = Math.max(720, stage.clientWidth), h = Math.max(340, stage.clientHeight);
        if (id === 'mixer' || id === 'trackeq' || effect) {
          selectInsertOne(); __vwin.open('trackeq');
          if (effect) {
            const select = document.querySelector('#insertSlots .insertSlot:first-child select');
            if (select && Array.from(select.options).some(o => o.value === effect)) {
              select.value = effect; select.dispatchEvent(new Event('change', {bubbles:true}));
              explainEmptyPanel();
            }
            __vwin.close('mixer');
            const width = Math.min(700, w - 16);
            place('trackeq', Math.max(8, (w-width)/2), 8, width, Math.min(280, h-16));
          } else {
            const rackW = Math.max(250, Math.min(330, Math.round(w * 0.30)));
            place('mixer', 8, 8, w-rackW-24, h-16);
            place('trackeq', w-rackW-8, 8, rackW, h-16);
          }
          if (window.__renderEQ) requestAnimationFrame(window.__renderEQ);
        } else {
          const win = id === 'sampler-instrument' ? 'synth' : id === 'ambient' ? 'mixer' : id;
          __vwin.open(win);
          const def = __vwin.def(win); if (!def) return;
          if (id === 'synth' || id === 'sampler-instrument') {
            const mode = document.querySelector('#engineMode [data-engine="' + (id === 'synth' ? 'osc' : 'sampler') + '"]');
            if (mode && !mode.classList.contains('on')) mode.click();
          }
          const width = win === 'synth' ? Math.min(1040, w-16) : w-16;
          place(win, Math.max(8,(w-width)/2), 8, width, h-16);
        }
        window.dispatchEvent(new Event('resize'));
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
        show: show,
        extras: function () {
          const list = [];
          if (document.querySelector('#engineMode [data-engine="sampler"]')) list.push({id:'sampler-instrument', title:'SAMPLER INSTRUMENT'});
          if (document.getElementById('ambientPanel')) list.push({id:'ambient', title:'VANTA BED · AMBIENT'});
          return list;
        },
        effects: function () {
          const select = document.querySelector('#insertSlots .insertSlot:first-child select');
          if (!select) return [];
          const groups = [], ungrouped = [];
          Array.from(select.children).forEach(function (item) {
            if (item.tagName === 'OPTGROUP') {
              groups.push({name:item.label, effects:Array.from(item.querySelectorAll('option')).map(o => o.value).filter(Boolean)});
            } else if (item.tagName === 'OPTION' && item.value) ungrouped.push(item.value);
          });
          if (ungrouped.length) groups.push({name:'OTHER', effects:ungrouped});
          return groups;
        }
      };
      window.dispatchEvent(new Event('debug-copy-ready'));
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
    else ready();
    return;
  }

  const standalone = !!window.__debugStandalone;
  let lab = null, frame = null, priorFocus = null, selected = null;
  function addButton(parent, label, action, title) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    if (title) b.title = title;
    b.addEventListener('click', action); parent.appendChild(b); return b;
  }
  function showPicker() {
    if (!lab) return;
    if (frame && frame.contentWindow.__debugCopy) frame.contentWindow.__debugCopy.stop();
    selected = null;
    lab.querySelector('#debugFrameHost').hidden = true;
    lab.querySelector('#debugActions').hidden = true;
    lab.querySelector('#debugPicker').hidden = false;
    lab.querySelector('#debugCurrent').textContent = 'CHOOSE AN INTERFACE';
    const back = lab.querySelector('#debugBack');
    back.disabled = standalone;
    back.setAttribute('aria-label', standalone ? 'Already at the UI picker' : 'Back to the DAW');
    refreshPicker();
    if (standalone) lab.querySelector('#debugOptions').focus();
  }
  function openChoice(id, title, effect) {
    if (!frame || !frame.contentWindow.__debugCopy) return;
    selected = {id:id, title:title, effect:effect || ''};
    lab.querySelector('#debugPicker').hidden = true;
    lab.querySelector('#debugFrameHost').hidden = false;
    lab.querySelector('#debugActions').hidden = false;
    lab.querySelector('#debugCurrent').textContent = title;
    const back = lab.querySelector('#debugBack');
    back.disabled = false; back.setAttribute('aria-label', 'Back to the UI picker');
    back.focus();
    requestAnimationFrame(function () {
      if (lab && selected && frame && frame.contentWindow.__debugCopy)
        frame.contentWindow.__debugCopy.show(id, effect);
    });
  }
  function loadCopy() {
    const host = lab.querySelector('#debugFrameHost');
    host.textContent = '';
    lab.querySelector('#debugOptions').textContent = '';
    lab.querySelector('#debugStatus').textContent = 'Loading isolated copy…';
    frame = document.createElement('iframe');
    frame.title = 'Isolated Vanta UI test copy';
    frame.src = './studio.html?debug-copy=1'; frame.allow = 'autoplay';
    const instance = frame;
    frame.addEventListener('load', function () {
      if (!lab || frame !== instance) return;
      const child = instance.contentWindow;
      if (!child || !child.__isDebugCopy) {
        lab.querySelector('#debugStatus').textContent = 'Could not isolate the test copy. Close and retry over HTTP.'; return;
      }
      function showReady() {
        if (!lab || frame !== instance || !child.__debugCopy) return;
        lab.querySelector('#debugStatus').textContent = (!standalone && typeof state !== 'undefined' && state.playing ? 'Main transport is also playing. ' : '') + 'Isolated copy · changes are discarded on exit.';
        child.__debugCopy.onEffectChange = function (value) {
          if (lab && selected && selected.effect) lab.querySelector('#debugCurrent').textContent = value;
        };
        refreshPicker();
      }
      if (child.__debugCopy) showReady();
      else child.addEventListener('debug-copy-ready', showReady, {once:true});
      setTimeout(function () {
        if (lab && frame === instance && !child.__debugCopy)
          lab.querySelector('#debugStatus').textContent = 'Test copy did not finish loading. Reload the page and retry.';
      }, 15000);
    });
    host.appendChild(frame);
  }
  function refreshPicker() {
    if (!lab || !frame || !frame.contentWindow.__debugCopy) return;
    const child = frame.contentWindow, list = lab.querySelector('#debugOptions');
    const scrollTop = list.scrollTop;
    list.textContent = '';
    function heading(text) {
      const h = document.createElement('div'); h.className = 'debugGroup'; h.textContent = text; list.appendChild(h);
    }
    function option(id, title, effect) {
      const b = addButton(list, title, function () { openChoice(id, title, effect); }, 'Open isolated ' + title);
      b.className = 'debugOption'; b.dataset.debugId = id;
      if (effect) b.dataset.effect = effect;
      const arrow = document.createElement('span'); arrow.setAttribute('aria-hidden','true'); arrow.textContent = '›'; b.appendChild(arrow);
    }
    heading('INTERFACES');
    child.__vwin.ids().forEach(function (id) { option(id, child.__vwin.def(id).title); });
    child.__debugCopy.extras().forEach(function (entry) { option(entry.id, entry.title); });
    child.__debugCopy.effects().forEach(function (group) {
      heading('MIXER EFFECTS · ' + group.name);
      group.effects.forEach(function (effect) { option('trackeq', effect, effect); });
    });
    list.scrollTop = scrollTop;
  }
  function close() {
    if (!lab) return;
    lab.remove(); lab = null; frame = null; selected = null;
    if (priorFocus && priorFocus.isConnected) priorFocus.focus();
  }
  window.__openDebugLab = function () {
    if (lab) return;
    priorFocus = document.activeElement;
    lab = document.createElement('dialog'); lab.id = 'debugLab';
    lab.addEventListener('cancel', function (e) { e.preventDefault(); if (selected) showPicker(); else if (!standalone) close(); });
    lab.setAttribute('aria-label', 'Vanta Debug Fix');
    lab.innerHTML = '<header id="debugHeader"><div><strong>VANTA DEBUG FIX</strong><span id="debugCurrent">CHOOSE AN INTERFACE</span></div><div id="debugActions" hidden></div><button id="debugBack" type="button">← BACK</button></header>' +
      '<main id="debugPicker"><div class="debugPickerIntro"><span>UI TESTING</span><h2>Pick an interface</h2><p>Scroll to browse. Select a UI to test it in isolation.</p></div><div id="debugOptions" tabindex="0" aria-label="Available interfaces"></div><p id="debugStatus" role="status">Loading isolated copy…</p></main><div id="debugFrameHost" hidden></div>';
    document.body.appendChild(lab); lab.showModal();
    lab.querySelector('#debugBack').addEventListener('click', function () { if (selected) showPicker(); else if (!standalone) close(); });
    lab.querySelector('#debugPicker').addEventListener('mouseenter', refreshPicker, {once:true});
    const actions = lab.querySelector('#debugActions');
    addButton(actions, '▶ PLAY LOOP', function () { if (frame && frame.contentWindow.__debugCopy) frame.contentWindow.__debugCopy.play(); }, 'Play the test song through mixer insert 1');
    addButton(actions, '■ STOP', function () { if (frame && frame.contentWindow.__debugCopy) frame.contentWindow.__debugCopy.stop(); });
    addButton(actions, 'RESET COPY', function () { selected = null; showPicker(); loadCopy(); }, 'Discard test changes and start again');
    if (standalone) {
      lab.querySelector('#debugBack').disabled = true;
      lab.querySelector('#debugBack').setAttribute('aria-label', 'Already at the UI picker');
      lab.querySelector('#debugOptions').focus();
    } else lab.querySelector('#debugBack').focus();
    loadCopy();
  };
  if (standalone) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.__openDebugLab, {once:true});
    else window.__openDebugLab();
  }
})();
