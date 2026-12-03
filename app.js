'use strict';
(() => {
/* =========================================================================
   The Helm — 50/10 focus timer with a study log.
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
const cfg = Object.assign({ focus: 50, brk: 10, auto: false, vol: 0.8, notify: false, wake: true, fx: true, dim: 0.2, custom: false }, ls.get('pc.cfg', {}));
const saveCfg = () => ls.set('pc.cfg', cfg);
const phaseMs = (m) => (m === 'focus' ? cfg.focus : cfg.brk) * 60000;

/* ---------------- timer state (timestamp based) ---------------- */
let st = ls.get('pc.state', null);
if (!st || !st.mode) st = { mode: 'focus', running: false, endsAt: 0, remaining: phaseMs('focus'), total: phaseMs('focus'), creditedUntil: 0 };
const saveSt = () => ls.set('pc.state', st);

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

/* ---------------- bell: one strike, scheduled exactly at focus end ---------------- */
let ac = null, bellNodes = [], bellFor = 0;
function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} return ac; }
/* a ship's bell: bright inharmonic partials, long brassy decay */
const BELL = { f: 659, parts: [[1, 1, 4.2], [2.0, .5, 3.2], [2.42, .3, 2.6], [2.99, .3, 2], [4.18, .16, 1.3], [5.43, .08, .8]] };
function strike(when) {
  const c = audio(); if (!c) return [];
  const t0 = c.currentTime + Math.max(0, when), tb = BELL, out = c.createGain(), nodes = [];
  out.gain.value = cfg.vol * 0.35; out.connect(c.destination);
  tb.parts.forEach(([mul, amp, dec]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = tb.f * mul;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(amp, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dec + 0.1); nodes.push(o);
  });
  return nodes;
}
function scheduleBell() { cancelBell(); if (!st.running || st.mode !== 'focus') return; const wait = (st.endsAt - Date.now()) / 1000; if (wait < 0) return; bellNodes = strike(wait); bellFor = bellNodes.length ? st.endsAt : 0; }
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
      if (bellFor !== end && n - end < 60000) strike(0);
      bellFor = 0; bellNodes = [];
      if (cfg.notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { navigator.serviceWorker?.ready.then((r) => r.showNotification('Shore leave', { body: 'Focus session complete — break time.', tag: 'ft', icon: 'icons/icon-192.png' })); } catch {} }
      toBreak(end, true);
    } else toFocus(end);
    saveSt(); flush(); sideDirty = true;
  }
  if (st.running && st.mode === 'focus' && n > st.creditedUntil) { credit(st.creditedUntil, n); st.creditedUntil = n; }
}

