#!/usr/bin/env node
/*
 * Genera milo-admin/api/_semilla.json con el catálogo actual de la web
 * (alimentos.js + productos.js). La base de datos del admin lo carga sola
 * la primera vez (cuando todavía está vacía).
 *
 * Uso (desde la carpeta milo/):  node herramientas/generar_semilla.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const MILO = path.join(__dirname, "..");
const ctx = {};
vm.createContext(ctx);
for (const f of ["alimentos.js", "productos.js"]) {
  vm.runInContext(fs.readFileSync(path.join(MILO, f), "utf8").replace(/^const /gm, "var "), ctx, { filename: f });
}

const productos = ctx.PRODUCTOS.map((p) => ({
  id: p.id, nombre: p.nombre, marca: p.marca, cat: p.cat, desc: p.desc || "", tag: p.tag || null,
  img: p.img || `images/${p.id}.jpg`, visible: true, destacado: false,
  opciones: p.opciones.map((o) => ({ etiqueta: o.etiqueta, kg: o.kg == null ? null : o.kg, precio: o.precio == null ? null : o.precio, stock: null })),
}));

const destino = path.join(MILO, "..", "milo-admin", "api", "_semilla.json");
fs.writeFileSync(destino, JSON.stringify(productos));
console.log(`${productos.length} productos -> milo-admin/api/_semilla.json (${Math.round(fs.statSync(destino).size / 1024)} KB)`);
