// Brahma's world, above every other: a hall that is the inside of a lotus, its petals standing round it for walls, stars where a roof
// would be. From the edge of its floor the earth can be seen far below, its days and nights going by like sparks.
import { W, H } from '../core/frame.mjs';
import { drift, rgba, shade, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { diya } from '../props/lamps.mjs';
import { view } from '../stage/camera.mjs';
import { moonlight } from '../stage/light.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars } from './pillar.mjs';
import { earthBelow } from './sunsky.mjs';

const U = H / 1920, fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const LIGHT = { rim: '#ffe2a0', shade: [34, 16, 60], warm: 0.2 };

function heaven(c, light) {
  c.fillStyle = fall(c, 0, H, [[0, '#120a34'], [0.36, '#3a1f6a'], [0.66, '#9a4a86'], [1, '#f0a878']]); c.fillRect(-PAD, -PAD, LW, LH); stars(c, 380, 91, H * 0.6); glowAt(c, light[0], light[1], 980 * U, '#ffdc98', 0.62);
}
/** One petal of the wall, standing on (x, y), w wide and h high, leaning by a. */
function petal(c, x, y, w, h, a, [deep, lit]) {
  c.save(); c.translate(x, y); c.rotate(a); const shape = () => { c.beginPath(); c.moveTo(-w * 0.3, 0); c.bezierCurveTo(-w * 0.72, -h * 0.4, -w * 0.4, -h * 0.82, 0, -h); c.bezierCurveTo(w * 0.4, -h * 0.82, w * 0.72, -h * 0.4, w * 0.3, 0); c.closePath(); };
  shape(); c.fillStyle = fall(c, -h, 0, [[0, lit], [0.5, deep], [1, shade(deep, -0.3)]]); c.fill(); c.save(); shape(); c.clip();
  for (let k = -5; k <= 5; k++) { c.beginPath(); c.moveTo(k * w * 0.05, 0); c.quadraticCurveTo(k * w * 0.16, -h * 0.5, k * w * 0.02, -h); c.strokeStyle = rgba('#fff0d8', 0.2); c.lineWidth = 5 * U; c.stroke(); } c.restore(); shape(); c.strokeStyle = INK; c.lineWidth = 4.4; c.stroke();
  c.save(); c.scale(0.9, 0.93); c.translate(0, -h * 0.02); shape(); c.strokeStyle = rgba('#ffd27a', 0.75); c.lineWidth = 4; c.stroke(); c.restore(); c.restore();
}
function wall(c, ground) {
  for (const [n, y, w, h, cols, off] of [[7, ground - 210 * U, 330, 980, ['#7a3a86', '#f0b0c0'], 0.5], [6, ground - 120 * U, 330, 700, ['#a84a80', '#ffd0c0'], 0]]) for (let k = -1; k <= n; k++) { const u = (k + off) / (n - 1) - 0.5; petal(c, W / 2 + u * 1500 * U, y, w * U, (h - Math.abs(u) * 60) * U, u * 0.5, cols); }
}
function floor(c, ground) {
  const top = ground - 130 * U; c.beginPath(); c.moveTo(-PAD, H + PAD); c.lineTo(-PAD, top + 60 * U); c.quadraticCurveTo(W / 2, top - 60 * U, W + PAD, top + 60 * U); c.lineTo(W + PAD, H + PAD); c.closePath(); c.fillStyle = fall(c, top, H + 40 * U, [[0, '#ffe0a8'], [0.24, '#e0a070'], [0.6, '#8a4a70'], [1, '#2c1640']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  c.save(); c.translate(W / 2, ground + 150 * U); c.scale(1, 0.3); // the heart of the flower, its seeds in rings
  for (const [R, n, r] of [[150, 9, 26], [290, 16, 28], [450, 23, 30], [640, 30, 32], [860, 38, 34]]) for (let k = 0; k < n; k++) { const a = (k / n + R) * TAU; c.beginPath(); c.arc(Math.cos(a) * R * U, Math.sin(a) * R * U, r * U, 0, TAU); c.fillStyle = k % 2 ? 'rgba(255,214,130,0.6)' : 'rgba(255,240,206,0.5)'; c.fill(); c.strokeStyle = rgba(INK, 0.55); c.lineWidth = 3; c.stroke(); } c.restore();
}

/** The hall. ground: where one stands; light: where Brahma sits, for the light is his. */
export function brahmaHall(fr, t, { ground = H * 0.77, light = [W * 0.7, H * 0.4] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 }; const c = fr.ctx;
  lay(fr, 0.1, painted(`brahma sky ${light}`, (p) => heaven(p, light)));
  lay(fr, 0.62, painted(`brahma wall ${ground}`, (p) => wall(p, ground)));
  view(c, fr.cam, 0.62); for (let k = 0; k < 9; k++) glowDisc(fr, c, (40 + k * 125) * U, (520 + 90 * Math.sin(k * 2.2)) * U + drift(k, t, 0.4) * 14, 34 * U, '#ffe8b0', 0.45 + 0.3 * Math.sin(t * 1.3 + k));
  lay(fr, 1, painted(`brahma floor ${ground}`, (p) => floor(p, ground)));
  view(c, fr.cam, 1); moonlight(fr, light, LIGHT);
}

/** Its lamps, hung low at the lens on their chains. Drawn after the figures. */
export function hangingLamps(fr, t, xs = [90, 990]) { const c = fr.ctx; view(c, fr.cam, 1.12); for (const [i, x] of xs.entries()) { const y = (330 + i * 70) * U, X = x * U + drift(i + 3, t, 0.4) * 10; c.beginPath(); c.moveTo(x * U, -PAD); c.lineTo(X, y - 40 * U); c.strokeStyle = INK; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#d9ab4a'; c.lineWidth = 4; c.stroke(); diya(fr, c, X, y, 74 * U, t, 40 + i); } view(c, fr.cam, 1); }

/**
 * The edge of its floor, and the earth below. earth: how high the top of the earth stands. days: how many days have gone by down there: the
 * sun and the moon run round it, and light and dark sweep over it. ground: where one stands or sits.
 */
export function brahmaEdge(fr, t, { ground = H * 0.62, earth = H * 0.74, days = 0, light = [W * 0.72, H * 0.24] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 }; const c = fr.ctx, R = 1500 * U, cy = earth + R;
  lay(fr, 0.06, painted(`brahma deep ${light}`, (p) => { p.fillStyle = fall(p, 0, H, [[0, '#0c0828'], [0.4, '#26175a'], [0.75, '#6a3a80'], [1, '#b0607a']]); p.fillRect(-PAD, -PAD, LW, LH); stars(p, 460, 37, H); glowAt(p, light[0], light[1], 760 * U, '#ffdc98', 0.4); }));
  lay(fr, 0.3, painted(`brahma earth ${Math.round(earth)}`, (p) => earthBelow(p, earth)));
  view(c, fr.cam, 0.3); c.save(); c.beginPath(); c.arc(W / 2, cy, R, 0, TAU); c.clip();
  const a = -Math.PI / 2 + ((days % 1) - 0.5) * 2.6, g = c.createRadialGradient(W / 2 + Math.cos(a) * R, cy + Math.sin(a) * R, 60 * U, W / 2 + Math.cos(a) * R, cy + Math.sin(a) * R, 820 * U); g.addColorStop(0, 'rgba(255,236,170,0.5)'); g.addColorStop(0.45, 'rgba(20,20,60,0.1)'); g.addColorStop(1, 'rgba(6,6,34,0.72)'); c.fillStyle = g; c.fillRect(-PAD, earth - 40 * U, LW, H); c.restore();
  for (const [off, col, r] of [[0, '#ffd25a', 34], [0.5, '#e8eefc', 25]]) for (let k = 0; k < 6; k++) { const q = ((days + off - k * 0.012) % 1 + 1) % 1, b = -Math.PI / 2 + (q - 0.5) * 2.6 * 0.5, X = W / 2 + Math.cos(b) * (R + 130 * U), Y = cy + Math.sin(b) * (R + 130 * U), f = 1 - k / 6; if (!k) glowDisc(fr, c, X, Y, r * 4 * U, col, 0.7); c.beginPath(); c.arc(X, Y, r * f * U, 0, TAU); c.fillStyle = rgba(col, f * f); c.fill(); if (!k) { c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); } }
  if (ground != null) lay(fr, 1, painted(`brahma edge ${ground}`, (p) => {
    // the rim of the great flower: its floor seen edge on, the outermost petals hanging over the drop
    const y = ground - 26 * U; for (const [n, off, len, col] of [[9, 0.5, 250, ['#7a3a7a', '#c87a98']], [8, 0, 190, ['#b8587e', '#ffc8b8']]]) for (let k = -2; k <= n + 1; k++) { const x = W / 2 + ((k + off) / (n - 1) - 0.5) * 1240 * U; p.save(); p.translate(x, y + 40 * U); p.beginPath(); p.moveTo(-100 * U, 0); p.bezierCurveTo(-120 * U, len * 0.6 * U, -40 * U, len * 0.9 * U, 0, len * U); p.bezierCurveTo(40 * U, len * 0.9 * U, 120 * U, len * 0.6 * U, 100 * U, 0); p.closePath(); p.fillStyle = fall(p, 0, len * U, [[0, col[0]], [1, col[1]]]); p.fill(); p.strokeStyle = INK; p.lineWidth = 4; p.stroke(); for (const q of [-0.4, 0, 0.4]) { p.beginPath(); p.moveTo(q * 150 * U, 8); p.quadraticCurveTo(q * 130 * U, len * 0.6 * U, q * 24 * U, len * 0.88 * U); p.strokeStyle = 'rgba(255,240,216,0.28)'; p.lineWidth = 4; p.stroke(); } p.restore(); }
    p.beginPath(); p.moveTo(-PAD, y - 30 * U); p.quadraticCurveTo(W / 2, y - 64 * U, W + PAD, y - 30 * U); p.lineTo(W + PAD, y + 56 * U); p.quadraticCurveTo(W / 2, y + 84 * U, -PAD, y + 56 * U); p.closePath(); p.fillStyle = fall(p, y - 60 * U, y + 80 * U, [[0, '#ffe0a8'], [0.6, '#d89a78'], [1, '#8a4a70']]); p.fill(); p.strokeStyle = INK; p.lineWidth = 4; p.stroke();
    for (let x = -PAD; x < W + PAD; x += 46 * U) { p.beginPath(); p.ellipse(x, y + 20 * U + 12 * U * Math.sin(x), 13 * U, 5 * U, 0, 0, TAU); p.fillStyle = 'rgba(255,244,210,0.6)'; p.fill(); p.strokeStyle = 'rgba(60,30,40,0.5)'; p.lineWidth = 2; p.stroke(); }
  }));
  view(c, fr.cam, 1); moonlight(fr, light, LIGHT);
}
