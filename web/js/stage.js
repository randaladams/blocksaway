/* Draws the board, tray and effects on one full-screen canvas, and turns drags or remote-control keys into moves. */
(function (root) {
'use strict';
const E = root.Engine, A = root.Art, N = E.SIZE;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Stage(canvas, boardSlot, traySlot, hooks) {
  Object.assign(this, { cv: canvas, boardSlot, traySlot, hooks, game: null, drag: null, keys: null, fx: [], pops: [], sprites: {}, live: false, dealtAt: 0, deadAt: 0 });
  this.tick = this.tick.bind(this);
  canvas.addEventListener('pointerdown', e => this.down(e));
  canvas.addEventListener('pointermove', e => this.move(e));
  canvas.addEventListener('pointerup', e => this.up(e, true));
  canvas.addEventListener('pointercancel', e => this.up(e, false));
  window.addEventListener('resize', () => this.layout());
}
const S = Stage.prototype;
S.start = function (game) { this.game = game; this.drag = this.keys = null; this.fx = []; this.pops = []; this.deadAt = 0; this.dealtAt = performance.now(); this.live = true; this.layout(); };
S.stop = function () { this.live = false; this.drag = null; };
S.layout = function () {
  if (!this.live) return;
  const W = window.innerWidth, H = window.innerHeight;
  this.W = W; this.H = H; this.g = A.fit(this.cv, W, H); this.dpr = this.cv.width / W;
  const r = this.boardSlot.getBoundingClientRect(), size = Math.min(r.width, r.height), pad = Math.round(size * .018) + 3;
  this.cell = Math.floor((size - pad * 2) / N); this.pad = pad;
  const real = this.cell * N;
  this.bx = Math.round(r.left + (r.width - real) / 2); this.by = Math.round(r.top + (r.height - real) / 2);
  this.t = this.traySlot.getBoundingClientRect(); this.sprites = {}; this.wake();
};
S.wake = function () { if (!this.raf && this.live) this.raf = requestAnimationFrame(this.tick); };
S.tick = function (now) { this.raf = 0; if (!this.live) return; if (this.draw(now)) this.wake(); };
S.sprite = function (v) {
  if (!this.sprites[v]) {
    const px = Math.ceil(this.cell * this.dpr), c = document.createElement('canvas'); c.width = c.height = px;
    A.block(c.getContext('2d'), 0, 0, px, A.BLOCKS[E.colorOf(v)], E.gemOf(v)); this.sprites[v] = c;
  }
  return this.sprites[v];
};
S.slotRect = function (i) {
  const t = this.t, w = t.width / 3;
  return { x: t.left + w * i, y: t.top, w, h: t.height, cx: t.left + w * (i + .5), cy: t.top + t.height / 2 };
};
S.traySize = function (q) { return Math.min(this.cell * .7, this.t.width / 3 * .92 / q.w, this.t.height * .94 / q.h); };
S.piece = function (p, x, y, c, alpha) {
  const g = this.g; g.globalAlpha = alpha === undefined ? 1 : alpha;
  E.SHAPES[p.id].cells.forEach(([cx, cy], i) => g.drawImage(this.sprite(p.color + p.gems[i] * 16), x + cx * c, y + cy * c, c, c));
  g.globalAlpha = 1;
};
/* Where the held piece sits on screen, and the board spot it would snap to. */
S.held = function () {
  const d = this.drag, s = E.SHAPES[this.game.tray[d.slot].id], c = this.cell;
  const x = d.x - s.w * c / 2, y = d.y - s.h * c - d.lift;
  const fx = (x - this.bx) / c, fy = (y - this.by) / c; let best = null;
  for (let j = Math.floor(fy) - 1; j <= Math.ceil(fy) + 1; j++) for (let i = Math.floor(fx) - 1; i <= Math.ceil(fx) + 1; i++) {
    const q = Math.hypot(i - fx, j - fy);
    if (q < .95 && (!best || q < best.q) && this.game.canPlace(d.slot, i, j)) best = { x: i, y: j, q };
  }
  return { x, y, spot: best };
};
S.draw = function (now) {
  const g = this.g, G = this.game, c = this.cell, B = c * N, still = calm(); let busy = false;
  g.clearRect(0, 0, this.W, this.H);
  const p = this.pad;
  A.round(g, this.bx - p, this.by - p, B + p * 2, B + p * 2, c * .3); g.fillStyle = '#04313b'; g.fill();
  g.strokeStyle = '#ffc93c'; g.lineWidth = 2.5; g.stroke();
  for (let i = 0; i < 64; i++) {
    const x = this.bx + (i % 8) * c, y = this.by + (i >> 3) * c;
    A.round(g, x + c * .05, y + c * .05, c * .9, c * .9, c * .2); g.fillStyle = '#0b4c57'; g.fill();
  }
  let show = null, slot = -1;
  if (this.drag && G.tray[this.drag.slot]) { const h = this.held(); slot = this.drag.slot; show = h.spot; this.drag.at = h; }
  else if (this.keys && this.keys.on) { slot = this.keys.slot; show = { x: this.keys.x, y: this.keys.y, bad: !G.canPlace(slot, this.keys.x, this.keys.y) }; }
  const pv = show && !show.bad ? G.preview(slot, show.x, show.y) : null;
  const dead = this.deadAt ? (now - this.deadAt) / 700 : 0;
  G.board.forEach((v, i) => {
    if (!v) return;
    const cx = i % 8, cy = i >> 3, x = this.bx + cx * c, y = this.by + cy * c;
    let k = 1; const f = this.fresh && this.fresh.at[i];
    if (f && !still) { const t = (now - this.fresh.t) / 190; if (t < 1) { k = 1 + Math.sin(t * Math.PI) * .13; busy = true; } }
    g.drawImage(this.sprite(v), x - c * (k - 1) / 2, y - c * (k - 1) / 2, c * k, c * k);
    if (pv && (pv.rows.includes(cy) || pv.cols.includes(cx))) { A.round(g, x + 1, y + 1, c - 2, c - 2, c * .2); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill(); }
    if (dead > (cy / 8)) { A.round(g, x + 1, y + 1, c - 2, c - 2, c * .2); g.fillStyle = 'rgba(4,38,47,.66)'; g.fill(); }
  });
  if (dead && dead < 1.1) busy = true;
  if (show) {
    this.piece(G.tray[slot], this.bx + show.x * c, this.by + show.y * c, c, this.drag ? .5 : (show.bad ? .55 : .95));
    if (show.bad) E.SHAPES[G.tray[slot].id].cells.forEach(([a, b]) => { g.strokeStyle = '#ff5a5f'; g.lineWidth = 3; A.round(g, this.bx + (show.x + a) * c + 2, this.by + (show.y + b) * c + 2, c - 4, c - 4, c * .2); g.stroke(); });
    if (!this.drag && !show.bad) E.SHAPES[G.tray[slot].id].cells.forEach(([a, b]) => { g.strokeStyle = '#fff'; g.lineWidth = 3; A.round(g, this.bx + (show.x + a) * c + 2, this.by + (show.y + b) * c + 2, c - 4, c - 4, c * .2); g.stroke(); });
  }
  // Tray
  G.tray.forEach((t, i) => {
    const r = this.slotRect(i);
    if (this.keys && !this.keys.on && this.keys.slot === i) { A.round(g, r.x + 4, r.y + 2, r.w - 8, r.h - 4, 16); g.strokeStyle = '#ffc93c'; g.lineWidth = 3; g.stroke(); }
    if (!t || slot === i) return;
    const q = E.SHAPES[t.id], s = this.traySize(q); let k = 1;
    if (!still) { const e = (now - this.dealtAt - i * 70) / 230; if (e < 1) { k = Math.max(0, e < 0 ? 0 : 1 + Math.sin(e * Math.PI) * .18 - (1 - e) * (1 - e)); busy = true; } }
    const usable = G.hasSpot(i);
    this.piece(t, r.cx - q.w * s * k / 2, r.cy - q.h * s * k / 2, s * k, usable ? 1 : .32);
  });
  // Cleared blocks grow wings and leave.
  this.fx = this.fx.filter(f => {
    const t = (now - f.t) / f.len; if (t >= 1) { if (f.end) f.end(); return false; }
    busy = true; if (t < 0) { if (f.v && !f.late) g.drawImage(this.sprite(f.v), f.x - c / 2, f.y - c / 2, c, c); return true; }
    if (f.gem) {
      const e = t * t * (3 - 2 * t), x = f.x + (f.tx - f.x) * e, y = f.y + (f.ty - f.y) * e - Math.sin(t * Math.PI) * 40;
      A.gemShape(g, x, y, c * .34 * (1 + Math.sin(t * Math.PI) * .5), f.gem);
    } else {
      g.globalAlpha = t < .6 ? 1 : (1 - t) / .4;
      A.winged(g, f.x + Math.sin(t * 5 + f.r) * c * .35 + f.vx * t, f.y - (t * .35 + t * t * 1.4) * c * 5, c * (1 - t * .25), A.BLOCKS[E.colorOf(f.v)], Math.sin(t * 34 + f.r), f.vx * t * .004, 0);
      g.globalAlpha = 1;
    }
    return true;
  });
  // Floating words
  this.pops = this.pops.filter(q => {
    const t = (now - q.t) / (q.len || 1000); if (t >= 1) return false; busy = true; if (t < 0) return true;
    const k = Math.min(1, t * 7), z = q.size * (.6 + .4 * k);
    g.globalAlpha = t < .7 ? 1 : (1 - t) / .3; g.font = z + 'px "Lilita One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const w = g.measureText(q.text).width / 2 + 12, x = Math.max(w, Math.min(this.W - w, q.x)), y = q.y - t * c * .8;
    g.lineWidth = z * .22; g.strokeStyle = '#04262f'; g.strokeText(q.text, x, y); g.fillStyle = q.color; g.fillText(q.text, x, y); g.globalAlpha = 1;
    return true;
  });
  // Held piece on top
  if (this.drag && this.drag.at) this.piece(G.tray[this.drag.slot], this.drag.at.x, this.drag.at.y, c, 1);
  if (this.home) {
    const h = this.home, t = Math.min(1, (now - h.t) / 150), r = this.slotRect(h.slot), q = E.SHAPES[h.p.id], s = this.traySize(q), z = c + (s - c) * t;
    this.piece(h.p, h.x + (r.cx - q.w * s / 2 - h.x) * t, h.y + (r.cy - q.h * s / 2 - h.y) * t, z); if (t < 1) busy = true; else this.home = null;
  }
  return busy;
};
S.down = function (e) {
  if (!this.live || this.drag || this.game.over) return;
  const inTray = [0, 1, 2].find(i => { const r = this.slotRect(i); return this.game.tray[i] && e.clientX >= r.x && e.clientX < r.x + r.w && e.clientY > r.y - 14 && e.clientY < r.y + r.h + 30; });
  if (inTray === undefined) return;
  this.keys = null;
  try { this.cv.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ }
  this.drag = { slot: inTray, id: e.pointerId, x: e.clientX, y: e.clientY, lift: e.pointerType === 'mouse' ? 0 : Math.max(34, this.cell * .9) };
  if (e.pointerType === 'mouse') this.drag.lift = -this.cell * .5;
  this.hooks.sound('pick'); this.wake();
};
S.move = function (e) { if (this.drag && e.pointerId === this.drag.id) { this.drag.x = e.clientX; this.drag.y = e.clientY; this.wake(); } };
S.up = function (e, ok) {
  if (!this.drag || e.pointerId !== this.drag.id) return;
  this.drag.x = e.clientX || this.drag.x; this.drag.y = e.clientY || this.drag.y;
  const h = this.held(), slot = this.drag.slot; this.drag = null;
  if (ok && h.spot) this.commit(slot, h.spot.x, h.spot.y);
  else { this.home = { slot, p: this.game.tray[slot], x: h.x, y: h.y, t: performance.now() }; this.hooks.sound('back'); this.wake(); }
};
S.commit = function (slot, x, y) {
  const G = this.game, p = G.tray[slot], ev = G.place(slot, x, y), now = performance.now(), c = this.cell, still = calm();
  if (!ev) return false;
  const at = {}; E.SHAPES[p.id].cells.forEach(([a, b]) => { at[(y + b) * 8 + x + a] = 1; }); this.fresh = { t: now, at };
  if (ev.dealt) this.dealtAt = now + (ev.lines ? 200 : 60);
  const mx = this.bx + (x + E.SHAPES[p.id].w / 2) * c, my = this.by + (y + E.SHAPES[p.id].h / 2) * c;
  ev.cleared.forEach(({ i, v }) => {
    const cx = this.bx + (i % 8 + .5) * c, cy = this.by + ((i >> 3) + .5) * c, wait = Math.hypot(cx - mx, cy - my) / c * 32;
    if (!still) this.fx.push({ t: now + wait, len: 820, x: cx, y: cy, v, vx: (cx - mx) * .5, r: i });
  });
  ev.gems.forEach(({ i, g }, k) => {
    const to = this.hooks.gemTarget(g);
    this.fx.push({ t: now + 160 + k * 45, len: still ? 1 : 560, gem: g, x: this.bx + (i % 8 + .5) * c, y: this.by + ((i >> 3) + .5) * c, tx: to.x, ty: to.y, end: () => this.hooks.gemLanded(g, k) });
  });
  if (ev.lines) {
    this.pops.push({ t: now + 90, x: mx, y: my, text: '+' + ev.points, size: c * .75, color: '#fff' });
    const words = ['', '', 'Double!', 'Triple!', 'Super!', 'Amazing!', 'Unreal!'];
    const say = ev.sweep ? 'Clean sweep!' : ev.lines > 1 ? words[Math.min(ev.lines, 6)] : ev.combo > 1 ? 'Combo x' + ev.combo : '';
    if (ev.sweep) this.celebrate(ev.sweep, now);
    if (say) this.pops.push({ t: now + 200, x: this.bx + c * 4, y: this.by + c * 3.4, text: say, size: c * 1.05, color: '#ffc93c', len: ev.sweep ? 2400 : 1000 });
  }
  if (ev.over === 'lose') this.deadAt = now + 350;
  if (this.keys) { this.keys.on = false; const n = G.tray.findIndex(Boolean); if (!G.tray[this.keys.slot]) this.keys.slot = Math.max(0, n); }
  this.hooks.placed(ev); this.wake(); return true;
};
/* Clean sweep: gold blocks fly up across the empty board and the rewards are spelled out. */
S.celebrate = function (w, now) {
  const c = this.cell, say = this.game.cfg.mode === 'classic' || this.game.cfg.target ? ['+' + w.points + ' points'] : [];
  if (w.gems) say.push(w.gems + ' of each gem'); if (w.blocks) say.push(w.blocks + ' extra blocks'); if (w.swap) say.push('+1 free swap');
  say.forEach((t, i) => this.pops.push({ t: now + 650 + i * 160, len: 1900, x: this.bx + c * 4, y: this.by + c * (4.7 + i * .85), text: t, size: c * .62, color: '#fff' }));
  if (!calm()) for (let i = 0; i < 18; i++) this.fx.push({ t: now + 350 + i * 45, len: 1300, late: true, x: this.bx + ((i * 5) % 8 + .5) * c, y: this.by + c * 8.4, v: 3, vx: (i % 3 - 1) * c, r: i });
};
/* Arrow keys, Enter and Escape: works with a keyboard now and a TV remote later. Returns true if used. */
S.key = function (k) {
  const G = this.game; if (!this.live || G.over || this.drag) return false;
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (!dir && k !== 'Enter' && k !== 'Escape') return false;
  if (!this.keys) { if (k === 'Escape') return false; this.keys = { slot: Math.max(0, G.tray.findIndex(Boolean)), on: false }; this.wake(); return true; }
  const K = this.keys;
  if (!K.on) {
    if (k === 'Escape') return false;
    if (dir && dir[0]) { for (let i = K.slot + dir[0]; i >= 0 && i < 3; i += dir[0]) if (G.tray[i]) { K.slot = i; break; } }
    if (k === 'Enter' && G.tray[K.slot]) {
      const s = E.SHAPES[G.tray[K.slot].id]; let b = null;
      for (let y = 0; y <= 8 - s.h; y++) for (let x = 0; x <= 8 - s.w; x++) { const q = Math.hypot(x + s.w / 2 - 4, y + s.h / 2 - 4); if ((!b || q < b.q) && G.canPlace(K.slot, x, y)) b = { x, y, q }; }
      if (b) { K.on = true; K.x = b.x; K.y = b.y; this.hooks.sound('pick'); } else this.hooks.sound('back');
    }
  } else if (dir) {
    const s = E.SHAPES[G.tray[K.slot].id];
    K.x = Math.max(0, Math.min(8 - s.w, K.x + dir[0])); K.y = Math.max(0, Math.min(8 - s.h, K.y + dir[1]));
  } else if (k === 'Escape') { K.on = false; this.hooks.sound('back'); }
  else if (!this.commit(K.slot, K.x, K.y)) this.hooks.sound('back');
  this.wake(); return true;
};
root.Stage = Stage;
})(this);
