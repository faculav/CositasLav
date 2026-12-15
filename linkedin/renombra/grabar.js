// Graba un video corto de https://renombra-app.web.app funcionando y saca capturas.
// Uso: node linkedin/renombra/grabar.js   (desde la raíz del repo)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL = 'https://renombra-app.web.app';
const OUT = __dirname;
const W = 1080, H = 1350; // 4:5, el formato vertical que mejor ocupa el feed de LinkedIn

const wait = ms => new Promise(r => setTimeout(r, ms));

async function smoothScroll(page, y, ms = 900) {
  await page.evaluate(([y, ms]) => new Promise(res => {
    const y0 = scrollY, t0 = performance.now();
    const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    (function f(now) {
      const p = Math.min(1, (now - t0) / ms);
      scrollTo(0, y0 + (y - y0) * ease(p));
      p < 1 ? requestAnimationFrame(f) : res();
    })(performance.now());
  }), [y, ms]);
}

(async () => {
  const browser = await chromium.launch();

  // 1) Video
  const tmp = path.join(OUT, '_tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: W, height: H }, locale: 'es-UY',
    colorScheme: 'light', recordVideo: { dir: tmp, size: { width: W, height: H } },
  });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const loadedAt = (Date.now() - t0) / 1000;
  await wait(2200);

  const mainY = await page.evaluate(() => document.getElementById('maquina').offsetTop - 30);
  await smoothScroll(page, mainY, 1000);
  await wait(400);

  // escribir una marca a mano
  await page.click('#clear');
  await page.type('#txt', 'Renombra', { delay: 140 });
  await wait(1600);

  // la ruleta de vocales con ejemplos
  for (let i = 0; i < 3; i++) { await page.click('#rand'); await wait(1500); }

  // otra tipografía
  await page.fill('#txt', 'Café Puerto');
  await page.evaluate(() => document.querySelector('.row') && 0);
  for (const f of ['Dela Gothic', 'Bungee', 'Tilt Warp']) {
    await page.selectOption('#font', { label: f });
    await wait(1100);
  }

  // invertir la página
  await smoothScroll(page, 0, 700);
  await page.click('#theme');
  await wait(1200);
  await smoothScroll(page, mainY, 900);
  await page.click('#rand');
  await wait(1600);

  // ideas de nombre
  const ideasY = await page.evaluate(() => document.querySelector('.ideas').offsetTop - 400);
  await smoothScroll(page, ideasY, 900);
  await wait(1800);

  // vuelta al azul
  await page.click('#theme');
  await wait(1200);
  await smoothScroll(page, 0, 1100);
  await wait(1400);

  const vid = page.video();
  await ctx.close();
  const webm = await vid.path();
  fs.writeFileSync(path.join(tmp, 'start.txt'), String(loadedAt));
  fs.renameSync(webm, path.join(tmp, 'raw.webm'));

  // 2) Capturas (a 2x para que se vean nítidas)
  const shots = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, locale: 'es-UY', colorScheme: 'light' });
  const p = await shots.newPage();
  await p.goto(URL, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await wait(1200);
  await p.screenshot({ path: path.join(OUT, 'captura-1-portada.png') });

  await p.evaluate(() => scrollTo(0, document.getElementById('maquina').offsetTop - 30));
  await p.fill('#txt', 'Renombra');
  await wait(800);
  await p.screenshot({ path: path.join(OUT, 'captura-2-variaciones.png') });

  await p.fill('#txt', 'Café Puerto');
  await p.selectOption('#font', { label: 'Bungee' });
  await p.evaluate(() => document.documentElement.dataset.theme = 'dark');
  await wait(1200);
  await p.screenshot({ path: path.join(OUT, 'captura-3-invertida.png') });

  await p.evaluate(() => document.documentElement.dataset.theme = 'light');
  await p.selectOption('#font', { label: 'Unbounded' });
  await p.fill('#txt', 'Renombra');
  await p.evaluate(() => scrollTo(0, document.querySelector('.ideas').offsetTop - 500));
  await wait(1000);
  await p.screenshot({ path: path.join(OUT, 'captura-4-ideas.png') });

  // versión en inglés
  const en = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, locale: 'en-US', colorScheme: 'light' });
  const pe = await en.newPage();
  await pe.goto(URL, { waitUntil: 'networkidle' });
  await pe.evaluate(() => document.fonts.ready);
  await wait(1200);
  await pe.screenshot({ path: path.join(OUT, 'captura-5-en.png') });

  await browser.close();
  console.log('listo; carga en', loadedAt, 's');
})();
