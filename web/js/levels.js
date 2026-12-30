/* Adventure levels and daily challenges. Everything is generated from a seed, so nothing is downloaded. */
(function (root) {
'use strict';
const E = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
const P = typeof module !== 'undefined' ? require('./pictures.js') : root.Pictures;

/* Every square of every picture is one level. */
const PICTURES = P.list.length;
const FIRST = [];                 // number of levels before each picture
let TOTAL = 0;
P.list.forEach(p => { FIRST.push(TOTAL); TOTAL += p.cells.length; });
const pictureOf = n => { let i = PICTURES - 1; while (FIRST[i] >= n) i--; return i; };
/* The number players see: levels start again at 1 in every picture. */
const numberIn = n => n - FIRST[pictureOf(n)];
/* How many squares of picture i are uncovered after winning `done` levels. */
const shown = (done, i) => Math.max(0, Math.min(P.list[i].cells.length, done - FIRST[i]));

/* Every picture is its own climb: it starts easy with a few hard levels mixed in, and gets harder and harder.
   Each row gives the chance of each difficulty at a point in the picture (0 = first square, 1 = last). */
const TIERS = ['Very easy', 'Easy', 'Medium', 'Hard', 'Very hard'];
const CLIMB = [
  [0, [55, 33, 6, 6, 0]],
  [0.3, [18, 37, 27, 18, 0]],
  [0.6, [5, 17, 36, 32, 10]],
  [0.85, [0, 5, 20, 45, 30]],
  [1, [0, 0, 0, 30, 70]]
];
const FINALE = 6;                 // the last squares of a picture are all very hard
const place = n => { const i = pictureOf(n), size = P.list[i].cells.length; return { step: n - FIRST[i] - 1, size, p: (n - FIRST[i] - 1) / (size - 1) }; };
const tiers = [];
for (let n = 1; n <= TOTAL; n++) {
  const { step, size, p } = place(n), rng = new E.Rng(E.hash('ba-climb-' + n));
  if (step < 3) { tiers.push(step === 2 ? 1 : 0); continue; }
  if (step >= size - FINALE) { tiers.push(4); continue; }
  let k = 0; while (CLIMB[k + 1][0] < p) k++;
  const [p0, w0] = CLIMB[k], [p1, w1] = CLIMB[k + 1], f = (p - p0) / (p1 - p0), w = w0.map((v, i) => v + (w1[i] - v) * f);
  let r = rng.next() * w.reduce((a, c) => a + c, 0), t = 0;
  while (t < 4 && (r -= w[t]) >= 0) t++;
  // In the first half, a tough level is always followed by a lighter one.
  if (p < 0.5 && t > 2 && tiers[n - 2] > 2) t = 1;
  tiers.push(t);
}
const tier = n => tiers[n - 1];

/* Symmetrical starting blocks, never a full line. */
function startBoard(rng, count, kinds) {
  const b = new Array(64).fill(0);
  const mode = rng.int(3);          // mirror left-right, top-bottom, or both
  let left = count, guard = 200;
  while (left > 0 && guard--) {
    const x = rng.int(8), y = rng.int(8), color = 1 + rng.int(E.COLORS);
    const gem = kinds.length && rng.next() < 0.35 ? rng.pick(kinds) : 0;
    const set = [[x, y]];
    if (mode !== 1) set.push([7 - x, y]);
    if (mode !== 0) set.push([x, 7 - y]);
    if (mode === 2) set.push([7 - x, 7 - y]);
    for (const [a, c] of set) {
      const i = c * 8 + a;
      if (b[i]) continue;
      let row = 0, col = 0;
      for (let k = 0; k < 8; k++) { if (b[c * 8 + k]) row++; if (b[k * 8 + a]) col++; }
      if (row > 4 || col > 4) continue;
      b[i] = color + gem * 16; left--;
    }
  }
  return b;
}
function splitGoals(rng, kinds, total) {
  const goals = {};
  kinds.forEach((k, i) => { goals[k] = Math.max(3, Math.round(total / kinds.length) + rng.int(5) - 2 + (i === 0 ? 1 : 0)); });
  return goals;
}

/* n is 1..TOTAL; attempt changes the pieces on a retry, not the level. */
const RULES = [
  { kinds: 1, gems: [7, 10], fill: 4, hard: 0, rich: 0 },
  { kinds: 2, gems: [14, 22], fill: 8, hard: 0.15, rich: 0 },
  { kinds: 3, gems: [26, 40], fill: 11, hard: 0.45, rich: 0.15 },
  { kinds: 3, gems: [44, 78], fill: 14, hard: 0.72, rich: 0.4 },
  { kinds: 4, gems: [72, 128], fill: 16, hard: 0.95, rich: 0.75 }
];
/* Splits a total over the gem types, a little unevenly, always adding up exactly. */
function share(rng, kinds, total) {
  const n = kinds.length, each = kinds.map((_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0)), goals = {};
  for (let i = 0; i + 1 < n; i += 2) { const d = rng.int(Math.floor(total / n / 6) + 1); each[i] += d; each[i + 1] -= d; }
  kinds.forEach((g, i) => { goals[g] = each[i]; });
  return goals;
}
/* About one level in five asks for a total number of blocks of any colour instead of gems. */
const BLOCK_RULES = [
  { blocks: [40, 70], hard: 0 }, { blocks: [70, 120], hard: 0.15 }, { blocks: [120, 190], hard: 0.3 },
  { blocks: [200, 340], hard: 0.45 }, { blocks: [300, 500], hard: 0.5 }
];
const isBlocks = n => {
  const { step, size } = place(n);
  if (step === 4) return true;                                // an early one, to introduce the idea
  if (step < 8 || step >= size - FINALE) return false;        // the finale is always 128 gems
  const roll = k => E.hash('ba-kind-' + k) % 100;
  return roll(n) < 30 && roll(n - 1) >= 30;                   // never two in a row
};
function level(n, attempt) {
  const rng = new E.Rng(E.hash('ba-level-' + n)), k = tier(n), r = RULES[k], { step, size } = place(n);
  const kinds = rng.shuffle([1, 2, 3, 4, 5]).slice(0, r.kinds);
  // The number of gems grows through the picture and tops out at 128 for the last few squares.
  const far = Math.min(1, step / (size - FINALE)), grow = ([a, b]) => Math.round(a + (b - a) * far);
  if (isBlocks(n)) {
    const q = BLOCK_RULES[k];
    return {
      mode: 'adventure', id: 'level-' + n, n, tier: k, fair: true, swaps: 1, hard: q.hard,
      blocks: Math.round(grow(q.blocks) / 10) * 10, start: startBoard(rng, Math.round(r.fill * 0.7), []),
      seed: E.hash('pieces-' + n + '-' + (attempt || 0))
    };
  }
  const total = grow(r.gems);
  return {
    mode: 'adventure', id: 'level-' + n, n, tier: k, fair: true, swaps: 1, hard: r.hard, rich: r.rich,
    goals: share(rng, kinds, total),
    start: startBoard(rng, n < 3 ? 0 : r.fill, kinds),
    seed: E.hash('pieces-' + n + '-' + (attempt || 0))
  };
}

function classic(seed) { return { mode: 'classic', id: 'classic', seed: seed >>> 0, hard: 0.5, fair: true, swaps: 1 }; }

/* ---- Daily challenge ---- */
const TYPES = ['gems', 'score', 'moves'];
const dayNumber = key => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const dailyType = key => TYPES[dayNumber(key) % 3];

/* Tries seeds until the computer player wins, so no day is impossible. */
function daily(key, diff) {
  const type = dailyType(key), hard = diff === 'hard';
  for (let k = 0; k < 400; k++) {
    const seed = E.hash('daily-' + key + '-' + diff + '-' + k), rng = new E.Rng(seed);
    const cfg = { mode: 'daily', id: key + '-' + diff, day: key, diff, type, seed, fair: false, swaps: 0, hard: hard ? 0.75 : 0.2 };
    if (type === 'score') {
      cfg.start = startBoard(rng, hard ? 14 : 6, []);
      const g = E.botPlay(cfg, hard ? 36 : 30);
      if (g.over || g.score < 350) continue;
      cfg.target = Math.max(300, Math.floor(g.score * (hard ? 0.95 : 0.7) / 50) * 50);
      return cfg;
    }
    const kinds = rng.shuffle([1, 2, 3, 4, 5]).slice(0, hard ? 3 : 2).sort();
    const moves = type === 'moves';
    cfg.goals = splitGoals(rng, kinds, moves ? (hard ? 24 : 14) : (hard ? 40 : 22));
    cfg.start = startBoard(rng, hard ? 14 : 6, kinds);
    const g = E.botPlay(cfg, 90);
    if (g.over !== 'win') continue;
    if (moves) cfg.moves = hard ? g.placed + 1 : Math.ceil(g.placed * 1.3) + 2;
    return cfg;
  }
  throw new Error('No playable daily for ' + key);
}

const api = { PICTURES, TOTAL, FIRST, TIERS, FINALE, tier, isBlocks, pictureOf, numberIn, shown, level, classic, daily, dailyType, dayNumber };
if (typeof module !== 'undefined') module.exports = api; else root.Levels = api;
})(this);
