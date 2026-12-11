/**
 * सावित्री और यम (Savitri and Yama): test film in the tholu bommalata look.
 *
 * One continuous world, filmed in three long takes (04_shots.yaml):
 *   forest 0-24   the hut at night, the walk to the tree, he chops, falls, her vigil
 *   noose  24-45  Yama presses onto the cloth, takes the soul, she follows, wins the boons
 *   dawn   45-56  Yama sees the trap, the soul flies home, he wakes in her lap at sunrise
 * The camera travels through the world inside each take (pathCamera); the two cuts each
 * have a reason in the shot list.
 *
 * Real proportions: everything is placed in world pixels (UNIT = 400 per metre) and sized in
 * metres: characters by their CAST height, trees, the hut and props by their own metres. A
 * 1.58 m woman stands beside a 6 m tree and a 3.9 m hut, whatever the framing.
 *
 * Contact: the axe edge is put on the bark with reach() at every chop and reported with
 * registerContact, so the picture gate checks that it meets the wood at the chop frame.
 * Feet stay planted while walking (stepper), and the head in her lap is placed from joints.
 *
 * Everything that has a time comes from the production documents through cues.js.
 */
import { TIMELINE, SHOTS, LIPSYNC } from "./cues.js";
import { clamp01, lerp, smooth, smoother, easeOut, easeIn, ramp, win, prng } from "./engine/core.js";
import { createFilm } from "./engine/film.js";
import { applyCamera, toScreen, pathCamera } from "./engine/camera.js";
import { resolve, blend, act, solve, tremor, visemeAt, withFeel } from "./engine/puppet.js";
import { UNIT, m, registerGround, registerContact, registerSky, skyPath, viewOf } from "./engine/world.js";
import { look, screen, leather, pressOn, liftOff, piece, plate, titlePlate, flicker } from "./engine/looks/tholu/look.js";
import { drawPuppet, CAST, noose, nooseLoop, axe, axeEdge, AXE_REACH, place, reach, upmOf, scaleOf } from "./engine/looks/tholu/puppets.js";
import { tree, groundStrip, sun, hut, emblem, farHills, hillHeight } from "./engine/looks/tholu/scenery.js";

const T = TIMELINE, cue = T.cues;
const ev = (type, who) => T.events.filter((e) => e.type === type && (!who || e.who === who)).map((e) => e.t);
const GROUND = 0;              // world y of the ground line
const LAMP = [540, 700];       // the lamp behind the cloth, fixed on the screen: it lights the frame
const SAT = CAST.satyavan, SAV = CAST.savitri, YAMA = CAST.yama;
const hit = (t, at, d = 0.25) => (t >= at && t < at + d ? 1 - (t - at) / d : 0);
const jawOf = (who, t) => visemeAt(LIPSYNC[who], t);

// ------------------------------------------------------------------ the world, in metres
const HUT_X = m(-5.2);                 // far enough that its eaves stay out of the lap frames
const TREE_X = m(1.25), TREE_H = 6;      // the tree he cuts: a young 6 m tree
const NOTCH_H = 0.95;                    // where the axe bites, metres up the trunk
const BANYAN_X = m(6.9);
const FOREST = [[-8.6, 11, 4], [-7.4, 3.0, 8], [9.0, 9, 14], [10.6, 3.2, 17], [12.0, 12, 21], [14.4, 8, 23]];
const YAMA_X = m(1.9), YAMA_X2 = m(5.2);  // where Yama takes the soul, where he turns on the road
const SAV_ROAD = m(3.8);                 // where Savitri stops behind him

// ------------------------------------------------------------------ planted-foot walking
/**
 * A walk whose feet stay planted. strikes: the heel-strike times (the step sounds on the
 * timeline); the root travels x0 -> x1 (world px). Each strike puts the swinging foot down
 * one step ahead; the other foot does not move until its own swing. Returns
 * pose(t) -> { x, footF, footB (local), y (hip drop so the legs still reach the ground) }.
 */
function stepper(spec, strikes, x0, x1, o = {}) {
  const n = strikes.length, dir = Math.sign(x1 - x0) || 1, sc = scaleOf(spec);
  const s0 = m(o.stance ?? 0.1), L = (Math.abs(x1 - x0) - 2 * s0) / Math.max(1, n - 1);
  const F = [x0 - dir * s0, x0 + dir * s0];
  for (let k = 1; k < n; k++) F.push(F[k] + dir * L);
  F.push(F[n] + dir * 2 * s0);
  const iv = n > 1 ? strikes[1] - strikes[0] : 0.75;
  const S = [strikes[0] - iv, ...strikes];
  const leg = 470, liftH = m(o.lift ?? 0.09), mid = (a, b) => (a + b) / 2;
  const f = (v) => v * v * (2 - v);               // starts at rest, leaves at walking speed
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
  walk.start = S[0]; walk.end = S[n];
  return walk;
}

// ------------------------------------------------------------------ Satyavan
const SX = m(-0.1);                                   // where he stands to chop
const chopsAt = ev("chop", "satyavan");
const sw = stepper(SAT, ev("step", "satyavan").filter((x) => x < 11), m(-5.05), SX, { lift: 0.08 });
const SAT_FEET = { footF: [57, 0], footB: [-57, 0] }; // the stance the walk ends in
const treeS = (TREE_H * UNIT) / 670;
const trunkHalf = (34 - 12 * Math.min(1, (NOTCH_H * UNIT) / treeS / 260)) * treeS;
const NOTCH_STEP = 0.22;
const notchDepth = (t) => NOTCH_STEP * chopsAt.filter((a) => t >= a).length;
/** The bark point the axe meets at chop k: the outer face of the notch cut so far. */
const chopTarget = (k) => [TREE_X - trunkHalf + 40 * NOTCH_STEP * k * treeS, GROUND - m(NOTCH_H)];
const AXE_TOOL = { len: AXE_REACH, ang: 0.22, back: 0.22 };
const CHOP_BASE = { ...resolve("chopDown"), ...SAT_FEET, y: 4 };
const CONTACT = chopsAt.map((a, k) => reach(CHOP_BASE, SAT, { x: SX, y: GROUND }, chopTarget(k), AXE_TOOL));
/** The wrist angle between forearm and axe: locked for each blow, eased between blows. */
function gripAt(t) {
  const G = CONTACT.map((c) => c.grip);
  for (let k = 0; k < chopsAt.length - 1; k++) {
    if (t < chopsAt[k + 1]) return lerp(G[k], G[k + 1], smoother(ramp(t, chopsAt[k] + 0.3, chopsAt[k + 1] - 0.7)));
  }
  return G[G.length - 1];
}
const CARRY = 2.6;                                    // the axe over his shoulder on the walk
const DROP0 = cue.collapse - 0.3, DROP1 = cue.collapse; // he lets the axe go; the clack is it landing
const AXE_REST = [SX + m(0.42), GROUND - m(0.03)];

