/* Screens, saving and game flow. */
(function () {
'use strict';
const E = window.Engine, L = window.Levels, P = window.Pictures, A = window.Art, Snd = window.Sound;
const $ = id => document.getElementById(id), native = window.Android || null;

/* ---- Saving: the Android app keeps it in app storage, a browser keeps it in localStorage ---- */
const KEY = 'blocksaway';
const data = { v: 1, level: 0, tries: {}, daily: {}, best: 0, games: {}, sound: true, buzz: true };
try {
  const raw = native ? native.load() : localStorage.getItem(KEY), got = raw && JSON.parse(raw);
  if (got && got.v === 1) {
    Object.assign(data, got);
    if (got.level === undefined && got.adv) {   // older saves had 12 levels per picture: keep what was uncovered
      const n = Math.max(got.adv.easy, got.adv.hard), i = Math.floor(n / 12);
      data.level = i >= L.PICTURES ? L.TOTAL : L.FIRST[i] + Math.floor(P.list[i].cells.length * (n % 12) / 12);
      data.tries = {}; delete data.games['adv-easy']; delete data.games['adv-hard']; delete data.adv; delete data.diff;
    }
  }
} catch (e) { /* start fresh */ }
function save() { try { const s = JSON.stringify(data); if (native) native.save(s); else localStorage.setItem(KEY, s); } catch (e) { /* storage is off */ } }
Snd.on = data.sound;
const buzz = ms => { if (!data.buzz) return; try { if (native) native.buzz(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* no vibration */ } };

/* ---- Small helpers ---- */
const ICON = { back: 'M15 5l-7 7 7 7', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', gear: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 14.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z' };
document.querySelectorAll('.icon').forEach(b => { const k = Object.keys(ICON).find(c => b.classList.contains(c)); if (k) b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + ICON[k] + '"/></svg>'; });
const pad2 = n => String(n).padStart(2, '0');
const keyOf = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const today = () => keyOf(new Date());
const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const cap = s => s[0].toUpperCase() + s.slice(1);
const days = n => n + (n === 1 ? ' day' : ' days');
const DAY_TEXT = {
  gems: ['Gem hunt', 'Collect every gem on the list. Take as many moves as you need.'],
  score: ['High score', 'Reach the target score before the board fills up.'],
  moves: ['Limited moves', 'Collect the gems before you run out of pieces.']
};
let screen = 'home', G = null, cfg = null, pending = {}, picIndex = 0, day = today(), month = null, result = 0;

function go(name) {
  screen = name; clearTimeout(result);
  ['home', 'adventure', 'daily', 'play'].forEach(s => { $(s).hidden = s !== name; });
  if (name !== 'play') stage.stop();
  if (name === 'home') drawHome();
  if (name === 'adventure') { picIndex = L.pictureOf(Math.min(L.TOTAL, data.level + 1)); drawAdventure(); }
  if (name === 'daily') { day = today(); month = null; drawDaily(); }
  focusFirst();
}

/* ---- Home ---- */
function drawHome() {
  startSky();
  const W = Math.min(window.innerWidth - 32, 460), wide = window.innerWidth > window.innerHeight;
  A.logo($('logo'), Math.min(wide ? window.innerWidth * .42 : W * .94, window.innerHeight * .5));
  const done = data.level, n1 = Math.min(L.TOTAL, done + 1), i = L.pictureOf(n1);
  A.picture($('homePic'), P.list[i], L.shown(done, i), Math.min(140, W * .36));
  $('advLine').textContent = done >= L.TOTAL ? 'Every picture finished' : P.list[i].name;
  $('advPlay').textContent = done >= L.TOTAL ? 'All done' : 'Level ' + L.numberIn(done + 1);
  const g = A.fit($('dayTile'), 58, 58), n = new Date().getDate(), d = data.daily[today()] || {};
  A.block(g, 0, 0, 58, d.hard ? A.BLOCKS[1] : d.easy ? A.BLOCKS[3] : A.BLOCKS[5], 0);
  g.font = '28px "Lilita One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(4,38,47,.8)'; g.strokeText(n, 29, 31); g.fillStyle = '#fff'; g.fillText(n, 29, 31);
  const s = streak(); $('dayLine').textContent = s ? days(s) + ' in a row' : DAY_TEXT[L.dailyType(today())][0];
  const c = A.fit($('classicTile'), 86, 58); [[0, 29, 6], [29, 29, 3], [29, 0, 1], [58, 29, 4]].forEach(([x, y, k]) => A.block(c, x, y, 28, A.BLOCKS[k], 0));
  $('classicLine').textContent = data.best ? 'Best ' + data.best.toLocaleString() : 'Play for a high score';
}

/* A few winged blocks drift up behind the home screen. */
let sky = 0;
const flock = [[.1, .9, 34, 1], [.88, .7, 26, 3], [.3, .35, 22, 6], [.75, .15, 30, 4], [.5, .55, 18, 7]];
function drift(now) {
  sky = 0; if (screen !== 'home' || document.hidden) return;
  const W = window.innerWidth, H = window.innerHeight, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = drift.w === W && drift.h === H ? $('sky').getContext('2d') : A.fit($('sky'), drift.w = W, drift.h = H);
  g.clearRect(0, 0, W, H); g.globalAlpha = .8;
  flock.forEach(([x, y, s, c], i) => {
    const t = still ? 0 : now / 1000, span = H + 120, yy = span - ((1 - y) * span + t * (14 + s * .5)) % span - 60;
    A.winged(g, x * W + Math.sin(t * .6 + i * 2) * 14, yy, s, A.BLOCKS[c], still ? .2 : Math.sin(t * 7 + i), Math.sin(t * .8 + i) * .14, 0);
  });
  if (!still) sky = requestAnimationFrame(drift);
}
const startSky = () => { if (!sky) sky = requestAnimationFrame(drift); };

/* ---- Adventure ---- */
function drawAdventure() {
  const done = data.level, p = P.list[picIndex], here = L.shown(done, picIndex), size = p.cells.length, next = done + 1, over = done >= L.TOTAL;
  $('picPrev').disabled = picIndex === 0; $('picNext').disabled = picIndex === L.PICTURES - 1;
  $('picName').textContent = p.name; $('picCount').textContent = here === size ? 'Picture complete. Tap a square to replay it.' : here + ' of ' + size + ' squares';
  $('advStart').textContent = over ? 'Every picture finished' : L.pictureOf(next) !== picIndex ? 'Go to ' + P.list[L.pictureOf(next)].name : 'Play level ' + L.numberIn(next); $('advStart').disabled = over;
  const r = document.querySelector('.gallery').getBoundingClientRect();
  A.picture($('pic'), p, here, Math.max(150, Math.min(r.width - 116, r.height, 330)), undefined, over ? '' : '#ffc93c');
}
const startLevel = n => play(L.level(n, data.tries[n] || 0), 'adv');
/* Tapping an uncovered square replays its level. */
$('pic').addEventListener('click', e => {
  const c = $('pic'), b = c.getBoundingClientRect(), { cell, m } = c.grid, x = Math.floor((e.clientX - b.left - m) / cell), y = Math.floor((e.clientY - b.top - m) / cell);
  const i = P.list[picIndex].cells.findIndex(q => q.x === x && q.y === y), n = L.FIRST[picIndex] + i + 1;
  if (i >= 0 && (n <= data.level + 1 || window.PREVIEW))   // the browser preview lets you try any level
    { Snd.play('tap'); startLevel(n); }
});

/* ---- Daily ---- */
function streak() {
  const d = new Date(); let n = 0;
  if (!(data.daily[keyOf(d)] || {}).onDay) d.setDate(d.getDate() - 1);
  while ((data.daily[keyOf(d)] || {}).onDay) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const FIRST_MONTH = 2026 * 12;     // the calendar goes back to January 2026
function drawDaily() {
  const sel = dateOf(day), t = today(), type = L.dailyType(day), won = data.daily[day] || {};
  if (month === null) month = sel.getFullYear() * 12 + sel.getMonth();
  $('dTitle').textContent = (day === t ? 'Today' : sel.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })) + ': ' + DAY_TEXT[type][0];
  $('dText').textContent = DAY_TEXT[type][1];
  $('dPlay').innerHTML = ['easy', 'hard'].map(d => '<button class="main ' + d + '" data-daily="' + d + '">' + cap(d) + (won[d] ? ' \u2713' : '') + '</button>').join('');
  const y = Math.floor(month / 12), m = month % 12, first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate(), now = new Date();
  $('calName').textContent = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  $('calPrev').disabled = month <= FIRST_MONTH; $('calNext').disabled = month >= now.getFullYear() * 12 + now.getMonth();
  let h = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => '<small>' + x + '</small>').join('') + '<span></span>'.repeat(first.getDay());
  for (let i = 1; i <= n; i++) { const k = y + '-' + pad2(m + 1) + '-' + pad2(i), w = data.daily[k] || {}; h += '<button data-day="' + k + '" class="' + (w.hard ? 'h' : w.easy ? 'e' : '') + (k === day ? ' sel' : '') + '"' + (k > t ? ' disabled' : '') + ' aria-label="' + first.toLocaleDateString('en-US', { month: 'long' }) + ' ' + i + (w.easy ? ', easy won' : '') + (w.hard ? ', hard won' : '') + '">' + i + '</button>'; }
  $('cal').innerHTML = h;
  const s = streak(); $('streak').innerHTML = s ? '<b>' + days(s) + '</b> in a row' : 'Win today on Easy or Hard to start a streak.';
}

/* ---- Playing ---- */
const stage = new window.Stage($('stage'), $('boardSlot'), $('traySlot'), {
  sound: n => Snd.play(n),
  gemTarget: g => { const el = document.querySelector('[data-gem="' + g + '"]'); if (!el) return { x: window.innerWidth / 2, y: 80 }; const r = el.getBoundingClientRect(); return { x: r.left + 24, y: r.top + r.height / 2 }; },
  gemLanded: (g, k) => { pending[g] = Math.max(0, (pending[g] || 0) - 1); Snd.play('gem', k); drawHud(g); },
  placed
});
let slotName = '';
function play(c, slot, fresh) {
  const kept = data.games[slot]; slotName = slot; pending = {};
  if (!fresh && kept && kept.cfg.id === c.id && !kept.state.over) { cfg = kept.cfg; G = new E.Game(cfg, kept.state); }
  else { cfg = c; G = new E.Game(cfg); }
  closeSheet(); go('play');
  $('pTitle').textContent = cfg.mode === 'classic' ? 'Classic' : cfg.mode === 'daily' ? 'Daily, ' + cfg.diff : 'Level ' + L.numberIn(cfg.n); $('pTier').textContent = cfg.mode === 'adventure' ? L.TIERS[cfg.tier] : ''; $('pTier').className = 't' + cfg.tier;
  $('hint').textContent = cfg.blocks && !G.placed ? 'Clear ' + cfg.blocks + ' blocks. Any color counts.' : cfg.mode === 'adventure' && cfg.n === 1 && !G.placed ? 'Drag a piece up to the board. Fill a row or column to clear it.' : '';
  drawHud(); stage.start(G); keep();
}
function keep() {
  if (G.over) delete data.games[slotName]; else data.games[slotName] = { cfg, state: G.save() };
  const old = Object.keys(data.games).filter(k => k.startsWith('day-')); while (old.length > 6) delete data.games[old.shift()];
  save();
}
const TICK = '<svg viewBox="0 0 40 40"><path d="M6 21l10 10L34 9"/></svg>';
function drawHud(bump) {
  if (!G) return;
  const kinds = Object.keys(G.goals), left = G.movesLeft(); let h = '';
  if (cfg.mode === 'classic') h = '<div class="score"><small>Best ' + data.best.toLocaleString() + '</small>' + G.score.toLocaleString() + '</div>';
  else if (cfg.target) h = '<div class="score"><small>Target ' + cfg.target.toLocaleString() + '</small>' + G.score.toLocaleString() + '<div class="bar"><i style="width:' + Math.min(100, G.score / cfg.target * 100) + '%"></i></div></div>';
  else if (cfg.blocks) h = '<div class="score blocks"><span><canvas id="blockTile"></canvas>' + G.blocks + '</span><small>blocks to clear</small><div class="bar"><i style="width:' + (1 - G.blocks / cfg.blocks) * 100 + '%"></i></div></div>';
  else h = kinds.map(k => { const n = G.goals[k] + (pending[k] || 0); return '<div class="goal' + (n ? '' : ' ok') + (+k === bump ? ' bump' : '') + '" data-gem="' + k + '" aria-label="' + A.GEMS[k].name + ': ' + n + ' left"><canvas></canvas>' + (n || TICK) + '</div>'; }).join('');
  if (left !== null) h += '<div class="goal" aria-label="' + left + ' pieces left">' + left + '&nbsp;<small style="font:800 15px Nunito">pieces</small></div>';
  $('hud').innerHTML = h;
  if ($('blockTile')) A.winged(A.fit($('blockTile'), 72, 42), 36, 23, 34, A.BLOCKS[2], .3, 0, 0);
  document.querySelectorAll('[data-gem] canvas').forEach(c => A.gemShape(A.fit(c, 34, 34), 17, 17, 13, +c.parentNode.dataset.gem));
}
function placed(ev) {
  Snd.play('place'); buzz(12);
  if (ev.sweep) { Snd.play('sweep'); buzz(80); }
  if (ev.lines) { setTimeout(() => Snd.play('clear', ev.combo), 70); buzz(28); }
  ev.gems.forEach(({ g }) => { pending[g] = (pending[g] || 0) + 1; });
  const newBest = cfg.mode === 'classic' && G.score > data.best; if (newBest) { data.best = G.score; G.beat = true; }
  $('hint').textContent = '';
  if (ev.over === 'win') won();
  keep();
  drawHud();
  if (ev.over) result = setTimeout(() => { Snd.play(ev.over); buzz(ev.over === 'win' ? 60 : 30); ev.over === 'win' ? winSheet() : loseSheet(); }, ev.over === 'win' ? (ev.sweep ? 2900 : 1250) : 1300);
}
function won() {
  if (cfg.mode === 'adventure') { G.first = cfg.n === data.level + 1; if (G.first) data.level = cfg.n; delete data.tries[cfg.n]; }
  else { const d = data.daily[cfg.day] = data.daily[cfg.day] || {}; d[cfg.diff] = 1; if (cfg.day === today()) d.onDay = 1; }
}
function retry() {
  delete data.games[slotName];
  if (cfg.mode === 'adventure') { data.tries[cfg.n] = (data.tries[cfg.n] || 0) + 1; play(L.level(cfg.n, data.tries[cfg.n]), slotName, true); }
  else if (cfg.mode === 'daily') play(L.daily(cfg.day, cfg.diff), slotName, true);
  else startClassic(true);
}
const startClassic = fresh => play(L.classic((Date.now() ^ Math.random() * 4294967296) >>> 0), 'classic', fresh);

/* ---- Panels ---- */
let sheetBack = null;
function openSheet(html, onBack) { $('sheet').innerHTML = html; $('veil').hidden = false; sheetBack = onBack; focusFirst(); }
function closeSheet() { $('veil').hidden = true; sheetBack = null; }
const leave = () => { closeSheet(); go(cfg.mode === 'classic' ? 'home' : cfg.mode); if (cfg.mode === 'adventure') { picIndex = L.pictureOf(cfg.n); drawAdventure(); } };   // back to the picture just played
function winSheet() {
  if (cfg.mode === 'daily') {
    const s = streak(), other = cfg.diff === 'easy' && !(data.daily[cfg.day] || {}).hard;
    openSheet('<h2>Challenge won!</h2><canvas id="wc"></canvas><p>' + (cfg.day === today() ? days(s) + ' in a row' : 'Added to your calendar') + '</p>' + (other ? '<button class="main" data-act="harder">Try it on Hard</button>' : '') + '<button class="main alt" data-act="leave">Calendar</button>', leave);
    const g = A.fit($('wc'), 220, 110); A.winged(g, 110, 62, 74, cfg.diff === 'hard' ? A.BLOCKS[1] : A.BLOCKS[3], .3, -.08, cfg.diff === 'hard' ? 1 : 3); return;
  }
  const i = L.pictureOf(cfg.n), p = P.list[i], done = L.shown(data.level, i), full = G.first && done === p.cells.length, n = data.level + 1, more = n <= L.TOTAL;
  openSheet('<h2>' + (full ? 'Picture complete!' : 'Level ' + L.numberIn(cfg.n) + ' won!') + '</h2><canvas id="wc"></canvas><p>' + p.name + ', ' + done + ' of ' + p.cells.length + '</p>' + (more ? '<button class="main" data-act="next">' + (L.pictureOf(n) !== i ? 'Start the next picture' : 'Level ' + L.numberIn(n)) + '</button>' : '') + '<button class="main alt" data-act="leave">See the picture</button>', leave);
  const c = $('wc'), t0 = performance.now(), size = Math.min(230, window.innerHeight * .36), still = matchMedia('(prefers-reduced-motion: reduce)').matches || !G.first;
  (function step(now) { if (!c.isConnected) return; const t = Math.max(0, (now - t0 - 250) / 800); A.picture(c, p, done, size, still || t >= 1 ? undefined : t); if (!still && t < 1) requestAnimationFrame(step); })(t0);
}
function loseSheet() {
  const swap = G.swaps > 0 && G.movesLeft() !== 0, classic = cfg.mode === 'classic', out = G.movesLeft() === 0;
  const need = cfg.blocks ? G.blocks + ' blocks to go' : cfg.target ? (cfg.target - G.score).toLocaleString() + ' points to go' : Object.keys(G.goals).reduce((a, k) => a + G.goals[k], 0) + ' gems to go';
  openSheet('<h2>' + (out ? 'Out of pieces' : 'No room left') + '</h2>' + (classic ? '<div class="num">' + G.score.toLocaleString() + '</div><p>' + (G.beat ? 'New best score!' : 'Best ' + data.best.toLocaleString()) + '</p>' : '<p>' + need + '</p>') +
    (swap ? '<button class="main" data-act="swap">Swap pieces, free</button><p>' + (G.swaps === 1 ? '1 swap' : G.swaps + ' swaps') + ' left. Empty the whole board to earn more.</p>' : '') + '<button class="main ' + (swap ? 'alt' : '') + '" data-act="retry">' + (classic ? 'New game' : 'Try again') + '</button><button class="link" data-act="leave">Leave</button>', leave);
}
/* Updates: only in the Android app. The app calls onUpdate as it goes. */
const canUpdate = !!(native && native.version);
let newer = '';
const UPDATE = {
  checking: () => 'Checking\u2026', current: () => 'You have the newest version', available: v => 'Version ' + v + ' is ready',
  downloading: p => 'Downloading, ' + p + '%', installing: () => 'Android will ask you to confirm',
  permission: () => 'Allow installs, come back, then tap Update now', cancelled: () => 'Update cancelled',
  offline: () => 'Couldn\u2019t check. Are you online?', failed: () => 'The update didn\u2019t work. Try again.'
};
const updateRow = () => canUpdate ? '<div class="update"><button class="main alt" data-act="update">' + (newer ? 'Update now' : 'Check for update') + '</button><p id="upText" role="status">' + (newer ? UPDATE.available(newer) : 'Version ' + native.version()) + '</p></div>' : '';
window.onUpdate = (state, detail) => {
  if (state === 'available') newer = detail;
  if (state === 'current') newer = '';
  const p = $('upText'); if (!p) return;
  p.textContent = UPDATE[state](detail);
  const b = document.querySelector('[data-act="update"]');
  b.disabled = state === 'checking' || state === 'downloading' || state === 'installing';
  b.textContent = newer ? 'Update now' : 'Check for update';
};
function settings() {
  const row = (k, n) => '<button class="row" role="switch" aria-checked="' + data[k] + '" data-set="' + k + '">' + n + '<u></u></button>';
  openSheet('<h2>Settings</h2>' + row('sound', 'Sound') + row('buzz', 'Vibration') + (screen === 'play' ? '<button class="main alt" data-act="restart">Restart this game</button>' : '') +
    '<button class="main" data-act="close">Done</button>' + (screen === 'home' ? updateRow() + '<button class="link" data-act="askReset">Erase all progress</button>' : ''), closeSheet);
}
const ACT = {
  close: closeSheet, leave,
  next: () => startLevel(data.level + 1),
  harder: () => startDaily('hard'),
  retry, restart: retry,
  swap: () => { G.swap(); closeSheet(); stage.start(G); drawHud(); keep(); },
  update: () => { if (newer) { save(); native.installUpdate(); } else { window.onUpdate('checking', ''); native.checkUpdate(); } },
  askReset: () => openSheet('<h2>Erase everything?</h2><p>This clears your levels, calendar, streak and best score. It can\u2019t be undone.</p><button class="main" data-act="close">Keep my progress</button><button class="link" data-act="reset">Erase it all</button>', closeSheet),
  reset: () => { Object.assign(data, { level: 0, tries: {}, daily: {}, best: 0, games: {} }); save(); closeSheet(); drawHome(); }
};
const startDaily = d => play(L.daily(day, d), 'day-' + day + '-' + d);

/* ---- Taps ---- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  Snd.play('tap'); const d = b.dataset;
  if (d.act) ACT[d.act]();
  else if (d.set) { data[d.set] = !data[d.set]; Snd.on = data.sound; b.setAttribute('aria-checked', data[d.set]); save(); buzz(20); }
  else if (d.go) settings();
  else if (d.daily) startDaily(d.daily);
  else if (d.day) { day = d.day; drawDaily(); }
  else if (b.classList.contains('back')) back();
  else ({ goAdventure: () => go('adventure'), goDaily: () => go('daily'), goClassic: () => startClassic(false),
    picPrev: () => { picIndex--; drawAdventure(); }, picNext: () => { picIndex++; drawAdventure(); },
    calPrev: () => { month--; drawDaily(); }, calNext: () => { month++; drawDaily(); }, advStart: () => { const i = L.pictureOf(data.level + 1); if (i !== picIndex) { picIndex = i; drawAdventure(); } else startLevel(data.level + 1); } }[b.id] || (() => {}))();
});
function back() {
  if (!$('veil').hidden) return sheetBack && sheetBack();
  if (screen === 'home') { if (native) native.exit(); return; }
  if (screen === 'play') { if (G.over) return; return leave(); }
  go('home');
}
window.onAndroidBack = () => { if ($('veil').hidden && screen === 'play' && stage.key('Escape')) return; back(); };
window.setInsets = (t, r, b, l) => { const s = document.documentElement.style; s.setProperty('--st', t + 'px'); s.setProperty('--sr', r + 'px'); s.setProperty('--sb', b + 'px'); s.setProperty('--sl', l + 'px'); redraw(); };

/* ---- Arrow keys and TV remote ---- */
const layer = () => [...($('veil').hidden ? $(screen) : $('sheet')).querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent !== null || b.getClientRects().length);
function focusFirst() { if (!document.body.classList.contains('keys')) return; const l = layer(); const b = l.find(x => x.matches('.main,.big')) || l[0]; if (b && screen + $('veil').hidden !== 'playtrue') b.focus(); else if (document.activeElement) document.activeElement.blur(); }
document.addEventListener('pointerdown', () => document.body.classList.remove('keys'), true);
document.addEventListener('keydown', e => {
  const k = e.key; if (!/^(Arrow(Left|Right|Up|Down)|Enter|Escape)$/.test(k)) return;
  document.body.classList.add('keys');
  const playing = screen === 'play' && $('veil').hidden;
  if (k === 'Escape') { e.preventDefault(); if (!(playing && stage.key(k))) back(); return; }
  if (playing) { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); stage.key(k); return; }
  if (k === 'Enter') return;
  e.preventDefault();
  const list = layer(), cur = document.activeElement; if (!list.includes(cur)) return focusFirst();
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, v = k === 'ArrowUp' || k === 'ArrowDown', sg = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1; let best = null;
  list.forEach(b => { if (b === cur) return; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay, main = (v ? dy : dx) * sg, side = Math.abs(v ? dx : dy); if (main < 6) return; const q = main + side * 2.2; if (!best || q < best.q) best = { b, q }; });
  if (best) { best.b.focus(); best.b.scrollIntoView({ block: 'nearest' }); }
});

/* ---- Start ---- */
function redraw() { if (screen === 'home') drawHome(); if (screen === 'adventure') drawAdventure(); if (screen === 'play') stage.layout(); }
window.addEventListener('resize', redraw);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (screen === 'home') drawHome(); else if (screen === 'daily') drawDaily(); });
document.addEventListener('contextmenu', e => e.preventDefault());
const fonts = document.fonts ? Promise.all([document.fonts.load('20px "Lilita One"'), document.fonts.load('800 16px Nunito')]) : Promise.resolve();
go('home'); fonts.then(redraw, redraw);
window.BlocksAway = { data, stage, get game() { return G; }, go, back };
})();
