// The stage's furniture, shared by every set: a painted sky, the boards, the wooden stand a
// puppet is fixed to, and the dressing nearest the camera.
import { W, H } from '../core/frame.mjs';
import { rgba, shade } from '../core/math.mjs';
import { gradient } from '../props/sky.mjs';
import { INK, paint, dots } from '../rig/paint.mjs';
import { view } from '../stage/camera.mjs';
import { layer, garland, foliage } from '../stage/plate.mjs';

export function sky(ctx, top, mid, bottom, y1 = H) {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, y1, [[0, top], [0.55, mid], [1, bottom]]);
  ctx.fillRect(-400, -400, W + 800, y1 + 400);
}

/**
 * The dressing nearest the camera, as the reference frames have it: a marigold swag across the
 * top, and dark leaves at the bottom corners where a scene is outdoors. It sits in a layer in front
 * of the stage, so it slides past as the camera moves. The frame is never boxed in by a wall.
 */
export function dress(fr, t, { color = null, top = false, leaves = false, leafColor = '#0d130f', y = -30 } = {}) {
  void color;
  const cam = fr.cam || { x: W / 2, y: H / 2, zoom: 1 };
  if (top) {
    // nearest of all: it hangs at the top of the frame and slides a little against the stage
    fr.ctx.save();
    fr.ctx.setTransform(1.06, 0, 0, 1.06, -0.06 * W / 2 - (cam.x - W / 2) * 0.25, 0);
    garland(fr.ctx, t, { y, sag: 70, swags: 3, seed: 2 });
    fr.ctx.restore();
    view(fr.ctx, cam, 1);
  }
  if (leaves) layer(fr, 1.3, (c) => foliage(c, t, { color: leafColor, size: 1.1 }));
}

/** The boards of the stage floor, lit from the front. */
export function boards(ctx, y = FLOOR, { color = '#3a2616' } = {}) {
  ctx.fillStyle = gradient(ctx, 0, y, 0, H, [[0, shade(color, 0.12)], [1, shade(color, -0.45)]]);
  ctx.fillRect(-400, y, W + 800, H - y + 400);
  ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 2;
  for (let k = 1; k < 7; k++) {
    const yy = y + (H - y) * (k / 7) ** 1.6;
    ctx.beginPath(); ctx.moveTo(-400, yy); ctx.lineTo(W + 400, yy); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-400, y); ctx.lineTo(W + 400, y);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
}

/** The little wooden stand a puppet is fixed to, as the reference puppets stand on theirs. */
export function stand(ctx, x, y, w, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.roundRect(-w / 2, -6 * s, w, 22 * s, 5 * s);
  paint(ctx, '#b58a52', {}, { width: 2.4 });
  dots(ctx, [[-w / 2 + 14 * s, 5 * s], [w / 2 - 10 * s, 5 * s]], 26 * s, 2.6 * s, '#5a3a1c', {});
  ctx.restore();
}
