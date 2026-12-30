/* Original artwork, all drawn in code: blocks, gems, wings, pictures and the logo. */
(function (root) {
'use strict';
const BLOCKS = [null, '#ee3352', '#ff7f1f', '#ffc21f', '#1fb866', '#2d6cff', '#9447ee', '#ff5fae'];
const GEMS = [null,
  { name: 'Ruby', c: '#ff3355' }, { name: 'Sapphire', c: '#2f9bff' }, { name: 'Emerald', c: '#1fd67c' },
  { name: 'Topaz', c: '#ffc42e' }, { name: 'Amethyst', c: '#b768ff' }];
const PIXELS = { r: '#ee3352', o: '#ff7f1f', y: '#ffc21f', g: '#1fb866', b: '#2d6cff', c: '#4fc3f7', p: '#9447ee', n: '#ff5fae', t: '#9c5c36', s: '#f4d6a4', w: '#eef4fb', k: '#3c4150' };

function mix(hex, to, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const lite = (c, t) => mix(c, '#ffffff', t), dark = (c, t) => mix(c, '#12001f', t);
function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }
function round(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/* A cushion-cut jewel. A gem, if any, sits in a dark setting in its middle. */
function block(g, x, y, s, color, gem) {
  const m = s * .03, w = s - 2 * m, a = w * .23, k = w * .12;
  g.save(); g.translate(x + m, y + m);
  round(g, 0, 0, w, w, w * .2); g.save(); g.clip();
  g.fillStyle = color; g.fillRect(0, 0, w, w);
  const face = (pts, c) => { poly(g, pts); g.fillStyle = c; g.fill(); };
  face([[0, 0], [w, 0], [w - a, a], [a, a]], lite(color, .52));
  face([[0, 0], [a, a], [a, w - a], [0, w]], lite(color, .2));
  face([[w, 0], [w, w], [w - a, w - a], [w - a, a]], dark(color, .14));
  face([[0, w], [a, w - a], [w - a, w - a], [w, w]], dark(color, .36));
  const b = w - a, oct = [[a + k, a], [b - k, a], [b, a + k], [b, b - k], [b - k, b], [a + k, b], [a, b - k], [a, a + k]];
  if (gem) { poly(g, oct); g.fillStyle = dark(color, .72); g.fill(); }
  else {
    const f = g.createLinearGradient(0, a, 0, b); f.addColorStop(0, lite(color, .16)); f.addColorStop(1, dark(color, .1));
    poly(g, oct); g.fillStyle = f; g.fill();
    face([[a + k, a], [b - k * 1.5, a], [a, b - k * 1.5], [a, a + k]], 'rgba(255,255,255,.2)');
  }
  g.restore();
  g.strokeStyle = dark(color, .5); g.lineWidth = Math.max(.75, s * .025); round(g, 0, 0, w, w, w * .2); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(w * .2, w * .13, w * .09, w * .04, -.35, 0, 7); g.fill();
  if (gem) gemShape(g, w / 2, w / 2, w * .29, gem);
  g.restore();
}
function gemPath(g, r, kind) {
  g.beginPath();
  if (kind === 1) { g.moveTo(0, r); g.bezierCurveTo(-r * 1.5, -r * .05, -r * .95, -r * 1.25, 0, -r * .5); g.bezierCurveTo(r * .95, -r * 1.25, r * 1.5, -r * .05, 0, r); }
  else if (kind === 2) g.arc(0, 0, r * .95, 0, 7);
  else if (kind === 3) for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3 + Math.PI / 6) * r, Math.sin(i * Math.PI / 3 + Math.PI / 6) * r);
  else if (kind === 4) { g.moveTo(0, -r); g.lineTo(r * 1.08, r * .82); g.lineTo(-r * 1.08, r * .82); }
  else { g.moveTo(0, -r * 1.1); g.bezierCurveTo(r * .35, -r * .45, r * .85, -r * .1, r * .8, r * .4); g.bezierCurveTo(r * .75, r * 1.2, -r * .75, r * 1.2, -r * .8, r * .4); g.bezierCurveTo(-r * .85, -r * .1, -r * .35, -r * .45, 0, -r * 1.1); }
  g.closePath();
}
function gemShape(g, x, y, r, kind) {
  const c = GEMS[kind].c;
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  const f = g.createLinearGradient(-r, -r, r, r); f.addColorStop(0, lite(c, .55)); f.addColorStop(.5, c); f.addColorStop(1, dark(c, .35));
  gemPath(g, r, kind); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = r * .11; g.stroke();
  g.save(); g.translate(0, kind === 4 ? r * .2 : kind === 5 ? r * .15 : 0); gemPath(g, r * .52, kind); g.fillStyle = lite(c, .42); g.fill(); g.restore();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(-r * .3, kind === 4 ? r * .12 : -r * .28, r * .13, 0, 7); g.fill();
  g.restore();
}
/* One wing, root at 0,0, pointing right. flap runs from -1 to 1. */
function wing(g, size, flap) {
  g.save(); g.rotate(-.35 - flap * .45); g.fillStyle = '#fff'; g.strokeStyle = '#b9dfe4'; g.lineWidth = size * .04;
  [[1, 0], [.78, .24], [.54, .44]].forEach(([l, dy]) => { g.beginPath(); g.ellipse(size * l * .5, size * dy, size * l * .5, size * .17, -.12, 0, 7); g.fill(); g.stroke(); });
  g.restore();
}
function winged(g, cx, cy, s, color, flap, rot, gem) {
  g.save(); g.translate(cx, cy); g.rotate(rot || 0);
  for (const d of [-1, 1]) { g.save(); g.scale(d, 1); g.translate(s * .42, -s * .1); wing(g, s * .7, flap); g.restore(); }
  block(g, -s / 2, -s / 2, s, color, gem); g.restore();
}
function fit(cv, w, h) {
  const d = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g;
}
/* done = squares uncovered; fresh = 0..1 while the newest square drops in; next rings the square being played for. */
function picture(cv, p, done, size, fresh, next) {
  const cell = Math.floor(size / Math.max(p.w, p.h) * 4) / 4, m = cell * 1.2, g = fit(cv, cell * p.w + m * 2, cell * p.h + m * 2);
  cv.style.margin = -m + 'px'; g.translate(m, m); cv.grid = { cell, m };
  p.cells.forEach((c, i) => {
    round(g, c.x * cell + cell * .05, c.y * cell + cell * .05, cell * .9, cell * .9, cell * .2); g.fillStyle = 'rgba(2,28,36,.62)'; g.fill();
    if (i < done && !(fresh !== undefined && i === done - 1)) block(g, c.x * cell, c.y * cell, cell, PIXELS[c.c], 0);
  });
  const mid = c => [(c.x + .5) * cell, (c.y + .5) * cell];
  if (next && p.cells[done]) { const [x, y] = mid(p.cells[done]), s = cell * 1.12; round(g, x - s / 2, y - s / 2, s, s, s * .24); g.fillStyle = next; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, cell * .13); g.stroke(); }
  if (fresh !== undefined && done) {
    const c = p.cells[done - 1], [x, y] = mid(c), k = Math.min(1, fresh * 1.5), s = cell * (1 + (1 - k * k) * 2.2);
    g.globalAlpha = Math.min(1, k * 4); block(g, x - s / 2, y - s / 2, s, PIXELS[c.c], 0); g.globalAlpha = 1;
    if (fresh > .66) { const q = (fresh - .66) / .34; g.globalAlpha = 1 - q; g.strokeStyle = '#fff'; g.lineWidth = cell * .16; g.beginPath(); g.arc(x, y, cell * (.6 + q * 1.4), 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
}
function logo(cv, w) {
  const h = w * .56, g = fit(cv, w, h), s = w * .142, cols = [1, 2, 3, 4, 5, 6], lift = [.03, -.05, .02, -.07, 0, -.1];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  [...'BLOCKS'].forEach((ch, i) => {
    const cx = w * .5 + (i - 2.5) * s * 1.03, cy = h * .34 + lift[i] * h, rot = [-.09, .05, -.04, .07, -.05, .1][i];
    if (i === 5) { g.save(); g.translate(cx, cy); g.rotate(rot); g.translate(s * .42, -s * .15); wing(g, s * .62, .3); g.restore(); }
    if (i === 0) { g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(-1, 1); g.translate(s * .42, -s * .15); wing(g, s * .62, .3); g.restore(); }
    g.save(); g.translate(cx, cy); g.rotate(rot); block(g, -s / 2, -s / 2, s, BLOCKS[cols[i]], 0);
    g.font = s * .74 + 'px "Lilita One"'; g.lineWidth = s * .13; g.strokeStyle = dark(BLOCKS[cols[i]], .6); g.strokeText(ch, 0, s * .03); g.fillStyle = '#fff'; g.fillText(ch, 0, s * .03); g.restore();
  });
  g.font = w * .235 + 'px "Lilita One"'; g.lineWidth = w * .045; g.strokeStyle = '#04262f'; g.strokeText('AWAY', w / 2, h * .74);
  g.lineWidth = w * .016; g.strokeStyle = '#a14d00'; g.strokeText('AWAY', w / 2, h * .748);
  const f = g.createLinearGradient(0, h * .6, 0, h * .88); f.addColorStop(0, '#fff3b0'); f.addColorStop(.5, '#ffc93c'); f.addColorStop(1, '#ff9a1f');
  g.fillStyle = f; g.fillText('AWAY', w / 2, h * .74);
}
root.Art = { BLOCKS, GEMS, PIXELS, block, gemShape, winged, picture, logo, fit, round };
})(this);
