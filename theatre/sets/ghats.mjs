// The ghats of Kashi seen from the river on the night of Kartik's full moon: steps going up out of the water to
// temples and river houses, every step a row of clay lamps, their light and the moon's on the Ganga.
import { W, H } from '../core/frame.mjs';
import { prng, drift, clamp, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { flame, diya } from '../props/lamps.mjs';
import { nagaraTemple } from '../props/temple.mjs';
import { moonDisc } from '../props/moon.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars } from './pillar.mjs';

const U = H / 1920, MUTE = { emissive() {}, appear() {} };
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const STEPS = 11, RISE = 27 * U, TOP = STEPS * RISE;

function house(c, x, y, w, h, col, r) {
  c.beginPath(); c.rect(x, y - h, w, h + 6); c.fillStyle = fall(c, y - h, y, [[0, shade(col, 0.1)], [1, shade(col, -0.24)]]); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  c.fillStyle = shade(col, 0.22); c.fillRect(x - 8 * U, y - h - 12 * U, w + 16 * U, 14 * U); c.strokeRect(x - 8 * U, y - h - 12 * U, w + 16 * U, 14 * U);
  for (let i = 0; i <= w / (26 * U); i++) { c.beginPath(); c.arc(x + i * 26 * U, y - h - 14 * U, 9 * U, Math.PI, TAU); c.fillStyle = shade(col, 0.16); c.fill(); c.stroke(); }
  const n = Math.max(2, Math.floor(w / (58 * U)));
  for (let row = 0; row < Math.floor(h / (96 * U)); row++) for (let k = 0; k < n; k++) {
    const q = x + (k + 0.5) * w / n, yy = y - h + (62 + row * 92) * U, a = 15 * U, on = r() < 0.62;
    c.beginPath(); c.moveTo(q - a, yy + 26 * U); c.lineTo(q - a, yy - 8 * U); c.quadraticCurveTo(q, yy - 40 * U, q + a, yy - 8 * U); c.lineTo(q + a, yy + 26 * U); c.closePath(); c.fillStyle = on ? '#ffc264' : '#241a34'; c.fill(); c.lineWidth = 2.4; c.stroke(); if (on) glowAt(c, q, yy, 70 * U, '#ffb050', 0.3);
  }
}

function town(c, y) {
  const r = prng(23), top = y - TOP, cols = ['#a8705a', '#c08a5c', '#8a5a62', '#b27a4a'];
  for (let x = -PAD; x < W + PAD;) { const w = (130 + r() * 130) * U, h = (190 + r() * 260) * U; house(c, x, top + 6 * U, w, h, cols[Math.floor(r() * 4)], r); x += w + (6 + r() * 16) * U; }
  for (const [x, s] of [[W * 0.14, 0.62], [W * 0.62, 0.86], [W * 1.08, 0.6], [-W * 0.18, 0.5]]) nagaraTemple(MUTE, c, x, top + 4 * U, s * U, { t: 2, lit: 0.9, stone: '#c98a58' });
  for (let k = 0; k < STEPS; k++) { // the steps, each brighter on its tread
    const yy = top + k * RISE; c.fillStyle = tint('#a87a5c', '#5e4450', k / STEPS); c.fillRect(-PAD, yy, LW, RISE + 1); c.fillStyle = rgba('#ffd9a0', 0.42); c.fillRect(-PAD, yy, LW, 6 * U); c.fillStyle = rgba(INK, 0.5); c.fillRect(-PAD, yy + RISE - 3 * U, LW, 3 * U);
  }
  for (const x of [W * -0.1, W * 0.4, W * 0.92]) { // round bastions standing out into the river
    c.beginPath(); c.moveTo(x - 58 * U, y + 10 * U); c.lineTo(x - 50 * U, top + 60 * U); c.lineTo(x + 50 * U, top + 60 * U); c.lineTo(x + 58 * U, y + 10 * U); c.closePath(); const g = c.createLinearGradient(x - 58 * U, 0, x + 58 * U, 0); g.addColorStop(0, '#6a4a50'); g.addColorStop(0.4, '#c08a64'); g.addColorStop(1, '#4a3444'); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke();
    c.beginPath(); c.ellipse(x, top + 60 * U, 54 * U, 11 * U, 0, 0, TAU); c.fillStyle = '#d8a474'; c.fill(); c.stroke();
  }
}

function river(c, y) {
  c.fillStyle = fall(c, y, y + 760 * U, [[0, '#6a4a54'], [0.14, '#2c3458'], [0.6, '#121c40'], [1, '#080d24']]); c.fillRect(-PAD, y, LW, H + PAD - y);
  const r = prng(41); for (let i = 0; i < 170; i++) { const q = r() ** 1.2, yy = y + (6 + q * 700) * U, w = (24 + q * 150) * U * (0.6 + r()), x = -PAD + r() * LW; c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x, yy - (2 + q * 9) * U, x + w, yy); c.quadraticCurveTo(x, yy + (2 + q * 7) * U, x - w, yy); c.fillStyle = i % 3 ? rgba('#8fa4d8', 0.12) : 'rgba(4,6,20,0.34)'; c.fill(); }
}

/** water: where the river meets the lowest step. moon: where it hangs, r its size. lit: 0..1, how many of the lamps are burning (from the
 * middle outward). afloat: 0..1, the lamps that go down the river. step: how high a near step of stone lies to stand on, or null. */
