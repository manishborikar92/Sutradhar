// The gate of a great city at first light: vaulted palace roofs in the mist behind its wall, a high
// gateway with a torana and banners, and the road that leaves it, after the city gates of the Sanchi reliefs. Painted in layers of depth; the sun behind the city lights every puppet.
import { W, H, LIGHT_SCALE } from '../core/frame.mjs';
import { prng, drift, rgba, shade } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920;
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const cut = (c, color, w = 3) => { c.fillStyle = color; c.fill(); c.strokeStyle = rgba(INK, 0.75); c.lineWidth = w * U; c.stroke(); };

/** A vaulted pavilion standing on y, w wide: posts, a railing and a barrel roof with a horseshoe gable. */
function vault(c, x, y, w, color) {
  for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) { c.beginPath(); c.rect(x + k * w - w * 0.03, y - w * 0.5, w * 0.06, w * 0.5); cut(c, shade(color, -0.12), 2); }
  for (const k of [0.1, 0.22]) { c.beginPath(); c.rect(x - w * 0.54, y - w * k, w * 1.08, w * 0.05); cut(c, color, 1.8); }
  c.beginPath(); c.moveTo(x - w * 0.72, y - w * 0.46); c.lineTo(x + w * 0.72, y - w * 0.46); c.bezierCurveTo(x + w * 0.74, y - w * 0.78, x + w * 0.62, y - w * 0.98, x + w * 0.44, y - w); c.lineTo(x - w * 0.44, y - w); c.bezierCurveTo(x - w * 0.62, y - w * 0.98, x - w * 0.74, y - w * 0.78, x - w * 0.72, y - w * 0.46); c.closePath(); cut(c, shade(color, 0.06), 2.6);
  for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(x + k * w * 0.1, y - w); c.quadraticCurveTo(x + k * w * 0.15, y - w * 0.8, x + k * w * 0.155, y - w * 0.46); c.strokeStyle = rgba(INK, 0.28); c.lineWidth = 2 * U; c.stroke(); }
  for (const [q, col] of [[0.25, shade(color, -0.08)], [0.17, '#6a3440']]) { c.beginPath(); c.moveTo(x - w * q * 0.8, y - w * 0.46); c.bezierCurveTo(x - w * q * 1.5, y - w * (0.5 + q), x - w * q * 0.7, y - w * (0.5 + q * 1.7), x, y - w * (0.5 + q * 2)); c.bezierCurveTo(x + w * q * 0.7, y - w * (0.5 + q * 1.7), x + w * q * 1.5, y - w * (0.5 + q), x + w * q * 0.8, y - w * 0.46); c.closePath(); cut(c, col, 2.2); }
  for (const k of [-0.36, -0.12, 0.12, 0.36]) { c.beginPath(); c.moveTo(x + k * w - w * 0.03, y - w); c.lineTo(x + k * w, y - w * 1.15); c.lineTo(x + k * w + w * 0.03, y - w); c.closePath(); cut(c, '#e8b84a', 1.8); }
}

function roofs(c, y) {
  const r = prng(31);
  for (let row = 0; row < 2; row++) for (let i = -2; i < 9; i++) {
    const x = (i * 170 + row * 80 + r() * 60) * U, h = (250 - row * 90 + r() * 190) * U, w = (120 + r() * 70) * U, color = row ? '#a86a5a' : '#c58a72';
    c.beginPath(); c.rect(x - w / 2, y - h, w, h + 80 * U); cut(c, color, 2.4);
    for (let k = 0; k < 6; k++) { c.beginPath(); c.roundRect(x - w * 0.3 + (k % 3) * w * 0.24, y - h + (26 + Math.floor(k / 3) * 60) * U, 15 * U, 32 * U, 8 * U); c.fillStyle = r() < 0.4 ? '#ffd98a' : 'rgba(60,30,40,0.55)'; c.fill(); }
    vault(c, x, y - h, w * 0.7, shade(color, 0.08));
  }
  c.fillStyle = fall(c, y - 380 * U, y + 60 * U, [[0, 'rgba(255,196,140,0)'], [1, 'rgba(255,196,140,0.7)']]); c.fillRect(-PAD, y - 380 * U, LW, 460 * U);
}

