/* ABARU · Convivir con el botón "Powered by Netlify" (lo agrega Netlify en el plan gratis,
   abajo a la derecha, por encima de todo). Medimos cuánto ocupa y lo dejamos en dos variables CSS:
     --badge : altura a esquivar por la barra flotante de reservar, solo si se cruzan;
     --bp    : altura a esquivar por lo que va pegado abajo y a lo ancho (paneles, pestañas del panel).
   Si Netlify no muestra el botón (o la persona lo cierra), las dos quedan en 0 y todo vuelve a su lugar. */
(function () {
  let raf = 0;
  function medir() {
    raf = 0;
    const f = document.getElementById("nl-badge-frame");
    let h = 0, izq = innerWidth;
    if (f) {
      const cs = getComputedStyle(f), r = f.getBoundingClientRect();
      if (cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity !== 0 && r.height > 0 && r.top < innerHeight) {
        h = Math.max(0, Math.ceil(innerHeight - r.top) - 6); izq = r.left;
      }
    }
    const fl = document.getElementById("flota");
    const cruza = fl ? fl.getBoundingClientRect().right > izq : true;
    const raiz = document.documentElement.style;
    raiz.setProperty("--badge", (cruza ? h : 0) + "px");
    // los paneles y pestañas ocupan todo el ancho en pantallas chicas; en compu van centrados o a la izquierda
    raiz.setProperty("--bp", (innerWidth < 962 ? h : 0) + "px");
  }
  const pedir = () => { if (!raf) raf = requestAnimationFrame(medir); };
  const empezar = () => {
    new MutationObserver(pedir).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
    addEventListener("resize", pedir);
    [300, 1000, 2500, 5000, 9000].forEach(t => setTimeout(pedir, t));
    pedir();
  };
  document.body ? empezar() : addEventListener("DOMContentLoaded", empezar);
})();
