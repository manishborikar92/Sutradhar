// Still water as a painted band: a deep gradient, long drawn lines, little curling crests,
// ripples where something touches it, and the shimmer of reflected light.
import { prng, drift, rgba, TAU, clamp } from '../core/math.mjs';
import { W } from '../core/frame.mjs';
import { INK } from '../rig/paint.mjs';

export function lake(ctx, frame, x0, x1, y0, y1, t, seed, { top = '#22505a', bottom = '#0f2a32', glint = '#f4d08a', glintX = W / 2, ripples = [] } = {}) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
  ctx.strokeStyle = rgba(INK, 0.7); ctx.lineWidth = 3; ctx.stroke();
  const r = prng(seed);
  // long horizontal strokes, denser and longer toward the front
  const rows = 26;
  for (let i = 0; i < rows; i++) {
    const k = i / rows;
    const y = y0 + (y1 - y0) * (k * k * 0.9 + 0.03);
    const n = 3 + Math.floor(r() * 4);
    for (let j = 0; j < n; j++) {
      const len = 40 + r() * 220 * (0.4 + k);
      const x = x0 + ((r() * (x1 - x0) + drift(seed + i * 7 + j, t, 0.08) * 40) % (x1 - x0));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y);
      ctx.strokeStyle = rgba('#a9d4cc', 0.10 + k * 0.16);
      ctx.lineWidth = 1.5 + k * 2.2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  // crests: little curls
  for (let i = 0; i < 18; i++) {
    const k = r();
    const y = y0 + (y1 - y0) * (0.15 + k * 0.8);
    const x = x0 + r() * (x1 - x0) + drift(seed + 50 + i, t, 0.1) * 18;
    const s = 10 + k * 22;
    ctx.beginPath();
    ctx.arc(x, y, s, Math.PI * 1.1, Math.PI * 1.9);
    ctx.strokeStyle = rgba('#e7f1e6', 0.35 + k * 0.3);
    ctx.lineWidth = 2 + k * 2;
    ctx.stroke();
  }
  // reflected lamp light: a column of short bright dashes
  for (let i = 0; i < 16; i++) {
    const k = i / 16;
    const y = y0 + 10 + (y1 - y0) * k * 0.7;
    const w = (30 + k * 120) * (0.6 + 0.4 * Math.sin(t * 2.1 + i * 1.7));
    const x = glintX + drift(seed + 90 + i, t, 0.6) * (10 + k * 30);
    const a = 0.5 * (1 - k);
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y);
    ctx.strokeStyle = rgba(glint, a); ctx.lineWidth = 3 + k * 3; ctx.stroke();
    frame.emissive((c) => { c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x + w / 2, y); c.strokeStyle = rgba(glint, a); c.lineWidth = 6 + k * 6; c.stroke(); });
  }
  for (const rp of ripples) {
    const age = t - rp.t;
    if (age < 0 || age > 3) continue;
    for (let k = 0; k < 3; k++) {
      const a2 = age - k * 0.35;
      if (a2 < 0) continue;
      const rr = 14 + a2 * 70;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rr, rr * 0.22, 0, 0, TAU);
      ctx.strokeStyle = rgba('#e8f2e8', 0.55 * clamp(1 - a2 / 2.6));
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }
}
