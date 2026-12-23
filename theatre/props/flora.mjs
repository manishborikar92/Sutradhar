// Trees, reeds and lotuses cut from paper: every leaf is its own piece with a stem and a midrib,
// and every leaf flutters on its own.
import { INK, paint, curve, poly, line, dots } from '../rig/paint.mjs';
import { prng, drift, shade, tint, rgba, TAU } from '../core/math.mjs';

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

export function leafLong(ctx, s, color, opts) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-s * 0.22, s * 0.5, 0, s * 1.2);
  ctx.quadraticCurveTo(s * 0.22, s * 0.5, 0, 0);
  ctx.closePath();
  if (opts.mono) return paint(ctx, color, opts);
  const g = ctx.createLinearGradient(-s * 0.2, 0, s * 0.2, 0);
  g.addColorStop(0, shade(color, 0.2));
  g.addColorStop(1, shade(color, -0.2));
  paint(ctx, color, opts, { grad: g, width: Math.max(1.4, s * 0.05) });
  line(ctx, [[0, s * 0.1], [0, s * 1.05]], rgba(INK, 0.4), Math.max(1, s * 0.03), opts);
}

export function leafOval(ctx, s, color, opts) {
  ctx.beginPath();
  ctx.ellipse(0, s * 0.55, s * 0.34, s * 0.55, 0, 0, TAU);
  if (opts.mono) return paint(ctx, color, opts);
  const g = ctx.createLinearGradient(-s * 0.3, 0, s * 0.3, s);
  g.addColorStop(0, shade(color, 0.2));
  g.addColorStop(1, shade(color, -0.2));
  paint(ctx, color, opts, { grad: g, width: Math.max(1.4, s * 0.055) });
  line(ctx, [[0, s * 0.08], [0, s * 1.0]], rgba(INK, 0.4), Math.max(1, s * 0.03), opts);
}

/**
 * A big tree: a trunk with branches and a canopy of individually hung leaves.
 * kind: 'peepal' | 'banyan'. Built once from a seed; drawn each frame with the leaves alive.
 */
