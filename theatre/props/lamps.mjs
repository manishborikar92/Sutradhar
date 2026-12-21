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

/**
 * A hanging lantern with a word in its window, as the reference lights its syllables. `glow` 0..1
 * lights it; `word` and `next` cross over by `swap` (0 shows word, 1 shows next).
 */
export function lantern(frame, ctx, s, t, seed, { glow = 1, word = '', next = null, swap = 0, tint = '#ffcf6a' } = {}) {
  const w = s, h = s * 1.3;
  // cap
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -h * 0.5);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.78, 0, -h * 0.86);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.78, w * 0.62, -h * 0.5);
  ctx.closePath();
  paint(ctx, '#3a2a1e', {}, { width: 3 });
  ctx.beginPath(); ctx.arc(0, -h * 0.92, s * 0.08, 0, TAU); paint(ctx, '#c99a3a', {}, { width: 2 });
  // body: a dark frame with a lit window
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.5); ctx.lineTo(w * 0.5, -h * 0.5); ctx.quadraticCurveTo(w * 0.62, 0, w * 0.5, h * 0.42); ctx.lineTo(-w * 0.5, h * 0.42); ctx.quadraticCurveTo(-w * 0.62, 0, -w * 0.5, -h * 0.5); ctx.closePath();
  paint(ctx, '#2a1d14', {}, { width: 3.2 });
  const win = (c) => { c.beginPath(); c.moveTo(-w * 0.34, -h * 0.36); c.lineTo(w * 0.34, -h * 0.36); c.lineTo(w * 0.36, h * 0.3); c.lineTo(-w * 0.36, h * 0.3); c.closePath(); };
  win(ctx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
  const lit = 0.55 + 0.45 * glow;
  g.addColorStop(0, rgba('#fff2c8', lit)); g.addColorStop(1, rgba(tint, lit * 0.85));
  ctx.fillStyle = '#4a3420'; ctx.fill();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#1b120b'; ctx.lineWidth = 2; ctx.stroke();
  frame.emissive((c) => { win(c); c.fillStyle = rgba(tint, glow * 0.9); c.fill(); c.beginPath(); c.arc(0, 0, w * 1.1, 0, TAU); const gg = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.1); gg.addColorStop(0, rgba(tint, 0.5 * glow)); gg.addColorStop(1, rgba(tint, 0)); c.fillStyle = gg; c.fill(); });
  // the word
  const fs = s * 0.4;
  ctx.font = `${fs}px "Rozha One"`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [wd, a] of [[word, 1 - swap], [next, swap]]) {
    if (!wd || a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#3a1606';
    ctx.fillText(wd, 0, -h * 0.02);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'start';
  // lattice bars and dots
  ctx.strokeStyle = '#2a1d14'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-w * 0.36, -h * 0.36 + h * 0.66 * 0.5); ctx.stroke();
  dots(ctx, [[-w * 0.46, -h * 0.44], [w * 0.46, -h * 0.44]], s * 0.12, s * 0.025, '#e0b24a', {});
  dots(ctx, [[-w * 0.46, h * 0.38], [w * 0.46, h * 0.38]], s * 0.12, s * 0.025, '#e0b24a', {});
  // bottom finial and a little bell
  ctx.beginPath(); ctx.moveTo(-w * 0.3, h * 0.42); ctx.lineTo(0, h * 0.66); ctx.lineTo(w * 0.3, h * 0.42); ctx.closePath();
  paint(ctx, '#3a2a1e', {}, { width: 2.6 });
  ctx.beginPath(); ctx.arc(0, h * 0.72, s * 0.07, 0, TAU); paint(ctx, '#d8a43a', {}, { width: 2 });
}
