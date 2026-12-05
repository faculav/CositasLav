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
  whatsappProveedor: "",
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
      etiqueta: String(o.etiqueta).trim(), kg: numero(o.kg), precio: numero(o.precio), stock: numero(o.stock),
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

async function apiCall(fn, args, pin, ctx) {
  if (fn === "estadoAcceso") return estadoAcceso();
  if (fn === "login") return login((args || [])[0]);
  await verificarPin(pin);
  if (!acciones[fn]) throw new Error("Función desconocida: " + fn);
  const a = (args || []).slice();
  if (fn === "subirImagen") a[3] = ctx;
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
