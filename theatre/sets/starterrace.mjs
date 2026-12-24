// The moon's own house: a marble terrace above the clouds, its arches open to the stars, star lamps hanging
// in them. And the open sky beyond it, with only cloud to stand on. Both are lit by whoever shines there.
import { W, H } from '../core/frame.mjs';
import { prng, drift, clamp, rgba, shade, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { starLamp } from '../props/moon.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars, clouds } from './pillar.mjs';
import { moonOver, starWheel } from './nightsea.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

function heavens(c) {
  c.fillStyle = fall(c, -PAD, H, [[0, '#080a28'], [0.45, '#1a2060'], [0.8, '#40438c'], [1, '#7a6aa0']]); c.fillRect(-PAD, -PAD, LW, LH);
  const r = prng(71); // the pale river of stars, slantwise
  for (let i = 0; i < 60 * MANY; i++) { const u = r(), x = -PAD + u * LW, y = H * (0.42 - u * 0.36) + (r() - 0.5) * 260 * U; glowAt(c, x, y, (80 + r() * 170) * U, i % 3 ? '#8a9ae0' : '#d8a8c8', 0.13); }
  stars(c, 560, 43, H * 0.8);
}

const BAY = 460 * U;
/** The arcade: slender pillars, and arches cut in nine scallops. */
function arcade(c, ground) {
  const top = ground - 1130 * U, spring = ground - 690 * U;
  c.beginPath(); c.rect(-PAD, -PAD, LW, spring + PAD);
  for (let k = -3; k < 7; k++) {
    const x0 = W / 2 - BAY / 2 + (k - 1) * BAY + 26 * U, w = BAY - 52 * U, cx = x0 + w / 2; if (x0 > W + PAD || x0 + w < -PAD) continue;
    c.moveTo(x0, spring); for (let i = 1; i <= 54; i++) { const a = Math.PI * (1 - i / 54), R = 1 - 0.09 * Math.abs(Math.sin((i / 54) * Math.PI * 9)); c.lineTo(cx + Math.cos(a) * w * 0.5 * R, spring - Math.sin(a) * 330 * U * R); } c.closePath();
  }
  c.fillStyle = fall(c, top - 200 * U, spring, [[0, '#3a3a78'], [0.6, '#7a7ab4'], [1, '#b4b0d4']]); c.fill('evenodd'); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  for (const [y, h, col] of [[top - 40 * U, 34 * U, '#c8c2dc'], [top + 4 * U, 14 * U, '#d9b45a']]) { c.fillStyle = col; c.fillRect(-PAD, y, LW, h); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(-PAD, y, LW, h); }
  for (let x = -PAD; x < W + PAD; x += 46 * U) { c.beginPath(); c.arc(x, top + 44 * U, 9 * U, 0, TAU); c.fillStyle = '#e8c878'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke(); }
  for (let k = -3; k < 8; k++) {
    const x = W / 2 - BAY / 2 + (k - 1) * BAY; if (x < -PAD || x > W + PAD) continue;
    const g = c.createLinearGradient(x - 26 * U, 0, x + 26 * U, 0); g.addColorStop(0, '#8a88b8'); g.addColorStop(0.35, '#e4e0ee'); g.addColorStop(1, '#6a6a9c');
    c.fillStyle = g; c.fillRect(x - 22 * U, spring, 44 * U, ground - spring); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x - 22 * U, spring, 44 * U, ground - spring);
    for (const [y, w, h] of [[spring - 6 * U, 82, 26], [spring + 24 * U, 62, 14], [ground - 150 * U, 58, 14], [ground - 60 * U, 78, 60]]) { c.fillStyle = '#c4bed8'; c.fillRect(x - w * U / 2, y, w * U, h * U); c.strokeRect(x - w * U / 2, y, w * U, h * U); }
    c.save(); c.translate(x, spring + 90 * U); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(0, i * 40 * U, 6 * U, 0, TAU); c.fillStyle = '#d9b45a'; c.fill(); } c.restore();
  }
}

