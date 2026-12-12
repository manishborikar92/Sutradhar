/**
 * नचिकेता (Nachiketa): Katha Upanishad 1.1-1.3 in the tholu bommalata look.
 *
 * One continuous world, filmed in three long takes (04_shots.yaml):
 *   yajna  0-18      the sacrifice: old cows given away, the boy asks three times, the curse
 *   door   18-32.25  three hungry nights at Death's gate; Yama returns, bows, grants two boons
 *   third  32.25-54  the third question; the riches pressed onto the cloth and handed back
 * Everything is placed in world pixels (UNIT = 400 per metre) and sized in metres: a 1.25 m
 * boy beside a 1.72 m father and a 2.15 m god, 1.25 m cows, a 2.3 m gateway.
 * Every time comes from the production documents through cues.js.
 */
import { TIMELINE, SHOTS, LIPSYNC } from "./cues.js";
import { lerp, smoother, easeOut, ramp, prng } from "./engine/core.js";
import { createFilm } from "./engine/film.js";
import { applyCamera } from "./engine/camera.js";
import { resolve, blend, act, tremor, withFeel } from "./engine/puppet.js";
import { UNIT, m, registerGround, viewOf } from "./engine/world.js";
import { look, caption, screen, leather, pressOn, liftOff, plate } from "./engine/looks/tholu/look.js";
import { drawPuppet, CAST } from "./engine/looks/tholu/puppets.js";
import { upmOf } from "./engine/figure.js";
import { tree, groundStrip, flame, emblem, farHills } from "./engine/looks/tholu/scenery.js";
import { cow, altar, gate, gift } from "./engine/looks/tholu/props.js";
import { castOf } from "./engine/looks/tholu/cast.js";
import { stepper, armSwing } from "./engine/kit/walk.js";
import { eventsOf, hit, turnTo, jawFrom, lightTrack } from "./engine/kit/tracks.js";
import { takes, captions } from "./engine/kit/takes.js";

const T = TIMELINE, cue = T.cues;
const ev = eventsOf(T);
const GROUND = 0;
const LAMP = [540, 720];
const jawOf = jawFrom(LIPSYNC);

// ------------------------------------------------------------------ the cast (real heights)
const BOY = castOf("child");
const FATHER = castOf("brahmin");
const YAMA = CAST.yama;

// ------------------------------------------------------------------ the world, in metres
// the sacrifice (take 1)
const ALTAR_X = m(-2.15), FATHER_X = m(-1.0);
const BOY0 = m(1.9), BOY1 = m(0.45), BOY2 = m(2.4);
const COWS = [{ x0: -0.5, seed: 3, dye: [196, 172, 140] }, { x0: 0.65, seed: 7, dye: [172, 150, 124] }];
const COW_V = 1.22; // metres a second, limping (props.js cow)
const TREES1 = [[-6.2, 9, 4], [-4.6, 3.2, 8], [3.9, 8, 14], [5.6, 11, 17]];
// Death's door (takes 2 and 3), far away in the same world
const NX = m(20.0);           // the boy before the gate
const YAMA_X = m(21.25);      // Yama, come out of his house
const GATE_X = m(23.3);
const FIRE_X = m(20.75);      // the fire Yama teaches him, between them
const TREES2 = [[17.2, 10, 21], [18.4, 3.4, 23], [24.6, 12, 25]];

const boySteps = ev("step", "nachiketa");
const walkIn = stepper(BOY, boySteps.filter((x) => x < 9), BOY0, BOY1);
const walkOut = stepper(BOY, boySteps.filter((x) => x > 15), BOY1, BOY2);
const ASKS = ev("clack", "nachiketa");
const CURSE = ev("stamp", "father")[0];
const YAMA_PRESS = ev("stamp", "yama")[0], RECOIL = ev("stamp", "yama")[1];
const BOW_PRESS = ev("press", "nachiketa")[0];
const REFUSAL = ev("stamp", "nachiketa")[0];
const NIGHTS = ev("lamp");
const LOTUS_AT = ev("clack").filter((x) => x > 27 && x < 29)[0];
const FIRE_LIT = cue.fire_lit, ARISE = cue.arise;
const GIFT_AT = ev("clack").filter((x) => x > 37 && x < 41);

