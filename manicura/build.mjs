// Arma la carpeta dist/ que se sube a Netlify.
// Pasa el JavaScript y el CSS a una versión que entienden celulares viejos
// (iPhone con iOS 12 en adelante, Android con Chrome 64 en adelante).
// Uso: npm install && npm run build
import { transformSync } from "esbuild";
import fs from "node:fs";
import path from "node:path";

const TARGET = ["safari12", "chrome64", "firefox62", "edge79"];
const DIST = "dist";
const COPIAR = ["index.html", "config.js", "_headers", "netlify.toml", "js", "img", "admin", "manual"];

fs.rmSync(DIST, { recursive: true, force: true });
for (const f of COPIAR) fs.cpSync(f, path.join(DIST, f), { recursive: true });

const js = code => transformSync(code, { loader: "js", target: TARGET, charset: "utf8" }).code;
const css = code => transformSync(code, { loader: "css", target: TARGET, charset: "utf8" }).code;

for (const f of fs.readdirSync(path.join(DIST, "js")).filter(f => f.endsWith(".js"))) {
  const p = path.join(DIST, "js", f);
  fs.writeFileSync(p, js(fs.readFileSync(p, "utf8")));
}
fs.writeFileSync(path.join(DIST, "config.js"), js(fs.readFileSync(path.join(DIST, "config.js"), "utf8")));
for (const f of ["index.html", "admin/index.html", "manual/index.html"]) {
  const p = path.join(DIST, f);
  let h = fs.readFileSync(p, "utf8");
  h = h.replace(/<script>([\s\S]*?)<\/script>/g, (_, c) => `<script>${js(c)}</script>`);
  h = h.replace(/<style>([\s\S]*?)<\/style>/g, (_, c) => `<style>${css(c)}</style>`);
  fs.writeFileSync(p, h);
}
console.log("Listo: dist/");
