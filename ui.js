/* =========================
   DreamVault - ui.js (v2.0)
   Renderers: Dreams + BucketItems (Este Año) + Goals (Objetivos) + Year Wrap
========================= */

(() => {
  "use strict";

  const esc = s => String(s ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");

  const clearEl = el => { if (el) el.innerHTML = ""; };

  const formatCOP = v => {
    if (v === "" || v == null) return "";
    const n = Number(v);
    if (!Number.isFinite(n)) return "";
    try { return new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(n); }
    catch { return `$ ${Math.round(n).toLocaleString("es-CO")}`; }
  };

  const formatDateHuman = iso => {
    if (!iso) return "";
    const [y,m,d] = String(iso).split("-").map(Number);
    if (!y||!m||!d) return "";
    const dt = new Date(y,m-1,d);
    if (isNaN(dt.getTime())) return "";
    try { return dt.toLocaleDateString("es-CO",{day:"2-digit",month:"short",year:"numeric"}); }
    catch { return iso; }
  };

  const badge = (text, v="") => `<span class="badge${v?" "+v:""}">${esc(text)}</span>`;

  const safeBucketKey = b => {
    if (b === "algun-dia") return "algun-dia";
    return ["hoy","corto","mediano","largo"].includes(b) ? b : "hoy";
  };

  // =====================
  // DREAM RENDERERS (conservados)
  // =====================
  const DREAM_TYPE   = { viajar:"Viajar", comprar:"Comprar", experiencia:"Experiencia", proyecto:"Proyecto", salud:"Salud", hogar:"Hogar", otro:"Otro" };
  const DREAM_STATUS = { idea:"Idea", planeando:"Planeando", progreso:"En progreso", listo:"Listo" };
  const DREAM_PRIO   = { alta:"Alta ⭐", media:"Media", baja:"Baja" };
  const DREAM_BUCKET = { hoy:"Hoy", corto:"Corto", mediano:"Mediano", largo:"Largo", "algun-dia":"Algún día" };

  const dreamCardHTML = d => {
    const id     = esc(d.id||"");
    const title  = esc(d.title||"Sin título");
    const isDone = d.status === "listo";
    const meta1  = [
      DREAM_TYPE[d.type]   ? badge(DREAM_TYPE[d.type])                    : "",
      DREAM_PRIO[d.priority] ? badge(DREAM_PRIO[d.priority], "accent")    : "",
      DREAM_STATUS[d.status] ? badge(DREAM_STATUS[d.status], isDone?"done-badge":"") : "",
    ].filter(Boolean).join("");
    const extra = [
      d.mood         ? badge(d.mood)                            : "",
      DREAM_BUCKET[d.bucket] ? badge(DREAM_BUCKET[d.bucket])   : "",
      d.cost         ? badge(formatCOP(d.cost), "accent")       : "",
      d.targetDate   ? badge(formatDateHuman(d.targetDate))     : "",
    ].filter(Boolean);
    const meta2 = extra.length ? `<div class="card-meta">${extra.join(" ")}</div>` : "";
    return `
      <article class="card${isDone?" done":""}" data-dream-id="${id}" role="button" tabindex="0" aria-label="${esc(d.title||"sueño")}">
        <div class="card-title">${title}</div>
        <div class="card-meta">${meta1}</div>
        ${meta2}
        <div class="card-actions">
          <button class="mini-btn" data-action="toggleDone" aria-label="${isDone?"Reabrir":"Marcar listo"}">${isDone?"↩️":"✅"}</button>
          <button class="mini-btn" data-action="archive" aria-label="Archivar">🗄️</button>
        </div>
      </article>`;
  };

  const renderBoard = ({ dreams, buckets }) => {
    if (!buckets) return;
    Object.values(buckets).forEach(clearEl);
    const frags = { hoy: document.createDocumentFragment(), corto: document.createDocumentFragment(),
                    mediano: document.createDocumentFragment(), largo: document.createDocumentFragment(),
                    "algun-dia": document.createDocumentFragment() };
    for (const d of dreams || []) {
      if (!d || d.archived) continue;
      const key = safeBucketKey(d.bucket);
      const w   = document.createElement("div");
      w.innerHTML = dreamCardHTML(d).trim();
      frags[key].appendChild(w.firstElementChild);
    }
    for (const [key, frag] of Object.entries(frags)) {
      if (buckets[key]) buckets[key].appendChild(frag);
    }
  };

  const renderList = ({ dreams, listContainer, listCountEl }) => {
    if (!listContainer) return;
    clearEl(listContainer);
    const visible = (dreams||[]).filter(d => d && !d.archived);
    if (listCountEl) listCountEl.textContent = String(visible.length);
    if (!visible.length) {
      listContainer.innerHTML = `<div class="card"><div class="card-title">Nada aquí</div><div class="card-meta">${badge("Cambia filtros o agrega un sueño.")}</div></div>`;
      return;
    }
    const frag = document.createDocumentFragment();
    for (const d of visible) { const w=document.createElement("div"); w.innerHTML=dreamCardHTML(d).trim(); frag.appendChild(w.firstElementChild); }
    listContainer.appendChild(frag);
  };

  const renderTimeline = ({ dreams, timelineContainer }) => {
    if (!timelineContainer) return;
    clearEl(timelineContainer);
    const visible = (dreams||[]).filter(d => d && !d.archived);
    if (!visible.length) {
      timelineContainer.innerHTML = `<div class="card"><div class="card-title">Timeline vacía</div><div class="card-meta">${badge("Agrega fechas objetivo para ver el timeline.")}</div></div>`;
      return;
    }
    const groups = new Map();
    for (const d of visible) {
      const key = d.targetDate || "sin-fecha";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(d);
    }
    const keys = [...groups.keys()].sort((a,b) => a==="sin-fecha"?1:b==="sin-fecha"?-1:a.localeCompare(b));
    const frag = document.createDocumentFragment();
    for (const k of keys) {
      const title = k === "sin-fecha" ? "Sin fecha objetivo" : formatDateHuman(k)||k;
      const cards = groups.get(k).slice().sort((a,b) => (b.updatedAt||0)-(a.updatedAt||0));
      const sec = document.createElement("section");
      sec.className = "timeline-group";
      sec.innerHTML = `<div class="timeline-title">${esc(title)}</div><div class="timeline-cards"></div>`;
      const box = sec.querySelector(".timeline-cards");
      const cf  = document.createDocumentFragment();
      for (const d of cards) { const w=document.createElement("div"); w.innerHTML=dreamCardHTML(d).trim(); cf.appendChild(w.firstElementChild); }
      box.appendChild(cf);
      frag.appendChild(sec);
    }
    timelineContainer.appendChild(frag);
  };

  // =====================
  // BUCKET LIST (Este Año)
  // =====================
  const BI_CAT_ICONS  = { concierto:"🎵", viaje:"✈️", festival:"🎪", show:"🎭", restaurante:"🍽️", pelicula:"🎬", deporte:"🏃", otro:"✨" };
  const BI_CAT_LABELS = { concierto:"Concierto", viaje:"Viaje", festival:"Festival", show:"Show", restaurante:"Restaurante", pelicula:"Película", deporte:"Deporte", otro:"Otro" };
  const WHO_LABELS    = { ambos:"👫 Ambos", alek:"🧑 Alek", cata:"👩 Cata" };
  const MONTH_NAMES   = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

  const bucketItemHTML = bi => {
    const id    = esc(bi.id||"");
    const title = esc(bi.title||"");
    const emoji = bi.emoji || BI_CAT_ICONS[bi.category] || "✨";
    const cat   = BI_CAT_LABELS[bi.category]||bi.category||"";
    const who   = WHO_LABELS[bi.who]||bi.who||"";
    const date  = bi.targetDate ? formatDateHuman(bi.targetDate) : "";
    return `
      <article class="bi-card${bi.done?" bi-done":""}" data-bi-id="${id}" tabindex="0">
        <button class="bi-checkbox${bi.done?" checked":""}" type="button" data-action="toggleBiDone" aria-pressed="${bi.done}">
          ${bi.done ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="8" fill="#4ade80"/><path d="M4.5 8l2.5 2.5 4.5-4.5" stroke="#0b0e1a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ""}
        </button>
        <div class="bi-body">
          <span class="bi-emoji">${emoji}</span>
          <div class="bi-content">
            <div class="bi-title">${title}</div>
            <div class="bi-meta">
              ${cat  ? badge(cat)                      : ""}
              ${who  ? badge(who)                      : ""}
              ${date ? badge("📅 " + date)             : ""}
            </div>
          </div>
        </div>
        <button class="mini-btn bi-edit-btn" type="button" data-action="editBi" aria-label="Editar">✏️</button>
      </article>`;
  };

  const renderBucketYear = ({ bucketItems = [], container, year = new Date().getFullYear() }) => {
    if (!container) return;
    clearEl(container);

    const yearItems = bucketItems.filter(bi => bi.year === year);
    if (!yearItems.length) {
      container.innerHTML = `
        <div class="empty-card">
          <div class="empty-icon">🎉</div>
          <h3>¡El año está en blanco!</h3>
          <p>Agreguen conciertos, viajes, restaurantes, películas… todo lo que quieren vivir este año.</p>
        </div>`;
      return;
    }

    // Agrupar: con fecha por mes, sin fecha al final
    const withDate    = yearItems.filter(bi => bi.month > 0).sort((a,b) => a.month - b.month || (a.targetDate||"").localeCompare(b.targetDate||""));
    const withoutDate = yearItems.filter(bi => !bi.month);

    const months = [...new Set(withDate.map(bi => bi.month))];
    const frag   = document.createDocumentFragment();

    for (const m of months) {
      const items    = withDate.filter(bi => bi.month === m);
      const allDone  = items.every(bi => bi.done);
      const sec      = document.createElement("section");
      sec.className  = "bi-month-section";
      sec.innerHTML  = `
        <div class="bi-month-header">
          <h4 class="bi-month-title${allDone?" all-done":""}">${MONTH_NAMES[m-1]}</h4>
          <span class="bi-month-count">${items.filter(bi=>bi.done).length}/${items.length}</span>
        </div>
        <div class="bi-month-items"></div>`;
      const box = sec.querySelector(".bi-month-items");
      items.forEach(bi => { const w=document.createElement("div"); w.innerHTML=bucketItemHTML(bi).trim(); box.appendChild(w.firstElementChild); });
      frag.appendChild(sec);
    }

    if (withoutDate.length) {
      const sec     = document.createElement("section");
      sec.className = "bi-month-section";
      sec.innerHTML = `
        <div class="bi-month-header">
          <h4 class="bi-month-title">Sin fecha definida</h4>
          <span class="bi-month-count">${withoutDate.filter(bi=>bi.done).length}/${withoutDate.length}</span>
        </div>
        <div class="bi-month-items"></div>`;
      const box = sec.querySelector(".bi-month-items");
      withoutDate.forEach(bi => { const w=document.createElement("div"); w.innerHTML=bucketItemHTML(bi).trim(); box.appendChild(w.firstElementChild); });
      frag.appendChild(sec);
    }

    container.appendChild(frag);
  };

  // =====================
  // GOALS (Objetivos)
  // =====================
  const HORIZON_LABELS = { "6m":"6 meses", "1y":"1 año", "3y":"3 años", "5y":"5 años" };
  const HORIZON_ICONS  = { "6m":"🌱", "1y":"🌿", "3y":"🌳", "5y":"🏔️" };

  const goalCardHTML = g => {
    const id      = esc(g.id||"");
    const title   = esc(g.title||"");
    const horizon = HORIZON_LABELS[g.horizon]||g.horizon||"";
    const hIcon   = HORIZON_ICONS[g.horizon]||"🎯";
    const who     = WHO_LABELS[g.who]||g.who||"";
    const pct     = Math.max(0, Math.min(100, Number(g.progress)||0));
    const mTotal  = (g.milestones||[]).length;
    const mDone   = (g.milestones||[]).filter(m=>m.done).length;
    const pctColor = pct >= 80 ? "#4ade80" : pct >= 40 ? "#6f7cff" : "#9aa0c3";
    const circ     = 2 * Math.PI * 20;
    const dash     = ((pct / 100) * circ).toFixed(1);

    const msHTML = mTotal > 0 ? `
      <div class="goal-milestones">
        ${g.milestones.map(m => `
          <div class="goal-ms${m.done?" ms-done":""}" data-ms-id="${esc(m.id)}" data-goal-id="${id}">
            <button class="ms-check" type="button" data-action="toggleMs">
              ${m.done ? `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="7" fill="#4ade80"/><path d="M3.5 7l2.5 2.5 4-4" stroke="#0b0e1a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` : `<span class="ms-circle"></span>`}
            </button>
            <span class="ms-text">${esc(m.text)}</span>
          </div>`).join("")}
      </div>` : "";

    return `
      <article class="goal-card" data-goal-id="${id}" tabindex="0">
        <div class="goal-header">
          <div class="goal-title-row">
            <span class="goal-icon">${hIcon}</span>
            <div class="goal-title-body">
              <div class="goal-title">${title}</div>
              <div class="goal-sub">${badge(horizon)} ${who ? badge(who) : ""}</div>
            </div>
          </div>
          <div class="goal-ring-wrap">
            <svg viewBox="0 0 48 48" width="48" height="48">
              <circle cx="24" cy="24" r="20" stroke="rgba(255,255,255,0.07)" stroke-width="5" fill="none"/>
              <circle cx="24" cy="24" r="20" stroke="${pctColor}" stroke-width="5" fill="none"
                stroke-dasharray="${dash} 999" stroke-linecap="round" transform="rotate(-90 24 24)"/>
            </svg>
            <span class="goal-pct">${pct}%</span>
          </div>
        </div>
        ${mTotal > 0 ? `<div class="goal-ms-summary">${mDone} de ${mTotal} hitos completados</div>` : ""}
        ${msHTML}
        <div class="goal-footer">
          <button class="mini-btn" type="button" data-action="editGoal">✏️ Editar</button>
          <button class="mini-btn danger-mini" type="button" data-action="archiveGoal">🗄️</button>
        </div>
      </article>`;
  };

  const HORIZON_ORDER = ["6m","1y","3y","5y"];

  const renderGoals = ({ goals = [], container }) => {
    if (!container) return;
    clearEl(container);
    const active = goals.filter(g => !g.archived);
    if (!active.length) {
      container.innerHTML = `
        <div class="empty-card">
          <div class="empty-icon">🏔️</div>
          <h3>Sin objetivos aún</h3>
          <p>Agrega tus metas de largo plazo: proyectos, viajes soñados, cambios de vida.</p>
        </div>`;
      return;
    }
    const frag = document.createDocumentFragment();
    for (const h of HORIZON_ORDER) {
      const hGoals = active.filter(g => g.horizon === h);
      if (!hGoals.length) continue;
      const sec = document.createElement("section");
      sec.className = "goals-horizon-section";
      sec.innerHTML = `
        <div class="goals-horizon-header">
          <span class="goals-horizon-icon">${HORIZON_ICONS[h]||"🎯"}</span>
          <h4>${HORIZON_LABELS[h]||h}</h4>
        </div>
        <div class="goals-horizon-items"></div>`;
      const box = sec.querySelector(".goals-horizon-items");
      hGoals.forEach(g => { const w=document.createElement("div"); w.innerHTML=goalCardHTML(g).trim(); box.appendChild(w.firstElementChild); });
      frag.appendChild(sec);
    }
    container.appendChild(frag);
  };

  // =====================
  // YEAR WRAP
  // =====================
  const renderYearWrap = ({ summary, container, note = "", year = new Date().getFullYear() }) => {
    if (!container) return;
    clearEl(container);

    const { yearStats, dreamStats, months = [] } = summary || {};
    const ys = yearStats || { pct: 0, done: 0, total: 0, pending: 0 };
    const ds = dreamStats || { done: 0, total: 0 };

    // Emoji del año según %
    const yearEmoji = ys.pct >= 80 ? "🏆" : ys.pct >= 50 ? "🌟" : ys.pct >= 25 ? "🌱" : "🌙";

    // Meses con items
    const activeMonths = months.filter(m => m.total > 0);

    container.innerHTML = `
      <div class="wrap-hero">
        <div class="wrap-hero-icon">${yearEmoji}</div>
        <h2 class="wrap-title">Año ${year}</h2>
        <p class="wrap-subtitle">Balance de lo que vivieron juntos</p>
        <div class="wrap-big-pct">${ys.pct}% del año cumplido</div>
        <div class="wrap-bar-track"><div class="wrap-bar-fill" style="width:${ys.pct}%"></div></div>
        <div class="wrap-stats-row">
          <div class="wrap-stat"><span>${ys.done}</span><small>Planes vividos</small></div>
          <div class="wrap-stat"><span>${ys.pending}</span><small>Pendientes</small></div>
          <div class="wrap-stat"><span>${ds.done}</span><small>Sueños cumplidos</small></div>
        </div>
      </div>

      <div class="wrap-months">
        <h3>Mes a mes</h3>
        <div class="wrap-month-grid">
          ${months.map(m => {
            const pct = m.total > 0 ? Math.round((m.done/m.total)*100) : 0;
            const cls = m.total === 0 ? "wrap-month empty" : m.done === m.total ? "wrap-month all-done" : "wrap-month";
            return `
              <div class="${cls}">
                <div class="wrap-month-name">${m.name.slice(0,3)}</div>
                <div class="wrap-month-bar"><div style="height:${pct}%"></div></div>
                <div class="wrap-month-num">${m.total > 0 ? `${m.done}/${m.total}` : "—"}</div>
              </div>`;
          }).join("")}
        </div>
      </div>

      <div class="wrap-note-section">
        <h3>✍️ Nota del año</h3>
        <p class="wrap-note-hint">¿Qué fue lo más especial? ¿Qué quieren recordar de este año?</p>
        <textarea id="yearWrapNote" class="wrap-note-input" rows="5" placeholder="Este año fue...">${esc(note)}</textarea>
        <button id="btnSaveWrap" class="btn primary">Guardar nota</button>
      </div>
    `;
  };

  // =====================
  // SCOREBOARD HERO
  // =====================
  const renderScoreboard = ({ container, scoreboard }) => {
    if (!container) return;
    const s = scoreboard || {};
    const hl  = s.highlight || {};
    const pct = s.yearPct || 0;
    const barColor = pct >= 80 ? "#4ade80" : pct >= 50 ? "#6f7cff" : pct >= 25 ? "#f59e0b" : "#9aa0c3";

    container.innerHTML = `
      <div class="scoreboard">
        <div class="score-hl">
          <div class="score-hl-icon">${esc(hl.icon||"🎯")}</div>
          <div class="score-hl-body">
            <div class="score-hl-title">${esc(hl.title||"¡Agrega tus primeros planes!")}</div>
            <div class="score-hl-sub">${esc(hl.sub||"")}</div>
          </div>
        </div>
        <div class="score-bottom">
          <div class="score-year-bar">
            <div class="score-year-label">Este año: ${pct}% <span>(${s.yearDone||0}/${s.yearTotal||0} planes)</span></div>
            <div class="score-bar-track"><div class="score-bar-fill" style="width:${pct}%;background:${barColor}"></div></div>
          </div>
          <div class="score-pills">
            <div class="score-pill"><span>${s.goalsActive||0}</span><small>Objetivos</small></div>
            <div class="score-pill"><span>${s.goalsAvgProg||0}%</span><small>Avg. prog.</small></div>
            <div class="score-pill"><span>${s.dreamsActive||0}</span><small>Sueños</small></div>
            <div class="score-pill done-pill"><span>${s.dreamsDone||0}</span><small>Cumplidos</small></div>
          </div>
        </div>
      </div>`;
  };

  // =====================
  // Keyboard accesibility en cards
  // =====================
  const installCardKeyboard = (() => {
    let installed = false;
    return () => {
      if (installed) return;
      installed = true;
      document.addEventListener("keydown", e => {
        const el = document.activeElement;
        if (!el || !el.matches("[data-dream-id],[data-bi-id],[data-goal-id]")) return;
        if (document.activeElement?.closest?.("button")) return;
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); }
      });
    };
  })();

  // =====================
  // Public API
  // =====================
  window.UI = {
    // Dreams (compat)
    renderAll({ view, dreams, buckets, listContainer, timelineContainer, listCountEl }) {
      renderBoard({ dreams, buckets });
      renderList({ dreams, listContainer, listCountEl });
      renderTimeline({ dreams, timelineContainer });
      installCardKeyboard();
      void view;
    },
    // New
    renderScoreboard,
    renderBucketYear,
    renderGoals,
    renderYearWrap,
  };
})();
