// The wide sky between heaven and earth, where the great things of the Puranas are seen from afar: open air in the light
// of the hour, long torn clouds, and under them a bank of cloud to stand on, the curve of the earth, or the open sea.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade } from '../core/math.mjs';
import { gradient } from '../props/sky.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars, clouds } from './pillar.mjs';
import { dayWater } from './seacliff.mjs';
import { starWheel } from './nightsea.mjs';
import { earthBelow } from './sunsky.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
export const HOURS = {
  dusk: { sky: ['#0b1330', '#2a2a5c', '#8a4a5c', '#f0a45c'], stars: 0.7, glow: '#ffb060', wisp: ['#e08a6a', '#3a2a54'], far: ['#4a3a62', '#f0a878'], near: ['#7a5a78', '#ffcf9a'], sea: ['#e8a068', '#7a5668', '#2c3a5c', '#121c38'], light: { rim: '#ffbe7a', shade: [22, 14, 44], warm: 0.26 } },
  day: { sky: ['#1f5a94', '#5c9cc0', '#b4d4d0', '#f4e2b0'], stars: 0, glow: '#fff2c8', wisp: ['#ffffff', '#dfeef0'], far: ['#9ab8c8', '#ffffff'], near: ['#cfdde0', '#ffffff'], sea: ['#d8e8d8', '#5fa0b0', '#2a6c8c', '#123c5c'], light: { rim: '#fff4cc', shade: [40, 50, 84], warm: 0.12 } },
  night: { sky: ['#050818', '#0e1838', '#20325c', '#4a5c84'], stars: 1, glow: '#cfdcff', wisp: ['#5a6c9c', '#141c3c'], far: ['#2c3a62', '#aebcdc'], near: ['#46547c', '#dfe6f4'], sea: ['#6a84a4', '#28466c', '#14284a', '#0a1430'], light: { rim: '#cfdcff', shade: [8, 14, 44], warm: 0.06 } },
  dawn: { sky: ['#1c3c74', '#6a7ab0', '#f0a898', '#ffe0a0'], stars: 0.12, glow: '#ffe8b0', wisp: ['#ffe2c0', '#c88a98'], far: ['#a88aa8', '#ffe0c0'], near: ['#dcbcb8', '#fff6e0'], sea: ['#ffdca8', '#a08a9c', '#4c6a90', '#20345c'], light: { rim: '#ffe8b8', shade: [44, 32, 74], warm: 0.2 } },
  fire: { sky: ['#12060c', '#4a1218', '#b83c1c', '#ffae48'], stars: 0, glow: '#ff9a3a', wisp: ['#ff8a3a', '#1c0a10'], far: ['#5a2028', '#ff9a50'], near: ['#7a3230', '#ffc070'], sea: ['#ffb050', '#a04028', '#4a2030', '#180c1c'], light: { rim: '#ffb45a', shade: [44, 8, 20], warm: 0.4 } },
};

function air(c, h, [x, y]) {
  c.fillStyle = gradient(c, 0, -PAD, 0, H * 0.94, h.sky.map((s, i) => [[0, 0.42, 0.74, 1][i], s])); c.fillRect(-PAD, -PAD, LW, LH);
  if (h.stars > 0) { c.save(); c.globalAlpha = h.stars; stars(c, 420 * h.stars, 47, H * 0.62); c.restore(); }
  glowAt(c, x, y, 820 * U, h.glow, 0.6);
  const r = prng(64);
  for (let i = 0; i < 24 * MANY; i++) { // long clouds torn along the wind, each lit from under
    const px = -PAD + r() * LW, py = (260 + r() * 1150) * U, w = (170 + r() * 420) * U, q = (8 + r() * 24) * U;
    for (const [d, k] of [[0, 1], [q * 0.8, 0]]) { c.beginPath(); c.moveTo(px - w, py + d); c.quadraticCurveTo(px - w * 0.2, py - q * 2 + d, px + w, py - q * 0.4 + d); c.quadraticCurveTo(px + w * 0.1, py + q + d, px - w, py + d); c.fillStyle = rgba(h.wisp[k], k ? 0.24 : 0.28); c.fill(); }
  }
}

/**
 * hour: dusk | day | night | dawn | fire (the sky lit by a burning thing). light: where the light stands. ground: how high the near bank of cloud lies
 * (stand on it), or null. earth: how high the top of the earth's curve stands, or null. sea: how high the horizon of
 * the open sea lies, or null. turn: how far round the stars have gone, in turns.
 */
export function wideSky(fr, t, { hour = 'dusk', light = [W * 0.24, H * 0.6], ground = H * 0.78, earth = null, sea = null, turn = 0 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const h = HOURS[hour], c = fr.ctx;
  lay(fr, 0.06, painted(`wide sky ${hour} ${light}`, (p) => air(p, h, light)));
  if (turn) { view(c, fr.cam, 0.06); starWheel(c, turn); view(c, fr.cam, 1); }
  if (earth != null) lay(fr, 0.3, painted(`wide earth ${Math.round(earth)}`, (p) => earthBelow(p, earth)));
  if (sea != null) {
    lay(fr, 0.4, painted(`wide sea ${hour} ${sea}`, (p) => { clouds(p, { y: sea + 24 * U, r0: 80 * U, color: h.far[0], light: h.far[1], n: 26, seed: 9, deep: 60 }); dayWater(p, sea, h.sea.map((s, i) => [[0, 0.12, 0.55, 1][i], s]), h.glow); }));
    view(c, fr.cam, 0.4);
    for (let i = 0; i < 24; i++) { const q = i / 23, y = sea + (8 + q * q * 420) * U, w = (24 + q * 150) * U * (0.6 + 0.4 * Math.sin(t * 1.8 + i * 2.1)), x = light[0] + drift(90 + i, t, 0.7) * (10 + q * 50) * U; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - (3 + q * 8) * U, x + w, y); c.quadraticCurveTo(x, y + (3 + q * 8) * U, x - w, y); c.fillStyle = rgba(h.glow, 0.6 * (1 - 0.6 * q)); c.fill(); }
    view(c, fr.cam, 1);
  }
  if (ground != null) {
    lay(fr, 0.4, painted(`wide far ${hour} ${ground}`, (p) => clouds(p, { y: ground - 150 * U, r0: 140 * U, color: h.far[0], light: h.far[1], n: 22, seed: 27 })), drift(8, t, 0.08) * 60);
    lay(fr, 1, painted(`wide near ${hour} ${ground}`, (p) => clouds(p, { y: ground + 70 * U, r0: 146 * U, color: h.near[0], light: h.near[1], n: 20, seed: 33, deep: 700 })), drift(9, t, 0.06) * 12);
  }
  moonlight(fr, light, h.light);
}

/** The near bank again, over the feet, the wheels or the hull of what stands behind it. */
export function skyBank(fr, t, { hour = 'dusk', y, seed = 14, depth = 1.05 } = {}) {
  const h = HOURS[hour];
  lay(fr, depth, painted(`wide bank ${hour} ${Math.round(y)} ${seed}`, (p) => clouds(p, { y, r0: 124 * U, color: shade(h.near[0], -0.1), light: h.near[1], n: 20, seed, deep: 700 })), drift(seed, t, 0.07) * 20);
}
