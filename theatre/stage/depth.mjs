// Painted layers of depth. A layer is painted once, a margin wider than the picture on every side, and
// slid by the camera from then on, so a place can be rich in detail and cost almost nothing a frame.
import { canvas, W, H } from '../core/frame.mjs';
import { view } from './camera.mjs';

export const PAD = 320; // how far past the picture's edges a layer is painted
export const LW = W + PAD * 2, LH = H + PAD * 2;
const KEEP = 10; // layers held at once: enough for two shots across a dissolve, about 170 MB in a tall picture
const held = new Map();

/** The layer called `key`, painted by `draw(ctx)` in stage units. The key must name all that `draw` depends
 * on: a layer never changes with time. `blur` puts it out of focus. */
export function painted(key, draw, blur = 0) {
  let img = held.get(key);
  if (img) held.delete(key);
  else {
    img = canvas(LW, LH);
    const c = img.getContext('2d');
    c.translate(PAD, PAD);
    draw(c);
    if (blur) {
      const soft = canvas(LW, LH), s = soft.getContext('2d');
      s.filter = `blur(${blur}px)`; s.drawImage(img, 0, 0); s.filter = 'none';
      img = soft;
    }
  }
  held.set(key, img); // the last used is the last to go
  if (held.size > KEEP) held.delete(held.keys().next().value);
  return img;
}

/** Lay a painted layer at its depth (0 the far sky, 1 the stage, above 1 nearer than the stage), `dx` aside. */
export function lay(fr, depth, img, dx = 0) {
  view(fr.ctx, fr.cam, depth);
  fr.ctx.drawImage(img, -PAD + dx, -PAD);
  view(fr.ctx, fr.cam, 1);
}
