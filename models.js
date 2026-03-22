/* =========================
   DreamVault - models.js (v2.0)
   Modelos: Dream + BucketItem + Goal
========================= */

(() => {
  "use strict";

  const SCHEMA_VERSION = 1;

  // --- Dream (existente) ---
  const TYPES     = ["viajar","comprar","experiencia","proyecto","salud","hogar","otro"];
  const PRIORITIES = ["alta","media","baja"];
  const STATUS    = ["idea","planeando","progreso","listo"];
  const BUCKETS   = ["hoy","corto","mediano","largo","algun-dia"];

  // --- BucketItem (nuevo) ---
  const BI_CATEGORIES = ["concierto","viaje","festival","show","restaurante","pelicula","deporte","otro"];
  const WHO_OPTIONS   = ["ambos","alek","cata"];

  // --- Goal (nuevo) ---
  const HORIZONS  = ["6m","1y","3y","5y"];

  const LIMITS = { titleMax: 80, notesMax: 600, moodMax: 20 };

  const now = () => Date.now();
  const isPlainObject = v => v !== null && typeof v === "object" && Object.prototype.toString.call(v) === "[object Object]";
  const toStr  = v  => (v === null || v === undefined ? "" : String(v));
  const trim   = v  => toStr(v).trim();
  const clamp  = (s, max) => (s.length > max ? s.slice(0, max) : s);
  const enumOr = (val, allowed, fb) => { const v = trim(val); return v && allowed.includes(v) ? v : fb; };

  const isISODate = v => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    const [y, m, d] = v.split("-").map(Number);
    if (m < 1 || m > 12) return false;
    const max = new Date(y, m, 0).getDate();
    return d >= 1 && d <= max;
  };

  const safeNumber = v => {
    if (v === "" || v === null || v === undefined) return "";
    if (typeof v === "number") return Number.isFinite(v) ? v : "";
    const raw = trim(v);
    if (!raw) return "";
    let s = raw.replace(/[^\d.,-]/g, "");
    const hasComma = s.includes(","), hasDot = s.includes(".");
    if (hasComma && hasDot) {
      const dec = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
      const dp  = s.slice(dec + 1);
      s = /^\d{1,2}$/.test(dp) ? s.slice(0, dec).replace(/[.,]/g, "") + "." + dp : s.replace(/[.,]/g, "");
    } else if (hasComma) {
      const parts = s.split(","); const last = parts[parts.length - 1];
      s = /^\d{1,2}$/.test(last) && parts.length > 1 ? parts.slice(0,-1).join("") + "." + last : s.replace(/,/g,"");
    } else if (hasDot) {
      const parts = s.split("."); const last = parts[parts.length - 1];
      s = /^\d{1,2}$/.test(last) && parts.length > 1 ? parts.slice(0,-1).join("") + "." + last : s.replace(/\./g,"");
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : "";
  };

  const safeTimestamp = v => {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return now();
    return n < 2e12 ? n * 1000 : n;
  };

  const uid = (prefix = "dv") => {
    try { if (window.crypto?.randomUUID) return `${prefix}_` + window.crypto.randomUUID(); } catch (_) {}
    return `${prefix}_` + Math.random().toString(16).slice(2) + "_" + Date.now().toString(16);
  };

  // =====================
  // Dream model (v1, sin cambios estructurales)
  // =====================
  const Dream = {
    createDefault() {
      const ts = now();
      return { schemaVersion: SCHEMA_VERSION, id: "", title: "", type: "viajar", priority: "media",
               status: "idea", bucket: "hoy", cost: "", targetDate: "", notes: "", mood: "",
               archived: false, createdAt: ts, updatedAt: ts };
    },
    validate(input) {
      const obj = isPlainObject(input) ? input : {};
      const title = trim(obj.title);
      if (!title) return { ok: false, error: "Ponle un título." };
      if (title.length > LIMITS.titleMax) return { ok: false, error: `Título muy largo (máx ${LIMITS.titleMax}).` };
      if (trim(obj.type) && !TYPES.includes(trim(obj.type))) return { ok: false, error: "Tipo inválido." };
      if (trim(obj.priority) && !PRIORITIES.includes(trim(obj.priority))) return { ok: false, error: "Prioridad inválida." };
      if (trim(obj.status) && !STATUS.includes(trim(obj.status))) return { ok: false, error: "Estado inválido." };
      if (trim(obj.bucket) && !BUCKETS.includes(trim(obj.bucket))) return { ok: false, error: "Horizonte inválido." };
      const cost = obj.cost;
      if (cost !== "" && cost !== null && cost !== undefined) {
        const n = safeNumber(cost);
        if (n === "") return { ok: false, error: "Costo inválido." };
        if (n < 0)   return { ok: false, error: "Costo no puede ser negativo." };
      }
      const targetDate = trim(obj.targetDate);
      if (targetDate && !isISODate(targetDate)) return { ok: false, error: "Fecha inválida (YYYY-MM-DD)." };
      if (trim(obj.notes).length > LIMITS.notesMax) return { ok: false, error: `Notas muy largas.` };
      return { ok: true };
    },
    normalize(input) {
      const base = this.createDefault();
      const src  = isPlainObject(input) ? { ...input } : {};
      const out  = { ...base, ...src };
      out.schemaVersion = SCHEMA_VERSION;
      out.id       = trim(out.id) || uid("dv");
      out.title    = clamp(trim(out.title), LIMITS.titleMax);
      out.notes    = clamp(trim(out.notes), LIMITS.notesMax);
      out.mood     = clamp(trim(out.mood), LIMITS.moodMax);
      out.type     = enumOr(out.type, TYPES, base.type);
      out.priority = enumOr(out.priority, PRIORITIES, base.priority);
      out.status   = enumOr(out.status, STATUS, base.status);
      out.bucket   = enumOr(out.bucket, BUCKETS, base.bucket);
      out.cost     = safeNumber(out.cost);
      out.targetDate = trim(out.targetDate);
      if (out.targetDate && !isISODate(out.targetDate)) out.targetDate = "";
      out.archived   = Boolean(out.archived);
      out.createdAt  = safeTimestamp(out.createdAt);
      out.updatedAt  = safeTimestamp(out.updatedAt);
      if (out.updatedAt < out.createdAt) out.updatedAt = out.createdAt;
      return out;
    },
    _migrateDreamIfNeeded(input) {
      if (!isPlainObject(input)) return input;
      return { ...input, schemaVersion: SCHEMA_VERSION };
    },
  };

  // =====================
  // BucketItem model (nuevo)
  // =====================
  const BucketItem = {
    createDefault() {
      const ts = now();
      return { id: "", title: "", category: "otro", emoji: "", who: "ambos",
               targetDate: "", month: 0, done: false, doneAt: null,
               priority: "media", notes: "", year: new Date().getFullYear(),
               createdAt: ts, updatedAt: ts };
    },
    validate(input) {
      const obj = isPlainObject(input) ? input : {};
      const title = trim(obj.title);
      if (!title) return { ok: false, error: "Escribe un título para este plan." };
      if (title.length > LIMITS.titleMax) return { ok: false, error: `Título muy largo.` };
      return { ok: true };
    },
    normalize(input) {
      const base = this.createDefault();
      const src  = isPlainObject(input) ? { ...input } : {};
      const out  = { ...base, ...src };
      out.id       = trim(out.id) || uid("bi");
      out.title    = clamp(trim(out.title), LIMITS.titleMax);
      out.notes    = clamp(trim(out.notes), LIMITS.notesMax);
      out.emoji    = clamp(trim(out.emoji), 8);
      out.category = enumOr(out.category, BI_CATEGORIES, "otro");
      out.who      = enumOr(out.who, WHO_OPTIONS, "ambos");
      out.priority = enumOr(out.priority, PRIORITIES, "media");
      out.done     = Boolean(out.done);
      out.doneAt   = out.done && out.doneAt ? Number(out.doneAt) : (out.done ? now() : null);
      out.year     = Number(out.year) || new Date().getFullYear();
      out.targetDate = trim(out.targetDate);
      if (out.targetDate && !isISODate(out.targetDate)) out.targetDate = "";
      // month: derive from targetDate if set, else keep stored value
      if (out.targetDate) {
        out.month = parseInt(out.targetDate.split("-")[1], 10);
      } else {
        out.month = Number(out.month) >= 1 && Number(out.month) <= 12 ? Number(out.month) : 0;
      }
      out.createdAt = safeTimestamp(out.createdAt);
      out.updatedAt = safeTimestamp(out.updatedAt);
      return out;
    },
  };

  // =====================
  // Goal model (nuevo)
  // =====================
  const Goal = {
    createDefault() {
      const ts = now();
      return { id: "", title: "", horizon: "1y", progress: 0,
               milestones: [], who: "ambos", notes: "",
               archived: false, createdAt: ts, updatedAt: ts };
    },
    validate(input) {
      const obj = isPlainObject(input) ? input : {};
      const title = trim(obj.title);
      if (!title) return { ok: false, error: "Escribe un nombre para el objetivo." };
      if (title.length > LIMITS.titleMax) return { ok: false, error: "Título muy largo." };
      const p = Number(obj.progress);
      if (obj.progress !== undefined && obj.progress !== "" && (!Number.isFinite(p) || p < 0 || p > 100))
        return { ok: false, error: "Progreso debe ser entre 0 y 100." };
      return { ok: true };
    },
    normalize(input) {
      const base = this.createDefault();
      const src  = isPlainObject(input) ? { ...input } : {};
      const out  = { ...base, ...src };
      out.id       = trim(out.id) || uid("goal");
      out.title    = clamp(trim(out.title), LIMITS.titleMax);
      out.notes    = clamp(trim(out.notes), LIMITS.notesMax);
      out.horizon  = enumOr(out.horizon, HORIZONS, "1y");
      out.who      = enumOr(out.who, WHO_OPTIONS, "ambos");
      // progress: puede ser auto (basado en milestones) si hay hitos
      const milestones = Array.isArray(out.milestones) ? out.milestones : [];
      out.milestones = milestones.map(m => ({
        id:   trim(m.id) || uid("ms"),
        text: clamp(trim(m.text), 120),
        done: Boolean(m.done),
      })).filter(m => m.text);
      // Si hay milestones, el progreso se puede calcular auto o dejar manual
      const p = Number(out.progress);
      out.progress = Number.isFinite(p) ? Math.max(0, Math.min(100, Math.round(p))) : 0;
      out.archived  = Boolean(out.archived);
      out.createdAt = safeTimestamp(out.createdAt);
      out.updatedAt = safeTimestamp(out.updatedAt);
      return out;
    },
    // Calcula progreso basado en milestones (si existen)
    computedProgress(goal) {
      if (!goal || !Array.isArray(goal.milestones) || goal.milestones.length === 0) return goal?.progress ?? 0;
      const done  = goal.milestones.filter(m => m.done).length;
      const total = goal.milestones.length;
      return Math.round((done / total) * 100);
    },
  };

  // =====================
  // Compat: exponer como window.Models (el app.js existente usa window.Models.normalize etc.)
  // =====================
  const Models = {
    constants: { SCHEMA_VERSION, TYPES, PRIORITIES, STATUS, BUCKETS, LIMITS,
                 BI_CATEGORIES, WHO_OPTIONS, HORIZONS },
    // Dream legacy API
    createDefault: () => Dream.createDefault(),
    validate:      (d) => Dream.validate(d),
    normalize:     (d) => Dream.normalize(d),
    _migrateDreamIfNeeded: (d) => Dream._migrateDreamIfNeeded(d),
    // Submodelos
    Dream,
    BucketItem,
    Goal,
  };

  window.Models = Models;
})();
