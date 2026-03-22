/* =========================
   DreamVault - theme.js (v1.2)
   Tema + preferencia visual (sin “assets”, sin magia rara):
   - Light-only por defecto (porque la UI oscura suele ser excusa para no diseñar bien)
   - Accent configurable (mozart / beethoven / brahms / custom hex)
   - Densidad (comfortable / compact)
   - Reduce motion (respeta prefers-reduced-motion + toggle)
   - Persiste en localStorage
   - Actualiza <meta name="theme-color"> si existe

   Expone:
   window.Theme = { init, get, set, reset, setAccent, setDensity, setMotion }
========================= */

(() => {
  "use strict";

  const LS_KEY = "dreamvault:theme";

  // ---- Defaults (alineado a look “premium claro”) ----
  const DEFAULTS = {
    mode: "light", // reservado; se mantiene light-only por ahora
    accent: "mozart", // mozart | beethoven | brahms | custom
    accentHex: "", // si accent="custom"
    density: "comfortable", // comfortable | compact
    motion: "auto", // auto | reduce | full
  };

  // Accent presets (pueden calzar con tu CSS vars actuales)
  const ACCENTS = {
    mozart: { primary: "#0C41C4", primary2: "#08349a" },
    beethoven: { primary: "#680DBF", primary2: "#4f0991" },
    brahms: { primary: "#CE0071", primary2: "#9f0057" },
  };

  // ---- Utils ----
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

  const clampHex = (hex) => {
    const h = String(hex || "").trim();
    if (!h) return "";
    const m = h.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return "";
    // normalizar a 6 dígitos
    const raw = m[0].toLowerCase();
    if (raw.length === 4) {
      const r = raw[1], g = raw[2], b = raw[3];
      return `#${r}${r}${g}${g}${b}${b}`;
    }
    return raw;
  };

  const getRoot = () => document.documentElement;

  const setVar = (name, value) => {
    if (!name) return;
    getRoot().style.setProperty(name, value);
  };

  const setAttr = (name, value) => {
    if (!name) return;
    if (value === null || value === undefined || value === "") {
      getRoot().removeAttribute(name);
    } else {
      getRoot().setAttribute(name, String(value));
    }
  };

  const prefersReducedMotion = () => {
    try {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  };

  const updateThemeColorMeta = (color) => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && color) meta.setAttribute("content", color);
  };

  const normalizeState = (raw) => {
    const s = { ...DEFAULTS, ...(raw || {}) };

    // light-only (si alguien guardó dark, lo bajamos a light sin drama)
    s.mode = "light";

    s.accent = ["mozart", "beethoven", "brahms", "custom"].includes(s.accent)
      ? s.accent
      : DEFAULTS.accent;

    s.accentHex = clampHex(s.accentHex);

    s.density = ["comfortable", "compact"].includes(s.density)
      ? s.density
      : DEFAULTS.density;

    s.motion = ["auto", "reduce", "full"].includes(s.motion)
      ? s.motion
      : DEFAULTS.motion;

    // si es custom pero no hay hex, vuelve a mozart
    if (s.accent === "custom" && !s.accentHex) {
      s.accent = "mozart";
    }

    return s;
  };

  // ---- Apply ----
  const apply = (state) => {
    const s = normalizeState(state);

    // data-attrs para CSS (sin romper nada si no los usan)
    setAttr("data-theme", s.mode); // "light"
    setAttr("data-density", s.density);

    // motion
    const reduce = s.motion === "reduce" || (s.motion === "auto" && prefersReducedMotion());
    setAttr("data-reduce-motion", reduce ? "1" : "");

    // accent -> variables (compat: --mozart, --mozart2; también --accent y --accent2)
    let accent = ACCENTS[s.accent];
    if (s.accent === "custom") {
      accent = { primary: s.accentHex, primary2: s.accentHex }; // simple: mismo tono
    }
    accent = accent || ACCENTS.mozart;

    // Vars genéricas (recomendadas)
    setVar("--accent", accent.primary);
    setVar("--accent2", accent.primary2);

    // Vars “legacy” (por si tu CSS usa nombres fijos)
    // no sobreescribimos beethoven/brahms reales, solo actualizamos mozart como “primary”
    setVar("--mozart", accent.primary);
    setVar("--mozart2", accent.primary2);

    // Theme-color para mobile UI chrome
    updateThemeColorMeta(accent.primary);

    return s;
  };

  // ---- Storage ----
  const load = () => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return { ...DEFAULTS };
      return normalizeState(safeParse(raw, DEFAULTS));
    } catch {
      return { ...DEFAULTS };
    }
  };

  const save = (state) => {
    try {
      const s = safeStringify(state);
      if (s) localStorage.setItem(LS_KEY, s);
    } catch {
      // si localStorage está bloqueado, simplemente no persistimos
    }
  };

  // ---- Public API ----
  const Theme = {
    _state: { ...DEFAULTS },

    init() {
      this._state = load();
      this._state = apply(this._state);

      // Re-aplicar si cambia prefers-reduced-motion y estamos en auto
      try {
        if (window.matchMedia) {
          const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
          const handler = () => {
            if (this._state.motion === "auto") {
              this._state = apply(this._state);
              save(this._state);
            }
          };
          // addEventListener moderno, fallback viejo
          if (mq.addEventListener) mq.addEventListener("change", handler);
          else if (mq.addListener) mq.addListener(handler);
        }
      } catch {
        // nada
      }
    },

    get() {
      return { ...this._state };
    },

    set(patch = {}) {
      const next = normalizeState({ ...this._state, ...(patch || {}) });
      this._state = apply(next);
      save(this._state);
      return this.get();
    },

    reset() {
      this._state = apply({ ...DEFAULTS });
      save(this._state);
      return this.get();
    },

    setAccent(accent, accentHex = "") {
      const a = String(accent || "").trim();
      if (a === "custom") {
        const hex = clampHex(accentHex);
        return this.set({ accent: "custom", accentHex: hex });
      }
      if (ACCENTS[a]) return this.set({ accent: a, accentHex: "" });
      return this.set({ accent: DEFAULTS.accent, accentHex: "" });
    },

    setDensity(density) {
      return this.set({ density });
    },

    setMotion(motion) {
      return this.set({ motion });
    },
  };

  window.Theme = Theme;

  // Auto-init temprano
  document.addEventListener("DOMContentLoaded", () => {
    try {
      Theme.init();
    } catch (e) {
      console.warn("[DreamVault] theme init error:", e);
    }
  });
})();