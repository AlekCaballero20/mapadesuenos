/* =========================
   DreamVault - store.js (v2.0)
   LocalStorage: Dreams + BucketItems + Goals
========================= */

(() => {
  "use strict";

  const LS = {
    DATA:    "dreamvault:data",
    META:    "dreamvault:meta",
    BACKUP:  "dreamvault:backup",
    BUCKET:  "dreamvault:bucket",   // BucketItems
    GOALS:   "dreamvault:goals",    // Goals
    WRAP:    "dreamvault:yearwrap",  // Year Wrap notes
  };

  const getSchemaVersion = () =>
    (window.Models?.constants?.SCHEMA_VERSION) || 1;

  const now = () => Date.now();

  const safeParse = (s, fb) => { try { return JSON.parse(s); } catch { return fb; } };
  const safeStringify = o => { try { return JSON.stringify(o); } catch { return ""; } };
  const isPlainObject = v => v !== null && typeof v === "object" && Object.prototype.toString.call(v) === "[object Object]";
  const uid = () => { try { if (window.crypto?.randomUUID) return "dv_" + window.crypto.randomUUID(); } catch(_){} return "dv_" + Math.random().toString(16).slice(2) + "_" + Date.now().toString(16); };

  const ls = {
    get(k)    { try { return localStorage.getItem(k); }    catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return { ok: true }; } catch(e) { return { ok: false, e }; } },
    remove(k) { try { localStorage.removeItem(k); return { ok: true }; } catch(e) { return { ok: false, e }; } },
  };

  const mem = { data: null, bucket: null, goals: null, wrap: null, meta: null, ok: true, err: null };

  // ---- Dream normalizer (compat) ----
  const normalizeDream = d => (window.Models?.normalize ? window.Models.normalize(d) : normMin(d));
  const normMin = d => isPlainObject(d) ? { id: d.id || uid(), title: d.title || "", ...d } : {};

  // ---- Generic collection helpers ----
  const readCollection = (lsKey, memKey, normalizer) => {
    if (mem[memKey] !== null) return mem[memKey];
    const raw = ls.get(lsKey);
    if (!raw) { mem[memKey] = []; return []; }
    const parsed = safeParse(raw, []);
    const arr = Array.isArray(parsed) ? parsed.map(normalizer).filter(Boolean) : [];
    mem[memKey] = arr;
    return arr;
  };

  const writeCollection = (lsKey, memKey, arr) => {
    mem[memKey] = arr;
    const s = safeStringify(arr);
    if (!s) return { ok: false, err: "stringify failed" };
    const r = ls.set(lsKey, s);
    if (!r.ok) { mem.ok = false; mem.err = r.e; }
    return r;
  };

  const upsertItem = (lsKey, memKey, normalizer, item) => {
    const arr   = readCollection(lsKey, memKey, normalizer);
    const norm  = normalizer(item);
    if (!norm?.id) return { ok: false, err: "No ID" };
    const idx = arr.findIndex(i => i.id === norm.id);
    if (idx >= 0) { arr[idx] = norm; } else { arr.push(norm); }
    return writeCollection(lsKey, memKey, arr);
  };

  const removeItem = (lsKey, memKey, normalizer, id) => {
    const arr = readCollection(lsKey, memKey, normalizer).filter(i => i.id !== id);
    return writeCollection(lsKey, memKey, arr);
  };

  // =====================
  // DREAMS (original API, conservada)
  // =====================
  const Store = {
    storageOk: () => mem.ok,
    lastError:  () => mem.err,

    // --- Read ---
    getAll({ includeArchived = false } = {}) {
      if (mem.data !== null) {
        return includeArchived ? [...mem.data] : mem.data.filter(d => !d.archived);
      }
      const raw = ls.get(LS.DATA);
      if (!raw) { mem.data = []; return []; }
      const parsed = safeParse(raw, { items: [] });
      const items  = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.items) ? parsed.items : []);
      mem.data = items.map(normalizeDream).filter(Boolean);
      return includeArchived ? [...mem.data] : mem.data.filter(d => !d.archived);
    },

    getById(id) {
      return this.getAll({ includeArchived: true }).find(d => d.id === id) || null;
    },

    // --- Write ---
    upsert(dream) {
      const norm = normalizeDream({ ...dream, updatedAt: now() });
      if (!norm.id) return { ok: false, err: "No ID" };
      const arr = this.getAll({ includeArchived: true });
      const idx = arr.findIndex(d => d.id === norm.id);
      if (idx >= 0) arr[idx] = norm; else arr.push(norm);
      mem.data = arr;
      const s = safeStringify({ v: getSchemaVersion(), items: arr, savedAt: now() });
      if (!s) return { ok: false, err: "stringify failed" };
      return ls.set(LS.DATA, s);
    },

    remove(id) {
      const arr = this.getAll({ includeArchived: true }).filter(d => d.id !== id);
      mem.data = arr;
      const s = safeStringify({ v: getSchemaVersion(), items: arr, savedAt: now() });
      return ls.set(LS.DATA, s);
    },

    archive(id, archived = true) {
      const d = this.getById(id);
      if (!d) return { ok: false, err: "No encontrado" };
      return this.upsert({ ...d, archived });
    },

    // --- Export / Import ---
    exportJSON() {
      const dreams  = this.getAll({ includeArchived: true });
      const bucket  = this.getBucketItems();
      const goals   = this.getGoals();
      const wrap    = this.getYearWrap();
      return safeStringify({ v: 2, exportedAt: new Date().toISOString(), dreams, bucket, goals, wrap });
    },

    importJSON(json) {
      const obj = typeof json === "string" ? safeParse(json, null) : json;
      if (!isPlainObject(obj)) return { ok: false, err: "Formato inválido." };
      // Dreams
      if (Array.isArray(obj.dreams)) {
        const arr = obj.dreams.map(normalizeDream).filter(Boolean);
        mem.data = arr;
        ls.set(LS.DATA, safeStringify({ v: getSchemaVersion(), items: arr, savedAt: now() }));
      }
      // BucketItems
      if (Array.isArray(obj.bucket)) {
        const arr = obj.bucket.map(bi => window.Models?.BucketItem?.normalize(bi) || bi).filter(Boolean);
        mem.bucket = arr;
        ls.set(LS.BUCKET, safeStringify(arr));
      }
      // Goals
      if (Array.isArray(obj.goals)) {
        const arr = obj.goals.map(g => window.Models?.Goal?.normalize(g) || g).filter(Boolean);
        mem.goals = arr;
        ls.set(LS.GOALS, safeStringify(arr));
      }
      return { ok: true, count: (obj.dreams?.length || 0) + (obj.bucket?.length || 0) + (obj.goals?.length || 0) };
    },

    // --- onChange ---
    _listeners: [],
    onChange(fn) {
      this._listeners.push(fn);
      return () => { this._listeners = this._listeners.filter(l => l !== fn); };
    },
    _emit(reason = "change") {
      for (const fn of this._listeners) { try { fn({ reason }); } catch(_){} }
    },

    // =====================
    // BUCKET ITEMS (Este Año)
    // =====================
    _normBI: d => window.Models?.BucketItem?.normalize(d) || d,

    getBucketItems({ year = null } = {}) {
      const arr = readCollection(LS.BUCKET, "bucket", this._normBI);
      if (year !== null) return arr.filter(bi => bi.year === year);
      return [...arr];
    },

    getBucketItemById(id) {
      return this.getBucketItems().find(bi => bi.id === id) || null;
    },

    upsertBucketItem(item) {
      const r = upsertItem(LS.BUCKET, "bucket", this._normBI, { ...item, updatedAt: now() });
      if (r.ok) this._emit("bucket");
      return r;
    },

    removeBucketItem(id) {
      const r = removeItem(LS.BUCKET, "bucket", this._normBI, id);
      if (r.ok) this._emit("bucket");
      return r;
    },

    toggleBucketDone(id) {
      const item = this.getBucketItemById(id);
      if (!item) return { ok: false, err: "No encontrado" };
      return this.upsertBucketItem({ ...item, done: !item.done, doneAt: item.done ? null : now() });
    },

    // =====================
    // GOALS (Objetivos)
    // =====================
    _normGoal: d => window.Models?.Goal?.normalize(d) || d,

    getGoals({ includeArchived = false } = {}) {
      const arr = readCollection(LS.GOALS, "goals", this._normGoal);
      return includeArchived ? [...arr] : arr.filter(g => !g.archived);
    },

    getGoalById(id) {
      return this.getGoals({ includeArchived: true }).find(g => g.id === id) || null;
    },

    upsertGoal(goal) {
      const r = upsertItem(LS.GOALS, "goals", this._normGoal, { ...goal, updatedAt: now() });
      if (r.ok) this._emit("goals");
      return r;
    },

    removeGoal(id) {
      const r = removeItem(LS.GOALS, "goals", this._normGoal, id);
      if (r.ok) this._emit("goals");
      return r;
    },

    toggleMilestone(goalId, milestoneId) {
      const goal = this.getGoalById(goalId);
      if (!goal) return { ok: false, err: "Objetivo no encontrado" };
      const milestones = (goal.milestones || []).map(m =>
        m.id === milestoneId ? { ...m, done: !m.done } : m
      );
      // recalculate auto-progress if all milestones based
      const done  = milestones.filter(m => m.done).length;
      const total = milestones.length;
      const progress = total > 0 ? Math.round((done / total) * 100) : goal.progress;
      return this.upsertGoal({ ...goal, milestones, progress });
    },

    archiveGoal(id) {
      const g = this.getGoalById(id);
      if (!g) return { ok: false, err: "No encontrado" };
      return this.upsertGoal({ ...g, archived: true });
    },

    // =====================
    // YEAR WRAP
    // =====================
    getYearWrap(year = new Date().getFullYear()) {
      const raw = ls.get(LS.WRAP);
      const all = safeParse(raw, {});
      return all[String(year)] || { year, note: "", savedAt: null };
    },

    saveYearWrap(year, note) {
      const raw = ls.get(LS.WRAP);
      const all = safeParse(raw, {});
      all[String(year)] = { year, note, savedAt: now() };
      return ls.set(LS.WRAP, safeStringify(all));
    },

    // --- Sync entre pestañas ---
    installStorageSync() {
      window.addEventListener("storage", e => {
        if ([LS.DATA, LS.BUCKET, LS.GOALS].includes(e.key)) {
          if (e.key === LS.DATA)   mem.data   = null;
          if (e.key === LS.BUCKET) mem.bucket = null;
          if (e.key === LS.GOALS)  mem.goals  = null;
          this._emit("external_change");
        }
      });
    },
  };

  // Emitir en upsert/remove de dreams también
  const _origUpsert = Store.upsert.bind(Store);
  Store.upsert = function(d) { const r = _origUpsert(d); if (r.ok) this._emit("dreams"); return r; };
  const _origRemove = Store.remove.bind(Store);
  Store.remove = function(id) { const r = _origRemove(id); if (r.ok) this._emit("dreams"); return r; };

  window.Store = Store;
})();
