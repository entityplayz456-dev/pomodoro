'use strict';
(() => {
/* =========================================================================
   The Forbidden Garden — 50/10 focus timer with a study log.
   Engine: timestamp based (accurate in background tabs, across reloads and
   midnight). The scene and styling never touch the timer or the log.
   ========================================================================= */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const isKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && keyOf(parseKey(k)) === k;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d) => addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7));
const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); };
const hm = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : ''); };
const hrs = (ms) => { const h = ms / 3600000; return h >= 10 ? Math.round(h) + 'h' : (Math.round(h * 10) / 10) + 'h'; };
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2300); };
const ls = { get: (k, f) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? f; } catch { return f; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };



/* ---------------- settings ---------------- */
const cfg = Object.assign({ focus: 50, brk: 10, auto: false, vol: 0.85, amb: false, ambVol: 0.5, src: 'temple', musVol: 0.6, shuffle: false, track: '', notify: false, wake: true, fx: true, dim: 0.3, bgMode: 'garden', rotate: 'session', drift: true, zoom: 1.16, posX: 50, posY: 50 }, ls.get('fg.cfg', {}));
const saveCfg = () => ls.set('fg.cfg', cfg);
const phaseMs = (m) => (m === 'focus' ? cfg.focus : cfg.brk) * 60000;

/* ---------------- timer state (timestamp based) ---------------- */
let st = ls.get('fg.state', null);
if (!st || !st.mode) st = { mode: 'focus', running: false, endsAt: 0, remaining: phaseMs('focus'), total: phaseMs('focus'), creditedUntil: 0 };
const saveSt = () => ls.set('fg.state', st);

/* ---------------- study log (IndexedDB) ---------------- */
let days = new Map(); const dirty = new Set(); let dbOk = false;
const rec = (k) => { let r = days.get(k); if (!r) { r = { date: k, ms: 0, sessions: 0 }; days.set(k, r); } return r; };
function credit(a, b) {   // focused time [a,b) → the local day(s) it happened on (splits at midnight)
  while (b > a) { const d = new Date(a), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), seg = Math.min(b, next); const k = keyOf(d); rec(k).ms += seg - a; dirty.add(k); a = seg; }
}
async function flush() {
  if (!dirty.size || !dbOk) return;
  const recs = [...dirty].map((k) => days.get(k)); dirty.clear();
  try { await DB.merge(recs.map((r) => ({ ...r, ms: Math.max(0, Math.round(r.ms)) }))); }
  catch (e) { recs.forEach((r) => dirty.add(r.date)); console.error(e); toast('Could not save — will retry'); }
}
setInterval(flush, 10000);

/* ---------------- bell: one strike, exactly at focus end ----------------
   Browsers only let a page make sound after the person has interacted with it, and may suspend
   audio at any time (sleep, device changes). So: resume on every interaction and on return to the
   tab, show a quiet prompt while sound is unavailable, never ring twice for the same ending (even
   with two tabs open), and say so if the bell had to stay silent. */
let ac = null, bellNodes = [], bellFor = 0;
const TAB = Math.random().toString(36).slice(2);
function audio() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.onstatechange = () => { syncSound(); applyAmb(); }; }
    if (ac.state !== 'running') ac.resume().then(() => { syncSound(); applyAmb(); }, () => {});
  } catch {}
  return ac;
}
const soundOk = () => !!ac && ac.state === 'running';
function syncSound() { document.body.classList.toggle('needs-sound', ((st.running && st.mode === 'focus') || cfg.amb) && !soundOk()); }

/* ---------------- garden sounds (ambience) ---------------- */
/* What the speaker button plays: the synthesised temple sounds, your own music, or both. */
const wantMusic = () => cfg.amb && cfg.src !== 'temple' && tracks.length > 0;
const wantTemple = () => cfg.amb && (cfg.src !== 'music' || !tracks.length);   // no music added yet → the temple plays
function applyAmb() { if (!ac) return; if (soundOk() || !cfg.amb) Garden.ambient(ac, wantTemple() && soundOk(), cfg.ambVol); applyMusic(); }