// ------------------------------------------------------------------ what they feel, beat by beat
const FEEL = {
  nachiketa: [[0, "sorrow"], [6.0, "resolve", 0.6], [12.05, "surprise", 0.2], [13.2, "fear", 0.6], [15.9, "resolve", 0.5],
    [20.4, "sorrow", 0.8], [22.3, "resolve", 0.6], [23.45, "surprise", 0.2], [25.0, "resolve", 0.5], [28.2, "tender", 0.5],
    [30.4, "content", 0.5], [32.3, "resolve", 0.3], [37.2, "stern", 0.4], [41.2, "resolve", 0.5], [45.75, "stern", 0.25],
    [48.2, "resolve", 0.6], [50.7, "content", 0.5], [52.2, "joy", 0.6]],
  father: [[0, "content"], [10.7, "anger", 0.5], [15.8, "sorrow", 0.5]],
  yama: [[0, "surprise"], [24.7, "tender", 0.6], [28.3, "content", 0.5], [32.4, "surprise", 0.2], [34.0, "stern", 0.5],
    [38.2, "sly", 0.5], [41.7, "stern", 0.5], [45.85, "surprise", 0.2], [47.5, "joy", 0.5], [50.9, "tender", 0.5], [52.6, "content", 0.6]],
};

// ------------------------------------------------------------------ the boy
const ATT = resolve("attend");
/** Nachiketa's state at t: pose and root x. */
function boyBody(t) {
  if (t < 18.0) {
    const keys = [[0, { ...ATT, head: 0.12, handF: [60, 260] }],
      [5.0, { ...ATT, head: 0.04 }, 0.6, "smooth"],
      [ASKS[0], { ...resolve("namaste"), head: -0.18 }, 0.4],
      [ASKS[1], { ...ATT, head: -0.2, lean: 0.06, handF: [160, 70], handB: [40, 250] }, 0.35],
      [ASKS[2], { ...ATT, head: -0.26, lean: 0.1, handF: [190, 30], handB: [120, 90] }, 0.35],
      [CURSE + 0.05, { ...resolve("reel"), lean: -0.12, head: -0.2, handF: [80, 90], handB: [-60, 200] }, 0.18],
      [13.6, { ...ATT, head: 0.18, handF: [60, 250] }, 0.9, "smooth"],
      [15.2, { ...ATT, head: -0.04, lean: 0.06 }, 0.5, "smooth"]];
    const p = act(keys, t, { lagHands: 0.06 });
    let x = BOY1, turn = -1;
    const feet = (w) => { Object.assign(p, { footF: w.footF, footB: w.footB }); p.y += w.y; };
    if (t < 9) { const w = walkIn(t); x = w.x; feet(w); }
    else if (t < 14.3) feet(walkIn(walkIn.end + 1));
    else {
      turn = turnTo(lerp(-1, 1, smoother(ramp(t, 14.4, 14.95))));
      if (turn < 0) feet(walkIn(walkIn.end + 1));
      else if (t < walkOut.start) feet(walkOut(walkOut.start - 0.01));
      else {
        const w = walkOut(t); x = w.x; feet(w);
        const sw = armSwing(walkOut, t);
        p.handF = [p.handF[0] + 40 * sw, p.handF[1]]; p.handB = [p.handB[0] - 40 * sw, p.handB[1]];
      }
    }
    const [dx, dy] = tremor(t, 4, t > CURSE && t < 15 ? 1.0 : 0.4); p.x += dx; p.y += dy;
    p.turn = turn;
    p.jaw = Math.max(p.jaw ?? 0, jawOf("nachiketa", t));
    return { pose: p, x };
  }
  if (t < 32.25) { // at Death's door: kneels three nights, rises when Yama comes
    const kneel = resolve("kneel");
    const droop = [[18, 0.12], [NIGHTS[0] + 0.6, 0.2], [NIGHTS[1] + 0.6, 0.28], [NIGHTS[2] + 0.6, 0.36]];
    let hd = droop[0][1];
    for (let i = 1; i < droop.length; i++) hd = lerp(hd, droop[i][1], smoother(ramp(t, droop[i][0] - 0.8, droop[i][0])));
    const kp = { ...kneel, head: hd, lean: 0.06 + hd * 0.3, handF: [70, 210], handB: [50, 220] };
    const up = smoother(ramp(t, 24.0, 24.8));
    const keys = [[0, ATT], [BOW_PRESS, { ...resolve("namaste"), head: 0.14, lean: 0.12 }, 0.4], [27.0, { ...ATT, head: -0.06 }, 0.6, "smooth"],
      [LOTUS_AT, { ...resolve("namaste"), head: -0.1 }, 0.35], [FIRE_LIT - 0.1, { ...ATT, head: 0.1, handF: [170, 140], handB: [120, 170] }, 0.4],
      [31.4, { ...ATT, head: -0.04 }, 0.6, "smooth"]];
    const p = blend(kp, act(keys, t, { lagHands: 0.06 }), up);
    p.head += lerp(0, -0.22, smoother(ramp(t, YAMA_PRESS + 0.05, YAMA_PRESS + 0.35))) * (1 - up);
    p.turn = 1;
    p.y += Math.sin(t * 1.6) * 4 * (1 - up);
    p.jaw = Math.max(p.jaw ?? 0, jawOf("nachiketa", t));
    return { pose: p, x: NX };
  }
  // the third question, the riches, the refusal, the blessing
  const keys = [[0, { ...ATT, head: -0.06 }], [33.0, { ...ATT, head: -0.14, handF: [150, 120] }, 0.6, "smooth"],
    [36.0, { ...ATT, head: -0.08 }, 0.6, "smooth"],
    ...GIFT_AT.map((a, i) => [a + 0.15, { ...ATT, head: i % 2 ? 0.05 : -0.05, lean: -0.03 }, 0.3, "smooth"]),
    [43.5, { ...ATT, head: -0.04, handF: [60, 230] }, 0.6, "smooth"],
    [REFUSAL, { ...resolve("forbid"), head: -0.1, handF: [200, -90] }, 0.3],
    [47.2, { ...ATT, head: -0.06, handF: [110, 200] }, 0.8, "smooth"],
    [ARISE + 0.4, { ...resolve("namaste"), head: 0.08, lean: 0.06 }, 0.5],
    [52.4, { ...ATT, head: -0.16, handF: [130, 60], handB: [40, 250] }, 0.8, "smooth"]];
  const p = act(keys, t, { lagHands: 0.06 });
  p.y += hit(t, REFUSAL, 0.18) * 10;
  const [dx, dy] = tremor(t, 5, 0.4); p.x += dx; p.y += dy;
  p.turn = 1;
  p.jaw = Math.max(p.jaw ?? 0, jawOf("nachiketa", t));
  return { pose: p, x: NX };
}
function boy(t) { const s = boyBody(t); return { ...s, pose: withFeel(s.pose, FEEL.nachiketa, t) }; }