export class Tree {
  constructor({ seed = 1, kind = 'banyan', height = 900, spread = 1, leaves = 260, palette } = {}) {
    const r = prng(seed);
    this.seed = seed; this.kind = kind; this.height = height;
    this.palette = palette || ['#4f7f45', '#5f9150', '#46703e', '#6c9a52', '#3f6538'];
    const H = height, Sw = height * 0.55 * spread;
    // branches: from the trunk top fanning out, as quadratic curves
    this.branches = [];
    const nb = kind === 'banyan' ? 7 : 6;
    for (let i = 0; i < nb; i++) {
      const k = i / (nb - 1) - 0.5;
      const ex = k * Sw * 1.9 + (r() - 0.5) * 40;
      const ey = -H * (0.62 + Math.abs(k) * -0.12 + r() * 0.12);
      this.branches.push({ x0: k * 40, y0: -H * 0.46, cx: k * Sw * 0.7, cy: -H * (0.55 + r() * 0.1), x1: ex, y1: ey, w: 34 - Math.abs(k) * 18 });
    }
    // leaves fill an elliptic canopy, denser at the rim, hung from points near the branches
    this.leaves = [];
    for (let i = 0; i < leaves; i++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * 0.98;
      const x = Math.cos(a) * rr * Sw;
      const y = -H * 0.7 + Math.sin(a) * rr * H * 0.26;
      const s = (kind === 'banyan' ? 52 : 56) * (0.75 + r() * 0.5);
      let col = this.palette[Math.floor(r() * this.palette.length)];
      if (r() < 0.06) col = '#c0783a';
      this.leaves.push({ x, y, s, col, a0: (r() - 0.5) * 0.7, ph: r() * 100, depth: r() });
    }
    this.leaves.sort((a, b) => a.depth - b.depth);
    // fruit and aerial roots
    this.fruit = [];
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * 0.9;
      this.fruit.push({ x: Math.cos(a) * rr * Sw, y: -H * 0.68 + Math.sin(a) * rr * H * 0.22, s: 6 + r() * 4 });
    }
    // dark masses of foliage behind the hung leaves, as in a painted tree
    this.masses = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r() * 0.4, rr = 0.45 + r() * 0.35;
      this.masses.push({ x: Math.cos(a) * rr * Sw * 0.9, y: -H * 0.7 + Math.sin(a) * rr * H * 0.2, rx: Sw * (0.3 + r() * 0.2), ry: H * (0.12 + r() * 0.06) });
    }
    this.masses.push({ x: 0, y: -H * 0.7, rx: Sw * 0.75, ry: H * 0.2 });
    this.roots = [];
    if (kind === 'banyan') {
      for (let i = 0; i < 14; i++) {
        const x = (r() - 0.5) * Sw * 1.6;
        this.roots.push({ x, y0: -H * 0.5 - r() * H * 0.08, len: H * (0.18 + r() * 0.3), ph: r() * 9 });
      }
    }
  }

  trunk(ctx, opts) {
    const H = this.height;
    const bark = '#6d5a48';
    for (const b of this.branches) {
      ctx.beginPath();
      ctx.moveTo(b.x0 - b.w / 2, b.y0);
      ctx.quadraticCurveTo(b.cx - b.w * 0.3, b.cy, b.x1, b.y1);
      ctx.quadraticCurveTo(b.cx + b.w * 0.3, b.cy + b.w, b.x0 + b.w / 2, b.y0 + 10);
      ctx.closePath();
      paint(ctx, shade(bark, 0.05), opts, { width: 3 });
    }
    const tw = this.kind === 'banyan' ? 150 : 110;
    ctx.beginPath();
    ctx.moveTo(-tw * 0.75, 0);
    ctx.bezierCurveTo(-tw * 0.4, -H * 0.1, -tw * 0.5, -H * 0.36, -tw * 0.3, -H * 0.5);
    ctx.lineTo(tw * 0.3, -H * 0.5);
    ctx.bezierCurveTo(tw * 0.5, -H * 0.36, tw * 0.4, -H * 0.1, tw * 0.75, 0);
    ctx.closePath();
    if (opts.mono) return paint(ctx, bark, opts);
    const g = ctx.createLinearGradient(-tw * 0.6, 0, tw * 0.6, 0);
    g.addColorStop(0, shade(bark, 0.12)); g.addColorStop(0.6, bark); g.addColorStop(1, shade(bark, -0.28));
    paint(ctx, bark, opts, { grad: g, width: 3.4 });
    for (let k = -2; k <= 2; k++) line(ctx, [[k * tw * 0.12, -H * 0.04], [k * tw * 0.09, -H * 0.46]], rgba(INK, 0.35), 2, opts);
    dots(ctx, [[0, -H * 0.08], [0, -H * 0.44]], 34, 2.4, '#f2e6c8', opts);
    ctx.beginPath(); ctx.ellipse(-tw * 0.12, -H * 0.3, 10, 18, 0, 0, TAU); ctx.fillStyle = rgba(INK, 0.6); ctx.fill();
  }

  draw(ctx, t, opts = {}, { wind = 1, lit = 0 } = {}) {
    this.trunk(ctx, opts);
    for (const rt of this.roots) {
      const sw = drift(this.seed + rt.ph, t, 0.3) * 6 * wind;
      line(ctx, [[rt.x, rt.y0], [rt.x + sw * 0.5, rt.y0 + rt.len * 0.5], [rt.x + sw, rt.y0 + rt.len]], opts.mono || '#5a4a3a', 4, opts);
      if (opts.mono) {
        ctx.beginPath(); ctx.moveTo(rt.x, rt.y0); ctx.lineTo(rt.x + sw, rt.y0 + rt.len); ctx.strokeStyle = opts.mono; ctx.lineWidth = 4; ctx.stroke();
      }
    }
    for (const M of this.masses) {
      ctx.beginPath(); ctx.ellipse(M.x, M.y, M.rx, M.ry, 0, 0, TAU);
      ctx.fillStyle = opts.mono || '#2c4a2e';
      ctx.fill();
    }
    if (!opts.mono) {
      for (const M of this.masses) { ctx.beginPath(); ctx.ellipse(M.x, M.y, M.rx, M.ry, 0, 0, TAU); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 3; ctx.stroke(); }
      for (const M of this.masses) { ctx.beginPath(); ctx.ellipse(M.x, M.y, M.rx - 2, M.ry - 2, 0, 0, TAU); ctx.fillStyle = '#2c4a2e'; ctx.fill(); }
    }
    const shape = this.kind === 'banyan' ? leafOval : leafHeart;
    for (const L of this.leaves) {
      const a = L.a0 + drift(this.seed * 13 + L.ph, t, 0.6) * 0.22 * wind;
      ctx.save();
      ctx.translate(L.x, L.y);
      ctx.rotate(a);
      const col = lit ? tint(L.col, '#f3d38a', lit * (0.15 + L.depth * 0.25)) : L.col;
      shape(ctx, L.s, opts.mono || shade(col, (L.depth - 0.5) * 0.2), opts);
      ctx.restore();
    }
    if (!opts.mono) {
      for (const F of this.fruit) {
        ctx.beginPath(); ctx.arc(F.x, F.y, F.s, 0, TAU);
        paint(ctx, '#b8392e', opts, { width: 2 });
        ctx.beginPath(); ctx.arc(F.x - F.s * 0.3, F.y - F.s * 0.3, F.s * 0.3, 0, TAU); ctx.fillStyle = 'rgba(255,240,220,0.6)'; ctx.fill();
      }
    }
  }
}

