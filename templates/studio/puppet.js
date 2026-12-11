/**
 * Sutradhar Studio rig v2: a jointed cut-out skeleton that any look can skin.
 *
 * Profile-first: the character faces +x (facing: 1) or -x (facing: -1) and can turn
 * between the two (turn: -1..1 squashes through the edge-on view). Both legs and both
 * arms are 2-bone IK chains driven by hand and foot targets, so poses are written as
 * where the hands and feet go, not as angles.
 *
 * Acting tools (all pure functions of time, so any frame renders alone):
 *   act(keys, t)        key poses with anticipation + overshoot, and follow-through:
 *                       head and hands trail the body by a few frames (overlap).
 *   walkCycle(...)      a stepping cycle with heel strikes you can put sounds on.
 *   spring(fn, t, ...)  secondary motion (braids, sashes, tassels) as a damped spring
 *                       driven by how the body accelerates.
 *   tremor(t, seed)     the small live wobble of a hand-held figure.
 *   visemeAt(track, t)  mouth / jaw opening from a lip-sync track (lipsync.py).
 *
 * Local space: feet on the ground at y = 0, up is -y, about 1000 units from the ground
 * to the top of a crown. solve() returns every joint in that space; a skin draws pieces
 * between joints, and registerSubject() reports the screen box for the QA probe.
 */
import { clamp01, lerp, easeBack, smoother, frac } from "./core.js";

export const BONES = { thigh: 235, shin: 235, upper: 175, fore: 165, hand: 70, hipY: -470, shoulderY: -800, neckY: -812, headR: 86 };

/** The default standing pose, facing right. Hands are relative to the shoulder, feet to the hip's ground point. */
export const STAND = {
  x: 0, y: 0, rot: 0, lean: 0, head: 0, jaw: 0, turn: 1,
  handF: [36, 318], handB: [-24, 318], footF: [34, 0], footB: [-34, 0],
  gripF: 0, gripB: 0,
};

export const POSES = {
  stand: {},
  attend: { head: -0.06, handF: [70, 250], handB: [-10, 320] },
  namaste: { head: 0.08, handF: [118, 120], handB: [104, 128] },
  plead: { y: 150, lean: 0.22, head: -0.18, handF: [168, 40], handB: [150, 52], footF: [150, 0], footB: [-170, 0] },
  // one knee down: the back knee and shin rest on the ground (y 240 puts the knee at y 0)
  kneel: { y: 240, lean: 0.08, head: 0.06, handF: [90, 190], handB: [70, 200], footF: [150, 0], footB: [-200, 0] },
  bow: { lean: 0.46, head: 0.3, handF: [150, 190], handB: [130, 200] },
  command: { lean: -0.06, head: -0.1, handF: [268, -40], handB: [-40, 300] },
  forbid: { lean: -0.04, head: -0.05, handF: [210, -140], handB: [-30, 300], gripF: 0 },
  bless: { lean: -0.02, head: -0.12, handF: [140, -250], handB: [40, 260] },
  cast: { lean: 0.12, head: 0.02, handF: [292, 30], handB: [-60, 220], footF: [90, 0], footB: [-80, 0] },
  windup: { lean: -0.14, head: -0.08, handF: [-110, -170], handB: [-80, 260], footF: [60, 0], footB: [-70, 0] },
  chopUp: { lean: -0.16, head: -0.12, handF: [-30, -300], handB: [-10, -280], gripF: 1, gripB: 1 },
  chopDown: { lean: 0.32, head: 0.12, handF: [230, 170], handB: [210, 180], gripF: 1, gripB: 1, footF: [80, 0], footB: [-70, 0] },
  reel: { lean: -0.2, head: -0.32, handF: [60, 120], handB: [-110, 170], footF: [10, 0], footB: [-90, 0] },
  grief: { y: 240, lean: 0.55, head: 0.5, handF: [120, 110], handB: [90, 120], footF: [140, 0], footB: [-200, 0] },
  laugh: { lean: -0.18, head: -0.3, handF: [80, 200], handB: [-90, 120] },
  stride: { lean: 0.1, head: 0.0, handF: [90, 300], handB: [-80, 300], footF: [110, 0], footB: [-110, 0] },
  lie: { rot: -Math.PI / 2, y: 0, handF: [40, 300], handB: [-20, 310], footF: [20, 0], footB: [-20, 0], head: 0.1 },
};

/** Standing height in local units, ground to the top of the head (crowns and hair knots not
 * counted): the number a character's real height in metres is measured against. */
export function stature(bones = {}) {
  const j = solve(resolve("stand"), bones);
  return -(j.headC[1] - j.B.headR);
}

export function resolve(p) {
  const P = typeof p === "string" ? POSES[p] : p;
  if (typeof p === "string" && !P) throw new Error(`unknown pose ${p}`);
  return { ...STAND, ...(P || {}) };
}