// ------------------------------------------------------------------ the father
function father(t) {
  if (t >= 18.0) return null;
  const pour = { ...resolve("cast"), lean: 0.1, head: 0.1, handF: [230, 150], handB: [-40, 260] };
  const keys = [[0, pour], [1.6, { ...pour, handF: [250, 120] }, 0.8, "smooth"], [3.2, { ...pour, handF: [220, 160] }, 0.8, "smooth"],
    [5.2, { ...ATT, head: 0.04, handF: [120, 160], handB: [-20, 300] }, 0.9, "smooth"],
    [ASKS[0] + 0.2, { ...ATT, head: 0.06, handF: [150, 120] }, 0.5, "smooth"],
    [ASKS[2] + 0.2, { ...ATT, head: -0.04, lean: -0.04, handF: [110, 200] }, 0.4],
    [CURSE, { ...resolve("command"), handF: [262, -70], head: -0.12, lean: -0.08 }, 0.25],
    [14.4, { ...ATT, head: 0.18, lean: 0.05, handF: [70, 260] }, 0.9, "smooth"],
    [16.2, { ...ATT, head: 0.3, lean: 0.1, handF: [40, 300] }, 1.0, "smooth"]];
  const p = act(keys, t, { lagHands: 0.07 });
  p.y += hit(t, CURSE, 0.2) * 12;
  const [dx, dy] = tremor(t, 2, 0.4); p.x += dx; p.y += dy;
  p.turn = turnTo(lerp(-1, 1, smoother(ramp(t, 11.15, 11.6))));
  p.footF = [44, 0]; p.footB = [-44, 0];
  p.jaw = Math.max(p.jaw ?? 0, jawOf("father", t));
  return { pose: withFeel(p, FEEL.father, t), x: FATHER_X };
}

