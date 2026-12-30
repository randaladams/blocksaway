/* Adventure levels and daily challenges. Everything is generated from a seed, so nothing is downloaded. */
(function (root) {
'use strict';
const E = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
const PER_PICTURE = 12;
const PICTURES = 10;
const TOTAL = PER_PICTURE * PICTURES;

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

/* diff is 'easy' or 'hard'; n is 1..TOTAL; attempt changes the pieces on a retry, not the level. */
function level(diff, n, attempt) {
  const rng = new E.Rng(E.hash('ba-' + diff + '-' + n));
  const t = (n - 1) / (TOTAL - 1), step = (n - 1) % PER_PICTURE, last = step === PER_PICTURE - 1;
  const hard = diff === 'hard';
  // Each picture ramps up, ends on a big level, then the next one starts gently.
  const heat = Math.min(1, t * 0.75 + step / PER_PICTURE * 0.2 + (last ? 0.12 : 0));
  let kindCount = hard ? 2 + Math.round(heat * 2) : 1 + Math.round(heat * 2.4);
  if (!hard && n < 4) kindCount = 1;
  const kinds = rng.shuffle([1, 2, 3, 4, 5]).slice(0, kindCount).sort();
  const total = hard ? 22 + heat * 44 : 6 + Math.min(n, 6) + heat * 28;
  const fill = hard ? 8 + Math.round(heat * 14) : (n < 3 ? 0 : 4 + Math.round(heat * 10));
  return {
    mode: 'adventure', id: diff + '-' + n, diff, n, fair: true, swaps: 1,
    hard: hard ? 0.55 + heat * 0.45 : heat * 0.45,
    goals: splitGoals(rng, kinds, total),
    start: startBoard(rng, fill, kinds),
    seed: E.hash('pieces-' + diff + '-' + n + '-' + (attempt || 0))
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

const api = { PER_PICTURE, PICTURES, TOTAL, level, classic, daily, dailyType, dayNumber };
if (typeof module !== 'undefined') module.exports = api; else root.Levels = api;
})(this);
