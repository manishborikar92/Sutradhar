// What makes a flat stage feel deep and lit: dotted halo rings round the moon, shafts of light,
// rocks, and the dark fern fronds that frame a shot from the front.
import { INK, paint, curve, line } from '../rig/paint.mjs';
import { prng, drift, rgba, shade, TAU } from '../core/math.mjs';

/** Dotted concentric rings, as painted round a moon or a god: they turn slowly. */
export function haloRings(ctx, x, y, r, t, { color = '#f3e3b0', rings = 3, gap = 0.32, alpha = 0.5, dot = 2.2 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let k = 0; k < rings; k++) {
    const rr = r * (1 + k * gap);
    const n = Math.round(rr / 7);
    const spin = t * (k % 2 ? -0.03 : 0.02);
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + spin;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, dot * (k === 0 ? 1.2 : 1), 0, TAU); ctx.fill();
    }
    if (k === 0) {
      ctx.beginPath(); ctx.arc(x, y, rr - 9, 0, TAU); ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  ctx.restore();
}

/** Shafts of light fanning down from (x, y): drawn soft on the picture and into the glow. */
export function godRays(fr, ctx, x, y, { angle = Math.PI / 2, spread = 0.7, n = 7, len = 1600, color = '#ffe3a8', alpha = 0.12, t = 0, seed = 1 } = {}) {
  const r = prng(seed);
  const rays = Array.from({ length: n }, () => ({ a: angle + (r() - 0.5) * spread, w: 0.02 + r() * 0.05, ph: r() * 10 }));
  const shaft = (c, k) => {
    for (const R of rays) {
      const a = R.a + drift(seed + R.ph, t, 0.08) * 0.03;
      const flick = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.4 + R.ph));
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      const g = c.createLinearGradient(x, y, ex, ey);
      g.addColorStop(0, rgba(color, alpha * flick * k)); g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a - R.w) * len, y + Math.sin(a - R.w) * len);
      c.lineTo(x + Math.cos(a + R.w) * len, y + Math.sin(a + R.w) * len);
      c.closePath(); c.fill();
    }
  };
  ctx.save(); ctx.globalCompositeOperation = 'screen'; shaft(ctx, 1); ctx.restore();
  fr.emissive((c) => shaft(c, 0.6));
}

/** A rock: a flat-bottomed stone with a lit top and a crack or two. */
export function rock(ctx, w, h, seed, color = '#5d5446', opts = {}) {
  const r = prng(seed);
  const pts = [[-w / 2, 0]];
  for (let k = 1; k < 6; k++) {
    const u = k / 6;
    pts.push([-w / 2 + u * w + (r() - 0.5) * w * 0.08, -h * Math.sin(u * Math.PI) * (0.75 + r() * 0.35)]);
  }
  pts.push([w / 2, 0]);
  curve(ctx, pts, true, 0.4);
  const g = ctx.createLinearGradient(0, -h, 0, 0);
  g.addColorStop(0, shade(color, 0.22)); g.addColorStop(1, shade(color, -0.3));
  paint(ctx, color, opts, { grad: opts.mono ? null : g, width: 3 });
  if (!opts.mono) line(ctx, [[-w * 0.1, -h * 0.7], [w * 0.02, -h * 0.4], [-w * 0.04, -h * 0.1]], rgba(INK, 0.4), 1.8, opts);
}

/** A fern frond from (0,0) curving up and out: a rib with paired leaflets. */
export function fern(ctx, len, color, { bend = 0.5, leaflets = 14, w = 0.16 } = {}) {
  const pts = [];
  for (let k = 0; k <= leaflets; k++) {
    const u = k / leaflets;
    const a = -Math.PI / 2 + bend * u * u * 1.6;
    pts.push([Math.sin(bend * u * u * 1.6) * len * u * 0.6, -Math.cos(bend * u * u * 0.8) * len * u, a]);
  }
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = len * 0.012 + 1; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.stroke();
  for (let k = 1; k < pts.length; k++) {
    const [x, y, a] = pts[k];
    const u = k / leaflets;
    const lw = len * w * (1 - u * 0.75);
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + s * 1.05);
      ctx.beginPath(); ctx.ellipse(0, -lw / 2, lw * 0.18, lw / 2, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
}
