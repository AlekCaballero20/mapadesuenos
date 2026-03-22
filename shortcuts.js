/* =========================
   DreamVault - shortcuts.js (v1.3)
   Atajos de teclado + accesibilidad:
   - / enfoca búsqueda (y abre filtros)
   - n nuevo sueño
   - f abrir/cerrar filtros
   - b/l/t cambiar vista
   - esc cerrar sheet/filtros
   - enter/space en card abre editor
   - d toggle listo (si card enfocada)
   - a archivar (si card enfocada)
   - ? muestra mini ayuda (si existe #shortcutsHelp / si no, console)

   Mejoras:
   - No se duplican listeners si se carga 2 veces
   - Ignora cuando estás escribiendo (input/textarea/select/contenteditable)
   - Respeta teclas modificadoras (ctrl/cmd/alt) salvo Esc
   - Usa App siempre que exista, con fallbacks limpios
   - Manejo seguro de CSS.escape (fallback)
========================= */

(() => {
  "use strict";

  // Evitar doble init si el script se incluye dos veces por error humano (clásico)
  if (window.Shortcuts && window.Shortcuts.__installed) return;

  const cssEscape = (v) => {
    const s = String(v ?? "");
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(s);
    // fallback básico
    return s.replace(/["\\]/g, "\\$&").replace(/\s/g, "\\ ");
  };

  const isTypingTarget = (el) => {
    if (!el) return false;
    const tag = (el.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return true;
    if (el.isContentEditable) return true;
    return false;
  };

  const isModified = (e) => !!(e.ctrlKey || e.metaKey || e.altKey);

  const closestDreamIdFromFocus = () => {
    const el = document.activeElement;
    if (!el) return null;
    const card = el.closest?.("[data-dream-id]");
    if (!card) return null;
    return card.getAttribute("data-dream-id");
  };

  const focusSearch = () => {
    const el = document.getElementById("searchInput");
    if (el) el.focus();
  };

  const openFilters = () => {
    if (window.App && typeof window.App.openFiltersPanel === "function") {
      window.App.openFiltersPanel(true);
      focusSearch();
      return;
    }
    const panel = document.getElementById("panelFilters");
    if (!panel) return;
    panel.classList.toggle("hidden", false);
    focusSearch();
  };

  const toggleFilters = () => {
    if (window.App && typeof window.App.openFiltersPanel === "function") {
      const isOpen = !!window.App?.state?.filtersOpen;
      window.App.openFiltersPanel(!isOpen);
      if (!isOpen) focusSearch();
      return;
    }
    const panel = document.getElementById("panelFilters");
    if (!panel) return;
    const willOpen = panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !willOpen);
    if (willOpen) focusSearch();
  };

  const setView = (view) => {
    if (window.App && typeof window.App.setView === "function") {
      window.App.setView(view);
      return;
    }
    const tab = document.querySelector(`.view-tab[data-view="${cssEscape(view)}"]`);
    if (tab) tab.click();
  };

  const newDream = () => {
    if (window.App && typeof window.App.openEditorForNew === "function") {
      window.App.openEditorForNew();
      return;
    }
    const fab = document.getElementById("fabAdd");
    if (fab) fab.click();
  };

  const closeOverlays = () => {
    // Primero sheet, luego filtros
    if (window.App) {
      if (window.App.state?.sheetOpen && typeof window.App.closeEditor === "function") {
        window.App.closeEditor();
        return true;
      }
      if (window.App.state?.filtersOpen && typeof window.App.openFiltersPanel === "function") {
        window.App.openFiltersPanel(false);
        return true;
      }
    }

    // fallback si App no existe
    let handled = false;
    const sheet = document.getElementById("sheetEditor");
    const panel = document.getElementById("panelFilters");
    if (sheet && !sheet.classList.contains("hidden")) {
      sheet.classList.add("hidden");
      handled = true;
    } else if (panel && !panel.classList.contains("hidden")) {
      panel.classList.add("hidden");
      handled = true;
    }
    return handled;
  };

  const toggleDoneFocused = () => {
    const id = closestDreamIdFromFocus();
    if (!id) return;

    if (window.App && typeof window.App.toggleDone === "function") {
      window.App.toggleDone(id);
      return;
    }

    const btn = document.querySelector(
      `[data-dream-id="${cssEscape(id)}"] [data-action="toggleDone"]`
    );
    if (btn) btn.click();
  };

  const archiveFocused = () => {
    const id = closestDreamIdFromFocus();
    if (!id) return;

    if (window.App && typeof window.App.archive === "function") {
      window.App.archive(id);
      return;
    }

    const btn = document.querySelector(
      `[data-dream-id="${cssEscape(id)}"] [data-action="archive"]`
    );
    if (btn) btn.click();
  };

  const showHelp = () => {
    // Si existe un modal/box en el HTML, lo alternamos. Si no, consola.
    const el = document.getElementById("shortcutsHelp");
    if (el) {
      const hidden = el.classList.contains("hidden");
      el.classList.toggle("hidden", !hidden);
      return;
    }

    // Ayuda minimalista
    console.log(
      "[DreamVault] Atajos:\n" +
        "  / = buscar (abre filtros)\n" +
        "  n = nuevo sueño\n" +
        "  f = filtros\n" +
        "  b/l/t = board/list/timeline\n" +
        "  esc = cerrar overlays\n" +
        "  (card enfocada) Enter/Espacio = abrir\n" +
        "  (card enfocada) d = listo/reabrir\n" +
        "  (card enfocada) a = archivar\n"
    );
  };

  // Accesibilidad: Enter/Space en card abre editor (solo si el foco está sobre la card)
  const bindCardKeyboard = () => {
    document.addEventListener("keydown", (e) => {
      const el = document.activeElement;
      if (!el) return;

      const card = el.closest?.("[data-dream-id]");
      if (!card) return;

      // Si el foco está dentro de un botón, que el botón haga lo suyo
      if (el.closest?.("button")) return;

      // No disparar si están escribiendo
      if (isTypingTarget(el)) return;

      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        card.click(); // delegación en app.js (acción default = edit)
      }
    });
  };

  const bindGlobalShortcuts = () => {
    document.addEventListener("keydown", (e) => {
      // Si estás escribiendo, no molestamos
      if (isTypingTarget(e.target)) {
        // Esc sí funciona siempre
        if (e.key === "Escape") {
          const handled = closeOverlays();
          if (handled) e.preventDefault();
        }
        return;
      }

      // Esc: cerrar overlays
      if (e.key === "Escape") {
        const handled = closeOverlays();
        if (handled) e.preventDefault();
        return;
      }

      // No interceptar con modificadores (salvo que lo indiquemos)
      if (isModified(e)) return;

      const k = e.key;

      // / : focus search + abre filtros
      if (k === "/") {
        e.preventDefault();
        openFilters();
        return;
      }

      // ?: help (Shift+/)
      if (k === "?") {
        e.preventDefault();
        showHelp();
        return;
      }

      // n: nuevo
      if (k.toLowerCase() === "n") {
        e.preventDefault();
        newDream();
        return;
      }

      // f: filtros
      if (k.toLowerCase() === "f") {
        e.preventDefault();
        toggleFilters();
        return;
      }

      // b/l/t: cambiar vista
      if (k.toLowerCase() === "b") {
        e.preventDefault();
        setView("board");
        return;
      }
      if (k.toLowerCase() === "l") {
        e.preventDefault();
        setView("list");
        return;
      }
      if (k.toLowerCase() === "t") {
        e.preventDefault();
        setView("timeline");
        return;
      }

      // d: toggle listo (si hay card enfocada)
      if (k.toLowerCase() === "d") {
        e.preventDefault();
        toggleDoneFocused();
        return;
      }

      // a: archivar (si hay card enfocada)
      if (k.toLowerCase() === "a") {
        e.preventDefault();
        archiveFocused();
        return;
      }
    });
  };

  const Shortcuts = {
    __installed: true,

    init() {
      // No hagas doble binding si init se llama 2 veces
      if (this.__bound) return;
      this.__bound = true;

      bindCardKeyboard();
      bindGlobalShortcuts();
    },
  };

  window.Shortcuts = Shortcuts;

  document.addEventListener("DOMContentLoaded", () => Shortcuts.init());
})();