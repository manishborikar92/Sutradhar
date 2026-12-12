/**
 * Tenali Rama and the Thieves, made again from its story: 06_blocking.yaml places the cast, the
 * set with its depth, every move and the camera; engine/kit/stage.js draws it in the toon look.
 * The code here plays only what no library move can:
 *   - Tenali and his wife indoors (out of everyone's sight) until they come out at the back of
 *     the house for the filling, and in again from the lamp going out until dawn
 *   - the second thief's bucket tipping as it is poured on the garden
 *   - the snores over the dark window
 * Every time comes from cues.js (05_timeline.yaml), so picture and sound move together.
 */
import * as CUES from "./cues.js";
import { stage } from "./engine/kit/stage.js";
import { m } from "./engine/world.js";
import { MARKS, FIGURE_LINE } from "./engine/looks/toon/figures.js";
import { COL, shape, disc, line, setLine } from "./engine/looks/toon/look.js";

const cue = CUES.TIMELINE.cues;
const ev = (type, who) => CUES.TIMELINE.events.filter((e) => e.type === type && (!who || e.who === who)).map((e) => e.t);

// when each of them is indoors: [from, to) with a quick fade at the door
const AWAY = {
  tenali: [[-1, 5.85], [9.3, 10.2], [22.25, 39.5]],
  wife: [[-1, 10.55], [22.65, 40.05]],
};
const FADE = 0.15;
function presence(n, t) {
  for (const [a, b] of AWAY[n]) {
    if (t >= a && t < b) return 0;
    if (t >= b && t < b + FADE) return (t - b) / FADE;
    if (t >= a - FADE && t < a) return (a - t) / FADE;
  }
  return 1;
}

const POURS = ev("pour", "thief2");

/** The bucket tipped by `tip` (0 upright .. 1 pouring) as it is emptied; water falls when it pours. */
function bucket(c, j, tip) {
  const [hx, hy] = j.armF.end;
  c.save(); c.translate(hx, hy); c.rotate(-tip * 1.9); c.translate(0, 64);
  shape(c, [[-48, -10], [48, -10], [38, 80], [-38, 80]], COL.wood, { smooth: false, size: 100 });
  line(c, [[-48, 16], [48, 16]], 6, { rgb: [120, 80, 44] });
  line(c, [[-48, -10], [0, -64], [48, -10]], 6);
  if (tip < 0.4) shape(c, [[-40, -4], [40, -4], [40, 8], [-40, 8]], COL.water, { smooth: false, size: 80, shadow: 0, line: 0 });
  c.restore();
  if (tip > 0.6) {
    const x0 = hx + 70, y0 = hy - 10;
    shape(c, [[x0, y0], [x0 + 70, y0 + 40], [x0 + 110, -20], [x0 + 40, -20]], COL.water, { size: 120, shadow: 0, line: 6 });
    for (let i = 0; i < 4; i++) disc(c, x0 + 40 + i * 30, -10 - (i % 2) * 24, 14, COL.water, { shadow: 0, line: 5 });
  }
}
/** The tip of the bucket in the pour, or null away from one (the bucket is then carried as held). */
const pourTip = (t) => {
  for (const p of POURS) {
    if (t >= p - 0.3 && t < p + 0.6) {
      const u = (t - (p - 0.15)) / 0.15, d = (p + 0.5 - t) / 0.15;
      return Math.max(0, Math.min(1, u, d));
    }
  }
  return null;
};

stage(CUES, {
  actors: {
    tenali: (t, s) => {
      const a = presence("tenali", t);
      return a < 1 ? { ...s, alpha: a } : s;
    },
    wife: (t, s) => {
      const a = presence("wife", t);
      return a < 1 ? { ...s, alpha: a } : s;
    },
    thief2: (t, s) => {
      const tip = pourTip(t);
      return tip == null ? s : { ...s, pose: { ...s.pose, holds: "" }, prop: (c, j) => bucket(c, j, tip) };
    },
  },
  front(c, t, cam, rig) {
    // the house snores over its dark window from soon after the lamp goes out until first light
    if (t > cue.lampout + 0.8 && t < 33.5) {
      rig.atDepth(c, 3.0, cam, () => {
        const s = 1.5;
        c.save(); c.translate(m(2.9), rig.ground - m(2.6)); c.scale(s, s); setLine(FIGURE_LINE / s);
        MARKS.zzz(c, t);
        c.restore(); setLine(7);
      });
    }
  },
}).mount();
