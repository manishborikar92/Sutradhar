/**
 * राजा शिबि: the king, the pigeon and the hawk. Built on the scene kit in the scroll look; the
 * film is data in 06_blocking.yaml. Code here only for what the blocking cannot say: the birds
 * (the chase, the pigeon in the king's lap and in the pan, the hawk watching from the post), the
 * pieces laid in the pan, the king climbing into it, the birds becoming gods, the golden marks.
 */
import * as CUES from "./cues.js";
import { stage, heldTime } from "./engine/kit/stage.js";
import { m } from "./engine/world.js";
import { clamp01, lerp, smoother } from "./engine/core.js";
import { pigeon, hawk, piece, panAt } from "./engine/looks/scroll/set.js";
import { COLORS, css } from "./engine/looks/scroll/look.js";

const C = CUES.TIMELINE.cues;
const { lap: LAP, hawk_land: LAND, scale_cut: SCALE, climb: CLIMB, in_pan: IN_PAN, reveal_cut: REVEAL, flash: FLASH } = C;
const BAL = CUES.BLOCKING.set.find((p) => p.kind === "balance");
const STEP = 3; // the scroll's figures move on threes; the birds keep the same beat
const held = (t) => heldTime(t, STEP);

// where the pigeon sits in the seated king's lap, from his hip (metres, along his facing)
const LAP_AT = [0.34, 0.58];
const PIGEON_FEET = 60 * (m(0.34) / 200), HAWK_FEET = 80 * (m(0.55) / 260);
// the king's three places: on the throne, beside the scale, kneeling before the gods
const X = { court: 0.08, scale: 3.0, reveal: 2.8 };
// the pieces of flesh laid in the right pan: when, and where in the pan (px from its middle)
const PIECES = [[C.first, -34], [C.second, 30], [C.third, -2, -18]];

const bez = (a, b, c, u) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;
const flapAt = (t, rate) => 0.5 + 0.5 * Math.sin(t * rate * Math.PI * 2);

/** A bird facing dir (+1 right, -1 left) with its feet at world (x, y). */
function bird(c, draw, feet, x, y, dir, flap, t, s = 1) {
  c.save();
  if (dir < 0) { c.translate(x, 0); c.scale(-1, 1); c.translate(-x, 0); }
  draw(c, x, y - feet * s, s, flap, t);
  c.restore();
}

function lapPoint(rig, t) {
  const k = rig.actor("shibi", t), dir = k.pose.turn ?? 1;
  return [k.x + dir * m(LAP_AT[0]), -(k.y ?? 0) - m(LAP_AT[1])];
}

stage(CUES, {
  actors: {
    shibi: (t, s) => {
      const pose = { ...s.pose, marks: smoother((t - (C.marks + 0.2)) / 1.4) };
      if (t < SCALE) return { ...s, pose, x: m(X.court) };
      if (t >= REVEAL) return { ...s, pose, x: m(X.reveal) };
      if (t < CLIMB) return { ...s, pose, x: m(X.scale) };
      // the climb: a step up from the ground into the right pan, then kneeling there as it moves
      const [px, py] = panAt(BAL, t, 1), u = smoother((t - CLIMB) / (IN_PAN - CLIMB));
      const x = lerp(m(X.scale), px + m(0.1), u), y = lerp(0, -py, u) + Math.sin(Math.PI * u) * m(0.2);
      return { ...s, pose, x, y, air: u > 0 };
    },
  },
  front(c, tt, cam, rig) {
    const t = held(tt);
    if (t < SCALE) {
      // the chase: the pigeon dives for the king's lap with the hawk at its tail
      const [lx, ly] = lapPoint(rig, Math.min(t, LAP));
      if (t < LAP) {
        const u = clamp01(t / LAP);
        bird(c, pigeon, PIGEON_FEET, bez(m(3.1), m(2.0), lx, u), bez(-m(2.7), -m(2.6), ly, u), -1, flapAt(t, 4.2), t, 1.05);
      } else {
        const [x, y] = lapPoint(rig, t), stir = t > C.demand && t < C.demand + 0.6 ? flapAt(t, 5) : 0;
        bird(c, pigeon, PIGEON_FEET, x, y, -1, stir * 0.6, t);
      }
      // the hawk: behind the pigeon, then it wheels and lands before the throne
      if (t < LAND) {
        const u = clamp01(t / LAND), a = smoother(u);
        const x = bez(m(3.9), m(1.0), m(1.55), a), y = bez(-m(3.3), -m(2.1), 0, a);
        bird(c, hawk, HAWK_FEET, x, y, -1, flapAt(t, 3.2) * (1 - smoother((t - LAND + 0.5) / 0.5)), t);
      } else {
        const cry = [C.demand, C.price].some((a) => t > a && t < a + 0.5);
        bird(c, hawk, HAWK_FEET, m(1.55), 0, -1, cry ? 0.7 : 0, t);
      }
      return;
    }
    if (t < REVEAL) {
      // the scale: the pigeon in the left pan, the hawk watching from the top of the post
      const [lx, ly] = panAt(BAL, t, -1), [rx, ry] = panAt(BAL, t, 1);
      bird(c, pigeon, PIGEON_FEET, lx + m(0.04), ly, 1, 0, t);
      bird(c, hawk, HAWK_FEET, m(BAL.x), -m(BAL.h) - 70, 1, 0, t, 0.9);
      for (const [at, dx, dy = 0] of PIECES) if (t >= at) piece(c, rx + dx, ry + dy - 6, 1.1);
      return;
    }
    // the gods: the hawk and the pigeon before the king, gone in the flash
    const fade = 1 - clamp01((t - FLASH) / 0.35);
    if (fade <= 0) return;
    c.save(); c.globalAlpha = fade;
    bird(c, hawk, HAWK_FEET, m(0.9), 0, 1, 0, t);
    bird(c, pigeon, PIGEON_FEET, m(1.8), 0, 1, 0, t);
    c.restore();
  },
  over(c, t) {
    // the gods step out of the birds: a burst of gold light, gone in half a second
    const f = t >= FLASH && t < FLASH + 0.5 ? 1 - (t - FLASH) / 0.5 : 0;
    if (f <= 0) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createRadialGradient(540, 1000, 40, 540, 1000, 1100);
    g.addColorStop(0, css(COLORS.white, 0.95 * f)); g.addColorStop(0.4, css(COLORS.gold, 0.7 * f)); g.addColorStop(1, css(COLORS.gold, 0));
    c.fillStyle = g; c.fillRect(0, 0, 1080, 1920); c.restore();
  },
}).mount();
