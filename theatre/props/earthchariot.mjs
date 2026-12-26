// The chariot made of the world (Mahabharata, Karna Parva 34 and Drona Parva 202): the earth with her mountains, forests
// and rivers is its body, the sun and the moon are its wheels, and Shiva's bull is on its banner. It faces right from
// (0, 0), the ground under it, in a figure's own units; DECK is how high its floor stands. Whoever rides stands between
// earthCarBack and earthCarFront. Its horses are horse() (cast/animals.mjs), the four Vedas.
import { INK, paint, topLight, curve, poly, line } from '../rig/paint.mjs';
import { drift, prng, rgba, shade, clamp, TAU } from '../core/math.mjs';
import { blazingSun } from '../sets/sunsky.mjs';
import { glowDisc } from './sky.mjs';

export const DECK = 214;
export const WHEEL = { r: 138, sun: -176, moon: 176 };
const GOLD = '#dba63a';

function peak(c, x, base, w, h, col) {
  poly(c, [[x - w, base], [x - w * 0.36, base - h * 0.62], [x - w * 0.12, base - h * 0.78], [x, base - h], [x + w * 0.2, base - h * 0.72], [x + w * 0.42, base - h * 0.5], [x + w, base]]); paint(c, col, {}, { width: 3.4 });
  poly(c, [[x, base - h], [x + w * 0.2, base - h * 0.72], [x + w * 0.42, base - h * 0.5], [x + w, base], [x + w * 0.16, base], [x + w * 0.1, base - h * 0.5]]); c.fillStyle = 'rgba(20,20,50,0.26)'; c.fill();
  poly(c, [[x - w * 0.36, base - h * 0.62], [x - w * 0.12, base - h * 0.78], [x, base - h], [x + w * 0.2, base - h * 0.72], [x + w * 0.42, base - h * 0.5], [x + w * 0.22, base - h * 0.56], [x + w * 0.1, base - h * 0.42], [x - w * 0.06, base - h * 0.58], [x - w * 0.2, base - h * 0.46]]); paint(c, '#f2f4f0', {}, { width: 2.4 });
}

function trees(c, pts, seed, s = 1) {
  const r = prng(seed);
  for (const [x, y] of pts) {
    const h = (40 + r() * 34) * s, k = r() < 0.5;
    line(c, [[x, y], [x, y - h * 0.5]], INK, 6, {}); const col = shade(['#3f7a3e', '#5a9244', '#2f6a4a'][Math.floor(r() * 3)], (r() - 0.5) * 0.12);
    if (k) for (let i = 0; i < 3; i++) { const w = (22 - i * 5) * s, yy = y - h * (0.25 + i * 0.26); poly(c, [[x - w, yy], [x, yy - h * 0.42], [x + w, yy]]); paint(c, col, {}, { width: 2.4 }); }
    else { c.beginPath(); for (const [dx, dy, q] of [[-13, 0, 16], [13, 0, 16], [0, -14, 19]]) { c.moveTo(x + dx * s + q * s, y - h * 0.62 + dy * s); c.arc(x + dx * s, y - h * 0.62 + dy * s, q * s, 0, TAU); } paint(c, col, {}, { width: 2.4 }); }
  }
}

/** The sun as a wheel, its hub at the origin. */
export function sunWheel(fr, c, r, t, turn = 0, glow = 1) {
  blazingSun(fr, c, r * 0.74, t, { fierce: 0.3, glow: 0.7 * glow });
  c.save(); c.rotate(turn); spokes(c, r * 0.74, '#b8501a', '#ffe08a'); c.restore();
}

/** The moon as a wheel. */
export function moonWheel(fr, c, r, t, turn = 0, glow = 1) {
  glowDisc(fr, c, 0, 0, r * 2, '#dfe8ff', 0.4 * glow);
  c.beginPath(); c.arc(0, 0, r, 0, TAU); paint(c, '#eef1ee', {}, { width: 4, grad: topLight(c, '#dfe5ea', -r, r, 0.24) });
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; c.beginPath(); c.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.034, 0, TAU); c.fillStyle = '#6f8fc0'; c.fill(); }
  c.save(); c.rotate(turn); spokes(c, r * 0.8, '#54709e', '#f8f6ea'); c.restore();
}

function spokes(c, r, dark, pale) {
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = dark; c.lineWidth = r * 0.07; c.stroke();
  for (let k = 0; k < 12; k++) { c.save(); c.rotate(k / 12 * TAU); curve(c, [[-r * 0.04, -r * 0.24], [-r * 0.09, -r * 0.6], [-r * 0.03, -r * 0.94], [r * 0.03, -r * 0.94], [r * 0.09, -r * 0.6], [r * 0.04, -r * 0.24]], true, 0.3); paint(c, k % 3 ? pale : dark, {}, { width: 2.4 }); c.restore(); }
  c.beginPath(); c.arc(0, 0, r * 0.27, 0, TAU); paint(c, dark, {}, { width: 3.2 }); c.beginPath(); c.arc(0, 0, r * 0.13, 0, TAU); paint(c, pale, {}, { width: 2.4 });
}

