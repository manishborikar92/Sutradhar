// Lightning: a forked bolt from one point to another, its path its own (seed) and new with every flash.
import { prng, rgba } from '../core/math.mjs';

/** The jagged way from a to b: halved again and again, each middle pushed aside. */
export function jag(a, b, seed, rough = 0.16, depth = 6) {
  const r = prng(seed); let P = [a, b];
  for (let k = 0; k < depth; k++) P = P.flatMap((p, i) => { const q = P[i + 1]; if (!q) return [p]; const dx = q[0] - p[0], dy = q[1] - p[1], m = (r() - 0.5) * 2 * rough; return [p, [(p[0] + q[0]) / 2 - dy * m, (p[1] + q[1]) / 2 + dx * m]]; });
  return P;
}

/** alpha: 0 gone, 1 full; w: how thick it is at its root; forks: how many break away from it. */
export function bolt(fr, ctx, a, b, seed, { alpha = 1, w = 12, forks = 4, color = '#9fd7ff', core = '#ffffff' } = {}) {
  if (alpha <= 0.01) return;
  const r = prng(seed + 5), main = jag(a, b, seed), L = Math.hypot(b[0] - a[0], b[1] - a[1]), lines = [[main, 1]];
  for (let k = 0; k < forks; k++) { const p = main[Math.floor((0.15 + r() * 0.65) * main.length)], g = Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() - 0.5) * 1.7, l = L * (0.12 + r() * 0.2); lines.push([jag(p, [p[0] + Math.cos(g) * l, p[1] + Math.sin(g) * l], seed + 11 * (k + 1), 0.18, 4), 0.45]); }
  const strike = (c, width, col, k) => { c.lineCap = 'round'; c.lineJoin = 'round'; for (const [P, q] of lines) { c.beginPath(); P.forEach((p) => c.lineTo(...p)); c.strokeStyle = rgba(col, k); c.lineWidth = width * q; c.stroke(); } };
  ctx.save(); ctx.globalAlpha *= alpha; ctx.globalCompositeOperation = 'screen'; strike(ctx, w * 3.2, color, 0.28); strike(ctx, w * 1.5, color, 0.7); ctx.globalCompositeOperation = 'source-over'; strike(ctx, w * 0.6, core, 1); ctx.restore();
  fr.emissive((c) => { c.save(); c.globalAlpha *= alpha; strike(c, w * 2.4, color, 0.9); c.restore(); });
}
