// The three cities of the Asuras (Tripura): fortresses that float on their own rock and turn in the sky, one of gold,
// one of silver, one of black iron (Mahabharata, Karna Parva 33). Each is built its own way, so it is known by its
// outline alone: the gold rises in swelling domes on a lotus, the silver in slender spires on a crescent, the iron in
// blunt horned towers on jagged rock hung with chains. A city is painted once and drawn at any size.
import { canvas } from '../core/frame.mjs';
import { prng, drift, clamp, lerp, rgba, shade, TAU } from '../core/math.mjs';
import { INK, paint, curve, poly, line, topLight } from '../rig/paint.mjs';
import { glowDisc } from './sky.mjs';
import { flame } from './lamps.mjs';

const HALF = 420, UP = 760, DOWN = 430; // a city in its own units: from its middle to its sides, its top and its roots
const KINDS = [
  { wall: '#e3a436', roof: '#f6cf62', trim: '#a02a2c', window: '#7a2a16', lit: '#fff0b0', rock: '#9a6a34', glow: '#ffd27a' },
  { wall: '#b9c7d6', roof: '#eef4f8', trim: '#2f5a92', window: '#22406e', lit: '#cfeaff', rock: '#6f8298', glow: '#bfe0ff' },
  { wall: '#4a4852', roof: '#33313b', trim: '#a8481f', window: '#1a0f0e', lit: '#ff8a3a', rock: '#3a3038', glow: '#ff8a4a' },
];

function windows(c, k, x, y, w, h, n) {
  const K = KINDS[k];
  for (let i = 0; i < n; i++) {
    const q = x + (i - (n - 1) / 2) * (w * 1.6 / n), a = w * 0.42 / n + 3;
    c.beginPath(); if (k === 2) c.rect(q - a * 0.7, y - h * 0.5, a * 1.4, h); else { c.moveTo(q - a, y + h / 2); c.lineTo(q - a, y - h * 0.1); c.quadraticCurveTo(q - a, y - h * 0.5, q, y - h * 0.72); c.quadraticCurveTo(q + a, y - h * 0.5, q + a, y - h * 0.1); c.lineTo(q + a, y + h / 2); c.closePath(); }
    c.fillStyle = (i * 7 + Math.round(y)) % 3 ? K.lit : K.window; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
  }
}

function roof(c, k, x, y, w) {
  const K = KINDS[k], g = (h) => ({ width: 3.4, grad: topLight(c, K.roof, y - h, y, 0.26) });
  if (k === 0) { // an onion dome, a kalasha on it
    c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w * 1.5, y - w * 1.1, x - w * 0.24, y - w * 1.5, x, y - w * 2.3); c.bezierCurveTo(x + w * 0.24, y - w * 1.5, x + w * 1.5, y - w * 1.1, x + w, y); c.closePath(); paint(c, K.roof, {}, g(w * 2.3));
    for (const q of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(x + q * w * 1.5, y - 4); c.quadraticCurveTo(x + q * w * 1.7, y - w * 1.1, x, y - w * 2.1); c.strokeStyle = rgba(K.trim, 0.6); c.lineWidth = 3; c.stroke(); }
    c.beginPath(); c.arc(x, y - w * 2.36, w * 0.17 + 3, 0, TAU); paint(c, K.trim, {}, { width: 2.6 });
  } else if (k === 1) { // a needle spire, a crescent on it
    c.beginPath(); c.moveTo(x - w * 1.12, y); c.quadraticCurveTo(x - w * 0.36, y - w * 1.5, x, y - w * 4.2); c.quadraticCurveTo(x + w * 0.36, y - w * 1.5, x + w * 1.12, y); c.closePath(); paint(c, K.roof, {}, g(w * 4.2));
    for (const [u, v] of [[0.62, 0.8], [0.34, 1.7]]) line(c, [[x - w * u, y - w * v], [x + w * u, y - w * v]], K.trim, 4.5, {});
    c.beginPath(); c.arc(x, y - w * 4.2 - 13, 13, 0.1 * Math.PI, 0.9 * Math.PI); c.quadraticCurveTo(x, y - w * 4.2 - 4, x + 12, y - w * 4.2 - 9); c.closePath(); paint(c, '#f6f0d8', {}, { width: 2.2 });
  } else { // a flat battlement with two horns
    c.beginPath(); c.rect(x - w * 1.2, y - w * 0.42, w * 2.4, w * 0.42); paint(c, K.roof, {}, g(w * 0.4));
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.rect(x + i * w * 0.52 - w * 0.16, y - w * 0.76, w * 0.32, w * 0.36); paint(c, K.roof, {}, { width: 2.8 }); }
    for (const m of [-1, 1]) { c.beginPath(); c.moveTo(x + m * w * 0.7, y - w * 0.5); c.bezierCurveTo(x + m * w * 2.05, y - w * 0.8, x + m * w * 1.75, y - w * 2, x + m * w * 1.15, y - w * 2.5); c.bezierCurveTo(x + m * w * 1.35, y - w * 1.7, x + m * w * 1.1, y - w * 1.1, x + m * w * 0.3, y - w * 0.6); c.closePath(); paint(c, '#8a8690', {}, { width: 3 }); }
  }
}

