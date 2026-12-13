/**
 * Sutradhar puppet rig: a jointed cut-out skeleton that any look can skin.
 *
 * Profile-first: the character faces +x (facing: 1) or -x (facing: -1) and can turn
 * between the two (turn: -1..1 squashes through the edge-on view). Both legs and both
 * arms are 2-bone IK chains driven by hand and foot targets, so poses are written as
 * where the hands and feet go, not as angles.
 *
 * Acting tools (all pure functions of time, so any frame renders alone):
 *   act(keys, t)        key poses with anticipation + overshoot, and follow-through:
 *                       head and hands trail the body by a few frames (overlap).
 *   tremor(t, seed)     the small live wobble of a hand-held figure.
 *   visemeAt(track, t)  mouth / jaw opening from a lip-sync track (lipsync.py).
 *   feel / withFeel     an emotion (EMOTIONS) on the face and in the body; feelAt reads a
 *                       track of emotions over time. blinkAt(t, seed) keeps faces alive.
 *
 * Local space: feet on the ground at y = 0, up is -y, about 1000 units from the ground
 * to the top of a crown. solve() returns every joint in that space; a skin draws pieces
 * between joints, and registerSubject() reports the screen box for the QA probe.
 */
import { clamp01, lerp, easeBack, smoother } from "./core.js";

export const BONES = { thigh: 235, shin: 235, upper: 175, fore: 165, hand: 70, hipY: -470, shoulderY: -800, neckY: -812, headR: 86 };

/** The default standing pose, facing right. Hands are relative to the shoulder, feet to the hip's ground point. */
export const STAND = {
  x: 0, y: 0, rot: 0, lean: 0, head: 0, jaw: 0, turn: 1,
  handF: [36, 318], handB: [-24, 318], footF: [34, 0], footB: [-34, 0],
  gripF: 0, gripB: 0,
  // the face (see FACE): every field is a number, so faces blend between keys like the body
  browUp: 0, browTilt: 0, lid: 0, mouth: 0, gaze: 0, gazeY: 0, tear: 0,
  // cartoon extras a look may draw (the toon look does; the others ignore them):
  // squash -1..1 (stretched tall .. squashed flat), blush and sweat 0..1, and mark, a symbol
  // over the head ("!", "?", "anger", "sweat", "zzz", "stars", "bulb", "steam", "hearts", "shock"),
  // and holds, a thing carried in the front hand ("stone", "bucket", "pot"; "" for none), so a
  // character who picks something up, carries it or pours from it is seen to have it in hand
  squash: 0, blush: 0, sweat: 0, mark: "", holds: "",
};

/**
 * The face fields, each -1..1 (lid and tear 0..1, lid below 0 opens the eye wide):
 *   browUp    the whole brow raised (+) or lowered (-)
 *   browTilt  the brow's front end down toward the nose (+, anger, effort) or up (-, sorrow, pleading)
 *   lid       the upper lid closing: 0.3 soft, 0.6 heavy with grief, 1 shut (sleep, death)
 *   mouth     the corner of the lips turned up (+, smile) or down (-)
 *   gaze      the pupil toward the front of the eye (+) or back (-); gazeY down (+) or up (-)
 *   tear      a tear drop under the eye and its track down the cheek
 */
export const FACE = ["browUp", "browTilt", "lid", "mouth", "gaze", "gazeY", "tear"];

/**
 * The emotions a character can play: a face and the body language that goes with it
 * (lean and head offsets added to the pose, jaw opened). Use feel(pose, name, amount).
 * The names are the vocabulary of story beats' `feel` (01_story/beats.yaml) and the picture
 * gate checks the faces on screen against them (gates.py EMOTIONS mirrors this table).
 */
