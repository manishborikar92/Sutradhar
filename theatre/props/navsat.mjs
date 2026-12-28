// A navigation satellite, and the clocks whose hands show what its height does to time.
import { INK, paint, topLight, line, poly } from '../rig/paint.mjs';
import { rgba, TAU } from '../core/math.mjs';
import { glowDisc } from './sky.mjs';

/** The satellite, about 900 wide at s 1: a gold body, two long wings of solar cells, a plate of aerials looking down. */
export function navSat(fr, c, s, t = 0) {
  c.save(); c.scale(s, s);
  for (const m of [-1, 1]) {
    line(c, [[m * 90, 0], [m * 170, 0]], INK, 16, {}); line(c, [[m * 90, 0], [m * 170, 0]], '#c8ccd4', 9, {});
    for (const x of [170, 316]) { c.save(); c.translate(m * x, 0); if (m < 0) c.translate(-138, 0); c.beginPath(); c.rect(0, -84, 138, 168); paint(c, '#22407c', {}, { width: 5, grad: topLight(c, '#22407c', -84, 84, 0.3) }); for (let k = 1; k < 5; k++) line(c, [[k * 27.6, -82], [k * 27.6, 82]], '#8fb0e0', 2.4, {}); for (const y of [-42, 0, 42]) line(c, [[2, y], [136, y]], '#8fb0e0', 2.4, {}); c.restore(); }
  }
  poly(c, [[-92, -104], [92, -104], [104, 84], [-104, 84]]); paint(c, '#d8a63e', {}, { width: 6, grad: topLight(c, '#d8a63e', -104, 84, 0.32) });
  for (const [a, b] of [[[-92, -104], [40, 84]], [[92, -104], [-50, 84]], [[-98, -10], [98, -30]]]) line(c, [a, b], rgba('#7a4a12', 0.4), 3, {});
  poly(c, [[-112, 84], [112, 84], [96, 112], [-96, 112]]); paint(c, '#aeb6c4', {}, { width: 5 });
  for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(-80 + k * 32, 126, 12, 26, 0, 0, TAU); paint(c, '#eef0f4', {}, { width: 3.4 }); }
  c.restore();
  if (t % 1.2 < 0.6) glowDisc(fr, c, 0, -112 * s, 60 * s, '#ff8a5a', 0.7);
}

/** A clock at the origin. at: the time it shows, in turns of its long hand; ring: the colour of its rim. */
export function dial(c, r, at, { ring = '#d9ab4a', face = '#fbf1d8', hand = '#8a2a1e' } = {}) {
  c.beginPath(); c.arc(0, 0, r * 1.12, 0, TAU); paint(c, ring, {}, { width: 5, grad: topLight(c, ring, -r, r, 0.3) }); c.beginPath(); c.arc(0, 0, r * 0.95, 0, TAU); paint(c, face, {}, { width: 4 });
  for (let k = 0; k < 12; k++) { c.save(); c.rotate(k / 12 * TAU); c.beginPath(); c.rect(-r * (k % 3 ? 0.014 : 0.03), -r * 0.88, r * (k % 3 ? 0.028 : 0.06), r * (k % 3 ? 0.1 : 0.17)); c.fillStyle = INK; c.fill(); c.restore(); }
  for (const [turn, L, w, col] of [[at / 12, 0.5, 0.07, INK], [at, 0.78, 0.045, hand]]) { c.save(); c.rotate(turn * TAU); poly(c, [[-r * w, r * 0.14], [-r * w * 0.6, -r * L], [0, -r * (L + 0.07)], [r * w * 0.6, -r * L], [r * w, r * 0.14]]); paint(c, col, {}, { width: 2.4 }); c.restore(); }
  c.beginPath(); c.arc(0, 0, r * 0.07, 0, TAU); paint(c, ring, {}, { width: 3 });
}