function tower(c, k, x, y, w, h, tiers = 1) {
  const K = KINDS[k];
  for (let i = 0, yy = y, ww = w; i < tiers; i++) {
    const hh = h * (1 - i * 0.24) / (tiers === 1 ? 1 : 1.5), lean = k === 2 ? 0.86 : k === 0 ? 0.97 : 0.92;
    c.beginPath(); c.moveTo(x - ww, yy); c.lineTo(x - ww * lean, yy - hh); c.lineTo(x + ww * lean, yy - hh); c.lineTo(x + ww, yy); c.closePath();
    const g = c.createLinearGradient(x - ww, 0, x + ww, 0); g.addColorStop(0, shade(K.wall, 0.2)); g.addColorStop(0.55, K.wall); g.addColorStop(1, shade(K.wall, -0.32)); paint(c, K.wall, {}, { width: 3.4, grad: g });
    c.beginPath(); c.rect(x - ww * 1.12, yy - hh - 8, ww * 2.24, 15); paint(c, K.trim, {}, { width: 2.8 });
    if (hh > 70) windows(c, k, x, yy - hh * 0.55, ww, Math.min(46, hh * 0.3), ww > 52 ? 3 : ww > 30 ? 2 : 1);
    yy -= hh + 6; ww *= 0.76; if (i === tiers - 1) roof(c, k, x, yy, ww / 0.76 * (k === 1 ? 0.62 : 0.8));
  }
}

