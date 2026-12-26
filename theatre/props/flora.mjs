// Leaves, lotuses and marigolds cut from paper: a leaf is its own piece with a stem and a midrib.
import { INK, paint, curve, line } from '../rig/paint.mjs';
import { shade, rgba, TAU } from '../core/math.mjs';

export function leafHeart(ctx, s, color, opts) {
  // a peepal-like heart leaf hanging from its stem at (0,0), tip down
  ctx.beginPath();
  ctx.moveTo(0, s * 0.12);
  ctx.bezierCurveTo(-s * 0.55, -s * 0.12, -s * 0.62, s * 0.62, 0, s * 1.15);
  ctx.bezierCurveTo(s * 0.62, s * 0.62, s * 0.55, -s * 0.12, 0, s * 0.12);
  ctx.closePath();
  if (opts.mono) return paint(ctx, color, opts);
  const g = ctx.createLinearGradient(-s * 0.4, 0, s * 0.4, s);
  g.addColorStop(0, shade(color, 0.22));
  g.addColorStop(1, shade(color, -0.18));
  paint(ctx, color, opts, { grad: g, width: Math.max(1.6, s * 0.06) });
  line(ctx, [[0, 0], [0, s * 0.12]], INK, Math.max(1.2, s * 0.05), opts);
  line(ctx, [[0, s * 0.14], [0, s * 1.0]], rgba(INK, 0.45), Math.max(1, s * 0.035), opts);
}

export function lotusPad(ctx, w, opts = {}) {
  ctx.beginPath();
  ctx.ellipse(0, 0, w, w * 0.28, 0, 0.2, TAU - 0.2);
  ctx.lineTo(0, 0);
  ctx.closePath();
  paint(ctx, '#3f6f4a', opts, { width: 2.2 });
  if (!opts.mono) line(ctx, [[0, 0], [-w * 0.7, -w * 0.08]], rgba(INK, 0.4), 1.4, opts);
}

export function lotusFlower(ctx, s, open = 1, opts = {}) {
  const petals = [[-0.9, '#e88fa2'], [0.9, '#e88fa2'], [-0.45, '#f3b1c0'], [0.45, '#f3b1c0'], [0, '#f7c8d2']];
  for (const [a, c] of petals) {
    ctx.save();
    ctx.rotate(a * open);
    curve(ctx, [[0, 0], [-s * 0.28, -s * 0.5], [0, -s * 1.05], [s * 0.28, -s * 0.5]]);
    paint(ctx, c, opts, { width: 2 });
    ctx.restore();
  }
}

/** A lotus of a thousand petals, gold as the sun (the saugandhika of the Mahabharata), seen a little from above. r: its half width. */
export function goldenLotus(c, r, t = 0, opts = {}) {
  c.save(); c.scale(1, 0.72);
  for (let ring = 6; ring >= 0; ring--) {
    const n = 15 + ring * 2, d = r * (0.2 + ring * 0.115), L = r * (0.2 + ring * 0.022), lift = -r * (6 - ring) * 0.035;
    for (let k = 0; k < n; k++) {
      const a = (k + (ring % 2) / 2) / n * TAU + Math.sin(t * 0.7 + ring) * 0.02; c.save(); c.translate(0, lift); c.rotate(a);
      c.beginPath(); c.moveTo(d - L * 0.9, 0); c.quadraticCurveTo(d, -L * 0.42, d + L * 0.8, 0); c.quadraticCurveTo(d, L * 0.42, d - L * 0.9, 0); c.closePath();
      paint(c, ['#fff0b0', '#ffe48a', '#ffd766', '#fbc548', '#f4b13a', '#ea9a34', '#de8434'][ring], opts, { width: Math.max(1.4, r * 0.011) }); c.restore();
    }
  }
  c.beginPath(); c.arc(0, -r * 0.22, r * 0.13, 0, TAU); paint(c, '#c8782a', opts, { width: Math.max(1.6, r * 0.014) });
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; c.beginPath(); c.arc(Math.cos(a) * r * 0.075, -r * 0.22 + Math.sin(a) * r * 0.075, r * 0.014, 0, TAU); c.fillStyle = '#fff4c8'; c.fill(); }
  c.restore();
}

/** A garland along a line of points: marigolds threaded close, a white jasmine between every few. */
export function marigolds(ctx, pts, r = 11, opts = {}) {
  let left = 0, k = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0);
    for (let d = left; d < L; d += r * 1.35, k++) {
      const x = x0 + (x1 - x0) * d / L, y = y0 + (y1 - y0) * d / L, white = k % 4 === 3, q = white ? r * 0.72 : r;
      ctx.beginPath();
      for (let j = 0; j <= 16; j++) { const a = j / 16 * TAU, z = q * (j % 2 ? 0.86 : 1.04); ctx.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); }
      ctx.closePath(); paint(ctx, white ? '#fbf4e2' : ['#f0a02c', '#e8662a', '#f4bf3a'][k % 4], opts, { width: 1.8 });
      if (!opts.mono) { ctx.beginPath(); ctx.arc(x, y, q * 0.45, 0, TAU); ctx.fillStyle = white ? '#f0d890' : 'rgba(150,50,10,0.4)'; ctx.fill(); }
    }
    left = (left + Math.ceil(Math.max(0, L - left) / (r * 1.35)) * r * 1.35) - L;
  }
}