const isArr = Array.isArray;
export function blend(a, b, k) {
  const A = resolve(a), B = resolve(b), out = {};
  for (const key of Object.keys(A)) {
    const va = A[key], vb = B[key] ?? va;
    out[key] = isArr(va) ? va.map((v, i) => lerp(v, vb[i], k)) : typeof va === "number" ? lerp(va, vb, k) : k < 0.5 ? va : vb;
  }
  return out;
}

const EASE = { back: easeBack, in: (k) => k * k * k, out: (k) => 1 - Math.pow(1 - k, 3), smooth: smoother };
/** Evaluate key poses [[t, pose, dur?, ease?], ...]: each key starts blending in `dur` seconds
 * before t (default 0.45 s) and holds afterwards. ease: "back" (default: anticipation and a
 * small overshoot), "in" (accelerates into a contact: a strike that lands on t), "out", "smooth". */
function evalKeys(keys, t) {
  let cur = resolve(keys[0][1]);
  for (let i = 1; i < keys.length; i++) {
    const [tk, pose, dur = 0.45, ease = "back"] = keys[i];
    if (t <= tk - dur) break;
    cur = blend(cur, pose, (EASE[ease] || easeBack)(clamp01((t - (tk - dur)) / dur)));
  }
  return cur;
}

/**
 * Key-pose acting with overlap: the body follows the keys, the head trails by `lagHead`
 * and the hands by `lagHands` seconds, so moves read as weight shifting through the body
 * instead of every part arriving at once. `extra(t)` may return fields added on top
 * (a walk's root offset, a nod).
 */
export function act(keys, t, o = {}) {
  const lagH = o.lagHands ?? 0.07, lagHd = o.lagHead ?? 0.045;
  const body = evalKeys(keys, t), hands = evalKeys(keys, t - lagH), head = evalKeys(keys, t - lagHd);
  const out = { ...body, handF: hands.handF, handB: hands.handB, gripF: hands.gripF, gripB: hands.gripB, head: head.head, jaw: head.jaw };
  if (o.extra) Object.assign(out, o.extra(t, out));
  return out;
}

/**
 * Stepping walk from x0 to x1 between t0 and t1. Returns { x, footF, footB, bob, phase,
 * strikes } where strikes are the heel-strike times (put foley on them).
 * stride: length of one step in local units.
 */
export function walkCycle(t, t0, t1, x0, x1, stride = 170) {
  const dist = Math.abs(x1 - x0), steps = Math.max(1, Math.round(dist / stride));
  const k = clamp01((t - t0) / (t1 - t0));
  // ease the travel at both ends so starts and stops have weight
  const ek = smoother(k);
  const x = lerp(x0, x1, ek);
  const ph = ek * steps; // one unit = one step
  const i = Math.floor(ph), f = frac(ph);
  const lift = k > 0 && k < 1 ? Math.sin(Math.PI * f) : 0;
  const sw = (f - 0.5) * 2; // -1..1 within a step
  const half = stride * 0.5;
  const lead = i % 2 === 0;
  const fA = [half * sw, -lift * 46], fB = [-half * sw * 0.9, 0];
  const strikes = [];
  for (let s = 1; s <= steps; s++) strikes.push(t0 + (t1 - t0) * invSmoother(s / steps));
  return { x, footF: lead ? fA : fB, footB: lead ? fB : fA, bob: -Math.abs(Math.cos(Math.PI * f)) * 10 * (k > 0 && k < 1 ? 1 : 0), phase: ph, strikes };
}
function invSmoother(y) { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (smoother(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; }

/**
 * Secondary motion: a damped spring driven by the acceleration of a signal sig(t)
 * (for example the body's x). Returns an offset (same units as sig, scaled by gain)
 * that lags, overshoots and settles, computed from the signal's recent past so it
 * stays a pure function of t.
 */
export function spring(sig, t, o = {}) {
  const f = o.freq ?? 1.6, z = o.damp ?? 0.28, win = o.window ?? 1.6, n = o.steps ?? 48, gain = o.gain ?? 1;
  const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z), dt = win / n;
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const tau = i * dt, tt = t - tau;
    const a = (sig(tt + dt) - 2 * sig(tt) + sig(tt - dt)) / (dt * dt);
    acc += -a * Math.exp(-z * w * tau) * Math.sin(wd * tau) / wd * dt;
  }
  return acc * gain;
}

/** The small live wobble of a hand-held figure: [dx, dy, dAngle]. */
export function tremor(t, seed = 1, amt = 1) {
  const n = (a, b) => Math.sin(t * a + seed * b);
  return [amt * (n(1.7, 1.1) * 1.6 + n(3.1, 2.3) * 0.8), amt * (n(1.3, 3.7) * 1.2 + n(2.9, 0.7) * 0.6), amt * (n(1.1, 5.3) * 0.009 + n(2.3, 1.9) * 0.005)];
}