/* ---------------- painting ---------------- */
const C = 2 * Math.PI * 150;
let lastKey = '', sideDirty = true, lastSideMin = -1;
const left = () => (st.running ? Math.max(0, st.endsAt - Date.now()) : st.remaining);
function paintDial() {
  const l = left(), p = st.total ? 1 - l / st.total : 0;
  $('#time').textContent = clock(l);
  $('#prog').style.strokeDashoffset = (C * (1 - p)).toFixed(2);
  const a = p * 2 * Math.PI; $('#head').setAttribute('transform', `translate(${(150 * Math.sin(a)).toFixed(2)} ${(-150 * Math.cos(a)).toFixed(2)})`);
  document.title = clock(l) + ' · ' + (st.mode === 'focus' ? 'At the helm' : 'Shore leave');
}
function tick() {
  step(); paintDial();
  const key = st.mode + st.running; if (key !== lastKey) { lastKey = key; paint(); }
  const m = Math.floor(Date.now() / 60000); if (sideDirty || (st.running && st.mode === 'focus' && m !== lastSideMin)) { lastSideMin = m; renderLog(); }
}
function paint() {
  const foc = st.mode === 'focus';
  document.body.classList.toggle('is-break', !foc); document.body.classList.toggle('is-running', st.running);
  $('#phase').textContent = foc ? 'At the helm' : 'Shore leave';
  $('#l-main').textContent = st.running ? 'Drop anchor' : (st.remaining < st.total ? 'Weigh anchor' : (foc ? 'Set sail' : 'Go ashore'));
  $('#i-main').innerHTML = st.running ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>' : '<path d="M8 5v14l11-7z"/>';
  const end = st.running ? new Date(st.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  $('#sub').textContent = st.running ? (foc ? 'bell at ' : 'back at the helm ') + end : (foc ? cfg.focus + ' minute watch' : cfg.brk + ' minutes ashore');
  $('#hint').textContent = !foc ? (st.running ? 'Step away from the desk. Water, air, stretch.' : 'Shore leave is waiting.') : st.running ? '' : 'The tide waits for no one.';
  paintDial(); sideDirty = true;
}

/* ---------------- the captain's log (sidebar) ---------------- */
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
  $('#log').innerHTML = `<div class="glass">
    <h2>Ship's log</h2>
    <div class="tday"><b>${hm(s.today)}</b><span>today</span></div>
    <div class="trio"><div><b>${s.sessions}</b><span>watches</span></div><div><b>${hm(s.week)}</b><span>this week</span></div><div><b>${s.streak}</b><span>day streak</span></div></div>
    <div class="rule"></div>
    <div class="calh"><button class="nb" data-a="mon" data-v="-1" aria-label="Previous month"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div><h3>${MONTHS[calM]} ${calY}</h3><p>${hm(mt)} logged</p></div><button class="nb" data-a="mon" data-v="1" aria-label="Next month"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
    <div class="cal">${['M','T','W','T','F','S','S'].map((w) => `<i class="wd">${w}</i>`).join('')}${cells}</div>
    <div class="legend"><span><i class="sw l1"></i>&lt;1h</span><span><i class="sw l2"></i>1–3h</span><span><i class="sw l3"></i>3–5h</span><span><i class="sw l4"></i>5h+</span></div>
    <div class="rule"></div>
    <div class="entry"><h3>${esc(parseKey(sel).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3><p><b>${hm(r.ms)}</b> logged · <b>${r.sessions}</b> watch${r.sessions === 1 ? '' : 'es'}</p>
      <div class="adj"><span>Correct</span><button data-a="adj" data-v="-15">−15</button><button data-a="adj" data-v="-5">−5</button><button data-a="adj" data-v="5">+5</button><button data-a="adj" data-v="15">+15</button><button data-a="adj" data-v="50">+50</button><span>min</span></div></div>
    <div class="foot"><span>Month<b>${hm(s.month)}</b></span><span>Daily avg<b>${hm(s.avg)}</b></span><span>Best day<b>${s.best ? hm(s.best.ms) : '—'}</b></span></div>
  </div>`;
}

/* ---------------- background ---------------- */
let bgUrl = null;
async function applyBackground() {
  if (bgUrl) { URL.revokeObjectURL(bgUrl); bgUrl = null; }
  $('#bgimg').style.backgroundImage = '';
  if (cfg.custom && dbOk) { try { const blob = await DB.getMeta('bg'); if (blob) { bgUrl = URL.createObjectURL(blob); $('#bgimg').style.backgroundImage = `url("${bgUrl}")`; } } catch {} }
  document.body.classList.toggle('has-custom', !!bgUrl);
  document.documentElement.style.setProperty('--dim', cfg.dim);
  if (typeof Sea !== 'undefined') Sea.animate(cfg.fx && !bgUrl);   // no need to render the sea behind your own image
}

