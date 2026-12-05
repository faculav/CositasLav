/**
 * MILO RACIONES — Panel de administración
 * Backend: Google Apps Script + Google Sheets como base de datos.
 *
 * Pestañas de la planilla (se crean solas la primera vez):
 *   Productos → una fila por presentación de cada producto
 *               id | nombre | marca | categoria | descripcion | presentacion | kg |
 *               precio | stock | visible | destacado | etiqueta | imagen
 *   Promos    → id | titulo | texto | imagen | productoId | descuento | desde | hasta | activa
 *   Ajustes   → clave | valor
 *
 * Es solo el "backend" (la base de datos). Las páginas viven aparte:
 *   - la web pública (carpeta milo/) lee  GET  <URL /exec>?api=catalogo
 *   - el panel admin (carpeta milo-admin/) llama  POST <URL /exec>  con {fn, args, pin}
 * Las dos se pueden publicar donde quieras (Vercel, Netlify, etc.).
 *
 * No hace falta tocar nada acá. Ver INSTRUCCIONES.md.
 */

var HOJAS = {
  Productos: ['id', 'nombre', 'marca', 'categoria', 'descripcion', 'presentacion', 'kg',
              'precio', 'stock', 'visible', 'destacado', 'etiqueta', 'imagen'],
  Promos:    ['id', 'titulo', 'texto', 'imagen', 'productoId', 'descuento', 'desde', 'hasta', 'activa'],
  Ajustes:   ['clave', 'valor'],
};

var CATEGORIAS = ['perros', 'gatos', 'snacks', 'antipulgas', 'arena', 'accesorios'];

var AJUSTES_INICIALES = [
  ['whatsapp', '59897051833'],
  ['horaCorte', '14 h'],
  ['direccion', ''],
  ['localidad', 'Ciudad de la Costa, Canelones, Uruguay'],
  ['horario', 'Lunes a sábado, 9 a 20 h.'],
  ['aviso', ''],
  ['sitio', ''],   // dirección de la web (para ver las fotos en el panel)
];

var CLAVE_CACHE = 'catalogo_v1';
var CARPETA_FOTOS = 'Milo — Fotos de la web';

/* ═════════════════════════ ENTRADA WEB ═════════════════════════ */

function doGet(e) {
  asegurarHojas();
  var p = (e && e.parameter) || {};
  if (p.api === 'catalogo') return json(catalogoPublico());
  return json({ ok: true, app: 'Milo — datos de la web', ayuda: 'Usá ?api=catalogo (web) o POST (panel admin).' });
}

/**
 * El panel admin manda POST con el cuerpo en texto: {"fn": "...", "args": [...], "pin": "..."}
 * (texto plano para que el navegador no haga la consulta previa de CORS).
 * Siempre responde 200 con {ok: resultado} o {error: "mensaje"}.
 */
function doPost(e) {
  try {
    asegurarHojas();
    var pedido = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return json({ ok: apiCall(pedido.fn, pedido.args || [], pedido.pin) });
  } catch (err) {
    return json({ error: String((err && err.message) || err) });
  }
}

function json(datos) {
  return ContentService.createTextOutput(JSON.stringify(datos)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Punto de entrada único del panel. Todas las llamadas llevan el PIN.
 * login() es la única que funciona sin PIN válido (crea el PIN la primera vez).
 */
function apiCall(fn, args, pin) {
  var publicas = { estadoAcceso: estadoAcceso, login: login };
  if (publicas[fn]) return publicas[fn].apply(null, args || []);

  verificarPin(pin);
  var API = {
    getAdmin: getAdmin,
    guardarCambios: guardarCambios,
    guardarProducto: guardarProducto,
    borrarProducto: borrarProducto,
    ajustarPrecios: ajustarPrecios,
    guardarPromo: guardarPromo,
    borrarPromo: borrarPromo,
    guardarAjustes: guardarAjustes,
    cambiarPin: cambiarPin,
    subirImagen: subirImagen,
  };
  if (!API[fn]) throw new Error('Función desconocida: ' + fn);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return API[fn].apply(null, args || []);
  } finally {
    lock.releaseLock();
  }
}

/* ═════════════════════════ PIN ═════════════════════════ */

function hashPin(pin) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'milo:' + String(pin));
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function estadoAcceso() {
  return { tienePin: !!PropertiesService.getScriptProperties().getProperty('PIN_HASH') };
}

