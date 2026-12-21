// The camera of a flat stage: it slides and scales over the set; each layer moves by its depth
// (0 = the painted sky that never moves, 1 = the puppets, above 1 = the foreground).
import { W, H } from '../core/frame.mjs';

export function view(ctx, cam, depth = 1) {
  const z = 1 + (cam.zoom - 1) * depth;
  const cx = W / 2 + (cam.x - W / 2) * depth;
  const cy = H / 2 + (cam.y - H / 2) * depth;
  // a tilted (dutch) frame turns about the screen's centre, less for the far layers so the sky's
  // edges never show
  const r = (cam.rot || 0) * Math.min(1, depth);
  const c = Math.cos(r) * z, s = Math.sin(r) * z;
  ctx.setTransform(c, s, -s, c, W / 2 - (c * cx - s * cy), H / 2 - (s * cx + c * cy));
}

/** Where a stage point lands on screen, for a layer depth. */
export function toScreen(cam, [x, y], depth = 1) {
  const z = 1 + (cam.zoom - 1) * depth;
  const cx = W / 2 + (cam.x - W / 2) * depth;
  const cy = H / 2 + (cam.y - H / 2) * depth;
  const r = (cam.rot || 0) * Math.min(1, depth);
  const dx = (x - cx) * z, dy = (y - cy) * z;
  return [W / 2 + dx * Math.cos(r) - dy * Math.sin(r), H / 2 + dx * Math.sin(r) + dy * Math.cos(r)];
}

/** A camera pointed at a stage point with a zoom. */
export const cam = (x, y, zoom = 1) => ({ x, y, zoom });

/** The camera that puts stage point (px, py) of a layer at `depth` in the centre at scale zp. */
export function aim(px, py, zp, depth = 1) {
  return { x: W / 2 + (px - W / 2) / depth, y: H / 2 + (py - H / 2) / depth, zoom: 1 + (zp - 1) / depth };
}
