/*
 * Intro de Un Amargo
 * ------------------------------------------------------------------
 * Una gota cae sobre la pantalla blanca, abre un círculo negro, el logo
 * cae y rebota, "unamargo" entra girando letra por letra y, al final, el
 * negro se cierra y deja ver la web.
 *
 * Cómo usarlo: pegá esta línea justo después de <body> en la página:
 *   <script src="intro-un-amargo.js"><\/script>   (sin la barra invertida)
 *
 * - Se ve una vez por visita (sessionStorage). Para verla siempre: ?intro
 * - Un clic, una tecla o un toque la saltean.
 * - Si la persona tiene "reducir movimiento" activado, muestra solo el logo y se va.
 */
(function () {
  'use strict';
  var KEY = 'ua-intro-vista';
  var force = /[?&]intro\b/.test(location.search);
  try { if (!force && sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch (e) {}

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INK = '#0a0a0a', PAPER = '#ffffff';
  var LOGO_U = 'M231 568.104C722.281 434.795 779.775 708.583 1260.46 1308.71C1549.24 1416.81 1649.63 1531.52 1625.83 1913.55C1851.2 2129.57 1856.88 2247.24 1949.23 2543.08C2001.47 2690.95 2010 2793.07 2035.63 2924.46C2035.3 2938.06 2134.65 3773.31 2134.71 3773.88V4623.29C2134.71 4893.33 2191.14 5092.84 2303.99 5221.81C2420.87 5346.76 2584.11 5409.23 2793.69 5409.23C2938.79 5409.23 3067.76 5379 3180.61 5318.54C3293.47 5254.06 3382.14 5157.33 3446.62 5028.35C3511.11 4895.35 3543.35 4730.1 3543.35 4532.61C3543.35 3264.32 3987.14 3015.38 4881.9 3015.38C4232.85 3579.44 4118.53 5318.54 5087.97 6177.03H3591.72V5795.92C3502.75 5901.18 3395.95 5987.91 3271.3 6056.12C3061.72 6168.97 2831.98 6225.39 2582.09 6225.39C2312.05 6225.39 2070.23 6173 1856.61 6068.21C1647.03 5963.42 1483.8 5804.21 1366.92 5590.6C1250.03 5372.95 1191.59 5096.87 1191.59 4762.34L1314 3234.24C1333.59 2900.93 1176.55 2409.5 1041.08 2093.77C762.856 1968.86 714.738 1845.23 784.329 1545.71L231 568.104Z';
  var LOGO_MATE = 'M7742.17 3362.67C9380.18 7296.92 3294.86 7056.75 4987.41 3362.67C6033.4 3619.39 6644.56 3620.22 7742.17 3362.67ZM7397.48 2832C7385.45 2984.99 7407.52 3053.74 7532.24 3127.07C6621.47 3327.26 6110.83 3327.41 5200.06 3127.07C5347.36 3048.85 5384.17 2981.89 5389.65 2832C6139.29 3002.67 6587.05 3001.46 7397.48 2832Z';

  // ── estilos ───────────────────────────────────────────────
  var css = [
    '#ua-intro{position:fixed;inset:0;z-index:2147483000;background:' + PAPER + ';overflow:hidden;cursor:pointer;',
    '  font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}',
    '#ua-intro *{box-sizing:border-box}',
    '#ua-intro .ua-ink{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:' + INK + ';transform:scale(0)}',
    '#ua-intro .ua-drop{position:absolute;left:50%;top:0;width:18px;height:26px;margin-left:-9px;background:' + INK + ';',
    '  border-radius:50% 50% 50% 50% / 62% 62% 38% 38%;opacity:0}',
    '#ua-intro .ua-mark{position:absolute;left:50%;top:50%;display:flex;align-items:center;gap:.18em;color:' + PAPER + ';',
    '  font-size:clamp(44px,11vw,132px);font-weight:700;letter-spacing:-.045em;line-height:1;transform:translate(-50%,-50%);white-space:nowrap}',
    '#ua-intro .ua-logo{position:relative;width:1.18em;height:1em;flex:none}',
    '#ua-intro .ua-logo svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}',
    '#ua-intro .ua-logo path{fill:' + PAPER + '}',
    '#ua-intro .ua-word{display:flex}',
    '#ua-intro .ua-l{display:inline-block;will-change:transform;opacity:0}',
    '#ua-intro .ua-streak{position:absolute;height:.07em;border-radius:1em;background:' + PAPER + ';opacity:0}',
    '#ua-intro .ua-skip{position:absolute;right:max(16px,env(safe-area-inset-right,0px));bottom:max(16px,env(safe-area-inset-bottom,0px));',
    '  color:rgba(255,255,255,.55);font-size:12px;letter-spacing:.14em;text-transform:uppercase;opacity:0}'
  ].join('\n');

  var root = document.createElement('div');
  root.id = 'ua-intro';
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', 'Un Amargo');
  var word = 'unamargo'.split('');
  root.innerHTML =
    '<style>' + css + '</style>' +
    '<div class="ua-ink"></div><div class="ua-drop"></div>' +
    '<div class="ua-mark">' +
      '<div class="ua-logo"><svg viewBox="0 0 8256 7030" aria-hidden="true">' +
        '<path class="ua-u" d="' + LOGO_U + '"/><path class="ua-m" d="' + LOGO_MATE + '"/></svg></div>' +
      '<div class="ua-word">' + word.map(function (c) { return '<span class="ua-l">' + c + '</span>'; }).join('') + '</div>' +
    '</div>' +
    '<div class="ua-skip" aria-hidden="true">Tocá para saltear</div>';

  // se monta lo antes posible para tapar la web desde el primer cuadro
  (document.body || document.documentElement).appendChild(root);
  var prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';

  var q = function (s) { return root.querySelector(s); };
  var qa = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
  var ink = q('.ua-ink'), drop = q('.ua-drop'), mark = q('.ua-mark'), skip = q('.ua-skip');
  var logoU = q('.ua-u'), logoM = q('.ua-m'), letters = qa('.ua-l');
  var running = [], timers = [], done = false;

  function anim(el, frames, opts) {
    if (!el.animate) return null;
    var a = el.animate(frames, Object.assign({ fill: 'both' }, opts));
    running.push(a);
    return a;
  }
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function cover() { return Math.ceil(Math.hypot(innerWidth, innerHeight) / 10) + 2; }   // escala para que el círculo cubra todo

  function finish() {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout);
    var out = root.animate ? root.animate(
      [{ clipPath: 'circle(150% at 50% 50%)' }, { clipPath: 'circle(0% at 50% 50%)' }],
      { duration: reduce ? 200 : 650, easing: 'cubic-bezier(.7,0,.25,1)', fill: 'forwards' }) : null;
    var end = function () {
      running.forEach(function (a) { try { a.cancel(); } catch (e) {} });
      root.remove();
      document.documentElement.style.overflow = prevOverflow;
      window.dispatchEvent(new CustomEvent('ua:intro-fin'));
    };
    if (out) out.onfinish = end; else end();
  }
  root.addEventListener('click', finish);
  addEventListener('keydown', finish, { once: true });

  // ── versión quieta para "reducir movimiento" ─────────────
  if (reduce || !root.animate) {
    ink.style.transform = 'scale(' + cover() + ')';
    letters.forEach(function (l) { l.style.opacity = 1; });
    later(900, finish);
    return;
  }

  var T = 0;   // ms de cada momento
  // 1. cae la gota y se estira al acelerar
  var dropY = innerHeight / 2 - 13;
  anim(drop, [
    { opacity: 0, transform: 'translateY(-40px) scale(.7,.7)' },
    { opacity: 1, transform: 'translateY(' + dropY * 0.35 + 'px) scale(.85,1.05)', offset: .35 },
    { opacity: 1, transform: 'translateY(' + dropY + 'px) scale(.75,1.35)' }
  ], { duration: 520, delay: T + 150, easing: 'cubic-bezier(.55,0,1,.45)' });
  T += 670;

  // 2. toca: la gota se aplasta, salpica y abre el negro
  anim(drop, [{ opacity: 1 }, { opacity: 0 }], { duration: 60, delay: T, fill: 'forwards' });
  anim(ink, [
    { transform: 'scale(1.2,.6)' },
    { transform: 'scale(4)', offset: .18 },
    { transform: 'scale(' + cover() + ')' }
  ], { duration: 720, delay: T, easing: 'cubic-bezier(.3,0,.2,1)' });
  for (var i = 0; i < 6; i++) {
    var sp = document.createElement('div');
    sp.className = 'ua-drop';
    sp.style.top = '50%'; sp.style.width = sp.style.height = (5 + (i % 3) * 3) + 'px';
    sp.style.borderRadius = '50%';
    root.insertBefore(sp, mark);
    var ang = (-160 + i * 28) * Math.PI / 180, dist = 40 + (i % 2) * 26;
    anim(sp, [
      { opacity: 1, transform: 'translate(0,0) scale(1)' },
      { opacity: 1, transform: 'translate(' + Math.cos(ang) * dist + 'px,' + Math.sin(ang) * dist + 'px) scale(.8)', offset: .6 },
      { opacity: 0, transform: 'translate(' + Math.cos(ang) * dist * 1.2 + 'px,' + (Math.sin(ang) * dist + 30) + 'px) scale(.3)' }
    ], { duration: 420, delay: T, easing: 'cubic-bezier(.2,.7,.4,1)' });
  }
  T += 520;

  // 3. el mate del logo cae y rebota; la "u" con la bombilla entra de costado
  anim(logoM, [
    { transform: 'translateY(-9000px) scale(1,1.15)', opacity: 1 },
    { transform: 'translateY(0) scale(1.18,.78)', offset: .55 },
    { transform: 'translateY(-1300px) scale(.94,1.06)', offset: .75 },
    { transform: 'translateY(0) scale(1.06,.95)', offset: .9 },
    { transform: 'translateY(0) scale(1,1)' }
  ], { duration: 780, delay: T, easing: 'cubic-bezier(.35,0,.25,1)' });
  anim(logoU, [
    { transform: 'translateX(-3200px) rotate(-25deg)', opacity: 0 },
    { transform: 'translateX(260px) rotate(6deg)', opacity: 1, offset: .7 },
    { transform: 'translateX(0) rotate(0)', opacity: 1 }
  ], { duration: 620, delay: T + 260, easing: 'cubic-bezier(.2,.8,.3,1)' });

  // 4. "unamargo": arranca apilada y girada, y cada letra cae en su lugar con rebote
  anim(mark, [
    { transform: 'translate(-50%,-50%) rotate(-90deg) scale(.7)' },
    { transform: 'translate(-50%,-50%) rotate(8deg) scale(1.03)', offset: .65 },
    { transform: 'translate(-50%,-50%) rotate(0) scale(1)' }
  ], { duration: 900, delay: T + 120, easing: 'cubic-bezier(.3,.7,.2,1)' });
  letters.forEach(function (l, i) {
    var dir = i % 2 ? 1 : -1;
    anim(l, [
      { opacity: 0, transform: 'translateY(' + (-0.9 * dir) + 'em) rotate(' + (40 * dir) + 'deg) scale(.4)' },
      { opacity: 1, transform: 'translateY(' + (0.12 * dir) + 'em) rotate(' + (-8 * dir) + 'deg) scale(1.08)', offset: .65 },
      { opacity: 1, transform: 'translateY(0) rotate(0) scale(1)' }
    ], { duration: 560, delay: T + 260 + i * 55, easing: 'cubic-bezier(.25,.8,.3,1.15)' });
  });
  // rayitas de velocidad alrededor de la palabra
  later(T + 380, function () {
    var r = mark.getBoundingClientRect();
    for (var k = 0; k < 8; k++) {
      var s = document.createElement('div');
      s.className = 'ua-streak';
      var left = k % 2 === 0, w = 18 + (k * 13) % 34;
      s.style.width = w + 'px';
      s.style.left = (left ? r.left - w - 14 - (k % 3) * 10 : r.right + 14 + (k % 3) * 10) + 'px';
      s.style.top = (r.top + r.height * (0.2 + (k * 0.17) % 0.7)) + 'px';
      root.appendChild(s);
      anim(s, [
        { opacity: 0, transform: 'translateX(' + (left ? 30 : -30) + 'px) scaleX(.2)' },
        { opacity: .9, transform: 'translateX(0) scaleX(1)', offset: .4 },
        { opacity: 0, transform: 'translateX(' + (left ? -24 : 24) + 'px) scaleX(.4)' }
      ], { duration: 520, delay: k * 35, easing: 'ease-out' });
    }
  });
  T += 1150;

  // 5. un pequeño latido del logo mientras se lee
  anim(q('.ua-logo'), [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
    { duration: 520, delay: T + 200, easing: 'ease-in-out', fill: 'forwards' });
  anim(skip, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 900 });
  T += 950;

  // 6. salida: las letras se escurren hacia abajo y el negro se cierra mostrando la web
  letters.slice().reverse().forEach(function (l, i) {
    anim(l, [
      { transform: 'translateY(0) scale(1,1)', opacity: 1 },
      { transform: 'translateY(.08em) scale(.92,1.12)', opacity: 1, offset: .3 },
      { transform: 'translateY(1.4em) scale(.5,1.6)', opacity: 0 }
    ], { duration: 420, delay: T + i * 30, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' });
  });
  anim(q('.ua-logo'), [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.6) translateY(.3em)' }],
    { duration: 380, delay: T + 160, easing: 'ease-in', fill: 'forwards' });
  later(T + 380, finish);
})();
