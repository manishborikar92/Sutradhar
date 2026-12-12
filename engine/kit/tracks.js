/**
 * Small time helpers every scene needs, so a film is written as data on the timeline rather
 * than as code: a bump on an impact, a turn that never goes edge-on, a jaw
 * that follows the lip-sync track, and the light over the whole film.
 */
import { lerp, smooth, ramp, clamp01 } from "../core.js";
import { visemeAt } from "../puppet.js";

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

/**
 * A flight cycle: what a flying body does over and above the fly pose, so it never glides like
 * a cut-out on a wire. The body bobs on a slow beat, the legs kick in turn, the lead arm
 * presses forward and the head lifts to see where it goes. speed 0..1 (how hard it is
 * flying) scales it all. Returns pose fields to add: { y, lean, head, handF, footF, footB }.
 */
export function flyCycle(t, o = {}) {
  const sp = clamp01(o.speed ?? 1), f = o.rate ?? 1.6, ph = 2 * Math.PI * f * t + (o.seed ?? 0);
  const kick = Math.sin(ph), bob = Math.sin(ph * 0.5);
  return {
    y: -18 * bob * sp,
    lean: 0.04 * Math.sin(ph * 0.5 + 0.8) * sp,
    head: -0.06 * sp + 0.03 * Math.sin(ph * 0.5 + 1.6),
    handF: [18 * sp * (1 + 0.3 * bob), -10 * bob * sp],
    footF: [-30 * kick * sp, 24 * kick * sp],
    footB: [30 * kick * sp, -24 * kick * sp],
  };
}

/** Add flyCycle's offsets to a pose (arrays element by element). */
export function addCycle(pose, cyc) {
  const out = { ...pose };
  for (const [k, v] of Object.entries(cyc)) out[k] = Array.isArray(v) ? (pose[k] ?? [0, 0]).map((x, i) => x + v[i]) : (pose[k] ?? 0) + v;
  return out;
}

/**
 * Speed lines behind something moving fast: streaks trailing from (x, y) against its way
 * (dir: unit vector it moves along), longer and more of them the faster it goes (speed 0..1).
 * The streaks are stable for a drawing and change with it (drawing: env.drawing), so they read
 * as drawn, not as noise. o: { color, width (px at zoom 1), spread (px), count, alpha }.
 */
export function speedLines(c, x, y, dir, speed, drawing = 0, o = {}) {
  const sp = clamp01(speed);
  if (sp < 0.05) return;
  const n = Math.round((o.count ?? 9) * sp), spread = o.spread ?? 260, len = 420 * sp;
  const [dx, dy] = dir, nx = -dy, ny = dx;
  c.save();
  c.strokeStyle = o.color ?? "rgba(40,24,10,1)";
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const r1 = Math.abs(Math.sin((i + 1) * 12.9898 + drawing * 4.1414)), r2 = Math.abs(Math.sin((i + 1) * 78.233 + drawing * 2.7183));
    const off = (r1 - 0.5) * spread, back = 60 + r2 * 160, l = len * (0.5 + 0.5 * r2);
    const x0 = x + nx * off - dx * back, y0 = y + ny * off - dy * back;
    c.globalAlpha = (o.alpha ?? 0.55) * (0.4 + 0.6 * r2) * sp;
    c.lineWidth = (o.width ?? 6) * (0.5 + 0.5 * r1);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 - dx * l, y0 - dy * l); c.stroke();
  }
  c.restore();
}

/** 0..1 how fast a point moves, from its positions just before and after t (metres a second / top). */
export function speedOf(pos, t, top = 30, h = 1 / 30) {
  const [x0, y0] = pos(t - h), [x1, y1] = pos(t + h);
  return clamp01(Math.hypot(x1 - x0, y1 - y0) / (2 * h) / top);
}
