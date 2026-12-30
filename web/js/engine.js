/* Game rules only: no drawing, no DOM. Runs in the browser and in Node tests. */
(function (root) {
'use strict';
const SIZE = 8;
const COLORS = 7;            // block colours are 1..7
const GEMS = 5;              // collectible gems are 1..5
// A board cell is 0 when empty, otherwise colour + gem * 16.
const colorOf = v => v & 15;
const gemOf = v => v >> 4;

/* Small seeded random generator (mulberry32). Integer maths, so every device agrees. */
function Rng(seed) { this.s = seed >>> 0; }
Rng.prototype.next = function () {
  this.s = (this.s + 0x6D2B79F5) >>> 0;
  let t = this.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Rng.prototype.int = function (n) { return Math.floor(this.next() * n); };
Rng.prototype.pick = function (a) { return a[this.int(a.length)]; };
Rng.prototype.shuffle = function (a) {
  for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
};
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/* Shapes: [rows, how often on easy, how often on hard] */
const SHAPES = [
  ['X', 3, 1], ['XX', 6, 3], ['X/X', 6, 3], ['XXX', 8, 6], ['X/X/X', 8, 6],
  ['XXXX', 6, 7], ['X/X/X/X', 6, 7], ['XXXXX', 2, 6], ['X/X/X/X/X', 2, 6],
  ['XX/XX', 9, 7], ['XXX/XXX', 4, 6], ['XX/XX/XX', 4, 6], ['XXX/XXX/XXX', 2, 7],
  ['X./XX', 5, 3], ['.X/XX', 5, 3], ['XX/X.', 5, 3], ['XX/.X', 5, 3],
  ['X./X./XX', 3, 4], ['.X/.X/XX', 3, 4], ['XX/X./X.', 3, 4], ['XX/.X/.X', 3, 4],
  ['X../XXX', 3, 4], ['..X/XXX', 3, 4], ['XXX/X..', 3, 4], ['XXX/..X', 3, 4],
  ['X../X../XXX', 1, 5], ['..X/..X/XXX', 1, 5], ['XXX/X../X..', 1, 5], ['XXX/..X/..X', 1, 5],
  ['XXX/.X.', 3, 4], ['.X./XXX', 3, 4], ['X./XX/X.', 3, 4], ['.X/XX/.X', 3, 4],
  ['XX./.XX', 2, 4], ['.XX/XX.', 2, 4], ['X./XX/.X', 2, 4], ['.X/XX/X.', 2, 4],
  ['X./.X', 1, 3], ['.X/X.', 1, 3]
].map(([src, easy, hard]) => {
  const rows = src.split('/');
  const cells = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'X') cells.push([x, y]); }));
  return {
    w: rows[0].length, h: rows.length, cells, easy, hard,
    masks: rows.map(r => [...r].reduce((m, c, x) => c === 'X' ? m | (1 << x) : m, 0))
  };
});

/* ---- Fast row-mask helpers used by the dealer and the test player ---- */
const toMasks = board => {
  const m = [];
  for (let y = 0; y < SIZE; y++) { let r = 0; for (let x = 0; x < SIZE; x++) if (board[y * SIZE + x]) r |= 1 << x; m.push(r); }
  return m;
};
const fits = (m, s, x, y) => {
  for (let i = 0; i < s.h; i++) if (m[y + i] & (s.masks[i] << x)) return false;
  return true;
};
/* Returns the masks after placing and clearing; .lines holds how many lines went. */
function drop(m, s, x, y) {
  const n = m.slice();
  for (let i = 0; i < s.h; i++) n[y + i] |= s.masks[i] << x;
  let cols = 255, lines = 0;
  for (let i = 0; i < SIZE; i++) cols &= n[i];
  for (let i = 0; i < SIZE; i++) if (n[i] === 255) { n[i] = 0; lines++; } else n[i] &= ~cols;
  for (let c = cols; c; c &= c - 1) lines++;
  n.lines = lines;
  return n;
}
function spots(m, s) {
  const out = [];
  for (let y = 0; y <= SIZE - s.h; y++) for (let x = 0; x <= SIZE - s.w; x++) if (fits(m, s, x, y)) out.push([x, y]);
  return out;
}
const anySpot = (m, s) => {
  for (let y = 0; y <= SIZE - s.h; y++) for (let x = 0; x <= SIZE - s.w; x++) if (fits(m, s, x, y)) return true;
  return false;
};
/* Can every listed shape be placed, in some order? */
function solvable(m, list, budget) {
  budget = budget || { n: 6000 };
  if (!list.length) return true;
  for (let i = 0; i < list.length; i++) {
    if (list.findIndex(v => v === list[i]) < i) continue;
    const rest = list.slice(0, i).concat(list.slice(i + 1));
    const s = SHAPES[list[i]];
    // Placements that clear a line open space, so try those first.
    const next = spots(m, s).map(p => drop(m, s, p[0], p[1])).sort((a, b) => b.lines - a.lines);
    for (const n of next) {
      if (budget.n-- <= 0) return false;
      if (solvable(n, rest, budget)) return true;
    }
  }
  return false;
}

