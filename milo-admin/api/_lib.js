/*
 * MILO — datos de la web (funciones de Vercel)
 * ---------------------------------------------------------------
 * Base de datos: Upstash Redis creado desde Vercel (pestaña Storage).
 * Vercel agrega solas las variables KV_REST_API_URL y KV_REST_API_TOKEN
 * (o UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) al conectarlo.
 *
 * Todo el catálogo vive en una sola clave JSON ("milo:datos").
 * La primera vez se carga solo con _semilla.json (el catálogo actual de la web).
 */
const crypto = require("crypto");
const SEMILLA = require("./_semilla.json");

const CLAVE_DATOS = "milo:datos";
const CATEGORIAS = ["perros", "gatos", "snacks", "antipulgas", "arena", "accesorios"];
const AJUSTES_INICIALES = {
  whatsapp: "59897051833",
  proveedor: "Distribuidora López",
  whatsappProveedor: "",
  diasSinComprar: "30",
  horaCorte: "14 h",
  direccion: "",
  localidad: "Ciudad de la Costa, Canelones, Uruguay",
  horario: "Lunes a sábado, 9 a 20 h.",
  aviso: "",
  sitio: "https://miloraciones.vercel.app",
};

/* ── Redis (API REST de Upstash) ───────────────────────────────── */
function credenciales() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    const e = new Error("Falta conectar la base de datos en Vercel (Storage → Upstash Redis).");
    e.sinBase = true;
    throw e;
  }
  return { url: url.replace(/\/$/, ""), token };
}
async function redis(...comando) {
  const { url, token } = credenciales();
  const r = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(comando),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error("Base de datos: " + (j.error || r.status));
  return j.result;
}

/* ── datos ─────────────────────────────────────────────────────── */
async function leerDatos() {
  const crudo = await redis("GET", CLAVE_DATOS);
  if (crudo) {
    const d = JSON.parse(crudo);
    d.ajustes = Object.assign({}, AJUSTES_INICIALES, d.ajustes || {});
    return d;
  }
  const d = {
    productos: SEMILLA.map((p) => Object.assign({ visible: true, destacado: false }, p)),
    promos: [],
    ajustes: Object.assign({}, AJUSTES_INICIALES),
  };
  await guardarDatos(d);
  return d;
}
async function guardarDatos(d) {
  d.actualizado = new Date().toISOString();
  await redis("SET", CLAVE_DATOS, JSON.stringify(d));
}

/* ── PIN (hash con sal, bloqueo tras 5 errores) ───────────────── */
function hashPin(pin, sal) { return crypto.createHash("sha256").update(sal + ":" + String(pin)).digest("hex"); }

async function estadoAcceso() { return { tienePin: !!(await redis("GET", "milo:pin")) }; }

async function login(pin) {
  pin = String(pin || "").trim();
  if (!(await redis("GET", "milo:pin"))) {
    if (!/^\d{4,8}$/.test(pin)) throw new Error("El PIN tiene que tener entre 4 y 8 números.");
    const sal = crypto.randomBytes(16).toString("hex");
    // NX: si dos personas lo crean a la vez, gana la primera
    const ok = await redis("SET", "milo:pin", JSON.stringify({ sal, hash: hashPin(pin, sal) }), "NX");
    if (ok !== "OK") throw new Error("El PIN ya fue creado. Volvé a intentar.");
    return { ok: true, creado: true };
  }
  await chequearPin(pin);
  return { ok: true };
}

async function chequearPin(pin) {
  const guardado = await redis("GET", "milo:pin");
  if (!guardado) throw new Error("Sesión vencida: volvé a ingresar el PIN.");
  const bloqueo = Number((await redis("GET", "milo:bloqueo")) || 0);
  if (bloqueo > Date.now()) throw new Error("Demasiados intentos. Probá de nuevo en " + Math.ceil((bloqueo - Date.now()) / 60000) + " min.");
  const { sal, hash } = JSON.parse(guardado);
  const dado = Buffer.from(hashPin(String(pin || "").trim(), sal), "hex");
  if (!crypto.timingSafeEqual(dado, Buffer.from(hash, "hex"))) {
    const fallos = await redis("INCR", "milo:fallos");
    await redis("EXPIRE", "milo:fallos", 3600);
    if (fallos >= 5) {
      await redis("SET", "milo:bloqueo", String(Date.now() + 10 * 60 * 1000), "EX", 600);
      await redis("DEL", "milo:fallos");
      throw new Error("Demasiados intentos. El acceso queda bloqueado 10 minutos.");
    }
    await new Promise((ok) => setTimeout(ok, 700));
    throw new Error("PIN incorrecto. Te quedan " + (5 - fallos) + " intentos.");
  }
  await redis("DEL", "milo:fallos");
}

