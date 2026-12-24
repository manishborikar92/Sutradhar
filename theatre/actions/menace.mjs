// A weapon raised over someone and held there: the blow that may fall and does not. The one it hangs over
// shrinks from it; what they do is their own keys.
//
//   menace({ by: shiva, to: brahma, weapon: 'sword', start: 4, up: 4.6, lower: 9, end: 10 }).draw(fr, t);
import { act, unit } from '../stage/facts.mjs';
import { drift } from '../core/math.mjs';
import { reach } from '../rig/reach.mjs';
import { poseOf, put, seg, blend, aimHeld } from './common.mjs';
import { TIPS } from './strike.mjs';

const FOLD = 75;

/** Raised at `up`; it comes down, unused, from `lower` to `end`, or stays when `lower` is not given. */
export function menace({ by, to, weapon, start, up, lower = Infinity, end = lower + 0.8 }) {
  const { rig } = by, m = by.flip ? -1 : 1;
  const armed = (t) => { const p = poseOf(by, t); return { ...p, hands: { ...p.hands, F: 'fist' }, hold: { ...p.hold, F: weapon } }; };
  const over = (t) => { // the arm high and before him, clear of his face, the blade laid back over his head
    const p = armed(t), q = { ...p, j: { ...p.j, torso: (p.j.torso || 0) - 5, head: (p.j.head || 0) + 7 }, face: { ...p.face, brow: 'stern', open: 1, look: 1, lookY: 0.5 } };
    const u = unit(rig, q), sh = rig.point(q, 'armF'), shake = drift(31, t, 5) * 1.5 * u, a = reach(rig, q, 'F', [sh[0] + m * 74 * u + shake, sh[1] - 146 * u]), hand = rig.point(a, 'handF');
    return aimHeld(rig, a, 'F', TIPS[weapon], [hand[0] - m * 95 * u, hand[1] - 200 * u]);
  };
  const at = (t) => {
    const k = seg(t, start, up) * (1 - seg(t, lower, end));
    if (k <= 0 || k >= 1) return k <= 0 ? armed(t) : over(t);
    const p = blend(armed(t), over(t), k), fold = 4 * k * (1 - k); // the elbow bends on the way and the wrist keeps the blade up: the hand rises close to him
    return { ...p, j: { ...p.j, foreF: (p.j.foreF || 0) - FOLD * fold, handF: (p.j.handF || 0) + (FOLD + 15) * fold } };
  };
  return {
    at,
    draw(fr, t, { only = null } = {}) {
      if (only !== 'by') put(fr, to, poseOf(to, t));
      if (only !== 'to') put(fr, by, at(t));
      if (!only && t >= start && t <= end) act(fr, { kind: 'menace', by: by.id, to: to.id });
    },
  };
}