/* ---------------- my music: your own audio files, stored only in this browser ---------------- */
let tracks = [], mus = null;
async function loadTracks() { try { tracks = ((await DB.getMeta('auds')) || []).filter(Boolean); } catch { tracks = []; } }
function musicNode() {
  if (mus) return mus;
  const el = new Audio(); el.preload = 'auto';
  const g = ac.createGain(); g.gain.value = 0; ac.createMediaElementSource(el).connect(g); g.connect(ac.destination);
  el.addEventListener('ended', () => nextTrack(1));
  el.addEventListener('error', () => { if (!mus.on || !el.getAttribute('src')) return; if (++mus.errs >= tracks.length) { toast('Your music could not be played'); return; } toast('Skipping a track the browser cannot play'); nextTrack(1); });
  el.addEventListener('playing', () => { mus.errs = 0; });
  return (mus = { el, g, idx: -1, url: null, on: false, errs: 0 });
}
async function loadTrack(i) {
  const m = musicNode(); if (!tracks.length) return false;
  i = ((i % tracks.length) + tracks.length) % tracks.length;
  let blob; try { blob = await DB.getMeta('aud:' + tracks[i].id); } catch {}
  if (!blob) return false;
  if (m.url) URL.revokeObjectURL(m.url);
  m.url = URL.createObjectURL(blob); m.el.src = m.url; m.idx = i; cfg.track = tracks[i].id; saveCfg(); paintNowPlaying();
  return true;
}
async function nextTrack(d) {
  if (!tracks.length) return; const m = musicNode(), n = tracks.length;
  const i = cfg.shuffle && n > 1 && d > 0 ? (m.idx + 1 + Math.floor(Math.random() * (n - 1))) % n : m.idx + d;
  if (await loadTrack(i) && m.on) m.el.play().catch(() => {});
}
const musVolFade = (v, tc) => { const t = ac.currentTime, g = mus.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(v, t, tc); };
function applyMusic() {
  if (!ac) return;
  if (wantMusic() && soundOk()) {
    const m = musicNode();
    if (m.on) { musVolFade(cfg.musVol, .15); return; }
    m.on = true;
    (async () => {
      if (m.idx < 0 || !tracks[m.idx]) await loadTrack(Math.max(0, tracks.findIndex((t) => t.id === cfg.track)));
      try { await m.el.play(); } catch {}
      if (m.on) musVolFade(cfg.musVol, .8);   // fade in
    })();
  } else if (mus && mus.on) {
    mus.on = false; musVolFade(0, .3);
    setTimeout(() => { if (!mus.on) mus.el.pause(); }, 1500);   // fade out, then really stop
  }
  paintNowPlaying();
}
Garden.onBell((c, t0) => {   // the music dips for the focus bell, then returns
  if (!mus || !mus.on || c !== ac) return; const g = mus.g.gain;
  g.cancelScheduledValues(t0); g.setTargetAtTime(cfg.musVol * .2, t0, .12); g.setTargetAtTime(cfg.musVol, t0 + 8, 2.5);
});
const AUDIO_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i;
async function addTracks(files) {
  let n = 0;
  for (const f of files) {
    if (!f.type.startsWith('audio/') && !AUDIO_EXT.test(f.name)) continue;
    const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try { await DB.setMeta('aud:' + id, f); tracks.push({ id, name: f.name.replace(/\.[^.]+$/, '') }); n++; } catch { toast('Could not store ' + f.name + ' (storage full?)'); }
  }
  await DB.setMeta('auds', tracks);
  if (n) {
    if (cfg.src === 'temple') cfg.src = 'music';
    cfg.amb = true; saveCfg(); audio(); applyAmb(); paintSoundBtn(); syncSound();
    toast(`Added ${n} track${n === 1 ? '' : 's'}`);
  } else toast('No audio files found');
  if (!$('#modal').hidden && $('#modal').dataset.kind === 'settings') openSettings();
}
async function removeTrack(id) {
  const i = tracks.findIndex((t) => t.id === id); if (i < 0) return;
  const playing = mus && mus.idx === i;
  tracks.splice(i, 1); await DB.setMeta('auds', tracks); await DB.setMeta('aud:' + id, null);
  if (mus) {
    if (playing) { mus.el.pause(); mus.el.removeAttribute('src'); mus.idx = -1; if (tracks.length && mus.on) { await loadTrack(i); mus.el.play().catch(() => {}); } }
    else if (mus.idx > i) mus.idx--;
  }
  if (!tracks.length) { if (mus) { mus.on = false; mus.el.pause(); } cfg.src = 'temple'; saveCfg(); applyAmb(); }
  paintNowPlaying(); openSettings();
}
function paintNowPlaying() {
  const playing = mus && mus.on && tracks[mus.idx];
  document.querySelectorAll('.tracks li').forEach((li, i) => li.classList.toggle('cur', !!playing && i === mus.idx));
  if ('mediaSession' in navigator && playing) navigator.mediaSession.metadata = new MediaMetadata({ title: tracks[mus.idx].name, artist: 'The Forbidden Garden' });
  if (playing) $('#b-sound').title = 'Playing: ' + tracks[mus.idx].name + ' — click to mute (M)';
}
window.FG = { get mus() { return mus; } };   // read-only peek for testing
if ('mediaSession' in navigator) {   // keyboard media keys
  try {
    navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(1));
    navigator.mediaSession.setActionHandler('previoustrack', () => nextTrack(-1));
    navigator.mediaSession.setActionHandler('pause', () => { if (cfg.amb) toggleAmb(); });
    navigator.mediaSession.setActionHandler('play', () => { if (!cfg.amb) toggleAmb(); });
  } catch {}
}
function paintSoundBtn() {
  const b = $('#b-sound'); b.setAttribute('aria-pressed', String(cfg.amb)); b.classList.toggle('on', cfg.amb);
  b.title = (cfg.amb ? 'Mute' : 'Play ' + (cfg.src === 'temple' || !tracks.length ? 'temple sounds' : cfg.src === 'music' ? 'my music' : 'music and temple sounds')) + ' (M)';
  b.setAttribute('aria-label', cfg.amb ? 'Mute sound' : 'Play sound'); paintNowPlaying();
}
function toggleAmb() { cfg.amb = !cfg.amb; saveCfg(); audio(); applyAmb(); paintSoundBtn(); syncSound(); toast(cfg.amb ? (wantMusic() ? 'Music' : 'The temple awakens') : 'Silence'); }
function claim(end) {   // one bell per ending, across tabs
  try { const c = JSON.parse(localStorage.getItem('fg.bell') || 'null'); if (c && c.end === end && c.tab !== TAB) return false; localStorage.setItem('fg.bell', JSON.stringify({ end, tab: TAB })); } catch {}
  return true;
}
function strike(when) { if (!soundOk()) return []; try { return Garden.bell(ac, when, cfg.vol); } catch (e) { console.warn(e); return []; } }
function lateBell(end) {   // the bell was not armed in time (tab asleep, audio suspended): ring now if we still can
  bellFor = end; if (!claim(end)) return;
  if (soundOk()) { strike(0); return; }
  const c = audio(); if (!c) return;
  c.resume().then(() => { if (soundOk() && Date.now() - end < 60000) strike(0); }, () => {});
  setTimeout(() => { if (!soundOk()) toast('The browser kept the bell silent — click the page once so it can ring'); }, 1500);
}
/* Arm the bell only in the last moment before it is due. Booking it 50 minutes ahead on the audio
   clock made it drift or wait whenever Windows/Chrome paused audio — so we keep our own clock (a
   background worker that is never throttled) and hand the sound to the audio clock ~1.5 s before. */
