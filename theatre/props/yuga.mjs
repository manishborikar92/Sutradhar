// The wheel of the four ages, and the string of beads that counts its turns. The ages keep the colours the Bhagavata gives
// the Lord in each (11.5.20-27): white, red, yellow and dark.
import { INK, paint, topLight } from '../rig/paint.mjs';
import { rgba, shade, clamp, TAU } from '../core/math.mjs';
import { glowDisc } from './sky.mjs';

export const AGES = ['#f4ecd8', '#c8452e', '#e8b23a', '#33426e'];
const GOLD = '#d9ab4a';

/** The wheel, r across from its middle at the origin. turn: how far it has gone, in turns (one is the four ages); the age at the top is lit. blur: 0..1, how fast it looks. */
export function yugaWheel(fr, c, r, turn, { blur = 0, glow = 1 } = {}) {
  glowDisc(fr, c, 0, 0, r * 1.9, '#ffd890', 0.45 * glow);
  c.beginPath(); c.arc(0, 0, r * 1.1, 0, TAU); paint(c, GOLD, {}, { width: 5, grad: topLight(c, GOLD, -r, r, 0.28) });
  for (let k = 0; k < 36; k++) { const a = (k / 36 + turn) * TAU; c.beginPath(); c.arc(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, r * 0.024, 0, TAU); c.fillStyle = k % 9 ? '#fbf4e2' : '#c8322a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); }
  c.save(); c.rotate(turn * TAU);
  for (let k = 0; k < 4; k++) {
    const a0 = (-k / 4 - 0.375) * TAU, a1 = a0 + TAU / 4; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, a0, a1); c.closePath(); paint(c, AGES[k], {}, { width: 4 });
    c.save(); c.rotate(a0 + TAU / 8); const light = k === 3 ? '#9ab0e8' : k === 0 ? '#c8862e' : '#fff0c4'; // each age has its own figure: the lotus whole, then losing a petal at every step
    for (let q = 0; q < 8 - k * 2; q++) { c.save(); c.translate(r * 0.63, 0); c.rotate((q / (8 - k * 2)) * TAU); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-r * 0.07, -r * 0.1, 0, -r * 0.2); c.quadraticCurveTo(r * 0.07, -r * 0.1, 0, 0); c.fillStyle = light; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.restore(); }
    c.beginPath(); c.arc(r * 0.63, 0, r * 0.045, 0, TAU); c.fillStyle = shade(light, -0.3); c.fill(); c.restore();
  }
  c.restore();
  if (blur > 0) for (let i = 0; i < 20; i++) { const a = i * 2.4 + turn * TAU, q = r * (0.25 + (i % 10) * 0.075); c.beginPath(); c.arc(0, 0, q, a, a + 0.5 + blur); c.strokeStyle = rgba(i % 2 ? '#fff6dc' : '#2a1a20', 0.3 * blur); c.lineWidth = r * 0.03; c.stroke(); }
  c.beginPath(); c.arc(0, 0, r * 0.2, 0, TAU); paint(c, GOLD, {}, { width: 4, grad: topLight(c, GOLD, -r * 0.2, r * 0.2, 0.3) }); c.beginPath(); c.arc(0, 0, r * 0.09, 0, TAU); paint(c, '#c8322a', {}, { width: 3 });
}

/** n beads on a string round an oval of [rx, ry] at the origin; the first `lit` have been told, each with its light. */
export function beads(fr, c, [rx, ry], lit, { n = 27, r = 21 } = {}) {
  const at = (k) => { const a = (-0.25 + (k + 0.5) / n) * TAU; return [Math.cos(a) * rx, Math.sin(a) * ry]; };
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#c8322a'; c.lineWidth = 3.6; c.stroke();
  for (let k = 0; k < n; k++) { const [x, y] = at(k), on = clamp(lit - k); if (on > 0) glowDisc(fr, c, x, y, r * 3.2, '#ffd070', 0.75 * on); c.beginPath(); c.arc(x, y, r * (1 + 0.16 * on), 0, TAU); paint(c, on > 0.5 ? '#ffd56a' : '#6a3420', {}, { width: 3 }); c.beginPath(); c.arc(x - r * 0.3, y - r * 0.34, r * 0.28, 0, TAU); c.fillStyle = rgba('#fffaf0', 0.35 + 0.5 * on); c.fill(); }
}