/* ---- A game ----
   cfg: { mode, id, seed, hard (0..1), fair, goals: {gem: count}, blocks (how many to clear), target, moves, start: [64], swaps }
   fair = each tray is checked against the board so it can always be placed in some order.
   Daily games turn it off, so everyone gets the same pieces whatever they do. */
function Game(cfg, saved) {
  this.cfg = cfg;
  const s = saved || {};
  this.rng = new Rng(s.rng !== undefined ? s.rng : cfg.seed);
  this.board = (s.board || cfg.start || new Array(SIZE * SIZE).fill(0)).slice();
  this.goals = Object.assign({}, s.goals || cfg.goals);
  this.blocks = s.blocks !== undefined ? s.blocks : (cfg.blocks || 0);   // blocks still to clear
  this.score = s.score || 0;
  this.combo = s.combo || 0;
  this.dry = s.dry || 0;
  this.placed = s.placed || 0;
  this.lines = s.lines || 0;
  this.swaps = s.swaps !== undefined ? s.swaps : (cfg.swaps || 0);
  this.over = s.over || null;     // null, 'win' or 'lose'
  this.tray = s.tray || null;
  if (!this.tray) this.deal();
}
Game.prototype.save = function () {
  return { rng: this.rng.s, board: this.board, goals: this.goals, blocks: this.blocks, score: this.score, combo: this.combo, dry: this.dry,
    placed: this.placed, lines: this.lines, swaps: this.swaps, over: this.over, tray: this.tray };
};
Game.prototype.randomShape = function () {
  const h = this.cfg.hard || 0;
  const w = SHAPES.map(s => s.easy * (1 - h) + s.hard * h);
  let r = this.rng.next() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; }
  return 0;
};
Game.prototype.deal = function () {
  let ids = null;
  if (this.cfg.fair) {
    const m = toMasks(this.board);
    for (let t = 0; t < 60 && !ids; t++) {
      const trio = [this.randomShape(), this.randomShape(), this.randomShape()];
      if (solvable(m, trio)) ids = trio;
    }
    if (!ids) {
      const ok = SHAPES.map((_, i) => i).filter(i => anySpot(m, SHAPES[i]) && SHAPES[i].cells.length < 4);
      ids = [this.rng.pick(ok), 0, 0];
    }
  } else ids = [this.randomShape(), this.randomShape(), this.randomShape()];
  this.tray = ids.map(id => this.dress(id));
};
/* Gives a shape its colour and, in gem levels, its gems. */
Game.prototype.dress = function (id) {
  const n = SHAPES[id].cells.length, gems = new Array(n).fill(0);
  const color = 1 + this.rng.int(COLORS);
  const kinds = Object.keys(this.cfg.goals || {}).map(Number);
  const roll = this.rng.next(), a = this.rng.next(), b = this.rng.next(), start = this.rng.int(n);
  if (kinds.length && roll < 0.72) {
    // Prefer gems the player still needs. Daily games ignore progress to stay identical for everyone.
    const need = this.cfg.fair ? kinds.filter(g => this.goals[g] > 0) : kinds;
    const list = need.length ? need : kinds;
    const g = list[Math.floor(a * list.length)];
    const count = b < (this.cfg.rich || 0) ? n : Math.min(n, 1 + Math.floor(b * 3));   // rich levels often fill a whole piece
    for (let i = 0; i < count; i++) gems[(start + i) % n] = g;
  }
  return { id, color, gems };
};
Game.prototype.canPlace = function (slot, x, y) {
  const p = this.tray[slot];
  if (!p || this.over) return false;
  return SHAPES[p.id].cells.every(([cx, cy]) => {
    const X = x + cx, Y = y + cy;
    return X >= 0 && Y >= 0 && X < SIZE && Y < SIZE && !this.board[Y * SIZE + X];
  });
};
Game.prototype.hasSpot = function (slot) {
  return !!this.tray[slot] && anySpot(toMasks(this.board), SHAPES[this.tray[slot].id]);
};
Game.prototype.fullLines = function (board) {
  const rows = [], cols = [];
  for (let i = 0; i < SIZE; i++) {
    let r = true, c = true;
    for (let j = 0; j < SIZE; j++) { if (!board[i * SIZE + j]) r = false; if (!board[j * SIZE + i]) c = false; }
    if (r) rows.push(i);
    if (c) cols.push(i);
  }
  return { rows, cols };
};
/* The board as it would look with the piece down, and the lines that would clear. */
Game.prototype.preview = function (slot, x, y) {
  const p = this.tray[slot], b = this.board.slice();
  SHAPES[p.id].cells.forEach(([cx, cy], i) => { b[(y + cy) * SIZE + x + cx] = p.color + p.gems[i] * 16; });
  return Object.assign({ board: b }, this.fullLines(b));
};
Game.prototype.place = function (slot, x, y) {
  if (!this.canPlace(slot, x, y)) return null;
  const p = this.tray[slot], pv = this.preview(slot, x, y);
  this.board = pv.board;
  this.tray[slot] = null;
  this.placed++;
  const n = pv.rows.length + pv.cols.length;
  const ev = { rows: pv.rows, cols: pv.cols, lines: n, cleared: [], gems: [], points: SHAPES[p.id].cells.length, combo: 0, sweep: false, dealt: false };
  if (n) {
    this.combo++; this.dry = 0; this.lines += n;
    ev.combo = this.combo;
    ev.points += 10 * n * (n + 1) / 2 * Math.min(this.combo, 10);
    for (let i = 0; i < SIZE * SIZE; i++) {
      if (pv.rows.includes(Math.floor(i / SIZE)) || pv.cols.includes(i % SIZE)) {
        const v = this.board[i], g = gemOf(v);
        ev.cleared.push({ i, v });
        if (g && this.goals[g] > 0) { this.goals[g]--; ev.gems.push({ i, g }); }
        this.board[i] = 0;
      }
    }
    if (this.cfg.blocks) this.blocks = Math.max(0, this.blocks - ev.cleared.length);
    if (this.board.every(v => !v)) this.sweep(ev);
  } else if (++this.dry >= 3) { this.combo = 0; this.dry = 0; }
  this.score += ev.points;
  if (this.isWon()) this.over = 'win';
  else {
    if (this.tray.every(t => !t)) { this.deal(); ev.dealt = true; }
    if (this.movesLeft() === 0 || this.isStuck()) this.over = 'lose';
  }
  ev.over = this.over;
  return ev;
};
/* Emptying the whole board earns points, plus help with whatever the level asks for and a spare swap. */
const SWEEP = { points: 300, gems: 5, blocks: 25, maxSwaps: 3 };
Game.prototype.sweep = function (ev) {
  ev.sweep = { points: SWEEP.points, gems: 0, blocks: 0, swap: false };
  ev.points += SWEEP.points;
  for (const g in this.goals) if (this.goals[g] > 0) { this.goals[g] = Math.max(0, this.goals[g] - SWEEP.gems); ev.sweep.gems = SWEEP.gems; }
  if (this.blocks > 0) { this.blocks = Math.max(0, this.blocks - SWEEP.blocks); ev.sweep.blocks = SWEEP.blocks; }
  if (this.cfg.swaps && this.swaps < SWEEP.maxSwaps) { this.swaps++; ev.sweep.swap = true; }
};
Game.prototype.movesLeft = function () { return this.cfg.moves ? this.cfg.moves - this.placed : null; };
Game.prototype.isStuck = function () { return !this.tray.some((t, i) => t && this.hasSpot(i)); };
Game.prototype.isWon = function () {
  if (this.cfg.target) return this.score >= this.cfg.target;
  if (this.cfg.blocks) return this.blocks <= 0;
  const g = Object.keys(this.goals);
  return g.length > 0 && g.every(k => this.goals[k] <= 0);
};
/* Free second chance: replaces the tray with pieces that can be placed. */
Game.prototype.swap = function () {
  if (this.swaps < 1 || this.over === 'win' || this.movesLeft() === 0) return false;
  this.swaps--; this.over = null;
  const fair = this.cfg.fair;
  this.cfg.fair = true; this.deal(); this.cfg.fair = fair;
  return true;
};

