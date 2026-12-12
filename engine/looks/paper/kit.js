/**
 * The paper look's kit for the stage (engine/kit/stage.js): Sanjhi cut paper in a paper
 * theatre. The surface is a coloured backing sheet; every piece of the set, the far hills and
 * each figure is its own cut paper standing off the one behind it, so each throws a shadow and
 * the camera's moves open the layers apart; the figures are jointed with brass pins and move
 * on ones; the wind makes the paper flutter; words are on a pinked paper banner that slides in.
 * The kit contract is in engine/kit/stage.js.
 *
 * Blocking params: { sky (the sheet's paper, or [[t, paper], ...]), wind (keyed 0..1) }.
 * backdrop: { hills: [paper, ...] far to near, rise }. ground: { rgb, grass }.
 */
import { smoother } from "../../core.js";
import { m } from "../../world.js";
import { upmOf } from "../../figure.js";
import { look, caption, plate, sheet } from "./look.js";
import { drawPaper } from "./figures.js";
import { castOf as castFrom } from "./cast.js";
import { crag, cave, cloud, cloudAt, tree, birds, lotus, backdrop as hills, ground as earth } from "./set.js";

export { look, caption, plate, upmOf };

/** Its own cuts (look.js transitions): the picture folds away like a card; a new sheet slides over. */
export const TRANSITIONS = { fold: 0.9, slide: 0.8 };
/** On ones: a paper puppet's joints turn smoothly on their pins. */
export const MOTION = { step: 1, boil: 0 };

export const castOf = (archetype, dress = {}) => castFrom(archetype, dress);

export const surface = (c, env) => sheet(c, env);
/** Each set piece lays itself down as its own paper (look.js piece), so the layer is the context. */
export const layer = (c, fn) => fn(c);
/** A figure is lowered into the theatre: it stands higher off the sheet, then settles. */
export const enter = (t, t0) => (t >= t0 ? 0 : smoother((t0 - t) / 0.5));
export const drawFigure = (c, pose, spec, o = {}) => drawPaper(c, pose, spec, o);

export const FONTS = ['400 64px "Yatra One"', '400 150px "Yatra One"'];

export const ground = (c, y, env) => earth(c, y, env);
export const backdrop = (c, env) => hills(c, env);

/** The set library, at world px from blocking fields (metres). half(p): half its width. */
export const SET = {
  crag: { half: (p) => m((p.w ?? 6) / 2), draw: crag },
  cave: { half: (p) => m((p.w ?? 5) * 0.8), draw: cave },
  cloud: { half: (p) => m((p.w ?? 3) / 2 + 0.5), draw: cloud, at: cloudAt },
  tree: { half: (p) => m((p.h ?? 6) * 0.4), draw: tree },
  birds: { half: (p) => m((p.w ?? 4) / 2 + 6), draw: birds },
  lotus: { half: (p) => m((p.r ?? 1.2) + 0.2), draw: lotus },
};