/** The balustrade of pierced marble and the inlaid floor before it. */
function floor(c, ground) {
  const top = ground - 100 * U, rail = top - 128 * U;
  c.fillStyle = 'rgba(150,148,196,0.9)'; c.fillRect(-PAD, rail, LW, 20 * U); c.fillRect(-PAD, top - 20 * U, LW, 22 * U); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(-PAD, rail, LW, 20 * U);
  for (let x = -PAD; x < W + PAD; x += 58 * U) { c.beginPath(); c.moveTo(x, rail + 20 * U); c.quadraticCurveTo(x + 29 * U, rail + 64 * U, x, top - 20 * U); c.moveTo(x + 58 * U, rail + 20 * U); c.quadraticCurveTo(x + 29 * U, rail + 64 * U, x + 58 * U, top - 20 * U); c.strokeStyle = INK; c.lineWidth = 11 * U; c.stroke(); c.strokeStyle = '#b8b4da'; c.lineWidth = 6 * U; c.stroke(); }
  c.fillStyle = fall(c, top, H + 80 * U, [[0, '#a8a6cc'], [0.3, '#6a6aa2'], [1, '#1c1c48']]); c.fillRect(-PAD, top, LW, H + PAD - top); c.beginPath(); c.moveTo(-PAD, top); c.lineTo(W + PAD, top); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  for (let row = 0, y = top; y < H + PAD; row++) { // lozenges of dark and pale stone, wider towards us
    const h = (34 + row * 20) * U, w = (150 + row * 62) * U;
    for (let k = -8; k <= 8; k++) { const x = W / 2 + (k + (row % 2) / 2) * w; if (x < -PAD - w || x > W + PAD + w) continue; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w / 2, y + h); c.lineTo(x, y + h * 2); c.lineTo(x - w / 2, y + h); c.closePath(); c.fillStyle = k % 2 ? 'rgba(232,228,246,0.13)' : 'rgba(20,20,62,0.16)'; c.fill(); c.strokeStyle = 'rgba(24,20,54,0.42)'; c.lineWidth = 2.4; c.stroke(); }
    y += h;
  }
}

/**
 * The terrace. ground: where the floor lies. light: how bright the one who shines there is, 0..1; from: where they
 * stand. lamps: 0..1, how many of the hanging stars are lit (they go out from the sides inward).
 */
export function starTerrace(fr, t, { ground = H * 0.76, light = 1, from = [W * 0.5, H * 0.34], lamps = 1 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx;
  lay(fr, 0.06, painted('terrace sky', heavens));
  lay(fr, 0.2, painted(`terrace clouds ${ground}`, (p) => clouds(p, { y: ground - 330 * U, r0: 130 * U, color: '#5a5e9e', light: '#dcd8f4', n: 26, seed: 15 })), drift(6, t, 0.05) * 60);
  lay(fr, 0.7, painted(`terrace arches ${ground}`, (p) => arcade(p, ground - 90 * U)));
  view(c, fr.cam, 0.7);
  for (let k = -2; k <= 2; k++) for (const [dx, len, r] of [[0, 250, 30], [-104, 170, 19], [104, 186, 19]]) {
    const x = W / 2 + k * BAY + dx * U, y0 = ground - 1100 * U, on = clamp((lamps * 1.3 - Math.abs(x - W / 2) / (W * 0.62)) * 4), a = drift(k * 7 + dx, t, 0.4) * 0.05;
    c.save(); c.translate(x, y0); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, len * U); c.strokeStyle = rgba(INK, 0.8); c.lineWidth = 3; c.stroke(); c.translate(0, (len + r) * U); starLamp(fr, c, r * U, on, a * 3); c.restore();
  }
  lay(fr, 1, painted(`terrace floor ${ground}`, (p) => floor(p, ground)));
  if (light > 0.02) { c.save(); c.translate(from[0], ground + 50 * U); c.scale(1, 0.26); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 760 * U, '#fff0d0', 0.42 * light); c.restore(); }
  moonOver(fr, from, light);
}

/**
 * The open sky above the clouds. ground: how high the near bank of cloud lies (stand on it), or null for sky only.
 * turn: how far round the stars have gone, in turns; light and from as on the terrace.
 */
export function openSky(fr, t, { ground = H * 0.76, light = 1, from = [W * 0.5, H * 0.3], turn = 0 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx;
  lay(fr, 0.06, painted('terrace sky', heavens));
  if (turn) { view(c, fr.cam, 0.06); starWheel(c, turn); }
  view(c, fr.cam, 0.06); if (light > 0.02) glowAt(c, ...from, 1000 * U, '#ffe7b8', 0.4 * light);
  if (ground == null) view(c, fr.cam, 1);
  else {
    lay(fr, 0.4, painted(`open far clouds ${ground}`, (p) => clouds(p, { y: ground - 150 * U, r0: 150 * U, color: '#565a98', light: '#d0ccee', n: 22, seed: 27 })), drift(8, t, 0.06) * 70);
    lay(fr, 1, painted(`open near clouds ${ground}`, (p) => clouds(p, { y: ground + 70 * U, r0: 150 * U, color: '#9a9cc8', light: '#fff6e4', n: 20, seed: 33, deep: 700 })), drift(9, t, 0.06) * 14);
  }
  moonOver(fr, from, light);
}

/** Cloud at the lens. Drawn last. */
export function lensClouds(fr, t, { y = H + 40 * U } = {}) {
  lay(fr, 1.4, painted(`open lens clouds ${y}`, (p) => clouds(p, { y, r0: 170 * U, color: shade('#4a4c88', -0.25), light: '#8a88b8', n: 14, seed: 5, deep: 500 }), 7), drift(12, t, 0.09) * 60);
}
