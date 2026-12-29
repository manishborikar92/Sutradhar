// Indra's own dart, the Vasavi Shakti, which cannot be baffled and comes back to his hand (Mahabharata, Vana Parva
// 308): a short lance with a broad leaf of a blade, blazing from end to end.
import { INK, paint, line } from '../rig/paint.mjs';
import { drift, shade, TAU } from '../core/math.mjs';
import { flame } from './lamps.mjs';
import { glowDisc } from './sky.mjs';

const FIRE = ['#7a3fd0', '#ffb040', '#fffbe0'];

/** Drawn along +x, its grip at the origin, its point at 0.62 s; s: its length. power: how hard it burns, 0 cold .. 1. */
export function shakti(fr, c, s, t, { power = 1 } = {}) {
  if (power > 0) {
    glowDisc(fr, c, s * 0.3, 0, s * (0.72 + 0.05 * Math.sin(t * 6)), '#a878ff', 0.42 * power); glowDisc(fr, c, s * 0.42, 0, s * 0.4, '#ffd27a', 0.85 * power);
    for (let k = 0; k < 8; k++) { c.save(); c.translate(s * (0.5 - k * 0.12), 0); c.rotate(-Math.PI / 2 - 0.42 * (k % 2 ? 1 : -1) + drift(k + 5, t, 2.4) * 0.35); flame(c, s * (0.15 - k * 0.011) * (0.5 + 0.5 * power), t, k * 9 + 2, {}, FIRE); c.restore(); }
  }
  line(c, [[-s * 0.38, 0], [s * 0.3, 0]], INK, s * 0.052, {}); line(c, [[-s * 0.38, 0], [s * 0.3, 0]], '#d9a43a', s * 0.032, {});
  for (const x of [-0.34, -0.1, 0.1, 0.27]) line(c, [[s * x, -s * 0.026], [s * x, s * 0.026]], '#6a2f8a', s * 0.02, {});
  c.beginPath(); c.moveTo(s * 0.27, 0); c.bezierCurveTo(s * 0.3, -s * 0.12, s * 0.45, -s * 0.09, s * 0.62, 0); c.bezierCurveTo(s * 0.45, s * 0.09, s * 0.3, s * 0.12, s * 0.27, 0); c.closePath(); paint(c, '#fff3c8', {}, { width: 3 });
  c.beginPath(); c.moveTo(s * 0.29, 0); c.bezierCurveTo(s * 0.34, -s * 0.05, s * 0.44, -s * 0.04, s * 0.55, 0); c.bezierCurveTo(s * 0.44, s * 0.04, s * 0.34, s * 0.05, s * 0.29, 0); c.closePath(); c.fillStyle = shade('#ffb43a', 0.1); c.fill();
  c.beginPath(); c.arc(-s * 0.38, 0, s * 0.032, 0, TAU); paint(c, '#d9a43a', {}, { width: 2.4 });
  for (const q of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.25, q * s * 0.015); c.quadraticCurveTo(s * 0.23, q * s * 0.09, s * 0.32, q * s * 0.115); c.quadraticCurveTo(s * 0.285, q * s * 0.06, s * 0.3, q * s * 0.02); c.closePath(); paint(c, '#e8b53a', {}, { width: 2.2 }); }
}