function rock(c, k) {
  const K = KINDS[k], r = prng(60 + k);
  if (k === 1) { // a crescent moon carries the silver city
    c.beginPath(); c.moveTo(-HALF, -30); c.bezierCurveTo(-360, 300, 360, 300, HALF, -30); c.bezierCurveTo(300, 90, -300, 90, -HALF, -30); c.closePath(); paint(c, '#dfe8ee', {}, { width: 4, grad: topLight(c, '#cfdbe6', -30, 230, 0.3) });
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.9; c.beginPath(); c.arc(Math.sin(a) * 350, 40 + Math.cos(a) * 100, 11, 0, TAU); paint(c, i % 2 ? '#8fb4d8' : '#f6f0d8', {}, { width: 2.4 }); }
    return;
  }
  const pts = [[-HALF + 10, 0]]; for (let i = 1; i < 12; i++) { const u = i / 12, d = Math.sin(u * Math.PI) ** 0.8 * DOWN * 0.86; pts.push([lerp(-HALF, HALF, u), d * (0.72 + r() * 0.36) * (k === 2 && i % 2 ? 0.66 : 1)]); } pts.push([HALF - 10, 0]);
  if (k === 2) poly(c, pts); else curve(c, pts, true, 0.3); paint(c, K.rock, {}, { width: 4, grad: topLight(c, K.rock, 0, DOWN, 0.2) });
  c.save(); c.clip(); for (let i = 0; i < 26; i++) { const x = -HALF + r() * 2 * HALF, y = 10 + r() * 250; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 34 + r() * 40, y + 26 + r() * 30); c.lineTo(x + 6, y + 60 + r() * 50); c.closePath(); c.fillStyle = rgba(i % 2 ? '#fff0d0' : '#120a10', 0.13); c.fill(); } c.restore();
  if (k === 0) for (let i = -4; i <= 4; i++) { c.save(); c.translate(i * 96, 24 + Math.abs(i) * -5); c.rotate(-i * 0.16); curve(c, [[-54, -26], [-46, 34], [0, 96], [46, 34], [54, -26]], true, 0.4); paint(c, i % 2 ? '#e88f5a' : '#f3b86a', {}, { width: 3, grad: topLight(c, '#e89a58', -26, 96, 0.24) }); c.restore(); } // petals of the lotus it stands on
  else for (const x of [-250, -80, 120, 290]) for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(x + (i % 2) * 5, 70 + i * 34, i % 2 ? 6 : 12, 19, 0, 0, TAU); c.strokeStyle = INK; c.lineWidth = 11; c.stroke(); c.strokeStyle = '#8a8690'; c.lineWidth = 6; c.stroke(); } // chains
}

function build(c, k) {
  const K = KINDS[k];
  rock(c, k);
  // the towers behind the wall, the middle ones highest
  for (const [x, w, h, n] of [[-250, 44, 210, 1], [250, 44, 210, 1], [-140, 56, 250, 2], [140, 56, 250, 2], [0, 84, 300, 3]]) tower(c, k, x, -90, w, k === 2 ? h * 0.92 : h, n);
  // the ring wall, its battlements, its gate and corner towers
  const wall = () => { c.beginPath(); c.moveTo(-HALF + 30, 20); c.lineTo(-HALF + 40, -120); c.lineTo(HALF - 40, -120); c.lineTo(HALF - 30, 20); c.quadraticCurveTo(0, 62, -HALF + 30, 20); c.closePath(); };
  wall(); paint(c, K.wall, {}, { width: 4, grad: topLight(c, K.wall, -120, 50, 0.2) });
  c.save(); wall(); c.clip(); for (let y = -96, i = 0; y < 60; y += 30, i++) { line(c, [[-HALF, y], [HALF, y]], rgba(INK, 0.3), 2.4, {}); for (let x = -HALF + (i % 2) * 28; x < HALF; x += 56) line(c, [[x, y], [x, y + 30]], rgba(INK, 0.24), 2.2, {}); } c.fillStyle = K.trim; c.fillRect(-HALF, -112, 2 * HALF, 12); c.restore();
  for (let i = 0; i < 17; i++) { const x = -HALF + 52 + i * 45.8; c.beginPath(); if (k === 2) { c.moveTo(x - 15, -118); c.lineTo(x, -162); c.lineTo(x + 15, -118); } else { c.moveTo(x - 15, -118); c.lineTo(x - 15, -140); c.quadraticCurveTo(x, -164, x + 15, -140); c.lineTo(x + 15, -118); } c.closePath(); paint(c, K.roof, {}, { width: 2.6 }); }
  for (const m of [-1, 1]) tower(c, k, m * (HALF - 34), 34, 50, 230, 1);
  c.beginPath(); c.rect(-86, -166, 172, 206); paint(c, shade(K.wall, 0.1), {}, { width: 3.6 }); c.beginPath(); c.moveTo(-54, 42); c.lineTo(-54, -70); c.quadraticCurveTo(-50, -118, 0, -140); c.quadraticCurveTo(50, -118, 54, -70); c.lineTo(54, 42); c.closePath(); paint(c, K.window, {}, { width: 4 });
  for (const x of [-27, 0, 27]) line(c, [[x, 40], [x, x ? -112 : -132]], K.trim, 5, {}); for (const y of [-80, -40, 0]) line(c, [[-52, y], [52, y]], K.trim, 5, {});
}