function gate(c, y, x) {
  const top = y - 330 * U, stone = '#b87a5c';
  c.beginPath(); c.rect(-PAD, top, LW, H + PAD - top); cut(c, fall(c, top, y, [[0, stone], [1, shade(stone, -0.3)]]));
  for (let k = -PAD; k < W + PAD; k += 58 * U) { c.beginPath(); c.moveTo(k, top + 4); c.lineTo(k, top - 32 * U); c.quadraticCurveTo(k + 21 * U, top - 62 * U, k + 42 * U, top - 32 * U); c.lineTo(k + 42 * U, top + 4); c.closePath(); cut(c, stone, 2.4); }
  const r = prng(8);
  for (let row = 0; row < 6; row++) for (let k = -PAD - (row % 2) * 60 * U; k < W + PAD; k += 120 * U) { c.strokeStyle = rgba(INK, 0.22); c.lineWidth = 2 * U; c.strokeRect(k, top + (20 + row * 54) * U, 120 * U, 54 * U); if (r() < 0.3) { c.fillStyle = 'rgba(255,220,170,0.12)'; c.fillRect(k, top + (20 + row * 54) * U, 120 * U, 54 * U); } }
  // two towers and the arch between them, the light of the city through it
  const gt = y - 720 * U;
  c.beginPath(); c.rect(x - 250 * U, gt, 500 * U, 790 * U); cut(c, fall(c, gt, y, [[0, '#c98a68'], [1, '#8a5648']]), 4);
  c.beginPath(); c.rect(x - 272 * U, gt - 30 * U, 544 * U, 44 * U); cut(c, '#d9a076', 3.4);
  vault(c, x, gt - 30 * U, 330 * U, '#d9a076');
  // the doorway, and before it a torana: two carved pillars under three curling crossbars
  c.beginPath(); c.rect(x - 150 * U, y - 470 * U, 300 * U, 540 * U); cut(c, fall(c, y - 470 * U, y, [[0, '#ffcf8a'], [1, '#fff0c4']]), 3.4);
  for (const k of [-1, 1]) { c.beginPath(); c.rect(x + k * 158 * U - 24 * U, y - 560 * U, 48 * U, 630 * U); cut(c, '#d9a076', 3); for (let q = 0; q < 4; q++) { c.beginPath(); c.rect(x + k * 158 * U - 30 * U, y - (60 + q * 130) * U, 60 * U, 16 * U); cut(c, '#8f4a3e', 2.2); } }
  for (let q = 0; q < 3; q++) {
    const w = (262 - q * 6) * U, yy = y - (500 + q * 74) * U;
    c.beginPath(); c.moveTo(x - w, yy - 8 * U); c.quadraticCurveTo(x, yy - 36 * U, x + w, yy - 8 * U); c.arc(x + w, yy + 8 * U, 16 * U, -Math.PI / 2, Math.PI / 2); c.quadraticCurveTo(x, yy - 2 * U, x - w, yy + 24 * U); c.arc(x - w, yy + 8 * U, 16 * U, Math.PI / 2, -Math.PI / 2); c.closePath(); cut(c, q % 2 ? '#c98a5e' : '#e0ab7c', 3);
    if (q < 2) for (const k of [-0.62, -0.2, 0.2, 0.62]) { c.beginPath(); c.rect(x + k * w - 9 * U, yy - 66 * U, 18 * U, 44 * U); cut(c, '#b87a5c', 2); }
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + s * 212 * U, y - (110 + k * 130) * U, 21 * U, 0, Math.PI * 2); cut(c, '#e8b84a', 2.4); c.beginPath(); c.arc(x + s * 212 * U, y - (110 + k * 130) * U, 9 * U, 0, Math.PI * 2); cut(c, '#a3284e', 2); }
}

function road(c, ground, x) {
  const y = ground - 70 * U;
  c.beginPath(); c.rect(-PAD, y, LW, H + PAD - y); c.fillStyle = fall(c, y, H + 60 * U, [[0, '#b98a62'], [0.35, '#8a5f4c'], [1, '#2c1c28']]); c.fill();
  c.beginPath(); c.filter = `blur(${26 * U}px)`; c.moveTo(x - 150 * U, y + 8 * U); c.lineTo(x + 150 * U, y + 8 * U); c.lineTo(x + 900 * U, H + PAD); c.lineTo(x - 700 * U, H + PAD); c.closePath(); c.fillStyle = fall(c, y, H, [[0, 'rgba(255,223,166,0.95)'], [0.4, 'rgba(226,170,118,0.55)'], [1, 'rgba(160,100,80,0)']]); c.fill(); c.filter = 'none';
  const r = prng(55);
  for (let i = 0; i < 90; i++) { const u = r(), yy = y + u ** 1.6 * (H + PAD - y), xx = -PAD + r() * LW, q = (6 + u * 26) * U; c.beginPath(); c.ellipse(xx, yy, q, q * 0.4, 0, 0, Math.PI * 2); c.fillStyle = rgba(r() < 0.5 ? '#ffe6b8' : '#4a2c30', 0.25); c.fill(); }
}

/** The gate. ground: where the road lies (stand the puppets a little below it). sun: where the light comes from. at: where the gateway stands. */
export function cityGate(fr, t, { ground = H * 0.76, sun = [W * 0.3, H * 0.3], at = W * 0.3 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  lay(fr, 0.06, painted(`gate sky ${sun}`, (c) => { c.fillStyle = fall(c, 0, H * 0.75, [[0, '#4a4a7a'], [0.45, '#c0707a'], [0.8, '#f7b06a'], [1, '#ffe0a0']]); c.fillRect(-PAD, -PAD, LW, H + PAD * 2); glowAt(c, ...sun, 900 * U, '#ffe6a8', 0.9); c.beginPath(); c.arc(...sun, 110 * U, 0, Math.PI * 2); c.fillStyle = '#fff4d0'; c.fill(); }));
  fr.emissive((c) => { c.setTransform(LIGHT_SCALE, 0, 0, LIGHT_SCALE, 0, 0); glowAt(c, ...sun, 460 * U, '#ffd58a', 0.7); });
  lay(fr, 0.35, painted(`gate roofs ${ground}`, (c) => roofs(c, ground - 260 * U)));
  lay(fr, 0.75, painted(`gate wall ${ground} ${at}`, (c) => gate(c, ground - 60 * U, at)));
  view(fr.ctx, fr.cam, 0.75);
  for (const s of [-1, 1]) { // the banners over the gateway
    const c = fr.ctx, x = at + s * 250 * U, y = ground - 900 * U, w = drift(s + 4, t, 0.8) * 14 * U;
    c.beginPath(); c.moveTo(x, y + 150 * U); c.lineTo(x, y); c.strokeStyle = '#e8b84a'; c.lineWidth = 6 * U; c.stroke();
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 60 * U, y + w, x + 130 * U, y + 26 * U + w); c.quadraticCurveTo(x + 60 * U, y + 44 * U + w, x, y + 58 * U); c.closePath(); cut(c, '#e8702a', 2.4);
  }
  view(fr.ctx, fr.cam, 1);
  lay(fr, 1, painted(`gate road ${ground} ${at}`, (c) => road(c, ground, at)));
  moonlight(fr, sun, { rim: '#ffe6b0', shade: [62, 30, 54], warm: 0.22 });
}