// lying: the body pivots on its feet; the head rests on the ground or in Savitri's lap
const LIE = { ...resolve("lie"), rot: 0, head: 0.18, handF: [60, 300], handB: [10, 310] };
const LIFT = m(0.07);
const R_LIE = [SX, GROUND - LIFT];
const satSc = scaleOf(SAT), satJ = solve(LIE, SAT.bones), satHead = satJ.headC;
const D_HEAD = Math.hypot(satHead[0], satHead[1]) * satSc;
const HEAD_REST = satJ.B.headR * satSc * 0.92;
/** Body angle that puts his head centre at world height hy with his feet at R_LIE. */
function lieRot(hy) {
  const dy = hy - R_LIE[1], dx = -Math.sqrt(Math.max(0, D_HEAD * D_HEAD - dy * dy));
  return Math.atan2(dy, dx) - Math.atan2(satHead[1] * satSc, satHead[0] * satSc);
}
const ROT_GROUND = lieRot(GROUND - HEAD_REST);
/** A hand target turned with the torso: the solver turns it by half the lean, this adds the rest. */
const turnBy = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** His head centre in world space for a lying pose. */
const headAt = (pose) => place(SAT, pose, { x: R_LIE[0], y: R_LIE[1] }).toWorld(solve(pose, SAT.bones).headC);
// a body does not lift as a plank: the legs stay flat and he bends at the hip, so his head
// rises into her lap (and later he sits up) with his heels still on the ground
const LEAN_DIR = Math.sign(headAt({ ...LIE, rot: ROT_GROUND })[1] - headAt({ ...LIE, rot: ROT_GROUND, lean: 0.3 })[1]);
/** The hip bend that lifts his head centre to world height hy. */
function lapLean(hy) {
  let a = 0, b = 1.5;
  for (let i = 0; i < 40; i++) { const mid = (a + b) / 2; if (headAt({ ...LIE, rot: ROT_GROUND, lean: mid * LEAN_DIR })[1] > hy) a = mid; else b = mid; }
  return ((a + b) / 2) * LEAN_DIR;
}
const LEAN_SIT = LEAN_DIR * Math.abs(ROT_GROUND) * 0.93; // torso nearly upright, leaning back a little on his hands
/** The head angle (in the pose) that tips his face up by `up` radians from level, whatever the body angle. */
const headFor = (pose, up) => LEAN_DIR * (-up) - (pose.rot ?? 0) - (pose.lean ?? 0) * 0.6;

// ------------------------------------------------------------------ Savitri
const KNEEL = { ...resolve("kneel"), head: 0.3 };
const savK = solve(KNEEL, SAV.bones), savSc = scaleOf(SAV);
const THIGH = [lerp(savK.hip[0], savK.legF.mid[0], 0.5), lerp(savK.hip[1], savK.legF.mid[1], 0.5) - 36]; // mid-lap, on top of the sari over her thigh
const LAP_HY = GROUND + THIGH[1] * savSc - HEAD_REST * 0.95;  // his head centre resting on her thigh
const LEAN_LAP = lapLean(LAP_HY);
const KX = headAt({ ...LIE, rot: ROT_GROUND, lean: LEAN_LAP })[0] - THIGH[0] * savSc; // her thigh under his head
const SAV_WATCH = m(-2.35);
const vw1 = stepper(SAV, ev("step", "savitri").filter((x) => x < 11), m(-5.4), SAV_WATCH, { lift: 0.06 });
const vRush = stepper(SAV, ev("step", "savitri").filter((x) => x > 16 && x < 18), SAV_WATCH, KX - m(0.34), { lift: 0.07, stance: 0.06 }); // ends SHUFFLE short of KX
// laying his head down she shuffles back on her knees first, so it comes to rest on the ground clear of her sari
const SHUFFLE = m(0.34);
const vw2 = stepper(SAV, ev("step", "savitri").filter((x) => x > 29 && x < 34), KX - SHUFFLE, SAV_ROAD, { lift: 0.08 });
const vw3 = stepper(SAV, ev("step", "savitri").filter((x) => x > 48), SAV_ROAD, KX - m(0.34), { lift: 0.12 }); // ends SHUFFLE short of KX
const yw = stepper(YAMA, ev("step", "yama"), YAMA_X, YAMA_X2, { lift: 0.08, stance: 0.12 });

// key times, all from the timeline
const FALL1 = ev("stamp", "satyavan")[0], FALL0 = FALL1 - 0.4;   // the body hits the ground on the stamp
const KNEEL_AT = FALL1 + 0.1;
const CATCH = 0.5;                                                  // how far into her lap he already is when he lands
const LIFT0 = FALL1 + 0.05, LIFT1 = FALL1 + 0.8;                  // she scoops his head into her lap as she kneels, so it never lies under her knees
const ROPE1 = ev("rope", "yama")[0], ROPE2 = ev("rope", "yama")[1];
const SOUL_OUT = cue.soul_out, SOUL_HOME = cue.release;
const DOWN0 = 28.55, DOWN1 = 29.25;                               // she lays his head down to follow Yama
// she kneels just short of his head, lifts it and slides forward under it; laying it down she slides back
// (the rush ends SHUFFLE short of KX; this is how far back of KX she kneels at t)
const shuffle = (t) => SHUFFLE * (1 - smoother(ramp(t, LIFT0 + 0.25, LIFT1 + 0.35)) + smoother(ramp(t, DOWN0 - 0.25, DOWN0 + 0.35)));
const YAMA_TURN = cue.yama_turn, YAMA_GONE = ev("stamp", "yama").filter((x) => x > 46)[0];
const RUN_END = vw3.end, RELAP0 = RUN_END + 0.05, RELAP1 = RUN_END + 0.75; // kneeling short of him, she lifts his head and slides under it
const slideIn = (t) => SHUFFLE * smoother(ramp(t, RUN_END + 0.3, RUN_END + 0.95));
/** When a walk reaches world x (bisection on its travel). */
function whenAt(walk, x, a = walk.start, b = walk.end) {
  const dir = Math.sign(walk(b).x - walk(a).x);
  for (let i = 0; i < 40; i++) { const mid = (a + b) / 2; if ((walk(mid).x - x) * dir < 0) a = mid; else b = mid; }
  return (a + b) / 2;
}
// running home she passes upstage of his body: from the turn on she is drawn behind him
// (cut away where he covers her), so she never steps over his head and both stay sharp.
// (Lifting her toward the lamp to pass behind blurred and swelled the heroine for 1.5 s in
// the middle of her run; a key figure stays pressed on the cloth while it acts.)
const WAKE0 = cue.wake, WAKE1 = cue.wake + 1.4;
const YAMA_FLIP = [29.6, 30.1];                                  // he turns to walk south, the soul in his noose
const BOON_CLACKS = ev("clack").filter((x) => x > 40 && x < 43.1);

