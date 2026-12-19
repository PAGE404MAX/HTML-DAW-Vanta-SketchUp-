/* Opt-in, in-memory timing diagnostics. No audio is recorded or transmitted. */
(function () {
  'use strict';
  let panel = null, active = false, timer = null, started = 0, lastTick = 0;
  let samples = [], lagEvents = [], lastLagAt = -Infinity;
  const maxSamples = 120, maxEvents = 40;
  const number = (v, digits) => Number.isFinite(v) ? v.toFixed(digits) : 'n/a';
  const seconds = n => number(n / 1000, 1);

  function context() {
    // Never call ac(): opening diagnostics must not create or resume audio.
    return typeof actx !== 'undefined' ? actx : null;
  }
  function status(message) {
    if (!panel || panel.hidden) return;
    panel.querySelector('#audioDiagStatus').textContent = message ||
      (active ? 'MONITORING · close this panel and reproduce the glitch' :
        (samples.length ? 'STOPPED · report kept until cleared or the tab closes' : 'NOT MONITORING'));
  }
  function takeSample() {
    if (!active) return;
    const now = performance.now(), ctx = context();
    let outputContext = null, outputAge = null;
    if (ctx && typeof ctx.getOutputTimestamp === 'function') {
      try {
        const ts = ctx.getOutputTimestamp();
        // Chrome returns zero timestamps until output is available.
        if (ts && Number.isFinite(ts.contextTime) && Number.isFinite(ts.performanceTime) && ts.performanceTime > 0) {
          outputContext = ts.contextTime;
          outputAge = now - ts.performanceTime;
        }
      } catch (e) { /* unsupported output timestamps */ }
    }
    samples.push({t: now - started, interval: lastTick ? now - lastTick : null,
      context: ctx ? ctx.state : 'not created', clock: ctx ? ctx.currentTime : null,
      sampleRate: ctx ? ctx.sampleRate : null,
      baseLatency: ctx && Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : null,
      outputLatency: ctx && Number.isFinite(ctx.outputLatency) ? ctx.outputLatency : null,
      outputContext: outputContext, outputAge: outputAge,
      visible: !document.hidden, playing: !!state.playing,
      mode: state.transportMode === 'song' ? 'song' : 'pattern', beat: +state.playhead || 0,
      ui: !window.__uiPerformance ? 'n/a' : window.__uiPerformance.critical ? 'light+' : window.__uiPerformance.light ? 'light' : 'normal',
      lowCpuDrive: !!window.__lowCpuSynthDrive});
    lastTick = now;
    if (samples.length > maxSamples) samples.shift();
  }
  function recordLag(reason, now) {
    if (!active || !Number.isFinite(now) || now - lastLagAt < 1000) return;
    // The lag finder supplies these fixed-format categories, not page content.
    if (!/^(frame drop \d+ms|low fps \d+|long task \d+ms|event-loop stall \d+ms)$/.test(reason)) return;
    lagEvents.push({t: now - started, reason: reason});
    if (lagEvents.length > maxEvents) lagEvents.shift();
    lastLagAt = now;
  }
  function start() {
    if (active) return;
    samples = []; lagEvents = []; started = performance.now(); lastTick = 0; lastLagAt = -Infinity;
    active = true; takeSample(); timer = setInterval(takeSample, 1000);
    status();
  }
  function stop() {
    if (active) { takeSample(); active = false; clearInterval(timer); timer = null; }
    status();
  }
  function report() {
    const lines = ['VANTA AUDIO DIAGNOSTIC · local report',
      'Monitoring: ' + (active ? 'active' : 'stopped'),
      'Retained: last ' + maxSamples + ' samples and ' + maxEvents + ' lag events',
      'Audio is not recorded. No project names, notes, URLs or device identifiers are included.',
      'Output age is browser timestamp age, not a measurement of audible sound.',
      '', 'SAMPLES (relative seconds; latency in ms; audio/output clocks in seconds)',
      'time | interval ms | context | audio clock | output clock | output age ms | base latency ms | output latency ms | sample rate | visible | playing | mode | beat | UI profile | low-CPU synth drive'];
    samples.forEach(s => lines.push([seconds(s.t), number(s.interval, 0), s.context, number(s.clock, 3),
      number(s.outputContext, 3), number(s.outputAge, 1), number(s.baseLatency === null ? null : s.baseLatency * 1000, 1),
      number(s.outputLatency === null ? null : s.outputLatency * 1000, 1), number(s.sampleRate, 0),
      s.visible ? 'yes' : 'no', s.playing ? 'yes' : 'no', s.mode, number(s.beat, 2), s.ui, s.lowCpuDrive ? 'on' : 'off'].join(' | ')));
    lines.push('', 'LAG EVENTS (relative seconds; frame/main-thread observations only)');
    if (!lagEvents.length) lines.push('none recorded');
    else lagEvents.forEach(e => lines.push(seconds(e.t) + ' | ' + e.reason));
    return lines.join('\n');
  }
  function refresh() {
    panel.querySelector('#audioDiagReport').value = report();
    status();
  }
  function close() {
    if (!panel) return;
    panel.hidden = true;
    const opener = document.querySelector('#menuBar button[title="OPTIONS menu"]');
    if (opener) opener.focus();
  }
  function build() {
    panel = document.createElement('section');
    panel.id = 'audioDiagnostics'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'false');
    panel.setAttribute('aria-labelledby', 'audioDiagTitle');
    panel.innerHTML = '<header><h2 id="audioDiagTitle">AUDIO DIAGNOSTIC</h2><button id="audioDiagClose" type="button" aria-label="Close audio diagnostic">×</button></header>' +
      '<p>Start monitoring, close this panel, then reproduce the glitch. Reopen it and copy the report.</p>' +
      '<p class="audioDiagPrivacy">Local only · no audio recorded · nothing sent automatically. The report stays in this tab until cleared or closed.</p>' +
      '<div class="audioDiagButtons"><button id="audioDiagStart" type="button">START</button><button id="audioDiagStop" type="button">STOP</button><button id="audioDiagCopy" type="button">COPY REPORT</button><button id="audioDiagClear" type="button">CLEAR</button></div>' +
      '<p id="audioDiagStatus" role="status" aria-live="polite">NOT MONITORING</p>' +
      '<label for="audioDiagReport">REPORT · select and copy if the button is unavailable</label><textarea id="audioDiagReport" readonly spellcheck="false"></textarea>';
    document.body.appendChild(panel);
    panel.querySelector('#audioDiagClose').addEventListener('click', close);
    panel.querySelector('#audioDiagStart').addEventListener('click', function () { start(); refresh(); });
    panel.querySelector('#audioDiagStop').addEventListener('click', function () { stop(); refresh(); });
    panel.querySelector('#audioDiagClear').addEventListener('click', function () { stop(); samples = []; lagEvents = []; refresh(); });
    panel.querySelector('#audioDiagCopy').addEventListener('click', function () {
      refresh(); const area = panel.querySelector('#audioDiagReport');
      function fallback() { area.focus(); area.select(); status('REPORT SELECTED · press Ctrl+C to copy'); }
      if (!navigator.clipboard || !navigator.clipboard.writeText) { fallback(); return; }
      try { navigator.clipboard.writeText(area.value).then(function () { status('COPIED · paste the report into your message'); }, fallback); }
      catch (e) { fallback(); }
    });
    // Preserve native Space activation and Tab navigation within this panel.
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === ' ' || e.key === 'Tab') e.stopPropagation();
    });
  }
  function open() { if (!panel) build(); panel.hidden = false; refresh(); panel.querySelector('#audioDiagClose').focus(); }
  window.__audioDiagnostics = {open: open, recordLag: recordLag};
})();