async function verificarPin(pin) {
  try { await chequearPin(pin); }
  catch (e) {
    if (e.sinBase || /Demasiados|Base de datos/.test(e.message)) throw e;   // no ocultar problemas de la base
    throw new Error("Sesión vencida: volvé a ingresar el PIN.");
  }
}

async function cambiarPin(actual, nuevo) {
  await verificarPin(actual);
  nuevo = String(nuevo || "").trim();
  if (!/^\d{4,8}$/.test(nuevo)) throw new Error("El PIN nuevo tiene que tener entre 4 y 8 números.");
  const sal = crypto.randomBytes(16).toString("hex");
  await redis("SET", "milo:pin", JSON.stringify({ sal, hash: hashPin(nuevo, sal) }));
  return { ok: true };
}

/* ── utilidades ────────────────────────────────────────────────── */
const numero = (v) => { if (v === "" || v === null || v === undefined) return null; const n = Number(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
const nuevoId = (p) => p + "-" + Date.now().toString(36) + crypto.randomBytes(2).toString("hex");
const hoyISO = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10); // hora de Uruguay (UTC-3)

function vistaAdmin(d) {
  return { productos: d.productos, promos: d.promos, ajustes: d.ajustes, categorias: CATEGORIAS };
}

/* ── lo que lee la web pública ─────────────────────────────────── */
async function catalogoPublico() {
  const d = await leerDatos();
  const hoy = hoyISO();
  return {
    actualizado: d.actualizado,
    productos: d.productos.filter((p) => p.visible !== false).map((p) => ({
      id: p.id, nombre: p.nombre, marca: p.marca, cat: p.cat, desc: p.desc || "", tag: p.tag || null,
      img: p.img || "", destacado: !!p.destacado,
      opciones: p.opciones.map((o) => ({ etiqueta: o.etiqueta, kg: o.kg, precio: o.precio, stock: o.stock })),
    })),
    promos: d.promos.filter((p) => p.activa && (!p.desde || p.desde <= hoy) && (!p.hasta || p.hasta >= hoy)).map((p) => ({
      id: p.id, titulo: p.titulo, texto: p.texto || "", imagen: p.imagen || "", productoId: p.productoId || "",
      descuento: numero(p.descuento) || 0, hasta: p.hasta || "",
    })),
    ajustes: (({ whatsapp, horaCorte, direccion, localidad, horario, aviso }) => ({ whatsapp, horaCorte, direccion, localidad, horario, aviso }))(d.ajustes),
  };
}

/* ── acciones del panel ────────────────────────────────────────── */
const acciones = {
  async getAdmin() { return vistaAdmin(await leerDatos()); },

  /** {opciones: [{id, etiqueta, precio?, stock?}], productos: [{id, visible?, destacado?}]} */
  async guardarCambios(cambios) {
    const d = await leerDatos();
    let noEncontrados = 0;
    (cambios.opciones || []).forEach((c) => {
      const p = d.productos.find((x) => x.id === c.id);
      const o = p && p.opciones.find((x) => x.etiqueta === c.etiqueta);
      if (!o) { noEncontrados++; return; }
      if (c.precio !== undefined) o.precio = numero(c.precio);
      if (c.stock !== undefined) o.stock = numero(c.stock);
      if (c.costo !== undefined) o.costo = numero(c.costo);
    });
    (cambios.productos || []).forEach((c) => {
      const p = d.productos.find((x) => x.id === c.id);
      if (!p) return;
      if (c.visible !== undefined) p.visible = !!c.visible;
      if (c.destacado !== undefined) p.destacado = !!c.destacado;
    });
    await guardarDatos(d);
    return Object.assign(vistaAdmin(d), { noEncontrados });
  },

  async guardarProducto(p) {
    if (!p || !String(p.nombre || "").trim()) throw new Error("Falta el nombre del producto.");
    if (!CATEGORIAS.includes(p.cat)) throw new Error("Categoría inválida.");
    const opciones = (p.opciones || []).filter((o) => String(o.etiqueta || "").trim()).map((o) => ({
      etiqueta: String(o.etiqueta).trim(), kg: numero(o.kg), precio: numero(o.precio), stock: numero(o.stock), costo: numero(o.costo),
    }));
    if (!opciones.length) throw new Error('Agregá al menos un tamaño (por ejemplo "15 kg").');
    const d = await leerDatos();
    const prod = {
      id: p.id || nuevoId("pr"), nombre: String(p.nombre).trim(), marca: String(p.marca || "").trim() || "Milo", cat: p.cat,
      desc: String(p.desc || "").trim(), tag: p.tag || null, img: p.img || "", visible: p.visible !== false, destacado: !!p.destacado, opciones,
    };
    const i = d.productos.findIndex((x) => x.id === prod.id);
    if (i >= 0) d.productos[i] = prod; else d.productos.unshift(prod);
    await guardarDatos(d);
    return vistaAdmin(d);
  },

  async borrarProducto(id) {
    const d = await leerDatos();
    d.productos = d.productos.filter((x) => x.id !== id);
    await guardarDatos(d);
    return vistaAdmin(d);
  },

  async ajustarPrecios(opts) {
    const pct = Number(opts.porcentaje);
    if (!pct || isNaN(pct) || Math.abs(pct) > 90) throw new Error("Porcentaje inválido.");
    const redondeo = Number(opts.redondeo) || 1;
    const d = await leerDatos();
    let tocados = 0;
    d.productos.forEach((p) => {
      if (opts.marca && p.marca !== opts.marca) return;
      if (opts.cat && p.cat !== opts.cat) return;
      p.opciones.forEach((o) => {
        if (o.precio == null) return;
        o.precio = Math.round((o.precio * (1 + pct / 100)) / redondeo) * redondeo;
        tocados++;
      });
    });
    await guardarDatos(d);
    return Object.assign(vistaAdmin(d), { tocados });
  },

  async guardarPromo(p) {
    if (!String(p.titulo || "").trim()) throw new Error("Falta el título de la promo.");
    const desc = numero(p.descuento) || 0;
    if (desc < 0 || desc > 90) throw new Error("El descuento tiene que estar entre 0 y 90 %.");
    const d = await leerDatos();
    const promo = {
      id: p.id || nuevoId("promo"), titulo: String(p.titulo).trim(), texto: String(p.texto || "").trim(), imagen: p.imagen || "",
      productoId: p.productoId || "", descuento: desc, desde: p.desde || "", hasta: p.hasta || "", activa: p.activa !== false,
    };
    const i = d.promos.findIndex((x) => x.id === promo.id);
    if (i >= 0) d.promos[i] = promo; else d.promos.unshift(promo);
    await guardarDatos(d);
    return vistaAdmin(d);
  },

  async borrarPromo(id) {
    const d = await leerDatos();
    d.promos = d.promos.filter((x) => x.id !== id);
    await guardarDatos(d);
    return vistaAdmin(d);
  },

  async guardarAjustes(nuevos) {
    const d = await leerDatos();
    Object.keys(AJUSTES_INICIALES).forEach((k) => {
      if (nuevos && nuevos[k] !== undefined) d.ajustes[k] = String(nuevos[k] == null ? "" : nuevos[k]).trim();
    });
    if (d.ajustes.diasSinComprar && !/^\d{1,3}$/.test(d.ajustes.diasSinComprar)) throw new Error("Días sin comprar: poné un número (ej. 30).");
    ["whatsapp", "whatsappProveedor"].forEach((k) => {
      if (d.ajustes[k] && !/^\d{8,15}$/.test(d.ajustes[k])) throw new Error("WhatsApp: solo números, con 598 adelante (ej. 59897051833).");
    });
    await guardarDatos(d);
    return vistaAdmin(d);
  },

  cambiarPin,

  /** Guarda una foto (JPEG en base64, ya achicada en el navegador) y devuelve su URL. */
  async subirImagen(base64, nombre, tipo, ctx) {
    if (!base64) throw new Error("No llegó la imagen.");
    const bytes = Buffer.from(base64, "base64");
    if (bytes.length > 700 * 1024) throw new Error("La imagen es muy pesada. Probá con otra foto.");
    const id = crypto.randomBytes(8).toString("hex");
    await redis("SET", "milo:foto:" + id, JSON.stringify({ tipo: tipo || "image/jpeg", datos: base64 }));
    return { url: (ctx && ctx.origen ? ctx.origen : "") + "/api/foto?id=" + id };
  },
};


/* ── clientes y movimientos (ventas / compras) ─────────────────── */
/*
 * milo:clientes        → [{id, nombre, telefono, barrio, direccion, notas, creado,
 *                          mascotas: [{id, nombre, especie, peso, actividad, productoId, etiqueta}],
 *                          recordatorios: [{id, fecha, texto, hecho}],
 *                          compras: [{movId, mes, fecha, total, pago, items}]}]   ← lo arma el servidor
 * milo:movs:AAAA-MM    → [{id, tipo: "venta"|"compra", fecha, clienteId, clienteNombre, proveedor,
 *                          items: [{productoId, nombre, etiqueta, kg, cant, precio}], pago, total, nota, creado}]
 */
const PAGOS = ["Efectivo", "Transferencia", "Mercado Pago", "Tarjeta", "Fiado"];

async function leerJSON(clave, porDefecto) { const c = await redis("GET", clave); return c ? JSON.parse(c) : porDefecto; }
async function guardarJSON(clave, v) { await redis("SET", clave, JSON.stringify(v)); }
const leerClientes = () => leerJSON("milo:clientes", []);
const guardarClientes = (c) => guardarJSON("milo:clientes", c);
const claveMes = (mes) => "milo:movs:" + mes;
function mesDe(fecha) { return String(fecha || hoyISO()).slice(0, 7); }
function mesAnterior(mes) { const [a, m] = mes.split("-").map(Number); const d = new Date(Date.UTC(a, m - 2, 1)); return d.toISOString().slice(0, 7); }

/** Candado simple para que dos guardados a la vez no se pisen. */
async function conCandado(fn) {
  for (let i = 0; i < 25; i++) {
    if ((await redis("SET", "milo:candado", "1", "NX", "EX", 15)) === "OK") {
      try { return await fn(); } finally { await redis("DEL", "milo:candado"); }
    }
    await new Promise((ok) => setTimeout(ok, 200));
  }
  throw new Error("El sistema está ocupado. Probá de nuevo en unos segundos.");
}

function limpiarItems(items) {
  return (items || []).map((it) => ({
    productoId: String(it.productoId || ""), nombre: String(it.nombre || "").trim(), etiqueta: String(it.etiqueta || "").trim(),
    kg: numero(it.kg), cant: Math.max(1, Math.round(numero(it.cant) || 1)), precio: numero(it.precio) || 0, costo: numero(it.costo),
  })).filter((it) => it.nombre);
}

/** Suma o resta stock en el catálogo. Venta: resta (si se cuenta). Compra: suma (y empieza a contar). */
function moverStock(d, items, signo) {
  items.forEach((it) => {
    const p = d.productos.find((x) => x.id === it.productoId);
    const o = p && p.opciones.find((x) => x.etiqueta === it.etiqueta);
    if (!o) return;
    if (o.stock == null) { if (signo > 0) o.stock = it.cant; return; }
    o.stock = Math.max(0, o.stock + signo * it.cant);
  });
}

async function vistaCompleta(d) {
  const mes = mesDe(hoyISO());
  const [clientes, movs, previos] = await Promise.all([leerClientes(), leerJSON(claveMes(mes), []), leerJSON(claveMes(mesAnterior(mes)), [])]);
  return Object.assign(vistaAdmin(d || (await leerDatos())), { clientes, movimientos: movs.concat(previos), mesActual: mes, pagos: PAGOS });
}

Object.assign(acciones, {
  async getTodo() { return vistaCompleta(); },

  async getMovimientos(mes) {
    if (!/^\d{4}-\d{2}$/.test(String(mes))) throw new Error("Mes inválido.");
    return { mes, movimientos: await leerJSON(claveMes(mes), []) };
  },

  /** Registra una venta o una compra, mueve el stock y (si es venta con cliente) la suma a su ficha. */
  async registrarMovimiento(m) {
    return conCandado(async () => {
      const tipo = m.tipo === "compra" ? "compra" : "venta";
      const items = limpiarItems(m.items);
      if (!items.length) throw new Error("Agregá al menos un producto.");
      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(m.fecha)) ? m.fecha : hoyISO();
      const mov = {
        id: nuevoId(tipo === "venta" ? "v" : "c"), tipo, fecha,
        clienteId: tipo === "venta" ? String(m.clienteId || "") : "", clienteNombre: "",
        proveedor: tipo === "compra" ? String(m.proveedor || "").trim() : "",
        items, pago: PAGOS.includes(m.pago) ? m.pago : (tipo === "venta" ? "Efectivo" : ""),
        total: items.reduce((s, it) => s + it.cant * it.precio, 0), nota: String(m.nota || "").trim(), creado: new Date().toISOString(),
      };
      const d = await leerDatos();
      // costos: la venta guarda el costo del momento; la compra actualiza el costo del producto
      items.forEach((it) => {
        const p = d.productos.find((x) => x.id === it.productoId);
        const o = p && p.opciones.find((x) => x.etiqueta === it.etiqueta);
        if (tipo === "venta") { if (it.costo == null && o && o.costo != null) it.costo = o.costo; }
        else { if (it.precio > 0) { it.costo = it.precio; if (o) o.costo = it.precio; } }
      });
      const clientes = await leerClientes();
      if (mov.clienteId) {
        const c = clientes.find((x) => x.id === mov.clienteId);
        if (!c) throw new Error("Ese cliente ya no existe.");
        mov.clienteNombre = c.nombre;
        c.compras = c.compras || [];
        c.compras.unshift({ movId: mov.id, mes: mesDe(fecha), fecha, total: mov.total, pago: mov.pago, items });
        c.compras.sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
        await guardarClientes(clientes);
      }
      const clave = claveMes(mesDe(fecha));
      const lista = await leerJSON(clave, []);
      lista.unshift(mov);
      lista.sort((a, b) => (a.fecha === b.fecha ? (a.creado < b.creado ? 1 : -1) : (a.fecha < b.fecha ? 1 : -1)));
      await guardarJSON(clave, lista);
      moverStock(d, items, tipo === "venta" ? -1 : 1);
      await guardarDatos(d);
      const v = await vistaCompleta(d);
      v.movimiento = mov;
      return v;
    });
  },

  /** Borra un movimiento y deshace su efecto en el stock y en la ficha del cliente. */
  async borrarMovimiento(id, mes) {
    return conCandado(async () => {
      const clave = claveMes(mes);
      const lista = await leerJSON(clave, []);
      const mov = lista.find((x) => x.id === id);
      if (!mov) throw new Error("Ese movimiento ya no existe.");
      await guardarJSON(clave, lista.filter((x) => x.id !== id));
      const d = await leerDatos();
      moverStock(d, mov.items, mov.tipo === "venta" ? 1 : -1);
      await guardarDatos(d);
      if (mov.clienteId) {
        const clientes = await leerClientes();
        const c = clientes.find((x) => x.id === mov.clienteId);
        if (c) { c.compras = (c.compras || []).filter((x) => x.movId !== id); await guardarClientes(clientes); }
      }
      return vistaCompleta(d);
    });
  },

  /** Alta o edición de cliente. El historial de compras lo maneja el servidor (no se pisa). */
  async guardarCliente(c) {
    if (!String((c && c.nombre) || "").trim()) throw new Error("Falta el nombre del cliente.");
    return conCandado(async () => {
      const clientes = await leerClientes();
      const id = c.id || nuevoId("cl");
      const previo = clientes.find((x) => x.id === id);
      const cliente = {
        id, nombre: String(c.nombre).trim(), telefono: String(c.telefono || "").replace(/[^\d+]/g, ""),
        barrio: String(c.barrio || "").trim(), direccion: String(c.direccion || "").trim(), notas: String(c.notas || "").trim(),
        creado: previo ? previo.creado : hoyISO(),
        mascotas: (c.mascotas || []).filter((m) => String(m.nombre || "").trim()).map((m) => ({
          id: m.id || nuevoId("m"), nombre: String(m.nombre).trim(), especie: m.especie === "gato" ? "gato" : "perro",
          peso: numero(m.peso), actividad: numero(m.actividad) || 1, productoId: String(m.productoId || ""), etiqueta: String(m.etiqueta || ""),
        })),
        recordatorios: (c.recordatorios || []).filter((r) => String(r.texto || "").trim()).map((r) => ({
          id: r.id || nuevoId("r"), fecha: /^\d{4}-\d{2}-\d{2}$/.test(String(r.fecha)) ? r.fecha : hoyISO(), texto: String(r.texto).trim(), hecho: !!r.hecho,
        })),
        compras: previo ? previo.compras || [] : [],
        ultimoAviso: previo ? previo.ultimoAviso || "" : "",
      };
      if (previo) clientes[clientes.indexOf(previo)] = cliente; else clientes.unshift(cliente);
      await guardarClientes(clientes);
      const v = await vistaCompleta();
      v.cliente = cliente;
      return v;
    });
  },

  /** Anota que se le escribió al cliente (para no repetir el aviso de "hace mucho que no compra"). */
  async marcarAvisado(id) {
    return conCandado(async () => {
      const clientes = await leerClientes();
      const c = clientes.find((x) => x.id === id);
      if (!c) return { ok: false };
      c.ultimoAviso = hoyISO();
      await guardarClientes(clientes);
      return { ok: true, fecha: c.ultimoAviso };
    });
  },

  async borrarCliente(id) {
    return conCandado(async () => {
      await guardarClientes((await leerClientes()).filter((x) => x.id !== id));
      return vistaCompleta();
    });
  },

  /** Botones − / + del stock. */
  async ajustarStock(id, etiqueta, delta) {
    return conCandado(async () => {
      const d = await leerDatos();
      const p = d.productos.find((x) => x.id === id);
      const o = p && p.opciones.find((x) => x.etiqueta === etiqueta);
      if (!o) throw new Error("Ese producto cambió. Tocá ↻ para actualizar.");
      o.stock = Math.max(0, (o.stock == null ? 0 : o.stock) + Math.round(Number(delta) || 0));
      await guardarDatos(d);
      return { id, etiqueta, stock: o.stock };
    });
  },
});

