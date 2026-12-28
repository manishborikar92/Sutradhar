// The sky on the way to the sun: blue above the clouds at first, then fire from edge to edge as the sun fills it.
// The sun is cut as a painter would: a gold disc, rings of flame round it, its light in long shafts.
import { W, H } from '../core/frame.mjs';
import { prng, drift, clamp, lerp, rgba, shade, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { godRays } from '../props/atmosphere.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { clouds } from './pillar.mjs';

const U = H / 1920;
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

/** The sun at the origin, r across its half: rings of flame that turn against each other. fierce: 0 mild .. 1 raging. */
export function blazingSun(fr, c, r, t, { fierce = 0.5, glow = 1 } = {}) {
  glowDisc(fr, c, 0, 0, r * 2.4, '#ff9a30', 0.42 * glow);
  for (const [R, n, w, col, sp] of [[1.5, 28, 0.17, '#c8341a', 0.035], [1.34, 24, 0.17, '#ee6a1c', -0.05], [1.18, 20, 0.17, '#ffa62e', 0.07]]) {
    c.beginPath();
    for (let i = 0; i < n; i++) { // each tongue a curl, longer and shorter as it burns
      const a = (i / n) * TAU + t * sp, b = ((i + 1) / n) * TAU + t * sp, m = (a + b) / 2, len = 1 + (R - 1) * (0.62 + 0.38 * Math.sin(i * 2.4 + t * (1.6 + fierce * 2.2)) + 0.34 * fierce);
      const p = (q, k) => [Math.cos(q) * r * k, Math.sin(q) * r * k]; if (!i) c.moveTo(...p(a, 0.97));
      c.quadraticCurveTo(...p(a + (m - a) * 0.4, 0.97 + (len - 0.97) * 0.7), ...p(m + w * 0.5, len)); c.quadraticCurveTo(...p(m + w * 0.12, 1.02), ...p(b, 0.97));
    }
    c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = rgba('#6a1406', 0.7); c.lineWidth = Math.max(2, r * 0.008); c.stroke();
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#ffe9a4'); g.addColorStop(0.5, '#ffcf5c'); g.addColorStop(0.86, '#ffa92e'); g.addColorStop(1, '#ea7a1c');
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = g; c.fill(); c.strokeStyle = rgba('#8a2a0a', 0.8); c.lineWidth = Math.max(2.4, r * 0.01); c.stroke();
  for (let k = 0; k < 3; k++) { const R = r * (0.9 - k * 0.12), n = 36 - k * 6; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * (k % 2 ? -0.05 : 0.04); c.beginPath(); c.arc(Math.cos(a) * R, Math.sin(a) * R, r * (0.013 - k * 0.002), 0, TAU); c.fillStyle = rgba('#b8480e', 0.65 - k * 0.16); c.fill(); } }
  fr.emissive((l) => { l.save(); l.fillStyle = rgba('#ffb040', 0.3 * glow); l.beginPath(); l.arc(0, 0, r * 0.98, 0, TAU); l.fill(); l.restore(); });
}

/** The curve of the earth far below: land, a river and the sea, small as a garden. */
export function earthBelow(c, y) {
  const R = 1500 * U, cy = y + R; c.save(); c.beginPath(); c.arc(W / 2, cy, R, 0, TAU); c.fillStyle = fall(c, y, H + PAD, [[0, '#7fb0a8'], [0.12, '#2f6f7e'], [1, '#12303e']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.clip();
  const r = prng(44);
  for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.1, d = R - (40 + r() * 560) * U, x = W / 2 + Math.cos(a) * d, yy = cy + Math.sin(a) * d, s = (60 + r() * 150) * U; c.beginPath(); for (let k = 0; k < 9; k++) { const b = (k / 9) * TAU, q = s * (0.7 + 0.45 * r()); c.lineTo(x + Math.cos(b) * q * 1.5, yy + Math.sin(b) * q * 0.55); } c.closePath(); c.fillStyle = ['#8a8a4a', '#6a7a3e', '#a8905a'][i % 3]; c.fill(); c.strokeStyle = rgba(INK, 0.7); c.lineWidth = 2.6; c.stroke(); for (let k = 0; k < 4; k++) { const mx = x + (r() - 0.5) * s * 1.6, my = yy + (r() - 0.5) * s * 0.4, m = s * 0.16; c.beginPath(); c.moveTo(mx - m, my); c.lineTo(mx, my - m * 1.3); c.lineTo(mx + m, my); c.fillStyle = '#5a5a4a'; c.fill(); c.stroke(); } }
  c.restore(); c.beginPath(); c.arc(W / 2, cy, R + 9 * U, 0, TAU); c.strokeStyle = 'rgba(214,240,236,0.45)'; c.lineWidth = 16 * U; c.stroke();
}

/**
 * The sky. sun: where it stands, r: how big; heat: 0 a blue morning .. 1 nothing but fire. bank: how high the clouds
 * below lie (null for none). earth: how high the top of the earth stands (null for none). rise: how far the clouds have fallen behind.
 */
export function sunSky(fr, t, { sun = [W * 0.6, H * 0.24], r = 150, heat = 0, bank = H * 0.86, earth = null, rise = 0, shafts = 1 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, k = clamp(heat);
  if (k < 1) lay(fr, 0.05, painted('sun sky blue', (p) => { p.fillStyle = fall(p, -PAD, H + PAD, [[0, '#173a6c'], [0.42, '#3f7ea6'], [0.74, '#a8c0a8'], [1, '#f2cf90']]); p.fillRect(-PAD, -PAD, LW, LH); }));
  // between the two the air turns gold, so blue never meets red
  if (k > 0 && k < 1) { c.save(); c.globalAlpha = clamp(k * 2.2); lay(fr, 0.05, painted('sun sky gold', (p) => { p.fillStyle = fall(p, -PAD, H + PAD, [[0, '#b8662a'], [0.4, '#e09a40'], [0.75, '#f0c476'], [1, '#f8e0a8']]); p.fillRect(-PAD, -PAD, LW, LH); })); c.restore(); }
  if (k > 0.4) { c.save(); c.globalAlpha = clamp((k - 0.4) / 0.6); lay(fr, 0.05, painted('sun sky fire', (p) => {
    p.fillStyle = fall(p, -PAD, H + PAD, [[0, '#d8501a'], [0.34, '#c03a14'], [0.7, '#7a1c10'], [1, '#2c0a0c']]); p.fillRect(-PAD, -PAD, LW, LH);
    const q = prng(12); for (let i = 0; i < 70; i++) { const y = -PAD + q() * LH, x = -PAD + q() * LW, w = (120 + q() * 300) * U; p.beginPath(); p.moveTo(x - w, y); p.bezierCurveTo(x - w * 0.4, y - 40 * U, x + w * 0.3, y + 34 * U, x + w, y - 8 * U); p.bezierCurveTo(x + w * 0.3, y + 56 * U, x - w * 0.4, y - 12 * U, x - w, y); p.fillStyle = rgba(i % 2 ? '#ff9a3a' : '#3a0a08', 0.16); p.fill(); }
  })); c.restore(); }
  view(c, fr.cam, 0.12); glowAt(c, ...sun, r * (4.2 - 1.6 * k), '#ffb850', 0.5 - 0.1 * k); c.save(); c.translate(...sun); blazingSun(fr, c, r, t, { fierce: k }); c.restore();
  if (shafts) godRays(fr, c, ...sun, { angle: Math.PI / 2, spread: 3.6, n: 12, len: 2300 * U, color: '#ffe08a', alpha: 0.13 * shafts, t });
  if (earth != null) lay(fr, 0.3, painted(`sun earth ${Math.round(earth)}`, (p) => earthBelow(p, earth)));
  if (bank != null) {
    const slide = rise * H; c.save(); view(c, fr.cam, 0.4);
    for (const [d, name, o] of [[0.4, 'far', { y: bank - 40 * U, r0: 120 * U, color: '#b8a08c', light: '#fff2d0', n: 24, seed: 27 }], [0.9, 'near', { y: bank + 130 * U, r0: 150 * U, color: '#e0c8a4', light: '#fffaf0', n: 20, seed: 33, deep: 700 }]]) {
      const img = painted(`sun clouds ${name} ${Math.round(bank)}`, (p) => clouds(p, o)); view(c, fr.cam, d); const x = -PAD + drift(8, t, 0.06) * 60, y = -PAD + slide * (0.6 + d * 0.8);
      if (slide < 0) c.drawImage(img, 0, img.height - 12, img.width, 8, x, y + LH - 6, LW, -slide * 1.6 + 8); // as they rise past us there is more cloud below, not an end to it
      c.drawImage(img, x, y); }
    c.restore(); view(c, fr.cam, 1);
  }
  moonlight(fr, sun, { rim: '#ffedb0', shade: [lerp(24, 70, k), lerp(20, 12, k), lerp(46, 10, k)].map(Math.round), warm: 0.1 + 0.22 * k });
}

/** Wisps rushing past the lens; fall > 0 when we fall, < 0 when we climb. */
export function rushing(fr, t, { fall: v = 1, n = 16, color = '#fff0d0', alpha = 0.4, seed = 8 } = {}) {
  const c = fr.ctx, r = prng(seed); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = r() * W, sp = (900 + r() * 1500) * U, L = (120 + r() * 300) * U * Math.min(1, Math.abs(v)), span = H + L * 2, y = (((r() * span - t * sp * v) % span) + span) % span - L; const g = c.createLinearGradient(0, y - L / 2, 0, y + L / 2); g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.5, rgba(color, alpha * (0.4 + r() * 0.6))); g.addColorStop(1, rgba(color, 0)); c.strokeStyle = g; c.lineWidth = (2 + r() * 5) * U; c.beginPath(); c.moveTo(x, y - L / 2); c.lineTo(x, y + L / 2); c.stroke(); }
  c.restore();
}

/** Sparks and ash streaming from a place that scorches, away from the sun. dir: [x, y] a second. */
export function embers(fr, t, { at: [x, y], w = 300, h = 80, n = 40, dir = [0, 260], amt = 1, seed = 6 } = {}) {
  const c = fr.ctx, r = prng(seed);
  for (let i = 0; i < n * amt; i++) { const life = 0.7 + r() * 0.9, u = ((t + r() * 9) % life) / life, px = x + (r() - 0.5) * w + dir[0] * u * (0.5 + r()) + Math.sin(t * 6 + i) * 9 * u, py = y + (r() - 0.5) * h + dir[1] * u * (0.5 + r()), s = (2 + r() * 6) * U * (1 - u * 0.6); const ash = i % 4 === 0; c.beginPath(); c.arc(px, py, s, 0, TAU); c.fillStyle = ash ? rgba('#2a1614', 0.8 * (1 - u)) : rgba(shade('#ffb040', r() * 0.3), 1 - u); c.fill(); if (!ash && i % 2) glowDisc(fr, c, px, py, s * 5, '#ff8a2a', 0.4 * (1 - u)); }
}
