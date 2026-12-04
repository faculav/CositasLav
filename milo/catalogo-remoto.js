/* =========================================================
   MILO RACIONES — datos desde el panel de administración
   ---------------------------------------------------------
   Si CONFIG.panelUrl tiene la URL del panel (Apps Script),
   la web trae de ahí precios, stock, productos, promos y
   ajustes. Si no responde, usa la última copia guardada en
   el navegador y, si no hay, el catálogo incluido en la web
   (alimentos.js + productos.js). Nunca queda vacía.
   ========================================================= */
(function () {
  "use strict";
  var CLAVE = "milo-catalogo-remoto";
  var MAX_EDAD = 7 * 24 * 60 * 60 * 1000;   // copia guardada válida 7 días
  var ESPERA = 4500;                         // ms máximos esperando al panel

  function hoyISO() {
    var d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 10);
  }

  /** Aplica los datos del panel sobre CONFIG y PRODUCTOS. */
  function aplicar(datos) {
    if (!datos || !Array.isArray(datos.productos) || !datos.productos.length) return false;

    // ajustes
    var a = datos.ajustes || {};
    if (a.whatsapp) CONFIG.whatsapp = a.whatsapp;
    if (a.horaCorte) CONFIG.horaCorte = a.horaCorte;
    CONFIG.tienda = CONFIG.tienda || {};
    if (a.direccion !== undefined) CONFIG.tienda.direccion = a.direccion;
    if (a.localidad) CONFIG.tienda.localidad = a.localidad;
    if (a.horario) CONFIG.tienda.horario = a.horario;
    CONFIG.aviso = a.aviso || "";

    // promos vigentes (se vuelve a chequear la fecha por si la copia es vieja)
    var hoy = hoyISO();
    var promos = (datos.promos || []).filter(function (p) { return !p.hasta || p.hasta >= hoy; });
    var descuentos = {};
    promos.forEach(function (p) { if (p.productoId && p.descuento > 0) descuentos[p.productoId] = Math.max(descuentos[p.productoId] || 0, p.descuento); });
    CONFIG.promos = promos;

    // productos
    var lista = datos.productos.map(function (p) {
      var desc = descuentos[p.id] || 0;
      var opciones = p.opciones.map(function (o) {
        var op = { etiqueta: o.etiqueta, kg: o.kg, precio: o.precio, stock: o.stock };
        if (desc && o.precio != null) { op.precioAntes = o.precio; op.precio = Math.round(o.precio * (1 - desc / 100)); }
        return op;
      });
      var conStock = opciones.filter(function (o) { return o.stock == null || o.stock > 0; });
      var tag = p.tag || null;
      if (!conStock.length) tag = "Sin stock";
      else if (desc) tag = "−" + desc + " %";
      else {
        var total = conStock.reduce(function (s, o) { return o.stock == null ? Infinity : s + o.stock; }, 0);
        if (total <= 3) tag = "Últimas unidades";
      }
      return {
        id: p.id, nombre: p.nombre, marca: p.marca, cat: p.cat, desc: p.desc || "",
        opciones: conStock.length ? conStock : opciones, tag: tag, img: p.img || "", destacado: !!p.destacado,
      };
    });
    // destacados primero, el resto en el orden de la planilla
    lista = lista.filter(function (p) { return p.destacado; }).concat(lista.filter(function (p) { return !p.destacado; }));
    PRODUCTOS.length = 0;
    Array.prototype.push.apply(PRODUCTOS, lista);
    return true;
  }

  function leerCopia() {
    try {
      var c = JSON.parse(localStorage.getItem(CLAVE));
      if (c && c.guardado && Date.now() - c.guardado < MAX_EDAD) return c.datos;
    } catch (e) { /* sin almacenamiento */ }
    return null;
  }
  function guardarCopia(datos) {
    try { localStorage.setItem(CLAVE, JSON.stringify({ guardado: Date.now(), datos: datos })); } catch (e) { /* lleno o bloqueado */ }
  }

  var arrancado = false;
  function arrancar() {
    if (arrancado) return;
    arrancado = true;
    if (typeof window.MiloArrancar === "function") window.MiloArrancar();
  }

  // CONFIG se declara con const en productos.js: no está en window, se accede directo
  var url = (typeof CONFIG !== "undefined" && CONFIG.panelUrl) || "";
  if (!url) { arrancar(); return; }

  // 1) si hay copia reciente, se muestra al instante y se actualiza en segundo plano
  var copia = leerCopia();
  if (copia && aplicar(copia)) arrancar();

  // 2) pedir lo último al panel
  var temporizador = setTimeout(function () { arrancar(); }, ESPERA);
  fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "api=catalogo", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(function (datos) {
      guardarCopia(datos);
      if (!arrancado) {
        clearTimeout(temporizador);
        aplicar(datos);
        arrancar();
      }
      // si ya se mostró la copia, los datos nuevos se ven en la próxima visita
    })
    .catch(function () { clearTimeout(temporizador); arrancar(); });
})();
