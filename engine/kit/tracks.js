/**
 * Small time helpers every scene needs, so a film is written as data on the timeline rather
 * than as code: a bump on an impact, a turn that never goes edge-on, a jaw
 * that follows the lip-sync track, and the light over the whole film.
 */
import { lerp, smooth, smoother, ramp, clamp01 } from "../core.js";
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
 * Returns light(t) -> { dim, warm } for the look's surface().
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

/**
 * The shape of a body at full flight, in its own frame (as if standing, before it is turned
 * along its way): stretched straight, the lead arm reaching past the head, the other arm along
 * the side, the legs trailing together with one knee a little bent, the head lifted to look
 * where it goes. A look or a film may pass its own as o.body.
 */
export const FLIGHT_BODY = { y: 0, lean: 0, head: -0.25, handF: [60, -320], handB: [-20, 300], footF: [12, 0], footB: [-70, -60] };

/**
 * Flight attitude from the path a body flies: how fast and which way it goes decides how it
 * holds itself, so no film has to key it. Slow (hovering, taking off, braking) it is the
 * blocking's own pose; as it speeds up the whole body turns to lie along its way, climbing or
 * diving with it, and takes the flight shape (FLIGHT_BODY); as it brakes it flares, tipping
 * back against the way it went. The body turns about its middle, so it stays on its path.
 *
 * pose: the actor's pose at t; at(t) -> [x, y] where the actor is (metres or px, y up);
 * o: { cruise (speed, in at's units per second, at which it is fully stretched: 3.5),
 *      hover (speed under which it holds the blocking pose: 0.6), follow (0..1, how far the
 *      body tips into a climb or dive: 0.85, a body is not an arrow), flare (radians it tips
 *      back when braking hard: 0.3), brake (deceleration that is braking hard: 3),
 *      window (s over which speed is measured: 0.12), body (the flight shape), pivot (the
 *      body's middle, local height: -635), face (+1 / -1, else from the way it goes) }.
 * Returns the pose to draw, with { rot, pivot } set; its speed 0..1 is in .flying.
 */
export function flight(pose, at, t, o = {}) {
  const w = o.window ?? 0.12, a = at(t - w), b = at(t + w), a2 = at(t - 2 * w), b2 = at(t + 2 * w);
  const vx = (b[0] - a[0]) / (2 * w), vy = (b[1] - a[1]) / (2 * w), sp = Math.hypot(vx, vy);
  const spIn = Math.hypot(a[0] - a2[0], a[1] - a2[1]) / w, spOut = Math.hypot(b2[0] - b[0], b2[1] - b[1]) / w;
  const hover = o.hover ?? 0.6, cruise = o.cruise ?? 3.5;
  const k = smoother(clamp01((sp - hover) / Math.max(1e-6, cruise - hover)));
  const face = o.face ?? (Math.abs(vx) > 0.05 * cruise ? Math.sign(vx) : (pose.turn ?? 1) < 0 ? -1 : 1);
  const pitch = Math.max(-1.2, Math.min(1.2, Math.atan2(vy, Math.abs(vx)) * (o.follow ?? 0.85)));
  const flare = clamp01((spIn - spOut) / (2 * w) / (o.brake ?? 3)) * (1 - k) * (o.flare ?? 0.3);
  const body = o.body ?? FLIGHT_BODY, out = { ...pose };
  for (const [f, v] of Object.entries(body)) {
    const p0 = pose[f] ?? (Array.isArray(v) ? [0, 0] : 0);
    out[f] = Array.isArray(v) ? p0.map((x, i) => lerp(x, v[i], k)) : lerp(p0, v, k);
  }
  out.turn = face * Math.abs(pose.turn ?? 1);
  out.rot = lerp(pose.rot ?? 0, face * (Math.PI / 2 - pitch), k) - face * flare;
  out.pivot = lerp(pose.pivot ?? 0, o.pivot ?? -635, k);
  out.flying = k;
  return out;
}
