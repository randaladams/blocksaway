/* Sound effects made on the fly, so there are no audio files. */
(function (root) {
'use strict';
let ctx = null;
const api = { on: true };
function note(freq, at, len, vol, type, slide) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain();
  o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(v); v.connect(ctx.destination); o.start(t); o.stop(t + len + 0.03);
}
const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
const sounds = {
  pick: () => note(420, 0, .07, .07, 'sine', 560),
  back: () => note(330, 0, .1, .06, 'sine', 230),
  place: () => { note(190, 0, .09, .2, 'sine', 120); note(900, 0, .04, .04); },
  tap: () => note(660, 0, .06, .06, 'sine'),
  clear: n => { const b = Math.min(n - 1, 6); [0, 1, 2].forEach(i => note(scale[b + i], i * .07, .32, .13)); note(scale[b] * 2, .16, .5, .05, 'sine'); },
  gem: n => note(1200 + Math.min(n, 12) * 70, 0, .12, .05, 'sine'),
  sweep: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => note(f, .25 + i * .09, .55, .12)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * .11, .5, .13)),
  lose: () => [392, 330, 262].forEach((f, i) => note(f, i * .17, .4, .1))
};
api.play = (name, arg) => {
  if (!api.on) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    sounds[name](arg);
  } catch (e) { /* no audio on this device */ }
};
root.Sound = api;
})(this);
