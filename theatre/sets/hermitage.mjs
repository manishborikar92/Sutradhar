// A sage's hermitage on the bank of a sacred river (Mahabharata, Vana Parva 100: across the Saraswati, thick
// with trees and creepers): early sun through old broad trees, creepers hanging in flower, a hut of leaves,
// and the river going by behind it. Every part stands at its own depth, as in the forest.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK, paint, curve } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { leafHeart } from '../props/flora.mjs';
import { rock } from '../props/atmosphere.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

/** The hours it is seen at: the sky from the top down, the far trees, the ground, the sun, what the light does to a figure. */
const HOURS = {
  morning: { sky: ['#5f9aa0', '#a8c8a4', '#f3dc9c', '#f7c987'], hill: '#7fa48a', far: '#6b9a5c', near: '#3f6b3c', earth: ['#a98a4e', '#7d6a3a', '#2f2a18'], water: ['#dfe6c4', '#7fb0a8', '#3f7a80'], sun: '#fff0b8', rim: '#ffeab0', shade: [30, 40, 34], warm: 0.2 },
  evening: { sky: ['#1d2a4e', '#4a4a78', '#b8728a', '#f0a878'], hill: '#4c5478', far: '#3c5560', near: '#223a3c', earth: ['#6a5a50', '#463e40', '#17161c'], water: ['#f0b890', '#7a6a90', '#2c3558'], sun: '#ffd6a0', rim: '#ffd2a0', shade: [18, 18, 44], warm: 0.34 },
  night: { sky: ['#070c22', '#14224c', '#2c4474', '#5a7098'], hill: '#1c2a4a', far: '#1f3d50', near: '#122834', earth: ['#3e4458', '#262a40', '#0a0d1a'], water: ['#a8bce0', '#3c5484', '#141f42'], sun: '#e8eeff', rim: '#cfdcff', shade: [10, 14, 44], warm: 0.1 },
  dawn: { sky: ['#27406e', '#7a86b0', '#f0b0a0', '#ffe2a8'], hill: '#6e7a9c', far: '#5c8078', near: '#345450', earth: ['#a08a6e', '#6a5c58', '#25202c'], water: ['#ffe0b8', '#a898a8', '#4a6286'], sun: '#fff0c0', rim: '#ffe6b8', shade: [40, 32, 66], warm: 0.2 },
};

function sky(c, P, [sx, sy]) {
  c.fillStyle = fall(c, 0, H * 0.7, P.sky.map((s, i) => [i / (P.sky.length - 1), s])); c.fillRect(-PAD, -PAD, LW, LH);
  glowAt(c, sx, sy, 860 * U, P.sun, 0.7);
  c.beginPath(); c.arc(sx, sy, 92 * U, 0, TAU); c.fillStyle = P.sun; c.fill(); c.strokeStyle = rgba('#8a5a2a', 0.5); c.lineWidth = 3; c.stroke();
  for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; c.beginPath(); c.arc(sx + Math.cos(a) * 112 * U, sy + Math.sin(a) * 112 * U, 3.4 * U, 0, TAU); c.fillStyle = rgba(P.sun, 0.8); c.fill(); }
}

function hills(c, P, base) {
  for (const [y, h, k, seed] of [[base - 40 * U, 250 * U, 0.16, 4], [base, 150 * U, 0, 9]]) {
    const r = prng(seed), n = Math.round(7 * MANY); c.beginPath(); c.moveTo(-PAD, base + 60 * U);
    for (let i = 0, x = -PAD; i < n; i++) { const w = LW / n; c.quadraticCurveTo(x + w / 2, y - h * (0.7 + r() * 0.9), x + w, y - h * 0.2 * r()); x += w; }
    c.lineTo(W + PAD, base + 60 * U); c.closePath(); c.fillStyle = fall(c, y - h, base + 40 * U, [[0, shade(P.hill, k)], [1, tint(P.hill, P.sky[2], 0.55)]]); c.fill(); c.strokeStyle = rgba(INK, 0.35); c.lineWidth = 2.4; c.stroke();
  }
}