/* ---------------- dialogs ---------------- */
function ask(title, html, buttons) {
  return new Promise((res) => {
    const m = $('#modal'), p = $('.panel', m); m.dataset.kind = 'ask'; p.classList.add('small');
    p.innerHTML = `<h3 id="m-title">${esc(title)}</h3><div class="mb">${html}</div><div class="acts">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`;
    m.hidden = false; $('button', p).focus();
    const done = (v) => { m.hidden = true; p.onclick = m.onclick = null; res(v); };
    p.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) done(buttons[+b.dataset.i].value); };
    m.onclick = (e) => { if (e.target === m) done(null); };
  });
}
function openSettings() {
  const m = $('#modal'), p = $('.panel', m); m.dataset.kind = 'settings'; p.classList.remove('small');
  const sw = (k, l, sub) => `<label class="row"><span>${l}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" data-c="${k}" ${cfg[k] ? 'checked' : ''}></label>`;
  p.innerHTML = `<div class="ph"><h3 id="m-title">Settings</h3><button class="x" data-a="close" aria-label="Close">×</button></div>
  <div class="cols">
    <div>
      <h4>Timer</h4>
      <label class="row"><span>Focus</span><span><input type="number" min="1" max="180" data-c="focus" value="${cfg.focus}"> min</span></label>
      <label class="row"><span>Break</span><span><input type="number" min="1" max="60" data-c="brk" value="${cfg.brk}"> min</span></label>
      ${sw('auto', 'Start the next focus automatically', 'Off: after the break the timer waits for you')}
      ${sw('notify', 'Notification when the bell rings', 'Only if this tab is in the background')}
      ${sw('wake', 'Keep the screen awake while running')}
      <label class="row"><span>Bell volume</span><input type="range" min="0" max="1" step="0.05" data-c="vol" value="${cfg.vol}"></label>
      <button class="btn full" data-a="test">Ring the ship's bell</button>
    </div>
    <div>
      <h4>Background</h4>
      <div class="g2"><button class="btn ${cfg.custom ? '' : 'pri'}" data-a="bg-scene">Night sea</button><button class="btn ${cfg.custom ? 'pri' : ''}" data-a="bg-pick">${cfg.custom ? 'Change my image' : 'My own image…'}</button></div>
      <p class="note">Your own image stays in this browser only — it is never uploaded or added to the website.</p>
      <label class="row"><span>Darken background</span><input type="range" min="0" max="0.8" step="0.05" data-c="dim" value="${cfg.dim}"></label>
      ${sw('fx', 'Animated sea', 'Turn off to save battery — shows a still frame')}
      <h4 style="margin-top:18px">Log</h4>
      <div class="g2"><button class="btn" data-a="export">Export backup</button><button class="btn" data-a="import">Import backup</button></div>
      <button class="btn full dng" data-a="wipe">Delete all history…</button>
    </div>
  </div>
  <p class="keys">Space start/pause · R reset · S skip · F focus mode · Esc close</p>`;
  m.hidden = false; m.onclick = (e) => { if (e.target === m) closeModal(); };
}
function closeModal() { $('#modal').hidden = true; $('#modal').onclick = null; }

/* ---------------- import / export ---------------- */
function exportJSON() {
  flush();
  const entries = [...days.values()].filter((r) => r.ms > 0 || r.sessions > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'focus-timer', format: 1, exportedAt: new Date().toISOString(), entries }, null, 2)], { type: 'application/json' }));
  a.download = `ships-log-${keyOf(new Date())}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`Exported ${entries.length} days`);
}
async function importJSON(file) {
  let rows;
  try { const j = JSON.parse(await file.text()); rows = (Array.isArray(j) ? j : j.entries).filter((r) => isKey(r.date) && isFinite(r.ms) && r.ms >= 0).map((r) => ({ date: r.date, ms: Math.round(r.ms), sessions: Math.max(0, parseInt(r.sessions) || 0) })); if (!rows.length) throw 0; }
  catch { return ask('Could not read that file', 'It is not a backup from this timer.', [{ label: 'OK', value: 0, cls: 'pri' }]); }
  const c = await ask('Import backup?', `<p>${rows.length} days in the file. <b>Merge</b> keeps your current log and replaces any date also in the file. <b>Replace all</b> wipes this browser's log first.</p>`, [{ label: 'Merge', value: 'merge', cls: 'pri' }, { label: 'Replace all', value: 'replace', cls: 'dng' }, { label: 'Cancel', value: null }]);
  if (!c) return;
  try { await flush(); await (c === 'replace' ? DB.replaceAll(rows) : DB.merge(rows)); days = new Map((await DB.all()).map((r) => [r.date, r])); toast('Log imported'); paint(); renderLog(); }
  catch { toast('Import failed — nothing changed'); }
}