/** Behind the riders: the banner of the bull and the snow peaks that are the car's back. */
export function earthCarBack(fr, c, t, { banner = 1 } = {}) {
  if (banner > 0) {
    const top = -1180, w = (k) => drift(k, t, 0.8) * 18; c.save(); c.globalAlpha *= banner;
    line(c, [[-268, -DECK], [-268, top - 40]], INK, 13, {}); line(c, [[-268, -DECK], [-268, top - 40]], GOLD, 8, {}); poly(c, [[-280, top - 34], [-268, top - 84], [-256, top - 34]]); paint(c, GOLD, {}, { width: 2.8 });
    curve(c, [[-268, top - 26], [-360, top - 34 + w(3)], [-470, top + 6 + w(5)], [-580, top + 40 + w(7)], [-480, top + 74 + w(5)], [-370, top + 86 + w(3)], [-268, top + 96]], true, 0.35); paint(c, '#c8462c', {}, { width: 3.4 });
    c.save(); c.translate(-370, top + 34 + w(4)); c.scale(-0.44, 0.44); // the bull on it, sitting
    curve(c, [[-110, 40], [-116, -10], [-60, -36], [10, -34], [28, -70], [56, -62], [66, -26], [104, -50], [134, -30], [128, -8], [96, 2], [84, 40]], true, 0.3); paint(c, '#fff4d8', {}, { width: 5 }); for (const m of [0, 14]) { c.beginPath(); c.moveTo(100 + m, -46); c.quadraticCurveTo(98 + m, -84, 124 + m, -92); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 5; c.stroke(); }
    c.restore(); c.restore();
  }
  for (const [x, w, h, col] of [[-250, 96, 270, '#6d7f9a'], [-96, 110, 330, '#7a8ca6'], [70, 100, 250, '#6d7f9a'], [206, 84, 170, '#7a8ca6']]) peak(c, x, -DECK + 40, w, h, col);
  c.beginPath(); c.rect(-300, -DECK - 6, 590, 40); paint(c, '#5f8a3e', {}, { width: 3 });
}

/** Before them: the earth's side with its forests, river and strata, the prow, the wheels and the pole. sun, moon: 0..1 how far each
 * wheel is there (both have to be for it to roll). turn: the wheels, in radians. */
export function earthCarFront(fr, c, t, { turn = 0, pole = 560, sun = 1, moon = 1 } = {}) {
  if (pole > 0) { line(c, [[250, -DECK + 30], [400, -250], [pole, -286]], INK, 22, {}); line(c, [[250, -DECK + 30], [400, -250], [pole, -286]], GOLD, 15, {}); }
  const side = [[-326, -DECK - 26], [-318, -DECK + 40], [-268, -108], [-150, -70], [0, -58], [150, -68], [272, -110], [336, -200], [372, -300], [352, -322], [316, -262], [262, -DECK - 32], [120, -DECK - 14], [-60, -DECK - 20], [-220, -DECK - 14]];
  curve(c, side, true, 0.24); paint(c, '#7a5232', {}, { width: 4.4, grad: topLight(c, '#7a5232', -DECK, -58, 0.18) });
  c.save(); curve(c, side, true, 0.24); c.clip();
  curve(c, [[-360, -340], [380, -340], [380, -188], [290, -170], [180, -150], [60, -166], [-60, -146], [-190, -164], [-360, -150]], true, 0.3); paint(c, '#6a9a48', {}, { width: 3.4 }); // the green land
  c.beginPath(); c.moveTo(-70, -260); c.bezierCurveTo(-20, -214, -110, -190, -50, -160); c.bezierCurveTo(-10, -138, -60, -104, -30, -50); c.lineTo(34, -50); c.bezierCurveTo(6, -100, 48, -140, 8, -168); c.bezierCurveTo(-40, -196, 40, -220, 0, -260); c.closePath(); paint(c, '#3f8fc0', {}, { width: 3.4 }); // the river, falling over its side
  for (let k = 0; k < 6; k++) { const u = ((t * 0.5 + k / 6) % 1), y = -250 + u * 196; c.beginPath(); c.moveTo(-30, y); c.quadraticCurveTo(-8, y + 14, 14, y); c.strokeStyle = 'rgba(240,250,255,0.75)'; c.lineWidth = 4; c.stroke(); }
  const r = prng(8); for (let k = 0; k < 22; k++) { const x = -320 + r() * 640, y = -136 + r() * 70; if (Math.abs(x) < 66) continue; c.beginPath(); c.ellipse(x, y, 16 + r() * 22, 6 + r() * 7, 0.1, 0, TAU); c.fillStyle = rgba(k % 2 ? '#f0d0a0' : '#2a160e', 0.24); c.fill(); }
  c.restore();
  trees(c, [[-300, -206], [-262, -194], [-224, -204], [-186, -188], [-148, -200], [-112, -186], [66, -198], [104, -186], [142, -200], [182, -186], [222, -198], [262, -214], [300, -250]], 12);
  curve(c, [[-322, -DECK + 46], [-262, -104], [-150, -66], [0, -54], [150, -64], [268, -106], [330, -196]], false, 0.24); c.strokeStyle = INK; c.lineWidth = 17; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 11; c.stroke();
  for (const [on, x, draw] of [[sun, WHEEL.sun, sunWheel], [moon, WHEEL.moon, moonWheel]]) if (on > 0) { c.save(); c.globalAlpha *= clamp(on); c.translate(x, -WHEEL.r); draw(fr, c, WHEEL.r, t, turn, on); c.restore(); }
}
