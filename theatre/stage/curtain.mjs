// The theatre's red curtains and pelmet: they close over one scene and open on the next.
import { W, H } from '../core/frame.mjs';
import { INK, dots, paint } from '../rig/paint.mjs';
import { drift } from '../core/math.mjs';

function drape(ctx, x0, x1, t, seed) {
  const w = x1 - x0;
  const folds = Math.max(3, Math.round(w / 70));
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  for (let k = 0; k <= folds; k++) {
    g.addColorStop(k / folds, k % 2 ? '#7a1418' : '#a8262a');
  }
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  ctx.lineTo(x1, 0);
  const sway = drift(seed, t, 0.4) * 6;
  ctx.lineTo(x1 + sway, H);
  ctx.lineTo(x0 + sway, H);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#e1b14a';
  ctx.fillRect(x0, H - 90, w + sway, 14);
}

/** Draw curtains closed by `k` (0 open, 1 shut) and the pelmet. */
export function curtains(fr, ctx, k, t, { title = null } = {}) {
  const half = W / 2;
  const cw = half * (0.12 + 0.88 * k) + 4;
  drape(ctx, -6, cw, t, 3);
  drape(ctx, W - cw, W + 6, t, 7);
  pelmet(ctx, { mono: null });
  // the cloth hides the lamps behind it
  const L = fr.light.width / W;
  fr.lx.save(); fr.lx.setTransform(1, 0, 0, 1, 0, 0); fr.lx.globalCompositeOperation = 'destination-out';
  fr.lx.fillRect(0, 0, (cw + 10) * L, H * L); fr.lx.fillRect((W - cw - 10) * L, 0, (cw + 12) * L, H * L);
  fr.lx.fillRect(0, 0, W * L, 200 * L);
  fr.lx.restore();
  if (title && k > 0.98) {
    ctx.save();
    ctx.globalAlpha = title.alpha ?? 1;
    ctx.font = '120px "Rozha One"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 8; ctx.strokeStyle = '#3a0c0c'; ctx.strokeText(title.text, W / 2, H * 0.45);
    ctx.fillStyle = '#efc458'; ctx.fillText(title.text, W / 2, H * 0.45);
    dots(ctx, [[W * 0.22, H * 0.45 + 90], [W * 0.78, H * 0.45 + 90]], 26, 5, '#efc458', {});
    ctx.restore();
  }
}

export function pelmet(ctx, opts = {}, y = 0, h = 150) {
  ctx.fillStyle = '#7d1a1c';
  ctx.fillRect(0, y, W, h);
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath();
  const n = 9;
  ctx.moveTo(0, y + h);
  for (let k = 0; k < n; k++) {
    const x = (k + 0.5) * (W / n);
    ctx.quadraticCurveTo(x, y + h + 46, (k + 1) * (W / n), y + h);
  }
  ctx.lineTo(W, y); ctx.lineTo(0, y); ctx.closePath();
  ctx.fillStyle = '#8f1f22'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e1b14a';
  ctx.fillRect(0, y + h - 30, W, 10);
  dots(ctx, [[10, y + h - 50], [W, y + h - 50]], 30, 4, '#f3d27a', opts);
  dots(ctx, [[25, y + h + 10], [W, y + h + 10]], 60, 5, '#f3d27a', opts);
}