/** A round-headed tree: heaps of leaf over a forked trunk. */
function roundTree(c, x, y, h, color, light, seed) {
  const r = prng(seed), w = h * 0.36;
  c.save(); c.translate(x, y); c.strokeStyle = shade('#5a4028', -0.1); c.lineCap = 'round';
  for (const [dx, k] of [[0, 1], [-0.5, 0.62], [0.5, 0.58]]) { c.lineWidth = h * 0.05 * k; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(dx * w * 0.1, -h * 0.35, dx * w, -h * 0.62); c.stroke(); }
  const heap = Array.from({ length: 15 }, () => { const a = r() * TAU, d = Math.sqrt(r()); return [Math.cos(a) * d * w * 0.95, -h * 0.72 + Math.sin(a) * d * h * 0.2, h * (0.1 + r() * 0.07)]; }).sort((a, b) => a[1] - b[1]);
  for (const [px, py, q] of heap) {
    c.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, z = q * (i % 2 ? 0.93 : 1.05); c.lineTo(px + Math.cos(a) * z, py + Math.sin(a) * z * 0.9); } c.closePath();
    c.fillStyle = fall(c, py - q, py + q, [[0, tint(color, light, 0.3)], [1, shade(color, -0.24)]]); c.fill(); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2; c.stroke();
    for (let k = 0; k < 5; k++) { const a = r() * TAU, d = r() * q * 0.7; c.beginPath(); c.ellipse(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.8, q * 0.11, q * 0.05, a, 0, TAU); c.fillStyle = rgba(light, 0.35); c.fill(); }
  }
  c.restore();
}

function farBank(c, P, y) {
  const r = prng(12), n = Math.round(9 * MANY);
  for (let i = 0; i < n; i++) roundTree(c, -PAD + (i + 0.2 + r() * 0.6) * LW / n, y + r() * 12 * U, (250 + r() * 170) * U, shade(P.far, r() * 0.16 - 0.08), P.sun, 40 + i);
  c.fillStyle = tint(P.earth[0], P.far, 0.5); c.fillRect(-PAD, y - 4 * U, LW, 26 * U); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2.4; c.strokeRect(-PAD, y - 4 * U, LW, 26 * U);
  c.fillStyle = fall(c, y + 20 * U, y + 330 * U, P.water.map((s, i) => [i / 2, s])); c.fillRect(-PAD, y + 20 * U, LW, 500 * U);
  for (let i = 0; i < 80 * MANY; i++) {
    const q = r() ** 1.3, yy = y + (28 + q * 280) * U, w = (24 + q * 110) * (0.5 + r()) * U, x = -PAD + r() * LW;
    c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x, yy - 7 * (0.4 + q), x + w, yy); c.strokeStyle = rgba(i % 3 ? '#fff8dc' : '#24464e', 0.36); c.lineWidth = 1.4 + q * 2; c.stroke();
  }
}

/** An old trunk at x with its roots spread, going up out of the picture, and creepers wound round it. */
function trunk(c, x, y, w, P, seed) {
  const r = prng(seed), bark = tint('#6e4c2e', P.near, 0.18);
  curve(c, [[x - w * 1.7, y + 16 * U], [x - w * 0.62, y - 90 * U], [x - w * 0.5, y - 700 * U], [x - w * 0.72, -PAD], [x + w * 0.72, -PAD], [x + w * 0.46, y - 640 * U], [x + w * 0.62, y - 110 * U], [x + w * 1.8, y + 14 * U], [x + w * 0.5, y - 14 * U], [x, y + 22 * U], [x - w * 0.6, y - 10 * U]], true, 0.24);
  c.save(); const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, shade(bark, -0.3)); g.addColorStop(0.6, bark); g.addColorStop(1, tint(bark, P.sun, 0.35)); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.clip();
  for (let i = 0; i < 26; i++) { const px = x + (r() - 0.5) * w * 1.6, a = r() * y; c.beginPath(); c.moveTo(px, a); c.quadraticCurveTo(px + (r() - 0.5) * 30 * U, a + 90 * U, px + (r() - 0.5) * 20 * U, a + (120 + r() * 190) * U); c.strokeStyle = rgba(INK, 0.32); c.lineWidth = 2 + r() * 2; c.stroke(); }
  c.restore();
  for (let k = 0; k < 2; k++) { // the creepers
    const at = (u) => [x + Math.sin(u * 9 + k * 3) * w * 0.62, y - u * (y + 60)];
    c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo(...at(i / 60)); c.strokeStyle = INK; c.lineWidth = 9 * U; c.stroke(); c.strokeStyle = shade(P.near, 0.12); c.lineWidth = 5.5 * U; c.stroke();
    for (let i = 0; i < 44; i++) { const [px, py] = at((i + r()) / 44); c.save(); c.translate(px, py); c.rotate((r() - 0.5) * 2.4); leafHeart(c, (20 + r() * 20) * U, tint(shade(P.far, r() * 0.3 - 0.2), P.sun, r() * 0.3), {}); c.restore(); }
  }
}