// ------------------------------------------------------------------ what they feel, beat by beat
// [t, emotion, blend seconds]: puppet.js EMOTIONS. The faces carry these and the body language
// that goes with them; 01_story/beats.yaml declares the same feelings and the picture gate
// checks the faces on screen against it.
const FEEL = {
  savitri: [[0, "tender"], [10.2, "sorrow", 0.9], [14.8, "tender", 0.6], [16.6, "fear", 0.25], [18.3, "grief", 1.2],
    [24.8, "fear", 0.5], [28.7, "resolve", 0.6], [37.3, "tender", 0.5], [39.6, "resolve", 0.5], [41.4, "content", 0.6],
    [43.3, "sly", 0.35], [46.2, "joy", 0.6], [52.8, "tender", 0.8]],
  satyavan: [[0, "content"], [10.1, "effort", 0.4], [15.4, "content", 0.5], [16.3, "pain", 0.25], [17.35, "asleep", 0.3],
    [53.6, "surprise", 0.35], [54.7, "joy", 0.6]],
  yama: [[0, "anger"], [24.0, "stern", 0.1], [33.4, "anger", 0.3], [36.8, "stern", 0.6], [40.0, "content", 0.8],
    [43.55, "surprise", 0.25], [47.2, "joy", 0.4], [49.3, "content", 0.6]],
};
/** Tears of joy at dawn: she cries as he wakes. */
const joyTears = (t) => smoother(ramp(t, 53.4, 55.2));

const REEL_DEEP = { ...resolve("reel"), lean: -0.4, head: -0.5, handF: [70, -70], handB: [40, -60], y: 4 };
/** Satyavan's state at t, acting what he feels (FEEL). */
function satyavan(t) {
  const st = satyavanBody(t);
  return { ...st, pose: withFeel(st.pose, FEEL.satyavan, t) };
}
/** Satyavan's state at t: pose, root position, layer flags and the axe grip. */
function satyavanBody(t) {
  if (t < FALL0) {
    const carry = { ...resolve("stand"), y: 4, handF: [40, -20], gripF: 1 };
    const keys = [[0, carry]];
    chopsAt.forEach((a, k) => {
      keys.push([a - 0.12, { ...resolve("chopUp"), y: 4 }, 0.5, "smooth"]);
      keys.push([a, CONTACT[k].pose, 0.12, "in"]);              // accelerates into the wood
      keys.push([a + 0.16, CONTACT[k].pose, 0.04]);             // the edge sticks for a moment
      keys.push([a + 0.62, { ...blend(CHOP_BASE, CONTACT[k].pose, 0.5), lean: 0.12, gripF: 1, gripB: 1 }, 0.42, "smooth"]);
    });
    keys.push([15.6, { ...resolve("stand"), y: 4, handF: [60, 230], handB: [40, 240], gripF: 1 }, 0.6, "smooth"]);
    keys.push([cue.collapse, { ...resolve("reel"), y: 4, handF: [70, -70], handB: [40, -60] }, 0.35]); // clutches his head
    keys.push([FALL0, REEL_DEEP, 0.3, "smooth"]);              // and sways back: the fall starts from here
    const p = act(keys, t, { lagHands: 0, lagHead: 0.04 });
    const calm = Math.min(...chopsAt.map((a) => smooth(ramp(Math.abs(t - a), 0.3, 0.75)))) * (1 - ramp(t, FALL0 - 0.5, FALL0 - 0.05));
    const [dx, dy, da] = tremor(t, 5, 0.8 * calm);
    p.x += dx; p.y += dy; p.rot = (p.rot ?? 0) + da;
    let x = SX;
    if (t < sw.end) { const w = sw(t); x = w.x; Object.assign(p, { footF: w.footF, footB: w.footB }); p.y = w.y + dy; }
    else Object.assign(p, SAT_FEET);
    const g0 = chopsAt[0];
    const grip = t >= DROP0 ? null : lerp(CARRY, gripAt(t), smoother(ramp(t, g0 - 0.9, g0 - 0.45)));
    return { pose: p, x, y: GROUND, grip, key: true, depth: pressOn(t, 4.9, 0.5) };
  }
  if (t < FALL1) { // falling backwards: the body pivots on the feet
    const k = easeIn(ramp(t, FALL0, FALL1));
    // she catches his head as he goes down, so he lands already half bent into her lap, not flat
    const caught = LEAN_LAP * CATCH;
    const p = blend({ ...REEL_DEEP, ...SAT_FEET }, { ...LIE, y: 0, lean: caught, handF: turnBy(LIE.handF, caught * 0.5), handB: turnBy(LIE.handB, caught * 0.5) }, smooth(ramp(t, FALL0 + 0.1, FALL1)));
    p.rot = ROT_GROUND * k;
    return { pose: p, x: SX, y: GROUND - LIFT * k, grip: null, key: true };
  }
  // lying: head on the ground, or lifted into her lap by bending at the hip
  const lapK = (a, b) => smoother(ramp(t, a, b));
  let lean = 0;
  if (t < DOWN1) lean = LEAN_LAP * (CATCH + (1 - CATCH) * lapK(LIFT0, LIFT1) - lapK(DOWN0, DOWN1));
  else if (t >= RELAP0) lean = LEAN_LAP * lapK(RELAP0, RELAP1);
  const p = { ...LIE, rot: ROT_GROUND, lean, y: -hit(t, FALL1, 0.2) * 10, handF: turnBy(LIE.handF, lean * 0.5), handB: turnBy(LIE.handB, lean * 0.5) };
  const wk = smoother(ramp(t, WAKE0, WAKE1));
  if (wk <= 0) return { pose: p, x: R_LIE[0], y: R_LIE[1], grip: null, key: false };
  // waking: he sits up out of her lap, heels on the ground, and tips his head back to see her
  const up = lerp(lean, LEAN_SIT, wk);
  const pose = { ...p, lean: up };
  Object.assign(pose, { head: lerp(p.head, headFor(pose, 0.32), smoother(ramp(t, WAKE0 + 0.4, WAKE1 + 0.4))),
    handF: [lerp(p.handF[0], 150, wk), lerp(p.handF[1], 120, wk)], handB: [lerp(p.handB[0], -120, wk), lerp(p.handB[1], 250, wk)] });
  return { pose, x: R_LIE[0], y: R_LIE[1], grip: null, key: wk > 0.5 };
}

/** Her hands go to his head, wherever it is: targets from his joints, in her local frame. */
function cradle(p, x, t, amount) {
  if (amount <= 0) return p;
  const head = headAt(satyavan(t).pose);
  const loc = place(SAV, p, { x, y: GROUND }).toLocal(head), j = solve(p, SAV.bones);
  const out = { ...p };
  out.handF = [lerp(p.handF[0], loc[0] - j.shF[0] - 10, amount), lerp(p.handF[1], loc[1] - j.shF[1] - 40, amount)];
  out.handB = [lerp(p.handB[0], loc[0] - j.shB[0] - 70, amount), lerp(p.handB[1], loc[1] - j.shB[1] + 10, amount)];
  return out;
}

