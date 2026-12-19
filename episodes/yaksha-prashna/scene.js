/**
 * यक्ष प्रश्न: the film is written as data in 06_blocking.yaml and drawn by the scene kit
 * (engine/kit/stage.js). The hooks here play the few things the blocking cannot say:
 *   - Arjuna carries his bow and Bhima his mace (the set library's bowProp and maceProp) while
 *     they stand, and again once they rise;
 *   - Nakula is up in the banyan, looking out for water, when the cranes call, and jumps down;
 *   - Dharma stands on one leg in the lake: a gold glow behind him and the water rippling round
 *     the foot he stands on.
 * Every time below is a time of 05_timeline.yaml (its cues and events).
 */
import * as CUES from "./cues.js";
import { stage } from "./engine/kit/stage.js";
import { bowProp, maceProp } from "./engine/look/set.js";
import { ramp, smoother, easeIn } from "./engine/core.js";

const BOW = bowProp(0), MACE = maceProp();
// the props are carried until each brother kneels to drink, and again once he has risen
const carried = (t, kneel, risen) => t < kneel || t > risen;

// Nakula in the banyan: up from the cut to the cranes (cranes_cut 17.0) until he jumps down,
// landing on the timeline's thud (nakula_jumps_down 20.45)
const PERCH = 2.4, UP = 17.0, JUMP = 20.0, LAND = 20.45;
// Dharma on one leg in the lake, from the flash (flash 137.8), 3 m back (his lane in the blocking):
// the glow and the ripples are drawn at his depth through rig.withDepth, so they sit where he stands
const DHARMA_X = 11.4, DHARMA_D = 3.0, FLASH = 137.8;

stage(CUES, {
  actors: {
    arjuna: (t, s) => (carried(t, 38.8, 132.2) ? { ...s, prop: BOW } : s),
    bhima: (t, s) => (carried(t, 42.0, 133.0) ? { ...s, prop: MACE } : s),
    nakula: (t, s, rig) => {
      if (t < UP || t >= LAND) return s;
      const k = t < JUMP ? 1 : 1 - easeIn(ramp(t, JUMP, LAND));
      return { ...s, y: (s.y ?? 0) + rig.m(PERCH) * k, air: true };
    },
  },
  behind(L, t, cam, rig) {
    // a gold glow rising behind the god as he stands in the water
    const a = smoother(ramp(t, FLASH - 0.2, FLASH + 1.4));
    if (a <= 0) return;
    rig.withDepth(L, DHARMA_D, () => {
      const x = rig.m(DHARMA_X), y = rig.ground - rig.m(1.3), r = rig.m(2.2);
      const g = L.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(242, 213, 138, ${0.55 * a})`);
      g.addColorStop(0.55, `rgba(214, 168, 72, ${0.22 * a})`);
      g.addColorStop(1, "rgba(214, 168, 72, 0)");
      L.fillStyle = g;
      L.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  },
  front(c, t, cam, rig) {
    // the lake round the foot he stands on: a band of water over the foot, rings spreading out
    const a = smoother(ramp(t, FLASH, FLASH + 0.8));
    if (a <= 0) return;
    const x = rig.m(DHARMA_X), y = rig.ground + rig.m(0.04);
    rig.withDepth(c, DHARMA_D, () => {
      c.fillStyle = `rgba(44, 110, 104, ${0.78 * a})`;
      c.beginPath(); c.ellipse(x, y, rig.m(0.42), rig.m(0.07), 0, 0, Math.PI * 2); c.fill();
      c.lineWidth = rig.m(0.012);
      for (let k = 0; k < 3; k++) {
        const age = ((t - FLASH) / 2.4 + k / 3) % 1;
        c.strokeStyle = `rgba(239, 227, 194, ${0.5 * a * (1 - age)})`;
        c.beginPath(); c.ellipse(x, y, rig.m(0.25 + 0.9 * age), rig.m(0.05 + 0.16 * age), 0, 0, Math.PI * 2); c.stroke();
      }
    });
  },
}).mount();
