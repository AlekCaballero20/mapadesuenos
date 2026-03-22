/* =========================
   DreamVault - components.js (v2.0)
   Componentes UI: Dream cards + BucketItem cards + Goal cards
========================= */

(() => {
  "use strict";

  const esc = str => String(str ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");

  const formatCOP = v => {
    if (v === "" || v == null) return "";
    const n = Number(v);
    if (!Number.isFinite(n)) return "";
    try { return new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(n); }
    catch { return `$ ${Math.round(n).toLocaleString("es-CO")}`; }
  };

  const formatDateHuman = iso => {
    if (!iso) return "";
    const parts = String(iso).split("-");
    if (parts.length !== 3) return "";
    const [y,m,d] = parts.map(Number);
    if (!y||!m||!d) return "";
    const dt = new Date(y, m-1, d);
    if (isNaN(dt.getTime())) return "";
    try { return dt.toLocaleDateString("es-CO",{day:"2-digit",month:"short",year:"numeric"}); }
    catch { return iso; }
  };

  const badge = (text, variant = "") => `<span class="badge${variant ? " "+variant : ""}">${esc(text)}</span>`;

  // =====================
  // DREAM CARD (conservado + mejorado)
  // =====================
  const DREAM_LABELS = {
    type:     { viajar:"Viajar", comprar:"Comprar", experiencia:"Experiencia", proyecto:"Proyecto", salud:"Salud", hogar:"Hogar", otro:"Otro" },
    status:   { idea:"Idea", planeando:"Planeando", progreso:"En progreso", listo:"Listo" },
    priority: { alta:"Alta ⭐", media:"Media", baja:"Baja" },
    bucket:   { hoy:"Hoy", corto:"Corto", mediano:"Mediano", largo:"Largo", "algun-dia":"Algún día" },
  };

  const dreamCard = (d) => {
    const id     = esc(d.id || "");
    const title  = esc(d.title || "Sin título");
    const isDone = d.status === "listo";
    const type   = DREAM_LABELS.type[d.type]       || d.type    || "";
    const status = DREAM_LABELS.status[d.status]   || d.status  || "";
    const prio   = DREAM_LABELS.priority[d.priority]|| d.priority|| "";
    const bkt    = DREAM_LABELS.bucket[d.bucket]   || d.bucket  || "";
    const cost   = formatCOP(d.cost);
    const date   = formatDateHuman(d.targetDate);
    const mood   = esc(d.mood || "");

    const meta1 = [
      type   ? badge(type)            : "",
      prio   ? badge(prio, "accent")  : "",
      status ? badge(status, isDone ? "done-badge" : "") : "",
    ].filter(Boolean).join("");

    const extra = [
      mood ? badge(mood)            : "",
      bkt  ? badge(bkt)             : "",
      cost ? badge(cost, "accent")  : "",
      date ? badge(date)            : "",
    ].filter(Boolean);
    const meta2 = extra.length ? `<div class="card-meta">${extra.join(" ")}</div>` : "";

    return `
      <article class="card${isDone ? " done" : ""}" data-dream-id="${id}" role="button" tabindex="0" aria-label="${esc(d.title || "sueño")}">
        <div class="card-title">${title}</div>
        <div class="card-meta">${meta1}</div>
        ${meta2}
        <div class="card-actions">
          <button class="mini-btn" type="button" data-action="toggleDone" aria-label="${isDone ? "Reabrir" : "Marcar listo"}">${isDone ? "↩️" : "✅"}</button>
          <button class="mini-btn" type="button" data-action="archive" aria-label="Archivar">🗄️</button>
        </div>
      </article>`;
  };

  // =====================
  // BUCKET ITEM CARD (nuevo)
  // =====================
  const BI_CAT_LABELS = { concierto:"Concierto", viaje:"Viaje", festival:"Festival", show:"Show",
                           restaurante:"Restaurante", pelicula:"Película", deporte:"Deporte", otro:"Otro" };
  const WHO_LABELS     = { ambos:"👫 Ambos", alek:"🧑 Alek", cata:"👩 Cata" };
  const PRIO_ICONS     = { alta:"🔴", media:"🟡", baja:"🟢" };

  const bucketItemCard = (bi) => {
    const id    = esc(bi.id || "");
    const title = esc(bi.title || "Sin título");
    const emoji = bi.emoji || BI_CAT_ICONS[bi.category] || "✨";
    const cat   = BI_CAT_LABELS[bi.category] || bi.category || "";
    const who   = WHO_LABELS[bi.who] || bi.who || "";
    const date  = formatDateHuman(bi.targetDate);
    const prio  = PRIO_ICONS[bi.priority] || "";

    return `
      <article class="bi-card${bi.done ? " bi-done" : ""}" data-bi-id="${id}" role="button" tabindex="0" aria-label="${esc(bi.title || "plan")}">
        <div class="bi-check">
          <button class="bi-checkbox${bi.done ? " checked" : ""}" type="button" data-action="toggleBiDone" aria-label="${bi.done ? "Desmarcar" : "Marcar como hecho"}" aria-pressed="${bi.done}">
            ${bi.done ? "✅" : "<span class='bi-check-empty'></span>"}
          </button>
        </div>
        <div class="bi-body">
          <div class="bi-title">${emoji} ${title}</div>
          <div class="bi-meta">
            ${cat   ? badge(cat)                     : ""}
            ${who   ? badge(who)                     : ""}
            ${date  ? badge("📅 " + date)            : ""}
            ${prio  ? `<span class="bi-prio">${prio}</span>` : ""}
          </div>
          ${bi.done && bi.doneAt ? `<div class="bi-done-label">✓ Hecho</div>` : ""}
        </div>
        <div class="bi-edit">
          <button class="mini-btn" type="button" data-action="editBi" aria-label="Editar">✏️</button>
        </div>
      </article>`;
  };

  const BI_CAT_ICONS = { concierto:"🎵", viaje:"✈️", festival:"🎪", show:"🎭",
                          restaurante:"🍽️", pelicula:"🎬", deporte:"🏃", otro:"✨" };

  // =====================
  // GOAL CARD (nuevo)
  // =====================
  const HORIZON_LABELS = { "6m":"6 meses", "1y":"1 año", "3y":"3 años", "5y":"5 años" };
  const HORIZON_ICONS  = { "6m":"🌱", "1y":"🌿", "3y":"🌳", "5y":"🏔️" };

  const goalCard = (g) => {
    const id       = esc(g.id || "");
    const title    = esc(g.title || "Sin título");
    const horizon  = HORIZON_LABELS[g.horizon] || g.horizon || "";
    const hIcon    = HORIZON_ICONS[g.horizon]  || "🎯";
    const who      = WHO_LABELS[g.who] || g.who || "";
    const pct      = Math.max(0, Math.min(100, Number(g.progress) || 0));
    const mTotal   = (g.milestones || []).length;
    const mDone    = (g.milestones || []).filter(m => m.done).length;

    // Color del arco según progreso
    const pctColor = pct >= 80 ? "#4ade80" : pct >= 40 ? "#6f7cff" : "#9aa0c3";

    const milestonesHTML = mTotal > 0 ? `
      <div class="goal-milestones">
        ${g.milestones.map(m => `
          <div class="goal-ms${m.done ? " ms-done" : ""}" data-ms-id="${esc(m.id)}" data-goal-id="${id}">
            <button class="ms-check" type="button" data-action="toggleMs" aria-label="${m.done ? "Desmarcar" : "Marcar hito"}" aria-pressed="${m.done}">
              ${m.done ? "✅" : "<span class='ms-circle'></span>"}
            </button>
            <span class="ms-text">${esc(m.text)}</span>
          </div>
        `).join("")}
      </div>` : "";

    return `
      <article class="goal-card" data-goal-id="${id}" tabindex="0" aria-label="${esc(g.title || "objetivo")}">
        <div class="goal-header">
          <div class="goal-title-row">
            <span class="goal-icon">${hIcon}</span>
            <div>
              <div class="goal-title">${title}</div>
              <div class="goal-sub">${badge(horizon)} ${who ? badge(who) : ""}</div>
            </div>
          </div>
          <div class="goal-progress-ring">
            <svg viewBox="0 0 48 48" width="48" height="48">
              <circle cx="24" cy="24" r="20" stroke="rgba(255,255,255,0.08)" stroke-width="5" fill="none"/>
              <circle cx="24" cy="24" r="20" stroke="${pctColor}" stroke-width="5" fill="none"
                stroke-dasharray="${(2 * Math.PI * 20 * pct / 100).toFixed(1)} 999"
                stroke-linecap="round"
                transform="rotate(-90 24 24)"/>
            </svg>
            <span class="goal-pct">${pct}%</span>
          </div>
        </div>
        ${mTotal > 0 ? `<div class="goal-ms-summary">${mDone}/${mTotal} hitos</div>` : ""}
        ${milestonesHTML}
        <div class="goal-footer">
          <button class="mini-btn" type="button" data-action="editGoal" aria-label="Editar objetivo">✏️ Editar</button>
          <button class="mini-btn" type="button" data-action="archiveGoal" aria-label="Archivar">🗄️</button>
        </div>
      </article>`;
  };

  // =====================
  // SCOREBOARD HERO
  // =====================
  const scoreboard = ({ yearPct=0, yearDone=0, yearTotal=0, goalsActive=0, goalsAvgProg=0, dreamsActive=0, dreamsDone=0, highlight=null } = {}) => {
    const hl = highlight || {};
    const yearBarColor = yearPct >= 80 ? "#4ade80" : yearPct >= 50 ? "#6f7cff" : yearPct >= 25 ? "#f59e0b" : "#9aa0c3";

    return `
      <div class="scoreboard">
        <div class="score-highlight">
          <div class="score-hl-icon">${esc(hl.icon || "🎯")}</div>
          <div class="score-hl-body">
            <div class="score-hl-title">${esc(hl.title || "Tu próximo sueño")}</div>
            <div class="score-hl-sub">${esc(hl.sub || "")}</div>
          </div>
        </div>
        <div class="score-stats">
          <div class="score-stat">
            <div class="score-stat-bar">
              <div class="score-bar-track">
                <div class="score-bar-fill" style="width:${yearPct}%;background:${yearBarColor}"></div>
              </div>
              <span class="score-bar-label">${yearPct}%</span>
            </div>
            <div class="score-stat-label">Año ${new Date().getFullYear()} (${yearDone}/${yearTotal})</div>
          </div>
          <div class="score-pills">
            <div class="score-pill"><span>${goalsActive}</span><small>Objetivos</small></div>
            <div class="score-pill"><span>${goalsAvgProg}%</span><small>Progreso obj.</small></div>
            <div class="score-pill"><span>${dreamsActive}</span><small>Sueños activos</small></div>
            <div class="score-pill done-pill"><span>${dreamsDone}</span><small>Cumplidos</small></div>
          </div>
        </div>
      </div>`;
  };

  window.Components = {
    dreamCard, bucketItemCard, goalCard, scoreboard,
    formatCOP, formatDateHuman, badge,
    BI_CAT_ICONS, BI_CAT_LABELS, HORIZON_LABELS, HORIZON_ICONS, WHO_LABELS,
  };
})();
