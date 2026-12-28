// Prints left in snow: a person's bare feet, and a dog's paws beside them.
import { rgba } from '../core/math.mjs';

const DENT = '#33475f';
function dent(c, path, color, lit) {
  c.save(); c.translate(0, 2.5); path(); c.fillStyle = rgba(lit, 0.9); c.fill(); c.restore(); // the far lip of the dent catches the light
  path(); c.fillStyle = rgba(color, 0.8); c.fill();
}

/** One bare footprint, toes to +x. */
export function footprint(c, s, { color = DENT, lit = '#ffffff' } = {}) {
  dent(c, () => { c.beginPath(); c.moveTo(-34 * s, 0); c.bezierCurveTo(-34 * s, -15 * s, -14 * s, -12 * s, 2 * s, -13 * s); c.bezierCurveTo(22 * s, -19 * s, 34 * s, -12 * s, 32 * s, 2 * s); c.bezierCurveTo(30 * s, 16 * s, 12 * s, 14 * s, -4 * s, 7 * s); c.bezierCurveTo(-18 * s, 13 * s, -34 * s, 13 * s, -34 * s, 0); c.closePath(); }, color, lit);
  for (let k = 0; k < 5; k++) dent(c, () => { c.beginPath(); c.ellipse((43 - k * k * 1.1) * s, (-11 + k * 6.6) * s, (k ? 5 : 7.4) * s, (k ? 3.4 : 5) * s, 0, 0, Math.PI * 2); }, color, lit);
}

/** One paw print, toes to +x. */
export function pawprint(c, s, { color = DENT, lit = '#ffffff' } = {}) {
  dent(c, () => { c.beginPath(); c.ellipse(-4 * s, 0, 9 * s, 10 * s, 0, 0, Math.PI * 2); }, color, lit);
  for (const [x, y] of [[7, -11], [13, -4], [13, 4], [7, 11]]) dent(c, () => { c.beginPath(); c.ellipse(x * s, y * s, 5 * s, 3.8 * s, 0, 0, Math.PI * 2); }, color, lit);
}

/**
 * A track over the ground from a to b, flattened as ground is seen (`flat`), its prints growing from s0 to s1 as it
 * comes nearer. kind: 'foot' or 'paw'; upTo: 0..1, how much of it has been walked; cover: 0..1, snow filling it.
 */
export function track(c, a, b, { kind = 'foot', step = 92, s0 = 1, s1 = 1, flat = 0.42, upTo = 1, cover = 0, bend = 0, ...o } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], gap = kind === 'foot' ? 17 : 11;
  for (let d = step * 0.4, k = 0; d < L * upTo; k++) {
    const u = d / L, s = s0 + (s1 - s0) * u, q = (k % 2 ? 1 : -1) * gap * s, w = Math.sin(u * Math.PI) * bend;
    c.save(); c.globalAlpha *= 1 - cover * 0.92;
    c.translate(a[0] + dir[0] * d - dir[1] * q + w, a[1] + dir[1] * d + dir[0] * q * flat); c.scale(1, flat); c.rotate(Math.atan2(dir[1] / flat, dir[0]));
    (kind === 'foot' ? footprint : pawprint)(c, s, o); c.restore();
    d += step * s * (0.45 + 0.55 * Math.hypot(dir[0], dir[1])) ;
  }
}
