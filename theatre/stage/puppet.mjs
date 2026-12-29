// Putting a puppet on the stage: its performance keys, its place, its size, its stand. Each
// puppet drawn is registered on the frame (fr.subjects: who, where on screen, the head), which is
// what the thumbnail frames its hero by and the continuity check reads to see who is on screen, and
// it says what its body does (stage/facts.mjs), which the action check reads.
import { stand } from '../sets/common.mjs';
import { drawFigure, perform } from './actor.mjs';
import { figure } from './facts.mjs';
import { drawLit } from './light.mjs';

/** A puppet on its stand: performance keys, a place on the stage, a size. */
export function puppet(fr, rig, keys, t, x, ground, scale, { flip = false, seed = 3, halo = 0.45, haloColor = '#ffcf7a', face = null, board = true, alpha = 1, hold = null, moon = null, speak = null, wreath = null, mail = null, wind = null, aloft = false, shadow = null } = {}) {
  const k = typeof keys === 'string' ? [[0, keys]] : keys;
  // the references' puppets are never frozen: they breathe and sway between gestures
  const p = posed(rig, k, t, x, ground, scale, { flip, seed, face, hold, moon, speak, wreath, mail, wind });
  const named = k.filter(([kt]) => kt <= t).at(-1)?.[1] ?? k[0][1];
  return show(fr, rig, p, { x, ground, scale, flip, halo, haloColor, board, alpha, aloft, shadow, posed: typeof named === 'string' ? named : null });
}

/** A posed and planted figure put on the stage: drawn in the place's light when it has one, else on its
 * lamp-lit stand, and said to be there. `aloft` is for one who is meant to stand off the ground, `vast` for one
 * who has grown past the size they keep beside others. */
export function show(fr, rig, p, { x, ground, scale, flip = false, halo = 0.45, haloColor = '#ffcf7a', board = true, alpha = 1, aloft = false, posed = null, shadow = null, vast = false }) {
  const { ctx } = fr;
  figure(fr, rig, p, { ground, alpha, posed, aloft, vast });
  if (fr.lit) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    drawLit(fr, rig, p, { x, ground, scale, shadow, aloft });
    ctx.restore();
    if (fr.subjects && alpha > 0.3) fr.subjects.push(subject(ctx, rig, p, ground, scale, alpha));
    return p;
  }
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

/** A puppet's pose on the stage without drawing it (for the camera, and for the action library). */
export function posed(rig, keys, t, x, ground, scale, { flip = false, seed = 3, face = null, hold = null, moon = null, speak = null, wreath = null, mail = null, wind = null } = {}) {
  const k = typeof keys === 'string' ? [[0, keys]] : keys;
  const p = perform(k, t, { seed, face, speak, life: 1.6 });
  p.root = { ...(p.root || {}), x, y: 0, scale, flip };
  if (hold) p.hold = hold;
  if (moon != null) p.moon = moon; // the crescent in Shiva's jata: 0 before he takes it, 1 after
  if (wreath != null) p.wreath = wreath; // a garland laid on the head: 0 none, 1 there
  if (mail != null) p.mail = mail; // the mail one was born in: 1 whole .. 0 cut away
  if (wind != null) p.wind = wind; // what the wind does to a loose cloth: 0 still .. 1
  return rig.plant(p, ground);
}

/**
 * A creature that is not a person (a bird, a beast) put on the stage in the place's light, over its rig's own
 * resting joints. ground: where it stands, or, `aloft`, the height its body hangs at; rot turns it. If its rig
 * says who it is (`rig.who`) and where its head is (`rig.look`), it is registered as seen there, as far as its body comes (`rig.ends`).
 */
export function creature(fr, rig, pose, { x, ground, scale = 1, flip = false, rot = 0, aloft = false, alpha = 1 }) {
  const { ctx } = fr, p = { ...pose, j: { ...rig.rest?.j, ...pose.j }, root: { x, y: aloft ? ground : 0, scale, flip, rot } }, q = aloft ? p : rig.plant(p, ground);
  ctx.save(); ctx.globalAlpha *= alpha; drawLit(fr, rig, q, { x, ground, scale, aloft }); ctx.restore();
  if (rig.who && rig.look) { const [hx, hy, r] = rig.look; fr.appear(ctx, rig.who, ...rig.point(q, 'head', [hx, hy]), r * scale, { alpha, reach: rig.ends?.map(([part, xy]) => rig.point(q, part, xy)) }); }
  return q;
}
