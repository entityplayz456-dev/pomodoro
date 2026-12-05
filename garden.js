'use strict';
/* The Forbidden Garden — background layers. Purely decorative; never touches timer or log.
   1) the sanctuary: an original painting stored with the app (default)
   2) your own images (slideshow, slow drift, crop/zoom), stored only in this browser
   3) living overlays on top of either: drifting petals, golden motes, light shafts, mist */
const Garden = (() => {
  /* ---------- the sanctuary: an original painted background (bg/sanctuary*.webp) ----------
     #scene is sized to exactly the area the image covers on screen, so the living lights placed
     inside it (lantern flames, the glow on the great face, the light shafts) stay pinned to the
     painting at any window size or aspect ratio. */
  const IMG_W = 2560, IMG_H = 1440;
  const LIGHTS = [   // [x%, y%, size (vw of image), class]
    [64.6, 29.6, 26, 'aura'], [52.34, 72.2, 9, 'lamp'], [20.3, 76.1, 8, 'lamp l2'], [73.8, 66.4, 5, 'lamp l3'],
  ];
  function svg() {
    return '<div class="shafts"><i></i><i></i><i></i></div>' + LIGHTS.map(([x, y, s, c]) => `<b class="${c}" style="left:${x}%;top:${y}%;--s:${s}"></b>`).join('');
  }
  function place(el, focusX) {   // emulate background-size:cover with a horizontal focus point
    const vw = innerWidth, vh = innerHeight, k = Math.max(vw / IMG_W, vh / IMG_H), w = IMG_W * k, h = IMG_H * k;
    const fx = focusX == null ? .5 : focusX;
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.left = Math.min(0, Math.max(vw - w, vw / 2 - w * fx)) + 'px'; el.style.top = (vh - h) / 2 + 'px';
  }

  /* ---------- living overlay: falling petals and golden dust ----------
     Adaptive: the count scales with screen area and device strength, drawing is capped at ~30 fps,
     it stops entirely while the tab is hidden, and it is off under prefers-reduced-motion. */
  let cv, cx, parts = [], raf = 0, W = 0, H = 0, D = 1, on = false, last = 0, slow = 0, budget = 1;
  const PET = [[150, 26, 46], [118, 22, 40], [236, 226, 210], [206, 142, 152], [176, 74, 92]];   // crimson, burgundy, ivory, muted pink, rose
  const lite = () => document.body.classList.contains('lite');
  function resize() { D = Math.min(devicePixelRatio || 1, 1.5); W = cv.width = Math.round(innerWidth * D); H = cv.height = Math.round(innerHeight * D); }
  function petal(init) {
    const z = .45 + Math.random() * .55, k = W / 1600;   // z: depth — far petals are smaller, slower and fainter
    return { k: 'p', z, x: Math.random() * W * 1.15, y: init ? Math.random() * H : -20 * D, vx: (-8 - Math.random() * 16) * k * z, vy: (16 + Math.random() * 20) * k * z,
      s: (3.2 + Math.random() * 4.5) * k * z * 1.4, rot: Math.random() * 6, vr: (Math.random() - .5) * .9, ph: Math.random() * 6, sw: 10 + Math.random() * 18, c: PET[Math.floor(Math.random() * PET.length)], a: (.45 + Math.random() * .4) * (.5 + z * .5) };
  }
  function mote(init) { const k = W / 1600; return { k: 'm', x: Math.random() * W, y: init ? Math.random() * H : H + 10, vx: (Math.random() - .5) * 4 * k, vy: -(3 + Math.random() * 7) * k, s: (.6 + Math.random() * 1.2) * k * D, ph: Math.random() * 6, a: .2 + Math.random() * .4 }; }
  function counts() {
    const area = Math.min(2.2, (innerWidth * innerHeight) / (1920 * 1080)), q = (lite() ? .5 : 1) * budget;
    return [Math.round(Math.max(6, 16 * Math.sqrt(area)) * q), Math.round(Math.max(8, 22 * Math.sqrt(area)) * q)];
  }
  function populate() { const [np, nm] = counts(); parts = [...Array.from({ length: np }, () => petal(true)), ...Array.from({ length: nm }, () => mote(true))]; }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); if (dt < .03) return;    // ~30 fps is plenty for slow drift
    last = now;
    if (dt > .06) { if (++slow > 40 && budget > .5) { budget = .5; slow = 0; populate(); } } else slow = Math.max(0, slow - 1);
    cx.clearRect(0, 0, W, H); const t = now / 1000;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.k === 'p') {
        p.x += (p.vx + Math.sin(t * .7 + p.ph) * p.sw * p.z) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const flip = .3 + .7 * Math.abs(Math.sin(t * .9 + p.ph));          // the petal turning over as it falls
        cx.setTransform(Math.cos(p.rot), Math.sin(p.rot), -Math.sin(p.rot) * flip, Math.cos(p.rot) * flip, p.x, p.y);
        cx.globalAlpha = p.a; cx.fillStyle = `rgb(${p.c[0]},${p.c[1]},${p.c[2]})`;
        cx.beginPath(); cx.moveTo(0, -p.s); cx.bezierCurveTo(p.s * .95, -p.s * .45, p.s * .6, p.s * .85, 0, p.s); cx.bezierCurveTo(-p.s * .6, p.s * .85, -p.s * .95, -p.s * .45, 0, -p.s); cx.fill();
        cx.globalAlpha = p.a * .35; cx.fillStyle = '#fff3e6'; cx.beginPath(); cx.ellipse(-p.s * .15, -p.s * .25, p.s * .18, p.s * .45, .2, 0, 7); cx.fill();
        if (p.y > H + 30 || p.x < -40) parts[i] = petal(false);
      } else {
        p.x += (p.vx + Math.sin(t * .4 + p.ph) * 3) * dt; p.y += p.vy * dt;
        cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = p.a * (.45 + .55 * Math.sin(t * .9 + p.ph)) ; cx.fillStyle = '#e9cf8c';
        cx.beginPath(); cx.arc(p.x, p.y, p.s, 0, 7); cx.fill();
        if (p.y < -10) parts[i] = mote(false);
      }
    }
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1;
  }
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function run() { cancelAnimationFrame(raf); raf = 0; if (!cv) return; cx.clearRect(0, 0, W, H); if (on && !document.hidden && !reduced()) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function overlay(v) { on = !!v; document.body.classList.toggle('still', !on); if (on) populate(); run(); }
  function init(canvas) {
    cv = canvas; cx = cv.getContext('2d'); resize();
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (on) populate(); }, 150); });
    document.addEventListener('visibilitychange', run);          // nothing is drawn while the tab is hidden
  }

  /* ---------- deep temple bell (bonshō) heard across a mountain sanctuary ----------
     A struck bronze voice: a low hum, a deep fundamental and inharmonic metallic partials. Close
     pairs of partials beat slowly against each other (the bell's characteristic swell), the pitch
     settles a fraction after the strike, and a long, dark hall reverb carries it away. */
  let bus = null;
  function busFor(c) {
    if (bus && bus.c === c) return bus;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = .004; lim.release.value = .4; lim.connect(c.destination);
    const len = Math.floor(c.sampleRate * 9), pre = Math.floor(c.sampleRate * .045), buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = pre; i < len; i++) { const t = (i - pre) / (len - pre); d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (t < .02 ? t / .02 : 1); } }
    const verb = c.createConvolver(); verb.buffer = buf;
    const dark = c.createBiquadFilter(); dark.type = 'lowpass'; dark.frequency.value = 2300; dark.Q.value = .3;
    verb.connect(dark); dark.connect(lim);
    return (bus = { c, lim, verb });
  }
  // [ratio, amplitude, decay seconds]
  const VOICE = [[.5, .42, 28], [1, 1, 24], [1.0075, .62, 22], [2.01, .5, 15], [2.024, .3, 13], [2.74, .32, 10], [3.93, .22, 7], [5.38, .13, 4.6], [6.83, .07, 3.2], [8.26, .035, 2.2]];
  const BELL_NODES = VOICE.length + 1;
  function bell(c, when, vol) {
    const t0 = c.currentTime + Math.max(0, when), f = 86, nodes = [], b = busFor(c);
    duck(c, t0);
    const dry = c.createGain(), wet = c.createGain(); dry.gain.value = vol * .2; wet.gain.value = vol * .3;
    dry.connect(b.lim); wet.connect(b.verb);
    VOICE.forEach(([m, a, dec]) => {
      const o = c.createOscillator(), gn = c.createGain(), hz = f * m;
      o.type = 'sine'; o.frequency.setValueAtTime(hz * 1.004, t0); o.frequency.exponentialRampToValueAtTime(hz, t0 + .9);
      const atk = m < 1.5 ? .035 : .006;                                  // highs speak instantly, the body blooms
      gn.gain.setValueAtTime(.0001, t0); gn.gain.exponentialRampToValueAtTime(a, t0 + atk); gn.gain.exponentialRampToValueAtTime(.0001, t0 + dec);
      o.connect(gn); gn.connect(dry); gn.connect(wet); o.start(t0); o.stop(t0 + dec + .1); nodes.push(o);
    });
    // the wooden beam (shumoku) meeting bronze: a soft, low thud with a breath of noise
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(68, t0); o.frequency.exponentialRampToValueAtTime(44, t0 + .3);
    og.gain.setValueAtTime(.0001, t0); og.gain.exponentialRampToValueAtTime(.55, t0 + .005); og.gain.exponentialRampToValueAtTime(.0001, t0 + .4);
    o.connect(og); og.connect(dry); og.connect(wet); o.start(t0); o.stop(t0 + .5); nodes.push(o);
    const nb = c.createBuffer(1, Math.floor(c.sampleRate * .3), c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * .035));
    const n = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = nb; lp.type = 'lowpass'; lp.frequency.value = 650; ng.gain.value = .3;
    n.connect(lp); lp.connect(ng); ng.connect(dry); ng.connect(wet); n.start(t0); nodes.push(n);
    return nodes;
  }

  /* ---------- garden sounds: wind in the canopy, a hidden stream, a low drone, distant bowls and chimes ----------
     Everything is synthesised here (no audio files): two looping noise beds made once, three soft
     oscillators, and an occasional singing bowl or wind chime on a pentatonic scale, far off in the
     same hall reverb as the bell. The garden falls quiet for a moment whenever the bell strikes. */
  let amb = null;
  const PENTA = [293.66, 349.23, 392, 440, 523.25, 587.33];   // D minor pentatonic
  function pinkBuf(c, secs) {
    const sr = c.sampleRate, n = Math.floor(sr * secs), fade = Math.floor(sr * .6), buf = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
      for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = d[i] * k + d[n - fade + i] * (1 - k); }   // seamless loop
    }
    return { buf, end: (n - fade) / sr };
  }
  function brookBuf(c, secs) {   // a stream: a bed of hiss and thousands of tiny rising bubbles
    const sr = c.sampleRate, n = Math.floor(sr * secs), buf = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * .012;
      for (let b = 0; b < secs * 38; b++) {
        const start = Math.floor(Math.random() * n), f0 = 450 + Math.pow(Math.random(), 2) * 2000, dur = .006 + Math.random() * .026, amp = .015 + Math.random() * .045, len = Math.floor(dur * 5 * sr);
        let ph = 0;
        for (let k = 0; k < len; k++) { const t = k / sr; ph += 2 * Math.PI * f0 * (1 + t / dur * .9) / sr; d[(start + k) % n] += Math.sin(ph) * Math.exp(-t / dur) * amp; }
      }
    }
    return { buf, end: secs };
  }
  function loop(c, b, dest) { const s = c.createBufferSource(); s.buffer = b.buf; s.loop = true; s.loopEnd = b.end; s.connect(dest); s.start(c.currentTime, Math.random() * b.end * .9); return s; }
  function lfo(c, hz, depth, param) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); return o; }
  function build(c) {
    const b = busFor(c), A = { c, src: [], vol: .5, timer: 0, kill: 0 };
    A.master = c.createGain(); A.master.gain.value = 0; A.master.connect(b.lim);
    const send = c.createGain(); send.gain.value = .22; A.master.connect(send); send.connect(b.verb);
    // wind moving through high leaves: pink noise through a slowly wandering band
    const wind = c.createBiquadFilter(); wind.type = 'bandpass'; wind.Q.value = .7; wind.frequency.value = 520;
    const wg = c.createGain(); wg.gain.value = .55; wind.connect(wg); wg.connect(A.master);
    A.src.push(loop(c, pinkBuf(c, 14), wind), lfo(c, .031, 260, wind.frequency), lfo(c, .067, .3, wg.gain));
    // the stream, off to one side
    const br = c.createBiquadFilter(); br.type = 'lowpass'; br.frequency.value = 3200; const bp = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (bp.pan) bp.pan.value = .35;
    const bg = c.createGain(); bg.gain.value = .5; br.connect(bg); bg.connect(bp); bp.connect(A.master);
    A.src.push(loop(c, brookBuf(c, 12), br), lfo(c, .043, .12, bg.gain));
    // a low drone, more felt than heard
    const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 480; const dg = c.createGain(); dg.gain.value = .045; dl.connect(dg); dg.connect(A.master);
    for (const [hz, det] of [[110, 0], [110.35, 0], [164.81, 0], [220.4, 0]]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz + det; o.connect(dl); o.start(); A.src.push(o); }
    A.src.push(lfo(c, .09, .018, dg.gain));
    A.chimes = c.createGain(); A.chimes.gain.value = .5; A.chimes.connect(A.master);
    return A;
  }
  function bowl(A) {   // a singing bowl struck somewhere in the garden
    const c = A.c, t0 = c.currentTime + .05, f = PENTA[Math.floor(Math.random() * PENTA.length)] / (Math.random() < .5 ? 2 : 1), pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (pan.pan) pan.pan.value = Math.random() * 1.2 - .6; pan.connect(A.chimes);
    for (const [m, a, dec] of [[1, .32, 11], [1.004, .2, 10], [2.76, .12, 6], [5.4, .05, 3], [8.93, .02, 1.6]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m;
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + dec);
      o.connect(g); g.connect(pan); o.start(t0); o.stop(t0 + dec + .1);
    }
  }
  function chime(A) {   // a few notes of a wind chime, as a breeze passes
    const c = A.c, n = 2 + Math.floor(Math.random() * 4); let t = c.currentTime + .05;
    for (let i = 0; i < n; i++) {
      const f = PENTA[Math.floor(Math.random() * PENTA.length)] * 2, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
      o.frequency.value = f; o2.frequency.value = f * 2.76;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.07, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2);
      const g2 = c.createGain(); g2.gain.value = .25; o.connect(g); o2.connect(g2); g2.connect(g); g.connect(A.chimes);
      o.start(t); o2.start(t); o.stop(t + 3.3); o2.stop(t + 3.3); t += .18 + Math.random() * .5;
    }
  }
  function nextChime(first) {
    clearTimeout(amb.timer);
    amb.timer = setTimeout(() => { if (!amb || !amb.on) return; (Math.random() < .5 ? bowl : chime)(amb); nextChime(); }, first ? 6000 + Math.random() * 8000 : 16000 + Math.random() * 32000);
  }
  function ambient(c, on, vol) {
    if (vol != null && amb) amb.vol = vol;
    if (on) {
      if (!amb || amb.c !== c) { amb = build(c); amb.vol = vol ?? .5; }
      clearTimeout(amb.kill); const t = c.currentTime;
      if (!amb.on) { amb.on = true; amb.master.gain.cancelScheduledValues(t); amb.master.gain.setValueAtTime(amb.master.gain.value, t); amb.master.gain.setTargetAtTime(amb.vol, t, 1.4); nextChime(true); }
    } else if (amb && amb.on) {
      amb.on = false; clearTimeout(amb.timer); const t = c.currentTime, A = amb;
      A.master.gain.cancelScheduledValues(t); A.master.gain.setValueAtTime(A.master.gain.value, t); A.master.gain.setTargetAtTime(0, t, .45);
      A.kill = setTimeout(() => { A.src.forEach((s) => { try { s.stop(); } catch {} }); try { A.master.disconnect(); } catch {} if (amb === A) amb = null; }, 3500);   // stop everything once silent
    }
  }
  function ambVolume(v) { if (!amb) return; amb.vol = v; if (amb.on) { const t = amb.c.currentTime; amb.master.gain.cancelScheduledValues(t); amb.master.gain.setTargetAtTime(v, t, .15); } }
  function duck(c, t0) {   // the garden holds its breath for the bell
    if (!amb || !amb.on || amb.c !== c) return; const g = amb.master.gain;
    g.cancelScheduledValues(t0); g.setTargetAtTime(amb.vol * .3, t0, .12); g.setTargetAtTime(amb.vol, t0 + 7, 2.5);
  }
  return { svg, place, init, overlay, bell, BELL_NODES, ambient, ambVolume, isAmbient: () => !!(amb && amb.on) };
})();