export const EMOTIONS = {
  neutral:  { face: {} },
  content:  { face: { browUp: 0.1, lid: 0.15, mouth: 0.45 } },
  joy:      { face: { browUp: 0.35, browTilt: -0.1, lid: 0.3, mouth: 1 }, body: { head: -0.1, lean: -0.04 } },
  tender:   { face: { browUp: 0.2, browTilt: -0.45, lid: 0.4, mouth: 0.5 }, body: { head: 0.1 } },
  sorrow:   { face: { browUp: 0.2, browTilt: -0.9, lid: 0.4, mouth: -0.65, gazeY: 0.5 }, body: { head: 0.16, lean: 0.05 } },
  grief:    { face: { browUp: 0.1, browTilt: -1, lid: 0.65, mouth: -1, gazeY: 0.6, tear: 1 }, body: { head: 0.3, lean: 0.12 } },
  fear:     { face: { browUp: 0.85, browTilt: -0.6, lid: -0.35, mouth: -0.4 }, body: { lean: -0.08, head: -0.06, jaw: 0.25 } },
  pain:     { face: { browUp: -0.35, browTilt: -0.6, lid: 0.75, mouth: -0.85 }, body: { jaw: 0.2 } },
  effort:   { face: { browUp: -0.4, browTilt: 0.55, lid: 0.3, mouth: -0.35 }, body: { jaw: 0.05 } },
  anger:    { face: { browUp: -0.5, browTilt: 1, lid: 0.2, mouth: -0.75 }, body: { lean: -0.05, head: -0.06, jaw: 0.15 } },
  stern:    { face: { browUp: -0.3, browTilt: 0.6, lid: 0.15, mouth: -0.4 } },
  resolve:  { face: { browUp: 0, browTilt: 0.3, lid: 0.1, mouth: -0.1 }, body: { head: -0.08, lean: -0.03 } },
  surprise: { face: { browUp: 1, browTilt: 0, lid: -0.45, mouth: 0 }, body: { lean: -0.06, head: -0.08, jaw: 0.5 } },
  sly:      { face: { browUp: 0.2, browTilt: 0.25, lid: 0.4, mouth: 0.65, gaze: 0.5 } },
  asleep:   { face: { browUp: 0, browTilt: 0, lid: 1, mouth: 0 } },
  // the comedy set: big, readable faces for wordless films
  smug:     { face: { browUp: 0.3, browTilt: 0.15, lid: 0.55, mouth: 0.8, gaze: -0.3 }, body: { head: -0.12, lean: -0.05 } },
  shocked:  { face: { browUp: 1, browTilt: -0.2, lid: -0.9, mouth: -0.3, gazeY: -0.2 }, body: { lean: -0.12, head: -0.12, jaw: 0.85 } },
  realise:  { face: { browUp: 0.75, browTilt: 0.1, lid: -0.3, mouth: 0.3, gazeY: -0.6 }, body: { head: -0.1, jaw: 0.3 } },
  innocent: { face: { browUp: 0.6, browTilt: -0.3, lid: 0.35, mouth: 0.25, gazeY: -0.8, gaze: -0.4 }, body: { head: -0.14 } },
  furious:  { face: { browUp: -0.8, browTilt: 1, lid: 0.1, mouth: -1, gazeY: 0.1 }, body: { lean: 0.06, head: 0.05, jaw: 0.4 } },
  terrified:{ face: { browUp: 1, browTilt: -0.9, lid: -0.8, mouth: -0.9 }, body: { lean: -0.14, head: 0.04, jaw: 0.55 } },
  triumph:  { face: { browUp: 0.5, browTilt: 0.2, lid: 0.2, mouth: 1, gazeY: -0.3 }, body: { head: -0.18, lean: -0.08, jaw: 0.35 } },
  confused: { face: { browUp: 0.55, browTilt: -0.5, lid: 0.15, mouth: -0.25, gaze: 0.4, gazeY: -0.4 }, body: { head: 0.16 } },
  sneaky:   { face: { browUp: -0.2, browTilt: 0.45, lid: 0.5, mouth: 0.55, gaze: 0.8 }, body: { lean: 0.1, head: 0.08 } },
  tired:    { face: { browUp: -0.15, browTilt: -0.55, lid: 0.7, mouth: -0.5, gazeY: 0.5 }, body: { lean: 0.14, head: 0.22, jaw: 0.1 } },
};

