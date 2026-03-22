/* =========================
   DreamVault - utils.js
   Utilidades generales:
   - debounce / throttle
   - ids
   - escapeHTML
   - normalización de texto (sin tildes)
   - fechas (ISO)
   - números seguros
========================= */

(() => {
  "use strict";
  
  const Utils = {
    // ---------- Timing ----------
    debounce(fn, wait = 150) {
      let t = null;
      return function debounced(...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
      };
    },
    
    throttle(fn, limit = 150) {
      let last = 0;
      let trailing = null;
      
      return function throttled(...args) {
        const now = Date.now();
        const remaining = limit - (now - last);
        
        if (remaining <= 0) {
          last = now;
          fn.apply(this, args);
        } else {
          clearTimeout(trailing);
          trailing = setTimeout(() => {
            last = Date.now();
            fn.apply(this, args);
          }, remaining);
        }
      };
    },
    
    // ---------- IDs ----------
    uid(prefix = "dv") {
      return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
    },
    
    // ---------- Strings ----------
    escapeHTML(str) {
      return String(str ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
    },
    
    normalizeText(str) {
      // lower + sin tildes + trim
      return String(str ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .trim();
    },
    
    clampStr(str, max = 120) {
      const s = String(str ?? "");
      return s.length > max ? s.slice(0, max) : s;
    },
    
    // ---------- Numbers ----------
    toNumber(value, { allowEmpty = true } = {}) {
      if (value === "" || value === null || value === undefined) return allowEmpty ? "" : 0;
      const n = Number(value);
      return Number.isFinite(n) ? n : (allowEmpty ? "" : 0);
    },
    
    // ---------- Dates ----------
    isISODate(value) {
      return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
    },
    
    parseISODate(value) {
      // YYYY-MM-DD -> Date o null
      if (!this.isISODate(value)) return null;
      const [y, m, d] = String(value).split("-").map(Number);
      const dt = new Date(y, m - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
      return dt;
    },
    
    formatDateHuman(value) {
      const dt = this.parseISODate(value);
      if (!dt) return "";
      try {
        return dt.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
      } catch {
        return String(value);
      }
    },
    
    daysFromNow(value) {
      const dt = this.parseISODate(value);
      if (!dt) return null;
      const diffMs = dt.getTime() - Date.now();
      return Math.round(diffMs / (1000 * 60 * 60 * 24));
    },
    
    // ---------- Intl helpers ----------
    formatCOP(value) {
      if (value === "" || value === null || value === undefined) return "";
      const n = Number(value);
      if (!Number.isFinite(n)) return "";
      try {
        return new Intl.NumberFormat("es-CO", {
          style: "currency",
          currency: "COP",
          maximumFractionDigits: 0,
        }).format(n);
      } catch {
        return `$ ${Math.round(n).toLocaleString("es-CO")}`;
      }
    },
    
    // ---------- DOM ----------
    qs(sel, root = document) {
      return root.querySelector(sel);
    },
    
    qsa(sel, root = document) {
      return Array.from(root.querySelectorAll(sel));
    },
    
    on(el, evt, fn, opts) {
      if (!el) return;
      el.addEventListener(evt, fn, opts);
    },
    
    // ---------- Storage safe ----------
    storageAvailable() {
      try {
        const k = "__dv_test__";
        localStorage.setItem(k, "1");
        localStorage.removeItem(k);
        return true;
      } catch {
        return false;
      }
    },
  };
  
  window.Utils = Utils;
})();