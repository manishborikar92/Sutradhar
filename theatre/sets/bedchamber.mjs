// A king's sleeping room by night: a wide arched window open on the stars and the river, a hanging lamp, a low couch.
import { W, H } from '../core/frame.mjs';
import { drift, clamp, lerp, rgba, shade, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { flame } from '../props/lamps.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars } from './pillar.mjs';

const U = H / 1920;
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const ink = (c, w = 3.4) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
/** The window's opening: an arch that rises to a point, its sill at y1. */
const arch = (c, x, y0, y1, w) => { c.beginPath(); c.moveTo(x - w, y1); c.lineTo(x - w, y0 + w * 1.02); c.bezierCurveTo(x - w, y0 + w * 0.42, x - w * 0.5, y0 + w * 0.34, x - w * 0.24, y0 + w * 0.22); c.quadraticCurveTo(x - w * 0.05, y0 + w * 0.13, x, y0); c.quadraticCurveTo(x + w * 0.05, y0 + w * 0.13, x + w * 0.24, y0 + w * 0.22); c.bezierCurveTo(x + w * 0.5, y0 + w * 0.34, x + w, y0 + w * 0.42, x + w, y0 + w * 1.02); c.lineTo(x + w, y1); c.closePath(); };

function wall(c, ground, win) {
  const top = ground - 96 * U, [x, w, y0, y1] = win;
  // the wall round the window: painted whole, then the opening cut out of it
  c.fillStyle = fall(c, -PAD, top, [[0, '#1c1430'], [0.6, '#3a2444'], [1, '#54303e']]); c.fillRect(-PAD, -PAD, LW, top + PAD);
  for (let yy = 150 * U; yy < top; yy += 150 * U) for (let k = -9; k <= 9; k++) { const q = W / 2 + (k + (Math.round(yy / (150 * U)) % 2) / 2) * 140 * U; c.save(); c.translate(q, yy); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.ellipse(0, -13 * U, 4.6 * U, 11 * U, 0, 0, TAU); c.fillStyle = rgba('#d89a5a', 0.17); c.fill(); } c.restore(); }
  c.beginPath(); c.rect(-PAD, top - 170 * U, LW, 170 * U); c.fillStyle = '#5e2c34'; c.fill(); ink(c); c.beginPath(); c.rect(-PAD, top - 186 * U, LW, 22 * U); c.fillStyle = '#c08a40'; c.fill(); ink(c, 3);
  arch(c, x, y0 - 44 * U, y1 + 30 * U, w + 40 * U); c.fillStyle = fall(c, y0, y1, [[0, '#d8a054'], [1, '#8a5430']]); c.fill(); ink(c, 4.4);
  arch(c, x, y0, y1, w); c.save(); c.globalCompositeOperation = 'destination-out'; c.fill(); c.restore(); arch(c, x, y0, y1, w); ink(c, 4.4);
  for (const m of [-1, 1]) for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x + m * (w + 20 * U), y1 - (20 + k * 62) * U, 5.4 * U, 0, TAU); c.fillStyle = '#fff0c4'; c.fill(); ink(c, 1.8); }
  c.beginPath(); c.rect(x - w - 70 * U, y1 + 4 * U, (w + 70 * U) * 2, 40 * U); c.fillStyle = '#d8a054'; c.fill(); ink(c);
  // curtains gathered back at its sides
  for (const m of [-1, 1]) { const q = x + m * (w + 92 * U); c.beginPath(); c.moveTo(q - 76 * U, y0 - 150 * U); c.lineTo(q + 76 * U, y0 - 150 * U); c.quadraticCurveTo(q + 58 * U, y0 + 260 * U, q + m * 28 * U, y0 + 470 * U); c.quadraticCurveTo(q + 66 * U, y1 - 60 * U, q + 62 * U, top); c.lineTo(q - 62 * U, top); c.quadraticCurveTo(q - 60 * U, y1 - 60 * U, q + m * 8 * U, y0 + 470 * U); c.quadraticCurveTo(q - 60 * U, y0 + 260 * U, q - 76 * U, y0 - 150 * U); c.closePath(); c.fillStyle = fall(c, y0, top, [[0, '#a83a34'], [1, '#6a1f2c']]); c.fill(); ink(c); for (const d of [-36, 0, 36]) { c.beginPath(); c.moveTo(q + d * U, y0 - 146 * U); c.quadraticCurveTo(q + d * 0.8 * U, y0 + 260 * U, q + (m * 18 + d * 0.3) * U, y0 + 466 * U); c.strokeStyle = rgba(INK, 0.4); c.lineWidth = 3; c.stroke(); } c.beginPath(); c.roundRect(q + m * 18 * U - 34 * U, y0 + 456 * U, 68 * U, 24 * U, 10 * U); c.fillStyle = '#e2b13a'; c.fill(); ink(c, 3); }
  // the floor
  c.fillStyle = fall(c, top, H + 60 * U, [[0, '#7a4a48'], [0.4, '#4a2c3c'], [1, '#170d1c']]); c.fillRect(-PAD, top, LW, H + PAD - top); c.beginPath(); c.moveTo(-PAD, top); c.lineTo(W + PAD, top); ink(c, 4);
  for (let row = 0, y = top; y < H + PAD; row++) { const h = (34 + row * 26) * U; for (let k = -9; k <= 9; k++) { const q = W / 2 + (k + (row % 2) / 2) * (150 + row * 44) * U; c.beginPath(); c.moveTo(q, y); c.lineTo(q + (q - W / 2) * 0.06, y + h); c.strokeStyle = rgba(INK, 0.4); c.lineWidth = 2.6; c.stroke(); } y += h; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.stroke(); }
}

