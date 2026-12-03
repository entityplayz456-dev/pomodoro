'use strict';
/* The Forbidden Garden — background layers. Purely decorative; never touches timer or log.
   1) an original painted-in-code jade garden (default)
   2) your own images (slideshow, slow drift, crop/zoom), stored only in this browser
   3) living overlays on top of either: drifting petals, golden motes, light shafts, mist */
const Garden = (() => {
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const r = (a, b) => a + rnd() * (b - a), f = (n) => n.toFixed(1);

  function bokeh(n, x0, x1, y0, y1, rr, cols, op) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<circle cx="${f(r(x0, x1))}" cy="${f(r(y0, y1))}" r="${f(r(rr[0], rr[1]))}" fill="${cols[i % cols.length]}" opacity="${f(r(op[0], op[1]))}"/>`;
    return s;
  }
  function trunk(x, w, lean, col) {
    const top = -40, pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10, y = 1100 - t * (1100 - top), off = Math.sin(t * 5 + x) * 26 * t + lean * t * 140, ww = w * (1 - t * 0.55); pts.push([x + off - ww / 2, y], [x + off + ww / 2, y]); }
    const L = pts.filter((_, i) => i % 2 === 0), R = pts.filter((_, i) => i % 2 === 1).reverse();
    return `<path d="M${[...L, ...R].map((p) => f(p[0]) + ' ' + f(p[1])).join(' L')}Z" fill="${col}"/>`;
  }
  function vine(x, y0, len) {
    let s = `<path d="M${f(x)} ${f(y0)} q${f(r(-20, 20))} ${f(len / 2)} ${f(r(-10, 10))} ${f(len)}" stroke="#1f3a24" stroke-width="${f(r(1.2, 2.6))}" fill="none"/>`;
    for (let k = 0; k < len / 16; k++) { const cx = x + r(-8, 8), cy = y0 + k * 16; s += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(r(3, 6))}" ry="${f(r(2, 4))}" fill="${['#2f5a35', '#3f7044', '#24472a'][k % 3]}" opacity=".9"/>`; if (rnd() < 0.22) s += `<circle cx="${f(cx + r(-6, 6))}" cy="${f(cy)}" r="${f(r(2.5, 5))}" fill="${['#d2465a', '#e88aa6', '#efe3d0', '#8f6fc6', '#e9884a'][Math.floor(r(0, 5))]}"/>`; }
    return s;
  }
  function figure(x, y, s, op) {   // a weathered seated statue, seen only as a soft shape in the mist
    return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${op}">
      <ellipse cx="0" cy="-330" rx="70" ry="84" /><ellipse cx="0" cy="-418" rx="34" ry="26"/>
      <path d="M-66 -300 Q-74 -250 -60 -230 L-52 -300Z M66 -300 Q74 -250 60 -230 L52 -300Z"/>
      <path d="M-60 -250 Q-170 -230 -200 -120 Q-230 -10 -260 40 L260 40 Q230 -10 200 -120 Q170 -230 60 -250Z"/>
      <path d="M-260 40 Q-280 90 -240 110 L240 110 Q280 90 260 40Z"/></g>`;
  }
  function svg() {
    seed = 3;
    const greens = ['#0f2a1c', '#14361f', '#1b4428', '#0b2016', '#23522f'];
    const flowers = ['#c2203a', '#e04a62', '#f2a0b8', '#efe6d4', '#9a76d6', '#6f5aa8', '#e8813f', '#f0b44a'];
    let vines = ''; for (let i = 0; i < 26; i++) vines += vine(r(0, 1920), r(-20, 120), r(120, 420));
    return `<svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs>
  <radialGradient id="g-light" cx=".55" cy=".3" r=".75"><stop offset="0" stop-color="#bfe8c8"/><stop offset=".22" stop-color="#5fae7a"/><stop offset=".55" stop-color="#1d5a3a"/><stop offset="1" stop-color="#06140d"/></radialGradient>
  <filter id="gb2"><feGaussianBlur stdDeviation="2"/></filter><filter id="gb6"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="gb14"><feGaussianBlur stdDeviation="14"/></filter><filter id="gb30" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="30"/></filter>
  <filter id="moss" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="4" seed="5" result="t"/><feDiffuseLighting in="t" lighting-color="#cfe6b0" surfaceScale="3"><feDistantLight azimuth="240" elevation="40"/></feDiffuseLighting><feComposite in2="SourceGraphic" operator="arithmetic" k1="1.1" k2="0" k3="0" k4="0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
</defs>
<rect width="1920" height="1080" fill="url(#g-light)"/>
<g filter="url(#gb30)" opacity=".75">${bokeh(70, 0, 1920, -50, 900, [40, 130], greens, [.4, .9])}</g>
<g filter="url(#gb14)" opacity=".85">${trunk(260, 120, .2, '#0c2416')}${trunk(820, 80, -.15, '#10301c')}${trunk(1500, 140, .1, '#0b2214')}${trunk(1800, 90, -.2, '#0e2a19')}</g>
<g filter="url(#gb6)" fill="#0d2618">${figure(1150, 900, 1.25, .55)}${figure(380, 960, .8, .45)}</g>
<g filter="url(#gb14)" opacity=".7">${bokeh(110, 0, 1920, 0, 1000, [6, 22], flowers, [.35, .85])}</g>
<g opacity=".9">${trunk(70, 170, .05, '#081a10')}${trunk(1880, 190, -.05, '#07170e')}</g>
<rect x="0" y="0" width="160" height="1080" fill="#0a1d12" filter="url(#moss)" opacity=".55"/><rect x="1760" y="0" width="160" height="1080" fill="#0a1d12" filter="url(#moss)" opacity=".55"/>
<g filter="url(#gb6)" opacity=".55">${vines}</g>
<g filter="url(#gb6)">${bokeh(46, 0, 1920, 880, 1080, [14, 40], flowers, [.55, .95])}</g>
<g filter="url(#gb30)">${bokeh(14, 0, 1920, 930, 1120, [60, 120], ['#b8183a', '#d84a66', '#efe2cf', '#7f5fc0'], [.5, .8])}</g>
</svg>`;
  }

  /* ---------- living overlay: petals, motes, light shafts ---------- */
  let cv, cx, parts = [], raf = 0, W = 0, H = 0;
  const PET = ['#c2203a', '#e04a62', '#f2a0b8', '#f4ece0', '#a588dc', '#e8813f'];
  function resize() { const d = Math.min(devicePixelRatio, 1.5); W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; }
  function petal(init) { const d = W / 1600; return { k: 'p', x: Math.random() * W * 1.1, y: init ? Math.random() * H : -20, vx: (-.2 - Math.random() * .5) * d, vy: (.35 + Math.random() * .6) * d, s: (4 + Math.random() * 6) * d, rot: Math.random() * 6, vr: (Math.random() - .5) * .03, ph: Math.random() * 6, c: PET[Math.floor(Math.random() * PET.length)], a: .55 + Math.random() * .4 }; }
  function mote(init) { const d = W / 1600; return { k: 'm', x: Math.random() * W, y: init ? Math.random() * H : H + 10, vx: (Math.random() - .5) * .15 * d, vy: -(.1 + Math.random() * .25) * d, s: (.8 + Math.random() * 1.8) * d, ph: Math.random() * 6, a: .25 + Math.random() * .5 }; }
  function frame() {
    raf = requestAnimationFrame(frame); cx.clearRect(0, 0, W, H);
    const t = performance.now() / 1000;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.k === 'p') {
        p.x += p.vx + Math.sin(t * .8 + p.ph) * .5; p.y += p.vy; p.rot += p.vr;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, .45 + .55 * Math.abs(Math.sin(t * 1.2 + p.ph)));
        cx.globalAlpha = p.a; cx.fillStyle = p.c; cx.beginPath(); cx.moveTo(0, -p.s); cx.bezierCurveTo(p.s * .9, -p.s * .5, p.s * .7, p.s * .8, 0, p.s); cx.bezierCurveTo(-p.s * .7, p.s * .8, -p.s * .9, -p.s * .5, 0, -p.s); cx.fill(); cx.restore();
        if (p.y > H + 20 || p.x < -30) parts[i] = petal(false);
      } else {
        p.x += p.vx + Math.sin(t * .5 + p.ph) * .2; p.y += p.vy;
        cx.globalAlpha = p.a * (.5 + .5 * Math.sin(t * 1.3 + p.ph)); cx.fillStyle = '#f3d58a'; cx.beginPath(); cx.arc(p.x, p.y, p.s, 0, 7); cx.fill();
        if (p.y < -10) parts[i] = mote(false);
      }
    }
    cx.globalAlpha = 1;
  }
  function overlay(on) {
    cancelAnimationFrame(raf); if (!cv) return; cx.clearRect(0, 0, W, H);
    document.body.classList.toggle('still', !on);
    if (!on || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    parts = [...Array.from({ length: 26 }, () => petal(true)), ...Array.from({ length: 40 }, () => mote(true))];
    frame();
  }
  function init(canvas) { cv = canvas; cx = cv.getContext('2d'); resize(); addEventListener('resize', resize); }

  /* ---------- deep temple bell (bonshō), with a distant-hall reverb ---------- */
  let verb = null;
  function reverb(c) {
    if (verb && verb.context === c) return verb;
    const len = c.sampleRate * 6, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb = c.createConvolver(); verb.buffer = buf; verb.connect(c.destination); return verb;
  }
  function bell(c, when, vol) {
    const t0 = c.currentTime + Math.max(0, when), f = 98, nodes = [];
    const dry = c.createGain(), wet = c.createGain(); dry.gain.value = vol * 0.34; wet.gain.value = vol * 0.22;
    dry.connect(c.destination); wet.connect(reverb(c));
    const parts = [[1, 1, 16], [1.004, .55, 14], [2.03, .5, 11], [2.76, .38, 8], [3.93, .24, 6], [5.41, .12, 4], [6.82, .06, 3]];
    parts.forEach(([m, a, dec]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
      o.connect(g); g.connect(dry); g.connect(wet); o.start(t0); o.stop(t0 + dec + 0.2); nodes.push(o);
    });
    // the soft wooden strike (shumoku against bronze)
    const nb = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.05));
    const n = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = nb; lp.type = 'lowpass'; lp.frequency.value = 520; ng.gain.value = 0.35;
    n.connect(lp); lp.connect(ng); ng.connect(dry); ng.connect(wet); n.start(t0); nodes.push(n);
    return nodes;
  }
  return { svg, init, overlay, bell };
})();
