/**
 * बाल हनुमान: the child who leapt for the sun. Built on the scene kit in the paper look; the
 * film is data in 06_blocking.yaml. Code here only for what the blocking cannot say: the flight,
 * the fall, the father carrying his son, the gods coming down out of the sky, the thunderbolt in
 * Indra's hand and in flight, and the jaw it breaks.
 */
import * as CUES from "./cues.js";
import { stage } from "./engine/kit/stage.js";
import { m } from "./engine/world.js";
import { clamp01, lerp, smoother } from "./engine/core.js";
import { vajra, vajraShape } from "./engine/looks/paper/set.js";
import { PAPERS, css } from "./engine/looks/paper/look.js";

const C = CUES.TIMELINE.cues;
const { leap: LEAP, raise: RAISE, throw: THROW, hit: HIT, mountain_cut: MOUNT, land: LAND } = C;
const { lift: LIFT, revive_cut: REVIVE, indra_land: INDRA_LAND } = C;
const easeOut = (u) => 1 - (1 - u) * (1 - u);

// ---- the flight: a leap that gathers speed over its first 0.6 s, then slows as he nears the sun
const TOP = 13.0, Y_TOP = 10.5, U0 = 0.6 / (TOP - LEAP);
const flightY = (t) => {
  if (t <= LEAP) return 0;
  if (t >= TOP) return Y_TOP + 0.5 * smoother((t - TOP) / 3.5);
  const u = (t - LEAP) / (TOP - LEAP), v = (u < U0 ? (u * u) / (2 * U0) : u - U0 / 2) / (1 - U0 / 2);
  return Y_TOP * easeOut(v);
};
const flightX = (t) => lerp(2.3, 1.6, smoother((t - LEAP) / (TOP - LEAP))) - 0.1 * smoother((t - TOP) / 3.5);
// ---- struck: a little toss up, then he falls, tumbling, out of the bottom of the sky
const Y_HIT = flightY(HIT), X_HIT = flightX(HIT), G = 6.0;
const fallY = (t) => Y_HIT + 1.0 * (t - HIT) - 0.5 * G * (t - HIT) ** 2;
// ---- the mountain: he drops in from above the frame and lands on his back at LAND
const DROP = 3.0, LAND_X = 2.45;
const LIE_LIFT = m(0.14); // lying, his body rests on the ground, not through it
// carried in his father's arms: where his body lies across them (vayu's hands, metres)
const ARMS = { stand: [0.7, 1.15], kneel: [0.65, 0.72] };
const CAVE_LIE_X = 3.75;
// the jaw swells from the blow on
const swell = (t) => (t < HIT ? 0 : smoother((t - HIT) / 0.4));

stage(CUES, {
  actors: {
    hanuman: (t, s, rig) => {
      const pose = { ...s.pose, swell: swell(t) };
      if (t < MOUNT) {
        // the leap and flight; after the blow, the fall, turning over and over
        if (t < LEAP) return { ...s, pose };
        if (t < HIT) return { ...s, pose, x: m(flightX(t)), y: m(flightY(t)), air: true };
        return { ...s, pose: { ...pose, rot: pose.rot + 2.6 * (t - HIT) }, x: m(X_HIT - 0.15 * (t - HIT)), y: m(fallY(t)), air: true };
      }
      if (t < LAND) {
        // dropping onto the mountain, the last half-turn bringing him flat on his back
        const u = (t - MOUNT) / (LAND - MOUNT);
        return { ...s, pose: { ...pose, rot: lerp(-Math.PI / 2 - 1.4, -Math.PI / 2, smoother(u)) }, x: m(LAND_X), y: m(DROP * (1 - u * u)) + LIE_LIFT * u, air: true };
      }
      if (t < LIFT) return { ...s, pose, x: m(LAND_X), y: LIE_LIFT };
      if (t < REVIVE) {
        // in his father's arms: lying across them as the god rises, walks and kneels at the cave
        const v = rig.actor("vayu", t), k = smoother((t - LIFT) / 0.8), kneel = smoother((t - 25.1) / 0.6);
        const arm = [lerp(ARMS.stand[0], ARMS.kneel[0], kneel), lerp(ARMS.stand[1], ARMS.kneel[1], kneel)];
        const face = v.pose.turn ?? 1;
        const x = lerp(m(LAND_X), v.x + face * m(arm[0]), k), y = lerp(LIE_LIFT, m(arm[1]), k);
        return { ...s, pose, x, y, air: true };
      }
      // laid down at the cave mouth; when he wakes he rises from there
      return { ...s, pose, x: m(CAVE_LIE_X), y: s.pose.rot < -0.05 ? LIE_LIFT * clamp01(-s.pose.rot / (Math.PI / 2)) : 0 };
    },
    vayu: (t, s) => {
      // he comes down out of the sky to his son
      const k = smoother((t - 20.3) / (C.vayu_in - 20.3));
      return t < C.vayu_in ? { ...s, y: m(2.6) * (1 - k), air: true } : s;
    },
    indra: (t, s) => {
      // on his cloud in the sky; later he comes down to the cave from above
      if (t < MOUNT) return { ...s, y: m(14.32), air: true, prop: t > RAISE - 0.6 && t < THROW ? heldBolt : undefined };
      const k = smoother((t - 34.4) / (INDRA_LAND - 34.4));
      if (t < 34.4) return { ...s, x: m(2.4), alpha: 0 };
      return { ...s, x: m(2.4), y: m(3.5) * (1 - k), air: t < INDRA_LAND, alpha: Math.min(s.alpha, k * 4) };
    },
  },
  front(c, t, cam, rig) {
    // the thunderbolt in flight, from Indra's hand to the child's jaw
    if (t < THROW || t > HIT + 0.05) return;
    const a = rig.actor("indra", THROW), h = rig.actor("hanuman", HIT);
    const from = [a.x - m(0.55), -(a.y + m(1.75))], to = [h.x - m(0.2), -(h.y + m(0.85))];
    const u = clamp01((t - THROW) / (HIT - THROW)), e = u * u * (3 - 2 * u) * 0.4 + u * 0.6;
    const x = lerp(from[0], to[0], e), y = lerp(from[1], to[1], e) - Math.sin(Math.PI * e) * m(0.6);
    vajra(c, x, y, Math.atan2(to[1] - from[1], to[0] - from[0]) + u * 9, m(0.5), 0.6 + 0.4 * u);
  },
  over(c, t) {
    // the blow: a white flash, gone in a third of a second
    const f = t >= HIT && t < HIT + 0.35 ? 1 - (t - HIT) / 0.35 : 0;
    if (f <= 0) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = css(PAPERS.white, 0.85 * f * f); c.fillRect(0, 0, 1080, 1920); c.restore();
  },
}).mount();

/** The thunderbolt in Indra's raised hand: a prop at his front hand (local units). */
function heldBolt(P, j) {
  const [x, y] = j.armF.end;
  vajraShape(P, x + 20, y - 10, j.armF.a2 + Math.PI / 2, 150, 0.3);
}