const ARM_MS = 1500;
function scheduleBell() {
  if (!st.running || st.mode !== 'focus' || bellFor === st.endsAt) return;
  const left = st.endsAt - Date.now(); if (left > ARM_MS || left < 0) return;
  if (!soundOk()) { audio(); return; }                             // can't play yet — the end-of-phase fallback will try
  if (!claim(st.endsAt)) { bellFor = st.endsAt; return; }          // another tab is ringing this one
  bellNodes = strike(left / 1000); bellFor = bellNodes.length ? st.endsAt : 0;
}
function cancelBell() { bellNodes.forEach((o) => { try { o.stop(); } catch {} }); bellNodes = []; bellFor = 0; }

/* ---------------- engine ---------------- */
let wl = null;
async function wake() { try { if (cfg.wake && st.running && 'wakeLock' in navigator && !wl && !document.hidden) { wl = await navigator.wakeLock.request('screen'); wl.onrelease = () => { wl = null; }; } } catch {} }
function start() { audio(); const n = Date.now(); st.running = true; st.endsAt = n + st.remaining; if (st.mode === 'focus') st.creditedUntil = n; scheduleBell(); saveSt(); wake(); paint(); }
function pause() { step(); if (!st.running) return; st.remaining = Math.max(0, st.endsAt - Date.now()); st.running = false; cancelBell(); saveSt(); flush(); paint(); try { wl && wl.release(); } catch {} wl = null; }
function reset() { step(); st.running = false; st.total = phaseMs(st.mode); st.remaining = st.total; cancelBell(); saveSt(); flush(); paint(); }
function skip() { step(); const n = Date.now(); if (st.mode === 'focus') { if (st.running) credit(st.creditedUntil, n); cancelBell(); toBreak(n, false); } else toFocus(n); saveSt(); flush(); paint(); }
function toBreak(from, completed) {
  if (completed) { const k = keyOf(new Date(from - 1)); rec(k).sessions++; dirty.add(k); }
  st.mode = 'break'; st.total = phaseMs('break'); st.running = true; st.endsAt = from + st.total; st.remaining = st.total;
}
function toFocus(from) {
  st.mode = 'focus'; st.total = phaseMs('focus'); st.remaining = st.total;
  if (cfg.auto) { st.running = true; st.endsAt = from + st.total; st.creditedUntil = from; scheduleBell(); } else st.running = false;
}
function step() {
  const n = Date.now(); let guard = 0;
  while (st.running && n >= st.endsAt && guard++ < 50) {
    const end = st.endsAt;
    if (st.mode === 'focus') {
      credit(st.creditedUntil, end);
      if (bellFor !== end && n - end < 60000) lateBell(end);   // fallback: ring now if it was not armed
      bellNodes = [];
      if (cfg.notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { navigator.serviceWorker?.ready.then((r) => r.showNotification('Rest', { body: 'Focus session complete — break time.', tag: 'ft', icon: 'icons/icon-192.png' })); } catch {} }
      toBreak(end, true);
    } else toFocus(end);
    saveSt(); flush(); sideDirty = true;
  }
  if (st.running && st.mode === 'focus' && n > st.creditedUntil) { credit(st.creditedUntil, n); st.creditedUntil = n; }
}

/* ---------------- clock: a worker ticks 4×/s even in a background tab; rAF draws smoothly ---------------- */
function startClock() {
  try {
    const src = 'let id;onmessage=(e)=>{clearInterval(id);id=setInterval(()=>postMessage(0),' + 250 + ')}';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = tick; w.postMessage('go');
  } catch { setInterval(tick, 250); }
  let lastPaint = 0;   // the ring moves well under a pixel a second, so ~10 redraws a second look perfectly smooth
  const loop = (now) => { requestAnimationFrame(loop); if (!document.hidden && now - lastPaint >= 100) { lastPaint = now; paintDial(); } };
  requestAnimationFrame(loop);
}

