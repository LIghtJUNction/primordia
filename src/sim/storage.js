// Persistent Browser Memory, Multi-Slot Saves & Compressed URL Share Codec for Primordia
// Primary storage: IndexedDB (autosave + named manual save slots).
// Portable sharing: quantized compact codec + gzip CompressionStream -> #save=... URL hash & JSON files.

const DB_NAME = 'primordia_memory_v2';
const STORE_AUTOSAVE = 'autosave';
const STORE_SLOTS = 'slots';
const AUTOSAVE_KEY = 'current';
const META_KEY = 'primordia_meta_v2';
const FALLBACK_KEY = 'primordia_fallback_v2';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_AUTOSAVE)) {
        db.createObjectStore(STORE_AUTOSAVE);
      }
      if (!db.objectStoreNames.contains(STORE_SLOTS)) {
        db.createObjectStore(STORE_SLOTS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Quantized compact wire format (reduces save size by ~5x for shareable URLs & preset worlds)
const Q100 = (arr) => Array.from(arr, (v) => Math.round(v * 100));
const Q10 = (arr) => Array.from(arr, (v) => Math.round(v * 10));
const UQ100 = (arr) => Float32Array.from(arr, (v) => v / 100);
const UQ10 = (arr) => Float32Array.from(arr, (v) => v / 10);

function isAllZero(arr) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > 0.005 || arr[i] < -0.005) return false;
  }
  return true;
}

export function compactPayload(payload) {
  const e = payload.engine;
  let fObj = null;
  if (e.fields) {
    fObj = {
      gw: e.fields.gw,
      gh: e.fields.gh,
      tm: Math.round((e.fields.time || 0) * 100) / 100,
      pt: e.fields.pattern,
      nt: Q10(e.fields.nutrient),
    };
    if (!isAllZero(e.fields.userLight)) fObj.ul = Q10(e.fields.userLight);
    if (!isAllZero(e.fields.userToxin)) fObj.ut = Q10(e.fields.userToxin);
  }
  return {
    v: 2,
    t: payload.savedAt || Date.now(),
    ui: payload.ui || null,
    cam: payload.camera
      ? {
          x: Math.round((payload.camera.camX || 0) * 10) / 10,
          y: Math.round((payload.camera.camY || 0) * 10) / 10,
          z: Math.round((payload.camera.zoom || 1) * 100) / 100,
          o: payload.camera.options || null,
        }
      : null,
    h: payload.history
      ? {
          c: payload.history.cells,
          a: payload.history.assemblies,
          b: payload.history.maxBody,
          m: payload.history.multicellularRatio.map((v) => Math.round(v * 1000) / 1000),
        }
      : null,
    e: {
      w: e.worldW,
      h: e.worldH,
      cfg: e.config,
      mat: e.matrix,
      tk: e.tick,
      nl: e.nextLineageId,
      mg: e.maxGeneration,
      bt: e.birthsTotal,
      dt: e.deathsTotal,
      n: e.count,
      x: Q10(e.x),
      y: Q10(e.y),
      vx: Q10(e.vx),
      vy: Q10(e.vy),
      en: Q100(e.energy),
      ag: Array.from(e.age, (v) => Math.round(v)),
      ma: Array.from(e.maxAge, (v) => Math.round(v)),
      ln: Array.from(e.lineage),
      gn: Array.from(e.generation),
      sl: Array.from(e.slot),
      gp: Q100(e.gPhoto),
      gm: Q100(e.gMotile),
      gs: Q100(e.gShield),
      gc: Q100(e.gConsume),
      ga: Q100(e.gAdhesion),
      gd: Q100(e.gDiffProb),
      gv: Array.from(e.gValence),
      gb: Q100(e.gBondLen),
      gk: Q100(e.gKinBias),
      gy: Q100(e.gAsym),
      gu: e.gBudThresh ? Q100(e.gBudThresh) : null,
      ge: e.gSense ? Q100(e.gSense) : null,
      gh: e.gHueShift ? Q10(e.gHueShift) : null,
      bd: Array.from(e.bonds),
      f: fObj,
    },
  };
}

