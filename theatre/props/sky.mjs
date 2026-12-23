// The sky of a puppet stage: a painted gradient, and the sun, moon, stars and clouds hanging on
// threads from the flies, each swinging a little on its own.
import { INK, paint, poly, curve, dots } from '../rig/paint.mjs';
import { drift, shade, rgba, prng, TAU } from '../core/math.mjs';
import { W, H } from '../core/frame.mjs';

export function gradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [k, c] of stops) g.addColorStop(k, c);
  return g;
}

/**
 * Hang `draw` from a thread whose top is above the frame: the thing swings about the thread's top.
 * x, y is where the thing hangs at rest; len is the thread length.
 */
export function hang(ctx, x, y, len, t, seed, draw, { swing = 2.2, speed = 0.35, thread = true } = {}) {
  const a = drift(seed, t, speed) * swing * Math.PI / 180;
  ctx.save();
  ctx.translate(x, y - len);
  ctx.rotate(a);
  if (thread) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.strokeStyle = 'rgba(24,16,10,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.translate(0, len);
  ctx.rotate(-a * 0.4);
  draw(ctx);
  ctx.restore();
}

export function sun(ctx, r, opts = {}, spin = 0) {
  const n = 16;
  ctx.save();
  ctx.rotate(spin);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    ctx.save();
    ctx.rotate(a);
    poly(ctx, [[-r * 0.16, -r * 0.92], [0, -r * (k % 2 ? 1.36 : 1.55)], [r * 0.16, -r * 0.92]]);
    paint(ctx, k % 2 ? '#c8452e' : '#e6ad3a', opts, { width: 2.4 });
    ctx.restore();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
  paint(ctx, '#e8b53e', opts, { width: 3 });
  ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, TAU);
  paint(ctx, '#d0662e', opts, { width: 2.4 });
  if (!opts.mono) {
    const pts = [];
    for (let k = 0; k <= 40; k++) pts.push([Math.cos((k / 40) * TAU) * r * 0.87, Math.sin((k / 40) * TAU) * r * 0.87]);
    dots(ctx, pts, r * 0.16, 2.2, '#fff0c4', opts);
    for (let ring = 1; ring <= 2; ring++) {
      const q = [];
      for (let k = 0; k <= 30; k++) q.push([Math.cos((k / 30) * TAU) * r * 0.22 * ring, Math.sin((k / 30) * TAU) * r * 0.22 * ring]);
      dots(ctx, q, r * 0.13, 1.8, '#f6d27c', opts);
    }
  }
}

export function moon(ctx, r, opts = {}) {
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.35, Math.PI * 1.65, false);
  ctx.arc(r * 0.42, 0, r * 0.82, Math.PI * 1.55, Math.PI * 0.45, true);
  ctx.closePath();
  paint(ctx, '#f1e6c8', opts, { width: 3 });
  if (!opts.mono) {
    const pts = [];
    for (let k = 0; k <= 20; k++) {
      const a = Math.PI * 0.55 + (k / 20) * Math.PI * 0.9;
      pts.push([Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8]);
    }
    dots(ctx, pts, r * 0.2, 1.8, '#c9b98e', opts);
  }
}

export function star(ctx, r, opts = {}) {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * TAU;
    const rr = k % 2 ? r * 0.45 : r;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  poly(ctx, pts);
  paint(ctx, '#e7b844', opts, { width: Math.max(1.4, r * 0.12) });
}

