// Bowing to someone: with joined palms, or down on one knee to touch their feet.
//
//   bowTo({ by: arjuna, to: shiva, how: 'feet', start: 6, down: 7.2, up: 8.6, end: 9.6 }).draw(fr, t);
import { reach, armLength } from '../rig/reach.mjs';
import { act } from '../stage/facts.mjs';
import { POSES } from '../rig/poses.mjs';
import { poseOf, put, seg, blend, atMoment, PALM } from './common.mjs';

/** how: 'palms' (a bow with joined palms) or 'feet' (kneels and touches the feet of `to`, who stands
 * within 0.65 of a body height). Down at `down`; rises from `up` to `end`, or stays when `up` is not given.
 * `headLast`: degrees the head is held back on the way down, for one whose tall crown would sweep the other. */
export function bowTo({ by, to, how = 'palms', start, down, up = Infinity, end = up + 1, headLast = 0 }) {
  const { rig } = by, foot = (t) => to.rig.point(poseOf(to, t), 'footF', [16, 2]);
  const low = (t) => {
    if (how === 'palms') return poseOf(by, t, 'bow');
    let p = poseOf(by, t, 'kneelTouch');
    // the back bends until the hand can reach
    for (let lean = 0; lean <= 60; lean += 2) {
      const b = { ...p, j: { ...POSES.kneelTouch.j, torso: 30 + lean, head: 14 - lean * 0.3 } }, s = rig.point(b, 'armF'), f = foot(t);
      if (Math.hypot(f[0] - s[0], f[1] - s[1]) < armLength(rig, b, 'F') * 0.98 || lean === 60) { p = b; break; }
    }
    return reach(rig, p, 'F', foot(t));
  };
  const at = (t) => {
    const k = seg(t, start, down) * (1 - seg(t, up, end)), a = poseOf(by, t);
    if (k <= 0) return a;
    const p = low(t);
    if (k >= 1) return p;
    const b = blend(a, p, k), back = headLast * Math.min(1, 3 * k, 4 * (1 - k)); // up at once, bowed when he is nearly down
    return rig.plant({ ...b, j: { ...b.j, head: (b.j.head || 0) - back }, root: { ...a.root } }, by.ground);
  };
  return {
    at,
    draw(fr, t) {
      const pose = at(t);
      put(fr, to, poseOf(to, t)); put(fr, by, pose);
      if (t >= start && t <= end) act(fr, { kind: 'bow', by: by.id, to: to.id, ...(how === 'feet' && atMoment(t, down) ? { mark: foot(t), touch: rig.point(pose, 'handF', PALM) } : {}) });
    },
  };
}