// ------------------------------------------------------------------ Yama
function yama(t) {
  if (t < 22.85) return null;
  const keys = [[0, { ...resolve("stand"), head: -0.1, handF: [60, 260] }],
    [24.2, { ...ATT, head: 0.05 }, 0.6, "smooth"],
    [25.3, { ...resolve("bow"), head: 0.22 }, 0.9, "smooth"],
    [26.7, { ...ATT, head: 0.04, handF: [120, 180] }, 0.8, "smooth"],
    [LOTUS_AT, { ...resolve("bless"), handF: [150, -230] }, 0.35],
    [FIRE_LIT, { ...resolve("cast"), lean: 0.08, handF: [240, 120], handB: [-40, 260] }, 0.35],
    [31.4, { ...ATT, head: 0.02 }, 0.7, "smooth"],
    [33.6, { ...ATT, head: -0.12, lean: -0.05, handF: [90, 200] }, 0.5, "smooth"],
    [RECOIL, { ...resolve("forbid"), head: -0.06 }, 0.25],
    [37.7, { ...ATT, head: 0.0, handF: [120, 160] }, 0.6, "smooth"],
    ...GIFT_AT.map((a) => [a, { ...resolve("cast"), lean: 0.06, handF: [250, 60], handB: [-40, 260] }, 0.28]),
    [41.6, { ...resolve("command"), head: -0.08, handF: [230, 20] }, 0.6, "smooth"],
    [44.0, { ...ATT, head: -0.02, handF: [120, 170] }, 0.8, "smooth"],
    [REFUSAL + 0.05, { ...resolve("reel"), lean: -0.1, head: -0.2, handF: [80, 140], handB: [-40, 260] }, 0.4],
    [47.6, { ...resolve("laugh"), handF: [100, 180] }, 0.6, "smooth"],
    [ARISE, { ...resolve("bless"), handF: [160, -230] }, 0.5],
    [53.0, { ...resolve("bless"), head: 0.02, handF: [170, -210] }, 1.0, "smooth"]];
  const p = act(keys, t, { lagHands: 0.08 });
  p.turn = -1;
  p.footF = [60, 0]; p.footB = [-60, 0];
  p.y += hit(t, YAMA_PRESS, 0.18) * 12 + hit(t, RECOIL, 0.18) * 10;
  if (t > 47.6 && t < 49.4) p.head += 0.05 * Math.sin(t * 13) * smoother(ramp(t, 47.6, 47.9)); // the laugh shakes him
  p.jaw = Math.max(p.jaw ?? 0, jawOf("yama", t), t > 47.7 && t < 49.3 ? 0.45 + 0.35 * Math.abs(Math.sin(t * 14)) : 0);
  return { pose: withFeel(p, FEEL.yama, t), x: YAMA_X, depth: pressOn(t, YAMA_PRESS, 0.4), alpha: ramp(t, 22.85, 23.15) };
}

const GIFTS = [{ kind: "gold", at: [19.48, 1.62] }, { kind: "horse", at: [20.52, 1.78] }, { kind: "elephant", at: [19.42, 0.82] }, { kind: "child", at: [20.56, 1.16] }];

// ------------------------------------------------------------------ light over the whole film
// [t, dim, warm]: the bright sacrifice, the curse, night at the door, Yama, the boons, the
// question, the glitter of riches, the refusal, the rising fire
const LIGHT = [[0, 0.04, 0.55], [11.5, 0.06, 0.45], [12.3, 0.16, 0.2], [15.0, 0.12, 0.25], [18.0, 0.34, 0.0], [23.0, 0.32, 0.0],
  [24.2, 0.24, 0.12], [30.2, 0.14, 0.35], [32.25, 0.2, 0.2], [36.5, 0.22, 0.15], [38.6, 0.1, 0.5], [44.6, 0.12, 0.45],
  [45.6, 0.24, 0.15], [48.0, 0.16, 0.3], [50.6, 0.02, 0.75], [54.0, 0.0, 0.9]];
const light = lightTrack(LIGHT, NIGHTS);

/** The fire Yama kindles (boon two) and its rise at the end. */
const fireAmount = (t) => (t < 32.25 ? smoother(ramp(t, FIRE_LIT - 0.3, FIRE_LIT + 0.6)) : 1) * (1 + 0.55 * smoother(ramp(t, ARISE, ARISE + 2.5)));

// ------------------------------------------------------------------ drawing
/** Sparks rising from the fire at the end (light, added over the cloth). */
function sparks(c, t) {
  if (t < ARISE - 0.2) return;
  const r = prng(77), a0 = ramp(t, ARISE - 0.2, ARISE + 0.6);
  c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const born = ARISE + r() * 3.6, life = 1.4 + r() * 1.2, k = (t - born) / life;
    const dx = (r() - 0.5) * m(0.5), sp = m(0.5 + r() * 0.6);
    if (k < 0 || k > 1) continue;
    const x = FIRE_X + dx + Math.sin(k * 5 + i) * m(0.05), y = GROUND - m(0.6) - sp * k * life;
    c.fillStyle = `rgba(255,${200 + (i % 3) * 18},120,${(1 - k) * 0.85 * a0})`;
    c.beginPath(); c.arc(x, y, m(0.012) + m(0.01) * (1 - k), 0, 7); c.fill();
  }
  c.restore();
}

