// Two bodies that hold each other, and a thing that is taken by force.
//
//   snatch({ by: hunter, to: arjuna, what: 'bow', start: 6, grip: 6.8, end: 7.8 }).draw(fr, t);
//   grapple({ by: hunter, to: arjuna, start: 8, press: 11 }).draw(fr, t);
//   embrace({ by: shiva, to: arjuna, start: 12, close: 13 }).draw(fr, t);
import { reach } from '../rig/reach.mjs';
import { thing, act } from '../stage/facts.mjs';
import { drift } from '../core/math.mjs';
import { poseOf, put, seg, between, outAndBack, atMoment, unit, PALM, drawHeld, lerp } from './common.mjs';

const palm = (p, pose, side = 'F') => p.rig.point(pose, `hand${side}`, PALM);
const FRONT = new Set(['armF', 'foreF', 'handF']);

/** `to` holds a thing out before them; the hand of `by` closes on it at `grip`, pulls, and has it.
 * They stand as for giving. `draw(ctx, palm, u)` draws one the library's hands do not know. */
export function snatch({ by, to, what, draw = null, start, grip, end }) {
  const tug = grip + 0.32; // both hold it for a moment
  const at = (t) => {
    const free = (p) => { const q = poseOf(p, t); return { ...q, hold: { ...q.hold, F: null }, hands: { ...q.hands, F: 'fist' } }; };
    const a = free(by), b = free(to), m = by.flip ? -1 : 1, chest = (p, q) => p.rig.point(q, 'torso', [32, -96]);
    const place = between(chest(by, a), chest(to, b), 0.52), u = unit(by.rig, a), pulled = [place[0] - m * 34 * u * seg(t, grip, tug), place[1]];
    const home = [chest(by, a)[0] + m * 52 * u, chest(by, a)[1] - 30 * u];
    const taker = reach(by.rig, a, 'F', t < tug ? between(palm(by, a), pulled, seg(t, start, grip)) : between(pulled, home, seg(t, tug, end - 0.2)));
    const holder = reach(to.rig, b, 'F', t < tug ? pulled : between(pulled, palm(to, b), seg(t, tug, end)));
    if (t > tug) holder.j = { ...holder.j, torso: (holder.j.torso || 0) - 9 * outAndBack(t, tug, tug + 0.2, tug + 0.5, end) };
    return [{ ...taker, face: { ...taker.face, brow: 'calm' } }, { ...holder, face: { ...holder.face, brow: t < tug ? 'stern' : 'lift' } }];
  };
  return {
    at,
    draw(fr, t) {
      const [taker, holder] = at(t), theirs = t >= tug, who = theirs ? by : to, pose = theirs ? taker : holder, hand = palm(who, pose), u = unit(who.rig, pose);
      put(fr, to, holder); put(fr, by, taker);
      if (draw) draw(fr.ctx, hand, u); else drawHeld(fr.ctx, what, hand, u, { flip: who.flip });
      thing(fr, { id: `${to.id}-${what}`, kind: what, where: 'hand', by: who.id, tip: hand, tail: hand });
      if (t >= start && t <= end) act(fr, { kind: 'snatch', by: by.id, to: to.id, ...(atMoment(t, grip) ? { mark: palm(to, holder), touch: palm(by, taker) } : {}) });
    },
  };
}

/** Wrestling: they close, lock hands on each other's shoulders and strain to and fro; from `press`, `by`
 * stands firm and bears `to` down. They stand about 0.4 to 0.5 of a body height apart. */