function login(pin) {
  pin = String(pin || '').trim();
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PIN_HASH')) {
    if (!/^\d{4,8}$/.test(pin)) throw new Error('El PIN tiene que tener entre 4 y 8 números.');
    props.setProperty('PIN_HASH', hashPin(pin));
    return { ok: true, creado: true };
  }
  chequearPin(pin);
  return { ok: true };
}

/**
 * Valida el PIN contra el guardado, con bloqueo de 10 minutos tras 5 errores.
 * La usan el login y TODAS las funciones del panel, así no hay forma de
 * probar PINs sin que cuente como intento.
 */
function chequearPin(pin) {
  var props = PropertiesService.getScriptProperties();
  var guardado = props.getProperty('PIN_HASH');
  if (!guardado) throw new Error('Sesión vencida: volvé a ingresar el PIN.');
  var bloqueo = Number(props.getProperty('BLOQUEO_HASTA') || 0);
  if (bloqueo > Date.now()) {
    throw new Error('Demasiados intentos. Probá de nuevo en ' + Math.ceil((bloqueo - Date.now()) / 60000) + ' min.');
  }
  if (hashPin(String(pin || '').trim()) !== guardado) {
    var fallos = Number(props.getProperty('FALLOS') || 0) + 1;
    if (fallos >= 5) {
      props.setProperty('BLOQUEO_HASTA', String(Date.now() + 10 * 60 * 1000));
      props.setProperty('FALLOS', '0');
      throw new Error('Demasiados intentos. El acceso queda bloqueado 10 minutos.');
    }
    props.setProperty('FALLOS', String(fallos));
    Utilities.sleep(800); // frena intentos repetidos
    throw new Error('PIN incorrecto. Te quedan ' + (5 - fallos) + ' intentos.');
  }
  if (props.getProperty('FALLOS') !== '0') props.setProperty('FALLOS', '0');
}

function verificarPin(pin) {
  try { chequearPin(pin); }
  catch (e) {
    if (/Demasiados/.test(e.message)) throw e;
    throw new Error('Sesión vencida: volvé a ingresar el PIN.');
  }
}

function cambiarPin(actual, nuevo) {
  verificarPin(actual);
  nuevo = String(nuevo || '').trim();
  if (!/^\d{4,8}$/.test(nuevo)) throw new Error('El PIN nuevo tiene que tener entre 4 y 8 números.');
  PropertiesService.getScriptProperties().setProperty('PIN_HASH', hashPin(nuevo));
  return { ok: true };
}

/* ═════════════════════════ PLANILLA ═════════════════════════ */

function libro() { return SpreadsheetApp.getActiveSpreadsheet(); }

function asegurarHojas() {
  var ss = libro();
  Object.keys(HOJAS).forEach(function (nombre) {
    var hoja = ss.getSheetByName(nombre);
    if (!hoja) {
      hoja = ss.insertSheet(nombre);
      hoja.getRange(1, 1, 1, HOJAS[nombre].length).setValues([HOJAS[nombre]]).setFontWeight('bold');
      hoja.setFrozenRows(1);
      if (nombre === 'Productos' && typeof SEMILLA !== 'undefined' && SEMILLA.length) {
        hoja.getRange(2, 1, SEMILLA.length, SEMILLA[0].length).setValues(SEMILLA);
      }
      if (nombre === 'Ajustes') {
        hoja.getRange(2, 1, AJUSTES_INICIALES.length, 2).setValues(AJUSTES_INICIALES);
      }
    }
  });
}

function leer(nombre) {
  var hoja = libro().getSheetByName(nombre);
  var cols = HOJAS[nombre];
  var n = hoja.getLastRow() - 1;
  if (n < 1) return [];
  var valores = hoja.getRange(2, 1, n, cols.length).getValues();
  return valores.map(function (fila, i) {
    var o = { _fila: i + 2 };
    cols.forEach(function (c, j) { o[c] = fila[j]; });
    return o;
  }).filter(function (o) { return String(o[cols[0]]) !== ''; });
}

