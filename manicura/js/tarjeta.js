/* ABARU · Tarjeta de regalo: el mismo diseño en la web (HTML) y como imagen para enviar (PNG). */
(() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plata = n => "$" + Number(n || 0).toLocaleString("es-UY");
  const fechaCorta = d => { if (!d) return ""; const [y, m, dd] = String(d).slice(0, 10).split("-"); return `${dd}/${m}/${y}`; };

  if (!document.getElementById("gcard-css")) {
    const st = document.createElement("style"); st.id = "gcard-css";
    st.textContent = `
.gcard{position:relative;aspect-ratio:1.6;width:100%;max-width:440px;border-radius:24px;padding:20px 22px;color:#fff;overflow:hidden;font-family:Poppins,system-ui,sans-serif;
  background:radial-gradient(120% 90% at 100% 0%,rgba(255,255,255,.45),transparent 55%),linear-gradient(135deg,#2b2230,#5a3550 60%,#c96a98);box-shadow:0 26px 50px -24px rgba(90,30,60,.65);display:flex;flex-direction:column;text-align:left}
.gcard .gc-iso{position:absolute;right:-40px;bottom:-60px;width:62%;aspect-ratio:1;background:center/contain no-repeat;opacity:.16;pointer-events:none}
.gcard .gc-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;position:relative}
.gcard .gc-top b{font-family:Italiana,serif;font-size:30px;font-weight:400;letter-spacing:.04em;line-height:1}
.gcard .gc-top img{height:26px;filter:brightness(0) invert(1);opacity:.9}
.gcard .gc-sv{font-size:13px;opacity:.88;margin-top:4px;min-height:1.3em}
.gcard .gc-msg{font-size:12.5px;font-weight:300;opacity:.85;margin-top:6px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.gcard .gc-saldo{margin-top:auto;position:relative}
.gcard .gc-saldo small{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;opacity:.7}
.gcard .gc-saldo b{display:block;font-size:30px;font-weight:500;line-height:1.1}
.gcard .gc-saldo s{font-size:13px;opacity:.6;margin-left:8px;font-weight:400}
.gcard .gc-pie{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;font-size:11.5px;margin-top:8px;position:relative}
.gcard .gc-pie span{opacity:.8}
.gcard .gc-cod{font-size:14px;letter-spacing:.12em;font-weight:500;opacity:1!important}
.gcard .gc-cod small{display:block;font-size:9.5px;letter-spacing:.16em;opacity:.65;font-weight:400}
.gcard .gc-de{text-align:right}
.gcard.agotada{filter:grayscale(.7)}`;
    document.head.appendChild(st);
  }

  // t: { codigo, saldo, saldo_inicial, servicios, para, de, mensaje, vence, activa }
  function html(t, base = "") {
    const usada = t.saldo_inicial && t.saldo < t.saldo_inicial;
    return `<div class="gcard ${t.activa === false || t.saldo === 0 ? "agotada" : ""}">
      <span class="gc-iso" style="background-image:url('${esc(base)}img/isotipo-a.png')"></span>
      <div class="gc-top"><div><b>ABARU</b><div class="gc-sv">${esc(t.servicios || "Tarjeta de regalo")}</div>${t.mensaje ? `<div class="gc-msg">“${esc(t.mensaje)}”</div>` : ""}</div><img src="${esc(base)}img/destello.png" alt=""></div>
      <div class="gc-saldo"><small>Saldo${t.vence ? ` · vence ${fechaCorta(t.vence)}` : ""}</small><b>UY${plata(t.saldo)}${usada ? `<s>${plata(t.saldo_inicial)}</s>` : ""}</b></div>
      <div class="gc-pie"><span class="gc-cod"><small>CÓDIGO</small>${esc(t.codigo || "ABARU · REGALO")}</span>
        <span class="gc-de">${t.para ? "Para " + esc(t.para) : "soft beauty care"}${t.de ? "<br>De " + esc(t.de) : ""}</span></div>
    </div>`;
  }

  const cargarImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function cortar(ctx, txt, max) { if (ctx.measureText(txt).width <= max) return txt; while (txt && ctx.measureText(txt + "…").width > max) txt = txt.slice(0, -1); return txt + "…"; }
  function lineas(ctx, txt, max, n) {
    const ps = txt.split(/\s+/), out = []; let l = "";
    for (const p of ps) { const t = l ? l + " " + p : p; if (ctx.measureText(t).width > max && l) { out.push(l); l = p; } else l = t; }
    if (l) out.push(l);
    if (out.length > n) { out.length = n; out[n - 1] = cortar(ctx, out[n - 1] + "…", max); }
    return out;
  }

  // Imagen 1200×750 lista para mandar por WhatsApp.
  async function png(t, base = "") {
    const W = 1200, H = 750, P = 72;
    try { await Promise.all(["400 84px Italiana", "400 30px Poppins", "300 28px Poppins", "500 84px Poppins"].map(f => document.fonts.load(f))); } catch {}
    const [iso, des] = await Promise.all([cargarImg(base + "img/isotipo-a.png"), cargarImg(base + "img/destello.png")]);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    rr(ctx, 0, 0, W, H, 64); ctx.clip();
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#2b2230"); g.addColorStop(.6, "#5a3550"); g.addColorStop(1, "#c96a98");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W, 0, 0, W, 0, W * .75); rg.addColorStop(0, "rgba(255,255,255,.42)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    if (iso) { ctx.globalAlpha = .16; ctx.drawImage(iso, W - 560, H - 520, 700, 700); ctx.globalAlpha = 1; }
    if (des) { // destello en blanco
      const c2 = document.createElement("canvas"); c2.width = des.width; c2.height = des.height; const x2 = c2.getContext("2d");
      x2.drawImage(des, 0, 0); x2.globalCompositeOperation = "source-in"; x2.fillStyle = "#fff"; x2.fillRect(0, 0, c2.width, c2.height);
      const h = 86, w = h * des.width / des.height; ctx.globalAlpha = .9; ctx.drawImage(c2, W - P - w, P - 6, w, h); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#fff"; ctx.textBaseline = "alphabetic";
    ctx.font = "400 92px Italiana, serif"; ctx.fillText("ABARU", P, P + 70);
    ctx.font = "400 30px Poppins, sans-serif"; ctx.globalAlpha = .9; ctx.fillText(cortar(ctx, t.servicios || "Tarjeta de regalo", W - 2 * P - 120), P, P + 124); ctx.globalAlpha = 1;
    if (t.mensaje) { ctx.font = "300 28px Poppins, sans-serif"; ctx.globalAlpha = .82; lineas(ctx, `“${t.mensaje}”`, W - 2 * P - 160, 2).forEach((l, i) => ctx.fillText(l, P, P + 182 + i * 40)); ctx.globalAlpha = 1; }
    ctx.font = "400 22px Poppins, sans-serif"; ctx.globalAlpha = .7; ctx.letterSpacing = "4px"; ctx.fillText(("SALDO" + (t.vence ? ` · VENCE ${fechaCorta(t.vence)}` : "")), P, 470); ctx.letterSpacing = "0px"; ctx.globalAlpha = 1;
    ctx.font = "500 96px Poppins, sans-serif"; ctx.fillText("UY" + plata(t.saldo), P, 562);
    ctx.font = "400 20px Poppins, sans-serif"; ctx.globalAlpha = .65; ctx.letterSpacing = "4px"; ctx.fillText("CÓDIGO", P, 640); ctx.globalAlpha = 1;
    ctx.font = "500 40px Poppins, sans-serif"; ctx.letterSpacing = "5px"; ctx.fillText(t.codigo, P, 688); ctx.letterSpacing = "0px";
    ctx.textAlign = "right"; ctx.font = "400 28px Poppins, sans-serif"; ctx.globalAlpha = .88;
    if (t.para) ctx.fillText("Para " + cortar(ctx, t.para, 360), W - P, t.de ? 646 : 688);
    if (t.de) ctx.fillText("De " + cortar(ctx, t.de, 360), W - P, 688);
    if (!t.para && !t.de) ctx.fillText("soft beauty care & design", W - P, 688);
    return new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(new Error("No se pudo crear la imagen")), "image/png"); } catch (e) { rej(e); } });
  }

  window.AbaruTarjeta = { html, png };
})();
