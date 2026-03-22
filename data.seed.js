/* =========================
   DreamVault - data.seed.js (v2.0)
   Datos de ejemplo: Dreams + BucketItems + Goals
========================= */

(() => {
  "use strict";

  const Seed = {
    run() {
      if (!window.Store) return;
      this._seedDreams();
      this._seedBucket();
      this._seedGoals();
    },

    _dateFromNow(days) {
      const d = new Date();
      d.setDate(d.getDate() + Number(days || 0));
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    },

    _dateInYear(month, day) {
      return `2026-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    },

    _seedDreams() {
      if (Store.getAll({ includeArchived: true }).length > 0) return;
      const now = Date.now();
      const day = 86400000;
      const seeds = [
        { id: "seed_1", title: "Viaje a Villa de Leyva",        type: "viajar",      priority: "alta",  status: "idea",      bucket: "corto",    cost: 1200000, targetDate: this._dateFromNow(30),  notes: "Fin de semana largo.", mood: "✈️🌿", archived: false, createdAt: now - day*10, updatedAt: now - day*3 },
        { id: "seed_2", title: "Comprar consola retro",          type: "comprar",     priority: "media", status: "planeando", bucket: "mediano",   cost: 850000,  targetDate: this._dateFromNow(90),  notes: "Emulación vs hardware.", mood: "🎮", archived: false, createdAt: now - day*20, updatedAt: now - day*5 },
        { id: "seed_3", title: "Crear proyecto creativo juntos", type: "proyecto",    priority: "alta",  status: "progreso",  bucket: "largo",     cost: "",      targetDate: "",                     notes: "Arte + tecnología + educación.", mood: "🎭✨", archived: false, createdAt: now - day*25, updatedAt: now - day*1 },
        { id: "seed_4", title: "Retiro en la naturaleza",        type: "experiencia", priority: "baja",  status: "idea",      bucket: "algun-dia", cost: 600000,  targetDate: "",                     notes: "Silencio, caminatas, sin celular.", mood: "🌿🧘", archived: false, createdAt: now - day*40, updatedAt: now - day*15 },
        { id: "seed_5", title: "Mejorar espacio de trabajo",     type: "hogar",       priority: "media", status: "planeando", bucket: "corto",     cost: 450000,  targetDate: this._dateFromNow(14),  notes: "Lámpara, silla, cables.", mood: "🖥️", archived: false, createdAt: now - day*12, updatedAt: now - day*2 },
        { id: "seed_6", title: "Rutina de movimiento semanal",   type: "salud",       priority: "alta",  status: "listo",     bucket: "hoy",       cost: "",      targetDate: this._dateFromNow(-3),  notes: "3 días a la semana.", mood: "💪", archived: false, createdAt: now - day*60, updatedAt: now - day*3 },
      ];
      seeds.forEach(d => Store.upsert(d));
    },

    _seedBucket() {
      if (Store.getBucketItems({ year: 2026 }).length > 0) return;
      const items = [
        { id: "bi_1",  title: "Concierto de Bomba Estéreo",   category: "concierto", emoji: "🎵", who: "ambos", targetDate: this._dateInYear(4, 18), priority: "alta",  done: false, notes: "Conseguir boletas antes de que se agoten." },
        { id: "bi_2",  title: "Festival de música electrónica",category: "festival",  emoji: "🎛️", who: "ambos", targetDate: this._dateInYear(7, 12), priority: "media", done: false, notes: "" },
        { id: "bi_3",  title: "Viaje a Cartagena",            category: "viaje",     emoji: "🏖️", who: "ambos", targetDate: this._dateInYear(6, 15), priority: "alta",  done: false, notes: "Buscar hotel en el centro histórico." },
        { id: "bi_4",  title: "Viaje a San Gil",              category: "viaje",     emoji: "🚣", who: "ambos", targetDate: this._dateInYear(9,  5), priority: "media", done: false, notes: "Rafting + senderismo." },
        { id: "bi_5",  title: "Ver Dune 3 en cine",           category: "pelicula",  emoji: "🎬", who: "ambos", targetDate: "",                      priority: "baja",  done: false, notes: "" },
        { id: "bi_6",  title: "Cena en El Cielo de Bogotá",   category: "restaurante",emoji: "🍷",who: "ambos", targetDate: this._dateInYear(12,31), priority: "media", done: false, notes: "Reservar con anticipación." },
        { id: "bi_7",  title: "Stand-up comedy en vivo",      category: "show",      emoji: "😂", who: "ambos", targetDate: "",                      priority: "baja",  done: false, notes: "" },
        { id: "bi_8",  title: "Curso de fotografía analógica", category: "otro",     emoji: "📷", who: "alek",  targetDate: this._dateInYear(3, 20), priority: "media", done: true,  notes: "Ya inscrito." },
      ].map(item => ({ ...item, year: 2026 }));
      items.forEach(bi => Store.upsertBucketItem(bi));
    },

    _seedGoals() {
      if (Store.getGoals({ includeArchived: true }).length > 0) return;
      const goals = [
        {
          id: "goal_1", title: "Consolidar Musicala como proyecto principal",
          horizon: "1y", progress: 35, who: "alek",
          notes: "Llegar a ingresos consistentes que cubran gastos básicos.",
          milestones: [
            { id: "ms_1a", text: "Definir oferta de valor clara",        done: true  },
            { id: "ms_1b", text: "Conseguir los primeros 5 estudiantes", done: true  },
            { id: "ms_1c", text: "Lanzar presencia web",                 done: false },
            { id: "ms_1d", text: "Primer mes con ingresos estables",     done: false },
          ],
        },
        {
          id: "goal_2", title: "Ahorrar para mudarnos a apartamento propio",
          horizon: "3y", progress: 15, who: "ambos",
          notes: "Barrio por definir. Mínimo 2 cuartos y buen espacio de trabajo.",
          milestones: [
            { id: "ms_2a", text: "Abrir cuenta de ahorro compartida",   done: true  },
            { id: "ms_2b", text: "Ahorro mensual automático activo",     done: false },
            { id: "ms_2c", text: "Alcanzar el 30% del enganche",        done: false },
            { id: "ms_2d", text: "Alcanzar el 100% del enganche",       done: false },
          ],
        },
        {
          id: "goal_3", title: "Grabar y lanzar un EP juntos",
          horizon: "1y", progress: 10, who: "ambos",
          notes: "4-5 canciones. Producción casera o estudio pequeño.",
          milestones: [
            { id: "ms_3a", text: "Tener 5 canciones terminadas en borrador", done: true  },
            { id: "ms_3b", text: "Grabar demo de la primera canción",         done: false },
            { id: "ms_3c", text: "Masterizar y subir a plataformas",          done: false },
          ],
        },
        {
          id: "goal_4", title: "Viajar a Europa por primera vez",
          horizon: "3y", progress: 5, who: "ambos",
          notes: "España e Italia como primera opción. Mínimo 3 semanas.",
          milestones: [
            { id: "ms_4a", text: "Definir itinerario base",    done: false },
            { id: "ms_4b", text: "Pasaportes actualizados",    done: true  },
            { id: "ms_4c", text: "Ahorro específico del viaje",done: false },
            { id: "ms_4d", text: "Comprar tiquetes",           done: false },
          ],
        },
        {
          id: "goal_5", title: "Aprender un idioma nuevo (portugués o francés)",
          horizon: "5y", progress: 0, who: "alek",
          notes: "B2 mínimo. Empezar con Duolingo + curso online.",
          milestones: [
            { id: "ms_5a", text: "Completar curso A1 online", done: false },
            { id: "ms_5b", text: "Nivel A2 certificado",      done: false },
            { id: "ms_5c", text: "Conversación básica fluida",done: false },
          ],
        },
      ];
      goals.forEach(g => Store.upsertGoal(g));
    },
  };

  window.Seed = Seed;

  // Auto-run si Store ya está disponible
  if (window.Store) {
    Seed.run();
  }
})();