/** Savitri's state at t. */
function savitri(t) {
  const att = resolve("attend");
  if (t < cue.collapse) { // walks out with him, watches him chop, remembers Narada's year
    const p = act([[0, att], [11.6, { ...att, head: 0.22, handF: [80, 120] }, 0.9, "smooth"], [14.2, { ...att, head: 0.04 }, 0.8, "smooth"]], t, { lagHands: 0.06 });
    const w = vw1(t), [dx, dy] = tremor(t, 3, 0.6);
    Object.assign(p, { footF: w.footF, footB: w.footB, y: w.y + dy }); p.x += dx;
    return { pose: withFeel(p, FEEL.savitri, t), x: w.x, depth: pressOn(t, 5.45, 0.5) };
  }
  if (t < DOWN1 - 0.15) { // rushes to him, kneels, takes his head in her lap
    const w = vRush(t);
    let base = blend(att, { ...resolve("plead"), y: 80 }, smoother(ramp(t, cue.collapse, cue.collapse + 0.4)));
    base = { ...base, footF: w.footF, footB: w.footB, y: w.y };
    let p = withFeel(blend(base, KNEEL, smoother(ramp(t, KNEEL_AT - 0.35, KNEEL_AT + 0.2))), FEEL.savitri, t);
    p.lean += 0.035 * Math.sin((t - 18.3) * 2.1) * smoother(ramp(t, 18.6, 19.6)) * (1 - smoother(ramp(t, 23.6, 24.6))); // she rocks over him in the vigil
    const x = w.x + SHUFFLE - shuffle(t);
    p = cradle(p, x, t, smoother(ramp(t, KNEEL_AT, KNEEL_AT + 0.5)) * (1 - smoother(ramp(t, DOWN0 + 0.3, DOWN1 - 0.15))));
    p.head = lerp(p.head, 0.38, smoother(ramp(t, KNEEL_AT, KNEEL_AT + 1)) * (1 - ramp(t, 24.5, 25.6)));
    const [dx, dy] = tremor(t, 3, 0.5); p.x += dx; p.y += dy;
    return { pose: p, x };
  }
  const runStart = vw3.start;
  if (t < runStart - 0.4) { // rises, follows him south, answers him, asks the boons
    const child = cue.fourth_boon, clap = ev("clack", "savitri")[0];
    let p = act([[0, { ...att, lean: 0.12 }], [YAMA_TURN + 0.3, { ...att, head: -0.15 }, 0.5],
      [clap, { ...resolve("namaste"), head: -0.2 }, 0.35], [39.4, { ...att, head: -0.24, handF: [40, 160] }, 0.6],
      [40.8, { ...resolve("plead"), y: 40, footF: [90, 0], footB: [-90, 0] }, 0.6, "smooth"], [child, { ...resolve("command") }, 0.3], [44.6, att, 0.6, "smooth"]], t, { lagHands: 0.06 });
    const w = vw2(t);
    p = { ...p, footF: w.footF, footB: w.footB, y: p.y + w.y };
    p = blend({ ...KNEEL, head: 0.38 }, p, smoother(ramp(t, DOWN1 - 0.15, DOWN1 + 0.35)));
    p.jaw = jawOf("savitri", t);
    p = withFeel(p, FEEL.savitri, t);
    const [dx, dy] = tremor(t, 3, 0.6); p.x += dx; p.y += dy;
    return { pose: p, x: w.x };
  }
  // turns for home, runs back to him, kneels with his head in her lap; the wake
  const w = vw3(t);
  const flip = lerp(1, -1, smoother(ramp(t, runStart - 0.4, runStart)));
  let p = { ...att, lean: 0.2, handF: [120, 200], footF: w.footF, footB: w.footB, y: w.y };
  p.turn = Math.abs(flip) < 0.05 ? 0.05 * Math.sign(flip || 1) : flip;
  const kk = smoother(ramp(t, RUN_END, RUN_END + 0.45));
  if (kk <= 0) p = withFeel(p, FEEL.savitri, t);
  else {
    const back = lerp(-1, 1, smoother(ramp(t, RUN_END - 0.05, RUN_END + 0.3)));
    p = withFeel(blend(p, KNEEL, kk), FEEL.savitri, t);
    p.tear = Math.max(p.tear, joyTears(t));
    p.turn = Math.abs(back) < 0.05 ? 0.05 * Math.sign(back || 1) : back;
    p = cradle(p, w.x + slideIn(t), t, smoother(ramp(t, RUN_END, RUN_END + 0.45)) * (1 - 0.35 * smoother(ramp(t, WAKE0, WAKE1)))); // she holds him as he sits up
    p.head = lerp(0.3, -0.1, smoother(ramp(t, WAKE0, WAKE1)));
  }
  const [dx, dy] = tremor(t, 3, 0.5); p.x += dx; p.y += dy;
  return { pose: p, x: w.x + slideIn(t), behind: "satyavan" };
}

