/**
 * The toon look's kit for the stage (engine/kit/stage.js): a modern 2D cartoon for wordless
 * comedy. The surface is a soft sky gradient; the set and the cast are flat colour with one cel
 * shadow and a thick even outline; figures move on twos with no line boil, so poses snap and
 * hold the way a cartoon's do; a figure enters with a quick pop; the cartoon's own cuts are the
 * iris and the star pop. The kit contract is in engine/kit/stage.js.
 *
 * Blocking params: { sky (day, dusk, night, dawn, or [[t, name, fade s], ...]) }.
 * backdrop: { hills ([r, g, b] or a colour name), rise (screen px) }. ground: { rgb, path }.
 */
import { m, keyed } from "../../world.js";
import { upmOf } from "../../figure.js";
import { look, caption, plate, sky } from "./look.js";
import { drawToon, squashOf } from "./figures.js";
import { castOf as castFrom } from "./cast.js";
/** The cast library, for the look sheets (engine/sheets). */
export { ARCHETYPES } from "./cast.js";
import { house, well, garden, tree, palm, bush, fence, pot, chest, rocks, stone, pillar, throne, curtain, backdrop as hills, ground as earth } from "./set.js";

export { look, caption, plate, upmOf };

/** Its own cuts (look.js transitions): the iris closes on the action and opens on the next; a star pop. */
export const TRANSITIONS = { iris: 1.0, pop: 0.5 };
/** On twos, no boil: cartoon poses snap and hold. */
export const MOTION = { step: 2, boil: 0 };

export const castOf = (archetype, dress = {}) => castFrom(archetype, dress);

export const surface = (c, env) => sky(c, env);
export const layer = (c, fn) => fn(c);
/** A figure pops in: a few frames see-through, then solid. */
export const enter = (t, t0) => (t >= t0 ? 0 : Math.min(1, (t0 - t) / 0.25));
export const drawFigure = (c, pose, spec, o = {}) => drawToon(c, pose, spec, o);
// how a pose squashes the figure ([width, height] factors), for what is held in its hands
export { squashOf };

export const FONTS = ['700 64px "Sura"', '400 132px "Yatra One"'];

export const ground = (c, y, env) => earth(c, y, env);
export const backdrop = (c, env) => hills(c, env);

/** The set library, at world px from blocking fields (metres). half(p): half its width. */
export const SET = {
  // a house is 4 m deep and drawn at its front wall (front: metres in front of its centre)
  house: { half: (p) => m((p.w ?? 5) / 2 + 0.6), draw: house, front: () => 2, box: (p) => ({ w: p.w ?? 5, d: 4, h: p.h ?? 3.6 }) },
  // ropeTop: metres above its ground where a rope pulled by an actor's hands starts (the pulley)
  well: { half: (p) => m((p.w ?? 1.7) / 2 + 0.4), draw: well, box: (p) => ({ w: p.w ?? 1.7, d: p.w ?? 1.7, h: p.h ?? 0.9 }), ropeTop: (p) => (p.posts === false ? null : 1.98) },
  garden: { half: (p) => m((p.w ?? 4) / 2), draw: garden, box: (p) => ({ w: p.w ?? 4, d: 2, h: 0.4, solid: false }) },
  tree: { half: (p) => m((p.h ?? 6) * 0.45), draw: tree, box: (p) => ({ w: 0.6, d: 0.6, h: p.h ?? 6 }) },
  palm: { half: (p) => m((p.h ?? 8) * 0.4), draw: palm, box: (p) => ({ w: 0.4, d: 0.4, h: p.h ?? 8 }) },
  bush: { half: (p) => m((p.w ?? 1.4) / 2 + 0.3), draw: bush, box: (p) => ({ w: p.w ?? 1.4, d: (p.w ?? 1.4) * 0.8, h: p.h ?? 1.3 }) },
  // amounts: keyed shares that only hands change (what is taken from a heap or put in a chest);
  // holds: how many things make a whole share, so each thing a hand moves is one step of it
  // parts: keyed parts of a piece that only a hand moves (a lid)
  rocks: { half: (p) => m((p.w ?? 0.9) / 2), draw: rocks, amounts: ["left"], holds: (p) => p.holds ?? 9, box: (p, t) => ({ w: p.w ?? 0.9, d: 0.6, h: 0.35 * keyed(p.left, t, 1), solid: false }) },
  // one stone in the hand: held at its middle, so its grip is its radius
  stone: { half: (p) => m((p.r ?? 0.07) + 0.05), draw: stone, grip: (p) => (p.r ?? 0.07) * 0.8, box: (p, t) => ({ w: 2 * (p.r ?? 0.07), d: 2 * (p.r ?? 0.07), h: 1.6 * (p.r ?? 0.07), lift: keyed(p.lift, t, 0), solid: false }) },
  fence: { half: (p) => m((p.w ?? 4) / 2), draw: fence, box: (p) => ({ w: p.w ?? 4, d: 0.1, h: 1.0, solid: false }) },
  pot: { half: (p) => m((p.r ?? 0.25) + 0.1), draw: pot, box: (p) => ({ w: 2 * (p.r ?? 0.25), d: 2 * (p.r ?? 0.25), h: 2.4 * (p.r ?? 0.25) }) },
  chest: {
    half: (p) => m((p.w ?? 0.7) / 2 + 0.3), at: (p, t) => m(keyed(p.shift, t, 0)), draw: chest, amounts: ["fill"], holds: (p) => p.holds ?? 6, parts: ["open"],
    // grip: carried by its lower sides, the hands a third of the way up its body
    grip: (p) => (p.w ?? 0.7) * 0.62 * 0.72 * 0.33,
    // a chest in a well shows only what is above its rim: from the higher of its bottom and the
    // rim up to its top (all of it while it hangs above the rim)
    box: (p, t) => {
      const w = p.w ?? 0.7, rim = keyed(p.rim, t, 0), lift = keyed(p.lift, t, 0), lo = rim > 0.01 ? Math.max(lift, rim) : lift;
      return { w, d: w * 0.6, h: Math.max(0, lift + w * 0.62 - lo), lift: lo };
    },
  },
  pillar: { half: () => m(0.6), draw: pillar, box: (p) => ({ w: 0.6, d: 0.6, h: p.h ?? 4.5 }) },
  throne: { half: (p) => m((p.w ?? 1.4) * 0.8), draw: throne, box: (p) => ({ w: p.w ?? 1.4, d: 1, h: 1.9 }) },
  curtain: { half: (p) => m((p.w ?? 10) / 2), draw: curtain, box: (p) => ({ w: p.w ?? 10, d: 0.2, h: p.h ?? 4 }) },
};
