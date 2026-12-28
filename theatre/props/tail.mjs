// A monkey's long tail, laid where the scene wants it: across a path, round a rock, up in the air. A thick furred
// rope that thins towards its tuft, drawn along a curve, with its shadow under it when it lies on the ground.
import { INK } from '../rig/paint.mjs';
import { prng, shade, tint, rgba, lerp } from '../core/math.mjs';

/** Points along a smooth curve through pts, evenly enough spaced to draw fur on. */
export function bend(pts, n = 16) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  }
  return [...out, pts.at(-1)];
}

/** pts: from the root to the tip. w: how thick it is at the root; end: at the tuft, as a share of w. ground: it lies
 * on the ground and shades it. glow: 0..1 a light of its own. */
export function longTail(c, pts, { w = 58, end = 0.62, fur = '#b8a88c', tuft = '#ddd6c8', light = '#ffe8b8', ground = true, glow = 0 } = {}) {
  const P = bend(pts), n = P.length - 1, r = prng(23), at = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { p: P[i], n: [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], h: (w / 2) * lerp(1, end, i / n) }; };
  const Q = P.map((_, i) => at(i)), side = (s, grow = 0) => Q.map(({ p, n: q, h }) => [p[0] + q[0] * (h + grow) * s, p[1] + q[1] * (h + grow) * s]);
  const body = (grow = 0) => { c.beginPath(); for (const q of side(1, grow)) c.lineTo(...q); for (const q of side(-1, grow).reverse()) c.lineTo(...q); c.closePath(); };
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  if (ground) { c.save(); c.translate(0, w * 0.34); body(w * 0.08); c.fillStyle = 'rgba(8,14,12,0.42)'; c.fill(); c.restore(); }
  if (glow > 0) { c.save(); c.globalCompositeOperation = 'screen'; for (const g of [0.9, 0.5]) { body(w * g); c.fillStyle = rgba(light, 0.16 * glow); c.fill(); } c.restore(); }
  // the tuft at the tip
  const tip = Q[n], dir = Math.atan2(P[n][1] - P[n - 3][1], P[n][0] - P[n - 3][0]);
  c.save(); c.translate(...tip.p); c.rotate(dir);
  for (const [a, L] of [[-0.75, 0.9], [0.75, 0.9], [-0.36, 1.25], [0.36, 1.25], [0, 1.5]]) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-w * 0.3, -w * 0.3); c.quadraticCurveTo(w * L * 0.6, -w * 0.4, w * L, 0); c.quadraticCurveTo(w * L * 0.6, w * 0.4, -w * 0.3, w * 0.3); c.closePath(); c.fillStyle = tuft; c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); c.restore(); }
  c.restore();
  body(); c.fillStyle = fur; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
  c.save(); body(); c.clip();
  c.beginPath(); Q.forEach(({ p, n: q, h }) => c.lineTo(p[0] + q[0] * h * 0.62, p[1] + q[1] * h * 0.62)); c.strokeStyle = rgba(shade(fur, -0.4), 0.34); c.lineWidth = w * 0.3; c.stroke();
  c.beginPath(); Q.forEach(({ p, n: q, h }) => c.lineTo(p[0] - q[0] * h * 0.62, p[1] - q[1] * h * 0.62)); c.strokeStyle = rgba(tint(fur, light, 0.6), 0.8); c.lineWidth = w * 0.24; c.stroke();
  for (let i = 1; i < n; i++) for (let k = 0; k < 4; k++) { // the lie of the fur, towards the tip
    const { p, n: q, h } = Q[i], s = (r() * 2 - 1) * 0.9, e = Q[Math.min(n, i + 1)].p, L = 0.5 + r() * 0.8, dx = (e[0] - p[0]) * L, dy = (e[1] - p[1]) * L, x = p[0] + q[0] * h * s, y = p[1] + q[1] * h * s;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx + q[0] * s * 3, y + dy + q[1] * s * 3); c.strokeStyle = rgba(k % 2 ? INK : tint(fur, '#fff6e0', 0.5), 0.34); c.lineWidth = 2; c.stroke();
  }
  c.restore(); c.restore();
}

/** Where on the curve a hand would take hold: u 0 the root .. 1 the tip, on its near or far edge. */
export function on(pts, u, { w = 58, end = 0.62, edge = 0 } = {}) {
  const P = bend(pts), i = Math.round(u * (P.length - 1)), a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = (w / 2) * lerp(1, end, u) * edge;
  return [P[i][0] - (b[1] - a[1]) / L * h, P[i][1] + (b[0] - a[0]) / L * h];
}
