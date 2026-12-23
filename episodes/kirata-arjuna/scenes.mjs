// What the film's shots and its staging trials share: the two places, the cast, and the fight's actions.
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { forest, canopy, nearLeaves } from '../../theatre/sets/forest.mjs';
import { mountain, snowfall } from '../../theatre/sets/mountain.mjs';
import { drawLit } from '../../theatre/stage/light.mjs';
import { player, put, poseOf } from '../../theatre/actions/common.mjs';
import { shoot } from '../../theatre/actions/index.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

export const BARE = { hold: { F: null, B: null } };
export const TURNED = { flip: true, seed: 5 };
export const RELEASES = [0.7, 1.55, 2.4, 3.25, 4.1, 4.95, 5.8, 6.65];

/** A shot in the forest: the camera, the place, whoever is in it, the leaves before them. */
export const wood = (o, draw, c = {}) => (fr, t, S, sh) => {
  frame(fr, sh, t); forest(fr, t, o); draw(fr, t, S, sh); canopy(fr, t, c); nearLeaves(fr, t, c.near || {});
};
/** A shot on the snow. */
export const snow = (o, draw, wind = 0.3) => (fr, t, S, sh) => {
  frame(fr, sh, t); mountain(fr, t, o); draw(fr, t, S, sh); snowfall(fr, t, { wind: typeof wind === 'function' ? wind(t) : wind });
};

/** Someone of the cast on their own: who, where, how big, what they do. */
export const one = (fr, t, rig, x, ground, scale, o = {}) => { const p = player(rig, x, ground, scale, o); return put(fr, p, poseOf(p, t)); };

/** The boar: running (phase), struck (arrows), falling (down: 0..1). */
const boarPose = (rig, x, ground, scale, { phase = 0, arrows = 0, down = 0, flip = true } = {}) => {
  const run = CAST.gallop(phase), still = 1 - down, j = {};
  for (const [k, v] of Object.entries(run.j)) if (/^[ul][FB]/.test(k)) j[k] = v * still; // the legs only
  if (down > 0) for (const n of ['FL', 'FR', 'BL', 'BR']) { j[`u${n}`] = (j[`u${n}`] || 0) - (n[0] === 'F' ? 78 : -74) * down; j[`l${n}`] = (j[`l${n}`] || 0) + (n[0] === 'F' ? 26 : -20) * down; }
  j.head = (j.head || 0) + 20 * down;
  return rig.plant({ j, arrows, down, root: { x, y: 0, scale, flip, rot: (run.pitch || 0) * still + 7 * down } }, ground);
};
/** Where the two arrows that bring him down go in, on the stage. */
export const wounds = (rig, ...at) => { const p = boarPose(rig, ...at); return [[34, -34], [-28, -26]].map((w) => rig.point(p, 'body', w)); };
export function boarAt(fr, t, rig, x, ground, scale, o = {}) {
  const pose = boarPose(rig, x, ground, scale, o);
  drawLit(fr, rig, pose, { x, ground, scale });
  const [hx, hy] = rig.point(pose, 'head', [40, 0]);
  fr.appear(fr.ctx, 'muka', hx, hy, 60 * scale);
  return pose;
}

/** The first shots: Arjuna's arrows break on a hunter who does not move. */
export const duel = (A, K, x, xk, ground, scale) => shoot({ by: player(A, x, ground, scale), to: player(K, xk, ground, scale, { ...TURNED, ...BARE }), releases: RELEASES, after: 'break' });

export const rigs = () => ({
  A: humanoid(CAST.arjuna), K: humanoid(CAST.kirata), Ki: humanoid(CAST.kirati), Sh: humanoid(CAST.shiva), P: humanoid(CAST.parvati),
  G: humanoid(CAST.agni), V: humanoid(CAST.bharavi), bhima: humanoid(CAST.bhima), boar: CAST.demonBoar(),
});
