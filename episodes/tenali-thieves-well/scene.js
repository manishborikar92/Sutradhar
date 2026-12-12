/**
 * Tenali Rama and the Thieves (Silent Stories pilot), built on the scene kit: 06_blocking.yaml
 * places the cast, the set, every move and the camera; engine/kit/stage.js draws it in the toon
 * look. The code here plays only what no library move can:
 *   - Tenali and his wife go indoors after the chest goes in, and come out at dawn
 *   - the stones they carry to the chest, and the thieves' bucket and its pour on the garden
 *   - the bush the thieves hide behind, drawn in front of them, and the snoring window
 * Every time comes from cues.js (05_timeline.yaml), so picture and sound move together.
 */
import * as CUES from "./cues.js";
import { stage } from "./engine/kit/stage.js";
import { m } from "./engine/world.js";
import { MARKS, FIGURE_LINE } from "./engine/looks/toon/figures.js";
import { COL, LINE, shape, disc, line, setLine } from "./engine/looks/toon/look.js";

const cue = CUES.TIMELINE.cues;
const ev = (type, who) => CUES.TIMELINE.events.filter((e) => e.type === type && (!who || e.who === who)).map((e) => e.t);
const LAMP = cue.lamp, OUT = 38.6; // indoors from the lamp going out until the door opens at dawn
const indoors = (t, from) => t >= from && t < OUT;
const POURS = ev("pour", "thief2"); // each pour; the bucket is in the second thief's hand around it
const RAPS = ev("thud").filter((t) => t < 12); // the two stones landing in the chest

/** A wooden bucket in the hand, tipped by `tip` (0 upright .. 1 pouring); water falls when it pours. */
function bucket(c, j, tip) {
  const [hx, hy] = j.armF.end;
  // hung from the hand by its handle, swinging up to pour
  c.save(); c.translate(hx, hy); c.rotate(-tip * 1.9); c.translate(0, 64);
  shape(c, [[-48, -10], [48, -10], [38, 80], [-38, 80]], COL.wood, { smooth: false, size: 100 });
  line(c, [[-48, 16], [48, 16]], 6, { rgb: [120, 80, 44] });
  line(c, [[-48, -10], [0, -64], [48, -10]], 6);
  if (tip < 0.4) shape(c, [[-40, -4], [40, -4], [40, 8], [-40, 8]], COL.water, { smooth: false, size: 80, shadow: 0, line: 0 });
  c.restore();
  if (tip > 0.6) {
    // the water: a fat cartoon stream from the lip to the ground, splashing at the foot
    const x0 = hx + 70, y0 = hy - 10;
    shape(c, [[x0, y0], [x0 + 70, y0 + 40], [x0 + 110, -20], [x0 + 40, -20]], COL.water, { size: 120, shadow: 0, line: 6 });
    for (let i = 0; i < 4; i++) disc(c, x0 + 40 + i * 30, -10 - (i % 2) * 24, 14, COL.water, { shadow: 0, line: 5 });
  }
}

/** A grey stone in the hand. */
const stone = (c, j) => disc(c, j.armF.end[0] + 10, j.armF.end[1] - 10, 34, COL.stone);

const pourTip = (t) => {
  for (const p of POURS) {
    if (t >= p - 0.85 && t < p + 0.95) {
      const u = (t - (p - 0.15)) / 0.15, d = (p + 0.5 - t) / 0.15;
      return { held: true, tip: Math.max(0, Math.min(1, u, d)) };
    }
  }
  return { held: false, tip: 0 };
};

stage(CUES, {
  actors: {
    tenali: (t, s) => {
      if (t < 8.6 || indoors(t, LAMP)) return t < 8.6 ? s : { ...s, alpha: 0 };
      if (t >= 10.1 && t < RAPS[0]) return { ...s, prop: stone };
      return s;
    },
    wife: (t, s) => {
      if (t < 8.75 || indoors(t, LAMP - 0.2)) return { ...s, alpha: 0 };
      if (t >= 10.1 && t < RAPS[1]) return { ...s, prop: stone };
      return s;
    },
    thief2: (t, s) => {
      const p = pourTip(t);
      return p.held ? { ...s, prop: (c, j) => bucket(c, j, p.tip) } : s;
    },
  },
  behind(L, t) {
    // a little heap of stones by the door, for the chest
    if (t < 12.4) for (const [dx, dy, r] of [[0, 0, 0.12], [0.2, 0.02, 0.1], [0.1, -0.12, 0.09], [-0.18, 0.02, 0.09]]) disc(L, m(-1.6 + dx), -m(r) + m(dy), m(r), COL.stone);
  },
  front(c, t, cam, rig) {
    // the bush the thieves hide behind, in front of them until they leave it (then it is a set piece)
    if (t < 21.2) rig.look.SET.bush.draw(c, { w: 1.9, seed: 7 }, m(2.75), rig.ground, t, rig.env(t, cam));
    // the house snores after the lamp goes out, until first light
    if (t > LAMP + 0.8 && t < 33) {
      const s = 1.5;
      c.save(); c.translate(m(-2.1), -m(1.7)); c.scale(s, s); setLine(FIGURE_LINE / s);
      MARKS.zzz(c, t);
      c.restore(); setLine(7);
    }
  },
}).mount();
