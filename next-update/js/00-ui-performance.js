/* Local-only UI workload adaptation. No audio scheduling or device scanning. */
(function () {
  'use strict';
  // These browser-provided values are coarse hints, not a hardware benchmark.
  const cores = navigator.hardwareConcurrency, memory = navigator.deviceMemory;
  const conservative = (Number.isFinite(cores) && cores <= 4) ||
    (Number.isFinite(memory) && memory <= 4);
  let light = conservative, critical = false, startupReduced = false, last = 0, start = 0, samples = 0, slow = 0, elapsed = 0;
  let startupStatus = 'pending';
  let badWindows = 0, goodWindows = 0;
  const boot = performance.now();
  function reset() { last = start = samples = slow = elapsed = 0; badWindows = goodWindows = 0; }
  function frame(now) {
    if (document.hidden || now - boot < 4000) { reset(); return; }
    if (!last) { last = start = now; return; }
    const dt = now - last; last = now;
    // A suspended/backgrounded tab is not evidence of sustained UI load.
    if (dt <= 0 || dt > 1000) { reset(); return; }
    samples++; elapsed += dt; if (dt > 50) slow++;
    if (now - start < 2500) return;
    // 24–27 fps can be sustained without any frame exceeding 50 ms. Detect
    // that as well as sporadic long frames, while leaving 30 Hz displays alone.
    if (samples >= 3 && (elapsed / samples > 36 || slow / samples > .20)) {
      badWindows++; goodWindows = 0;
      if (badWindows >= 2) { light = true; critical = true; }
    } else {
      badWindows = 0;
      if (samples >= 15 && ++goodWindows >= 12) {
        critical = false; startupReduced = false;
        if (!conservative) light = false;
      }
    }
    start = now; samples = slow = elapsed = 0;
  }
  document.addEventListener('visibilitychange', reset);
  window.__uiPerformance = {
    frame,
    // Passive frame timing only. The caller supplies an observed interval, not
    // hardware identifiers; short/hidden samples never change the profile.
    completeStartup(count, duration, slowCount) {
      if (startupStatus !== 'pending') return startupStatus;
      if (!Number.isFinite(count) || !Number.isFinite(duration) || !Number.isFinite(slowCount) || count < 10 || duration < 400 || slowCount < 0 || slowCount > count || document.hidden) {
        startupStatus = 'inconclusive'; return startupStatus;
      }
      startupReduced = duration / count > 36 || slowCount / count > .20;
      if (startupReduced) light = true;
      startupStatus = 'complete'; return startupStatus;
    },
    get startup() { return startupStatus; },
    get light() { return light; },
    get critical() { return critical; },
    get reason() { return critical ? 'sustained frame delays' : conservative ? 'device hint' : startupReduced ? 'startup frame delays' : light ? 'sustained frame delays' : 'normal'; }
  };
})();