/** A pose playing an emotion: the face blended toward it by `amount`, the body offsets added. */
export function feel(pose, name, amount = 1) {
  const E = EMOTIONS[name];
  if (!E) throw new Error(`unknown emotion ${name}`);
  const out = { ...STAND, ...pose };
  for (const f of FACE) out[f] = lerp(out[f] ?? 0, E.face[f] ?? 0, amount);
  for (const [k, v] of Object.entries(E.body ?? {})) out[k] = k === "jaw" ? Math.max(out.jaw ?? 0, v * amount) : (out[k] ?? 0) + v * amount;
  return out;
}

/** An emotion track [[t, name, dur?], ...]: the feeling at t, each change blending over dur (0.5 s). */
export function feelAt(track, t) {
  let cur = { ...EMOTIONS[track[0][1]].face }, body = { ...(EMOTIONS[track[0][1]].body ?? {}) };
  for (let i = 1; i < track.length; i++) {
    const [tk, name, dur = 0.5] = track[i];
    if (t <= tk - dur) break;
    const k = smoother(clamp01((t - (tk - dur)) / dur)), E = EMOTIONS[name];
    if (!E) throw new Error(`unknown emotion ${name}`);
    for (const f of FACE) cur[f] = lerp(cur[f] ?? 0, E.face[f] ?? 0, k);
    const keys = new Set([...Object.keys(body), ...Object.keys(E.body ?? {})]);
    for (const b of keys) body[b] = lerp(body[b] ?? 0, E.body?.[b] ?? 0, k);
  }
  return { face: cur, body };
}

/** Apply an emotion track to a pose: the face replaced, the body language added on top. */
export function withFeel(pose, track, t, amount = 1) {
  const { face, body } = feelAt(track, t), out = { ...pose };
  for (const f of FACE) out[f] = lerp(pose[f] ?? 0, face[f] ?? 0, amount);
  for (const [k, v] of Object.entries(body)) out[k] = k === "jaw" ? Math.max(out.jaw ?? 0, v * amount) : (out[k] ?? 0) + v * amount;
  return out;
}

/**
 * Blinks: a living face blinks every 2.5-5.5 s, each blink about 0.16 s. Pure in t; seed
 * keeps characters out of step. Returns { lid: extra closing 0..1, since: seconds since the
 * last blink began }.
 */
