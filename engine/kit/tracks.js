/**
 * Small time helpers every scene needs, so a film is written as data on the timeline rather
 * than as code: picking event times, a bump on an impact, a turn that never goes edge-on, a jaw
 * that follows the lip-sync track, and the light over the whole film.
 */
import { lerp, smooth, ramp } from "../core.js";
import { visemeAt } from "../puppet.js";

/** ev(type, who?) -> the times of the timeline's events of that type (and speaker), in order. */
export const eventsOf = (timeline) => (type, who) => timeline.events.filter((e) => e.type === type && (!who || e.who === who)).map((e) => e.t);

/** 1 at the moment of an impact, falling to 0 over d seconds: a body jolts on a stamp. */
export const hit = (t, at, d = 0.25) => (t >= at && t < at + d ? 1 - (t - at) / d : 0);

/** A turn value that never reaches 0 (a hide seen edge-on vanishes): keeps its sign. */
export const turnTo = (v) => (Math.abs(v) < 0.05 ? 0.05 * Math.sign(v || 1) : v);

/** jaw(who, t): how open a speaker's mouth is from the lip-sync track (0 for a silent one). */
export const jawFrom = (lipsync) => (who, t) => (lipsync[who] ? visemeAt(lipsync[who], t) : 0);

/**
 * The light over the whole film. keys: [[t, dim, warm], ...] eased between; flutter: times a
 * lamp gutters low for a moment and slowly comes back. o: { amount (0.3), rise ([-0.2, 0.25]
 * seconds around each time over which it dims), fall ([0.4, 1.2]: over which it recovers) }.
 * Returns light(t) -> { dim, warm } for the look's screen().
 */
export function lightTrack(keys, flutter = [], o = {}) {
  const amt = o.amount ?? 0.3, [r0, r1] = o.rise ?? [-0.2, 0.25], [f0, f1] = o.fall ?? [0.4, 1.2];
  return (t) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, d0, w0] = keys[i], [t1, d1, w1] = keys[i + 1] ?? keys[i], k = smooth(ramp(t, t0, t1));
    const fl = flutter.reduce((a, x) => a + amt * smooth(ramp(t, x + r0, x + r1)) * (1 - smooth(ramp(t, x + f0, x + f1))), 0);
    return { dim: lerp(d0, d1, k) + fl, warm: lerp(w0, w1, k) };
  };
}
