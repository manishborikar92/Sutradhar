// The shadow-play screen: a lamp-lit cloth under a red pelmet, a row of lamps below, and black
// leather silhouettes pressed against it. Used for the past and for tales told within the tale.
import { W, H } from '../core/frame.mjs';
import { pelmet } from '../stage/curtain.mjs';
import { diya } from '../props/lamps.mjs';
import { rgba, drift } from '../core/math.mjs';

export const SILHOUETTE = '#140d07';

export function cloth(fr, t, { flicker = 1, warm = '#f1d9a0', floor = 1490 } = {}) {
  const { ctx } = fr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const f = 1 + drift(5, t, 2.2) * 0.04 * flicker;
  const g = ctx.createRadialGradient(W / 2, H * 0.48, 40, W / 2, H * 0.5, H * 0.62 * f);
  g.addColorStop(0, warm);
  g.addColorStop(0.55, '#c9a465');
  g.addColorStop(1, '#3b2a16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  fr.emissive((c) => {
    const gg = c.createRadialGradient(W / 2, H * 0.48, 0, W / 2, H * 0.48, H * 0.4);
    gg.addColorStop(0, 'rgba(255,226,160,0.55)');
    gg.addColorStop(1, 'rgba(255,226,160,0)');
    c.fillStyle = gg; c.fillRect(0, 0, W, H);
  });
  // the stage floor of the screen
  ctx.fillStyle = 'rgba(40,26,12,0.55)';
  ctx.fillRect(0, floor, W, 18);
}

/**
 * Draw silhouettes as a lamp throws them: `draw(ctx, opts)` paints figures in the frame's current
 * transform; they are gathered at half size, then laid on the cloth soft, with a faint ghost.
 * `who` names the characters whose shadows these are, so the continuity check sees them.
 */
export function silhouette(fr, draw, { soft = 1.2, ghost = 0.16, who = [] } = {}) {
  const { ctx, sx, scratch } = fr;
  for (const id of who) fr.appear(ctx, id);
  const m = ctx.getTransform();
  sx.setTransform(1, 0, 0, 1, 0, 0);
  sx.clearRect(0, 0, scratch.width, scratch.height);
  sx.setTransform(m.a * 0.5, m.b * 0.5, m.c * 0.5, m.d * 0.5, m.e * 0.5, m.f * 0.5);
  draw(sx, { mono: SILHOUETTE });
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (ghost > 0) {
    ctx.globalAlpha = ghost;
    ctx.filter = 'blur(8px)';
    ctx.drawImage(scratch, 16, 6, W, H);
  }
  ctx.globalAlpha = 1;
  ctx.filter = `blur(${soft}px)`;
  ctx.drawImage(scratch, 0, 0, W, H);
  ctx.restore();
  // a figure blocks the lamp, so it takes its shape out of the glow too
  fr.lx.save();
  fr.lx.setTransform(1, 0, 0, 1, 0, 0);
  fr.lx.globalCompositeOperation = 'destination-out';
  fr.lx.drawImage(scratch, 0, 0, fr.light.width, fr.light.height);
  fr.lx.restore();
}

export function frameScreen(fr, t, { floor = 1490 } = {}) {
  const { ctx } = fr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // dark below the screen, the lamp row, the pelmet on top
  ctx.fillStyle = '#20160c';
  ctx.fillRect(0, floor + 120, W, H);
  ctx.fillStyle = '#b9893f';
  ctx.fillRect(0, floor + 112, W, 8);
  for (let k = 0; k < 9; k++) diya(fr, ctx, 40 + k * 125, floor + 190, 30, t, k * 13);
  pelmet(ctx, {}, 90, 120);
  ctx.fillStyle = '#100a05';
  ctx.fillRect(0, 0, W, 90);
}

export { rgba };