/* ---------------- painting ---------------- */
const C = 2 * Math.PI * 156;
let lastKey = '', sideDirty = true, lastSideMin = -1;
const left = () => (st.running ? Math.max(0, st.endsAt - Date.now()) : st.remaining);
function paintDial() {
  const l = left(), p = st.total ? 1 - l / st.total : 0, a = p * 2 * Math.PI;
  const txt = clock(l); if (txt !== paintDial.t) { paintDial.t = txt; $('#time').textContent = txt; document.title = txt + ' · ' + (st.mode === 'focus' ? 'Stillness' : 'Rest'); }
  $('#prog').style.strokeDashoffset = (C * (1 - p)).toFixed(2);
  $('#head').setAttribute('transform', `translate(${(156 * Math.sin(a)).toFixed(2)} ${(-156 * Math.cos(a)).toFixed(2)})`);
}
function tick() {
  step(); scheduleBell(); syncSound();
  if (document.hidden) paintDial();
  const key = st.mode + st.running; if (key !== lastKey) { const prev = lastKey; lastKey = key; paint(); phaseChanged(prev, key); }
  const m = Math.floor(Date.now() / 60000); if (sideDirty || (st.running && st.mode === 'focus' && m !== lastSideMin)) { lastSideMin = m; renderLog(); }
  rotateTimer();
}
function paint() {
  const foc = st.mode === 'focus';
  document.body.classList.toggle('is-break', !foc); document.body.classList.toggle('is-running', st.running);
  $('#phase').textContent = foc ? 'Stillness' : 'Rest';
  $('#kanji').textContent = foc ? '静' : '休';
  $('#l-main').textContent = st.running ? 'Pause' : (st.remaining < st.total ? 'Resume' : 'Begin');
  $('#i-main').innerHTML = st.running ? '<path d="M8 5h3v14H8zM13 5h3v14h-3z"/>' : '<path d="M8 5v14l11-7z"/>';
  const end = st.running ? new Date(st.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const mins = Math.round(st.total / 60000);
  $('#sub').textContent = st.running ? (foc ? 'the bell sounds at ' : 'return at ') + end : (foc ? mins + ' minutes of focus' : mins + ' minutes of rest');
  $('#hint').textContent = !foc ? (st.running ? 'Leave the desk. Breathe. Drink water.' : 'Rest awaits.') : st.running ? '' : 'Enter the garden when you are ready.';
  paintDial.t = ''; paintDial(); sideDirty = true;
}

/* ---------------- log ---------------- */
let calY = new Date().getFullYear(), calM = new Date().getMonth(), sel = keyOf(new Date());
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function stats() {
  const now = new Date(), tk = keyOf(now); let week = 0, month = 0, total = 0, best = null, studied = 0;
  days.forEach((r) => { if (r.ms <= 0) return; total += r.ms; studied++; if (!best || r.ms > best.ms) best = r; });
  for (let d = mondayOf(now); d <= now; d = addDays(d, 1)) week += days.get(keyOf(d))?.ms || 0;
  for (let d = new Date(now.getFullYear(), now.getMonth(), 1); d <= now; d = addDays(d, 1)) month += days.get(keyOf(d))?.ms || 0;
  const on = (k) => (days.get(k)?.ms || 0) >= 60000;
  let d = now; if (!on(tk)) d = addDays(d, -1); let streak = 0; while (on(keyOf(d))) { streak++; d = addDays(d, -1); }
  return { today: days.get(tk)?.ms || 0, sessions: days.get(tk)?.sessions || 0, week, month, total, best, streak, avg: studied ? total / studied : 0 };
}
const level = (ms) => (ms <= 0 ? 0 : ms < 3600000 ? 1 : ms < 3 * 3600000 ? 2 : ms < 5 * 3600000 ? 3 : 4);
function renderLog() {
  sideDirty = false;
  const s = stats(), tk = keyOf(new Date()), first = new Date(calY, calM, 1), dim = new Date(calY, calM + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  let cells = '', mt = 0;
  for (let i = 0; i < lead; i++) cells += '<i class="day blank"></i>';
  for (let d = 1; d <= dim; d++) {
    const k = keyOf(new Date(calY, calM, d)), ms = days.get(k)?.ms || 0, fut = k > tk; mt += ms;
    cells += `<button class="day l${level(ms)}${k === tk ? ' today' : ''}${k === sel ? ' sel' : ''}" data-a="pick" data-v="${k}" ${fut ? 'disabled' : ''} title="${esc(parseKey(k).toDateString())} · ${hm(ms)}"><span class="n">${d}</span>${ms >= 360000 ? `<span class="h">${hrs(ms)}</span>` : ''}</button>`;
  }
  const r = days.get(sel) || { ms: 0, sessions: 0 };
  const html = `<div class="glass">
    <h2>Record of hours</h2>
    <div class="tday"><b>${hm(s.today)}</b><span>today</span></div>
    <div class="trio"><div><b>${s.sessions}</b><span>sessions</span></div><div><b>${hm(s.week)}</b><span>this week</span></div><div><b>${s.streak}</b><span>day streak</span></div></div>
    <div class="rule"></div>
    <div class="calh"><button class="nb" data-a="mon" data-v="-1" aria-label="Previous month"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div><h3>${MONTHS[calM]} ${calY}</h3><p>${hm(mt)} recorded</p></div><button class="nb" data-a="mon" data-v="1" aria-label="Next month"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
    <div class="cal">${['M','T','W','T','F','S','S'].map((w) => `<i class="wd">${w}</i>`).join('')}${cells}</div>
    <div class="legend"><span><i class="sw l1"></i>&lt;1h</span><span><i class="sw l2"></i>1–3h</span><span><i class="sw l3"></i>3–5h</span><span><i class="sw l4"></i>5h+</span></div>
    <div class="rule"></div>
    <div class="entry"><h3>${esc(parseKey(sel).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3><p><b>${hm(r.ms)}</b> recorded · <b>${r.sessions}</b> session${r.sessions === 1 ? '' : 's'}</p>
      <div class="adj"><span>Correct</span><button data-a="adj" data-v="-15">−15</button><button data-a="adj" data-v="-5">−5</button><button data-a="adj" data-v="5">+5</button><button data-a="adj" data-v="15">+15</button><button data-a="adj" data-v="50">+50</button><span>min</span></div></div>
    <div class="foot"><span>Month<b>${hm(s.month)}</b></span><span>Daily avg<b>${hm(s.avg)}</b></span><span>Best day<b>${s.best ? hm(s.best.ms) : '—'}</b></span></div>
  </div>`;
  if (html !== renderLog.last) { renderLog.last = html; $('#log').innerHTML = html; }
}

/* ---------------- your images: gallery, slideshow, drift, crop ---------------- */
let imgs = [], urls = new Map(), cur = -1, front = 'a', lastSwap = Date.now();
async function loadImgs() { try { imgs = (await DB.getMeta('imgs')) || []; } catch { imgs = []; } }
async function urlFor(id) { if (urls.has(id)) return urls.get(id); const b = await DB.getMeta('img:' + id); if (!b) return null; const u = URL.createObjectURL(b); urls.set(id, u); return u; }
function applyFrame() {
  const r = document.documentElement.style;
  r.setProperty('--dim', cfg.dim); r.setProperty('--zoom', cfg.zoom); r.setProperty('--px', cfg.posX + '%'); r.setProperty('--py', cfg.posY + '%');
  document.body.classList.toggle('drift', !!cfg.drift);
}
async function show(i) {
  if (!imgs.length) return;
  i = ((i % imgs.length) + imgs.length) % imgs.length; if (i === cur && $('#bg' + front).style.backgroundImage) return;
  const u = await urlFor(imgs[i].id); if (!u) return;
  const next = front === 'a' ? 'b' : 'a', el = $('#bg' + next);
  el.style.backgroundImage = `url("${u}")`; el.classList.remove('kb'); void el.offsetWidth; el.classList.add('kb');
  el.classList.add('on'); $('#bg' + front).classList.remove('on'); front = next; cur = i; lastSwap = Date.now();
}
async function applyBackground() {
  applyFrame();
  const mine = cfg.bgMode === 'images' && imgs.length > 0;
  document.body.classList.toggle('has-images', mine);
  if (mine) { cur = -1; await show(st.mode === 'break' && cfg.rotate === 'phase' && imgs.length > 1 ? 1 : 0); }
}
function phaseChanged(prev, key) {
  if (!(cfg.bgMode === 'images' && imgs.length > 1)) return;
  if (cfg.rotate === 'phase' && prev && prev[0] !== key[0]) show(st.mode === 'break' ? 1 : 0);
  if (cfg.rotate === 'session' && prev && prev.startsWith('break') && key === 'focustrue') show(cur + 1);
  if (cfg.rotate === 'session' && prev === 'focusfalse' && key === 'focustrue' && st.remaining >= st.total - 2000) show(cur + 1);
}
function rotateTimer() {
  if (!(cfg.bgMode === 'images' && imgs.length > 1)) return;
  const mins = { m5: 5, m15: 15, m30: 30 }[cfg.rotate];
  if (mins && Date.now() - lastSwap > mins * 60000) show(cur + 1);
}
/* New images are fitted within 2560 px and re-encoded (WebP, else JPEG) when that makes them smaller,
   decoded off the main thread where the browser allows. Images already in the gallery are untouched. */
const MAX_PX = 2560;
async function prepare(f) {
  try {
    const bmp = await createImageBitmap(f), k = Math.min(1, MAX_PX / Math.max(bmp.width, bmp.height));
    if (k === 1 && f.size <= 1.5e6) { bmp.close?.(); return f; }
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    let blob;
    if ('OffscreenCanvas' in window) {
      const oc = new OffscreenCanvas(w, h), x = oc.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      blob = await oc.convertToBlob({ type: 'image/webp', quality: .86 });
      if (blob.type !== 'image/webp') blob = await oc.convertToBlob({ type: 'image/jpeg', quality: .88 });
    } else {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      blob = await new Promise((r) => c.toBlob(r, 'image/webp', .86));
      if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', .88));
    }
    bmp.close?.();
    return blob && (blob.size < f.size || k < 1) ? blob : f;
  } catch { return f; }   // anything the browser can't decode is stored as it came
}
async function addImages(files) {
  let n = 0; if (files.length) toast('Preparing ' + files.length + ' image' + (files.length === 1 ? '' : 's') + '…');
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try { await DB.setMeta('img:' + id, await prepare(f)); imgs.push({ id, name: f.name }); n++; } catch { toast('Could not store ' + f.name + ' (storage full?)'); }
  }
  await DB.setMeta('imgs', imgs); cfg.bgMode = 'images'; saveCfg();
  toast(n + ' image' + (n === 1 ? '' : 's') + ' added'); await applyBackground(); openSettings();
}
async function removeImage(id) {
  imgs = imgs.filter((x) => x.id !== id); await DB.setMeta('imgs', imgs); await DB.setMeta('img:' + id, null);
  if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
  if (!imgs.length) cfg.bgMode = 'garden', saveCfg();
  await applyBackground(); openSettings();
}

/* ---------------- dialogs ---------------- */
function ask(title, html, buttons) {
  return new Promise((res) => {
    const m = $('#modal'), p = $('.panel', m); m.dataset.kind = 'ask'; p.classList.add('small');
    p.innerHTML = `<h3 id="m-title">${esc(title)}</h3><div class="mb">${html}</div><div class="acts">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`;
    m.hidden = false; $('button', p).focus();
    const done = (v) => { if (m.contains(document.activeElement)) document.activeElement.blur(); m.hidden = true; p.onclick = m.onclick = null; res(v); };
    p.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) done(buttons[+b.dataset.i].value); };
    m.onclick = (e) => { if (e.target === m) done(null); };
  });
}
async function openSettings() {
  const m = $('#modal'), p = $('.panel', m); m.dataset.kind = 'settings'; p.classList.remove('small');
  const sw = (k, l, sub) => `<label class="row"><span>${l}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" data-c="${k}" ${cfg[k] ? 'checked' : ''}></label>`;
  const rng = (k, l, min, max, step) => `<label class="row"><span>${l}</span><input type="range" min="${min}" max="${max}" step="${step}" data-c="${k}" value="${cfg[k]}"></label>`;
  let thumbs = '';
  for (const im of imgs) { const u = await urlFor(im.id); thumbs += `<div class="thumb${imgs.indexOf(im) === cur && cfg.bgMode === 'images' ? ' cur' : ''}" style="background-image:url('${u}')" data-a="showimg" data-v="${imgs.indexOf(im)}" title="${esc(im.name)}"><button data-a="rmimg" data-v="${im.id}" aria-label="Remove">×</button></div>`; }
  const opt = (v, l) => `<option value="${v}" ${cfg.rotate === v ? 'selected' : ''}>${l}</option>`;
  p.innerHTML = `<div class="ph"><h3 id="m-title">Settings</h3><button class="x" data-a="close" aria-label="Close">×</button></div>
  <div class="cols">
    <div>
      <h4>Timer</h4>
      <label class="row"><span>Focus</span><span><input type="number" min="1" max="180" data-c="focus" value="${cfg.focus}"> min</span></label>
      <label class="row"><span>Rest</span><span><input type="number" min="1" max="60" data-c="brk" value="${cfg.brk}"> min</span></label>
      ${st.running || st.remaining < st.total ? '<p class="note">The session in progress keeps its length — new lengths apply from the next one.</p>' : ''}
      ${sw('auto', 'Begin the next focus automatically', 'Off: after rest the timer waits for you')}
      ${sw('notify', 'Notification when the bell sounds', 'Only if this tab is in the background')}
      ${sw('wake', 'Keep the screen awake while running')}
      ${rng('vol', 'Bell volume', 0, 1, .05)}
      <button class="btn full" data-a="test">Strike the bell</button>
      <h4 style="margin-top:1.4rem">Sound</h4>
      <div class="g3">${[['temple', 'Temple'], ['music', 'My music'], ['both', 'Both']].map(([v, l]) => `<button class="btn ${cfg.src === v ? 'pri' : ''}" data-a="src" data-v="${v}" ${v !== 'temple' && !tracks.length ? 'disabled' : ''}>${l}</button>`).join('')}</div>
      ${tracks.length ? `<ol class="tracks">${tracks.map((t, i) => `<li class="${mus && mus.on && mus.idx === i ? 'cur' : ''}"><button class="tn" data-a="playtrack" data-v="${i}" title="Play">${esc(t.name)}</button><button class="rm" data-a="rmtrack" data-v="${t.id}" aria-label="Remove ${esc(t.name)}">×</button></li>`).join('')}</ol>` : ''}
      <div class="g2"><button class="btn" data-a="addtrack">+ Add music</button><button class="btn" data-a="nexttrack" ${tracks.length > 1 ? '' : 'disabled'}>Next track</button></div>
      <p class="note">Music is saved in this browser only — never uploaded. The speaker button (M) plays or mutes your choice.</p>
      ${sw('shuffle', 'Shuffle')}
      ${rng('ambVol', 'Temple sounds volume', 0, 1, .05)}
      ${rng('musVol', 'Music volume', 0, 1, .05)}
    </div>
    <div>
      <h4>Background</h4>
      <div class="g2"><button class="btn ${cfg.bgMode === 'garden' ? 'pri' : ''}" data-a="mode" data-v="garden">Sanctuary</button><button class="btn ${cfg.bgMode === 'images' ? 'pri' : ''}" data-a="mode" data-v="images" ${imgs.length ? '' : 'disabled'}>My images</button></div>
      <div class="thumbs">${thumbs}<button class="thumb add" data-a="addimg">+ Add</button></div>
      <p class="note">Images are saved in this browser only — never uploaded. Large ones are resized to 2560 px. Click one to show it.</p>
      <label class="row"><span>Change image</span><select data-c="rotate">${opt('session', 'Each new session')}${opt('phase', 'Image 1 focus · image 2 rest')}${opt('m5', 'Every 5 minutes')}${opt('m15', 'Every 15 minutes')}${opt('m30', 'Every 30 minutes')}${opt('off', 'Never')}</select></label>
      ${rng('zoom', 'Zoom (crop edges / watermarks)', 1, 1.6, .01)}
      ${rng('posX', 'Position ←→', 0, 100, 1)}
      ${rng('posY', 'Position ↑↓', 0, 100, 1)}
      ${rng('dim', 'Darken', 0, .8, .05)}
      ${sw('drift', 'Slow drift', 'A gentle push-in on the image')}
      ${sw('fx', 'Petals, mist and light', 'Living layers over any background')}
      <h4 style="margin-top:1.4rem">Record</h4>
      <div class="g2"><button class="btn" data-a="export">Export backup</button><button class="btn" data-a="import">Import backup</button></div>
      <button class="btn full dng" data-a="wipe">Delete all history…</button>
    </div>
  </div>
  <p class="keys">Space begin/pause · R reset · S skip · F focus mode · M sound · N next track · Esc close</p>`;
  m.hidden = false; m.onclick = (e) => { if (e.target === m) closeModal(); };
}
function closeModal() { if ($('#modal').contains(document.activeElement)) document.activeElement.blur(); $('#modal').hidden = true; $('#modal').onclick = null; }   // blur, so shortcuts work again at once