function drawWorld(c, t, cam) {
  const L0 = light(t), zoomLight = Math.min(1.9, Math.max(0.95, 0.85 + 0.35 * cam.zoom));
  screen(c, t, { lamp: LAMP, reach: 1250 * zoomLight, warm: L0.warm, dim: L0.dim, lamp2: [540, 1640] });
  const view = viewOf(cam, 300), at = (sx, sy) => [cam.x + (sx - 540) / cam.zoom, cam.y + (sy - 960) / cam.zoom];
  const groundY = 960 + (GROUND - cam.y) * cam.zoom;
  const inView = (x, half) => x + half > view[0] && x - half < view[2];
  const bo = boy(t), fa = father(t), ya = yama(t);
  c.save(); applyCamera(c, cam);
  registerGround(c, GROUND, view[0], view[2]);
  leather(c, (L) => {
    farHills(L, at, groundY, cam.zoom, t >= 18 ? { dye: [150, 140, 170] } : {});
    const night = t >= 18;
    for (const [xm, h, seed] of night ? TREES2 : TREES1) if (inView(m(xm), m(h * 0.5))) tree(L, m(xm), GROUND, { h, seed, sway: 0.012 * Math.sin(t * 0.7 + seed), id: `tree${seed}`, dye: night ? [52, 74, 70] : undefined });
    if (!night) altar(L, ALTAR_X, t, { h: 0.5, w: 1.0, s: 2.6, fire: 1, seed: 2 });
    else {
      if (inView(GATE_X, m(1.2))) gate(L, GATE_X);
      altar(L, FIRE_X, t, { h: 0.32, w: 0.6, s: 1.55, fire: fireAmount(t), seed: 5 });
    }
    groundStrip(L, GROUND, t, { view });
    if (t < 5) for (const cw of COWS) { const x = m(cw.x0 - COW_V * t); if (inView(x, m(1.4))) cow(L, x, t, cw); }
    // boon one: a lotus pressed onto the cloth between them, the father's peace
    if (t > LOTUS_AT - 0.3 && t < 32.25) {
      L.save(); L.globalAlpha *= 1 - ramp(t, 31.2, 31.9);
      emblem(L, (NX + YAMA_X) / 2, GROUND - m(2.0) - easeOut(ramp(t, LOTUS_AT - 0.3, LOTUS_AT + 0.6)) * m(0.12) - (t - LOTUS_AT) * 6, m(0.13), "lotus");
      L.restore();
    }
  });
  // the riches, pressed on one by one around the boy; on his refusal they lift off toward the lamp
  if (t > GIFT_AT[0] - 0.3 && t < REFUSAL + 2.0) {
    leather(c, (L) => {
      GIFTS.forEach((g, i) => {
        const a = GIFT_AT[i]; if (a === undefined || t < a - 0.3) return;
        const drop = (1 - easeOut(ramp(t, a - 0.3, a))) * m(0.18), bob = Math.sin((t - a) * 1.7 + i) * 3;
        gift(L, m(g.at[0]), GROUND - m(g.at[1]) - drop + bob - liftOff(t, REFUSAL + 0.15 + i * 0.08, 1.1) * m(0.35), m(0.2), g.kind);
      });
    }, { depth: liftOff(t, REFUSAL + 0.1, 1.0), lamp: LAMP, alpha: 1 - ramp(t, REFUSAL + 0.6, REFUSAL + 1.6) });
  }
  // the cast, back to front
  if (ya) drawPuppet(c, ya.pose, YAMA, { t, x: ya.x, y: GROUND, lamp: LAMP, depth: ya.depth, alpha: ya.alpha, id: "yama" });
  if (fa) drawPuppet(c, fa.pose, FATHER, { t, x: fa.x, y: GROUND, lamp: LAMP, id: "father" });
  drawPuppet(c, bo.pose, BOY, { t, x: bo.x, y: GROUND, lamp: LAMP, id: "nachiketa" });
  sparks(c, t);
  // the last image: the fire's giant soft shadow climbing the cloth
  if (t > ARISE + 0.5) {
    leather(c, (L) => flame(L, FIRE_X, GROUND - m(0.3), 6.5 * smoother(ramp(t, ARISE + 0.5, 54)), t, 9), { depth: 0.7, lamp: LAMP, alpha: 0.9 * ramp(t, ARISE + 0.5, ARISE + 2.0), grow: 1.4 });
  }
  c.restore();
  captions(c, t, T.texts, caption);
}

