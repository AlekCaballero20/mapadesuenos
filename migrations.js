/* =========================
   DreamVault - migrations.js (v1.3)
   Migraciones de datos LocalStorage
   - Detecta versión actual
   - Migra dataset completo cuando cambia el schema
   - Se apoya en Models (normalize) y Store (wrappers) si existen
   - Robustez: try/catch localStorage, stringify/parse, no revienta la app

   Convención:
   - Meta key: dreamvault:meta
   - Data key: dreamvault:data
========================= */

(() => {
  "use strict";
  
  const LS_KEYS = {
    DATA: "dreamvault:data",
    META: "dreamvault:meta",
  };
  
  // Fallback si Models no existe aún
  const FALLBACK_LATEST_VERSION = 1;
  
  // =========================
  // Helpers internos
  // =========================
  const now = () => Date.now();
  
  const safeParse = (s, fallback) => {
    try {
      return JSON.parse(s);
    } catch {
      return fallback;
    }
  };
  
  const safeStringify = (obj) => {
    try {
      return JSON.stringify(obj);
    } catch {
      return "";
    }
  };
  
  const isPlainObject = (v) =>
    v !== null && typeof v === "object" && Object.prototype.toString.call(v) === "[object Object]";
  
  // localStorage seguro
  const ls = {
    ok: true,
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch (_) {
        this.ok = false;
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
        return { ok: true };
      } catch (err) {
        this.ok = false;
        return { ok: false, err };
      }
    },
  };
  
  const readMeta = () => {
    const s = ls.get(LS_KEYS.META);
    return s ? safeParse(s, null) : null;
  };
  
  const writeMeta = (meta) => {
    const s = safeStringify(meta);
    if (!s) return { ok: false, err: "No se pudo serializar META." };
    return ls.set(LS_KEYS.META, s);
  };
  
  const readData = () => {
    const s = ls.get(LS_KEYS.DATA);
    return s ? safeParse(s, null) : null;
  };
  
  const writeData = (data) => {
    const s = safeStringify(data);
    if (!s) return { ok: false, err: "No se pudo serializar DATA." };
    return ls.set(LS_KEYS.DATA, s);
  };
  
  // =========================
  // Normalización de dataset
  // =========================
  const normalizeDreamMin = (d, schemaVersion) => {
    const nd = isPlainObject(d) ? { ...d } : {};
    
    nd.schemaVersion = schemaVersion;
    
    nd.id = nd.id ? String(nd.id) : "";
    nd.title = nd.title ? String(nd.title) : "";
    
    nd.type = nd.type || "otro";
    nd.priority = nd.priority || "media";
    nd.status = nd.status || "idea";
    nd.bucket = nd.bucket || "hoy";
    
    nd.notes = nd.notes ? String(nd.notes) : "";
    nd.mood = nd.mood ? String(nd.mood) : "";
    
    if (nd.cost === null || nd.cost === undefined || nd.cost === "") nd.cost = "";
    else {
      const n = Number(nd.cost);
      nd.cost = Number.isFinite(n) ? n : "";
    }
    
    nd.targetDate = nd.targetDate ? String(nd.targetDate) : "";
    
    nd.archived = Boolean(nd.archived);
    
    nd.createdAt = Number(nd.createdAt) || now();
    nd.updatedAt = Number(nd.updatedAt) || now();
    
    // consistencia
    if (nd.updatedAt < nd.createdAt) nd.updatedAt = nd.createdAt;
    
    return nd;
  };
  
  const normalizeDataset = (data, schemaVersion) => {
    const Models = window.Models;
    const out = isPlainObject(data) ? { ...data } : { dreams: [] };
    
    if (!Array.isArray(out.dreams)) out.dreams = [];
    
    out.dreams = out.dreams
      .filter(Boolean)
      .map((d) => {
        if (Models && typeof Models.normalize === "function") {
          // Models.normalize ya fuerza schemaVersion al actual, pero le pasamos schemaVersion por coherencia
          return Models.normalize({ ...d, schemaVersion });
        }
        return normalizeDreamMin(d, schemaVersion);
      });
    
    return out;
  };
  
  // =========================
  // Migraciones reales
  // =========================
  const MIGRATIONS = {
    // v0 -> v1: para datos viejos sin schemaVersion, o campos legacy
    v0_to_v1(data) {
      const out = isPlainObject(data) ? { ...data } : { dreams: [] };
      if (!Array.isArray(out.dreams)) out.dreams = [];
      
      out.dreams = out.dreams.filter(Boolean).map((d) => {
        const nd = isPlainObject(d) ? { ...d } : {};
        
        // Campos legacy conocidos
        if (nd.tag && !nd.mood) nd.mood = nd.tag;
        if (nd.horizon && !nd.bucket) nd.bucket = nd.horizon;
        
        // status legacy boolean
        if (nd.done === true && !nd.status) nd.status = "listo";
        
        // Si bucket venía con nombres alternos
        if (nd.bucket === "algundia") nd.bucket = "algun-dia";
        
        // defaults + timestamps
        nd.schemaVersion = 1;
        if (!nd.type) nd.type = "otro";
        if (!nd.priority) nd.priority = "media";
        if (!nd.status) nd.status = "idea";
        if (!nd.bucket) nd.bucket = "hoy";
        nd.archived = Boolean(nd.archived);
        
        nd.createdAt = Number(nd.createdAt) || now();
        nd.updatedAt = Number(nd.updatedAt) || now();
        if (nd.updatedAt < nd.createdAt) nd.updatedAt = nd.createdAt;
        
        return nd;
      });
      
      return normalizeDataset(out, 1);
    },
  };
  
  // Dispatcher: vN -> vN+1 en cadena
  const migrateDataset = (data, fromVersion, toVersion) => {
    let v = Number(fromVersion) || 0;
    let out = isPlainObject(data) ? { ...data } : { dreams: [] };
    if (!Array.isArray(out.dreams)) out.dreams = [];
    
    while (v < toVersion) {
      const stepFrom = v;
      const stepTo = v + 1;
      
      const fn = MIGRATIONS[`v${stepFrom}_to_v${stepTo}`];
      
      if (typeof fn !== "function") {
        // No hay migración: normalizamos y seguimos (mejor que explotar)
        console.warn(
          `[DreamVault] No hay migración definida v${stepFrom}→v${stepTo}. Aplicando normalización.`
        );
        out = normalizeDataset(out, stepTo);
      } else {
        out = fn(out);
      }
      
      v = stepTo;
    }
    
    return out;
  };
  
  // =========================
  // Runner
  // =========================
  const Migrations = {
    getLatestVersion() {
      const v = window.Models?.constants?.SCHEMA_VERSION;
      return Number(v) || FALLBACK_LATEST_VERSION;
    },
    
    getCurrentVersion() {
      const meta = readMeta();
      const v = Number(meta?.version);
      return Number.isFinite(v) ? v : 0;
    },
    
    run({ quiet = true } = {}) {
      // Probe localStorage
      ls.get("__dv_probe__");
      if (!ls.ok) return { ok: false, error: "LocalStorage no disponible." };
      
      const latest = this.getLatestVersion();
      const current = this.getCurrentVersion();
      
      if (current >= latest) {
        return { ok: true, migrated: false, from: current, to: latest };
      }
      
      const data = readData() || { dreams: [] };
      const migratedData = migrateDataset(data, current, latest);
      
      const wrData = writeData(migratedData);
      if (!wrData.ok) {
        return { ok: false, error: "No se pudo escribir DATA en localStorage.", details: String(wrData.err) };
      }
      
      const meta = readMeta() || {};
      meta.version = latest;
      meta.updatedAt = now();
      if (!meta.createdAt) meta.createdAt = now();
      
      const wrMeta = writeMeta(meta);
      if (!wrMeta.ok) {
        return { ok: false, error: "No se pudo escribir META en localStorage.", details: String(wrMeta.err) };
      }
      
      // Si Store existe, refrescamos sus caches/memoria.
      // Ojo: NO llamamos Store.init() a ciegas si ya inicializó y la UI está corriendo;
      // pero si la app usa init al cargar, no pasa nada. Igual, lo hacemos “suave”.
      try {
        if (window.Store) {
          // si existe un hook de health o refresh en el futuro, aquí cae
          if (typeof window.Store._emit === "function") {
            window.Store._emit("migrate", { from: current, to: latest });
          }
        }
      } catch (_) {}
      
      if (!quiet) {
        console.log(`[DreamVault] Migración aplicada v${current} → v${latest} ✅`);
      }
      
      return { ok: true, migrated: true, from: current, to: latest };
    },
  };
  
  window.Migrations = Migrations;
  
  // Ejecutar temprano para que el resto del app cargue ya migrado
  document.addEventListener("DOMContentLoaded", () => {
    try {
      const res = Migrations.run({ quiet: true });
      if (res?.migrated) {
        console.log(`[DreamVault] Migración aplicada v${res.from} → v${res.to} ✅`);
      }
    } catch (err) {
      console.warn("[DreamVault] Error corriendo migraciones:", err);
    }
  });
})();