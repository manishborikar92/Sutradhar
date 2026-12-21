// How a puppet piece is painted: flat fill with a soft top light, a warm dark outline, a shaded
// edge that makes a limb read as turned wood, dotted stitch lines and gold bands.
import { shade, rgba } from '../core/math.mjs';

export const INK = '#2b1b10';

/** Fill and outline the current path in the piece's paint, or flat in silhouette mode. */
export function paint(ctx, fill, opts, { line = INK, width = 3.6, grad = null, noLine = false } = {}) {
  if (opts.mono) {
    ctx.fillStyle = opts.mono;
    ctx.fill();
    if (!noLine) {
      ctx.strokeStyle = opts.mono;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = grad || fill;
  ctx.fill();
  if (!noLine) {
    ctx.strokeStyle = line;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/** A vertical light-to-dark gradient over [y0, y1] for a piece. */
export function topLight(ctx, color, y0, y1, k = 0.12) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shade(color, k));
  g.addColorStop(1, shade(color, -k));
  return g;
}

/** Tapered capsule from (0,0) down to (0,len): a limb segment. */
export function capsulePath(ctx, len, w0, w1) {
  const r0 = w0 / 2, r1 = w1 / 2;
  ctx.beginPath();
  ctx.moveTo(-r0, 0);
  ctx.arc(0, 0, r0, Math.PI, 0, false);
  ctx.lineTo(r1, len);
  ctx.arc(0, len, r1, 0, Math.PI, false);
  ctx.closePath();
}

/** A limb segment, shaded down one side like a turned wooden piece. */
export function limb(ctx, len, w0, w1, color, opts, side = 1) {
  capsulePath(ctx, len, w0, w1);
  if (opts.mono) return paint(ctx, color, opts);
  const g = ctx.createLinearGradient(-w0 / 2, 0, w0 / 2, 0);
  const dark = shade(color, -0.22), light = shade(color, 0.1);
  if (side > 0) {
    g.addColorStop(0, light); g.addColorStop(0.55, color); g.addColorStop(1, dark);
  } else {
    g.addColorStop(0, dark); g.addColorStop(0.45, color); g.addColorStop(1, light);
  }
  paint(ctx, color, opts, { grad: g });
}

/** The pin that joins two pieces. */
export function pin(ctx, r, color, opts) {
  if (opts.mono) return;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = shade(color, -0.12);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.3, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = rgba('#fff4d8', 0.55);
  ctx.fill();
}

/** A gold band across a limb at y, w wide, h tall. */
export function band(ctx, y, w, h, opts, color = '#e3b23c') {
  if (opts.mono) return;
  ctx.beginPath();
  ctx.rect(-w / 2, y - h / 2, w, h);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Dots along a polyline, every `gap` px. */
export function dots(ctx, pts, gap, r, color, opts) {
  if (opts.mono) return;
  ctx.fillStyle = color;
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const L = Math.hypot(x1 - x0, y1 - y0);
    for (let d = carry; d < L; d += gap) {
      const k = d / L;
      ctx.beginPath();
      ctx.arc(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, 0, Math.PI * 2);
      ctx.fill();
    }
    carry = (carry + Math.ceil((L - carry) / gap) * gap) - L;
  }
}

export function poly(ctx, pts, close = true) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}

/** Smooth closed or open curve through points (Catmull-Rom as Beziers). */
export function curve(ctx, pts, close = true, tension = 0.5) {
  const n = pts.length;
  const P = (i) => pts[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const t = tension / 3 * 2;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t / 2, p1[1] + (p2[1] - p0[1]) * t / 2, p2[0] - (p3[0] - p1[0]) * t / 2, p2[1] - (p3[1] - p1[1]) * t / 2, p2[0], p2[1]);
  }
  if (close) ctx.closePath();
}

export function line(ctx, pts, color, width, opts) {
  if (opts.mono) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}
