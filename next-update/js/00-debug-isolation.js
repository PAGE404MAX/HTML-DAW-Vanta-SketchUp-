/* Debug copies never use the working project's browser storage. Loaded before
   every other app script; the normal application is completely unaffected. */
(function () {
  if (new URLSearchParams(location.search).get('debug-copy') !== '1') {
    // Preview and released site share an origin on Pages. Namespacing every
    // storage operation prevents preview autosave, settings, and clear() from
    // touching the released site's data, while remaining persistent on reload.
    // New main version starts fresh; the former preview namespace remains
    // accessible with ?preview-data=1 and is never deleted.
    const prefix = new URLSearchParams(location.search).get('preview-data') === '1'
      ? '__vanta_next_update_v1__:' : '__vanta_main_v2__:';
    function isolated(storage) {
      function keys() {
        const found = [];
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key !== null && key.startsWith(prefix)) found.push(key);
        }
        return found;
      }
      return {
        get length() { return keys().length; },
        key: i => { const k = keys()[i]; return k === undefined ? null : k.slice(prefix.length); },
        getItem: k => storage.getItem(prefix + String(k)),
        setItem: (k, v) => storage.setItem(prefix + String(k), String(v)),
        removeItem: k => storage.removeItem(prefix + String(k)),
        clear: () => keys().forEach(k => storage.removeItem(k))
      };
    }
    try {
      Object.defineProperty(window, 'localStorage', {value: isolated(window.localStorage)});
      Object.defineProperty(window, 'sessionStorage', {value: isolated(window.sessionStorage)});
    } catch (e) {
      document.documentElement.textContent = 'Preview storage could not be isolated. Close this window.';
      window.stop();
      throw e;
    }
    return;
  }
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