export function ghats(fr, t, { water = H * 0.6, moon = [W * 0.3, H * 0.13], r = 96, lit = 1, afloat = 1, step = null } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, top = water - TOP;
  lay(fr, 0.06, painted('ghats sky', (p) => { p.fillStyle = fall(p, -PAD, water, [[0, '#060a20'], [0.5, '#16245a'], [0.85, '#4a4678'], [1, '#a86a6a']]); p.fillRect(-PAD, -PAD, LW, LH); stars(p, 300, 77, H * 0.42); }));
  view(c, fr.cam, 0.06); glowAt(c, ...moon, 620 * U, '#ffe6b0', 0.4); c.save(); c.translate(...moon); moonDisc(fr, c, r * U, 0.5, { beads: false, id: null }); c.restore();
  lay(fr, 0.42, painted(`ghats town ${water}`, (p) => town(p, water))); view(c, fr.cam, 0.42);
  const q = prng(90);
  for (let k = 0; k < STEPS; k += 2) for (let i = 0; i < 40; i++) { // rows of lamps, each a flame and its light on the stone
    const x = -PAD + (i + 0.5 + (k % 4) * 0.12) * LW / 40 + (q() - 0.5) * 12 * U, late = Math.abs(x - W * 0.5) / (W * 0.8) * 0.7 + q() * 0.3, on = clamp((lit - late * 0.9) * 8), yy = top + k * RISE + 4 * U; if (on <= 0) continue;
    c.beginPath(); c.ellipse(x, yy, 9 * U, 4 * U, 0, 0, TAU); c.fillStyle = '#8a4428'; c.fill(); c.save(); c.translate(x, yy - 2 * U); c.globalAlpha *= on; flame(c, (11 + k * 0.7) * U, t, 200 + (i * 7 + k) % 23); c.restore();
    if (i % 2 === (k / 2) % 2) glowDisc(fr, c, x, yy - 6 * U, 44 * U, '#ffb850', 0.55 * on);
  }
  glowDisc(fr, c, W * 0.5, top + TOP * 0.5, 760 * U, '#ff9a40', 0.3 * lit);
  lay(fr, 0.5, painted(`ghats river ${water}`, (p) => river(p, water))); view(c, fr.cam, 0.5);
  for (let i = 0; i < 54; i++) { // their light drawn down into the water
    const x = -200 + i * (W + 400) / 54, on = clamp((lit - Math.abs(x - W * 0.5) / (W * 0.8) * 0.8) * 5); if (on <= 0) continue; const L = (90 + (i * 37) % 170) * U;
    for (let k = 0; k < 6; k++) { const u = k / 5, w = (5 + u * 11) * U * (0.6 + 0.4 * Math.sin(t * 2.6 + i + k * 1.7)); c.beginPath(); c.ellipse(x + drift(i + k, t, 0.8) * 7 * U, water + (10 + u * L), w, 3.4 * U, 0, 0, TAU); c.fillStyle = rgba('#ffb458', 0.55 * (1 - u) * on); c.fill(); }
  }
  for (let k = 0; k < 20; k++) { const u = k / 19, y = water + (8 + u * u * 560) * U, w = (16 + u * 110) * U * (0.7 + 0.3 * Math.sin(t * 1.7 + k * 2)); c.beginPath(); c.ellipse(moon[0] + drift(k, t, 0.6) * (8 + u * 40) * U, y, w, (2 + u * 6) * U, 0, 0, TAU); c.fillStyle = rgba('#fff0cc', 0.4 * (1 - 0.6 * u)); c.fill(); }
  view(c, fr.cam, 0.8);
  if (afloat > 0) { const p = prng(12); for (let i = 0; i < 26; i++) { const u = p() ** 0.8, s = (9 + u * 24) * U, span = W + 500, x = ((p() * span + t * (9 + u * 26) * U) % span) - 250, y = water + (60 + u * 640) * U + Math.sin(t * 1.3 + i) * 4; if (step != null && y > step - 60 * U) continue; if (i / 26 > afloat) continue; c.beginPath(); c.ellipse(x, y + s * 0.3, s * 1.7, s * 0.5, 0, 0, TAU); c.fillStyle = '#3f6a34'; c.fill(); diya(fr, c, x, y, s, t, 300 + i); c.beginPath(); c.ellipse(x + s, y + s * 1.3, s * 1.1, s * 0.3, 0, 0, TAU); c.fillStyle = 'rgba(255,180,90,0.35)'; c.fill(); } }
  if (step != null) lay(fr, 1, painted(`ghats step ${step}`, (p) => {
    for (const [d, h, col] of [[-66, 66, '#a87a5e'], [0, 620, '#8a604e']]) { p.fillStyle = fall(p, step + d * U, step + (d + h) * U, [[0, shade(col, 0.2)], [0.08, col], [1, shade(col, -0.6)]]); p.fillRect(-PAD, step + d * U, LW, h * U + PAD); p.strokeStyle = INK; p.lineWidth = 4; p.strokeRect(-PAD, step + d * U, LW, 900); }
    const s = prng(4); for (let i = 0; i < 26; i++) { const x = -PAD + s() * LW, y = step + (16 + s() * 300) * U; p.beginPath(); p.moveTo(x, y); p.lineTo(x + 60 * U, y + 7 * U); p.lineTo(x + 100 * U, y - 4 * U); p.strokeStyle = rgba(INK, 0.35); p.lineWidth = 3; p.stroke(); }
  }));
  view(c, fr.cam, 1); moonlight(fr, moon, { rim: '#ffe6b8', shade: [16, 14, 44], warm: 0.2 });
}
