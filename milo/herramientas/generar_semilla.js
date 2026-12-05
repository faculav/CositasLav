#!/usr/bin/env node
/*
 * Genera milo-backend/Semilla.gs con el catálogo actual de la web
 * (alimentos.js + productos.js). La planilla lo carga sola la primera vez.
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
  // const → var para que queden visibles en el contexto
  vm.runInContext(fs.readFileSync(path.join(MILO, f), "utf8").replace(/^const /gm, "var "), ctx, { filename: f });
}

const filas = [];
for (const p of ctx.PRODUCTOS) {
  const img = p.img || `images/${p.id}.jpg`;
  for (const o of p.opciones) {
    filas.push([
      p.id, p.nombre, p.marca, p.cat, p.desc || "", o.etiqueta,
      o.kg == null ? "" : o.kg, o.precio == null ? "" : o.precio,
      "",            // stock: vacío = sin control de stock
      "si", "no", p.tag || "", img,
    ]);
  }
}

const salida =
  "/**\n" +
  " * MILO — catálogo inicial (generado con herramientas/generar_semilla.js).\n" +
  " * Se carga en la pestaña Productos SOLO la primera vez que se abre el panel.\n" +
  " * Columnas: id, nombre, marca, categoria, descripcion, presentacion, kg,\n" +
  " *           precio, stock, visible, destacado, etiqueta, imagen\n" +
  " */\n" +
  "var SEMILLA = [\n" +
  filas.map((f) => "  " + JSON.stringify(f)).join(",\n") +
  "\n];\n";

fs.writeFileSync(path.join(MILO, "..", "milo-backend", "Semilla.gs"), salida);
console.log(`${ctx.PRODUCTOS.length} productos, ${filas.length} filas -> milo-backend/Semilla.gs`);
