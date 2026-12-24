// Open country under the moon: ploughed rows running to low hills, a great tree on one side. As it withers the
// green goes to straw, the leaves come off the tree and the earth cracks.
import { W, H } from '../core/frame.mjs';
import { prng, drift, clamp, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { leafHeart } from '../props/flora.mjs';
import { moonDisc, litOf } from '../props/moon.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { nightSky, moonOver } from './nightsea.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

function hills(c, y, dry) {
  for (const [dy, col, amp, seed] of [[-60, '#2c5560', 74, 1], [10, '#2a4e40', 52, 4]]) {
    const k = dry ? tint(col, '#6a5236', 0.75) : col;
    c.beginPath(); c.moveTo(-PAD, H + PAD); for (let x = -PAD; x <= W + PAD; x += 24) c.lineTo(x, y + dy * U - (Math.sin(x / (230 * U) + seed) * amp + Math.sin(x / (90 * U) + seed * 3) * amp * 0.24) * U); c.lineTo(W + PAD, H + PAD); c.closePath(); c.fillStyle = k; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    const r = prng(seed); for (let i = 0; i < 40 * MANY; i++) { const x = -PAD + r() * LW, s = (13 + r() * 20) * U, yy = y + dy * U - (Math.sin(x / (230 * U) + seed) * amp) * U + (6 + r() * 34) * U; c.beginPath(); c.arc(x, yy, s, Math.PI, 0); c.fillStyle = shade(k, dry ? -0.12 : 0.1); c.fill(); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2; c.stroke(); }
  }
}

function tree(c, x, y, h, dry) {
  c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineCap = 'round'; const r = prng(12), tips = [];
  const limb = (x0, y0, a, len, w, d) => { const x1 = x0 + Math.sin(a) * len, y1 = y0 - Math.cos(a) * len; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * len * 0.3, (y0 + y1) / 2, x1, y1); c.strokeStyle = INK; c.lineWidth = w + 6 * U; c.stroke(); c.strokeStyle = dry ? '#6a5444' : '#4e3a30'; c.lineWidth = w; c.stroke(); if (d > 0) for (const q of [-0.62, 0.05, 0.6]) limb(x1, y1, a + q + (r() - 0.5) * 0.3, len * (0.62 + r() * 0.16), w * 0.58, d - 1); else tips.push([x1, y1]); };
  limb(0, 0, 0.04, h * 0.34, 44 * U, 3);
  for (const [tx, ty] of tips) for (let k = 0; k < (dry ? 1 : 11); k++) { if (dry && r() < 0.72) continue; c.save(); c.translate(tx + (r() - 0.5) * h * 0.2, ty + (r() - 0.5) * h * 0.17); c.rotate((r() - 0.5) * 1.6); const d = r(); leafHeart(c, (20 + r() * 16) * U, dry ? '#9a7a42' : tint(shade('#3c7048', d * 0.3 - 0.16), '#e8e0a0', d * d * 0.35), {}); c.restore(); }
  c.restore();
}

/** One plant of the crop: green and upright, or bent, brown and curled. */
export function sprout(c, h, wilt, t, seed) {
  const r = prng(seed), lean = (r() - 0.5) * 0.24 + drift(seed, t, 0.5) * 0.06 * (1 - wilt), bend = lean + wilt * 1.5 * (r() < 0.5 ? -1 : 1), top = h * (1 - 0.34 * wilt), col = tint(shade('#5c9a4a', r() * 0.16 - 0.08), '#a88848', clamp(wilt * 1.15));
  const P = (u) => [Math.sin(bend * u * u) * top * u, -Math.cos(bend * u * 0.8) * top * u];
  c.beginPath(); c.moveTo(0, 0); for (let i = 1; i <= 8; i++) c.lineTo(...P(i / 8)); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = h * 0.075; c.stroke(); c.strokeStyle = shade(col, -0.2); c.lineWidth = h * 0.045; c.stroke();
  for (let k = 0; k < 6; k++) {
    const u = 0.26 + k * 0.14, s = k % 2 ? 1 : -1, [x, y] = P(u), w = h * (0.34 - k * 0.032) * (1 - 0.3 * wilt);
    c.save(); c.translate(x, y); c.rotate(s * (0.95 + wilt * 1.35) + bend * u * 0.6); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * 0.3, -w * 0.55, 0, -w); c.quadraticCurveTo(-w * (0.3 - 0.2 * wilt), -w * 0.5, 0, 0); c.closePath(); c.fillStyle = shade(col, k * 0.03); c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(1.4, h * 0.014); c.stroke(); c.beginPath(); c.moveTo(0, -w * 0.08); c.lineTo(0, -w * 0.8); c.strokeStyle = rgba(INK, 0.4); c.lineWidth = Math.max(1, h * 0.008); c.stroke(); c.restore();
  }
  const [x, y] = P(1); if (wilt < 0.8) { c.beginPath(); c.arc(x, y, h * 0.052 * (1 - wilt), 0, TAU); c.fillStyle = '#f0dc8a'; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(1.2, h * 0.012); c.stroke(); }
}