/** The hut of leaves: a thatch on bent poles, its door dark, a strip of cloth drying beside it. */
function hut(c, x, y, s, P) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.roundRect(-190, -300, 380, 304, 8); paint(c, tint('#b98a52', P.sky[2], 0.12), {}, { width: 4, grad: fall(c, -300, 0, [[0, '#8a6236'], [1, '#c39a5e']]) });
  for (let k = -9; k <= 9; k++) { c.beginPath(); c.moveTo(k * 20, -300); c.lineTo(k * 20 + 3, 0); c.strokeStyle = rgba(INK, 0.28); c.lineWidth = 2; c.stroke(); }
  c.beginPath(); c.moveTo(-60, 4); c.lineTo(-60, -170); c.quadraticCurveTo(0, -250, 60, -170); c.lineTo(60, 4); c.closePath(); paint(c, '#2c1c12', {}, { width: 4 });
  const r = prng(6);
  for (let row = 0; row < 6; row++) { // the thatch, laid in rows from the eaves up
    const u = row / 5, y0 = -262 - u * 230, w = 268 - u * 214;
    c.beginPath(); c.moveTo(-w, y0); for (let i = 0; i <= 26; i++) c.lineTo(-w + i / 26 * w * 2, y0 + (i % 2 ? 26 : 4) + r() * 10); c.lineTo(w * 0.82, y0 - 64); c.lineTo(-w * 0.82, y0 - 64); c.closePath();
    c.fillStyle = fall(c, y0 - 64, y0 + 30, [[0, tint('#d8b066', P.sun, 0.3)], [1, '#94682f']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    for (let i = 0; i < 18 - row * 2; i++) { const px = (r() * 2 - 1) * w * 0.9; c.beginPath(); c.moveTo(px * 0.9, y0 - 52); c.lineTo(px, y0 + 14); c.strokeStyle = rgba(INK, 0.3); c.lineWidth = 1.8; c.stroke(); }
  }
  c.restore();
}

function floor(c, P, ground, seed) {
  c.beginPath(); c.moveTo(-PAD, H + PAD); c.lineTo(-PAD, ground - 40 * U); c.quadraticCurveTo(W * 0.3, ground - 92 * U, W * 0.62, ground - 58 * U); c.quadraticCurveTo(W * 0.9, ground - 34 * U, W + PAD, ground - 70 * U); c.lineTo(W + PAD, H + PAD); c.closePath();
  c.fillStyle = fall(c, ground - 90 * U, H + 90 * U, [[0, P.earth[0]], [0.4, P.earth[1]], [1, P.earth[2]]]); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  c.save(); c.translate(W * 0.5, ground + 50 * U); c.scale(1, 0.28); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 640 * U, P.sun, 0.35); c.restore();
  const r = prng(seed);
  for (let i = 0; i < 230 * MANY; i++) {
    const v = r(), y = ground + (-54 + v ** 0.85 * 460) * U, x = -PAD + r() * LW, s = (0.5 + ((y - ground) / U + 60) / 430) * U, q = r();
    c.save(); c.translate(x, y);
    if (q < 0.6) { c.lineCap = 'round'; c.lineWidth = 3 * s; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo((k - 3) * 4 * s, 0); c.quadraticCurveTo((k - 3) * 6 * s, -16 * s, (k - 3) * (9 + r() * 5) * s, -(24 + r() * 28) * s); c.strokeStyle = tint(shade(P.far, r() * 0.3 - 0.22), P.sun, 0.18 * r()); c.stroke(); } }
    else if (q < 0.8) { c.rotate(r() * 6); leafHeart(c, 16 * s + 6 * U, ['#c98a3a', '#8a9a44', '#b5642e'][i % 3], {}); }
    else if (q < 0.88) rock(c, (26 + r() * 40) * s, (13 + r() * 18) * s, i, tint('#8a8068', P.sun, 0.15));
    else for (let k = 0; k < 5; k++) { const a = k * TAU / 5; c.beginPath(); c.ellipse(Math.cos(a) * 7 * s, -20 * s + Math.sin(a) * 7 * s, 6 * s, 4.2 * s, a, 0, TAU); c.fillStyle = i % 2 ? '#fbf4e2' : '#e88fa2'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); }
    c.restore();
  }
}