export function cloud(ctx, w, opts = {}, color = '#cfc3a3') {
  const h = w * 0.42;
  ctx.beginPath();
  ctx.moveTo(-w / 2, h * 0.3);
  ctx.bezierCurveTo(-w * 0.62, -h * 0.1, -w * 0.4, -h * 0.5, -w * 0.24, -h * 0.34);
  ctx.bezierCurveTo(-w * 0.2, -h * 0.9, w * 0.12, -h * 1.0, w * 0.14, -h * 0.5);
  ctx.bezierCurveTo(w * 0.28, -h * 0.8, w * 0.56, -h * 0.4, w * 0.44, -h * 0.02);
  ctx.bezierCurveTo(w * 0.62, h * 0.1, w * 0.56, h * 0.38, w * 0.4, h * 0.3);
  ctx.closePath();
  paint(ctx, color, opts, { width: 3 });
  if (opts.mono) return;
  // the scalloped hem and concentric arcs of a painted cloud
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba(shade(color, 0.35), 0.9);
  ctx.lineWidth = 2.4;
  for (const [cx, cy, rr] of [[-w * 0.22, h * 0.05, h * 0.42], [w * 0.1, -h * 0.05, h * 0.5], [w * 0.36, h * 0.15, h * 0.3]]) {
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy + h * 0.2, rr * k / 3, Math.PI, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
  const n = 9;
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + (k + 0.5) * (w * 0.9 / n);
    ctx.beginPath();
    ctx.arc(x, h * 0.3, w * 0.05, 0, Math.PI);
    ctx.fillStyle = '#c97a3a';
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  dots(ctx, [[-w * 0.44, h * 0.18], [w * 0.4, h * 0.18]], w * 0.05, 1.8, '#fff3d6', opts);
}

/**
 * Banks of painted cloud receding into haze: `rows` rows of scalloped mounds, each mound ringed
 * with the concentric arcs of the painted style, the back rows smaller and paler with `haze`, the
 * front row filled down to the frame's foot. A floor for gods to stand on, or a bank to look over,
 * with the depth the reference films' heavens have. `y` is the front row's top.
 */
export function cloudBank(ctx, t, y, { color = '#4c4270', haze = '#8a7aa8', rows = 3, mound = 150, seed = 31, w = W, h = H } = {}) {
  const r = prng(seed);
  for (let row = 0; row < rows; row++) {
    const back = rows - 1 - row;  // 0 for the front row
    const R = mound * (1 - back * 0.22), ry = y - back * mound * 0.42;
    const fill = mix(color, haze, back * 0.28), ring = rgba(shade(fill, 0.32), 0.85 - back * 0.15);
    const off = r() * R + drift(seed + row, t, 0.08) * 10;
    ctx.beginPath();
    ctx.moveTo(-R, h + 10);
    for (let x = -R - off; x < w + R; x += R * 1.5) ctx.arc(x + R * 0.75, ry + R * 0.35, R * 0.75, Math.PI, 0);
    ctx.lineTo(w + R, h + 10); ctx.closePath();
    paint(ctx, fill, {}, { width: 3 - back * 0.6 });
    ctx.save(); ctx.clip();
    ctx.strokeStyle = ring; ctx.lineWidth = 2.2 - back * 0.4;
    for (let x = -R - off; x < w + R; x += R * 1.5) {
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(x + R * 0.75, ry + R * 0.35, R * 0.75 * (1 - k * 0.24), Math.PI, 0); ctx.stroke(); }
    }
    ctx.restore();
  }
}

function mix(a, b, k) {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * Math.min(1, k)).toString(16).padStart(2, '0')).join('');
}

/** Specks of lamp-lit dust drifting through the light. */
export function motes(ctx, frame, t, seed, { n = 40, w = W, h = H, color = '#ffd98a', size = 3 } = {}) {
  const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const x0 = r() * w, y0 = r() * h, sp = 8 + r() * 18, ph = r() * TAU;
    const x = (x0 + drift(seed + i, t, 0.12) * 60 + 1000 * w) % w;
    const y = ((y0 - t * sp) % h + h) % h;
    const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * (0.8 + r()) + ph));
    const s = size * (0.5 + r());
    frame.emissive((c) => {
      c.globalAlpha = a;
      c.fillStyle = color;
      c.beginPath(); c.arc(x, y, s * 1.6, 0, TAU); c.fill();
    });
    ctx.save();
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, s * 0.7, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

export function glowDisc(frame, ctx, x, y, r, color, alpha = 1) {
  frame.emissive((c) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  });
}

export { curve };