export function palm(ctx, h, t, seed, opts = {}) {
  ctx.beginPath();
  ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-4, -h * 0.5, 10, -h); ctx.lineTo(18, -h); ctx.quadraticCurveTo(6, -h * 0.5, 10, 0); ctx.closePath();
  paint(ctx, '#4a3c30', opts, { width: 2.4 });
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI / 2 + (k - 4) * 0.36 + drift(seed + k, t, 0.4) * 0.05;
    ctx.save(); ctx.translate(14, -h); ctx.rotate(a + Math.PI / 2);
    leafLong(ctx, h * 0.34, opts.mono || '#3d5a3a', opts);
    ctx.restore();
  }
}

export function reeds(ctx, n, w, h, t, seed, opts = {}, color = '#3e5a36') {
  const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * w, hh = h * (0.5 + r() * 0.6), lean = (r() - 0.5) * 0.4 + drift(seed + i, t, 0.5) * 0.12;
    ctx.beginPath();
    ctx.moveTo(x - 3, 0);
    ctx.quadraticCurveTo(x + lean * hh * 0.4, -hh * 0.5, x + lean * hh, -hh);
    ctx.quadraticCurveTo(x + lean * hh * 0.4 + 4, -hh * 0.5, x + 3, 0);
    ctx.closePath();
    paint(ctx, opts.mono || shade(color, (r() - 0.5) * 0.3), opts, { width: 1.6 });
    if (r() < 0.25 && !opts.mono) {
      ctx.beginPath(); ctx.ellipse(x + lean * hh, -hh - 10, 4, 14, lean, 0, TAU);
      paint(ctx, '#7a4a2a', opts, { width: 1.4 });
    }
  }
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

export function grassTuft(ctx, s, t, seed, opts = {}) {
  for (let k = -3; k <= 3; k++) {
    const a = k * 0.18 + drift(seed + k, t, 0.5) * 0.08;
    line(ctx, [[0, 0], [Math.sin(a) * s * 0.5, -s * 0.5], [Math.sin(a) * s * 1.1, -s * (0.8 + Math.abs(k) * -0.06)]], opts.mono || '#7f9a5a', 2.4, opts);
  }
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
