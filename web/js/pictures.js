/* The pixel pictures that adventure levels uncover. One letter per cell, '.' is empty.
   r red, o orange, y gold, g green, b blue, c sky, p purple, n pink, t brown, s cream, w white, k charcoal */
(function (root) {
'use strict';
const list = [
{ name: 'Up and away', art: `
...rrwrr...
..rrwwwrr..
.rryywyyrr.
rrryywyyrrr
rryyywyyyrr
rryyywyyyrr
.ryyywyyyr.
.rryywyyrr.
..rrywyrr..
...k.w.k...
...k...k...
...ttttt...
...tstst...
....ttt....` },
{ name: 'Reef swimmer', art: `
......bb.....
....bbbbb....
b..bbybbbbb..
bb.bbybbbbbb.
bbbbbybbwkbb.
bbbbbybbwwbbb
bbbbbybbbbbbb
bb.bbybbbbcc.
b..bbybbbbb..
....bbbbb....
.....bb......` },
{ name: 'Clever fox', art: `
o.........o
oo.......oo
oko.....oko
okkoooookko
ooooooooooo
ooooooooooo
ookoooookoo
owwwooowwwo
.wwwwwwwww.
..wwwkwww..
...wwkww...
....www....` },
{ name: 'Set sail', art: `
.....t.......
.....tr......
....wtrr.....
...wwtrrr....
..wwwtrrrr...
.wwwwtrrrrr..
wwwwwtrrrrrr.
.....t.......
ttttttttttttt
.ttststststtt
..ttttttttt..
ccbbccbbccbbc
bbccbbccbbccb` },
{ name: 'Forest cap', art: `
...rrrrr...
..rrwwrrr..
.rrrwwrrrr.
rrrrrrrwwrr
rwwrrrrwwrr
rwwrrrrrrrr
rrrrrwwrrrr
.kkkkkkkkk.
...sssss...
...sksks...
...sssss...
..gsssssg..
.ggggggggg.` },
{ name: 'Lift off', art: `
.....r.....
....rrr....
...rrrrr...
...wwwww...
...wcccw...
...wcbcw...
...wcccw...
...wwwww...
..rwwwwwr..
.rrwwwwwrr.
rrrwwwwwrrr
rr.kkkkk.rr
....oyo....
...ooyoo...
....oyo....
.....y.....` },
{ name: 'Garden wings', art: `
.k.......k.
..k.....k..
pp.k...k.pp
pppp.k.pppp
pnnppkppnnp
pnynpkpnynp
pnnppkppnnp
.ppppkpppp.
..bppkppb..
.bbbpkpbbb.
.bcbbkbbcb.
.bbb.k.bbb.
..b..k..b..` },
{ name: 'Night owl', art: `
tt.......tt
ttt.....ttt
ttttttttttt
twwwtttwwwt
wwkwwtwwkww
wkkkwowkkkw
wwkwwowwkww
twwwtotwwwt
ttttssstttt
tktsstsstkt
tktstststkt
.ttsstsstt.
..ttssstt..
...oo.oo...` },
{ name: 'Safe harbour', art: `
.....r.....
....rrr....
...kkkkk...
yy.kyyyk.yy
...kyyyk...
...kkkkk...
....www....
....rrr....
...wwwww...
...rrrrr...
...wwwww...
..rrrrrrr..
..wwwkwww..
..wwwkwww..
.ggggggggg.
ccbbccbbccb` },
{ name: 'Crown of stars', art: `
......y......
.....yyy.....
y.....y.....y
yy...yyy...yy
yyy..yyy..yyy
yyyyyyyyyyyyy
yyryyybyyygyy
yrrrybbbygggy
yyryyybyyygyy
yyyyyyyyyyyyy
ooooooooooooo
opopopopopopo
ooooooooooooo` }
];
/* Order in which cells are uncovered: a fixed scatter, so each win adds spots all over the picture. */
list.forEach((p, n) => {
  p.rows = p.art.trim().split('\n');
  p.w = Math.max(...p.rows.map(r => r.length)); p.h = p.rows.length;
  p.cells = [];
  p.rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') p.cells.push({ x, y, c }); }));
let r = n * 977 + 11;
  for (let i = p.cells.length - 1; i > 0; i--) { r = (r * 1103515 + 12345) % 2147483; const j = r % (i + 1), t = p.cells[i]; p.cells[i] = p.cells[j]; p.cells[j] = t; }
});
/* The cells that winning step i (0..11) uncovers. */
const chunk = (p, i) => p.cells.slice(Math.floor(p.cells.length * i / 12), Math.floor(p.cells.length * (i + 1) / 12));
const api = { list, chunk };
if (typeof module !== 'undefined') module.exports = api; else root.Pictures = api;
})(this);
