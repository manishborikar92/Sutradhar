/**
 * The scroll look's kit for the stage (engine/kit/stage.js): a Rajasthani phad, the painted
 * cloth a bhopa unrolls and sings from by lamplight. The surface is the cloth; the set and the
 * cast are painted on it in flat colour and black line; figures are drawn on threes, held like
 * painted poses; an entrance is the paint going on; the bhopa's lamp lights the part being
 * told and the scroll's own borders run along the top and bottom of the frame; words are in a
 * painted cartouche that opens from the middle. The kit contract is in engine/kit/stage.js.
 *
 * Blocking params: { cloth (colour or [[t, colour], ...]), lamp ([[t, x, y], ...] metres: where
 * the lamp is held), dark (0..1, keyed: how dark the unlit cloth goes) }.
 * backdrop: { flowers }. ground: { rgb, kind ("sea": the painted sea instead of the green band) }.
 */
import { smoother } from "../../core.js";
import { m } from "../../world.js";
import { upmOf } from "../../figure.js";
import { look, caption, plate, cloth, lamp, edges } from "./look.js";
import { drawPhad } from "./figures.js";
import { castOf as castFrom } from "./cast.js";
import { pavilion, throne, balance, tree, divider, mountain, fort, backdrop as flowers, ground as earth } from "./set.js";

export { look, caption, plate, upmOf };

/** Its own cuts (look.js transitions): the cloth rolls up onto its rod; the scroll is drawn
 *  along to the next panel past a painted border. */
export const TRANSITIONS = { unroll: 1.0, panel: 0.9 };
/** On threes: each drawing is held like a painted pose, no line boil (a phad's line is sure). */
export const MOTION = { step: 3, boil: 0 };

export const castOf = (archetype, dress = {}) => castFrom(archetype, dress);

export const surface = (c, env) => cloth(c, env);
/** The set is painted straight onto the cloth. */
export const layer = (c, fn) => fn(c);
/** A figure is painted in: faint, then full colour. */
export const enter = (t, t0) => (t >= t0 ? 0 : smoother((t0 - t) / 0.6));
export const drawFigure = (c, pose, spec, o = {}) => drawPhad(c, pose, spec, o);
/** Over the picture: the lamp's pool of light, then the scroll's painted edges. */
export function over(c, env) {
  lamp(c, env);
  edges(c);
}

export const FONTS = ['700 62px "Sura"', '700 140px "Sura"'];

export const ground = (c, y, env) => earth(c, y, env);
export const backdrop = (c, env) => flowers(c, env);

/** The set library, at world px from blocking fields (metres). half(p): half its width. */
export const SET = {
  pavilion: { half: (p) => m((p.w ?? 3.2) / 2 + 0.3), draw: pavilion },
  throne: { half: (p) => m((p.w ?? 1.1) / 2 + 0.3), draw: throne },
  balance: { half: (p) => m((p.half ?? 0.95) + 0.6), draw: balance },
  tree: { half: (p) => m((p.h ?? 5.5) * 0.35), draw: tree },
  divider: { half: () => m(0.3), draw: divider },
  mountain: { half: (p) => m((p.w ?? 5) / 2 + 0.6), draw: mountain },
  fort: { half: (p) => m((p.w ?? 6) / 2 + 0.6), draw: fort },
};
