/**
 * Walking with planted feet. A foot that is down stays exactly where it landed while the body
 * passes over it, so nobody slides on the ground (the old walkCycle skated). Heel strikes are
 * the timeline's step events, so every footfall is heard where it is seen.
 */
import { clamp01, lerp, smoother, ramp } from "../core.js";
import { stature } from "../puppet.js";
import { UNIT, m } from "../world.js";

/** World px per local unit for a character spec (the same as a look's scaleOf). */
const scaleOf = (spec) => UNIT / (stature(spec.bones) / (spec.height ?? 1.7));

/**
 * A walk from x0 to x1 (world px) whose heel strikes land on strikes (seconds).
 * o: { stance (metres each side of the root when standing, 0.08), lift (metres a swinging
 * foot rises, 0.07) }. Returns walk(t) -> { x, footF, footB, y }: the root x, the feet in the
 * character's local units and how far the hip drops (add to pose.y). Before the first step and
 * after the last it stands still. walk.start and walk.end are when it sets off and arrives.
 */
export function stepper(spec, strikes, x0, x1, o = {}) {
  const n = strikes.length, dir = Math.sign(x1 - x0) || 1, sc = scaleOf(spec);
  const s0 = m(o.stance ?? 0.08), L = (Math.abs(x1 - x0) - 2 * s0) / Math.max(1, n - 1);
  const F = [x0 - dir * s0, x0 + dir * s0];
  for (let k = 1; k < n; k++) F.push(F[k] + dir * L);
  F.push(F[n] + dir * 2 * s0);
  const iv = n > 1 ? strikes[1] - strikes[0] : 0.75;
  const S = [strikes[0] - iv, ...strikes];
  const leg = 470, liftH = m(o.lift ?? 0.07), mid = (a, b) => (a + b) / 2;
  const f = (v) => v * v * (2 - v); // starts at rest, leaves at walking speed
  const local = (rootX, fF, fB) => {
    const lf = [((fF[0] - rootX) * dir) / sc, fF[1] / sc], lb = [((fB[0] - rootX) * dir) / sc, fB[1] / sc];
    const half = Math.max(Math.abs(lf[0]), Math.abs(lb[0]));
    return { x: rootX, footF: lf, footB: lb, y: leg - Math.sqrt(Math.max(0, leg * leg - half * half)) + 4 };
  };
  const walk = (t) => {
    if (t <= S[0] || t >= S[n]) {
      const i = t <= S[0] ? 0 : n; // footfall i is the back foot when i is even
      const a = [F[i], 0], b = [F[i + 1], 0];
      return i % 2 === 0 ? local(mid(F[i], F[i + 1]), b, a) : local(mid(F[i], F[i + 1]), a, b);
    }
    let k = 0;
    while (k < n - 1 && t > S[k + 1]) k++;
    // step k: footfall k swings to k + 2 over the planted footfall k + 1
    const u = clamp01((t - S[k]) / (S[k + 1] - S[k]));
    let e = u;
    if (n === 1) e = smoother(u);
    else if (k === 0) e = f(u);
    else if (k === n - 1) e = 1 - f(1 - u);
    const rootX = lerp(mid(F[k], F[k + 1]), mid(F[k + 1], F[k + 2]), e);
    const swing = [lerp(F[k], F[k + 2], smoother(u)), -Math.sin(Math.PI * u) * liftH], planted = [F[k + 1], 0];
    return k % 2 === 0 ? local(rootX, planted, swing) : local(rootX, swing, planted);
  };
  walk.start = S[0]; walk.end = S[n]; walk.x0 = x0; walk.x1 = x1;
  return walk;
}

/** When a walk's root passes world x (bisection between a and b). */
export function whenAt(walk, x, a = walk.start, b = walk.end) {
  const d = Math.sign(walk(b).x - walk(a).x) || 1;
  for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if ((walk(c).x - x) * d < 0) a = c; else b = c; }
  return (a + b) / 2;
}

/** Arms swinging with the stride: +1..-1 in time with the steps, easing in and out. */
export function armSwing(walk, t, period = 0.75) {
  return Math.sin(((t - walk.start) * Math.PI) / period) * ramp(t, walk.start, walk.start + 0.3) * (1 - ramp(t, walk.end - 0.3, walk.end));
}