/* ---------------- import / export ---------------- */
function exportJSON() {
  flush();
  const entries = [...days.values()].filter((r) => r.ms > 0 || r.sessions > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'focus-timer', format: 1, exportedAt: new Date().toISOString(), entries }, null, 2)], { type: 'application/json' }));
  a.download = `garden-record-${keyOf(new Date())}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`Exported ${entries.length} days`);
}
async function importJSON(file) {
  let rows;
  try { const j = JSON.parse(await file.text()); rows = (Array.isArray(j) ? j : j.entries).filter((r) => isKey(r.date) && isFinite(r.ms) && r.ms >= 0).map((r) => ({ date: r.date, ms: Math.round(r.ms), sessions: Math.max(0, parseInt(r.sessions) || 0) })); if (!rows.length) throw 0; }
  catch { return ask('Could not read that file', 'It is not a backup from this timer.', [{ label: 'OK', value: 0, cls: 'pri' }]); }
  const c = await ask('Import backup?', `<p>${rows.length} days in the file. <b>Merge</b> keeps your current record and replaces any date also in the file. <b>Replace all</b> wipes this browser's record first.</p>`, [{ label: 'Merge', value: 'merge', cls: 'pri' }, { label: 'Replace all', value: 'replace', cls: 'dng' }, { label: 'Cancel', value: null }]);
  if (!c) return;
  try { await flush(); await (c === 'replace' ? DB.replaceAll(rows) : DB.merge(rows)); days = new Map((await DB.all()).map((r) => [r.date, r])); toast('Record imported'); paint(); renderLog(); }
  catch { toast('Import failed — nothing changed'); }
}