export function expandPayload(c) {
  if (!c) return null;
  // Support legacy v1 JSON format too
  if (c.schema === 'primordia-v1' && c.engine) return c;
  if (c.v !== 2 || !c.e) return null;

  const e = c.e;
  const fSize = e.f ? e.f.gw * e.f.gh : 0;
  const fields = e.f
    ? {
        gw: e.f.gw,
        gh: e.f.gh,
        time: e.f.tm || 0,
        pattern: e.f.pt || 'vents',
        light: e.f.lt ? UQ100(e.f.lt) : new Float32Array(fSize),
        nutrient: e.f.nt ? UQ10(e.f.nt) : new Float32Array(fSize),
        toxin: e.f.tx ? UQ100(e.f.tx) : new Float32Array(fSize),
        userLight: e.f.ul ? UQ10(e.f.ul) : new Float32Array(fSize),
        userToxin: e.f.ut ? UQ10(e.f.ut) : new Float32Array(fSize),
      }
    : null;

  return {
    schema: 'primordia-v2',
    savedAt: c.t || Date.now(),
    ui: c.ui || null,
    camera: c.cam
      ? { camX: c.cam.x, camY: c.cam.y, zoom: c.cam.z, options: c.cam.o || null }
      : null,
    history: c.h
      ? {
          cells: c.h.c || [],
          assemblies: c.h.a || [],
          maxBody: c.h.b || [],
          multicellularRatio: c.h.m || [],
        }
      : null,
    engine: {
      version: 1,
      worldW: e.w,
      worldH: e.h,
      config: e.cfg,
      matrix: e.mat,
      tick: e.tk || 0,
      nextLineageId: e.nl || 1,
      maxGeneration: e.mg || 1,
      birthsTotal: e.bt || 0,
      deathsTotal: e.dt || 0,
      count: e.n,
      x: UQ10(e.x),
      y: UQ10(e.y),
      vx: UQ10(e.vx),
      vy: UQ10(e.vy),
      energy: UQ100(e.en),
      age: Float32Array.from(e.ag),
      maxAge: Float32Array.from(e.ma),
      lineage: Int32Array.from(e.ln),
      generation: Int32Array.from(e.gn),
      slot: Uint8Array.from(e.sl),
      gPhoto: UQ100(e.gp),
      gMotile: UQ100(e.gm),
      gShield: UQ100(e.gs),
      gConsume: UQ100(e.gc),
      gAdhesion: UQ100(e.ga),
      gDiffProb: UQ100(e.gd),
      gValence: Uint8Array.from(e.gv),
      gBondLen: UQ100(e.gb),
      gKinBias: UQ100(e.gk),
      gAsym: UQ100(e.gy),
      gBudThresh: e.gu ? UQ100(e.gu) : Float32Array.from({ length: e.n }, () => 3.0),
      gSense: e.ge ? UQ100(e.ge) : Float32Array.from({ length: e.n }, () => 0.5),
      gHueShift: e.gh ? UQ10(e.gh) : null,
      bonds: Int32Array.from(e.bd),
      fields,
    },
  };
}