/**
 * The hermitage. ground: where the floor lies. sun: where the light comes from. trees: [[x, width], ...] the old
 * trunks near by. home: where the hut stands, [x, size], or null when it is out of the picture. hour: morning | evening | night | dawn.
 */
export function hermitage(fr, t, { ground = H * 0.77, sun = [W * 0.66, H * 0.27], trees = [[W * 0.06, 74]], home = [W * 0.8, 0.8], hour = 'morning' } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const P = HOURS[hour], bank = ground - 360 * U, key = `hermitage ${hour}`;
  lay(fr, 0.06, painted(`${key} sky ${sun}`, (c) => sky(c, P, sun)));
  lay(fr, 0.18, painted(`${key} hills ${bank}`, (c) => hills(c, P, bank)));
  lay(fr, 0.42, painted(`${key} river ${bank}`, (c) => farBank(c, P, bank)));
  const c = fr.ctx; view(c, fr.cam, 0.42); // the light goes by on the water
  for (let k = 0; k < 12; k++) { const y = bank + (34 + k * k * 1.7) * U, w = (26 + k * 9) * U * (0.7 + 0.3 * Math.sin(t * 1.6 + k * 2)); c.fillStyle = rgba(P.sun, 0.5 * (1 - k / 14)); c.beginPath(); c.ellipse(sun[0] + drift(k, t, 0.6) * 18, y, w, 3 * U, 0, 0, TAU); c.fill(); }
  view(c, fr.cam, 1);
  lay(fr, 0.86, painted(`${key} trees ${ground} ${JSON.stringify(trees)} ${home}`, (p) => { if (home) hut(p, home[0], ground - 52 * U, home[1] * U, P); for (const [x, w] of trees) trunk(p, x, ground - 34 * U, w * U, P, Math.round(x) + 7); }));
  lay(fr, 1, painted(`${key} floor ${ground}`, (p) => floor(p, P, ground, 83)));
  moonlight(fr, sun, { rim: P.rim, shade: P.shade, warm: P.warm });
}

/** Creepers in flower hanging from above, swaying. Drawn after the puppets, or before them with `depth` under 1. */
export function creepers(fr, t, { hour = 'morning', n = 11, seed = 21, long = 1, depth = 1.12 } = {}) {
  const c = fr.ctx, P = HOURS[hour], r = prng(seed); view(c, fr.cam, depth);
  for (let i = 0; i < Math.round(n * W / (1080 * U)); i++) {
    const x = (r() * 1.24 - 0.12) * W, side = Math.abs(x - W / 2) / (W / 2), L = (130 + 430 * side ** 1.5 + r() * 130) * U * long, sway = drift(seed + i, t, 0.35) * 0.05;
    c.save(); c.translate(x, -70 * U); c.rotate(sway); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(18 * U * Math.sin(i), L * 0.5, 0, L); c.strokeStyle = INK; c.lineWidth = 6 * U; c.stroke(); c.strokeStyle = shade(P.near, 0.1); c.lineWidth = 3.4 * U; c.stroke();
    for (let y = 40 * U, k = 0; y < L; y += 30 * U, k++) { c.save(); c.translate(18 * U * Math.sin(i) * 0.7 * Math.sin(y / L * Math.PI), y); c.rotate((k % 2 ? -1 : 1) * (0.8 + r() * 0.4)); leafHeart(c, (26 + r() * 14) * U, tint(shade(P.near, r() * 0.35 - 0.05), P.sun, r() * 0.25), {}); c.restore(); }
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5; c.beginPath(); c.ellipse(Math.cos(a) * 11 * U, L + Math.sin(a) * 11 * U, 10 * U, 7 * U, a, 0, TAU); c.fillStyle = i % 2 ? '#fbf0d8' : '#e98aa0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); }
    c.restore();
  }
  view(c, fr.cam, 1);
}