/* ---------------- events ---------------- */
const A = {
  pick: (el) => { sel = el.dataset.v; renderLog(); },
  mon: (el) => { const n = new Date(calY, calM + +el.dataset.v, 1); calY = n.getFullYear(); calM = n.getMonth(); renderLog(); },
  adj: (el) => { const r = rec(sel); r.ms = Math.max(0, r.ms + +el.dataset.v * 60000); dirty.add(sel); flush(); renderLog(); },
  test: async () => {
    const c = audio(); if (c && c.state !== 'running') { try { await c.resume(); } catch {} }
    if (!soundOk()) return toast('The browser is blocking sound on this page');
    strike(0);
  },
  close: () => closeModal(),
  mode: async (el) => { cfg.bgMode = el.dataset.v; saveCfg(); await applyBackground(); openSettings(); },
  addimg: () => $('#imgfile').click(),
  addtrack: () => { audio(); $('#audfile').click(); },
  rmtrack: (el) => removeTrack(el.dataset.v),
  nexttrack: () => { nextTrack(1); setTimeout(paintNowPlaying, 300); },
  src: (el) => { cfg.src = el.dataset.v; cfg.amb = true; saveCfg(); audio(); applyAmb(); paintSoundBtn(); syncSound(); openSettings(); },
  playtrack: async (el) => {
    if (cfg.src === 'temple') cfg.src = 'music'; cfg.amb = true; saveCfg(); audio(); paintSoundBtn(); syncSound();
    if (await loadTrack(+el.dataset.v)) { applyAmb(); if (mus.on) mus.el.play().catch(() => {}); }
    openSettings();
  },
  rmimg: (el) => removeImage(el.dataset.v),
  showimg: async (el) => { cfg.bgMode = 'images'; saveCfg(); document.body.classList.add('has-images'); await show(+el.dataset.v); openSettings(); },
  export: () => exportJSON(),
  import: () => $('#file').click(),
  wipe: async () => {
    const c = await ask('Delete all history?', 'Every recorded day is deleted from this browser. This cannot be undone.', [{ label: 'Export a backup first', value: 'x', cls: 'pri' }, { label: 'Delete', value: 'del', cls: 'dng fill' }, { label: 'Cancel', value: null }]);
    if (c === 'x') return exportJSON();
    if (c !== 'del') return;
    try { await DB.clear(); days.clear(); dirty.clear(); toast('History deleted'); paint(); renderLog(); } catch { toast('Could not delete'); }
  },
};
$('#b-main').onclick = () => (st.running ? pause() : start());
$('#b-reset').onclick = reset; $('#b-skip').onclick = skip;
$('#b-settings').onclick = openSettings;
const focusMode = () => document.body.classList.toggle('zen');
$('#b-focus').onclick = focusMode;
$('#b-sound').onclick = toggleAmb;
document.addEventListener('click', (e) => { if (e.target.closest('[data-a="rmtrack"]')) { e.stopPropagation(); A.rmtrack(e.target.closest('[data-a="rmtrack"]')); return; } if (e.target.closest('[data-a="rmimg"]')) { e.stopPropagation(); A.rmimg(e.target.closest('[data-a="rmimg"]')); return; } const el = e.target.closest('[data-a]'); if (el && A[el.dataset.a] && !el.disabled) A[el.dataset.a](el); });
document.addEventListener('input', (e) => { const k = e.target.dataset.c; if (['zoom', 'posX', 'posY', 'dim'].includes(k)) { cfg[k] = +e.target.value; applyFrame(); } if (k === 'ambVol') { cfg.ambVol = +e.target.value; Garden.ambVolume(cfg.ambVol); } if (k === 'musVol') { cfg.musVol = +e.target.value; if (mus && mus.on) musVolFade(cfg.musVol, .1); } });
document.addEventListener('change', (e) => {
  const el = e.target, k = el.dataset.c; if (!k) return;
  if (el.type === 'checkbox') cfg[k] = el.checked;
  else if (el.tagName === 'SELECT') cfg[k] = el.value;
  else if (['vol', 'ambVol', 'musVol', 'dim', 'zoom', 'posX', 'posY'].includes(k)) cfg[k] = +el.value;
  else { const v = Math.min(+el.max, Math.max(1, Math.round(+el.value) || 1)); cfg[k] = v; el.value = v; }
  if (k === 'notify' && el.checked && 'Notification' in window) Notification.requestPermission().then((p) => { if (p !== 'granted') { cfg.notify = false; el.checked = false; saveCfg(); toast('Notifications blocked'); } });
  if (k === 'fx') Garden.overlay(cfg.fx);
  if (k === 'drift') applyFrame();
  saveCfg();
  if ((k === 'focus' && st.mode === 'focus' || k === 'brk' && st.mode === 'break') && !st.running && st.remaining === st.total) { st.total = st.remaining = phaseMs(st.mode); saveSt(); }
  paint();
});
$('#audfile').addEventListener('change', (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) addTracks(fs); });
$('#imgfile').addEventListener('change', (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) addImages(fs); });
$('#file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importJSON(f); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#modal').hidden && $('#modal').dataset.kind === 'settings') closeModal(); else if (document.body.classList.contains('zen')) focusMode(); return; }
  if (e.target.matches('input,textarea,select') || !$('#modal').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); st.running ? pause() : start(); }
  else if (e.key === 'r' || e.key === 'R') reset();
  else if (e.key === 's' || e.key === 'S') skip();
  else if (e.key === 'f' || e.key === 'F') focusMode();
  else if (e.key === 'm' || e.key === 'M') toggleAmb();
  else if ((e.key === 'n' || e.key === 'N') && mus && mus.on) nextTrack(1);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { step(); saveSt(); flush(); } else { if (ac) audio(); tick(); wake(); } });