export function blinkAt(t, seed = 1) {
  const gap = (n) => 2.5 + 3 * (0.5 + 0.5 * Math.sin(n * 12.9898 + seed * 78.233));
  let t0 = 0.6 + (seed % 7) * 0.37, n = 0;
  while (t0 + gap(n) <= t) { t0 += gap(n); n++; }
  const since = t - t0, d = 0.16;
  return { lid: since >= 0 && since < d ? Math.sin(Math.PI * since / d) : 0, since: since >= 0 ? since : t + 9 };
}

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
  // seated on a seat the height of the shin: thighs level, shins straight down to the ground
  sit: { y: 235, lean: -0.03, head: 0.02, handF: [130, 300], handB: [70, 310], footF: [250, 0], footB: [215, 0] },
  lie: { rot: -Math.PI / 2, y: 0, handF: [40, 300], handB: [-20, 310], footF: [20, 0], footB: [-20, 0], head: 0.1 },
  // the comedy moves: wordless films act with the whole body
  tiptoe: { y: -30, lean: 0.06, head: -0.06, handF: [70, 110], handB: [-70, 120], footF: [50, 0], footB: [-50, 0] },
  sneak: { y: 90, lean: 0.3, head: -0.12, handF: [150, 150], handB: [70, 70], footF: [150, 0], footB: [-160, 0] },
  run: { lean: 0.26, head: -0.06, handF: [170, 110], handB: [-150, 230], footF: [190, 0], footB: [-210, -70] },
  leap: { y: -150, lean: -0.1, head: -0.12, handF: [120, -210], handB: [-110, -190], footF: [60, -110], footB: [-60, -90] },
  recoil: { lean: -0.3, head: -0.22, handF: [60, -60], handB: [-90, -30], footF: [70, 0], footB: [-100, 0] },
  point: { lean: 0.03, head: -0.05, handF: [310, -70], handB: [-30, 300] },
  shrug: { head: 0.1, handF: [180, 190], handB: [-140, 180] },
  akimbo: { lean: -0.06, head: -0.08, handF: [80, 280], handB: [-90, 280] },
  // down out of sight behind cover: one knee down and the trunk folded low, the head up to watch
  hide: { y: 240, lean: 1.05, head: -0.8, handF: [170, 250], handB: [120, 260], footF: [150, 0], footB: [-200, 0] },
  cower: { y: 150, lean: 0.16, head: 0.36, handF: [70, -120], handB: [50, -100], footF: [90, 0], footB: [-110, 0] },
  scratch: { head: 0.12, handF: [30, -240], handB: [-30, 300] },
  peek: { lean: 0.24, head: -0.06, handF: [160, 140], handB: [90, 200] },
  haulUp: { lean: -0.14, head: -0.06, handF: [150, -150], handB: [120, -60], gripF: 1, gripB: 1, footF: [80, 0], footB: [-90, 0] },
  haulDown: { lean: 0.12, head: 0.06, handF: [140, 200], handB: [110, 250], gripF: 1, gripB: 1, footF: [80, 0], footB: [-90, 0] },
  carry: { lean: 0.06, head: 0.02, handF: [120, 130], handB: [100, 130], gripF: 1, gripB: 1 },
  // down to something low: knees bent, the trunk folded, both hands down near the ground in front,
  // to pick a thing up, set it down or take hold of a load before lifting it
  stoop: { y: 130, lean: 0.8, head: 0.38, handF: [180, 330], handB: [160, 335], gripF: 1, gripB: 1, footF: [120, 0], footB: [-140, 0] },
  yawn: { lean: -0.08, head: -0.2, handF: [90, -230], handB: [-60, -220] },
  slump: { y: 60, lean: 0.24, head: 0.3, handF: [50, 330], handB: [-30, 330], footF: [60, 0], footB: [-60, 0] },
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
  for (const f of FACE) out[f] = head[f]; // the face changes with the head, a beat behind the body
  if (o.extra) Object.assign(out, o.extra(t, out));
  return out;
}

/** The small live wobble of a hand-held figure: [dx, dy, dAngle]. */
export function tremor(t, seed = 1, amt = 1) {
  const n = (a, b) => Math.sin(t * a + seed * b);
  return [amt * (n(1.7, 1.1) * 1.6 + n(3.1, 2.3) * 0.8), amt * (n(1.3, 3.7) * 1.2 + n(2.9, 0.7) * 0.6), amt * (n(1.1, 5.3) * 0.009 + n(2.3, 1.9) * 0.005)];
}

/** Jaw opening 0..1 from a lip-sync track [[t, open], ...] (see sutradhar/lipsync.py). */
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
    expr: Object.fromEntries(FACE.map((f) => [f, +(j.pose[f] ?? 0)])), blink: extra.blink ?? null,
    // eyes on a thing it is watching (blocking looks): the gaze says where, not how it feels
    watching: !!j.pose.watching,
    // how far the figure is lifted off the cloth (0 = pressed sharp on it) and how solid it is:
    // the sharpness gate fails a key figure that goes soft in the middle of its own action
    depth: extra.depth ?? 0, alpha: extra.alpha ?? 1, behind: extra.behind ?? [],
    bare: extra.bare ?? 0, cloth: extra.cloth ? extra.cloth.map((q) => S(q).map((v) => +v.toFixed(1))) : null,
    // drawn at a depth: the ground line under its own feet there (the frame's ground is the front line)
    ...(window.__probeFrame.here ? { ground: window.__probeFrame.here } : {}),
  });
  const tag = (name, p) => { window.__probeFrame.joints[`${id}.${name}`] = S(p); };
  tag("handF", j.armF.end); tag("handB", j.armB.end); tag("head", j.headC); tag("footF", j.legF.end); tag("footB", j.legB.end);
}
