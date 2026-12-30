/* node test/run.js : checks the rules, every level's fairness and a year of daily challenges. */
const assert = require('assert');
const E = require('../web/js/engine.js'), L = require('../web/js/levels.js'), P = require('../web/js/pictures.js');
const cfg = o => Object.assign({ mode: 'classic', seed: 7, hard: .5, fair: true, swaps: 1 }, o);
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok  ' + name); };
const single = { id: 0, color: 1, gems: [2] };

ok('a full row clears, scores and collects gems', () => {
  const start = new Array(64).fill(0); for (let x = 0; x < 7; x++) start[x] = 1 + 16 * 2; start[63] = 3;
  const g = new E.Game(cfg({ start, goals: { 2: 9 } })); g.tray = [{ ...single, gems: [2] }, single, single];
  const ev = g.place(0, 7, 0);
  assert.deepEqual(ev.rows, [0]); assert.equal(ev.gems.length, 8); assert.equal(g.goals[2], 1);
  assert.equal(g.score, 11); assert.equal(g.board.filter(Boolean).length, 1); assert.equal(g.over, null);
});
ok('a crossing row and column count once per cell', () => {
  const start = new Array(64).fill(0); for (let i = 1; i < 8; i++) { start[i] = 1; start[i * 8] = 1; }
  const g = new E.Game(cfg({ start })); g.tray = [single, single, single];
  const ev = g.place(0, 0, 0); assert.equal(ev.lines, 2); assert.equal(ev.cleared.length, 15); assert(ev.sweep);
});
ok('pieces cannot overlap or leave the board', () => {
  const g = new E.Game(cfg({})); g.tray = [{ id: 5, color: 1, gems: [0, 0, 0, 0] }, single, single];
  assert(!g.canPlace(0, 5, 0)); assert(g.canPlace(0, 4, 0)); g.place(0, 4, 0); assert(!g.canPlace(1, 4, 0)); assert.equal(g.place(1, 4, 0), null);
});
ok('three placements without a clear end the combo', () => {
  const g = new E.Game(cfg({})); g.combo = 4; g.tray = [single, single, single];
  g.place(0, 0, 0); g.place(1, 2, 2); assert.equal(g.combo, 4); g.place(2, 4, 4); assert.equal(g.combo, 0);
});
ok('block totals count every cleared block', () => {
  const start = new Array(64).fill(0); for (let x = 0; x < 7; x++) start[x] = 1; start[63] = 1;
  const g = new E.Game(cfg({ start, blocks: 20 })); g.tray = [single, single, single];
  g.place(0, 7, 0); assert.equal(g.blocks, 12); assert.equal(g.over, null);
  assert.equal(new E.Game(g.cfg, JSON.parse(JSON.stringify(g.save()))).blocks, 12);
});
ok('a clean sweep pays points, goal help and a swap', () => {
  const start = new Array(64).fill(0); for (let x = 0; x < 7; x++) start[x] = 1;
  const a = new E.Game(cfg({ start, goals: { 1: 9, 2: 3 } })); a.tray = [{ ...single, gems: [0] }, single, single];
  const ev = a.place(0, 7, 0); assert.equal(ev.points, 311); assert.deepEqual(a.goals, { 1: 4, 2: 0 }); assert.equal(a.swaps, 2);
  const b = new E.Game(cfg({ start, blocks: 33 })); b.tray = [single, single, single]; assert.equal(b.place(0, 7, 0).over, 'win');
  const c = new E.Game(cfg({ start, swaps: 0 })); c.tray = [single, single, single]; c.place(0, 7, 0); assert.equal(c.swaps, 0);
});
ok('a stuck board loses, and the free swap rescues it', () => {
  const start = new Array(64).fill(0).map((_, i) => (i + (i >> 3)) % 2 ? 1 : 0);
  const g = new E.Game(cfg({ start })); g.tray = [single, { id: 12, color: 1, gems: Array(9).fill(0) }, null];
  const ev = g.place(0, 0, 0); assert.equal(ev.over, 'lose'); assert(g.swap()); assert(!g.isStuck()); assert(!g.swap());
});
ok('saving and loading continues the same game', () => {
  const a = new E.Game(cfg({})); for (let i = 0; i < 10; i++) { const b = E.botMove(a); a.place(b.slot, b.x, b.y); }
  const b = new E.Game(cfg({}), JSON.parse(JSON.stringify(a.save())));
  for (let i = 0; i < 12 && !a.over; i++) { const m = E.botMove(a); a.place(m.slot, m.x, m.y); b.place(m.slot, m.x, m.y); }
  assert.deepEqual(a.save(), b.save());
});
ok('every tray in fair games can be placed', () => {
  for (let s = 0; s < 30; s++) { const g = new E.Game(L.classic(s)); let k = 0;
    while (!g.over && k++ < 90) { if (g.tray.every(Boolean)) assert(E.solvable(E.toMasks(g.board), g.tray.map(t => t.id), { n: 1e5 })); const b = E.botMove(g); g.place(b.slot, b.x, b.y); } }
});
ok('pictures are the right count and size', () => {
  assert.equal(P.list.length, L.PICTURES);
  P.list.forEach(p => { assert(p.rows.every(r => r.length === p.w), p.name); assert(p.cells.length >= 48, p.name); });
  assert.equal(L.TOTAL, P.list.reduce((a, p) => a + p.cells.length, 0));
  for (let n = 1; n <= L.TOTAL; n++) { const i = L.pictureOf(n); assert.equal(L.shown(n, i), n - L.FIRST[i]); assert(L.shown(n, i) >= 1); }
});
const report = {};
ok('each picture climbs from easy to 128 gems of 4 types', () => {
  P.list.forEach((p, i) => { const a = L.FIRST[i], z = a + p.cells.length, avg = (x, y) => { let t = 0; for (let n = x; n <= y; n++) t += L.tier(n); return t / (y - x + 1); };
    assert(L.tier(a + 1) === 0); const q = Math.floor(p.cells.length / 3); assert(avg(a + 1, a + q) + .5 < avg(a + q + 1, a + 2 * q) && avg(a + q + 1, a + 2 * q) + .5 < avg(z - q, z), p.name);
    for (let n = z - L.FINALE + 1; n <= z; n++) { const g = Object.values(L.level(n, 0).goals); assert.equal(g.length, 4); assert.equal(g.reduce((x, y) => x + y), 128); } });
  const kinds = [0, 0, 0, 0, 0]; for (let n = 1; n <= L.TOTAL; n++) { const c = L.level(n, 0); assert.equal(!!c.blocks, !c.goals); if (c.blocks) { kinds[c.tier]++; assert(c.blocks <= 500 && !L.isBlocks(n + 1 > L.TOTAL ? 1 : n + 1)); } }
  report.blockLevels = kinds;
  report.climb = P.list.map((p, i) => p.cells.map((_, k) => L.tier(L.FIRST[i] + k + 1)).join(''));
});
ok('levels: mixed difficulty, valid boards, all can be won', () => {
  const k = L.TIERS.map(() => ({ levels: 0, wins: 0, tries: 0, moves: 0 })), never = [];
  for (let n = 1; n <= L.TOTAL; n++) {
    const c = L.level(n, 0), f = new E.Game(c).fullLines(c.start), s = k[c.tier]; let w = 0, a = 0;
    assert(!f.rows.length && !f.cols.length); assert.deepEqual(c, L.level(n, 0));
    for (; a < 4 || (!w && a < 60); a++) { const g = E.botPlay(L.level(n, a), 400); if (g.over === 'win') { w++; s.moves += g.placed; } if (a < 4) { s.tries++; if (g.over === 'win') s.wins++; } }
    s.levels++; s.done = (s.done || 0) + w; if (!w) never.push(n);
  }
  assert.deepEqual(never, []);
  report.levels = { total: L.TOTAL, perPicture: P.list.map(p => p.cells.length), tiers: k.map((s, i) => L.TIERS[i] + ': ' + s.levels + ' levels, bot wins ' + Math.round(s.wins / s.tries * 100) + '%, ' + Math.round(s.moves / s.done) + ' moves') };
});
ok('daily challenges: a year of easy and hard, all winnable and repeatable', () => {
  let slow = 0; const sample = [];
  for (let d = 0; d < 366; d++) { const key = new Date(Date.UTC(2026, 11, 20 + d)).toISOString().slice(0, 10);
    for (const diff of ['easy', 'hard']) { const t = Date.now(), c = L.daily(key, diff); slow = Math.max(slow, Date.now() - t);
      const g = E.botPlay(c, 120); assert.equal(g.over, 'win', key + diff);
      if (d < 6) sample.push([key, diff, c.type, JSON.stringify(c.goals || ''), c.target || '', c.moves || '', g.placed].join(' ')); } }
  assert.deepEqual(L.daily('2027-01-05', 'hard'), L.daily('2027-01-05', 'hard'));
  report.daily = { slowestMs: slow, sample };
});
const cl = []; for (let s = 0; s < 40; s++) { const g = E.botPlay(L.classic(s), 1500); cl.push(g.placed); }
report.classicMedianMoves = cl.sort((a, b) => a - b)[20];
console.log(JSON.stringify(report, null, 1)); console.log(n + ' checks passed');
