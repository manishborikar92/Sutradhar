// Pulling at what will not come easily: a rope, a rooted tree, a tail across a path. The hands close on it at
// `grip`; from then on the whole body leans away from it and strains until `end`, when they let go.
//
//   haul({ by: bhima, at: (t) => [540, 1470], both: true, start: 6, grip: 6.7, end: 9 }).draw(fr, t);
import { reach } from '../rig/reach.mjs';
import { act } from '../stage/facts.mjs';
import { poseOf, put, outAndBack, between, atMoment, unit, PALM, seg } from './common.mjs';

/** at: the stage point the leading hand holds, or (t) => it; a second hand (`both`) holds `apart` away along `along`
 * (radians). low: how far they stoop for it at least, 0 upright
 * .. 1.6 on one knee; they go down as far as it takes to reach. side: the hand that does it when it is one. effort: 0..1. */
export function haul({ by, at: spot, both = false, side = 'F', low = 0, along = 0, apart = 74, effort = 1, start, grip, end = Infinity, face = {} }) {
  const { rig } = by, point = (t) => (typeof spot === 'function' ? spot(t) : spot), palm = (p, s) => rig.point(p, `hand${s}`, PALM);
  const lead = both ? 'F' : side;
  const stooped = (t, low) => {
    const p = poseOf(by, t), k = outAndBack(t, start, grip, end, end + 0.5), pull = seg(t, grip, grip + 0.35) * k * effort, u = unit(rig, p), m = by.flip ? -1 : 1;
    const heave = pull * (0.5 + 0.5 * Math.sin((t - grip) * 5.2)), shake = pull * Math.sin(t * 43) * 0.8;
    // stooped to reach it, then the weight thrown back and the legs braced
    const j = { ...p.j, torso: (p.j.torso || 0) * (1 - k) + k * (Math.min(64, 58 * low) - (20 * pull + 5 * heave) * Math.max(0.08, 1 - low)) + shake, head: (p.j.head || 0) * (1 - k) + k * (-14 * Math.min(1, low) + 8 * pull) + shake };
    if (k > 0) { const b = Math.max(low, 0.4 * effort); j.thighF = (p.j.thighF || 0) * (1 - k) - k * (22 + 46 * b); j.shinF = (p.j.shinF || 0) * (1 - k) + k * (10 + 52 * b + 4 * heave); j.thighB = (p.j.thighB || 0) * (1 - k) + k * (20 + 4 * b); j.shinB = (p.j.shinB || 0) * (1 - k) + k * (10 + 58 * b + 4 * heave); j.footF = k * 12 * b; }
    if (!both) { const o = side === 'F' ? 'B' : 'F'; j[`arm${o}`] = (p.j[`arm${o}`] || 0) * (1 - k) + k * 38; j[`fore${o}`] = (p.j[`fore${o}`] || 0) * (1 - k) - k * 74; } // the idle hand goes to the hip
    let q = rig.plant({ ...p, j, hold: { ...p.hold, F: null, B: null }, hands: k > 0.5 ? { F: 'fist', B: 'fist', ...(both ? {} : { [side === 'F' ? 'B' : 'F']: 'open' }) } : p.hands, face: { ...p.face, ...(k > 0.5 ? { brow: 'stern', ...face } : {}) } }, by.ground);
    const P = point(t), second = [P[0] - m * Math.cos(along) * apart * u, P[1] - Math.sin(along) * apart * u];
    for (const s of both ? ['F', 'B'] : [side]) q = reach(rig, q, s, between(palm(q, s), s === 'F' || !both ? P : second, k));
    return q;
  };
  const miss = (low) => { const t = grip + 0.35, a = palm(stooped(t, low), lead), b = point(t); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  let deep = low; while (deep < 1.6 && miss(deep) > 3) deep += 0.05;
  const at = (t) => stooped(t, deep);
  return {
    at,
    draw(fr, t) {
      const pose = at(t); put(fr, by, pose);
      if (t >= start && t <= end) act(fr, { kind: 'haul', by: by.id, ...(atMoment(t, grip) ? { mark: point(t), touch: palm(pose, lead) } : {}) });
    },
  };
}
