// Clay lamps and their flames: the light of the stage.
import { paint, curve, dots } from '../rig/paint.mjs';
import { drift, rgba, TAU } from '../core/math.mjs';

export function flame(ctx, s, t, seed, opts = {}, palette = ['#ff9a2e', '#ffd25a', '#fff4c8']) {
  const w = drift(seed, t, 3.2) * 0.18;
  const h = 1 + drift(seed + 3, t, 4.1) * 0.12;
  ctx.save();
  ctx.scale(1, h);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-s * 0.5, -s * 0.3, -s * 0.2, -s * 0.9, s * w, -s * 1.6);
  ctx.bezierCurveTo(s * 0.3, -s * 0.9, s * 0.5, -s * 0.3, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, -s * 1.6);
  g.addColorStop(0, palette[0]); g.addColorStop(0.45, palette[1]); g.addColorStop(1, palette[2]);
  ctx.fillStyle = opts.mono || g;
  ctx.fill();
  ctx.restore();
}

export function diya(frame, ctx, x, y, s, t, seed, { lit = 1, opts = {} } = {}) {
  ctx.save();
  ctx.translate(x, y);
  // bowl
  curve(ctx, [[-s, -s * 0.15], [-s * 0.6, s * 0.35], [s * 0.4, s * 0.36], [s * 1.05, -s * 0.2], [s * 1.25, -s * 0.36], [s * 0.6, -s * 0.18], [0, -s * 0.12]], true, 0.4);
  paint(ctx, '#a4532e', opts, { width: Math.max(1.6, s * 0.1) });
  if (!opts.mono) dots(ctx, [[-s * 0.7, s * 0.05], [s * 0.7, s * 0.05]], s * 0.32, Math.max(1, s * 0.06), '#f1c46a', opts);
  ctx.restore();
  if (lit <= 0) return;
  const fx = x + s * 1.05, fy = y - s * 0.32;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.globalAlpha = lit;
  flame(ctx, s * 0.62, t, seed, opts);
  ctx.restore();
  frame.emissive((c) => {
    c.save();
    c.globalAlpha = lit;
    const g = c.createRadialGradient(fx, fy - s * 0.4, 0, fx, fy - s * 0.4, s * 3.2);
    g.addColorStop(0, 'rgba(255,214,120,1)');
    g.addColorStop(0.3, 'rgba(255,170,70,0.5)');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(fx, fy - s * 0.4, s * 3.2, 0, TAU); c.fill();
    c.restore();
  });
}

/** A warm pool of light on the floor around a lamp or a figure. */
export function pool(ctx, x, y, rx, ry, color = '#ffc56a', alpha = 0.35) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
  ctx.restore();
}
