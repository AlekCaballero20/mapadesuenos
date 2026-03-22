/* =========================
   DreamVault - analytics.js (v2.0)
   Stats: Dreams + BucketItems + Goals + Year Wrap
========================= */

(() => {
  "use strict";

  const safeNum = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };

  const parseISODate = iso => {
    if (!iso) return null;
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const [, y, mo, d] = m.map(Number);
    const dt = new Date(y, mo - 1, d);
    return (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) ? dt : null;
  };

  const daysFromNow = iso => {
    const dt = parseISODate(iso);
    if (!dt) return null;
    return Math.round((dt.getTime() - Date.now()) / 86400000);
  };

  const formatCOP = v => {
    const n = safeNum(v);
    if (n === null) return "";
    try { return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n); }
    catch { return `$ ${Math.round(n).toLocaleString("es-CO")}`; }
  };

  const MONTH_NAMES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

  // =====================
  // DREAM STATS (existente, conservado)
  // =====================
  const getStats = (dreams, { includeArchived = false } = {}) => {
    const arr = (dreams || []).filter(d => d && (includeArchived || !d.archived));
    const active = arr.filter(d => d.status !== "listo");
    const done   = arr.filter(d => d.status === "listo");
    const costs  = arr.map(d => safeNum(d.cost)).filter(n => n !== null);
    const totalCost  = costs.reduce((s, n) => s + n, 0);
    const byType     = {};
    const byBucket   = {};
    const byPriority = {};
    const byStatus   = {};
    for (const d of arr) {
      byType[d.type]         = (byType[d.type]         || 0) + 1;
      byBucket[d.bucket]     = (byBucket[d.bucket]     || 0) + 1;
      byPriority[d.priority] = (byPriority[d.priority] || 0) + 1;
      byStatus[d.status]     = (byStatus[d.status]     || 0) + 1;
    }
    return { total: arr.length, active: active.length, done: done.length,
             totalCost, byType, byBucket, byPriority, byStatus };
  };

  const getHighlight = (dreams) => {
    const arr = (dreams || []).filter(d => d && !d.archived && d.status !== "listo");
    if (!arr.length) return { title: "✨ Todo al día", text: "Agrega nuevos sueños para seguir soñando." };
    const withDate = arr.filter(d => d.targetDate).sort((a, b) => a.targetDate.localeCompare(b.targetDate));
    const top = withDate[0] || arr.sort((a, b) => {
      const pw = { alta: 3, media: 2, baja: 1 };
      return (pw[b.priority] || 0) - (pw[a.priority] || 0);
    })[0];
    if (!top) return { title: "🎯 Empezá a soñar", text: "Todavía no hay nada. Agregá tu primer sueño." };
    const days = daysFromNow(top.targetDate);
    const suffix = days !== null
      ? (days < 0 ? ` (hace ${Math.abs(days)}d)` : days === 0 ? " (hoy!)" : ` (en ${days}d)`)
      : "";
    return { title: `🎯 ${top.title}${suffix}`, text: top.notes || `${top.type} · ${top.priority} prioridad` };
  };

  const getInsights = (dreams) => {
    const arr = (dreams || []).filter(d => d && !d.archived);
    const insights = [];
    const urgent = arr.filter(d => d.status !== "listo" && d.targetDate && (daysFromNow(d.targetDate) ?? 999) <= 14);
    if (urgent.length) insights.push({ icon: "⏰", text: `${urgent.length} sueño${urgent.length > 1 ? "s" : ""} con fecha próxima (≤14 días)` });
    const noDate = arr.filter(d => d.status !== "listo" && !d.targetDate);
    if (noDate.length > 3) insights.push({ icon: "📅", text: `${noDate.length} sueños sin fecha objetivo` });
    const highPend = arr.filter(d => d.priority === "alta" && d.status !== "listo");
    if (highPend.length) insights.push({ icon: "⭐", text: `${highPend.length} de alta prioridad sin completar` });
    const costs = arr.map(d => safeNum(d.cost)).filter(n => n !== null);
    if (costs.length) {
      const total = costs.reduce((s, n) => s + n, 0);
      insights.push({ icon: "💰", text: `Total estimado: ${formatCOP(total)}` });
    }
    return insights;
  };

  // =====================
  // YEAR STATS (nuevo)
  // =====================
  const getYearStats = (bucketItems, { year = new Date().getFullYear() } = {}) => {
    const items = (bucketItems || []).filter(bi => bi.year === year);
    const total = items.length;
    const done  = items.filter(bi => bi.done).length;
    const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

    // Próximos eventos con fecha
    const upcoming = items
      .filter(bi => !bi.done && bi.targetDate)
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
    const next = upcoming[0] || null;
    const nextDays = next ? daysFromNow(next.targetDate) : null;

    // Por mes
    const byMonth = {};
    for (let m = 1; m <= 12; m++) {
      const monthItems = items.filter(bi => bi.month === m);
      byMonth[m] = { total: monthItems.length, done: monthItems.filter(bi => bi.done).length, items: monthItems };
    }

    // Por categoría
    const byCategory = {};
    for (const bi of items) {
      byCategory[bi.category] = (byCategory[bi.category] || 0) + 1;
    }

    return { year, total, done, pending: total - done, pct, next, nextDays, byMonth, byCategory };
  };

  // =====================
  // GOALS STATS (nuevo)
  // =====================
  const getGoalsStats = (goals) => {
    const active   = (goals || []).filter(g => !g.archived);
    const total    = active.length;
    const avgProg  = total > 0 ? Math.round(active.reduce((s, g) => s + (g.progress || 0), 0) / total) : 0;
    const byHorizon = {};
    for (const g of active) {
      byHorizon[g.horizon] = (byHorizon[g.horizon] || { total: 0, avgProg: 0, items: [] });
      byHorizon[g.horizon].total++;
      byHorizon[g.horizon].items.push(g);
    }
    for (const h of Object.keys(byHorizon)) {
      const items = byHorizon[h].items;
      byHorizon[h].avgProg = Math.round(items.reduce((s, g) => s + g.progress, 0) / items.length);
    }
    return { total, avgProg, byHorizon };
  };

  // =====================
  // SCOREBOARD (hero card) - combina todo
  // =====================
  const getScoreboard = ({ dreams = [], bucketItems = [], goals = [] } = {}) => {
    const yearStats  = getYearStats(bucketItems);
    const goalsStats = getGoalsStats(goals);
    const dreamStats = getStats(dreams);

    // Highlight principal: si hay un próximo bucket item, mostrarlo
    let highlight = null;
    if (yearStats.next) {
      const d = yearStats.nextDays;
      const dLabel = d < 0 ? `hace ${Math.abs(d)}d` : d === 0 ? "hoy" : `en ${d}d`;
      highlight = { icon: yearStats.next.emoji || "📅", title: yearStats.next.title, sub: dLabel };
    } else {
      const hl = getHighlight(dreams);
      highlight = { icon: "🎯", title: hl.title.replace(/^🎯\s*/,""), sub: hl.text };
    }

    return {
      yearPct:      yearStats.pct,
      yearDone:     yearStats.done,
      yearTotal:    yearStats.total,
      goalsActive:  goalsStats.total,
      goalsAvgProg: goalsStats.avgProg,
      dreamsActive: dreamStats.active,
      dreamsDone:   dreamStats.done,
      highlight,
    };
  };

  // =====================
  // YEAR WRAP summary
  // =====================
  const getYearWrapSummary = ({ bucketItems = [], goals = [], dreams = [], year = new Date().getFullYear() } = {}) => {
    const ys = getYearStats(bucketItems, { year });
    const gs = getGoalsStats(goals);
    const ds = getStats(dreams);

    // Mes a mes
    const MONTH_NAMES_FULL = ["Enero","Febrero","Marzo","Abril","Mayo","Junio",
                               "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const data = ys.byMonth[m];
      months.push({ month: m, name: MONTH_NAMES_FULL[m-1], ...data });
    }

    // Top categorías
    const catEntries = Object.entries(ys.byCategory).sort((a, b) => b[1] - a[1]);

    return { year, yearStats: ys, goalsStats: gs, dreamStats: ds, months, topCategories: catEntries };
  };

  const Analytics = {
    getStats, getHighlight, getInsights,
    getYearStats, getGoalsStats, getScoreboard, getYearWrapSummary,
    formatCOP,
    MONTH_NAMES,
  };

  window.Analytics = Analytics;
})();
