/* Local-only UI workload adaptation. No audio scheduling or device scanning. */
(function () {
  'use strict';
  // These browser-provided values are coarse hints, not a hardware benchmark.
  const cores = navigator.hardwareConcurrency, memory = navigator.deviceMemory;
  const conservative = (Number.isFinite(cores) && cores <= 4) ||
    (Number.isFinite(memory) && memory <= 4);
  let light = conservative, last = 0, start = 0, samples = 0, slow = 0;
  let badWindows = 0, goodWindows = 0;
  const boot = performance.now();
  function reset() { last = start = samples = slow = 0; badWindows = goodWindows = 0; }
  function frame(now) {
    if (document.hidden || now - boot < 4000) { reset(); return; }
    if (!last) { last = start = now; return; }
    const dt = now - last; last = now;
    // A suspended/backgrounded tab is not evidence of sustained UI load.
    if (dt <= 0 || dt > 1000) { reset(); return; }
    samples++; if (dt > 50) slow++;
    if (now - start < 5000) return;
    if (samples >= 30 && slow / samples > .20) {
      badWindows++; goodWindows = 0;
      if (badWindows >= 2) light = true;
    } else {
      badWindows = 0;
      if (samples >= 30 && ++goodWindows >= 6 && !conservative) light = false;
    }
    start = now; samples = slow = 0;
  }
  document.addEventListener('visibilitychange', reset);
  window.__uiPerformance = {
    frame,
    get light() { return light; },
    get reason() { return conservative ? 'device hint' : light ? 'sustained frame delays' : 'normal'; }
  };
})();
