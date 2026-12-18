/* Debug copies never use the working project's browser storage. Loaded before
   every other app script; the normal application is completely unaffected. */
(function () {
  if (new URLSearchParams(location.search).get('debug-copy') !== '1') return;
  function memoryStorage() {
    const values = new Map();
    return {
      get length() { return values.size; },
      key: i => Array.from(values.keys())[i] ?? null,
      getItem: k => values.has(String(k)) ? values.get(String(k)) : null,
      setItem: (k, v) => { values.set(String(k), String(v)); },
      removeItem: k => { values.delete(String(k)); },
      clear: () => values.clear()
    };
  }
  try {
    Object.defineProperty(window, 'localStorage', {value: memoryStorage()});
    Object.defineProperty(window, 'sessionStorage', {value: memoryStorage()});
    // The sample browser handles unavailable IndexedDB as a session-only kit.
    Object.defineProperty(window, 'indexedDB', {value: undefined});
    window.__isDebugCopy = true;
  } catch (e) {
    // Never proceed with a copy that might touch the user's stored project.
    document.documentElement.textContent = 'Debug copy could not be isolated. Close this window.';
    window.stop();
    throw e;
  }
})();
