// Laying a thing down where it is meant to be: a garland on an image, a flower at a shrine. The hand carries
// it there, leaves it at `lay`, and comes back empty; from then on the film draws it in its place.
//
//   offer({ by: arjuna, at: [620, 1300], what: 'garland', draw: (c, palm, u) => ..., start: 3, lay: 4, end: 4.8 }).draw(fr, t);
import { reach } from '../rig/reach.mjs';
import { thing, act } from '../stage/facts.mjs';
import { poseOf, put, outAndBack, between, atMoment, unit, PALM, drawHeld } from './common.mjs';

/** at: the stage point the hand lays it on, within the arm's reach. both: with both hands. */
export function offer({ by, at: spot, what, draw = null, start, lay, end, both = false }) {
  const { rig } = by, palm = (pose, side = 'F') => rig.point(pose, `hand${side}`, PALM);
  const at = (t) => {
    const p = poseOf(by, t), free = { ...p, hold: { ...p.hold, F: null } }, k = outAndBack(t, start, lay, lay + 0.1, end), to = (side) => between(palm(free, side), spot, k);
    const one = reach(rig, free, 'F', to('F'));
    return both ? reach(rig, one, 'B', to('B')) : one;
  };
  return {
    at,
    draw(fr, t) {
      const pose = at(t), hand = palm(pose), u = unit(rig, pose);
      put(fr, by, pose);
      if (t < lay) {
        if (draw) draw(fr.ctx, hand, u); else drawHeld(fr.ctx, what, hand, u, { flip: by.flip });
        thing(fr, { id: `${by.id}-${what}`, kind: what, where: 'hand', by: by.id, tip: hand, tail: hand });
      }
      if (t >= start && t <= end) act(fr, { kind: 'offer', by: by.id, ...(atMoment(t, lay) ? { mark: spot, touch: hand } : {}) });
    },
  };
}