function escribirTodo(nombre, objetos) {
  var hoja = libro().getSheetByName(nombre);
  var cols = HOJAS[nombre];
  var n = hoja.getLastRow() - 1;
  if (n > 0) hoja.getRange(2, 1, n, cols.length).clearContent();
  if (!objetos.length) return;
  var filas = objetos.map(function (o) { return cols.map(function (c) { return o[c] === undefined || o[c] === null ? '' : o[c]; }); });
  hoja.getRange(2, 1, filas.length, cols.length).setValues(filas);
}

function invalidarCache() { CacheService.getScriptCache().remove(CLAVE_CACHE); }

function siNo(v) { return v === true || String(v).toLowerCase() === 'si' || String(v).toLowerCase() === 'sí' || String(v).toLowerCase() === 'true'; }
function numero(v) { if (v === '' || v === null || v === undefined) return null; var n = Number(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
function fechaISO(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, 'America/Montevideo', 'yyyy-MM-dd');
  return String(v).slice(0, 10);
}
function hoyISO() { return Utilities.formatDate(new Date(), 'America/Montevideo', 'yyyy-MM-dd'); }
function nuevoId(prefijo) { return prefijo + '-' + new Date().getTime().toString(36) + Math.floor(Math.random() * 1000); }

/* ═════════════════════════ LECTURAS ═════════════════════════ */

function leerAjustes() {
  var o = {};
  leer('Ajustes').forEach(function (r) { o[String(r.clave)] = r.valor === null ? '' : String(r.valor); });
  return o;
}

/** Agrupa las filas por producto (manteniendo el orden de la planilla). */
function agruparProductos(filas) {
  var orden = [], porId = {};
  filas.forEach(function (r) {
    var id = String(r.id);
    if (!porId[id]) {
      porId[id] = {
        id: id, nombre: String(r.nombre), marca: String(r.marca), cat: String(r.categoria),
        desc: String(r.descripcion || ''), visible: siNo(r.visible), destacado: siNo(r.destacado),
        tag: r.etiqueta ? String(r.etiqueta) : null, img: r.imagen ? String(r.imagen) : '', opciones: [],
      };
      orden.push(id);
    }
    porId[id].opciones.push({
      etiqueta: String(r.presentacion || 'Unidad'), kg: numero(r.kg), precio: numero(r.precio), stock: numero(r.stock), _fila: r._fila,
    });
  });
  return orden.map(function (id) { return porId[id]; });
}

function promosVigentes(promos) {
  var hoy = hoyISO();
  return promos.filter(function (p) {
    if (!siNo(p.activa)) return false;
    var desde = fechaISO(p.desde), hasta = fechaISO(p.hasta);
    return (!desde || desde <= hoy) && (!hasta || hasta >= hoy);
  });
}

/** Lo que consume la web pública (sin datos internos). */
function catalogoPublico() {
  var cache = CacheService.getScriptCache();
  var guardado = cache.get(CLAVE_CACHE);
  if (guardado) return JSON.parse(guardado);

  var productos = agruparProductos(leer('Productos'))
    .filter(function (p) { return p.visible; })
    .map(function (p) {
      return {
        id: p.id, nombre: p.nombre, marca: p.marca, cat: p.cat, desc: p.desc, tag: p.tag, img: p.img, destacado: p.destacado,
        opciones: p.opciones.map(function (o) { return { etiqueta: o.etiqueta, kg: o.kg, precio: o.precio, stock: o.stock }; }),
      };
    });
  var promos = promosVigentes(leer('Promos')).map(function (p) {
    return { id: String(p.id), titulo: String(p.titulo), texto: String(p.texto || ''), imagen: String(p.imagen || ''),
             productoId: String(p.productoId || ''), descuento: numero(p.descuento) || 0, hasta: fechaISO(p.hasta) };
  });
  var datos = { actualizado: new Date().toISOString(), productos: productos, promos: promos, ajustes: leerAjustes() };
  try { cache.put(CLAVE_CACHE, JSON.stringify(datos), 120); } catch (err) { /* demasiado grande para la caché: se sirve igual */ }
  return datos;
}

/** Todo lo que necesita el panel. */
function getAdmin() {
  return {
    productos: agruparProductos(leer('Productos')),
    promos: leer('Promos').map(function (p) {
      return { id: String(p.id), titulo: String(p.titulo), texto: String(p.texto || ''), imagen: String(p.imagen || ''),
               productoId: String(p.productoId || ''), descuento: numero(p.descuento) || 0,
               desde: fechaISO(p.desde), hasta: fechaISO(p.hasta), activa: siNo(p.activa) };
    }),
    ajustes: leerAjustes(),
    categorias: CATEGORIAS,
    planilla: libro().getUrl(),
  };
}

/* ═════════════════════════ PRODUCTOS ═════════════════════════ */

/**
 * Cambios rápidos desde la lista:
 *   opciones:  [{id, etiqueta, precio?, stock?}]
 *   productos: [{id, visible?, destacado?}]
 * Se ubica cada fila por id + presentación (no por número de fila),
 * así no se pisa nada si otra persona agregó productos mientras tanto.
 */
function guardarCambios(cambios) {
  var hoja = libro().getSheetByName('Productos');
  var cols = HOJAS.Productos;
  var cPrecio = cols.indexOf('precio') + 1, cStock = cols.indexOf('stock') + 1;
  var cVisible = cols.indexOf('visible') + 1, cDest = cols.indexOf('destacado') + 1;
  var filas = leer('Productos');
  var noEncontrados = 0;

  (cambios.opciones || []).forEach(function (c) {
    var r = filas.filter(function (x) { return String(x.id) === String(c.id) && String(x.presentacion) === String(c.etiqueta); })[0];
    if (!r) { noEncontrados++; return; }
    if (c.precio !== undefined) hoja.getRange(r._fila, cPrecio).setValue(c.precio === null ? '' : Number(c.precio));
    if (c.stock !== undefined) hoja.getRange(r._fila, cStock).setValue(c.stock === null ? '' : Number(c.stock));
  });
  (cambios.productos || []).forEach(function (c) {
    filas.filter(function (r) { return String(r.id) === String(c.id); }).forEach(function (r) {
      if (c.visible !== undefined) hoja.getRange(r._fila, cVisible).setValue(c.visible ? 'si' : 'no');
      if (c.destacado !== undefined) hoja.getRange(r._fila, cDest).setValue(c.destacado ? 'si' : 'no');
    });
  });
  invalidarCache();
  var datos = getAdmin();
  datos.noEncontrados = noEncontrados;
  return datos;
}

/** Alta o edición completa de un producto (reemplaza sus filas). */
function guardarProducto(p) {
  if (!p || !String(p.nombre || '').trim()) throw new Error('Falta el nombre del producto.');
  if (CATEGORIAS.indexOf(p.cat) < 0) throw new Error('Categoría inválida.');
  var opciones = (p.opciones || []).filter(function (o) { return String(o.etiqueta || '').trim(); });
  if (!opciones.length) throw new Error('Agregá al menos una presentación (por ejemplo "15 kg").');

  var id = p.id || nuevoId('pr');
  var todas = leer('Productos');
  var posicion = -1;
  var resto = [];
  todas.forEach(function (r, i) {
    if (String(r.id) === String(id)) { if (posicion < 0) posicion = resto.length; }
    else resto.push(r);
  });
  var nuevas = opciones.map(function (o) {
    return {
      id: id, nombre: String(p.nombre).trim(), marca: String(p.marca || '').trim() || 'Milo', categoria: p.cat,
      descripcion: String(p.desc || '').trim(), presentacion: String(o.etiqueta).trim(),
      kg: numero(o.kg), precio: numero(o.precio), stock: numero(o.stock),
      visible: p.visible === false ? 'no' : 'si', destacado: p.destacado ? 'si' : 'no',
      etiqueta: p.tag || '', imagen: p.img || '',
    };
  });
  if (posicion < 0) resto = nuevas.concat(resto);       // los productos nuevos van primero
  else Array.prototype.splice.apply(resto, [posicion, 0].concat(nuevas));
  escribirTodo('Productos', resto);
  invalidarCache();
  return getAdmin();
}

function borrarProducto(id) {
  escribirTodo('Productos', leer('Productos').filter(function (r) { return String(r.id) !== String(id); }));
  invalidarCache();
  return getAdmin();
}

/** Ajuste masivo: {marca?, cat?, porcentaje, redondeo} → sube o baja precios. */
function ajustarPrecios(opts) {
  var pct = Number(opts.porcentaje);
  if (!pct || isNaN(pct) || Math.abs(pct) > 90) throw new Error('Porcentaje inválido.');
  var redondeo = Number(opts.redondeo) || 1;
  var hoja = libro().getSheetByName('Productos');
  var cPrecio = HOJAS.Productos.indexOf('precio') + 1;
  var tocados = 0;
  leer('Productos').forEach(function (r) {
    if (opts.marca && String(r.marca) !== opts.marca) return;
    if (opts.cat && String(r.categoria) !== opts.cat) return;
    var precio = numero(r.precio);
    if (precio === null) return;
    var nuevo = Math.round((precio * (1 + pct / 100)) / redondeo) * redondeo;
    hoja.getRange(r._fila, cPrecio).setValue(nuevo);
    tocados++;
  });
  invalidarCache();
  var datos = getAdmin();
  datos.tocados = tocados;
  return datos;
}

/* ═════════════════════════ PROMOS ═════════════════════════ */

function guardarPromo(p) {
  if (!String(p.titulo || '').trim()) throw new Error('Falta el título de la promo.');
  var desc = numero(p.descuento) || 0;
  if (desc < 0 || desc > 90) throw new Error('El descuento tiene que estar entre 0 y 90 %.');
  var promos = leer('Promos');
  var id = p.id || nuevoId('promo');
  var fila = {
    id: id, titulo: String(p.titulo).trim(), texto: String(p.texto || '').trim(), imagen: p.imagen || '',
    productoId: p.productoId || '', descuento: desc || '', desde: p.desde || '', hasta: p.hasta || '',
    activa: p.activa === false ? 'no' : 'si',
  };
  var i = promos.findIndex(function (x) { return String(x.id) === String(id); });
  if (i >= 0) promos[i] = fila; else promos.unshift(fila);
  escribirTodo('Promos', promos);
  invalidarCache();
  return getAdmin();
}

function borrarPromo(id) {
  escribirTodo('Promos', leer('Promos').filter(function (x) { return String(x.id) !== String(id); }));
  invalidarCache();
  return getAdmin();
}

/* ═════════════════════════ AJUSTES ═════════════════════════ */

function guardarAjustes(nuevos) {
  var actuales = leerAjustes();
  Object.keys(nuevos || {}).forEach(function (k) { actuales[k] = String(nuevos[k] === null ? '' : nuevos[k]).trim(); });
  if (actuales.whatsapp && !/^\d{8,15}$/.test(actuales.whatsapp)) throw new Error('WhatsApp: solo números, con 598 adelante (ej. 59897051833).');
  escribirTodo('Ajustes', Object.keys(actuales).map(function (k) { return { clave: k, valor: actuales[k] }; }));
  invalidarCache();
  return getAdmin();
}

/* ═════════════════════════ FOTOS ═════════════════════════ */

/** Guarda una foto (base64) en Drive, la hace pública y devuelve su URL. */
function subirImagen(base64, nombre, tipo) {
  if (!base64) throw new Error('No llegó la imagen.');
  var bytes = Utilities.base64Decode(base64);
  if (bytes.length > 4 * 1024 * 1024) throw new Error('La imagen es muy pesada (máx. 4 MB).');
  var carpetas = DriveApp.getFoldersByName(CARPETA_FOTOS);
  var carpeta = carpetas.hasNext() ? carpetas.next() : DriveApp.createFolder(CARPETA_FOTOS);
  var archivo = carpeta.createFile(Utilities.newBlob(bytes, tipo || 'image/jpeg', nombre || ('foto-' + Date.now() + '.jpg')));
  archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { url: 'https://drive.google.com/thumbnail?id=' + archivo.getId() + '&sz=w1200' };
}