// Base64URL helpers
function bytesToBase64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gzipBytes(bytes) {
  const cs = new CompressionStream('gzip');
  const writer = cs.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function gunzipBytes(bytes) {
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(buf);
}

export async function encodeShareCode(payload) {
  // Drop redundant light/toxin grids from share link (recomputed smoothly by field pattern),
  // keeping nutrients & user-painted zones + every cell, genome & bond!
  const compact = compactPayload(payload);
  if (compact.e && compact.e.f) {
    delete compact.e.f.lt;
    delete compact.e.f.tx;
  }
  const raw = new TextEncoder().encode(JSON.stringify(compact));
  if (typeof CompressionStream !== 'undefined') {
    const gz = await gzipBytes(raw);
    return 'gz1.' + bytesToBase64Url(gz);
  }
  return 'raw1.' + bytesToBase64Url(raw);
}

export async function decodeShareCode(input) {
  if (!input || typeof input !== 'string') return null;
  let code = input.trim();
  // Accept full URLs containing #save=...
  const hashIdx = code.indexOf('save=');
  if (hashIdx >= 0) {
    code = code.slice(hashIdx + 5).split('&')[0];
  }
  try {
    if (code.startsWith('gz1.')) {
      const gz = base64UrlToBytes(code.slice(4));
      const raw = await gunzipBytes(gz);
      const obj = JSON.parse(new TextDecoder().decode(raw));
      return expandPayload(obj);
    }
    if (code.startsWith('raw1.')) {
      const raw = base64UrlToBytes(code.slice(5));
      const obj = JSON.parse(new TextDecoder().decode(raw));
      return expandPayload(obj);
    }
    // Plain JSON paste
    if (code.startsWith('{')) {
      return expandPayload(JSON.parse(code));
    }
  } catch (_) {
    return null;
  }
  return null;
}

export class MemoryStore {
  constructor() {
    this._dbPromise = null;
    this._saving = false;
    this.lastSavedAt = 0;
  }

  _getDB() {
    if (!this._dbPromise) {
      this._dbPromise = openDB().catch(() => null);
    }
    return this._dbPromise;
  }

  async saveAutosave(payload, summary = {}) {
    if (this._saving) return false;
    this._saving = true;
    const now = Date.now();
    const record = { ...payload, savedAt: now, summary };

    try {
      try {
        localStorage.setItem(
          META_KEY,
          JSON.stringify({
            savedAt: now,
            cells: summary.cells ?? payload.engine?.count ?? 0,
            maxGen: summary.maxGen ?? payload.engine?.maxGeneration ?? 1,
            multiRatio: summary.multiRatio ?? 0,
            largestBody: summary.largestBody ?? 0,
            presetId: payload.engine?.config?.presetId || 'vents',
          })
        );
      } catch (_) {}

      const db = await this._getDB();
      if (db) {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_AUTOSAVE, 'readwrite');
          tx.objectStore(STORE_AUTOSAVE).put(record, AUTOSAVE_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        this.lastSavedAt = now;
        return true;
      }

      try {
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(compactPayload(record)));
        this.lastSavedAt = now;
        return true;
      } catch (_) {
        return false;
      }
    } catch (_) {
      return false;
    } finally {
      this._saving = false;
    }
  }

  async loadAutosave() {
    try {
      const db = await this._getDB();
      if (db) {
        const rec = await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_AUTOSAVE, 'readonly');
          const req = tx.objectStore(STORE_AUTOSAVE).get(AUTOSAVE_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        if (rec) {
          this.lastSavedAt = rec.savedAt || 0;
          return rec;
        }
      }
    } catch (_) {}

    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        const rec = expandPayload(JSON.parse(raw));
        if (rec) {
          this.lastSavedAt = rec.savedAt || 0;
          return rec;
        }
      }
    } catch (_) {}
    return null;
  }

  getAutosaveMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async clearAutosave() {
    this.lastSavedAt = 0;
    try { localStorage.removeItem(META_KEY); } catch (_) {}
    try { localStorage.removeItem(FALLBACK_KEY); } catch (_) {}
    try {
      const db = await this._getDB();
      if (db) {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_AUTOSAVE, 'readwrite');
          tx.objectStore(STORE_AUTOSAVE).delete(AUTOSAVE_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      }
    } catch (_) {}
  }

  // --- Multi-Slot Named Saves ---
  async listSlots() {
    try {
      const db = await this._getDB();
      if (!db) return [];
      const all = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_SLOTS, 'readonly');
        const req = tx.objectStore(STORE_SLOTS).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      return all
        .map((s) => ({
          id: s.id,
          name: s.name,
          savedAt: s.savedAt,
          summary: s.summary || {},
        }))
        .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    } catch (_) {
      return [];
    }
  }

  async saveSlot(name, payload, summary = {}, existingId = null) {
    const db = await this._getDB();
    if (!db) return null;
    const id = existingId || `slot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id,
      name: (name || '未命名世界').trim().slice(0, 32),
      savedAt: Date.now(),
      summary,
      payload,
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SLOTS, 'readwrite');
      tx.objectStore(STORE_SLOTS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return record;
  }

  async loadSlot(id) {
    const db = await this._getDB();
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SLOTS, 'readonly');
      const req = tx.objectStore(STORE_SLOTS).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async deleteSlot(id) {
    const db = await this._getDB();
    if (!db) return false;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SLOTS, 'readwrite');
      tx.objectStore(STORE_SLOTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  }

  serializeToJSON(payload) {
    return JSON.stringify(compactPayload({ ...payload, savedAt: Date.now() }));
  }

  parseFromJSON(text) {
    return expandPayload(JSON.parse(text));
  }
}
