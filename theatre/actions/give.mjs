// Giving: one holds a thing out, the other's hand comes to meet it, it changes hands at `meet`, and
// both draw back. The two must stand within arm's reach (about 0.55 to 0.85 of a body height apart).
//
//   give({ by: king, to: sage, what: 'lotus', start: 4, meet: 5.2, end: 6.4 }).draw(fr, t);
import { reach } from '../rig/reach.mjs';
import { thing, act } from '../stage/facts.mjs';
import { poseOf, put, outAndBack, between, atMoment, unit, PALM, drawHeld } from './common.mjs';

/** what: the thing's name; `draw(ctx, palm, u)` draws one the library's hands do not know. */
export function give({ by, to, what, draw = null, start, meet, end }) {
  const palm = (p, pose) => p.rig.point(pose, 'handF', PALM);
  /** Both poses at t, their front hands led to the place between the two chests. */
  const at = (t) => {
    const poses = [by, to].map((p) => ({ ...poseOf(p, t), hold: { ...poseOf(p, t).hold, F: null } }));
    const place = between(...[by, to].map((p, i) => p.rig.point(poses[i], 'torso', [32, -96])), 0.5);
    return poses.map((pose, i) => reach([by, to][i].rig, pose, 'F', between(palm([by, to][i], pose), place, outAndBack(t, start + (i ? 0.2 : 0) * (meet - start), meet - 0.12, meet + 0.12, end))));
  };
  return {
    at,
    draw(fr, t) {
      const [giver, taker] = at(t), theirs = t >= meet, who = theirs ? to : by, pose = theirs ? taker : giver, hand = palm(who, pose), u = unit(who.rig, pose);
      put(fr, by, giver); put(fr, to, taker);
      if (draw) draw(fr.ctx, hand, u); else drawHeld(fr.ctx, what, hand, u, { flip: who.flip });
      thing(fr, { id: `${by.id}-${what}`, kind: what, where: 'hand', by: who.id, tip: hand, tail: hand });
      if (t >= start && t <= end) act(fr, { kind: 'give', by: by.id, to: to.id, ...(atMoment(t, meet) ? { mark: palm(to, taker), touch: palm(by, giver) } : {}) });
    },
  };
}