async function apiCall(fn, args, pin, ctx) {
  if (fn === "estadoAcceso") return estadoAcceso();
  if (fn === "login") return login((args || [])[0]);
  await verificarPin(pin);
  if (!acciones[fn]) throw new Error("Función desconocida: " + fn);
  const a = (args || []).slice();
  if (fn === "subirImagen") a[3] = ctx;
  // las que escriben el catálogo pasan por el candado (las de clientes/movimientos ya lo usan adentro)
  const conCandadoAfuera = ["guardarCambios", "guardarProducto", "borrarProducto", "ajustarPrecios", "guardarPromo", "borrarPromo", "guardarAjustes"];
  if (conCandadoAfuera.includes(fn)) return conCandado(() => acciones[fn].apply(null, a));
  return acciones[fn].apply(null, a);
}

async function leerFoto(id) {
  if (!/^[a-f0-9]{16}$/.test(String(id || ""))) return null;
  const crudo = await redis("GET", "milo:foto:" + id);
  return crudo ? JSON.parse(crudo) : null;
}

/* ── ayuda HTTP ────────────────────────────────────────────────── */
function responder(res, estado, datos, extra) {
  res.statusCode = estado;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  Object.entries(extra || {}).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(datos));
}
async function leerCuerpo(req) {
  const b = req.body;
  if (b !== undefined && b !== null) {
    if (typeof b === "string") return b;
    if (Buffer.isBuffer(b)) return b.toString("utf8");
    // si llegó como formulario, Vercel lo convierte en {"<json>": ""}
    const claves = Object.keys(b);
    if (claves.length === 1 && b[claves[0]] === "" && claves[0].trim().startsWith("{")) return claves[0];
    return JSON.stringify(b);
  }
  return new Promise((ok, mal) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 3e6) { mal(new Error("Pedido muy grande")); req.destroy(); } }); req.on("end", () => ok(s)); req.on("error", mal); });
}

module.exports = { apiCall, catalogoPublico, leerFoto, responder, leerCuerpo };
