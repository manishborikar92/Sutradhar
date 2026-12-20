// The camera of a flat stage: it slides and scales over the set; each layer moves by its depth
// (0 = the painted sky that never moves, 1 = the puppets, above 1 = the foreground).
import { W, H } from '../core/frame.mjs';

export function view(ctx, cam, depth = 1) {
  const z = 1 + (cam.zoom - 1) * depth;
  const cx = W / 2 + (cam.x - W / 2) * depth;
  const cy = H / 2 + (cam.y - H / 2) * depth;
  ctx.setTransform(z, 0, 0, z, W / 2 - cx * z, H / 2 - cy * z);
}

/** Where a stage point lands on screen, for a layer depth. */
export function toScreen(cam, [x, y], depth = 1) {
  const z = 1 + (cam.zoom - 1) * depth;
  const cx = W / 2 + (cam.x - W / 2) * depth;
  const cy = H / 2 + (cam.y - H / 2) * depth;
  return [W / 2 + (x - cx) * z, H / 2 + (y - cy) * z];
}

/** A camera pointed at a stage point with a zoom. */
export const cam = (x, y, zoom = 1) => ({ x, y, zoom });

/** The camera that puts stage point (px, py) of a layer at `depth` in the centre at scale zp. */
export function aim(px, py, zp, depth = 1) {
  return { x: W / 2 + (px - W / 2) / depth, y: H / 2 + (py - H / 2) / depth, zoom: 1 + (zp - 1) / depth };
}
