// An archer's things when they are not in the hand.
import { INK, paint, topLight, poly, line } from '../rig/paint.mjs';
import { shade, TAU } from '../core/math.mjs';

/** A quiver standing on (0, 0), its mouth up, with n arrows in it. s: its height. */
export function quiver(c, s, n, { color = '#8a2f22', opts = {} } = {}) {
  const w = s * 0.2;
  for (let k = 0; k < n; k++) { // the arrows, their feathers out of the mouth
    const u = n > 1 ? k / (n - 1) - 0.5 : 0, x = u * w * 1.5, up = s * (1.26 - Math.abs(u) * 0.16 + (k % 2) * 0.05), top = x * 1.5;
    line(c, [[x, -s * 0.8], [top, -up]], INK, s * 0.022, opts); line(c, [[x, -s * 0.8], [top, -up]], '#d8ae62', s * 0.013, opts);
    for (const q of [-1, 1]) { poly(c, [[top, -up + s * 0.17], [top + q * s * 0.035, -up + s * 0.12], [top + q * s * 0.04, -up - s * 0.02], [top, -up + s * 0.02]]); paint(c, k % 3 ? '#f1e9d6' : '#cfe0ea', opts, { width: 1.8 }); }
  }
  poly(c, [[-w * 1.05, -s], [w * 1.05, -s], [w * 0.72, 0], [-w * 0.72, 0]]); paint(c, color, opts, { width: 3.2, grad: opts.mono ? null : topLight(c, color, -s, 0, 0.22) });
  c.beginPath(); c.ellipse(0, -s, w * 1.05, s * 0.045, 0, 0, TAU); paint(c, shade(color, -0.55), opts, { width: 3 });
  if (opts.mono) return;
  for (let k = 0; k < Math.min(n, 9); k++) line(c, [[(k / Math.max(1, n - 1) - 0.5) * w * 1.5, -s * 0.99], [(k / Math.max(1, n - 1) - 0.5) * w * 1.6, -s * 1.03]], '#d8ae62', s * 0.013, opts);
  for (const [y, h] of [[-0.9, 0.06], [-0.5, 0.045], [-0.06, 0.06]]) { const q = w * (0.72 + 0.33 * -y); poly(c, [[-q, (y - h) * s], [q, (y - h) * s], [q, y * s], [-q, y * s]]); paint(c, '#e2b445', opts, { width: 2 }); }
  for (let k = -1; k <= 1; k++) { c.beginPath(); c.arc(k * w * 0.42, -s * 0.72, s * 0.022, 0, TAU); paint(c, '#f4e3b0', opts, { width: 1.6 }); }
}

/** One arrow along +x, its point at (0, 0). L: its length. */
export function arrow(c, L, opts = {}) {
  line(c, [[-L, 0], [-L * 0.08, 0]], INK, L * 0.034, opts); line(c, [[-L, 0], [-L * 0.08, 0]], '#d8ae62', L * 0.018, opts);
  poly(c, [[0, 0], [-L * 0.13, -L * 0.045], [-L * 0.1, 0], [-L * 0.13, L * 0.045]]); paint(c, '#dfe6ee', opts, { width: 2 });
  for (const q of [-1, 1]) { poly(c, [[-L * 0.8, 0], [-L * 0.86, q * L * 0.06], [-L * 1.03, q * L * 0.07], [-L * 0.98, 0]]); paint(c, '#f1e9d6', opts, { width: 2 }); }
}
