/* =========================
   DreamVault - app.js (v2.0)
   Bootstrap + eventos + navegación multi-tab
   Tabs: Sueños | Este Año | Objetivos | Balance
========================= */

(() => {
  "use strict";

  const warnMissing = n => console.warn(`[DreamVault] Falta: ${n}`);
  const Utils    = window.Utils    || (warnMissing("utils"),    null);
  const Models   = window.Models   || (warnMissing("models"),   null);
  const Store    = window.Store    || (warnMissing("store"),    null);
  const Filters  = window.Filters  || (warnMissing("filters"),  null);
  const Analytics= window.Analytics|| (warnMissing("analytics"),null);
  const UI       = window.UI       || (warnMissing("ui"),       null);
  const Seed     = window.Seed     || null;

  // =====================
  // STATE
  // =====================
  const App = {
    state: {
      mainTab: "suenos",     // suenos | anio | objetivos | wrap
      view: "board",          // board | list | timeline (inside Sueños)
      query: "", type: "", status: "", priority: "", sortBy: "updated",
      dreams: [], filtered: [],
      bucketItems: [],
      goals: [],
      biFilterWho: "", biFilterCat: "", biFilterHideDone: false,
      sheetOpen: false, editingId: null,
      biSheetOpen: false, editingBiId: null,
      goalSheetOpen: false, editingGoalId: null,
      filtersOpen: false,
      busySave: false, lastToast: 0,
    },
    els: {},
    _unsubStore: null,

    // =====================
    // INIT
    // =====================
    init() {
      this.cacheElements();
      this.bindEvents();
      try { window.Migrations?.run?.({ quiet: true }); } catch(_){}
      Store.installStorageSync?.();
      this.loadAll();
      this.setMainTab("suenos");
      this.reload({ reason: "init" });
      this.installStoreSync();
      console.log("[DreamVault v2] listo ✅");
    },

    loadAll() {
      this.state.dreams      = Store.getAll({ includeArchived: false });
      this.state.bucketItems = Store.getBucketItems({ year: 2026 });
      this.state.goals       = Store.getGoals();
      this.state.filtered    = this._applyFilters(this.state.dreams);
    },

    // =====================
    // CACHE ELEMENTS
    // =====================
    cacheElements() {
      const $ = id => document.getElementById(id);
      this.els = {
        // Scoreboard
        scoreboardContainer: $("scoreboardContainer"),
        // Main tabs
        mainTabs: document.querySelectorAll(".main-tab"),
        tabSuenos:    $("tabSuenos"),
        tabAnio:      $("tabAnio"),
        tabObjetivos: $("tabObjetivos"),
        tabWrap:      $("tabWrap"),
        // Sueños
        viewBoard: $("viewBoard"), viewList: $("viewList"), viewTimeline: $("viewTimeline"),
        bucketHoy: $("bucket-hoy"), bucketCorto: $("bucket-corto"),
        bucketMediano: $("bucket-mediano"), bucketLargo: $("bucket-largo"), bucketAlgunDia: $("bucket-algun-dia"),
        listContainer: $("listContainer"), listCount: $("listCount"),
        timelineContainer: $("timelineContainer"),
        emptyState: $("emptyState"), btnAddFirst: $("btnAddFirst"),
        viewTabs: document.querySelectorAll(".view-tab"),
        panelFilters: $("panelFilters"), btnCloseFilters: $("btnCloseFilters"),
        btnResetFilters: $("btnResetFilters"), btnApplyFilters: $("btnApplyFilters"),
        searchInput: $("searchInput"), filterType: $("filterType"),
        filterStatus: $("filterStatus"), filterPriority: $("filterPriority"), sortBy: $("sortBy"),
        btnSearch: $("btnSearch"), btnFilters: $("btnFilters"), btnExport: $("btnExport"),
        // Dream editor
        sheetEditor: $("sheetEditor"), sheetBackdrop: $("sheetBackdrop"),
        sheetTitle: $("sheetTitle"), btnCloseSheet: $("btnCloseSheet"),
        btnCancel: $("btnCancel"), btnDelete: $("btnDelete"),
        dreamForm: $("dreamForm"), dreamId: $("dreamId"), dreamTitle: $("dreamTitle"),
        dreamType: $("dreamType"), dreamPriority: $("dreamPriority"),
        dreamStatus: $("dreamStatus"), dreamBucket: $("dreamBucket"),
        dreamCost: $("dreamCost"), dreamTargetDate: $("dreamTargetDate"),
        dreamNotes: $("dreamNotes"), dreamMood: $("dreamMood"),
        // Año
        bucketYearContainer: $("bucketYearContainer"),
        yearProgress: $("yearProgress"),
        biFilterWho: $("biFilterWho"), biFilterCat: $("biFilterCat"),
        biFilterHideDone: $("biFilterHideDone"),
        // Bi editor
        sheetBi: $("sheetBi"), sheetBiBackdrop: $("sheetBiBackdrop"),
        sheetBiTitle: $("sheetBiTitle"), btnCloseBiSheet: $("btnCloseBiSheet"),
        btnCancelBi: $("btnCancelBi"), btnDeleteBi: $("btnDeleteBi"),
        biForm: $("biForm"), biId: $("biId"), biTitle: $("biTitle"),
        biCategory: $("biCategory"), biWho: $("biWho"),
        biDate: $("biDate"), biEmoji: $("biEmoji"), biPriority: $("biPriority"), biNotes: $("biNotes"),
        // Objetivos
        goalsContainer: $("goalsContainer"),
        // Goal editor
        sheetGoal: $("sheetGoal"), sheetGoalBackdrop: $("sheetGoalBackdrop"),
        sheetGoalTitle: $("sheetGoalTitle"), btnCloseGoalSheet: $("btnCloseGoalSheet"),
        btnCancelGoal: $("btnCancelGoal"), btnDeleteGoal: $("btnDeleteGoal"),
        goalForm: $("goalForm"), goalId: $("goalId"), goalTitle: $("goalTitle"),
        goalHorizon: $("goalHorizon"), goalWho: $("goalWho"),
        goalProgress: $("goalProgress"), goalProgressLabel: $("goalProgressLabel"),
        goalMilestonesList: $("goalMilestonesList"), btnAddMilestone: $("btnAddMilestone"),
        goalNotes: $("goalNotes"),
        // Year wrap
        yearWrapContainer: $("yearWrapContainer"),
        // FAB
        fabAdd: $("fabAdd"),
        // Toast
        toast: $("toast"),
      };
    },

    // =====================
    // BIND EVENTS
    // =====================
    bindEvents() {
      const s = this.state;
      const e = this.els;

      // Main tabs
      e.mainTabs?.forEach(btn => btn.addEventListener("click", () => this.setMainTab(btn.dataset.mainTab)));

      // View subtabs (Sueños)
      e.viewTabs?.forEach(btn => btn.addEventListener("click", () => this.setView(btn.dataset.view)));

      // FAB
      e.fabAdd?.addEventListener("click", () => {
        if (s.mainTab === "anio")      this.openBiSheet();
        else if (s.mainTab === "objetivos") this.openGoalSheet();
        else                           this.openSheet();
      });

      // Topbar
      e.btnSearch?.addEventListener("click", () => this.toggleFiltersPanel(true));
      e.btnFilters?.addEventListener("click", () => this.toggleFiltersPanel());
      e.btnExport?.addEventListener("click", () => this.exportData());

      // Filters
      e.btnCloseFilters?.addEventListener("click", () => this.toggleFiltersPanel(false));
      e.btnResetFilters?.addEventListener("click", () => this.resetFilters());
      e.btnApplyFilters?.addEventListener("click", () => this.applyFilters());
      if (e.searchInput) {
        const debSearch = Utils?.debounce ? Utils.debounce(() => this.applyFilters(), 250) : () => this.applyFilters();
        e.searchInput.addEventListener("input", debSearch);
      }

      // Dream sheet
      e.btnCloseSheet?.addEventListener("click", () => this.closeSheet());
      e.btnCancel?.addEventListener("click",     () => this.closeSheet());
      e.sheetBackdrop?.addEventListener("click", () => this.closeSheet());
      e.dreamForm?.addEventListener("submit",    ev => { ev.preventDefault(); this.saveDream(); });
      e.btnDelete?.addEventListener("click",     () => this.deleteDream());
      e.btnAddFirst?.addEventListener("click",   () => this.openSheet());

      // Bucket item sheet
      e.btnCloseBiSheet?.addEventListener("click", () => this.closeBiSheet());
      e.btnCancelBi?.addEventListener("click",     () => this.closeBiSheet());
      e.sheetBiBackdrop?.addEventListener("click", () => this.closeBiSheet());
      e.biForm?.addEventListener("submit", ev => { ev.preventDefault(); this.saveBucketItem(); });
      e.btnDeleteBi?.addEventListener("click", () => this.deleteBucketItem());

      // Goal sheet
      e.btnCloseGoalSheet?.addEventListener("click", () => this.closeGoalSheet());
      e.btnCancelGoal?.addEventListener("click",     () => this.closeGoalSheet());
      e.sheetGoalBackdrop?.addEventListener("click", () => this.closeGoalSheet());
      e.goalForm?.addEventListener("submit", ev => { ev.preventDefault(); this.saveGoal(); });
      e.btnDeleteGoal?.addEventListener("click", () => this.deleteGoal());
      e.btnAddMilestone?.addEventListener("click", () => this.addMilestoneField());
      e.goalProgress?.addEventListener("input", () => {
        if (e.goalProgressLabel) e.goalProgressLabel.textContent = e.goalProgress.value + "%";
      });

      // Año filters
      e.biFilterWho?.addEventListener("change", () => { s.biFilterWho = e.biFilterWho.value; this.reloadAnio(); });
      e.biFilterCat?.addEventListener("change", () => { s.biFilterCat = e.biFilterCat.value; this.reloadAnio(); });
      e.biFilterHideDone?.addEventListener("change", () => { s.biFilterHideDone = e.biFilterHideDone.checked; this.reloadAnio(); });

      // Year wrap note
      document.addEventListener("click", ev => {
        if (ev.target?.id === "btnSaveWrap") this.saveYearWrap();
      });

      // Delegación de clicks en cards
      document.addEventListener("click", ev => this.handleCardClick(ev));
      document.addEventListener("keydown", ev => {
        if (ev.key === "Escape") {
          if (s.sheetOpen)     this.closeSheet();
          if (s.biSheetOpen)   this.closeBiSheet();
          if (s.goalSheetOpen) this.closeGoalSheet();
          if (s.filtersOpen)   this.toggleFiltersPanel(false);
        }
      });
    },

    // =====================
    // HANDLE CARD CLICKS (delegated)
    // =====================
    handleCardClick(ev) {
      const btn = ev.target.closest("[data-action]");
      if (btn) {
        const action = btn.dataset.action;
        // Dream actions
        const dreamCard = btn.closest("[data-dream-id]");
        if (dreamCard) {
          const id = dreamCard.dataset.dreamId;
          if (action === "toggleDone") { this.toggleDreamDone(id); return; }
          if (action === "archive")    { this.archiveDream(id); return; }
        }
        // BucketItem actions
        const biCard = btn.closest("[data-bi-id]");
        if (biCard) {
          const id = biCard.dataset.biId;
          if (action === "toggleBiDone") { this.toggleBiDone(id); return; }
          if (action === "editBi")       { this.openBiSheet(id); return; }
        }
        // Goal actions
        const goalCard = btn.closest("[data-goal-id]");
        if (goalCard) {
          const goalId = goalCard.dataset.goalId;
          const msEl   = btn.closest("[data-ms-id]");
          if (action === "toggleMs" && msEl) { this.toggleMilestone(goalId, msEl.dataset.msId); return; }
          if (action === "editGoal")         { this.openGoalSheet(goalId); return; }
          if (action === "archiveGoal")      { this.archiveGoal(goalId); return; }
        }
        return;
      }

      // Click en card (sin botón): abrir editor
      const dreamCard = ev.target.closest("[data-dream-id]");
      if (dreamCard && !ev.target.closest(".card-actions")) { this.openSheet(dreamCard.dataset.dreamId); return; }
      const biCard    = ev.target.closest("[data-bi-id]");
      if (biCard && !ev.target.closest("button"))           { this.openBiSheet(biCard.dataset.biId); return; }
      const goalCard  = ev.target.closest("[data-goal-id]");
      if (goalCard && !ev.target.closest("button"))         { this.openGoalSheet(goalCard.dataset.goalId); return; }
    },

    // =====================
    // NAVIGATION
    // =====================
    setMainTab(tab) {
      this.state.mainTab = tab;
      this.els.mainTabs?.forEach(btn => btn.classList.toggle("active", btn.dataset.mainTab === tab));
      const sections = { suenos: this.els.tabSuenos, anio: this.els.tabAnio,
                         objetivos: this.els.tabObjetivos, wrap: this.els.tabWrap };
      for (const [key, el] of Object.entries(sections)) {
        if (el) el.classList.toggle("hidden", key !== tab);
      }
      if (tab === "anio")      this.reloadAnio();
      if (tab === "objetivos") this.reloadObjetivos();
      if (tab === "wrap")      this.reloadWrap();
      // FAB label
      if (this.els.fabAdd) {
        this.els.fabAdd.style.display = (tab === "wrap") ? "none" : "flex";
      }
    },

    setView(view) {
      this.state.view = view;
      this.els.viewTabs?.forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
      const views = { board: this.els.viewBoard, list: this.els.viewList, timeline: this.els.viewTimeline };
      for (const [key, el] of Object.entries(views)) {
        if (el) el.classList.toggle("hidden", key !== view);
      }
    },

    // =====================
    // RELOAD
    // =====================
    reload({ reason = "reload" } = {}) {
      this.state.dreams   = Store.getAll({ includeArchived: false });
      this.state.filtered = this._applyFilters(this.state.dreams);

      // Scoreboard
      this._reloadScoreboard();

      // Sueños tab
      UI?.renderAll({
        view: this.state.view,
        dreams: this.state.filtered,
        buckets: { hoy: this.els.bucketHoy, corto: this.els.bucketCorto,
                   mediano: this.els.bucketMediano, largo: this.els.bucketLargo,
                   "algun-dia": this.els.bucketAlgunDia },
        listContainer: this.els.listContainer,
        listCountEl:   this.els.listCount,
        timelineContainer: this.els.timelineContainer,
      });

      const hasItems = this.state.filtered.length > 0;
      if (this.els.emptyState) this.els.emptyState.classList.toggle("hidden", hasItems || this.state.mainTab !== "suenos");
    },

    _reloadScoreboard() {
      this.state.bucketItems = Store.getBucketItems({ year: 2026 });
      this.state.goals       = Store.getGoals();
      const sc = Analytics?.getScoreboard({
        dreams: this.state.dreams, bucketItems: this.state.bucketItems, goals: this.state.goals
      });
      UI?.renderScoreboard({ container: this.els.scoreboardContainer, scoreboard: sc });
    },

    reloadAnio() {
      this.state.bucketItems = Store.getBucketItems({ year: 2026 });
      let items = [...this.state.bucketItems];
      if (this.state.biFilterWho)    items = items.filter(bi => bi.who === this.state.biFilterWho);
      if (this.state.biFilterCat)    items = items.filter(bi => bi.category === this.state.biFilterCat);
      if (this.state.biFilterHideDone) items = items.filter(bi => !bi.done);

      UI?.renderBucketYear({ bucketItems: items, container: this.els.bucketYearContainer, year: 2026 });

      // Year progress bar
      const ys = Analytics?.getYearStats(this.state.bucketItems, { year: 2026 });
      if (this.els.yearProgress && ys) {
        const color = ys.pct >= 80 ? "#4ade80" : ys.pct >= 50 ? "#6f7cff" : ys.pct >= 25 ? "#f59e0b" : "#9aa0c3";
        this.els.yearProgress.innerHTML = `
          <div class="year-pct-bar">
            <div class="year-bar-track"><div class="year-bar-fill" style="width:${ys.pct}%;background:${color}"></div></div>
            <span class="year-pct-label">${ys.done}/${ys.total} planes • ${ys.pct}%</span>
          </div>`;
      }
    },

    reloadObjetivos() {
      this.state.goals = Store.getGoals();
      UI?.renderGoals({ goals: this.state.goals, container: this.els.goalsContainer });
    },

    reloadWrap() {
      const year    = 2026;
      const summary = Analytics?.getYearWrapSummary({
        bucketItems: Store.getBucketItems({ year }),
        goals:       Store.getGoals(),
        dreams:      Store.getAll({ includeArchived: true }),
        year,
      });
      const wrap = Store.getYearWrap(year);
      UI?.renderYearWrap({ summary, container: this.els.yearWrapContainer, note: wrap.note, year });
    },

    // =====================
    // FILTERS (Dreams)
    // =====================
    _applyFilters(dreams) {
      if (!Filters) return dreams;
      return Filters.apply(dreams, {
        query: this.state.query, type: this.state.type,
        status: this.state.status, priority: this.state.priority, sortBy: this.state.sortBy,
      });
    },

    applyFilters() {
      const e = this.els;
      this.state.query    = e.searchInput?.value  || "";
      this.state.type     = e.filterType?.value   || "";
      this.state.status   = e.filterStatus?.value || "";
      this.state.priority = e.filterPriority?.value || "";
      this.state.sortBy   = e.sortBy?.value       || "updated";
      this.state.filtered = this._applyFilters(this.state.dreams);
      this.reload({ reason: "filter" });
    },

    resetFilters() {
      const e = this.els;
      this.state.query = this.state.type = this.state.status = this.state.priority = "";
      this.state.sortBy = "updated";
      if (e.searchInput)    e.searchInput.value   = "";
      if (e.filterType)     e.filterType.value    = "";
      if (e.filterStatus)   e.filterStatus.value  = "";
      if (e.filterPriority) e.filterPriority.value= "";
      if (e.sortBy)         e.sortBy.value        = "updated";
      this.applyFilters();
    },

    toggleFiltersPanel(force) {
      const open = force !== undefined ? force : !this.state.filtersOpen;
      this.state.filtersOpen = open;
      this.els.panelFilters?.classList.toggle("hidden", !open);
      if (open) setTimeout(() => this.els.searchInput?.focus(), 50);
    },

    openFiltersPanel: function(open = true) { this.toggleFiltersPanel(open); },

    // =====================
    // DREAM CRUD
    // =====================
    openSheet(id = null) {
      this.state.editingId = id;
      this.state.sheetOpen = true;
      const d = id ? Store.getById(id) : null;
      if (this.els.sheetTitle) this.els.sheetTitle.textContent = d ? "Editar sueño" : "Nuevo sueño";
      if (this.els.dreamId)     this.els.dreamId.value     = d?.id        || "";
      if (this.els.dreamTitle)  this.els.dreamTitle.value  = d?.title     || "";
      if (this.els.dreamType)   this.els.dreamType.value   = d?.type      || "viajar";
      if (this.els.dreamPriority) this.els.dreamPriority.value = d?.priority || "media";
      if (this.els.dreamStatus) this.els.dreamStatus.value = d?.status    || "idea";
      if (this.els.dreamBucket) this.els.dreamBucket.value = d?.bucket    || "hoy";
      if (this.els.dreamCost)   this.els.dreamCost.value   = d?.cost      || "";
      if (this.els.dreamTargetDate) this.els.dreamTargetDate.value = d?.targetDate || "";
      if (this.els.dreamNotes)  this.els.dreamNotes.value  = d?.notes     || "";
      if (this.els.dreamMood)   this.els.dreamMood.value   = d?.mood      || "";
      this.els.btnDelete?.classList.toggle("hidden", !id);
      this.els.sheetEditor?.classList.remove("hidden");
      document.body.style.overflow = "hidden";
      setTimeout(() => this.els.dreamTitle?.focus(), 80);
    },

    closeSheet() {
      this.state.sheetOpen  = false;
      this.state.editingId  = null;
      this.els.sheetEditor?.classList.add("hidden");
      document.body.style.overflow = "";
    },

    saveDream() {
      if (this.state.busySave) return;
      this.state.busySave = true;
      const id = this.els.dreamId?.value || "";
      const draft = {
        id:         id || undefined,
        title:      this.els.dreamTitle?.value      || "",
        type:       this.els.dreamType?.value       || "viajar",
        priority:   this.els.dreamPriority?.value   || "media",
        status:     this.els.dreamStatus?.value     || "idea",
        bucket:     this.els.dreamBucket?.value     || "hoy",
        cost:       this.els.dreamCost?.value       || "",
        targetDate: this.els.dreamTargetDate?.value || "",
        notes:      this.els.dreamNotes?.value      || "",
        mood:       this.els.dreamMood?.value       || "",
      };
      const v = Models?.validate?.(draft) || { ok: true };
      if (!v.ok) { this.showToast(v.error || "Revisa los datos."); this.state.busySave = false; return; }
      const norm = Models?.normalize?.(draft) || draft;
      const r = Store.upsert(norm);
      this.state.busySave = false;
      if (!r.ok) { this.showToast("Error al guardar. Revisa el almacenamiento."); return; }
      this.closeSheet();
      this.reload({ reason: "save" });
      this.showToast(id ? "✅ Actualizado" : "✨ Sueño guardado");
    },

    deleteDream() {
      const id = this.els.dreamId?.value;
      if (!id) return;
      if (!confirm("¿Eliminar este sueño? No hay deshacer.")) return;
      Store.remove(id);
      this.closeSheet();
      this.reload({ reason: "delete" });
      this.showToast("🗑️ Eliminado");
    },

    toggleDreamDone(id) {
      const d = Store.getById(id);
      if (!d) return;
      const newStatus = d.status === "listo" ? "idea" : "listo";
      Store.upsert({ ...d, status: newStatus });
      this.reload({ reason: "toggle" });
      this.showToast(newStatus === "listo" ? "✅ ¡Listo!" : "↩️ Reabierto");
    },

    archiveDream(id) {
      Store.archive(id, true);
      this.reload({ reason: "archive" });
      this.showToast("🗄️ Archivado");
    },

    // =====================
    // BUCKET ITEM CRUD
    // =====================
    openBiSheet(id = null) {
      this.state.editingBiId = id;
      this.state.biSheetOpen = true;
      const bi = id ? Store.getBucketItemById(id) : null;
      if (this.els.sheetBiTitle) this.els.sheetBiTitle.textContent = bi ? "Editar plan" : "Nuevo plan para el año";
      if (this.els.biId)       this.els.biId.value       = bi?.id       || "";
      if (this.els.biTitle)    this.els.biTitle.value     = bi?.title    || "";
      if (this.els.biCategory) this.els.biCategory.value  = bi?.category || "concierto";
      if (this.els.biWho)      this.els.biWho.value       = bi?.who      || "ambos";
      if (this.els.biDate)     this.els.biDate.value      = bi?.targetDate || "";
      if (this.els.biEmoji)    this.els.biEmoji.value     = bi?.emoji    || "";
      if (this.els.biPriority) this.els.biPriority.value  = bi?.priority || "media";
      if (this.els.biNotes)    this.els.biNotes.value     = bi?.notes    || "";
      this.els.btnDeleteBi?.classList.toggle("hidden", !id);
      this.els.sheetBi?.classList.remove("hidden");
      document.body.style.overflow = "hidden";
      setTimeout(() => this.els.biTitle?.focus(), 80);
    },

    closeBiSheet() {
      this.state.biSheetOpen  = false;
      this.state.editingBiId  = null;
      this.els.sheetBi?.classList.add("hidden");
      document.body.style.overflow = "";
    },

    saveBucketItem() {
      if (this.state.busySave) return;
      this.state.busySave = true;
      const id = this.els.biId?.value || "";
      const draft = {
        id:         id || undefined,
        title:      this.els.biTitle?.value     || "",
        category:   this.els.biCategory?.value  || "otro",
        who:        this.els.biWho?.value       || "ambos",
        targetDate: this.els.biDate?.value      || "",
        emoji:      this.els.biEmoji?.value     || "",
        priority:   this.els.biPriority?.value  || "media",
        notes:      this.els.biNotes?.value     || "",
        year:       2026,
      };
      // Keep done status if editing
      if (id) {
        const existing = Store.getBucketItemById(id);
        if (existing) { draft.done = existing.done; draft.doneAt = existing.doneAt; }
      }
      const v = Models?.BucketItem?.validate?.(draft) || { ok: true };
      if (!v.ok) { this.showToast(v.error || "Revisa los datos."); this.state.busySave = false; return; }
      const norm = Models?.BucketItem?.normalize?.(draft) || draft;
      const r = Store.upsertBucketItem(norm);
      this.state.busySave = false;
      if (!r.ok) { this.showToast("Error al guardar."); return; }
      this.closeBiSheet();
      this.reloadAnio();
      this._reloadScoreboard();
      this.showToast(id ? "✅ Plan actualizado" : "🎉 Plan agregado al año");
    },

    deleteBucketItem() {
      const id = this.els.biId?.value;
      if (!id || !confirm("¿Eliminar este plan?")) return;
      Store.removeBucketItem(id);
      this.closeBiSheet();
      this.reloadAnio();
      this._reloadScoreboard();
      this.showToast("🗑️ Eliminado");
    },

    toggleBiDone(id) {
      Store.toggleBucketDone(id);
      this.reloadAnio();
      this._reloadScoreboard();
      const bi = Store.getBucketItemById(id);
      this.showToast(bi?.done ? "🎉 ¡Hecho!" : "↩️ Desmarcado");
    },

    // =====================
    // GOAL CRUD
    // =====================
    openGoalSheet(id = null) {
      this.state.editingGoalId = id;
      this.state.goalSheetOpen = true;
      const g = id ? Store.getGoalById(id) : null;
      if (this.els.sheetGoalTitle) this.els.sheetGoalTitle.textContent = g ? "Editar objetivo" : "Nuevo objetivo";
      if (this.els.goalId)       this.els.goalId.value      = g?.id       || "";
      if (this.els.goalTitle)    this.els.goalTitle.value    = g?.title    || "";
      if (this.els.goalHorizon)  this.els.goalHorizon.value  = g?.horizon  || "1y";
      if (this.els.goalWho)      this.els.goalWho.value      = g?.who      || "ambos";
      if (this.els.goalProgress) { this.els.goalProgress.value = g?.progress ?? 0; }
      if (this.els.goalProgressLabel) this.els.goalProgressLabel.textContent = (g?.progress ?? 0) + "%";
      if (this.els.goalNotes)    this.els.goalNotes.value    = g?.notes    || "";
      this._renderMilestoneFields(g?.milestones || []);
      this.els.btnDeleteGoal?.classList.toggle("hidden", !id);
      this.els.sheetGoal?.classList.remove("hidden");
      document.body.style.overflow = "hidden";
      setTimeout(() => this.els.goalTitle?.focus(), 80);
    },

    closeGoalSheet() {
      this.state.goalSheetOpen  = false;
      this.state.editingGoalId  = null;
      this.els.sheetGoal?.classList.add("hidden");
      document.body.style.overflow = "";
    },

    _renderMilestoneFields(milestones = []) {
      const container = this.els.goalMilestonesList;
      if (!container) return;
      container.innerHTML = "";
      milestones.forEach((m, i) => this._addMilestoneFieldRow(m.text, m.id, m.done));
    },

    _addMilestoneFieldRow(text = "", id = "", done = false) {
      const container = this.els.goalMilestonesList;
      if (!container) return;
      const row = document.createElement("div");
      row.className = "ms-editor-row";
      row.innerHTML = `
        <input type="text" class="ms-input" value="${text.replace(/"/g,'&quot;')}" placeholder="Hito..." data-ms-id="${id}" data-ms-done="${done}" />
        <button type="button" class="mini-btn ms-remove-btn" aria-label="Eliminar hito">✕</button>`;
      row.querySelector(".ms-remove-btn").addEventListener("click", () => row.remove());
      container.appendChild(row);
    },

    addMilestoneField() {
      this._addMilestoneFieldRow();
    },

    _collectMilestones() {
      const rows = this.els.goalMilestonesList?.querySelectorAll(".ms-editor-row") || [];
      const ms = [];
      rows.forEach(row => {
        const input = row.querySelector(".ms-input");
        const text  = input?.value?.trim();
        if (!text) return;
        ms.push({
          id:   input.dataset.msId || ("ms_" + Math.random().toString(16).slice(2)),
          text,
          done: input.dataset.msDone === "true",
        });
      });
      return ms;
    },

    saveGoal() {
      if (this.state.busySave) return;
      this.state.busySave = true;
      const id = this.els.goalId?.value || "";
      const draft = {
        id:         id || undefined,
        title:      this.els.goalTitle?.value    || "",
        horizon:    this.els.goalHorizon?.value  || "1y",
        who:        this.els.goalWho?.value      || "ambos",
        progress:   Number(this.els.goalProgress?.value) || 0,
        milestones: this._collectMilestones(),
        notes:      this.els.goalNotes?.value    || "",
      };
      const v = Models?.Goal?.validate?.(draft) || { ok: true };
      if (!v.ok) { this.showToast(v.error || "Revisa los datos."); this.state.busySave = false; return; }
      const norm = Models?.Goal?.normalize?.(draft) || draft;
      const r = Store.upsertGoal(norm);
      this.state.busySave = false;
      if (!r.ok) { this.showToast("Error al guardar."); return; }
      this.closeGoalSheet();
      this.reloadObjetivos();
      this._reloadScoreboard();
      this.showToast(id ? "✅ Objetivo actualizado" : "🏔️ Objetivo creado");
    },

    deleteGoal() {
      const id = this.els.goalId?.value;
      if (!id || !confirm("¿Eliminar este objetivo?")) return;
      Store.removeGoal(id);
      this.closeGoalSheet();
      this.reloadObjetivos();
      this._reloadScoreboard();
      this.showToast("🗑️ Eliminado");
    },

    archiveGoal(id) {
      Store.archiveGoal(id);
      this.reloadObjetivos();
      this._reloadScoreboard();
      this.showToast("🗄️ Objetivo archivado");
    },

    toggleMilestone(goalId, msId) {
      Store.toggleMilestone(goalId, msId);
      this.reloadObjetivos();
      this._reloadScoreboard();
    },

    // =====================
    // YEAR WRAP
    // =====================
    saveYearWrap() {
      const note = document.getElementById("yearWrapNote")?.value || "";
      Store.saveYearWrap(2026, note);
      this.showToast("✍️ Nota guardada");
    },

    // =====================
    // EXPORT
    // =====================
    exportData() {
      const json  = Store.exportJSON();
      if (!json) { this.showToast("Error al exportar."); return; }
      const blob  = new Blob([json], { type: "application/json" });
      const url   = URL.createObjectURL(blob);
      const a     = document.createElement("a");
      a.href      = url;
      a.download  = `dreamvault_${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      this.showToast("⤴️ Exportado");
    },

    // =====================
    // TOAST
    // =====================
    showToast(msg, duration = 2200) {
      const t = this.els.toast;
      if (!t) return;
      const now = Date.now();
      if (now - this.state.lastToast < 400) return;
      this.state.lastToast = now;
      t.textContent = msg;
      t.classList.remove("hidden");
      t.classList.add("show");
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        t.classList.remove("show");
        setTimeout(() => t.classList.add("hidden"), 300);
      }, duration);
    },

    // =====================
    // STORE SYNC
    // =====================
    installStoreSync() {
      if (this._unsubStore) this._unsubStore();
      this._unsubStore = Store.onChange?.(({ reason }) => {
        if (reason === "external_change") {
          this.loadAll();
          this.reload({ reason: "sync" });
          if (this.state.mainTab === "anio")      this.reloadAnio();
          if (this.state.mainTab === "objetivos") this.reloadObjetivos();
        }
      });
    },
  };

  // Bootstrap
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => App.init());
  } else {
    App.init();
  }

  window.App = App;
})();