addEventListener('pagehide', () => { step(); saveSt(); flush(); });

/* static mandala: 108 beads, a ring of lotus petals, eight markers */
(() => {
  let b = ''; for (let i = 0; i < 108; i++) { const a = (i / 108) * 2 * Math.PI, big = i % 27 === 0; b += `<circle cx="${(144 * Math.sin(a)).toFixed(2)}" cy="${(-144 * Math.cos(a)).toFixed(2)}" r="${big ? 2.6 : 1.05}" class="${big ? 'bead big' : 'bead'}"/>`; }
  $('#beads').innerHTML = b;
  let pt = ''; for (let i = 0; i < 36; i++) pt += `<g transform="rotate(${i * 10})"><path d="M0 -162 Q7 -169 0 -179 Q-7 -169 0 -162Z"/><path class="in" d="M0 -165 Q3.4 -169 0 -174 Q-3.4 -169 0 -165Z"/></g>`;
  $('#petals').innerHTML = pt;
  let tk = ''; for (let i = 0; i < 60; i++) { const big = i % 5 === 0; tk += `<line y1="${big ? -145.5 : -147.5}" y2="-151" transform="rotate(${i * 6})" class="${big ? 'big' : ''}"/>`; }
  $('#ticks').innerHTML = tk;
  let star = ''; for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI, r = i % 2 ? 113 : 132; star += (i ? 'L' : 'M') + (r * Math.sin(a)).toFixed(2) + ' ' + (-r * Math.cos(a)).toFixed(2); }
  $('#geo').innerHTML = `<path d="${star}Z"/>`;
  let mk = ''; for (let i = 0; i < 8; i++) mk += `<path d="M0 -133 L2.6 -129 L0 -125 L-2.6 -129Z" transform="rotate(${i * 45 + 22.5})"/>`;
  $('#marks').innerHTML = mk;
  $('#prog').style.strokeDasharray = C.toFixed(2);
})();

/* ---------------- boot ---------------- */
(async () => {
  // lighter effects on modest hardware and touch devices
  document.body.classList.toggle('lite', (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || matchMedia('(pointer: coarse)').matches);
  $('#scene').innerHTML = Garden.svg();
  const placeScene = () => Garden.place($('#scene'), innerWidth / innerHeight < 1 ? .42 : .5);
  placeScene(); addEventListener('resize', placeScene);
  Garden.init($('#fx')); Garden.overlay(cfg.fx);
  try { days = new Map((await DB.all()).map((r) => [r.date, r])); dbOk = true; }
  catch (e) { toast('Storage unavailable — the record will not be saved'); console.error(e); }
  await loadImgs(); await loadTracks(); await applyBackground(); step(); saveSt(); paint(); renderLog(); paintSoundBtn(); syncSound();
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { audio(); }, { passive: true }));
  startClock();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
})();
})();