/* ---------------- events ---------------- */
const A = {
  pick: (el) => { sel = el.dataset.v; renderLog(); },
  mon: (el) => { const n = new Date(calY, calM + +el.dataset.v, 1); calY = n.getFullYear(); calM = n.getMonth(); renderLog(); },
  adj: (el) => { const r = rec(sel); r.ms = Math.max(0, r.ms + +el.dataset.v * 60000); dirty.add(sel); flush(); renderLog(); },
  test: () => { audio(); strike(0); },
  close: () => closeModal(),
  'bg-scene': async () => { cfg.custom = false; saveCfg(); try { await DB.setMeta('bg', null); } catch {} await applyBackground(); openSettings(); },
  'bg-pick': () => $('#imgfile').click(),
  export: () => exportJSON(),
  import: () => $('#file').click(),
  wipe: async () => {
    const c = await ask('Delete all history?', 'Every logged day is deleted from this browser. This cannot be undone.', [{ label: 'Export a backup first', value: 'x', cls: 'pri' }, { label: 'Delete', value: 'del', cls: 'dng fill' }, { label: 'Cancel', value: null }]);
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
document.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (el && A[el.dataset.a] && !el.disabled) A[el.dataset.a](el); });
document.addEventListener('input', (e) => { if (e.target.dataset.c === 'dim') { cfg.dim = +e.target.value; document.documentElement.style.setProperty('--dim', cfg.dim); } });
document.addEventListener('change', (e) => {
  const el = e.target, k = el.dataset.c; if (!k) return;
  if (el.type === 'checkbox') cfg[k] = el.checked;
  else if (k === 'vol' || k === 'dim') cfg[k] = +el.value;
  else { const v = Math.min(+el.max, Math.max(1, Math.round(+el.value) || 1)); cfg[k] = v; el.value = v; }
  if (k === 'notify' && el.checked && 'Notification' in window) Notification.requestPermission().then((p) => { if (p !== 'granted') { cfg.notify = false; el.checked = false; saveCfg(); toast('Notifications blocked'); } });
  if (k === 'fx') Sea.animate(cfg.fx && !bgUrl);
  saveCfg();
  if ((k === 'focus' && st.mode === 'focus' || k === 'brk' && st.mode === 'break') && !st.running && st.remaining === st.total) { st.total = st.remaining = phaseMs(st.mode); saveSt(); }
  paint();
});
$('#imgfile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!f.type.startsWith('image/')) return toast('Pick an image file');
  try { await DB.setMeta('bg', f); cfg.custom = true; saveCfg(); await applyBackground(); openSettings(); toast('Background set'); }
  catch { toast('Could not save that image'); }
});
$('#file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importJSON(f); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#modal').hidden && $('#modal').dataset.kind === 'settings') closeModal(); else if (document.body.classList.contains('zen')) focusMode(); return; }
  if (e.target.matches('input,textarea') || !$('#modal').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); st.running ? pause() : start(); }
  else if (e.key === 'r' || e.key === 'R') reset();
  else if (e.key === 's' || e.key === 'S') skip();
  else if (e.key === 'f' || e.key === 'F') focusMode();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { step(); saveSt(); flush(); } else { tick(); wake(); } });
addEventListener('pagehide', () => { step(); saveSt(); flush(); });

/* static dial: a marine chronometer bezel */
(() => {
  let g = ''; for (let i = 0; i < 120; i++) { const a = (i / 120) * 2 * Math.PI, big = i % 10 === 0, mid = i % 2 === 0, r1 = big ? 136 : mid ? 139 : 141; g += `<line x1="${(r1 * Math.sin(a)).toFixed(2)}" y1="${(-r1 * Math.cos(a)).toFixed(2)}" x2="${(144 * Math.sin(a)).toFixed(2)}" y2="${(-144 * Math.cos(a)).toFixed(2)}" class="${big ? 'tk big' : 'tk'}"/>`; }
  $('#ticks').innerHTML = g; $('#prog').style.strokeDasharray = C.toFixed(2);
})();

/* ---------------- boot ---------------- */
(async () => {
  Sea.init($('#sea'), $('#ship'), 0.6);
  try { days = new Map((await DB.all()).map((r) => [r.date, r])); dbOk = true; }
  catch (e) { toast('Storage unavailable — the log will not be saved'); console.error(e); }
  await applyBackground(); step(); saveSt(); paint(); renderLog();
  if (st.running && st.mode === 'focus') document.addEventListener('pointerdown', () => { audio(); scheduleBell(); }, { once: true });
  setInterval(tick, 250);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
})();
})();