/** Yama's state at t, acting what he feels (FEEL), or null while he is not on the cloth. */
function yama(t) {
  const st = yamaBody(t);
  if (!st) return st;
  const pose = withFeel(st.pose, FEEL.yama, t);
  if (t > 47.2 && t < 49.6) pose.head += 0.06 * Math.sin(t * 13) * smoother(ramp(t, 47.2, 47.6)); // the laugh shakes him
  return { ...st, pose };
}
/** Yama's state at t, or null while he is not on the cloth. */
function yamaBody(t) {
  if (t < 4.6) { // the omen: his giant soft shadow passing the hut at night
    const x = lerp(m(-1.8), m(-4.0), smooth(ramp(t, 0, cue.yama_stamp)));
    const p = act([[0, { ...resolve("stride"), turn: -1 }], [cue.yama_stamp - 0.12, { ...resolve("forbid"), turn: -1 }, 0.4]], t);
    p.y += hit(t, cue.yama_stamp, 0.18) * 14;
    return { pose: p, x, depth: 0.55 + 0.25 * liftOff(t, 3.6, 0.9), grow: 2.2, alpha: 2.0 * (1 - ramp(t, 3.7, 4.55)), id: "yama_shadow", key: false };
  }
  if (t < 24.0) return null;
  const press = cue.yama_press;
  let open = t < ROPE1 ? 0.1 : lerp(0.7, 0.15, smoother(ramp(t, ROPE1, SOUL_OUT)));
  if (t > 46) open = lerp(0.15, 1, smoother(ramp(t, ROPE2 - 0.2, ROPE2 + 0.2)));
  if (t < 29.6) { // arrives soft (lifted toward the lamp), presses onto the cloth, takes the soul
    const p = act([[0, { ...resolve("stride"), turn: -1 }], [press, { ...resolve("command"), turn: -1 }, 0.3], [ROPE1 - 0.2, { ...resolve("windup"), turn: -1 }, 0.45],
      [ROPE1, { ...resolve("cast"), turn: -1 }, 0.2], [SOUL_OUT + 0.3, { ...resolve("cast"), handF: [210, 90], turn: -1 }, 0.6], [29.4, { ...resolve("command"), turn: -1, handF: [200, 110] }, 0.6, "smooth"]], t);
    p.y += hit(t, press, 0.18) * 12;
    return { pose: p, x: YAMA_X, depth: pressOn(t, press, 1.3) * 0.9, alpha: ramp(t, 24.0, 24.7), open, id: "yama" };
  }
  // walks south; turns on her and forbids her; grants the boons; is trapped; releases the soul
  const keys = [[0, { ...resolve("command"), turn: 1, handF: [200, 110] }], [30.1, { ...resolve("stride"), turn: 1, handF: [200, 120] }, 0.4, "smooth"],
    [YAMA_TURN, { ...resolve("forbid"), head: -0.08 }, 0.35], [38.0, { ...resolve("command"), handF: [200, 110], head: 0.05 }, 0.6, "smooth"],
    [40.6, { ...resolve("bless"), handF: [200, 110] }, 0.5], ...BOON_CLACKS.map((a) => [a, { ...resolve("bless"), handB: [80, -60], handF: [200, 110] }, 0.2]),
    [cue.fourth_boon, { ...resolve("reel"), handF: [200, 110] }, 0.25],
    // he recovers from the reel in the wide shot, so the close-up at 45 s opens on him upright
    [45.0, { ...resolve("stand"), handF: [120, 120] }, 1.0], [46.0, { ...resolve("stand"), head: 0.12, handF: [120, 120] }, 0.6], [47.6, { ...resolve("laugh"), handF: [120, 120] }, 0.5],
    [ROPE2, { ...resolve("cast"), head: -0.25 }, 0.3], [YAMA_GONE, { ...resolve("bless") }, 0.4]];
  const p = act(keys, t);
  let turn = t < 30.2 ? lerp(-1, 1, smoother(ramp(t, YAMA_FLIP[0], YAMA_FLIP[1]))) : 1;
  if (t > YAMA_TURN - 0.35) turn = lerp(1, -1, smoother(ramp(t, YAMA_TURN - 0.35, YAMA_TURN)));
  p.turn = Math.abs(turn) < 0.05 ? 0.05 * Math.sign(turn || 1) : turn;
  const w = yw(t);
  Object.assign(p, { footF: w.footF, footB: w.footB });
  p.y += w.y + hit(t, YAMA_TURN, 0.18) * 12;
  p.jaw = Math.max(jawOf("yama", t) * 0.9, t > 47.3 && t < ROPE2 ? 0.5 + 0.4 * Math.abs(Math.sin(t * 14)) : 0);
  const lift = liftOff(t, YAMA_GONE, 0.8);
  return { pose: p, x: w.x + lift * m(0.5), depth: lift, alpha: 1 - liftOff(t, YAMA_GONE + 0.3, 0.6), open, id: "yama" };
}

/** The noose loop in world space for Yama's state. */
function loopOf(y) {
  if (!y) return null;
  const P = place(YAMA, y.pose, { x: y.x, y: GROUND }), j = solve(y.pose, YAMA.bones);
  return P.toWorld(nooseLoop(j, y.open ?? 0.15, upmOf(YAMA)));
}
/** Satyavan's chest in world space, where the soul leaves and returns. */
function chestOf(t) {
  const s = satyavan(t), j = solve({ ...s.pose, rot: 0 }, SAT.bones);
  return place(SAT, s.pose, { x: s.x, y: s.y }).toWorld([lerp(j.hip[0], j.sh[0], 0.6) + 20, lerp(j.hip[1], j.sh[1], 0.6)]);
}
/** The soul's world position, or null while it is inside him. */
function soulAt(t) {
  if (t < ROPE1 + 0.1 || t > SOUL_HOME + 0.2) return null;
  const loop = loopOf(yama(Math.min(t, YAMA_GONE)));
  if (t < SOUL_OUT + 0.4) {
    const c = chestOf(t), k = smoother(ramp(t, ROPE1 + 0.1, SOUL_OUT));
    return [lerp(c[0], loop[0], k), lerp(c[1], loop[1], k) - Math.sin(Math.PI * k) * m(0.35)];
  }
  if (t > YAMA_FLIP[0] - 0.05 && t < YAMA_FLIP[1] + 0.05) { // the loop swings over as he turns: the soul arcs with it
    const a = loopOf(yama(YAMA_FLIP[0] - 0.05)), b = loopOf(yama(YAMA_FLIP[1] + 0.05)), u = smoother(ramp(t, YAMA_FLIP[0] - 0.05, YAMA_FLIP[1] + 0.05));
    return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(Math.PI * u) * m(0.3)];
  }
  if (t < ROPE2 + 0.15) return [loop[0], loop[1] + Math.sin(t * 2.2) * 6];
  const fly0 = ROPE2 + 0.15, from = loopOf(yama(fly0)), c = chestOf(t), k = smoother(ramp(t, fly0, SOUL_HOME));
  return [lerp(from[0], c[0], k), lerp(from[1], c[1], k) - Math.sin(Math.PI * k) * m(0.9)];
}

// ------------------------------------------------------------------ light over the whole film
// [t, dim, warm]: night, morning, the fall, the vigil, Yama, the road, the boons, release, dawn
const LIGHT = [[0, 0.34, 0], [4.2, 0.3, 0.1], [5.6, 0, 0.6], [14.8, 0.02, 0.45], [16.4, 0.1, 0.25], [17.6, 0.36, 0.05], [21.8, 0.4, 0], [24, 0.3, 0],
  [31.5, 0.22, 0.1], [40.5, 0.12, 0.25], [45, 0.1, 0.3], [48.5, 0.04, 0.45], [51.5, 0, 0.75], [56, 0, 1]];
function light(t) {
  let i = 0;
  while (i < LIGHT.length - 2 && t > LIGHT[i + 1][0]) i++;
  const [t0, d0, w0] = LIGHT[i], [t1, d1, w1] = LIGHT[i + 1], k = smooth(ramp(t, t0, t1));
  // the lamp gutters: it dims over a few frames and recovers slowly, never in one frame
  const flutter = ev("lamp").reduce((a, x) => a + 0.25 * smooth(ramp(t, x, x + 0.25)) * (1 - smooth(ramp(t, x + 0.25, x + 0.95))), 0);
  return { dim: lerp(d0, d1, k) + flutter, warm: lerp(w0, w1, k) };
}

