// The hall of a lord who performs the great sacrifices: red stone, fat carved pillars going back into the dark,
// and the square brick altar with its fire, which is the only light. When its lord is angry the fire answers.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK, poly } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { flame } from '../props/lamps.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920;
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const box = (c, x, y, w, h, col, line = 3) => { c.fillStyle = col; c.fillRect(x, y, w, h); c.strokeStyle = INK; c.lineWidth = line; c.strokeRect(x, y, w, h); };

function back(c, ground) {
  c.fillStyle = fall(c, 0, ground, [[0, '#1a0c18'], [0.5, '#4a2226'], [1, '#7a3a2c']]); c.fillRect(-PAD, -PAD, LW, LH);
  const r = prng(14), y1 = ground - 250 * U;
  for (let row = 0; row < 16; row++) for (let x = -PAD - (row % 2) * 90 * U; x < W + PAD; x += 180 * U) { c.fillStyle = rgba(r() < 0.5 ? '#a85a40' : '#180810', 0.13); c.fillRect(x + 3, y1 - (row + 1) * 84 * U, 174 * U, 78 * U); c.strokeStyle = 'rgba(20,8,14,0.42)'; c.lineWidth = 2; c.strokeRect(x + 3, y1 - (row + 1) * 84 * U, 174 * U, 78 * U); }
  for (let k = -2; k <= 6; k++) { // a frieze of suns, and dark niches under it
    const x = W / 2 + (k - 2) * 300 * U; c.save(); c.translate(x, ground - 1010 * U); for (let i = 0; i < 12; i++) { c.save(); c.rotate(i / 12 * TAU); poly(c, [[-9 * U, -40 * U], [0, -66 * U], [9 * U, -40 * U]]); c.fillStyle = '#b8803a'; c.fill(); c.restore(); } c.beginPath(); c.arc(0, 0, 38 * U, 0, TAU); c.fillStyle = '#c8923e'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.beginPath(); c.arc(0, 0, 22 * U, 0, TAU); c.fillStyle = '#8a3a2a'; c.fill(); c.stroke(); c.restore();
    c.beginPath(); c.moveTo(x - 70 * U, y1 - 30 * U); c.lineTo(x - 70 * U, y1 - 330 * U); c.quadraticCurveTo(x, y1 - 440 * U, x + 70 * U, y1 - 330 * U); c.lineTo(x + 70 * U, y1 - 30 * U); c.closePath(); c.fillStyle = '#1c0c14'; c.fill(); c.strokeStyle = '#b06a40'; c.lineWidth = 5; c.stroke();
  }
}

function pillars(c, ground, { step, w, color, dy }) {
  for (let k = -4; k <= 4; k++) {
    const x = W / 2 + (k + 0.5) * step, foot = ground - dy; if (x < -PAD - w || x > W + PAD + w) continue;
    const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, shade(color, -0.35)); g.addColorStop(k < 0 ? 0.75 : 0.25, shade(color, 0.16)); g.addColorStop(1, shade(color, -0.35));
    c.fillStyle = g; c.fillRect(x - w / 2, -PAD, w, foot + PAD); c.strokeStyle = INK; c.lineWidth = 4; c.strokeRect(x - w / 2, -PAD, w, foot + PAD);
    for (const [q, ww, h] of [[1.0, 1.5, 0.34], [0.72, 1.24, 0.16], [6.0, 1.2, 0.2], [6.4, 1.36, 0.22], [6.9, 1.6, 0.3], [7.35, 1.9, 0.34]]) box(c, x - w * ww / 2, foot - q * w, w * ww, h * w, shade(color, 0.05), 3.4);
    box(c, x - w * 0.75, foot - w * 0.68, w * 1.5, w * 0.68, shade(color, -0.06), 4);
    for (let r = 0; r < 3; r++) { const y = foot - w * (2.1 + r * 1.35); poly(c, [[x, y - w * 0.42], [x + w * 0.34, y], [x, y + w * 0.42], [x - w * 0.34, y]]); c.fillStyle = 'rgba(226,170,90,0.5)'; c.fill(); c.lineWidth = 2.6; c.stroke(); c.beginPath(); c.arc(x, y, w * 0.12, 0, TAU); c.fillStyle = '#7a2c28'; c.fill(); c.stroke(); }
  }
}

function floor(c, ground, fire) {
  const top = ground - 100 * U;
  c.fillStyle = fall(c, top, H + 60 * U, [[0, '#8a4a38'], [0.3, '#5c2e2e'], [1, '#1c0e18']]); c.fillRect(-PAD, top, LW, H + PAD - top); c.beginPath(); c.moveTo(-PAD, top); c.lineTo(W + PAD, top); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  c.save(); c.translate(fire, ground + 40 * U); c.scale(1, 0.3); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 760 * U, '#ff9a4a', 0.6); c.restore();
  for (let row = 0, y = top; y < H + PAD; row++) { const h = (30 + row * 17) * U, w = (150 + row * 56) * U; c.strokeStyle = 'rgba(22,8,16,0.6)'; c.lineWidth = 2.4 + row * 0.3; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.stroke(); for (let x = W / 2 - w * 12 - (row % 2) * w * 0.5; x < W + PAD; x += w) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (x - W / 2) * 0.04, y + h); c.stroke(); } y += h; }
}