export function grapple({ by, to, start, press = Infinity, end = Infinity }) {
  const at = (t) => {
    const lock = seg(t, start, start + 0.4), down = seg(t, press, press + 0.7), m = by.flip ? -1 : 1;
    const shove = lock * (Math.sin(t * 4.6) * 9 + drift(12, t, 1.4) * 10) * (1 - 0.7 * down), u0 = unit(by.rig, poseOf(by, t));
    const lean = (p, q, k, sink) => {
      const pose = poseOf({ ...p, x: p.x + (shove + m * 26 * down) * u0 }, t);
      const j = { ...pose.j, torso: 13 * lock * k - (p === to ? 16 * down : 0), head: (p === to ? 10 * down : -4) * lock, thighB: 24 * lock, shinB: 6 + 20 * sink, thighF: lerp(-3, -30 - 26 * sink, lock), shinF: lerp(0, 26 + 52 * sink, lock) };
      return p.rig.plant({ ...pose, j, hands: { F: 'fist', B: 'fist' }, hold: { F: null, B: null }, face: { ...pose.face, brow: p === to ? (down > 0.3 ? 'sad' : 'stern') : 'calm', open: p === to ? 1 - 0.55 * down : 0.9 } }, p.ground);
    };
    const a = lean(by, to, 1 - 0.8 * down, 0), b = lean(to, by, 1, down);
    const hold = (p, pose, o, other) => {
      const far = o.rig.point(other, 'torso', [-34, -128]), arm = o.rig.point(other, 'armF', [0, 52]), rest = [palm(p, pose), palm(p, pose, 'B')];
      return reach(p.rig, reach(p.rig, pose, 'F', between(rest[0], arm, lock)), 'B', between(rest[1], far, lock));
    };
    return [hold(by, a, to, b), hold(to, b, by, a)];
  };
  return {
    at,
    draw(fr, t) {
      const [a, b] = at(t);
      put(fr, { ...to, x: b.root.x }, b); put(fr, { ...by, x: a.root.x }, a);
      if (t >= start && t <= end) act(fr, { kind: 'grapple', by: by.id, to: to.id });
    },
  };
}

/** `by` opens their arms, `to` comes into them, face to face, the eyes closed; the arms close round at `close` and stay. */
export function embrace({ by, to, start, close }) {
  const m = by.flip ? -1 : 1;
  const at = (t) => {
    const come = seg(t, start, close), round = seg(t, close - 0.45, close + 0.1), open = seg(t, start - 0.3, start + 0.3), a = poseOf(by, t), u = unit(by.rig, a);
    const near = by.x + m * 158 * u, x = lerp(to.x, near, come), p = poseOf({ ...to, x }, t);
    const b = to.rig.plant({ ...p, j: { ...p.j, torso: 11 * come, head: -5 * come, thighB: 8 * come, thighF: -16 * come, shinF: 18 * come, shinB: 8 * come }, hold: { F: null, B: null }, face: { ...p.face, open: 1 - 0.75 * come, brow: 'calm' } }, to.ground);
    const A = { ...a, j: { ...a.j, torso: (a.j.torso || 0) + 6 * round, head: (a.j.head || 0) - 3 * round }, hold: { ...a.hold, F: null, B: null } }, chest = by.rig.point(A, 'torso', [0, -110]);
    const wide = [[chest[0] + m * 178 * u, chest[1] + 40 * u], [chest[0] + m * 120 * u, chest[1] + 96 * u]];
    const back = [to.rig.point(b, 'torso', [-46, -104]), to.rig.point(b, 'torso', [-34, -46])];
    const lead = (side, i) => between(between(palm(by, A, side), wide[i], open), back[i], round);
    const c = reach(to.rig, b, 'F', between(palm(to, b), by.rig.point(A, 'torso', [-20, -58]), come));
    return [reach(by.rig, reach(by.rig, A, 'F', lead('F', 0)), 'B', lead('B', 1)), c];
  };
  return {
    at,
    draw(fr, t) {
      const [a, b] = at(t), front = new Set(by.rig.parts.map((p) => p.id).filter((id) => !FRONT.has(id)));
      put(fr, by, a); put(fr, { ...to, x: b.root.x }, b);
      by.rig.draw(fr.ctx, a, { hide: front }); // the near arm goes round the one who is held
      if (t >= start) act(fr, { kind: 'embrace', by: by.id, to: to.id });
    },
  };
}
