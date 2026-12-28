// Heaven under attack, and the sky the last battle is fought in: banks of cloud under a bruised sky, the golden
// towers of Indra's city burning behind them, smoke going over. As `war` falls to 0 the storm clears to gold.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { moonlight } from '../stage/light.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { clouds } from './pillar.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const SKY = { war: ['#0d0a18', '#2a1430', '#6a2434', '#c8542e'], peace: ['#4a7fb0', '#94bccc', '#f6dfa4', '#ffd08a'] };
const BANK = { war: [['#4a2c44', '#e08a5a'], ['#6a3e4c', '#ffb070']], peace: [['#b9b4cc', '#fff2d0'], ['#e6d8cc', '#ffffff']] };

function heavens(c, mood, [x, y]) {
  c.fillStyle = fall(c, 0, H * 0.78, SKY[mood].map((s, i) => [i / 3, s])); c.fillRect(-PAD, -PAD, LW, LH);
  glowAt(c, x, y, 900 * U, mood === 'war' ? '#ff6a34' : '#fff0c0', mood === 'war' ? 0.5 : 0.75);
  const r = prng(mood === 'war' ? 31 : 8);
  for (let i = 0; i < 46 * MANY; i++) { const px = -PAD + r() * LW, py = r() * H * 0.6, q = (110 + r() * 240) * U; c.save(); c.translate(px, py); c.scale(1, 0.34); glowAt(c, 0, 0, q, mood === 'war' ? (i % 3 ? '#120a16' : '#8a2f3a') : '#ffffff', mood === 'war' ? 0.5 : 0.3); c.restore(); }
}

/** The city: domed towers in tiers, small and far; `burn` lights their windows red. */
function city(c, y, mood) {
  const r = prng(19), war = mood === 'war', gold = war ? '#8a4a34' : '#e8bf66';
  for (let i = 0; i < 9 * MANY; i++) {
    const x = -PAD + (i + 0.2 + r() * 0.6) * LW / (9 * MANY), h = (220 + r() * 330) * U, w = (46 + r() * 34) * U; let yy = y + 60 * U;
    for (let k = 0; k < 4; k++) {
      const ww = w * (1 - k * 0.2), hh = h * (0.36 - k * 0.05); c.fillStyle = fall(c, yy - hh, yy, [[0, shade(gold, 0.12)], [1, shade(gold, -0.3)]]); c.fillRect(x - ww, yy - hh, ww * 2, hh); c.strokeStyle = rgba(INK, 0.75); c.lineWidth = 2.6; c.strokeRect(x - ww, yy - hh, ww * 2, hh);
      c.fillStyle = shade(gold, 0.2); c.fillRect(x - ww * 1.14, yy - hh, ww * 2.28, 10 * U); c.strokeRect(x - ww * 1.14, yy - hh, ww * 2.28, 10 * U);
      for (let q = -1; q <= 1; q++) { c.beginPath(); c.ellipse(x + q * ww * 0.55, yy - hh * 0.45, ww * 0.13, hh * 0.2, 0, 0, TAU); c.fillStyle = war ? '#ffb050' : '#7a4a2a'; c.fill(); }
      yy -= hh;
    }
    c.beginPath(); c.moveTo(x - w * 0.44, yy); c.bezierCurveTo(x - w * 0.62, yy - w * 0.7, x - w * 0.1, yy - w * 0.8, x, yy - w * 1.5); c.bezierCurveTo(x + w * 0.1, yy - w * 0.8, x + w * 0.62, yy - w * 0.7, x + w * 0.44, yy); c.closePath(); c.fillStyle = fall(c, yy - w * 1.5, yy, [[0, shade(gold, 0.26)], [1, shade(gold, -0.2)]]); c.fill(); c.strokeStyle = rgba(INK, 0.75); c.stroke();
    if (war && i % 2 === 0) glowAt(c, x, yy + h * 0.2, 190 * U, '#ff7a2a', 0.55);
  }
}

/** ground: how high the near bank lies (stand on it), or null for the sky and the far banks only. mood: war | peace.
 * towers: how high the city stands, or null when it is out of sight. fires: the smoke that goes over. */
export function heavenWar(fr, t, { ground = H * 0.77, light = [W * 0.3, H * 0.34], mood = 'war', towers = true } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const war = mood === 'war', [far, near] = BANK[mood], y = ground ?? H * 0.9;
  lay(fr, 0.06, painted(`heaven ${mood} ${light}`, (c) => heavens(c, mood, light)));
  if (towers) lay(fr, 0.24, painted(`heaven city ${mood} ${y}`, (c) => city(c, y - 300 * U, mood)));
  lay(fr, 0.4, painted(`heaven far ${mood} ${y}`, (c) => clouds(c, { y: y - 170 * U, r0: 140 * U, color: far[0], light: far[1], n: 22, seed: 27 })), drift(8, t, 0.09) * 60);
  if (war) smoke(fr, t);
  if (ground != null) lay(fr, 1, painted(`heaven near ${mood} ${y}`, (c) => clouds(c, { y: y + 70 * U, r0: 140 * U, color: near[0], light: near[1], n: 20, seed: 33, deep: 700 })), drift(9, t, 0.06) * 12);
  moonlight(fr, light, war ? { rim: '#ff9a5a', shade: [26, 8, 30], warm: 0.4 } : { rim: '#fff0c0', shade: [60, 50, 80], warm: 0.18 });
}

/** Cloud to stand in: the near bank drawn again over the feet of one who stands behind it. */
export function overFeet(fr, t, { y, mood = 'war', seed = 14, depth = 1.05 } = {}) {
  const [, near] = BANK[mood];
  lay(fr, depth, painted(`heaven feet ${mood} ${y} ${seed}`, (c) => clouds(c, { y, r0: 120 * U, color: shade(near[0], -0.12), light: near[1], n: 20, seed, deep: 700 })), drift(seed, t, 0.07) * 20);
}

function smoke(fr, t) {
  const c = fr.ctx, r = prng(77);
  for (let i = 0; i < 9; i++) { const s = 34 + r() * 40, w = W + 900, x = ((r() * w + t * s) % w) - 450, y = (0.12 + r() * 0.5) * H, q = (190 + r() * 210) * U; c.save(); c.translate(x, y); c.scale(1, 0.4); glowAt(c, 0, 0, q, '#140c16', 0.42); c.restore(); }
}

/** Sparks and ash going up from what burns. */
export function ash(fr, t, { n = 60, seed = 4, color = '#ffb060' } = {}) {
  const c = fr.ctx, r = prng(seed);
  for (let i = 0; i < n; i++) { const x0 = r() * W, y0 = r() * H, v = 60 + r() * 150, s = 1.6 + r() * 3.4, y = (((y0 - t * v) % H) + H) % H, x = x0 + drift(seed + i, t, 0.5) * 60; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fillStyle = rgba(i % 3 ? color : tint(color, '#ffffff', 0.4), 0.35 + 0.5 * Math.abs(Math.sin(t * 3 + i))); c.fill(); }
}
