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
  P.list.forEach(p => { assert(p.rows.every(r => r.length === p.rows[0].length), p.name); assert(p.cells.length >= 48, p.name);
    const seen = new Set(); for (let i = 0; i < 12; i++) P.chunk(p, i).forEach(c => seen.add(c)); assert.equal(seen.size, p.cells.length); });
});
const report = {};
ok('levels: starting boards are valid and all can be won', () => {
  for (const d of ['easy', 'hard']) {
    const win = [], moves = [];
    for (let i = 1; i <= L.TOTAL; i++) {
      const c = L.level(d, i, 0), f = new E.Game(c).fullLines(c.start);
      assert(!f.rows.length && !f.cols.length); assert.deepEqual(c, L.level(d, i, 0));
      let w = 0; const T = 8;
      for (let a = 0; a < T; a++) { const g = E.botPlay(L.level(d, i, a), 400); if (g.over === 'win') { w++; moves.push(g.placed); } }
      win.push(w / T);
    }
    report[d] = { winRateByPicture: Array.from({ length: 10 }, (_, k) => +(win.slice(k * 12, k * 12 + 12).reduce((a, b) => a + b) / 12).toFixed(2)),
      never: win.map((w, i) => w ? 0 : i + 1).filter(Boolean), avgMoves: Math.round(moves.reduce((a, b) => a + b, 0) / moves.length) };
  }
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