/** The couch: its top, where one lies, runs along (x, y), w long. */
export function couch(c, x, y, w) {
  const h = 120 * U; c.save(); c.translate(x, y);
  for (const m of [-1, 1]) { c.beginPath(); c.moveTo(m * (w / 2 - 34 * U) - 18 * U, 30 * U); c.quadraticCurveTo(m * (w / 2 - 34 * U) - 30 * U, h * 0.7, m * (w / 2 - 34 * U) - 14 * U, h); c.lineTo(m * (w / 2 - 34 * U) + 14 * U, h); c.quadraticCurveTo(m * (w / 2 - 34 * U) + 30 * U, h * 0.7, m * (w / 2 - 34 * U) + 18 * U, 30 * U); c.closePath(); c.fillStyle = '#b8803a'; c.fill(); ink(c); }
  c.beginPath(); c.roundRect(-w / 2, 22 * U, w, 42 * U, 8 * U); c.fillStyle = '#c99240'; c.fill(); ink(c); for (let q = -w / 2 + 24 * U; q < w / 2 - 10 * U; q += 34 * U) { c.beginPath(); c.arc(q, 43 * U, 8 * U, 0, TAU); c.fillStyle = '#8a2f2c'; c.fill(); ink(c, 2); }
  c.beginPath(); c.roundRect(-w / 2 + 6 * U, -14 * U, w - 12 * U, 40 * U, 18 * U); c.fillStyle = '#e8dcc0'; c.fill(); ink(c);
  c.beginPath(); c.moveTo(-w * 0.08, -14 * U); c.lineTo(w / 2 - 22 * U, -14 * U); c.lineTo(w / 2 - 12 * U, 78 * U); for (let k = 0; k <= 10; k++) c.lineTo(lerp(w / 2 - 12 * U, -w * 0.06, k / 10), (k % 2 ? 92 : 78) * U); c.closePath(); c.fillStyle = fall(c, -14 * U, 92 * U, [[0, '#3f5a9a'], [1, '#22346a']]); c.fill(); ink(c); c.restore();
}
/** The bolster under the head, drawn over the couch at (x, y). */
export function bolster(c, x, y, s = 1) { c.save(); c.translate(x, y); c.scale(s * U, s * U); c.beginPath(); c.roundRect(-74, -58, 148, 62, 30); c.fillStyle = shade('#b8382e', 0.05); c.fill(); ink(c); for (const q of [-58, 58]) { c.beginPath(); c.ellipse(q, -27, 13, 28, 0, 0, TAU); c.fillStyle = '#e2b13a'; c.fill(); ink(c, 2.8); } c.restore(); }

/** The room. ground: where one stands. window: [x, half its width, top, sill]. light: 0 night .. 1, a light growing in the window that is not the moon's. */
export function bedChamber(fr, t, { ground = H * 0.77, window: win = [W * 0.5, 270 * U, 330 * U, 1010 * U], light = 0, lamp = W * 0.86 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, k = clamp(light), sun = [win[0], win[2] + 330 * U];
  lay(fr, 0.08, painted('chamber sky', (p) => { p.fillStyle = fall(p, 0, H * 0.6, [[0, '#070b22'], [0.6, '#1a2758'], [1, '#46507e']]); p.fillRect(-PAD, -PAD, LW, LH); stars(p, 420, 61, H * 0.56); p.beginPath(); for (let x = -PAD; x <= W + PAD; x += 16) p.lineTo(x, (930 - 26 * Math.sin(x / (90 * U)) - 18 * Math.sin(x / (37 * U))) * U); p.lineTo(W + PAD, H); p.lineTo(-PAD, H); p.closePath(); p.fillStyle = '#131a3a'; p.fill(); }));
  if (k > 0) { view(c, fr.cam, 0.08); glowAt(c, ...sun, 760 * U, '#ffb040', 0.95 * k); glowAt(c, ...sun, 360 * U, '#fff0b0', 0.9 * k); c.beginPath(); c.arc(...sun, lerp(20, 128, k) * U, 0, TAU); c.fillStyle = rgba('#fff6cc', k); c.fill(); glowDisc(fr, c, ...sun, 700 * U, '#ffb850', 0.6 * k); }
  lay(fr, 1, painted(`chamber wall ${ground} ${win}`, (p) => wall(p, ground, win))); view(c, fr.cam, 1);
  if (k > 0) { c.save(); c.globalCompositeOperation = 'screen'; const g = c.createRadialGradient(...sun, 100 * U, ...sun, 1100 * U); g.addColorStop(0, rgba('#ffb040', 0.5 * k)); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(-PAD, -PAD, LW, LH); c.restore(); }
  if (lamp != null) { const x = lamp + drift(4, t, 0.4) * 8, y = 420 * U; c.beginPath(); c.moveTo(lamp, -PAD); c.lineTo(x, y - 40 * U); ink(c, 5); c.beginPath(); c.moveTo(x - 44 * U, y); c.quadraticCurveTo(x, y + 48 * U, x + 44 * U, y); c.closePath(); c.fillStyle = '#d8a040'; c.fill(); ink(c); c.beginPath(); c.moveTo(x - 40 * U, y); c.lineTo(x, y - 42 * U); c.lineTo(x + 40 * U, y); ink(c, 3); c.save(); c.translate(x, y + 2 * U); flame(c, 24 * U, t, 9); c.restore(); glowDisc(fr, c, x, y - 14 * U, 260 * U, '#ffb050', 0.6); }
  moonlight(fr, k > 0.3 ? sun : [win[0], win[2] + 200 * U], k > 0.3 ? { rim: '#ffdc90', shade: [40, 12, 30], warm: 0.3 } : { rim: '#c8d4ff', shade: [10, 8, 34], warm: 0.2 });
}