// ------------------------------------------------------------------ the camera: three long takes
// metres: world height the frame holds; on: the point held; eyeline: its screen y. While a
// caption is up, feet stay clear of the caption band (y 1540-1660): above it in the wide
// shots of the sacrifice and the door, below it in the third take.
const at = (xm, ym) => [m(xm), GROUND - m(ym)];
export const PATHS = {
  yajna: [
    { t: 0, on: at(-0.6, 2.5), metres: 10, eyeline: 960 },
    { t: 4.5, on: at(-0.3, 2.2), metres: 9, eyeline: 960, hold: true },
    { t: 8.0, on: at(-0.28, 1.39), metres: 3.6, eyeline: 960 },
    { t: 11.0, on: at(-0.3, 1.39), metres: 3.6, eyeline: 960 },
    { t: 12.8, on: at(-0.86, 1.5), metres: 1.9, eyeline: 820 },
    { t: 14.2, on: at(-0.84, 1.5), metres: 1.95, eyeline: 820 },
    { t: 15.8, on: at(0.75, 1.3), metres: 3.4, eyeline: 960 },
    { t: 18.0, on: at(2.0, 1.6), metres: 6, eyeline: 960 },
  ],
  door: [
    { t: 18.0, on: at(21.1, 2.1), metres: 8.5, eyeline: 960 },
    { t: 22.6, on: at(21.1, 2.1), metres: 8.5, eyeline: 960, hold: true },
    { t: 25.0, on: at(20.75, 1.2), metres: 5.0, eyeline: 960 },
    { t: 29.0, on: at(20.75, 1.0), metres: 4.2, eyeline: 960 },
    { t: 32.25, on: at(20.75, 1.0), metres: 4.2, eyeline: 960 },
  ],
  third: [
    { t: 32.25, on: at(20.04, 1.08), metres: 1.0, eyeline: 820 },
    { t: 35.0, on: at(20.04, 1.08), metres: 1.0, eyeline: 820 },
    { t: 38.6, on: at(20.6, 1.85), metres: 4.6, eyeline: 960 },
    { t: 44.0, on: at(20.3, 1.45), metres: 3.6, eyeline: 960 },
    { t: 47.0, on: at(20.2, 0.92), metres: 2.4, eyeline: 960 },
    { t: 50.0, on: at(20.55, 1.45), metres: 3.8, eyeline: 960 },
    { t: 52.0, on: at(20.65, 1.77), metres: 4.6, eyeline: 960 },
    { t: 54.0, on: at(20.7, 3.0), metres: 8, eyeline: 960 },
  ],
};
const { cameraAt: camAt, shotsFor } = takes(SHOTS, PATHS, { breathe: 1, seed: 5 });
export const cameraAt = camAt;
const shots = shotsFor(drawWorld);

// ------------------------------------------------------------------ model sheet (the cast at one scale)
function modelSheet(c) {
  screen(c, 0, { warm: 0.4, frame: false });
  const ppm = 0.42 * upmOf(FATHER);
  const rows = [["nachiketa", BOY, ["attend", "namaste", "kneel"]], ["father", FATHER, ["cast", "command", "attend"]], ["yama", YAMA, ["bow", "bless", "laugh"]]];
  rows.forEach(([who, spec, poses], r) => {
    poses.forEach((p, i) => {
      const pose = { ...resolve(p), turn: who === "yama" ? -1 : 1 };
      drawPuppet(c, pose, spec, { x: 200 + i * 340, y: 560 + r * 600, sheetScale: ppm / upmOf(spec) });
    });
    plate(c, { nachiketa: "नचिकेता", father: "पिता", yama: "यम" }[who], 610 + r * 600, 1, { size: 44, id: "sheet_" + who });
  });
}

export const RIG = { boy, father, yama, light, fireAmount };

const film = createFilm({
  duration: SHOTS[SHOTS.length - 1].end, look, shots, modelSheet, cameraAt,
  post: { fadeIn: 0.3, fadeOut: 1.4 },
  fonts: ['400 64px "Tiro Devanagari Hindi"', '400 112px "Rozha One"'], fontSample: "नचिकेता यम पिता",
});
if (typeof window !== "undefined") film.mount();
