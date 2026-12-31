// Persistent Browser Memory, Multi-Slot Saves & Compressed URL Share Codec for Primordia (v4 9-Atomic Engine)

const DB_NAME = 'primordia_memory_v8';
const STORE_AUTOSAVE = 'autosave';
const STORE_SLOTS = 'slots';
const AUTOSAVE_KEY = 'current';
const META_KEY = 'primordia_meta_v8';
const FALLBACK_KEY = 'primordia_fallback_v8';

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
    v: 8,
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
      ft: e.fertilizationsTotal || 0,
      lnch: e.launchesTotal || 0,
      mutt: e.mutationsTotal || 0,
      coopt: e.coopEventsTotal || 0,
      compt: e.competeEventsTotal || 0,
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
      tp: Array.from(e.type),
      gt: Array.from(e.gType),
      ga: Q100(e.gAdhesion),
      gd: Q100(e.gDiffProb),
      gv: Array.from(e.gValence),
      gb: Q100(e.gBondLen),
      gk: Q100(e.gKinBias),
      gy: Q100(e.gAsym),
      gu: Array.from(e.gBudSize),
      rm: e.gReproMode ? Array.from(e.gReproMode) : null,
      gbk: e.gBondKind ? Array.from(e.gBondKind) : null,
      ge: Q100(e.gSense),
      gh: Q10(e.gHueShift),
      eg: e.eggTimer ? Array.from(e.eggTimer) : null,
      gm: e.isGamete ? Array.from(e.isGamete) : null,
      sg: Q100(e.gSynGain),
      sm: Q100(e.gSynMem),
      st: Q100(e.gSynTurn),
      sb: Q100(e.gSynBias),
      lr: e.gLearnRate ? Q100(e.gLearnRate) : null,
      mm: Q100(e.mem),
      pi: e.pi ? Array.from(e.pi) : null,
      um: Array.from(e.umb),
      lc: e.lch ? Array.from(e.lch) : null,
      bd: Array.from(e.bonds),
      bk: e.bondKinds ? Array.from(e.bondKinds) : null,
      bc: e.bondCharges ? Q100(e.bondCharges) : null,
      f: fObj,
    },
  };
}

export function expandPayload(c) {
  if (!c || c.v !== 8 || !c.e) return null;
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
    schema: 'primordia-v8',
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
      version: 8,
      worldW: e.w,
      worldH: e.h,
      config: e.cfg,
      matrix: e.mat,
      tick: e.tk || 0,
      nextLineageId: e.nl || 1,
      maxGeneration: e.mg || 1,
      birthsTotal: e.bt || 0,
      deathsTotal: e.dt || 0,
      fertilizationsTotal: e.ft || 0,
      launchesTotal: e.lnch || 0,
      mutationsTotal: e.mutt || 0,
      coopEventsTotal: e.coopt || 0,
      competeEventsTotal: e.compt || 0,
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
      type: Uint8Array.from(e.tp),
      gType: Uint8Array.from(e.gt),
      gAdhesion: UQ100(e.ga),
      gDiffProb: UQ100(e.gd),
      gValence: Uint8Array.from(e.gv),
      gBondLen: UQ100(e.gb),
      gKinBias: UQ100(e.gk),
      gAsym: UQ100(e.gy),
      gBudSize: Uint8Array.from(e.gu),
      gReproMode: e.rm ? Uint8Array.from(e.rm) : new Uint8Array(e.n),
      gBondKind: e.gbk ? Uint8Array.from(e.gbk) : new Uint8Array(e.n),
      gSense: UQ100(e.ge),
      gHueShift: UQ10(e.gh),
      eggTimer: e.eg ? Uint16Array.from(e.eg) : new Uint16Array(e.n),
      isGamete: e.gm ? Uint8Array.from(e.gm) : new Uint8Array(e.n),
      gSynGain: UQ100(e.sg),
      gSynMem: UQ100(e.sm),
      gSynTurn: UQ100(e.st),
      gSynBias: UQ100(e.sb),
      gLearnRate: e.lr ? UQ100(e.lr) : Float32Array.from({ length: e.n }, () => 0.16),
      mem: UQ100(e.mm),
      pi: e.pi ? Int32Array.from(e.pi) : new Int32Array(e.n),
      umb: Int32Array.from(e.um),
      lch: e.lc ? Int32Array.from(e.lc) : Int32Array.from({ length: e.n }, () => -1),
      bonds: Int32Array.from(e.bd),
      bondKinds: e.bk ? Uint8Array.from(e.bk) : null,
      bondCharges: e.bc ? UQ100(e.bc) : null,
      fields,
    },
  };
}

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
  const compact = compactPayload(payload);
  const raw = new TextEncoder().encode(JSON.stringify(compact));
  if (typeof CompressionStream !== 'undefined') {
    const gz = await gzipBytes(raw);
    return 'gz8.' + bytesToBase64Url(gz);
  }
  return 'raw8.' + bytesToBase64Url(raw);
}

export async function decodeShareCode(input) {
  if (!input || typeof input !== 'string') return null;
  let code = input.trim();
  const hashIdx = code.indexOf('save=');
  if (hashIdx >= 0) {
    code = code.slice(hashIdx + 5).split('&')[0];
  }
  try {
    if (code.startsWith('gz8.')) {
      const gz = base64UrlToBytes(code.slice(4));
      const raw = await gunzipBytes(gz);
      return expandPayload(JSON.parse(new TextDecoder().decode(raw)));
    }
    if (code.startsWith('raw8.')) {
      const raw = base64UrlToBytes(code.slice(5));
      return expandPayload(JSON.parse(new TextDecoder().decode(raw)));
    }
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
        if (rec && rec.engine?.version === 8) {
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