// ------------------------------------------------------------------ drawing
/** The thumb-sized soul: light, not leather, so it is added on top of the cloth. */
function soul(c, cam, p, t, a = 1) {
  if (!p || a <= 0.01) return;
  const [x, y] = toScreen(cam, p), s = Math.min(2.2, cam.zoom) * 0.6, f = flicker(t * 1.7, 0.6);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(x, y, 0, x, y, 90 * s);
  g.addColorStop(0, `rgba(255,236,170,${0.85 * a * f})`); g.addColorStop(0.35, `rgba(255,190,90,${0.45 * a})`); g.addColorStop(1, "rgba(255,150,60,0)");
  c.fillStyle = g; c.beginPath(); c.arc(x, y, 90 * s, 0, 7); c.fill();
  c.fillStyle = `rgba(255,250,225,${a})`;
  c.beginPath(); c.arc(x, y - 16 * s, 7 * s, 0, 7); c.fill();
  c.beginPath(); c.moveTo(x - 7 * s, y - 6 * s); c.quadraticCurveTo(x, y - 12 * s, x + 7 * s, y - 6 * s); c.lineTo(x + 5 * s, y + 18 * s); c.lineTo(x - 5 * s, y + 18 * s); c.closePath(); c.fill();
  c.restore();
  if (a > 0.5 && typeof window !== "undefined" && window.__probeFrame) window.__probeFrame.subjects.push({ id: "soul", box: [x - 40 * s, y - 40 * s, x + 40 * s, y + 40 * s], key: false, air: true, soft: true });
}
/** Wood chips flying from the bark at a chop (world space). */
function chips(L, t, at, p, seed) {
  const k = (t - at) / 0.7;
  if (k < 0 || k > 1) return;
  const r = prng(seed);
  for (let i = 0; i < 6; i++) {
    const vx = -(0.3 + r() * 0.9) * m(1.0), vy = -m(0.5) - r() * m(0.6), a0 = r() * 6, tt = k * 0.7;
    const px = p[0] + vx * tt, py = Math.min(GROUND - 6, p[1] + vy * tt + m(4.9) * tt * tt);
    L.save(); L.translate(px, py); L.rotate(a0 + k * 8); L.scale(0.45, 0.45);
    piece(L, [[-14, -6], [14, -4], [10, 6], [-12, 5]], [130, 80, 34], { smooth: false, edge: 3 });
    L.restore();
  }
}
/** Every text on the timeline, carved: titles high, subtitles low on the lit cloth. */
function texts(c, t) {
  for (const x of T.texts) {
    if (t < x.t0 - 0.05 || t > x.t1 + 0.05) continue;
    const a = win(t, x.t0, x.t1, 0.28, 0.3);
    if (x.kind === "title") titlePlate(c, x.text, 420, a, { id: x.id });
    else plate(c, x.text, 1600, a, { id: x.id, kind: x.kind });
  }
}
/** The moon and sun are far away, so they keep their place on the screen as the camera moves,
 *  and they come and go only by rising and setting behind the far hills (or the hut), never by
 *  fading: the night's moon sets on the right as the sun rises behind the hut; the sun crosses
 *  the sky through the day and goes down past the ridge, out of the frame, before he collapses; at dawn it rises from
 *  behind the ridge, red while it is low. Keys are screen px; "set" is just behind the hills. */
const MOON_PATH = [{ t: 0, x: 790, y: 380 }, { t: 5.0, x: 985, y: "set" }];
const SUN_PATH = [{ t: 3.9, x: 600, y: "set" }, { t: 6.8, x: 790, y: 640 }, { t: 10.0, x: 870, y: 650 }, { t: 13.2, x: 960, y: 730 }, { t: 15.6, x: 1125, y: "set" }]; // out past the axe before he staggers
const DAWN_PATH = [{ t: 51.3, x: 890, y: "set" }, { t: 53.9, x: 860, y: 450 }, { t: 56.1, x: 858, y: 440 }];
/** Whether the hut's walls or roof (drawn in front of the sky) hide this world point. */
function hutCovers(wx, wy) {
  const k = (3.9 * UNIT) / 330, x = (wx - HUT_X) / k, y = (wy - GROUND) / k; // the hut's own units
  if (y > 0) return false;
  if (Math.abs(x) <= 150 && y >= -170) return true;
  return y >= -330 && y <= -160 && Math.abs(x) <= 200 * (1 - (-160 - y) / 170);
}
const SUN_LOW = [214, 92, 34], SUN_HIGH = [226, 160, 40];
function sky(L, cam, t) {
  const k = cam.zoom, at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k];
  const groundY = 960 + (GROUND - cam.y) * k;                 // the horizon on the screen
  const top = (sx) => groundY - hillHeight(sx);
  const visible = (sx, sy, r) => { // share of the disc inside the frame, above the hills and clear of the hut
    let n = 0, a = 0;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if (i * i + j * j > 5) continue;
      const px = sx + i * r * 0.42, py = sy + j * r * 0.42; n++;
      if (px >= 0 && px <= 1080 && py >= 0 && py <= 1920 && py < top(px) && !hutCovers(...at(px, py))) a++;
    }
    return a / n;
  };
  const body = (id, path, r, moon) => {
    // "set" sits the whole disc below the hill line, even on a slope, so nothing of it shows
    const setY = (sx) => Math.max(...Array.from({ length: 9 }, (_, i) => { const dx = r * (i / 4 - 1); return top(sx + dx) + Math.sqrt(r * r - dx * dx); })) + r * 0.15;
    const p = skyPath(path, t, setY);
    if (!p) return;
    const [sx, sy] = p, height = clamp01((top(sx) - sy) / 650);
    L.save();
    L.beginPath(); L.rect(cam.x - 1e5, GROUND - 1e5, 2e5, 1e5); L.clip(); // nothing of it below the ground
    const [x, y] = at(sx, sy);
    sun(L, x, y, r / k, t, moon ? { moon: true } : { dye: SUN_LOW.map((c, i) => lerp(c, SUN_HIGH[i], smooth(height))) });
    L.restore();
    const v = visible(sx, sy, r);                                 // hidden behind the hills or the hut, it is not in the sky
    if (v > 0) registerSky(L, id, [x, y], r / k, { vis: +v.toFixed(2) });
  };
  body("moon", MOON_PATH, 62, true);
  body("sun", SUN_PATH, 70, false);
  body("dawn_sun", DAWN_PATH, 92, false);
  farHills(L, at, groundY, k);                                  // drawn after them, so it hides them
}
/** The axe: in his hand, falling as he lets go, then on the ground. */
function axeProp(t, sat) {
  if (sat.grip != null) return { held: (L, j, info) => axe(L, j.armF.end, j.armF.a2 + sat.grip, info.upm) };
  if (t < DROP0) return {};
  const s0 = satyavan(DROP0 - 0.01), j = solve(s0.pose, SAT.bones), P = place(SAT, s0.pose, { x: s0.x, y: s0.y });
  const h0 = P.toWorld(j.armF.end), a0 = j.armF.a2 + s0.grip;
  const k = easeIn(ramp(t, DROP0, DROP1));
  return { ground: [[lerp(h0[0], AXE_REST[0], k), lerp(h0[1], AXE_REST[1], k)], lerp(a0, -0.06 + Math.PI * 2 * Math.round((a0 + 0.06) / (Math.PI * 2)), k)] };
}

