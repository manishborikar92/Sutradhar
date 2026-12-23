// A snow ledge high on the Himalaya at night: a great peak in the moonlight, ridges below it with cloud
// between them, and a shelf of snow and black rock to stand on. Built in layers of depth like the
// forest and sized by the picture; the moon lights every puppet that stands on it.
import { W, H, LIGHT_SCALE } from '../core/frame.mjs';
import { prng, drift, rgba, shade, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { rock } from '../props/atmosphere.mjs';
import { gradient } from '../props/sky.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { moonSky, glowAt } from './forest.mjs';

const U = H / 1920;
const MANY = LW / (1720 * U);
const DEPTH = { sky: 0.06, peak: 0.18, ridges: 0.4, floor: 1, lens: 1.45 };
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

/** A mountain as cut paper: a jagged outline from its foot to its top and down, snow above, black rock
 * showing through in slanting bands, its side away from the light in blue. */
function massif(c, { x, top, foot, half, seed, snow, dark, bands }) {
  const r = prng(seed), side = (s) => Array.from({ length: 9 }, (_, k) => {
    const u = k / 8, w = half * (0.03 + u ** 1.25);
    return [x + s * w * (1 + (r() - 0.5) * 0.12), top + (foot - top) * u + (k % 2 ? -1 : 1) * (foot - top) * 0.022 * r()];
  });
  const L = side(-1), R = side(1), path = () => { c.beginPath(); c.moveTo(...L.at(-1)); L.slice(0, -1).reverse().forEach((p) => c.lineTo(...p)); R.forEach((p) => c.lineTo(...p)); c.closePath(); };
  path(); c.fillStyle = fall(c, top, foot, [[0, snow], [0.55, shade(snow, -0.16)], [1, shade(snow, -0.42)]]); c.fill();
  c.save(); path(); c.clip();
  c.beginPath(); c.moveTo(x, top); // the ridge that comes down towards us, one side of it in shade
  let px = x, py = top;
  for (let k = 0; k < 9; k++) { px += (r() - 0.42) * half * 0.13; py += (foot - top) / 8; c.lineTo(px, py); }
  c.lineTo(x - half * 1.4, foot); c.lineTo(x - half * 0.1, top); c.closePath(); c.fillStyle = 'rgba(52,86,128,0.42)'; c.fill();
  for (let i = 0; i < bands; i++) {
    const u = 0.12 + 0.86 * (i / bands), y = top + (foot - top) * u, w = half * u ** 1.1, bx = x + (r() - 0.5) * w * 1.5, len = (0.16 + r() * 0.3) * w + 20 * U;
    c.beginPath(); c.moveTo(bx - len, y + len * 0.3);
    for (let k = 1; k <= 6; k++) c.lineTo(bx - len + k * len / 3, y + len * 0.3 - k * len * 0.07 - (k % 2 ? 9 : 0) * U);
    for (let k = 5; k >= 0; k--) c.lineTo(bx - len + k * len / 3 + 6 * U, y + len * 0.3 - k * len * 0.05 + (10 + r() * 20) * U);
    c.closePath(); c.fillStyle = rgba(dark, 0.5 + r() * 0.3); c.fill();
  }
  c.restore();
  path(); c.strokeStyle = 'rgba(12,22,38,0.85)'; c.lineWidth = 4 * U; c.stroke();
}

function cloudSea(c, y, color, seed) {
  const r = prng(seed);
  c.fillStyle = fall(c, y - 60 * U, y + 300 * U, [[0, rgba(color, 0)], [0.3, rgba(color, 0.75)], [1, rgba(color, 0.95)]]); c.fillRect(-PAD, y - 60 * U, LW, H + PAD - y + 60 * U);
  for (let i = 0; i < 26 * MANY; i++) {
    const x = -PAD + r() * LW, q = (60 + r() * 90) * U;
    c.beginPath(); c.arc(x, y + (30 + r() * 60) * U, q, Math.PI, 0); c.fillStyle = rgba(shade(color, r() * 0.16 - 0.05), 0.6); c.fill();
  }
}

function floor(c, { ground, warm }) {
  const edge = (x) => ground - (92 + Math.sin(x / (210 * U)) * 16 + Math.sin(x / (77 * U)) * 7) * U;
  c.beginPath(); c.moveTo(-PAD, H + PAD);
  for (let x = -PAD; x <= W + PAD; x += 24 * U) c.lineTo(x, edge(x));
  c.lineTo(W + PAD, H + PAD); c.closePath();
  c.fillStyle = fall(c, ground - 110 * U, H + 60 * U, [[0, '#c3d2de'], [0.3, '#8ea6bb'], [1, '#26384e']]); c.fill();
  c.strokeStyle = 'rgba(14,24,40,0.9)'; c.lineWidth = 4.5 * U; c.stroke();
  c.save(); c.translate(...warm); c.scale(1, 0.26); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 560 * U, '#ffc27a', 0.4); c.restore();
  const r = prng(131);
  for (let i = 0; i < 46 * MANY; i++) { // drifts: a lit crest over a blue hollow
    const x = -PAD + r() * LW, y = ground + (-60 + r() * 460) * U, w = (60 + r() * 150) * U;
    c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - w * 0.16, x + w, y); c.quadraticCurveTo(x, y + w * 0.05, x - w, y);
    c.fillStyle = i % 2 ? 'rgba(240,247,250,0.5)' : 'rgba(44,72,106,0.3)'; c.fill();
  }
  for (let i = 0; i < 17 * MANY; i++) { // black stones, each with its cap of snow
    const x = -PAD + r() * LW, y = ground + (-64 + r() ** 1.4 * 430) * U, w = (44 + r() * 90) * U * (0.6 + (y - ground) / (700 * U));
    if (Math.abs(x - warm[0]) < 240 * U && y < ground + 110 * U) continue; // room for whoever stands here
    c.save(); c.translate(x, y); rock(c, w, w * 0.55, 60 + i, '#3f4656');
    c.beginPath(); c.moveTo(-w * 0.42, -w * 0.3); c.quadraticCurveTo(-w * 0.1, -w * 0.72, w * 0.36, -w * 0.34); c.quadraticCurveTo(w * 0.1, -w * 0.3, 0, -w * 0.38); c.quadraticCurveTo(-w * 0.2, -w * 0.22, -w * 0.42, -w * 0.3);
    c.fillStyle = '#e6eef2'; c.fill(); c.strokeStyle = rgba(INK, 0.6); c.lineWidth = 2; c.stroke(); c.restore();
  }
}

