/* =========================
   DreamVault - filters.js (v1.4)
   - apply(dreams, options)
   - search / filters / sort

   Mejoras:
   - Búsqueda con tokens (multi-palabra) y matching "AND" razonable
   - Normalización robusta (diacríticos con fallback seguro)
   - Opciones extra sin romper compatibilidad:
       includeArchived, bucket, onlyDone, onlyActive, minCost, maxCost, hasDate
   - Sorters más consistentes: estabilidad por updatedAt + id
   - "smart" mejorado: activos primero, prioridad, bucket, fecha, recencia
========================= */

(() => {
  "use strict";
  
  // ---------- Helpers ----------
  const stripDiacritics = (s) => {
    // Algunos navegadores viejos pueden no soportar \p{Diacritic}.
    // Hacemos fallback con rango unicode común.
    try {
      return s.normalize("NFD").replace(/\p{Diacritic}/gu, "");
    } catch {
      return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
  };
  
  const norm = (s) =>
    stripDiacritics(String(s ?? "").toLowerCase())
    .replace(/\s+/g, " ")
    .trim();
  
  const tokenize = (q) => {
    const n = norm(q);
    if (!n) return [];
    // tokens por espacios, quitando basura
    return n.split(" ").map((t) => t.trim()).filter(Boolean);
  };
  
  const safeNum = (v) => {
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  
  const stableTiebreak = (a, b) => {
    // Empates: más reciente y luego id (para no brincar en UI)
    const au = a?.updatedAt || 0;
    const bu = b?.updatedAt || 0;
    if (bu !== au) return bu - au;
    const ai = String(a?.id || "");
    const bi = String(b?.id || "");
    return ai.localeCompare(bi);
  };
  
  // pesos
  const PRIORITY_WEIGHT = { alta: 3, media: 2, baja: 1 };
  const STATUS_WEIGHT = { idea: 1, planeando: 2, progreso: 3, listo: 4 };
  const BUCKET_WEIGHT = { hoy: 4, corto: 3, mediano: 2, largo: 1, "algun-dia": 0 };
  
  // ---------- Sorters ----------
  const sorters = {
    updated: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || stableTiebreak(a, b),
    
    created: (a, b) => (b.createdAt || 0) - (a.createdAt || 0) || stableTiebreak(a, b),
    
    priority: (a, b) => {
      const pa = PRIORITY_WEIGHT[a.priority] || 0;
      const pb = PRIORITY_WEIGHT[b.priority] || 0;
      if (pb !== pa) return pb - pa;
      return stableTiebreak(a, b);
    },
    
    status: (a, b) => {
      const sa = STATUS_WEIGHT[a.status] || 0;
      const sb = STATUS_WEIGHT[b.status] || 0;
      if (sb !== sa) return sb - sa;
      return stableTiebreak(a, b);
    },
    
    bucket: (a, b) => {
      const ba = BUCKET_WEIGHT[a.bucket] ?? -1;
      const bb = BUCKET_WEIGHT[b.bucket] ?? -1;
      if (bb !== ba) return bb - ba;
      return stableTiebreak(a, b);
    },
    
    targetDate: (a, b) => {
      // Fechas vacías al final; las demás asc por YYYY-MM-DD
      const da = a.targetDate || "";
      const db = b.targetDate || "";
      if (!da && db) return 1;
      if (da && !db) return -1;
      if (da && db && da !== db) return da.localeCompare(db);
      return stableTiebreak(a, b);
    },
    
    cost: (a, b) => {
      // vacíos al final, asc por costo
      const ca = safeNum(a.cost);
      const cb = safeNum(b.cost);
      if (ca === null && cb !== null) return 1;
      if (ca !== null && cb === null) return -1;
      if (ca !== null && cb !== null && ca !== cb) return ca - cb;
      return stableTiebreak(a, b);
    },
    
    smart: (a, b) => {
      // Orden diario:
      // 1) activos antes que listos
      // 2) prioridad alta primero
      // 3) bucket cercano (hoy/corto primero)
      // 4) fecha objetivo más próxima (si hay)
      // 5) recencia
      const adone = a.status === "listo" ? 1 : 0;
      const bdone = b.status === "listo" ? 1 : 0;
      if (adone !== bdone) return adone - bdone;
      
      const pa = PRIORITY_WEIGHT[a.priority] || 0;
      const pb = PRIORITY_WEIGHT[b.priority] || 0;
      if (pb !== pa) return pb - pa;
      
      const ba = BUCKET_WEIGHT[a.bucket] ?? -1;
      const bb = BUCKET_WEIGHT[b.bucket] ?? -1;
      if (bb !== ba) return bb - ba;
      
      const da = a.targetDate || "";
      const db = b.targetDate || "";
      if (da && db && da !== db) return da.localeCompare(db);
      if (da && !db) return -1;
      if (!da && db) return 1;
      
      return stableTiebreak(a, b);
    },
  };
  
  // ---------- Search ----------
  const buildSearchHaystack = (d) => {
    // Campos + enums como texto
    const title = norm(d.title);
    const notes = norm(d.notes);
    const mood = norm(d.mood);
    
    const type = norm(d.type);
    const status = norm(d.status);
    const priority = norm(d.priority);
    const bucket = norm(d.bucket);
    
    const cost = d.cost !== "" && d.cost !== null && d.cost !== undefined ? String(d.cost) : "";
    const date = d.targetDate ? String(d.targetDate) : "";
    
    // Una sola string para búsqueda rápida
    return [title, notes, mood, type, status, priority, bucket, cost, date].filter(Boolean).join(" • ");
  };
  
  const matchesTokens = (haystack, tokens) => {
    // AND: todos los tokens deben estar presentes
    for (const t of tokens) {
      if (!haystack.includes(t)) return false;
    }
    return true;
  };
  
  // ---------- Public API ----------
  const Filters = {
    apply(dreams, options = {}) {
      const arr = Array.isArray(dreams) ? dreams.slice() : [];
      
      const tokens = tokenize(options.query || "");
      const type = options.type || "";
      const status = options.status || "";
      const priority = options.priority || "";
      const bucket = options.bucket || "";
      
      const sortBy = options.sortBy || "updated";
      
      // Extras (compatibles: si no los pasas, no afectan)
      const includeArchived = Boolean(options.includeArchived);
      const onlyDone = Boolean(options.onlyDone);
      const onlyActive = Boolean(options.onlyActive);
      const hasDate = options.hasDate === true ? true : options.hasDate === false ? false : null;
      
      const minCost = safeNum(options.minCost);
      const maxCost = safeNum(options.maxCost);
      
      // Base
      let out = arr.filter(Boolean);
      
      if (!includeArchived) out = out.filter((d) => !d.archived);
      
      // Filtros directos
      if (type) out = out.filter((d) => d.type === type);
      if (status) out = out.filter((d) => d.status === status);
      if (priority) out = out.filter((d) => d.priority === priority);
      if (bucket) out = out.filter((d) => d.bucket === bucket);
      
      if (onlyDone) out = out.filter((d) => d.status === "listo");
      if (onlyActive) out = out.filter((d) => d.status !== "listo");
      
      if (hasDate === true) out = out.filter((d) => !!d.targetDate);
      if (hasDate === false) out = out.filter((d) => !d.targetDate);
      
      if (minCost !== null) out = out.filter((d) => {
        const c = safeNum(d.cost);
        return c !== null && c >= minCost;
      });
      
      if (maxCost !== null) out = out.filter((d) => {
        const c = safeNum(d.cost);
        return c !== null && c <= maxCost;
      });
      
      // Búsqueda por tokens
      if (tokens.length) {
        out = out.filter((d) => {
          const hay = buildSearchHaystack(d);
          return matchesTokens(hay, tokens);
        });
      }
      
      // Sort
      const sorter = sorters[sortBy] || sorters.updated;
      out.sort(sorter);
      
      return out;
    },
    
    // Vistas rápidas (igual que antes, pero más consistentes)
    quickView(dreams, name) {
      const arr = Array.isArray(dreams) ? dreams.slice() : [];
      const base = arr.filter((d) => d && !d.archived);
      
      if (name === "sinFecha") return base.filter((d) => !d.targetDate);
      
      if (name === "top3") {
        const sorted = base.slice().sort(sorters.smart);
        return sorted.slice(0, 3);
      }
      
      if (name === "listos") return base.filter((d) => d.status === "listo").sort(sorters.updated);
      
      if (name === "activos") return base.filter((d) => d.status !== "listo").sort(sorters.smart);
      
      return base.sort(sorters.updated);
    },
    
    // Exponer sorters y weights por si analytics los usa
    sorters,
    weights: {
      PRIORITY_WEIGHT,
      STATUS_WEIGHT,
      BUCKET_WEIGHT,
    },
  };
  
  window.Filters = Filters;
})();