/** The altar: four courses of brick, narrower downwards, its fire over it. size: its width. */
export function altar(fr, c, x, y, t, { size = 260, power = 1, anger = 0 } = {}) {
  const s = size / 260;
  c.save(); c.translate(x, y); c.scale(s, s);
  for (let k = 0; k < 3; k++) { const w = 260 - (2 - k) * 34, yy = -34 * (k + 1); box(c, -w / 2, yy, w, 34, ['#7a3a2c', '#94492f', '#ad5c38'][k], 3.4); for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(-w / 2 + i * w / 6 + (k % 2) * 12, yy); c.lineTo(-w / 2 + i * w / 6 + (k % 2) * 12, yy + 34); c.strokeStyle = 'rgba(30,10,14,0.55)'; c.lineWidth = 2; c.stroke(); } }
  c.beginPath(); c.ellipse(0, -104, 112, 15, 0, 0, TAU); c.fillStyle = '#2a0e10'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  for (const [a, b] of [[-70, 24], [50, -30], [-20, 74]]) { c.beginPath(); c.moveTo(a, -100); c.lineTo(b, -124); c.strokeStyle = INK; c.lineWidth = 17; c.lineCap = 'round'; c.stroke(); c.strokeStyle = '#6a4028'; c.lineWidth = 11; c.stroke(); }
  const hot = anger > 0.5 ? ['#e0301c', '#ff8a2e', '#ffe08a'] : ['#ff8a2e', '#ffc04a', '#fff0b8'];
  for (const [dx, k, i] of [[-62, 1.5, 1], [60, 1.6, 2], [-30, 2.3, 3], [32, 2.2, 4], [0, 3, 5]]) { c.save(); c.translate(dx, -106); c.scale(1, 1 + 0.5 * anger); flame(c, 34 * k * power * (1 + 0.35 * anger), t * (1 + 0.6 * anger), 700 + i, {}, hot); c.restore(); }
  c.restore(); glowDisc(fr, c, x, y - 190 * s, (430 + 200 * anger) * s, anger > 0.5 ? '#ff5a2a' : '#ffa24a', 0.85 * power);
  const r = prng(33); for (let i = 0; i < 18; i++) { const q = (t * (0.3 + r() * 0.3) + r()) % 1, ex = x + (r() - 0.5) * 150 * s + drift(i, t, 0.9) * 46 * s, ey = y - (130 + q * 700) * s; glowDisc(fr, c, ex, ey, 15 * s, '#ffb050', (1 - q) * (0.7 + anger)); c.beginPath(); c.arc(ex, ey, 3 * s, 0, TAU); c.fillStyle = rgba('#ffd890', (1 - q) * 0.9); c.fill(); }
}

/**
 * The hall. ground: where the floor lies. fire: where the altar stands (drawn by the hall unless `bare`), or null
 * for a light from out of the picture at `from`. anger: 0..1, the fire and the stone go red.
 */
export function sacrificeHall(fr, t, { ground = H * 0.76, fire = W * 0.5, from = null, size = 260, anger = 0 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, lx = from?.[0] ?? fire ?? W / 2, ly = from?.[1] ?? ground - 330 * U, beat = 1 + drift(3, t, 2.2) * 0.12;
  lay(fr, 0.3, painted(`hall back ${ground}`, (p) => back(p, ground)));
  lay(fr, 0.56, painted(`hall far pillars ${ground}`, (p) => pillars(p, ground, { step: 330 * U, w: 82 * U, color: '#7c3e34', dy: 170 * U })));
  const wash = (d, R, a) => { view(c, fr.cam, d); c.save(); c.globalCompositeOperation = 'screen'; glowAt(c, lx, ly, R * U, tint('#ff9a4a', '#ff2e1a', anger), a * beat); c.restore(); };
  wash(0.56, 900, 0.5 + 0.35 * anger);
  lay(fr, 0.84, painted(`hall near pillars ${ground}`, (p) => pillars(p, ground, { step: 860 * U, w: 128 * U, color: '#9a4c38', dy: 112 * U })));
  wash(0.84, 620, 0.3 + 0.3 * anger);
  lay(fr, 1, painted(`hall floor ${ground} ${Math.round(lx)}`, (p) => floor(p, ground, lx)));
  if (anger > 0) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = rgba('#5a0610', 0.24 * anger); c.fillRect(0, 0, W, H); c.restore(); }
  view(c, fr.cam, 1);
  if (fire != null) altar(fr, c, fire, ground + 6 * U, t, { size: size * U, anger });
  moonlight(fr, [lx, ly], { rim: tint('#ffc880', '#ff8a5a', anger), shade: [34, 8, 22], warm: 0.34 + 0.12 * anger });
}