/* ---- A simple computer player ----
   Used to check that each daily challenge can be won, and to balance levels in tests. */
function grade(m) {
  let v = 0, filled = 0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const on = m[y] >> x & 1;
    filled += on;
    if (x < 7 && on !== (m[y] >> (x + 1) & 1)) v -= 1;
    if (y < 7 && on !== (m[y + 1] >> x & 1)) v -= 1;
    if (!on) {
      const l = x === 0 || m[y] >> (x - 1) & 1, r = x === 7 || m[y] >> (x + 1) & 1;
      const u = y === 0 || m[y - 1] >> x & 1, d = y === 7 || m[y + 1] >> x & 1;
      if (l && r && u && d) v -= 6;
    }
  }
  return v - filled * 1.2;
}
function botMove(g) {
  const m = toMasks(g.board);
  let best = null;
  g.tray.forEach((p, slot) => {
    if (!p) return;
    const s = SHAPES[p.id];
    for (const [x, y] of spots(m, s)) {
      const n = drop(m, s, x, y);
      let v = grade(n) + n.lines * 4;
      if (n.lines && g.cfg.goals) {
        const pv = g.preview(slot, x, y);
        pv.board.forEach((c, i) => { if (gemOf(c) && g.goals[gemOf(c)] > 0 && (pv.rows.includes(i >> 3) || pv.cols.includes(i & 7))) v += 3; });
      }
      // Leave room for the rest of the tray.
      g.tray.forEach((q, j) => { if (q && j !== slot && !anySpot(n, SHAPES[q.id])) v -= 60; });
      if (!best || v > best.v) best = { v, slot, x, y };
    }
  });
  return best;
}
function botPlay(cfg, maxMoves) {
  const g = new Game(cfg);
  while (!g.over && g.placed < maxMoves) { const b = botMove(g); if (!b) break; g.place(b.slot, b.x, b.y); }
  return g;
}

const api = { SIZE, COLORS, GEMS, SHAPES, Rng, hash, Game, colorOf, gemOf, toMasks, solvable, botMove, botPlay };
if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