/**
 * The ledge. ground: where the snow lies (stand the puppets a little below it). moon: where the light
 * comes from. peak: where the great peak stands. warm: where the snow is warmed.
 */
export function mountain(fr, t, { ground = H * 0.78, moon = [W * 0.71, H * 0.2], peak = W * 0.42, warm = [W / 2, ground] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  lay(fr, DEPTH.sky, painted(`mountain sky ${moon}`, (c) => moonSky(c, moon)));
  fr.emissive((c) => { c.setTransform(LIGHT_SCALE, 0, 0, LIGHT_SCALE, 0, 0); glowAt(c, ...moon, 420 * U, '#ffe0a0', 0.5); });
  lay(fr, DEPTH.peak, painted(`mountain peak ${peak}`, (c) => {
    massif(c, { x: peak + 620 * U, top: 800 * U, foot: 1500 * U, half: 560 * U, seed: 12, snow: '#a9c0d2', dark: '#33455c', bands: 16 });
    massif(c, { x: peak - 640 * U, top: 860 * U, foot: 1500 * U, half: 520 * U, seed: 17, snow: '#9db6ca', dark: '#33455c', bands: 16 });
    massif(c, { x: peak, top: 470 * U, foot: 1520 * U, half: 720 * U, seed: 4, snow: '#dfe9ee', dark: '#2b3850', bands: 34 });
  }));
  lay(fr, DEPTH.ridges, painted('mountain ridges', (c) => {
    cloudSea(c, 1210 * U, '#7f9bb4', 9);
    for (let i = -1; i < 5 * MANY; i++) massif(c, { x: (i * 330 + 60) * U, top: (1230 + (i % 3) * 46) * U, foot: 1640 * U, half: 330 * U, seed: 40 + i, snow: '#7d97ae', dark: '#1b2a3e', bands: 9 });
    cloudSea(c, 1470 * U, '#a9bccb', 14);
  }), drift(19, t, 0.06) * 10);
  lay(fr, DEPTH.floor, painted(`mountain floor ${ground} ${warm}`, (c) => floor(c, { ground, warm })));
  moonlight(fr, moon, { rim: '#fff0cc', shade: [14, 24, 52], warm: 0.18 });
}

/** Snow on the wind, near and far. wind: how hard it blows across (0 falls straight, 1 a gale). Drawn after the puppets. */
export function snowfall(fr, t, { wind = 0.35, n = 150, seed = 61 } = {}) {
  const c = fr.ctx, r = prng(seed), w = W + 240, h = H + 160;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = 'round';
  for (let i = 0; i < n * W * H / (1080 * 1920); i++) {
    const near = r() ** 2, vx = -(60 + 900 * wind) * (0.5 + near), vy = (130 + 260 * near) * (1 - wind * 0.45), x0 = r() * w, y0 = r() * h, s = (1.6 + near * 5.2) * U;
    const x = (((x0 + vx * t + drift(i, t, 0.5) * 30) % w) + w) % w - 120, y = (((y0 + vy * t) % h) + h) % h - 80, k = 0.012 + wind * 0.02;
    c.strokeStyle = `rgba(244,248,250,${0.35 + near * 0.5})`; c.lineWidth = s; c.beginPath(); c.moveTo(x, y); c.lineTo(x - vx * k, y - vy * k); c.stroke();
  }
  c.restore(); view(c, fr.cam ?? { x: W / 2, y: H / 2, zoom: 1 }, 1);
}
