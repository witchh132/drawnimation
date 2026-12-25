(function (global) {
  'use strict';

  const STUDIO = (global.IbisStudio = global.IbisStudio || {});

  const DB_NAME = 'ibismotion-autosave-db';
  const DB_VERSION = 1;
  const STORE_NAME = 'autosave';
  const RECORD_KEY = 'current';
  const ENABLED_KEY = 'ibismotion_autosave_enabled';

  let dbPromise = null;

  function isSupported() {
    return typeof global.indexedDB !== 'undefined';
  }

  function getEnabled() {
    try {
      const val = global.localStorage && global.localStorage.getItem(ENABLED_KEY);
      if (val === null) return true;
      return val === 'true';
    } catch (_) {
      return true;
    }
  }

  function setEnabled(enabled) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(ENABLED_KEY, enabled ? 'true' : 'false');
      }
    } catch (_) {
      // Ignore storage errors (e.g. private mode)
    }
  }

  function openDB() {
    if (!isSupported()) {
      return Promise.reject(new Error('IndexedDB tidak didukung di browser ini'));
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
      let req;
      try {
        req = global.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        dbPromise = null;
        reject(err);
        return;
      }

      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      req.onsuccess = (e) => {
        const db = e.target.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = (e) => {
        dbPromise = null;
        reject(e.target.error || new Error('Gagal membuka database autosave'));
      };
    });

    return dbPromise;
  }

  async function save(projectData, meta) {
    const db = await openDB();
    const savedAt = Date.now();
    const record = {
      id: RECORD_KEY,
      savedAt,
      width: projectData.width || 1200,
      height: projectData.height || 1200,
      layerCount: Array.isArray(projectData.layers) ? projectData.layers.length : 0,
      project: projectData,
      meta: meta || null
    };

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);

      req.onsuccess = () => resolve({ savedAt, width: record.width, height: record.height, layerCount: record.layerCount });
      req.onerror = (e) => reject(e.target.error || new Error('Gagal menulis autosave'));
      tx.onerror = (e) => reject(e.target.error || new Error('Transaksi autosave gagal'));
    });
  }

  async function load() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);

      req.onsuccess = () => resolve(req.result || null);
      req.onerror = (e) => reject(e.target.error || new Error('Gagal membaca autosave'));
    });
  }

  async function clear() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(RECORD_KEY);

      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error || new Error('Gagal menghapus autosave'));
    });
  }

  function formatTime(ts) {
    if (!ts) return 'Belum ada simpanan';
    const d = new Date(ts);
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  STUDIO.Autosave = {
    isSupported,
    getEnabled,
    setEnabled,
    save,
    load,
    clear,
    formatTime
  };
})(window);