function earth(c, ground, dry) {
  const top = ground - 250 * U; c.beginPath(); c.moveTo(-PAD, H + PAD); for (let x = -PAD; x <= W + PAD; x += 30) c.lineTo(x, top + Math.sin(x / (300 * U)) * 12 * U); c.lineTo(W + PAD, H + PAD); c.closePath();
  c.fillStyle = fall(c, top, H + 60 * U, dry ? [[0, '#a08058'], [0.35, '#7c5a40'], [1, '#2c1c22']] : [[0, '#5c7a4e'], [0.35, '#41563c'], [1, '#161e24']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke();
  const r = prng(61);
  for (let k = -14; k <= 14; k++) { c.beginPath(); c.moveTo(W / 2 + k * 62 * U, top + 10 * U); c.quadraticCurveTo(W / 2 + k * 130 * U, ground + 60 * U, W / 2 + k * 300 * U, H + PAD); c.strokeStyle = dry ? 'rgba(48,26,24,0.4)' : 'rgba(14,26,22,0.5)'; c.lineWidth = 13 * U; c.stroke(); }
  if (dry) for (let i = 0; i < 60 * MANY; i++) { let x = -PAD + r() * LW, y = top + (30 + r() ** 0.8 * 620) * U; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 5; q++) { x += (r() - 0.5) * 110 * U; y += (r() - 0.35) * 34 * U; c.lineTo(x, y); } c.strokeStyle = 'rgba(30,12,16,0.72)'; c.lineWidth = (2 + r() * 4) * U; c.stroke(); }
  for (let row = 0; row < 6; row++) { const s = 46 + row * 26, y = top + (24 + row * row * 9 + row * 26) * U; for (let i = 0; i < (30 - row * 3) * MANY; i++) { if (dry && r() < 0.35) continue; c.save(); c.translate(-PAD + (i + 0.5 + (r() - 0.5) * 0.5) * LW / ((30 - row * 3) * MANY), y); sprout(c, s * U, dry ? 0.75 + r() * 0.25 : 0, 0, row * 50 + i); c.restore(); } }
}

/** The fields. ground: where one stands. wilt: 0 green, 1 dead. phase, moon, r: the moon over them. side: where the tree is. */
export function farmland(fr, t, { ground = H * 0.76, wilt = 0, phase = 0.5, moon = [W * 0.3, H * 0.2], r = 120, light = litOf(phase), side = 1 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, y = ground - 290 * U, k = clamp(wilt), tx = side > 0 ? W * 0.86 : W * 0.14;
  const both = (depth, name, draw, dx = 0) => { if (k < 1) lay(fr, depth, painted(`${name} green`, (p) => draw(p, false)), dx); if (k > 0) { c.save(); c.globalAlpha = k; lay(fr, depth, painted(`${name} dry`, (p) => draw(p, true)), dx); c.restore(); } };
  lay(fr, 0.06, painted('sea sky', (p) => nightSky(p)));
  view(c, fr.cam, 0.06); if (light > 0.02) glowAt(c, ...moon, 900 * U, '#ffe0a0', 0.36 * light); c.save(); c.translate(...moon); moonDisc(fr, c, r * U, phase); c.restore();
  both(0.3, `farm hills ${y}`, (p, dry) => { hills(p, y, dry); tree(p, tx, y + 90 * U, 760 * U, dry); });
  both(1, `farm earth ${ground}`, (p, dry) => earth(p, ground, dry));
  if (k > 0.05) { const q = prng(5); for (let i = 0; i < 26 * k; i++) { const s = 3 + q() * 3, u = (t * 0.16 * (0.6 + q()) + q()) % 1, x = tx - side * (u * 900 - 160) * U + Math.sin(t * 2 + i) * 30, yy = y + (-520 + q() * 260 + u * 760) * U; c.save(); c.translate(x, yy); c.rotate(t * (1 + q()) + i); leafHeart(c, (15 + s * 2) * U, '#a8823e', {}); c.restore(); } }
  moonOver(fr, moon, light);
}