/** Jaw opening 0..1 from a lip-sync track [[t, open], ...] (see scripts/.../lipsync.py). */
export function visemeAt(track, t) {
  if (!track || !track.length) return 0;
  if (t <= track[0][0]) return track[0][1];
  for (let i = 0; i < track.length - 1; i++) {
    const [t0, v0] = track[i], [t1, v1] = track[i + 1];
    if (t < t1) return lerp(v0, v1, smoother((t - t0) / Math.max(1e-3, t1 - t0)));
  }
  return track[track.length - 1][1];
}

// ------------------------------------------------------------------ solving
export function ik2(sx, sy, tx, ty, l1, l2, bend) {
  const dx = tx - sx, dy = ty - sy;
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const a = Math.atan2(dy, dx);
  const c = clamp01(0) + (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const b = Math.acos(Math.max(-1, Math.min(1, c)));
  const ang = a - bend * b;
  const mx = sx + Math.cos(ang) * l1, my = sy + Math.sin(ang) * l1;
  const ex = sx + Math.cos(a) * d, ey = sy + Math.sin(a) * d;
  return { mid: [mx, my], end: [ex, ey], a1: ang, a2: Math.atan2(ey - my, ex - mx) };
}

const rotP = (p, a, o) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };

/**
 * Solve a pose into joints (local space, facing right; the skin mirrors for facing -1).
 * bones: optional overrides of BONES for this character's proportions.
 */
export function solve(pose, bones = {}) {
  const B = { ...BONES, ...bones };
  const hip = [pose.x, B.hipY + pose.y];
  const lean = pose.lean;
  // torso leans about the hip
  const sh = rotP([hip[0], hip[1] + (B.shoulderY - B.hipY)], lean, hip);
  const neck = rotP([hip[0] + 6, hip[1] + (B.neckY - B.hipY)], lean, hip);
  const headA = lean * 0.6 + pose.head;
  const headC = rotP([neck[0] + 8, neck[1] - B.headR * 0.95], headA, neck);
  const shF = [sh[0] + 14, sh[1] + 10], shB = [sh[0] - 14, sh[1] + 4];
  // hand targets are relative to the shoulder in the torso's frame
  const tF = rotP([shF[0] + pose.handF[0], shF[1] + pose.handF[1]], lean * 0.5, shF);
  const tB = rotP([shB[0] + pose.handB[0], shB[1] + pose.handB[1]], lean * 0.5, shB);
  const armF = ik2(shF[0], shF[1], tF[0], tF[1], B.upper, B.fore, -1);
  const armB = ik2(shB[0], shB[1], tB[0], tB[1], B.upper, B.fore, -1);
  // feet are relative to the hip's ground point (y = 0 is the ground)
  const gF = [pose.x + pose.footF[0], pose.footF[1]], gB = [pose.x + pose.footB[0], pose.footB[1]];
  const legF = ik2(hip[0] + 8, hip[1], gF[0], gF[1], B.thigh, B.shin, 1);
  const legB = ik2(hip[0] - 8, hip[1], gB[0], gB[1], B.thigh, B.shin, 1);
  return { B, hip, sh, neck, headC, headA, lean, shF, shB, armF, armB, legF, legB, pose };
}

// ------------------------------------------------------------------ probe registry
/** Report a character's screen box and key joints for the QA probe (see film.js). */
export function registerSubject(ctx, id, j, extra = {}) {
  if (typeof window === "undefined" || !window.__probeFrame) return;
  const m = ctx.getTransform();
  const pts = [j.headC, [j.headC[0], j.headC[1] - (extra.crown ?? 200)], j.legF.end, j.legB.end, j.armF.end, j.armB.end, j.hip];
  const scr = pts.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  const xs = scr.map((p) => p[0]), ys = scr.map((p) => p[1]);
  const k = Math.hypot(m.a, m.b), pad = 20 * k;
  const S = ([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  // the lowest point of the body (feet, knees, hip, back, head), each joint padded by the
  // half-width of the hide around it: this is what must rest on the ground
  const B = j.B, back = [[j.legF.end, 6], [j.legB.end, 6], [j.legF.mid, 15], [j.legB.mid, 15], [j.hip, 24], [j.sh, 22], [j.headC, B.headR * 0.8]];
  let low = -1e9;
  for (const [p, r] of back) low = Math.max(low, S(p)[1] + r * k);
  const hc = S(j.headC);
  window.__probeFrame.subjects.push({
    id, key: extra.key ?? true, soft: !!extra.soft, air: !!extra.air,
    box: [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad],
    low, headC: hc, headR: B.headR * k, face: extra.face ?? 1,
  });
  const tag = (name, p) => { window.__probeFrame.joints[`${id}.${name}`] = S(p); };
  tag("handF", j.armF.end); tag("handB", j.armB.end); tag("head", j.headC); tag("footF", j.legF.end); tag("footB", j.legB.end);
}
