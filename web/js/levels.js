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
/* How many squares of picture i are uncovered after winning `done` levels. */
const shown = (done, i) => Math.max(0, Math.min(P.list[i].cells.length, done - FIRST[i]));

/* Difficulty is mixed: each run of ten levels holds a set number of each kind, in a scattered order. */
const TIERS = ['Very easy', 'Easy', 'Hard', 'Very hard'];
const MIX = [[3, 4, 2, 1], [3, 3, 3, 1], [2, 3, 3, 2]];
const tiers = [0, 0, 1, 0, 1, 2, 1, 1, 3, 2];
(function () {
  const rng = new E.Rng(E.hash('ba-mix'));
  while (tiers.length < TOTAL) {
    const bag = [];
    MIX[Math.min(2, Math.floor(pictureOf(tiers.length + 1) / 2))].forEach((c, t) => { for (let i = 0; i < c; i++) bag.push(t); });
    // Never two very hard levels in a row, and never more than two tough ones together.
    const good = () => { const a = tiers.slice(-2).concat(bag); return a.every((t, i) => !(t === 3 && a[i + 1] === 3) && !(t > 1 && a[i + 1] > 1 && a[i + 2] > 1)); };
    do rng.shuffle(bag); while (!good());
    tiers.push(...bag);
  }
  tiers.length = TOTAL;
})();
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
  { kinds: 1, gems: 7, more: 4, fill: 4, hard: 0 },
  { kinds: 2, gems: 15, more: 8, fill: 8, hard: 0.2 },
  { kinds: 3, gems: 32, more: 10, fill: 14, hard: 0.75 },
  { kinds: 4, gems: 54, more: 12, fill: 20, hard: 1 }
];
function level(n, attempt) {
  const rng = new E.Rng(E.hash('ba-level-' + n)), k = tier(n), r = RULES[k];
  const t = Math.min(1, n / TOTAL + rng.next() * 0.3);   // later levels ask for a few more gems
  const kinds = rng.shuffle([1, 2, 3, 4, 5]).slice(0, r.kinds).sort();
  return {
    mode: 'adventure', id: 'level-' + n, n, tier: k, fair: true, swaps: 1, hard: r.hard,
    goals: splitGoals(rng, kinds, r.gems + r.more * t),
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

const api = { PICTURES, TOTAL, FIRST, TIERS, tier, pictureOf, shown, level, classic, daily, dailyType, dayNumber };
if (typeof module !== 'undefined') module.exports = api; else root.Levels = api;
})(this);
