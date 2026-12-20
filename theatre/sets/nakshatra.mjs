// The ring of the twenty-seven nakshatras (the lunar mansions) with the moon walking round it,
// one mansion a night. `figures` can stand a figure in each mansion (the nakshatras as the
// moon's wives, or any personification) as `show` grows.
import { clamp, smooth, rgba, TAU } from '../core/math.mjs';
import { moonPhase, paperStar, starfield } from '../props/celestial.mjs';
import { sky, dress } from './common.mjs';

/**
 * travel: how far round the moon has come (0..1); step: walk mansion to mansion instead of
 * gliding; figures(ctx, i, x, y, angle): draws mansion i's figure; show: how far the figures
 * have replaced the stars (0..1).
 */
export function nakshatraWheel(fr, t, { travel = 0, step = false, figures = null, show = 0, cx = 540, cy = 960, R = 400 } = {}) {
  const { ctx } = fr;
  sky(ctx, '#03050d', '#0a1028', '#141a30');
  starfield(fr, ctx, t, 47, { n: 200, alpha: 0.6 });
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.strokeStyle = rgba('#e8d3a0', 0.25); ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.stroke(); ctx.setLineDash([]);
  let pos = travel * 27;
  if (step) pos = Math.floor(pos * 4) + smooth((pos * 4) % 1);
  for (let i = 0; i < 27; i++) {
    const a = -Math.PI / 2 + (i / 27) * TAU;
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    const near = clamp(1 - Math.abs((((pos - i) % 27) + 27) % 27) * 0.9);
    if (show > 0 && figures) {
      ctx.save(); ctx.globalAlpha = show; figures(ctx, i, x, y, a); ctx.restore();
      ctx.save(); ctx.globalAlpha = 1 - show; paperStar(fr, ctx, x, y, 14, 0.6); ctx.restore();
    } else paperStar(fr, ctx, x, y, 14 + 8 * near, 0.4 + 0.6 * near);
  }
  const ma = -Math.PI / 2 + (pos / 27) * TAU;
  moonPhase(fr, ctx, cx + Math.cos(ma) * (R - 70), cy + Math.sin(ma) * (R - 70), 40, (0.5 + pos / 27) % 1, { glow: 1, ring: false });
  if (show > 0) moonPhase(fr, ctx, cx, cy, 130, 0.5, { glow: 0.7, face: true });
  dress(fr, t, { leaves: true });
}