function drawWorld(c, t, cam) {
  const L0 = light(t), zoomLight = Math.min(1.9, Math.max(0.95, 0.85 + 0.35 * cam.zoom));
  screen(c, t, { lamp: LAMP, reach: 1250 * zoomLight, warm: L0.warm, dim: L0.dim, lamp2: [540, 1640] });
  const view = viewOf(cam, 300), sat = satyavan(t), sav = savitri(t), yam = yama(t), ax = axeProp(t, sat);
  c.save(); applyCamera(c, cam);
  registerGround(c, GROUND, view[0], view[2]);
  leather(c, (L) => { // the scenery: one hide layer, everything at real size
    sky(L, cam, t);
    for (const [xm, h, seed] of FOREST) if (Math.abs(m(xm) - cam.x) < m(h * 0.5) + (view[2] - view[0])) tree(L, m(xm), GROUND, { h, seed, sway: 0.012 * Math.sin(t * 0.7 + seed), id: `tree${seed}` });
    hut(L, HUT_X, GROUND, { h: 3.9 });
    tree(L, BANYAN_X, GROUND, { h: 13, seed: 9, sway: 0.01 * Math.sin(t * 0.6), id: "banyan", dye: [70, 96, 40] });
    const shake = chopsAt.reduce((a, x) => a + hit(t, x, 0.35) * 0.015, 0);
    tree(L, TREE_X, GROUND, { h: TREE_H, seed: 12, sway: 0.008 * Math.sin(t) + shake, id: "chop_tree", notch: notchDepth(t) > 0 ? { h: NOTCH_H, depth: notchDepth(t), side: -1 } : null });
    groundStrip(L, GROUND, t, { view });
    chopsAt.forEach((a, k) => chips(L, t, a, chopTarget(k), 40 + k));
    if (ax.ground) axe(L, ax.ground[0], ax.ground[1], UNIT);
    if (t > 40 && t < 46.5) { // the boons: emblems pressed onto the cloth one by one between them
      const mx = (SAV_ROAD + YAMA_X2) / 2;
      L.save(); L.globalAlpha *= 1 - ramp(t, 44.5, 45.0); // gone before the cut to his face
      ["eye", "crown", "lotus"].forEach((k, i) => {
        const a = BOON_CLACKS[i]; if (a === undefined || t < a - 0.3) return;
        emblem(L, mx + (i - 1) * m(0.4), GROUND - m(1.5) - easeOut(ramp(t, a - 0.3, a + 0.6)) * m(0.25) - (t - a) * 8, m(0.12), k);
      });
      if (t > cue.fourth_boon - 0.3) emblem(L, mx, GROUND - m(2.3) - easeOut(ramp(t, cue.fourth_boon - 0.3, cue.fourth_boon)) * m(0.1), m(0.2), "child");
      L.restore();
    }
  });
  // the cast, back to front
  if (yam) {
    const prop = yam.id === "yama" ? (L, j, info) => noose(L, j.armF.end, j.armF.a2, yam.open ?? 0.15, info.upm) : undefined;
    drawPuppet(c, yam.pose, YAMA, { t, x: yam.x, y: GROUND, lamp: LAMP, depth: yam.depth ?? 0, grow: yam.grow, alpha: yam.alpha, id: yam.id, key: yam.key, prop });
  }
  if (t > 4.4) {
    drawPuppet(c, sat.pose, SAT, { t, x: sat.x, y: sat.y, lamp: LAMP, id: "satyavan", keepAs: "satyavan", key: sat.key, air: sat.air, depth: sat.depth ?? 0, alpha: ramp(t, 4.4, 4.7), prop: ax.held });
    chopsAt.forEach((a, k) => { // the axe edge and the bark it should bite: checked by the picture gate
      if (Math.abs(t - a) > 0.2 || sat.grip == null) return;
      const j = solve(sat.pose, SAT.bones), P = place(SAT, sat.pose, { x: sat.x, y: sat.y });
      registerContact(c, "satyavan.trunk", axeEdge(j, P, upmOf(SAT), j.armF.a2 + sat.grip), chopTarget(k));
    });
  }
  if (t > 5.0) drawPuppet(c, sav.pose, SAV, { t, x: sav.x, y: GROUND, lamp: LAMP, id: "savitri", behind: sav.behind, depth: sav.depth ?? 0, alpha: ramp(t, 5.0, 5.3) });
  // her giant soft shadow at dawn: the answer to Yama's in the opening
  if (t > 53.8) drawPuppet(c, { ...resolve("bless"), turn: 1, mouth: 0.6, lid: 0.3 }, SAV, { t, x: KX - m(0.5), y: GROUND, lamp: LAMP, depth: 0.6, grow: 1.7, alpha: 2.0 * ramp(t, 54.0, 55.4), id: "savitri_shadow", key: false });
  c.restore();
  soul(c, cam, soulAt(t), t, ramp(t, ROPE1, ROPE1 + 0.3) * (1 - ramp(t, SOUL_HOME, SOUL_HOME + 0.2)));
  texts(c, t);
}