const cache = new Map(), RES = 1.25;
function picture(k) {
  if (!cache.has(k)) { const cv = canvas(Math.ceil(2 * (HALF + 90) * RES), Math.ceil((UP + DOWN) * RES)), c = cv.getContext('2d'); c.scale(RES, RES); c.translate(HALF + 90, UP); c.lineJoin = 'round'; build(c, k); cache.set(k, cv); }
  return cache.get(k);
}

/** A city, the middle of its wall at the origin. k: 0 gold, 1 silver, 2 iron. s: its size (1: 840 across, about 1000 high).
 * glow: its own light. burn: 0 whole .. 1 alight from wall to spire. tilt: radians it leans. */
export function skyCity(fr, c, k, s, t, { glow = 0.5, burn = 0, tilt = 0, bob = 1 } = {}) {
  const K = KINDS[k], y = drift(30 + k, t, 0.35) * 14 * s * bob;
  c.save(); c.translate(0, y); c.rotate(tilt + drift(40 + k, t, 0.25) * 0.02 * bob); c.scale(s, s);
  if (glow > 0) glowDisc(fr, c, 0, -180, 760, K.glow, 0.36 * glow);
  if (burn > 0) glowDisc(fr, c, 0, -200, 820, '#ff5a1a', 0.34 * burn);
  c.drawImage(picture(k), -(HALF + 90), -UP, 2 * (HALF + 90), UP + DOWN);
  if (burn > 0) {
    const r = prng(5 + k);
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 2 * HALF * 0.92, h = -120 - r() * 430 * (1 - Math.abs(x) / HALF), on = clamp(burn * 1.8 - r() * 0.8); if (on <= 0) continue; c.save(); c.translate(x, h + 60); flame(c, (90 + r() * 130) * on, t * 1.2, 90 + i + k * 30, {}, ['#d8481a', '#ff8a2a', '#ffd86a']); c.restore(); }
    for (let i = 0; i < 12; i++) { const u = (t * 0.45 + i / 12) % 1; c.beginPath(); c.arc((r() - 0.5) * 500 + drift(i, t, 0.6) * 80 * u, -330 - u * 640, 50 + u * 130, 0, TAU); c.fillStyle = rgba('#1c1014', 0.34 * burn * (1 - u)); c.fill(); }
  }
  c.restore();
}

/** Where the three stand on their round at angle a (turns): [x, y, size, which], the farthest first. */
export function round(a, { at: [x, y], rx, ry, s, near = 0.34 }) {
  return [0, 1, 2].map((k) => { const q = (a + k / 3) * TAU, d = Math.sin(q); return [x + Math.cos(q) * rx, y + d * ry, s * (1 + near * d), k]; }).sort((p, q) => p[2] - q[2]);
}

/** The three as one: iron below, silver on it, gold on top. join: 0 the places `from` gives them (round) .. 1 one fortress at the origin.
 * lords(k, size) draws who stands on the city's wall, its middle at the origin. */
export function threeAsOne(fr, c, s, t, { join = 1, from = [], burn = 0, glow = 0.6, tilt = 0, lords = null } = {}) {
  const home = [[0, -560, 0.62], [0, -270, 0.8], [0, 0, 1]], start = Object.fromEntries(from.map(([x, y, q, k]) => [k, [x, y, q]]));
  c.save(); c.rotate(tilt);
  for (const k of [2, 1, 0]) { const [hx, hy, hs] = home[k], [x, y, q] = start[k] ?? [hx * s, hy * s, hs * s]; c.save(); c.translate(lerp(x, hx * s, join), lerp(y, hy * s, join)); skyCity(fr, c, k, lerp(q, hs * s, join), t, { burn, glow, bob: 1 - join }); lords?.(k, lerp(q, hs * s, join)); c.restore(); }
  c.restore();
}
