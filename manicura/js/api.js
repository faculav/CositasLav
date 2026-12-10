/* =====================================================================
   ABARU · Acceso a datos, compartido por la landing y el panel.
   - Con config.js completo: habla con Supabase (REST + Auth).
   - Sin config: MODO DEMO, una base de prueba guardada en este navegador
     que aplica las mismas reglas que la base real.
   Fechas y horas: texto "AAAA-MM-DDTHH:MM:SS", hora local de Uruguay.
   ===================================================================== */
(() => {
  const C = window.ABARU_CONFIG || {};
  const BASE = String(C.supabaseUrl || "").trim().replace(/\/+$/, "");
  const KEY = String(C.supabaseKey || "").trim();
  const modo = BASE && KEY ? "supabase" : "demo";

  /* ---------- utilidades comunes ---------- */
  const pad = n => String(n).padStart(2, "0");
  const fh = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
  const fd = d => fh(d).slice(0, 10);
  const leerFecha = s => { const [a, b = "00:00:00"] = String(s).replace(" ", "T").split("T"); const [y, m, d] = a.split("-").map(Number); const [h, mi, se] = b.split(":").map(Number); return new Date(y, m - 1, d, h || 0, mi || 0, parseInt(se) || 0); };
  const norm = s => fh(leerFecha(s));            // cualquier timestamp → "AAAA-MM-DDTHH:MM:00"
  const hhmm = t => String(t).slice(0, 5);
  const aMin = t => { const [h, m] = hhmm(t).split(":").map(Number); return h * 60 + m; };
  const soloDig = s => String(s || "").replace(/\D/g, "");
  // "abaru 7k2m 9xqp" -> "ABARU-7K2M-9XQP"
  const normCodigo = c => { const x = String(c || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(); return x.length === 13 && x.startsWith("ABARU") ? `ABARU-${x.slice(5, 9)}-${x.slice(9)}` : x; };
  const nuevoCodigo = () => { const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ", r = crypto.getRandomValues(new Uint8Array(8)); const t = [...r].map(n => A[n % 32]).join(""); return `ABARU-${t.slice(0, 4)}-${t.slice(4)}`; };
  const espera = (v, ms = 120) => new Promise(r => setTimeout(() => r(v), ms));
  const MENSAJES = {
    OCUPADO: "Ese horario se acaba de ocupar. Elegí otro, por favor.",
    FUERA_DE_HORARIO: "Ese horario ya no está disponible.",
    DATOS: "Revisá tu nombre y tu celular.",
    SERVICIO: "Ese servicio ya no está disponible. Recargá la página.",
    LIMITE: "Ya tenés varios turnos agendados. Escribinos por WhatsApp.",
    RED: "No hay conexión. Probá de nuevo en un momento.",
    SESION: "Tu sesión venció. Entrá de nuevo.",
    CREDENCIALES: "Email o contraseña incorrectos.",
    NO_AUTORIZADO: "Este usuario no tiene acceso al panel.",
    TARJETA: "No encontramos esa tarjeta, o ya no tiene saldo. Revisá el código.",
    SALDO: "No alcanza el saldo de la tarjeta.",
    RESENA_NO_DISPONIBLE: "Este link de reseña no es válido o el turno todavía no pasó.",
    RESENA_YA_EXISTE: "Ya recibimos tu reseña. ¡Gracias!",
    RESENAS_LLENO: "Ahora no podemos recibir más reseñas. Probá de nuevo en unos días.",
    ERROR: "Algo salió mal. Probá de nuevo.",
  };
  class ApiError extends Error {
    constructor(code, detalle) { super(MENSAJES[code] || MENSAJES.ERROR); this.code = code; this.detalle = detalle; }
  }

  /* =================================================================
     SUPABASE
     ================================================================= */
  function crearSupabase() {
    const SES = "abaru-sesion";
    let ses = null;
    try { ses = JSON.parse(localStorage.getItem(SES) || "null"); } catch {}
    const guardarSes = j => {
      ses = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() / 1000 + (j.expires_in || 3600), email: j.user?.email || ses?.email || "" };
      try { localStorage.setItem(SES, JSON.stringify(ses)); } catch {}
    };
    const borrarSes = () => { ses = null; try { localStorage.removeItem(SES); } catch {} };
    let renovando = null;

    async function http(path, { method = "GET", body, auth = false, prefer, base = "/rest/v1", reintentar } = {}) {
      const headers = { apikey: KEY, "Content-Type": "application/json", Authorization: "Bearer " + KEY };
      if (auth) { await asegurar(); headers.Authorization = "Bearer " + ses.access_token; }
      if (prefer) headers.Prefer = prefer;
      // lecturas: hasta 4 intentos con espera creciente y 9 s de límite cada uno (la red del celular falla a veces)
      const intentos = reintentar ?? (method === "GET" ? 4 : 1);
      let r;
      for (let i = 0; ; i++) {
        const ctl = typeof AbortController === "function" ? new AbortController() : null;
        const t = ctl && setTimeout(() => ctl.abort(), 9000);
        try {
          r = await fetch(BASE + base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl?.signal, cache: "no-store" });
          clearTimeout(t);
          if (r.status >= 500 && i + 1 < intentos) throw new Error("HTTP " + r.status);
          break;
        } catch (e) {
          clearTimeout(t);
          if (i + 1 >= intentos) throw new ApiError("RED", e.message);
          await new Promise(ok => setTimeout(ok, [500, 1200, 2500][i] || 2500));
        }
      }
      const txt = await r.text(); let j = null;
      try { j = txt ? JSON.parse(txt) : null; } catch {}
      if (!r.ok) {
        const m = String((j && (j.message || j.msg || j.error_description || j.error)) || r.statusText);
        if (auth && (r.status === 401 || /JWT/.test(m))) { borrarSes(); throw new ApiError("SESION", m); }
        let code = j && j.code === "23P01" ? "OCUPADO" : Object.keys(MENSAJES).find(c => m.includes(c));
        if (!code && base === "/auth/v1" && (r.status === 400 || r.status === 401)) code = "CREDENCIALES";
        throw new ApiError(code || "ERROR", m);
      }
      return j;
    }
    async function asegurar() {
      if (!ses) throw new ApiError("SESION");
      if (ses.expires_at - 60 > Date.now() / 1000) return;
      renovando = renovando || http("/token?grant_type=refresh_token", { method: "POST", base: "/auth/v1", body: { refresh_token: ses.refresh_token } })
        .then(guardarSes).catch(e => { borrarSes(); throw new ApiError("SESION", e.message); }).finally(() => { renovando = null; });
      await renovando;
    }
    const q = encodeURIComponent;
    const conHoras = h => h.map(x => ({ ...x, inicio: hhmm(x.inicio), fin: hhmm(x.fin) }));
    const conFechas = l => l.map(x => ({ ...x, inicio: norm(x.inicio), fin: norm(x.fin) }));

    return {
      modo,
      async cargar() {
        const [a, h, s] = await Promise.all([
          http("/ajustes?select=*&id=eq.1"),
          http("/horarios?select=dia,inicio,fin&order=dia,inicio"),
          http("/servicios?select=*&activo=is.true&order=orden,id"),
        ]);
        return { ajustes: a[0] || {}, horarios: conHoras(h), servicios: s };
      },
      async ocupado(desde, hasta) { return conFechas(await http("/rpc/ocupado", { method: "POST", body: { desde, hasta }, reintentar: 4 }) || []); },
      reservar: p => http("/rpc/reservar", { method: "POST", body: {
        p_inicio: p.inicio, p_servicios: p.servicios, p_nombre: p.nombre, p_telefono: p.telefono, p_nota: p.nota || "", p_inspo: p.inspo || [], p_tarjeta: p.tarjeta || "" } }),
      async verTarjeta(c) { const r = await http("/rpc/ver_tarjeta", { method: "POST", body: { p_codigo: c }, reintentar: 3 }); if (!r?.length) throw new ApiError("TARJETA"); return r[0]; },

      resenas: () => http("/rpc/resenas_publicas", { method: "POST", body: {}, reintentar: 3 }),
      async turnoParaResena(id) { const r = await http("/rpc/turno_para_resena", { method: "POST", body: { p_reserva: id }, reintentar: 3 }); if (!r?.length) throw new ApiError("RESENA_NO_DISPONIBLE"); return { ...r[0], inicio: norm(r[0].inicio) }; },
      dejarResena: (id, estrellas, texto) => http("/rpc/dejar_resena", { method: "POST", body: { p_reserva: id, p_estrellas: estrellas, p_texto: texto || "" } }),
      dejarResenaWeb: (nombre, telefono, estrellas, texto) => http("/rpc/dejar_resena_web", { method: "POST", body: { p_nombre: nombre, p_telefono: telefono, p_estrellas: estrellas, p_texto: texto || "" } }),

      sesion: () => ses && { email: ses.email },
      async entrar(email, clave) {
        guardarSes(await http("/token?grant_type=password", { method: "POST", base: "/auth/v1", body: { email: email.trim(), password: clave } }));
        if (!(await http("/rpc/es_admin", { method: "POST", body: {}, auth: true }))) { await this.salir(); throw new ApiError("NO_AUTORIZADO"); }
        return this.sesion();
      },
      async salir() { try { if (ses) await http("/logout", { method: "POST", base: "/auth/v1", auth: true }); } catch {} borrarSes(); },
      cambiarClave: clave => http("/user", { method: "PUT", base: "/auth/v1", auth: true, body: { password: clave } }),

      admin: {
        reservas: async (desde, hasta) => conFechas(await http(`/reservas?select=*&inicio=gte.${q(desde)}&inicio=lt.${q(hasta)}&order=inicio`, { auth: true })),
        crearReserva: async o => conFechas(await http("/reservas", { method: "POST", auth: true, prefer: "return=representation", body: o }))[0],
        actualizarReserva: async (id, c) => conFechas(await http(`/reservas?id=eq.${q(id)}`, { method: "PATCH", auth: true, prefer: "return=representation", body: c }))[0],
        bloqueos: async (desde, hasta) => conFechas(await http(`/bloqueos?select=*&fin=gt.${q(desde)}&inicio=lt.${q(hasta)}&order=inicio`, { auth: true })),
        crearBloqueo: async o => conFechas(await http("/bloqueos", { method: "POST", auth: true, prefer: "return=representation", body: o }))[0],
        borrarBloqueo: id => http(`/bloqueos?id=eq.${q(id)}`, { method: "DELETE", auth: true }),
        servicios: () => http("/servicios?select=*&order=orden,id", { auth: true }),
        guardarServicio: async o => { const { id, ...c } = o;
          return (await http(id ? `/servicios?id=eq.${q(id)}` : "/servicios", { method: id ? "PATCH" : "POST", auth: true, prefer: "return=representation", body: c }))[0]; },
        borrarServicio: id => http(`/servicios?id=eq.${q(id)}`, { method: "DELETE", auth: true }),
        horarios: async () => conHoras(await http("/horarios?select=dia,inicio,fin&order=dia,inicio", { auth: true })),
        guardarHorarios: lista => http("/rpc/guardar_horarios", { method: "POST", auth: true, body: { p: lista } }),
        ajustes: async () => (await http("/ajustes?select=*&id=eq.1", { auth: true }))[0] || {},
        guardarAjustes: async c => (await http("/ajustes?id=eq.1", { method: "PATCH", auth: true, prefer: "return=representation", body: c }))[0],
        resenas: () => http("/resenas?select=*&order=creada.desc", { auth: true }),
        actualizarResena: async (id, c) => (await http(`/resenas?id=eq.${q(id)}`, { method: "PATCH", auth: true, prefer: "return=representation", body: c }))[0],
        borrarResena: id => http(`/resenas?id=eq.${q(id)}`, { method: "DELETE", auth: true }),
        agregarResena: async c => (await http("/resenas", { method: "POST", auth: true, prefer: "return=representation", body: { reserva_id: null, servicio: "", texto: "", ...c, origen: "estudio", visible: true, pendiente: false } }))[0],
        tarjetas: () => http("/tarjetas?select=*&order=creada.desc", { auth: true }),
        async crearTarjeta(o) {
          for (let i = 0; i < 3; i++) {
            try { return (await http("/tarjetas", { method: "POST", auth: true, prefer: "return=representation", body: { ...o, codigo: nuevoCodigo(), saldo: o.saldo_inicial } }))[0]; }
            catch (e) { if (!/duplicate|unique/i.test(e.detalle || "") || i === 2) throw e; }
          }
        },
        actualizarTarjeta: async (id, c) => (await http(`/tarjetas?id=eq.${q(id)}`, { method: "PATCH", auth: true, prefer: "return=representation", body: c }))[0],
        moverTarjeta: (id, monto, nota, reserva) => http("/rpc/mover_tarjeta", { method: "POST", auth: true, body: { p_id: id, p_monto: monto, p_nota: nota || "", p_reserva: reserva || null } }),
        movimientos: id => http(`/tarjeta_movs?select=*&tarjeta_id=eq.${q(id)}&order=creado.desc`, { auth: true }),
      },
    };
  }

  /* =================================================================
     MODO DEMO (misma forma y mismas reglas, en localStorage)
     ================================================================= */
  function crearDemo() {
    const LS = "abaru-demo-v1";
    let memoria = null;
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    const HOR = [[1, "08:00", "11:00"], [1, "18:30", "21:30"], [2, "18:30", "21:30"], [3, "18:30", "21:30"], [4, "18:30", "21:30"], [5, "08:00", "11:00"], [5, "18:30", "21:30"], [6, "09:00", "19:00"]]
      .map(([dia, inicio, fin], i) => ({ id: i + 1, dia, inicio, fin }));
    const SERV = [
      ["Uñas acrílicas", "Extensión en acrílico, el largo y la forma que quieras.", 120, 1350, "img/trabajos/trabajo-4.jpg"],
      ["Soft gel", "Extensión con tips de soft gel, liviana y natural.", 90, 1100, "img/trabajos/trabajo-6.jpg"],
      ["Kapping", "Refuerzo sobre tu uña natural.", 90, 950, "img/trabajos/trabajo-1.jpg"],
      ["Esmaltado semipermanente", "Color de larga duración con brillo.", 60, 800, "img/trabajos/trabajo-3.jpg"],
      ["Manicuría rusa + esmaltado común", "Limpieza profunda de cutículas.", 60, 550, "img/trabajos/trabajo-5.jpg"],
      ["Estética de pie", "Limpieza, limado, cutículas e hidratación de pies.", 60, 800, "img/servicio-pies.jpg"],
    ].map(([nombre, descripcion, minutos, precio, foto], i) => ({ id: i + 1, nombre, descripcion, minutos, precio, sena: 0, foto, orden: i + 1, activo: true }));

    function semilla() {
      const db = {
        ajustes: { id: 1, whatsapp: "59893407510", instagram: "https://www.instagram.com/abaru_nails/", direccion: "Lomas de Solymar, km 26 sobre Av. Giannattasio. Manzana 305, Solar 7.",
          maps_link: "https://www.google.com/maps/search/?api=1&query=Lomas+de+Solymar+Giannattasio+km+26+Canelones", nota_precios: "Precios base: pueden variar según el diseño y el largo.",
          intervalo_min: 30, anticipacion_horas: 3, dias_adelante: 45, max_reservas_por_telefono: 3 },
        horarios: HOR, servicios: SERV, reservas: [], bloqueos: [], sec: { horarios: 9, servicios: SERV.length + 1, bloqueos: 1 },
      };
      // turnos de ejemplo para que la agenda no arranque vacía
      const gente = [["Lucía Fernández", "099 412 330", 1, "Almendradas, largo medio"], ["Sofía Rodríguez", "098 225 117", 4, ""], ["Camila Pereira", "091 734 662", 2, "Vengo con acrílico de otro lado"],
        ["Valentina Silva", "094 118 905", 5, ""], ["Martina González", "099 870 241", 3, "Francesita blanca"], ["Agustina López", "092 556 018", 4, ""], ["Florencia Díaz", "098 301 774", 1, "Cat eye rosa"]];
      const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
      let k = 0;
      for (let dd = -3; dd < 12 && k < gente.length + 2; dd++) {
        const d = new Date(hoy); d.setDate(d.getDate() + dd);
        const fr = HOR.filter(h => h.dia === d.getDay());
        if (!fr.length || dd === 0) continue;
        const f = fr[fr.length - 1], s = SERV[(gente[k % gente.length][2]) - 1];
        const ini = new Date(d); ini.setHours(0, aMin(f.inicio), 0, 0);
        const fin = new Date(ini.getTime() + s.minutos * 60e3);
        if (aMin(f.inicio) + s.minutos > aMin(f.fin)) continue;
        const [nombre, telefono, , nota] = gente[k % gente.length];
        db.reservas.push({ id: uid(), creada: new Date(ini.getTime() - 4 * 864e5).toISOString(), inicio: fh(ini), fin: fh(fin), servicio_ids: [s.id], servicios: s.nombre,
          minutos: s.minutos, total: s.precio, sena: 0, nombre, telefono, nota, inspo: k % 3 === 0 ? ["img/trabajos/trabajo-4.jpg"] : [],
          estado: dd < 0 ? "completada" : k % 2 ? "confirmada" : "pendiente", origen: k % 4 === 3 ? "manual" : "web" });
        k++;
      }
      db.resenas = []; db.sec.resenas = 1; db.tarjetas = []; db.movs = []; db.sec.tarjetas = 1; db.sec.movs = 1;
      [["2026-12-25", "Navidad"], ["2027-01-01", "Año nuevo"]].forEach(([d, motivo]) => {
        const f = leerFecha(d); f.setDate(f.getDate() + 1);
        db.bloqueos.push({ id: db.sec.bloqueos++, inicio: d + "T00:00:00", fin: fd(f) + "T00:00:00", motivo, creado: new Date().toISOString() });
      });
      return db;
    }
    const cargarDb = () => {
      // siempre lo último guardado: la web y el panel pueden estar abiertos en dos pestañas
      try { const x = JSON.parse(localStorage.getItem(LS) || "null"); if (x) memoria = x; } catch {}
      if (!memoria || !memoria.resenas) { memoria = semilla(); grabar(); }
      if (!memoria.tarjetas) { memoria.tarjetas = []; memoria.movs = []; memoria.sec.tarjetas = 1; memoria.sec.movs = 1; grabar(); }
      if (memoria.ajustes.whatsapp === "59899000000") { memoria.ajustes.whatsapp = "59893407510"; grabar(); }
      if (!memoria.migResenas) { memoria.migResenas = true; memoria.resenas = memoria.resenas.filter(r => !r.ejemplo); grabar(); }
      if (!memoria.migPies) { memoria.migPies = true;
        if (!memoria.servicios.some(x => /pie/i.test(x.nombre))) { const n = SERV.find(x => /pie/i.test(x.nombre)); memoria.servicios.push({ ...n, id: Math.max(0, ...memoria.servicios.map(x => x.id)) + 1, orden: Math.max(0, ...memoria.servicios.map(x => x.orden)) + 1 }); memoria.sec.servicios = Math.max(memoria.sec.servicios || 1, ...memoria.servicios.map(x => x.id + 1)); }
        grabar(); }
      if (memoria.ajustes.instagram === "https://instagram.com/") { memoria.ajustes.instagram = "https://www.instagram.com/abaru_nails/"; grabar(); }
      return memoria;
    };
    const grabar = () => { try { localStorage.setItem(LS, JSON.stringify(memoria)); } catch {} };
    const copia = x => JSON.parse(JSON.stringify(x));
    const pisa = (a1, b1, a2, b2) => a1 < b2 && a2 < b1;   // strings comparables
    const activas = db => db.reservas.filter(r => r.estado !== "cancelada");
    const sinSuperponer = (db, r, ignorar) => {
      if (r.estado === "cancelada") return;
      if (activas(db).some(x => x.id !== ignorar && pisa(x.inicio, x.fin, r.inicio, r.fin))) throw new ApiError("OCUPADO");
    };
    const finDe = (hasta) => { const f = leerFecha(hasta); f.setDate(f.getDate() + 1); return fd(f) + "T00:00:00"; };
    let ses = null;
    try { ses = JSON.parse(sessionStorage.getItem("abaru-demo-ses") || "null"); } catch {}

    return {
      modo,
      async cargar() { const db = cargarDb(); return espera(copia({ ajustes: db.ajustes, horarios: [...db.horarios].sort((a, b) => a.dia - b.dia || aMin(a.inicio) - aMin(b.inicio)), servicios: db.servicios.filter(s => s.activo).sort((a, b) => a.orden - b.orden || a.id - b.id) })); },
      async ocupado(desde, hasta) {
        const db = cargarDb(), a = desde + "T00:00:00", b = finDe(hasta);
        return espera([...activas(db), ...db.bloqueos].filter(x => pisa(x.inicio, x.fin, a, b)).map(x => ({ inicio: x.inicio, fin: x.fin })).sort((x, y) => x.inicio < y.inicio ? -1 : 1));
      },
      async reservar(p) {
        await espera(null, 350);
        const db = cargarDb(), a = db.ajustes, ids = [...new Set(p.servicios || [])];
        const ss = db.servicios.filter(s => ids.includes(s.id) && s.activo).sort((x, y) => x.orden - y.orden || x.id - y.id);
        if (!ids.length || ids.length > 6 || ss.length !== ids.length) throw new ApiError("SERVICIO");
        const tel = soloDig(p.telefono), nombre = String(p.nombre || "").trim();
        if (nombre.length < 2 || nombre.length > 80 || tel.length < 8 || tel.length > 15 || String(p.nota || "").length > 500 || (p.inspo || []).length > 12) throw new ApiError("DATOS");
        const min = ss.reduce((t, s) => t + s.minutos, 0), ini = leerFecha(p.inicio), fin = new Date(ini.getTime() + min * 60e3);
        const ahora = new Date(), lim = new Date(); lim.setHours(0, 0, 0, 0); lim.setDate(lim.getDate() + a.dias_adelante + 1);
        if (ini < new Date(ahora.getTime() + a.anticipacion_horas * 36e5) || ini >= lim) throw new ApiError("FUERA_DE_HORARIO");
        const mi = ini.getHours() * 60 + ini.getMinutes(), mf = mi + min;
        if (fd(fin) !== fd(ini) || !db.horarios.some(h => h.dia === ini.getDay() && mi >= aMin(h.inicio) && mf <= aMin(h.fin) && (mi - aMin(h.inicio)) % a.intervalo_min === 0)) throw new ApiError("FUERA_DE_HORARIO");
        const r = { id: uid(), creada: ahora.toISOString(), inicio: fh(ini), fin: fh(fin), servicio_ids: ids, servicios: ss.map(s => s.nombre).join(" + "), minutos: min,
          total: ss.reduce((t, s) => t + s.precio, 0), sena: ss.reduce((t, s) => t + s.sena, 0), nombre, telefono: String(p.telefono).trim(), nota: String(p.nota || "").trim(),
          inspo: p.inspo || [], estado: "pendiente", origen: "web" };
        if (p.tarjeta) {
          const t = db.tarjetas.find(x => x.codigo === normCodigo(p.tarjeta));
          if (!t || !t.activa || t.saldo <= 0 || (t.vence && t.vence < fd(ahora))) throw new ApiError("TARJETA");
          r.tarjeta = t.codigo;
        } else r.tarjeta = "";
        if (db.bloqueos.some(b => pisa(b.inicio, b.fin, r.inicio, r.fin))) throw new ApiError("OCUPADO");
        if (db.reservas.filter(x => soloDig(x.telefono) === tel && ["pendiente", "confirmada"].includes(x.estado) && x.inicio > fh(ahora)).length >= a.max_reservas_por_telefono) throw new ApiError("LIMITE");
        sinSuperponer(db, r);
        db.reservas.push(r); grabar();
        return r.id;
      },

      async resenas() { return espera(copia(cargarDb().resenas.filter(r => r.visible && !r.pendiente).sort((a, b) => a.creada < b.creada ? 1 : -1)).map(({ nombre, servicio, estrellas, texto, creada }) => ({ nombre, servicio, estrellas, texto, creada }))); },
      async verTarjeta(c) {
        const t = cargarDb().tarjetas.find(x => x.codigo === normCodigo(c)); if (!t) { await espera(null, 300); throw new ApiError("TARJETA"); }
        const { codigo, saldo, saldo_inicial, servicios, para, de, mensaje, vence, activa } = t; return espera({ codigo, saldo, saldo_inicial, servicios, para, de, mensaje, vence, activa });
      },
      async turnoParaResena(id) {
        const db = cargarDb(), r = db.reservas.find(x => x.id === id);
        if (!r || r.estado === "cancelada" || r.inicio > fh(new Date())) throw new ApiError("RESENA_NO_DISPONIBLE");
        if (db.resenas.some(x => x.reserva_id === id)) throw new ApiError("RESENA_YA_EXISTE");
        return espera({ nombre: r.nombre.split(" ")[0], servicio: r.servicios, inicio: r.inicio });
      },
      async dejarResena(id, estrellas, texto) {
        await this.turnoParaResena(id);
        if (!(estrellas >= 1 && estrellas <= 5) || String(texto || "").length > 600) throw new ApiError("DATOS");
        const db = cargarDb(), r = db.reservas.find(x => x.id === id), [n, ap = ""] = r.nombre.trim().split(/\s+/);
        db.resenas.push({ id: db.sec.resenas++, reserva_id: id, nombre: n + (ap ? ` ${ap[0]}.` : ""), servicio: r.servicios, estrellas, texto: String(texto || "").trim(), visible: true, creada: new Date().toISOString() });
        grabar(); return espera(null, 300);
      },
      async dejarResenaWeb(nombre, telefono, estrellas, texto) {
        let tel = soloDig(telefono); const nom = String(nombre || "").trim().replace(/\s+/g, " "), txt = String(texto || "").trim();
        if (nom.length < 2 || nom.length > 60 || tel.length < 8 || tel.length > 15 || !(estrellas >= 1 && estrellas <= 5) || txt.length > 600) throw new ApiError("DATOS");
        tel = tel.replace(/^(00)?598/, "").replace(/^0/, "");
        const db = cargarDb(), [n, ap = ""] = nom.split(" "), corto = n[0].toUpperCase() + n.slice(1) + (ap ? ` ${ap[0].toUpperCase()}.` : "");
        const r = db.reservas.filter(x => soloDig(x.telefono).slice(-8) === tel.slice(-8) && x.estado !== "cancelada" && x.inicio < fh(new Date()) && !db.resenas.some(z => z.reserva_id === x.id)).sort((a, b) => a.inicio < b.inicio ? 1 : -1)[0];
        if (r) { db.resenas.push({ id: db.sec.resenas++, reserva_id: r.id, nombre: corto, servicio: r.servicios, estrellas, texto: txt, visible: true, pendiente: false, origen: "turno", telefono: tel, creada: new Date().toISOString() }); grabar(); return espera("publicada", 300); }
        if (db.resenas.some(z => z.telefono === tel && z.pendiente)) throw new ApiError("RESENA_YA_EXISTE");
        db.resenas.push({ id: db.sec.resenas++, reserva_id: null, nombre: corto, servicio: "", estrellas, texto: txt, visible: false, pendiente: true, origen: "web", telefono: tel, creada: new Date().toISOString() });
        grabar(); return espera("pendiente", 300);
      },

      sesion: () => ses,
      async entrar(email, clave) {
        await espera(null, 250);
        if (!String(email).trim() || !clave) throw new ApiError("CREDENCIALES");
        ses = { email: String(email).trim() };
        try { sessionStorage.setItem("abaru-demo-ses", JSON.stringify(ses)); } catch {}
        return ses;
      },
      async salir() { ses = null; try { sessionStorage.removeItem("abaru-demo-ses"); } catch {} },
      async cambiarClave() { return espera(true); },
      reiniciarDemo() { memoria = semilla(); grabar(); },

      admin: {
        async reservas(desde, hasta) { const a = desde + "T00:00:00", b = hasta + "T00:00:00"; return espera(copia(cargarDb().reservas.filter(r => r.inicio >= a && r.inicio < b).sort((x, y) => x.inicio < y.inicio ? -1 : 1))); },
        async crearReserva(o) {
          const db = cargarDb(), r = { id: uid(), creada: new Date().toISOString(), servicio_ids: [], total: 0, sena: 0, telefono: "", nota: "", inspo: [], estado: "confirmada", origen: "manual", ...copia(o) };
          r.inicio = norm(r.inicio); r.fin = norm(r.fin);
          if (r.fin <= r.inicio) throw new ApiError("DATOS");
          sinSuperponer(db, r); db.reservas.push(r); grabar(); return espera(copia(r));
        },
        async actualizarReserva(id, c) {
          const db = cargarDb(), i = db.reservas.findIndex(r => r.id === id); if (i < 0) throw new ApiError("ERROR");
          const r = { ...db.reservas[i], ...copia(c) }; r.inicio = norm(r.inicio); r.fin = norm(r.fin);
          sinSuperponer(db, r, id); db.reservas[i] = r; grabar(); return espera(copia(r));
        },
        async bloqueos(desde, hasta) { const a = desde + "T00:00:00", b = hasta + "T00:00:00"; return espera(copia(cargarDb().bloqueos.filter(x => pisa(x.inicio, x.fin, a, b)).sort((x, y) => x.inicio < y.inicio ? -1 : 1))); },
        async crearBloqueo(o) {
          const db = cargarDb(), b = { id: db.sec.bloqueos++, motivo: "", creado: new Date().toISOString(), ...copia(o) };
          b.inicio = norm(b.inicio); b.fin = norm(b.fin); if (b.fin <= b.inicio) throw new ApiError("DATOS");
          db.bloqueos.push(b); grabar(); return espera(copia(b));
        },
        async borrarBloqueo(id) { const db = cargarDb(); db.bloqueos = db.bloqueos.filter(b => b.id !== id); grabar(); return espera(null); },
        async servicios() { return espera(copia([...cargarDb().servicios].sort((a, b) => a.orden - b.orden || a.id - b.id))); },
        async guardarServicio(o) {
          const db = cargarDb();
          if (!String(o.nombre || "").trim() || !(o.minutos >= 5) || !(o.precio >= 0)) throw new ApiError("DATOS");
          if (o.id) { const i = db.servicios.findIndex(s => s.id === o.id); db.servicios[i] = { ...db.servicios[i], ...copia(o) }; grabar(); return espera(copia(db.servicios[i])); }
          const s = { descripcion: "", sena: 0, foto: "", orden: 99, activo: true, ...copia(o), id: db.sec.servicios++ }; db.servicios.push(s); grabar(); return espera(copia(s));
        },
        async borrarServicio(id) { const db = cargarDb(); db.servicios = db.servicios.filter(s => s.id !== id); grabar(); return espera(null); },
        async horarios() { return espera(copia([...cargarDb().horarios].sort((a, b) => a.dia - b.dia || aMin(a.inicio) - aMin(b.inicio)))); },
        async guardarHorarios(lista) {
          if (lista.some(h => aMin(h.fin) <= aMin(h.inicio))) throw new ApiError("DATOS");
          const db = cargarDb(); db.horarios = lista.map(h => ({ id: db.sec.horarios++, dia: +h.dia, inicio: hhmm(h.inicio), fin: hhmm(h.fin) })); grabar(); return espera(null);
        },
        async ajustes() { return espera(copia(cargarDb().ajustes)); },
        async guardarAjustes(c) { const db = cargarDb(); db.ajustes = { ...db.ajustes, ...copia(c) }; grabar(); return espera(copia(db.ajustes)); },
        async resenas() { return espera(copia([...cargarDb().resenas].sort((a, b) => a.creada < b.creada ? 1 : -1))); },
        async actualizarResena(id, c) { const db = cargarDb(), i = db.resenas.findIndex(r => r.id === id); db.resenas[i] = { ...db.resenas[i], ...copia(c) }; grabar(); return espera(copia(db.resenas[i])); },
        async borrarResena(id) { const db = cargarDb(); db.resenas = db.resenas.filter(r => r.id !== id); grabar(); return espera(null); },
        async agregarResena(c) { const db = cargarDb(), r = { id: db.sec.resenas++, reserva_id: null, servicio: "", texto: "", ...copia(c), origen: "estudio", visible: true, pendiente: false, creada: c.creada || new Date().toISOString() }; db.resenas.push(r); grabar(); return espera(copia(r)); },
        async tarjetas() { return espera(copia([...cargarDb().tarjetas].sort((a, b) => a.creada < b.creada ? 1 : -1))); },
        async crearTarjeta(o) {
          if (!(o.saldo_inicial > 0)) throw new ApiError("DATOS");
          const db = cargarDb(), t = { servicios: "", para: "", de: "", mensaje: "", vence: null, activa: true, ...copia(o), id: db.sec.tarjetas++, codigo: nuevoCodigo(), saldo: o.saldo_inicial, creada: new Date().toISOString() };
          db.tarjetas.push(t); grabar(); return espera(copia(t));
        },
        async actualizarTarjeta(id, c) { const db = cargarDb(), i = db.tarjetas.findIndex(t => t.id === id); const { saldo, ...resto } = c; if (saldo !== undefined && saldo !== db.tarjetas[i].saldo) throw new ApiError("SALDO"); db.tarjetas[i] = { ...db.tarjetas[i], ...copia(resto) }; grabar(); return espera(copia(db.tarjetas[i])); },
        async moverTarjeta(id, monto, nota, reserva) {
          const db = cargarDb(), t = db.tarjetas.find(x => x.id === id);
          if (!monto) throw new ApiError("DATOS"); if (!t || t.saldo + monto < 0) throw new ApiError("SALDO");
          t.saldo += monto; db.movs.push({ id: db.sec.movs++, tarjeta_id: id, monto, nota: nota || "", reserva_id: reserva || null, creado: new Date().toISOString() }); grabar(); return espera(t.saldo);
        },
        async movimientos(id) { return espera(copia(cargarDb().movs.filter(m => m.tarjeta_id === id).reverse())); },
      },
    };
  }

  const api = modo === "supabase" ? crearSupabase() : crearDemo();
  api.ApiError = ApiError;
  api.util = { fh, fd, leerFecha, hhmm, aMin, soloDig, normCodigo };
  window.AbaruAPI = api;
})();