// ------------------------------------------------------------------ the camera: three long takes
// metres: how much world fills the frame height (camera.js FRAME_M: ws 8, fs 2.6, ms 1.5, mcu
// 0.95, cu 0.6). on: a world point, or a function of t so the camera travels with what it holds.
// eyeline: the screen y that point sits at. The frame is 0.5625 times as wide as it is high.
const at = (xm, ym) => [m(xm), GROUND - m(ym)];
const midOf = (a, b, ym) => (t) => [(a(t) + b(t)) / 2, GROUND - m(ym)];
const satX = (t) => satyavan(t).x, savX = (t) => savitri(t).x, yamX = (t) => (yama(t) || { x: YAMA_X }).x;
function headOf(who, t) {
  const s = who === "sav" ? savitri(t) : yama(t), spec = who === "sav" ? SAV : YAMA;
  const j = solve({ ...s.pose, rot: 0 }, spec.bones);
  return place(spec, s.pose, { x: s.x, y: GROUND }).toWorld(j.headC);
}
const loopNow = (t) => loopOf(yama(t)) || at(1.0, 1.3);
const LOOP_REST = loopOf(yama(28.9));                // the noose held out with the soul in it
/** Where the soul is, or the body it lives in when it is not out: a camera can follow it through. */
const soulTrack = (t) => soulAt(t) || (t > SOUL_HOME ? chestOf(t) : loopNow(t));
// the camera rides with the soul only on its flight home: before it, the point it leaves from
const FLY0 = ROPE2 + 0.15, SOUL_FROM = loopOf(yama(FLY0));
const soulFlight = (t) => (t <= FLY0 ? SOUL_FROM : t >= SOUL_HOME ? chestOf(t) : soulAt(t) || chestOf(t));
export const PATHS = {
  // the hut at night, the walk out, the chopping in one wide frame, the fall, the vigil
  forest: [
    { t: 0, on: at(-3.9, 4.6), metres: 15, eyeline: 900 },
    { t: 3.4, on: at(-4.1, 4.0), metres: 13, eyeline: 900, hold: true },
    { t: 7.2, on: midOf(satX, savX, 2.4), metres: 8, eyeline: 960 },
    { t: 10.2, on: at(-0.55, 2.0), metres: 7.0, eyeline: 960 },
    { t: 12.6, on: at(-0.25, 1.6), metres: 5.8, eyeline: 960 },
    { t: 14.6, on: at(0.25, 1.05), metres: 3.6, eyeline: 960 },
    { t: 16.4, on: at(-0.45, 0.95), metres: 3.8, eyeline: 960 },
    { t: 18.2, on: at(-1.05, 0.85), metres: 4.0, eyeline: 1060 },
    { t: 21.4, on: at(-1.3, 0.75), metres: 3.2, eyeline: 1060 },
    { t: 24.0, on: at(-1.1, 1.2), metres: 4.4, eyeline: 1000 },
  ],
  // Yama arrives, the noose and the soul, the road south, her answer, the boons
  noose: [
    { t: 24.0, on: at(0.05, 2.1), metres: 8.0, eyeline: 980 },
    { t: 26.4, on: at(0.15, 1.9), metres: 7.2, eyeline: 980 },
    { t: 28.8, on: () => [(YAMA_X + LOOP_REST[0]) / 2, GROUND - m(1.05)], metres: 4.0, eyeline: 960 },
    { t: 30.2, on: (t) => [yamX(t) - m(0.35), GROUND - m(1.05)], metres: 4.0, eyeline: 960 },
    { t: 31.8, on: (t) => [yamX(t) - m(0.5), GROUND - m(1.05)], metres: 3.8, eyeline: 960 },
    // from here to the boon the words run without a break, so the two-shots sit high:
    // feet stay under the caption band and the zoom to her face never drags them through it
    { t: 33.8, on: midOf(savX, yamX, 1.85), metres: 4.8, eyeline: 960 },
    { t: 35.4, on: midOf(savX, yamX, 1.85), metres: 4.6, eyeline: 960 },
    // her answer: a medium shot that holds her face and the soul she reaches for, so the rope
    // reads as running from her hands to Yama off frame rather than across her body
    { t: 38.0, on: at(SAV_ROAD / UNIT + 0.3, 1.15), metres: 1.85, eyeline: 900 },
    { t: 39.6, on: at(SAV_ROAD / UNIT + 0.3, 1.15), metres: 1.8, eyeline: 900 },
    { t: 42.4, on: midOf(savX, yamX, 2.0), metres: 4.8, eyeline: 960 },
    { t: 45.0, on: midOf(savX, yamX, 2.0), metres: 4.6, eyeline: 960 },
  ],
  // Yama's realisation, the soul flies home with the camera beside it, the wake, sunrise
  dawn: [
    { t: 45.0, on: at(YAMA_X2 / UNIT - 0.06, 1.98), metres: 0.95, eyeline: 820 },
    { t: 46.4, on: at(YAMA_X2 / UNIT - 0.06, 1.98), metres: 0.92, eyeline: 820 },
    { t: 49.1, on: soulFlight, metres: 5.0, eyeline: 900 },
    { t: 50.5, on: soulFlight, metres: 5.8, eyeline: 900 },
    { t: 51.8, on: at(-0.95, 0.9), metres: 4.4, eyeline: 960 },
    { t: 53.6, on: at(-1.3, 0.8), metres: 3.2, eyeline: 980 },
    { t: 56.0, on: at(-1.3, 1.2), metres: 5.0, eyeline: 960 },
  ],
};
const ENTER = { cut: { kind: "cut", dur: 0 }, dissolve: { kind: "dissolve", dur: 0.7 }, lamp: { kind: "lamp", dur: 0.9 }, cloth: { kind: "cloth", dur: 0.8 }, flash: { kind: "flash", dur: 0.3, color: [255, 236, 190] }, dip: { kind: "dip", dur: 0.6 } };
const camFor = (id, t) => pathCamera(PATHS[id], t, { breathe: 1, seed: 3 });
export function cameraAt(t) {
  const s = SHOTS.find((x) => t >= x.start && t < x.end) || SHOTS[SHOTS.length - 1];
  return camFor(s.id, t);
}
const shots = SHOTS.map((s) => ({
  id: s.id, start: s.start, end: s.end, enter: ENTER[s.transition] || ENTER.cut,
  draw(c, lt, t) { drawWorld(c, t, camFor(s.id, t)); },
}));

// ------------------------------------------------------------------ model sheet (the cast at one scale)
function modelSheet(c) {
  screen(c, 0, { warm: 0.4, frame: false });
  const ppm = 0.42 * upmOf(SAT); // sheet pixels per metre, the same for everyone
  const rows = [["savitri", ["attend", "namaste", "kneel"]], ["satyavan", ["stride", "chopUp", "reel"]], ["yama", ["command", "cast", "laugh"]]];
  rows.forEach(([who, poses], r) => {
    const spec = CAST[who];
    poses.forEach((p, i) => {
      const pose = { ...resolve(p), turn: who === "yama" ? -1 : 1 };
      const prop = who === "yama" && p === "cast" ? (L, j, info) => noose(L, j.armF.end, j.armF.a2, 0.6, info.upm)
        : who === "satyavan" && p === "chopUp" ? (L, j, info) => axe(L, j.armF.end, j.armF.a2 + CONTACT[0].grip, info.upm) : undefined;
      drawPuppet(c, pose, spec, { x: 200 + i * 340, y: 560 + r * 600, sheetScale: ppm / upmOf(spec), prop });
    });
    plate(c, { savitri: "सावित्री", satyavan: "सत्यवान", yama: "यम" }[who], 610 + r * 600, 1, { size: 44, id: "sheet_" + who });
  });
}

/** The rig, for checks outside the browser (tests/test_savitri_rig and quick geometry checks). */
export const RIG = { CONTACT, KX, SX, R_LIE, ROT_GROUND, LEAN_LAP, LEAN_SIT, headAt, chopTarget, satyavan, savitri, yama, soulAt, loopOf, chestOf };

const film = createFilm({
  duration: SHOTS[SHOTS.length - 1].end, look, shots, modelSheet, cameraAt,
  post: { fadeIn: 0.3, fadeOut: 1.4 },
  fonts: ['400 64px "Tiro Devanagari Hindi"', '400 112px "Rozha One"'], fontSample: "सावित्री यम",
});
if (typeof window !== "undefined") film.mount();
