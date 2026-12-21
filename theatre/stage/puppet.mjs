// Putting a puppet on the stage: its performance keys, its place, its size, its stand. Each
// puppet drawn is registered on the frame (fr.subjects: who, where on screen, the head), which is
// what the thumbnail frames its hero by and the continuity check reads to see who is on screen.
import { stand } from '../sets/common.mjs';
import { drawFigure, perform } from './actor.mjs';

/** A puppet on its stand: performance keys, a place on the stage, a size. */
export function puppet(fr, rig, keys, t, x, ground, scale, { flip = false, seed = 3, halo = 0.45, haloColor = '#ffcf7a', face = null, board = true, alpha = 1, hold = null, moon = null } = {}) {
  const k = typeof keys === 'string' ? [[0, keys]] : keys;
  // the references' puppets are never frozen: they breathe and sway between gestures
  let p = perform(k, t, { seed, face, life: 1.6 });
  p.root = { ...(p.root || {}), x, y: 0, scale, flip };
  if (hold) p.hold = hold;
  if (moon != null) p.moon = moon; // the crescent in Shiva's jata: 0 before he takes it, 1 after
  p = rig.plant(p, ground);
  const { ctx } = fr;
  if (board) stand(ctx, x + (flip ? -8 : 8) * scale, ground + 4 * scale, 250 * scale, scale);
  ctx.save();
  ctx.globalAlpha *= alpha;
  drawFigure(fr, rig, p, { halo, haloColor, ground: board ? null : ground, shadow: board ? 0 : 0.4 });
  ctx.restore();
  if (fr.subjects && alpha > 0.3) fr.subjects.push(subject(ctx, rig, p, ground, scale, alpha));
  return p;
}

/** Where a planted figure is on screen: its box, its head's centre and radius. */
function subject(ctx, rig, p, ground, scale, alpha) {
  const m = ctx.getTransform();
  const at = ([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  const head = at(rig.point(p, 'head', [12, -40]));
  const crown = at(rig.point(p, 'head', [0, -100]));
  const feet = at([p.root.x, ground]);
  const zoom = Math.hypot(m.a, m.b);
  const half = 150 * scale * zoom;
  return {
    id: rig.identity?.id ?? '',
    box: [feet[0] - half, crown[1], feet[0] + half, feet[1]],
    headC: head, headR: 48 * scale * zoom * (rig.identity?.headScale ?? 1),
    alpha, key: true,
  };
}

/** A puppet's pose on the stage without drawing it (to aim the camera at a hand or a face). */
export function posed(rig, keys, t, x, ground, scale, { flip = false, seed = 3 } = {}) {
  const k = typeof keys === 'string' ? [[0, keys]] : keys;
  const p = perform(k, t, { seed, life: 1.6 });
  p.root = { ...(p.root || {}), x, y: 0, scale, flip };
  return rig.plant(p, ground);
}
