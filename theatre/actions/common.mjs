// What every action shares: who takes part, how a hand is led to a point and back, and the flight of
// what is thrown or shot. An action is written once here and used by every film: it puts both bodies
// in the right pose at every moment, draws them and what passes between them, and says so in the
// frame's facts, so the action gate can check what the viewer sees.
import { posed, show } from '../stage/puppet.mjs';
import { unit, PALM } from '../stage/facts.mjs';
import { weapon } from '../rig/humanoid.mjs';
import { clamp, lerp, smooth, mix } from '../core/math.mjs';

/** Someone in an action: a rig on its place. keys: what they do outside the action (perform's keys). */
export const player = (rig, x, ground, scale, o = {}) => ({ rig, id: rig.identity?.id ?? '', x, ground, scale, flip: false, keys: 'stand', seed: 3, ...o });

export const seg = (t, a, b) => (t <= a ? 0 : smooth(clamp((t - a) / Math.max(1e-6, b - a))));
export const between = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
/** How far an action has gone out (0 to 1, done at `there`) and come back (from `back` to `end`). */
export const outAndBack = (t, start, there, back, end) => seg(t, start, there) * (1 - seg(t, back, end));

/** The player's own pose at t, standing on their ground. */
export const poseOf = (p, t, keys = p.keys) => posed(p.rig, keys, t, p.x, p.ground, p.scale, p);

/** Draw a player in a pose (`rig` when they are drawn with something of their own). */
export const put = (fr, p, pose, rig = p.rig, posedAs = null) => show(fr, rig, pose, { ...p, posed: posedAs });

/** Where a player's chest is: what a weapon is aimed at. */
export const chestOf = (p, t) => p.rig.point(poseOf(p, t), 'torso', [32, -110]);

/** The nearest frame to a moment (30 a second). */
export const atMoment = (t, m) => Math.abs(t - m) <= 1 / 60 + 1e-6;

/** The hand turned so that what it holds points at a stage point; tip: the far end, seen by the hand. */
export function aimHeld(rig, pose, side, tip, target) {
  const p = { ...pose, j: { ...pose.j, [`hand${side}`]: 0 } }, m = rig.solve(p)[`hand${side}`];
  const det = m[0] * m[3] - m[1] * m[2], x = target[0] - m[4], y = target[1] - m[5];
  const a = Math.atan2((m[0] * y - m[1] * x) / det, (m[3] * x - m[2] * y) / det) - Math.atan2(tip[1], tip[0]);
  p.j[`hand${side}`] = (Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI;
  return p;
}

/** A pose between two others of the same body. */
export const blend = (a, b, k) => ({ ...a, j: mix(a.j, b.j, k), face: k < 0.5 ? a.face : b.face, hands: k < 0.5 ? a.hands : b.hands });

/** Something from the library's hands drawn at a palm (a lotus, a pot, a sword). */
export function drawHeld(c, kind, at, u, { a = 0, flip = false } = {}) {
  c.save(); c.translate(...at); c.scale(flip ? -u * 0.9 : u * 0.9, u * 0.9); c.rotate(a); c.translate(0, -PALM[1]);
  weapon(c, kind, {}); c.restore();
}

/** Where something let go at P is q seconds later, on its way to land on `to` after T seconds. */
export function flight(P, to, q, T, g) {
  const v = [(to[0] - P[0]) / T, (to[1] - P[1] - 0.5 * g * T * T) / T], V = [v[0], v[1] + g * q];
  return { at: [P[0] + v[0] * q, P[1] + v[1] * q + 0.5 * g * q * q], v: V, a: Math.atan2(V[1], V[0]) };
}

export { unit, PALM, clamp, lerp };
