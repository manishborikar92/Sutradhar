// What makes a flat stage feel deep and lit: soft painted cloud banks, haze between the layers,
// dotted halo rings round the moon, shafts of light, a tree line on a far bank, rocks, and the
// dark fern fronds that frame a shot from the front.
import { canvas } from '../core/frame.mjs';
import { INK, paint, curve, line } from '../rig/paint.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';

/**
 * A bank of soft cloud masses, painted once and blurred, then slid with the camera. The palette is
 * [lit top, body, underside]. The cache is keyed by palette, so a mood change repaints it.
 */
export class CloudBank {
  constructor(seed, { x = -600, y = -300, w = 2300, h = 1300, masses = 9 } = {}) {
    this.seed = seed; this.box = { x, y, w, h };
    const r = prng(seed);
    this.masses = Array.from({ length: masses }, () => {
      const cx = x + r() * w, cy = y + 120 + r() ** 0.8 * (h - 360);
      const bw = 380 + r() * 520;
      const puffs = Array.from({ length: 7 + Math.floor(r() * 5) }, () => [(r() - 0.5) * bw, (r() - 0.6) * bw * 0.28, bw * (0.16 + r() * 0.16)]);
      return { cx, cy, bw, puffs };
    });
    this.cache = new Map();
  }

  sheet(palette) {
    const key = palette.join();
    if (this.cache.has(key)) return this.cache.get(key);
    const { x, y, w, h } = this.box;
    const k = 0.4;
    const cv = canvas(w * k, h * k);
    const c = cv.getContext('2d');
    c.scale(k, k); c.translate(-x, -y);
    const [top, body, under] = palette;
    for (const M of this.masses) {
      // the body of the mass, lit from above, dark underneath
      for (const [dx, dy, rr] of M.puffs) {
        const g = c.createRadialGradient(M.cx + dx, M.cy + dy - rr * 0.4, rr * 0.1, M.cx + dx, M.cy + dy, rr);
        g.addColorStop(0, top); g.addColorStop(0.55, body); g.addColorStop(1, rgba(under, 0));
        c.fillStyle = g; c.beginPath(); c.arc(M.cx + dx, M.cy + dy, rr, 0, TAU); c.fill();
      }
      c.fillStyle = rgba(under, 0.55);
      c.beginPath(); c.ellipse(M.cx, M.cy + M.bw * 0.08, M.bw * 0.52, M.bw * 0.07, 0, 0, TAU); c.fill();
    }
    const out = canvas(w * k, h * k);
    const o = out.getContext('2d');
    o.filter = 'blur(10px)';
    o.drawImage(cv, 0, 0);
    this.cache.set(key, out);
    return out;
  }

  draw(ctx, t, palette, alpha = 1) {
    const { x, y, w, h } = this.box;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(this.sheet(palette), x + drift(this.seed, t, 0.05) * 40 + t * 2, y, w, h);
    ctx.restore();
  }
}

/** A vertical band of haze from transparent at y0 to `alpha` at y1, and back to clear at y2. */
export function haze(ctx, x0, x1, y0, y1, y2, color, alpha) {
  const g = ctx.createLinearGradient(0, y0, 0, y2);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop((y1 - y0) / (y2 - y0), rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y2 - y0);
}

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

/** A line of trees on a far bank: rounded crowns, their tops caught by the light. */
export function treeLine(ctx, x0, x1, y, h, seed, { body = '#1f3a33', lit = '#3f6a55', line: ink = INK, light = 0.5 } = {}) {
  const r = prng(seed);
  const crowns = [];
  for (let x = x0; x < x1;) {
    const w = 70 + r() * 110;
    crowns.push({ x: x + w / 2, w, h: h * (0.55 + r() * 0.6) });
    x += w * 0.62;
  }
  const outline = (c, dy = 0) => {
    c.beginPath();
    c.moveTo(x0, y);
    for (const C of crowns) {
      c.lineTo(C.x - C.w / 2, y - C.h * 0.7 + dy);
      c.quadraticCurveTo(C.x - C.w * 0.45, y - C.h - 10 + dy, C.x, y - C.h + dy);
      c.quadraticCurveTo(C.x + C.w * 0.45, y - C.h - 10 + dy, C.x + C.w / 2, y - C.h * 0.7 + dy);
    }
    c.lineTo(x1, y); c.closePath();
  };
  outline(ctx);
  const g = ctx.createLinearGradient(0, y - h * 1.2, 0, y);
  g.addColorStop(0, tint(body, lit, light)); g.addColorStop(0.5, body); g.addColorStop(1, shade(body, -0.25));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = rgba(ink, 0.8); ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
  // leaf-clusters as small arcs inside each crown
  ctx.save(); outline(ctx); ctx.clip();
  ctx.strokeStyle = rgba(lit, 0.45); ctx.lineWidth = 2;
  for (const C of crowns) {
    for (let k = 0; k < 4; k++) {
      const cx = C.x + (r() - 0.5) * C.w * 0.6, cy = y - C.h * (0.45 + r() * 0.4);
      ctx.beginPath(); ctx.arc(cx, cy, 12 + r() * 14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
  }
  ctx.restore();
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

/** A clump of ferns at the origin: n fronds fanned and swaying. */
export function fernClump(ctx, n, len, t, seed, color) {
  const r = prng(seed);
  for (let k = 0; k < n; k++) {
    const a = (k / (n - 1) - 0.5) * 2.2 + drift(seed + k, t, 0.35) * 0.06;
    ctx.save(); ctx.rotate(a);
    fern(ctx, len * (0.7 + r() * 0.5), color, { bend: (a > 0 ? 1 : -1) * (0.3 + r() * 0.4) });
    ctx.restore();
  }
}
