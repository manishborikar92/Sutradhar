// Throwing a weapon: it is in the hand while the arm goes back, leaves the hand at `release`, and
// lands on the one it was thrown at. A spear flies point first; a discus turns as it goes.
//
//   hurl({ by: indra, to: vritra, what: 'trishul', start: 2, release: 2.8 }).draw(fr, t);
import { reach } from '../rig/reach.mjs';
import { thing, act } from '../stage/facts.mjs';
import { poseOf, put, chestOf, seg, blend, unit, PALM, drawHeld, flight } from './common.mjs';
import { TIPS } from './strike.mjs';

/** what: the weapon; `draw(ctx, at, u, a)` draws one the library's hands do not know. spin: turns a
 * second for a weapon that spins, null for one that flies point first. */
export function hurl({ by, to = null, mark = null, what, draw = null, spin = null, start, release, air = 0.5, end = release + 0.9 }) {
  const { rig, flip } = by, m = flip ? -1 : 1, tip = TIPS[what] ?? [0, -40];
  const aim = mark ?? chestOf(to, release + air), long = Math.hypot(...tip);
  const free = (t) => { const p = poseOf(by, t); return { ...p, hold: { ...p.hold, F: null, ...(rig.identity?.holds?.B === what ? { B: null } : {}) }, hands: { ...p.hands, F: 'fist' } }; };
  const back = (t) => { const p = free(t); return { ...p, j: { ...p.j, torso: (p.j.torso || 0) - 12, armF: -196, foreF: -34 }, face: { ...p.face, brow: 'stern' } }; };
  const thrown = (t) => { const p = free(t), b = { ...p, j: { ...p.j, torso: (p.j.torso || 0) + 10 }, face: { ...p.face, brow: 'stern' } }; return reach(rig, b, 'F', aim); };
  const at = (t) => {
    const up = start + (release - start) * 0.65;
    if (t < up) return blend(free(t), back(t), seg(t, start, up));
    if (t < release) return blend(back(t), thrown(t), seg(t, up, release));
    return blend(thrown(t), free(t), seg(t, release + 0.25, end));
  };
  const u = unit(rig, poseOf(by, release)), palm = (pose) => rig.point(pose, 'handF', PALM), weight = spin == null ? 260 : 60;
  /** The weapon at t: its middle, its point, the way it points. */
  const weapon = (t) => {
    if (t >= release + air) return null;
    const pose = at(Math.min(t, release - 1e-4)), hand = palm(pose), line = flight(palm(at(release - 1e-4)), aim, Math.max(0, t - release), air, weight * u);
    const a = t < release ? Math.atan2(aim[1] - hand[1], aim[0] - hand[0]) : line.a, p = t < release ? hand : line.at;
    // a spear lands by its point: the hand's grip runs back along it as it flies
    const k = spin == null ? long * u * 0.9 : 0, slide = t < release ? 1 : 1 - Math.min(1, (t - release) / air);
    return { p: [p[0] - Math.cos(a) * k * (1 - slide), p[1] - Math.sin(a) * k * (1 - slide)], a, v: line.v, tip: [p[0] + Math.cos(a) * k * slide, p[1] + Math.sin(a) * k * slide], flying: t >= release };
  };
  const paint = (c, w, t) => {
    const turn = spin == null ? Math.atan2(Math.sin(w.a), Math.cos(w.a) * m) - Math.atan2(tip[1], tip[0]) : (w.flying ? (t - release) * spin * 2 * Math.PI : 0);
    if (draw) draw(c, w.p, u, turn); else drawHeld(c, what, w.p, u, { a: turn, flip });
  };
  return {
    at, weapon,
    draw(fr, t, { only = null } = {}) {
      const w = weapon(t);
      if (to && only !== 'by') put(fr, to, poseOf(to, t));
      if (only !== 'to') put(fr, by, at(t));
      if (w && (w.flying || only !== 'to')) {
        paint(fr.ctx, w, t);
        thing(fr, { id: `${by.id}-${what}`, kind: what, where: w.flying ? 'air' : 'hand', by: by.id, to: to?.id, tip: w.tip, tail: w.flying ? null : w.p, a: spin == null ? w.a : null, v: w.flying ? w.v : null, target: aim });
      }
      if (t >= start && t <= release + air) act(fr, { kind: 'hurl', by: by.id, to: to?.id ?? null });
    },
  };
}
