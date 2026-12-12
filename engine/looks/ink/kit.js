/**
 * The ink look's kit for the stage (engine/kit/stage.js): a Kalighat pat, brush and wash on
 * handmade paper. The surface is the sheet; the set and the cast are painted onto it and
 * multiplied, so the paper shows through; the line boils from drawing to drawing (on twos); an
 * entrance is paint going on wet; the far backdrop is a pale band of trees; words are brushed
 * onto a torn strip of paper, left to right. The kit contract is in engine/kit/stage.js.
 *
 * Blocking params: { paper } (the sheet's colour). backdrop: { rgb, rise } (the far trees).
 * ground: { rgb } (the earth's wash). light: dim lays a grey wash over the sheet, warm yellows it.
 */
import { m, registerSky, skyPath, discShown } from "../../world.js";
import { smoother } from "../../core.js";
import { upmOf } from "../../figure.js";
import { look, caption, plate, paper, painted, setBoil, brush, wash, PAINT, paint } from "./look.js";
import { drawInk } from "./figures.js";
import { castOf as castFrom } from "./cast.js";
import { bund, field, hut, tree, plantain, reeds, horizon } from "./set.js";

export { look, caption, plate, upmOf };

/** Its own cuts (look.js transitions): an ink drop spreads and opens, a wet wash is drawn down. */
export const TRANSITIONS = { bleed: 1.0, wash: 0.9 };
/** Drawn on twos, and each drawing's line boils a little: the hand redraws every one. */
export const MOTION = { step: 2, boil: 1.8 };

export const castOf = (archetype, dress = {}) => castFrom(archetype, dress);

export function surface(c, env) {
  setBoil(env.drawing ?? 0, MOTION.boil);
  paper(c, env);
}
/** The set is painted onto the sheet (multiplied). */
export const layer = (c, fn, env) => { setBoil(env?.drawing ?? 0, MOTION.boil); painted(c, fn); };
/** A figure goes on wet: soft and faint, then dry and sharp. */
export const enter = (t, t0) => (t >= t0 ? 0 : smoother((t0 - t) / 0.7));
export const drawFigure = (c, pose, spec, o = {}) => drawInk(c, pose, spec, o);

export const FONTS = ['700 66px "Kalam"', '700 120px "Amita"'];

/** The earth: a brushed wash below the ground line with a few strokes of texture. */
export function ground(P, y, env) {
  const v = env.view, rgb = paint(env.ground?.rgb) ?? [214, 190, 150];
  const x0 = Math.floor(v[0] / 120) * 120 - 120, x1 = Math.ceil(v[2] / 120) * 120 + 120;
  wash(P, [[x0, y], [x1, y], [x1, y + m(3)], [x0, y + m(3)]], rgb, { band: 0, line: 0, smooth: false, alpha: 0.7 });
  brush(P, [[x0, y + 2], [x1, y + 2]], 5, { seed: 7, taper: 0.01, alpha: 0.8, smooth: false });
  for (let x = x0; x < x1; x += 120) brush(P, [[x + 20, y + 40 + (x % 360) * 0.1], [x + 70, y + 36 + (x % 360) * 0.1]], 3, { seed: x, alpha: 0.35 });
}

/**
 * The set library, drawn in the paint layer at world px from blocking fields (metres).
 * half(p): half its width in world px, to skip pieces outside the frame.
 */
export const SET = {
  bund: { half: (p) => m((p.w ?? 12) / 2 + 4), draw: (P, p, x, y, t) => bund(P, p, x, y, t) },
  field: { half: (p) => m((p.w ?? 10) / 2), draw: (P, p, x, y, t) => field(P, p, x, y, t) },
  hut: { half: (p) => m((p.h ?? 3.4) * 0.8), draw: (P, p, x, y, t) => hut(P, p, x, y, t) },
  tree: { half: (p) => m((p.h ?? 7) * 0.5), draw: (P, p, x, y, t) => tree(P, p, x, y, t) },
  plantain: { half: (p) => m((p.h ?? 3) * 0.7), draw: (P, p, x, y, t) => plantain(P, p, x, y, t) },
  reeds: { half: (p) => m((p.w ?? 1) / 2 + 0.5), draw: (P, p, x, y, t) => reeds(P, p, x, y, t) },
};

/** The far backdrop, fixed on the screen: sky bodies (a vermilion sun) and the far trees. */
export function backdrop(P, env) {
  const { cam, t, groundY: g, sky: bodies = [] } = env;
  const k = cam.zoom, at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k];
  const groundY = 960 + (g - cam.y) * k;
  for (const [i, b] of bodies.entries()) {
    const hide = groundY - (env.backdrop?.rise ?? 90) * 0.5; // the far trees it sets behind
    const r = b.r ?? 70, p = skyPath(b.path, t, () => hide + r);
    if (!p) continue;
    const [x, y] = at(p[0], p[1]);
    P.save(); P.beginPath(); P.rect(cam.x - 1e5, g - 1e5, 2e5, 1e5); P.clip();
    P.beginPath(); P.arc(x, y, r / k, 0, 7); P.fillStyle = `rgb(${PAINT.vermilion})`; P.fill();
    P.restore();
    registerSky(P, `${b.body}${i || ""}`, [x, y], r / k, { vis: discShown(p[0], p[1], r, hide) });
  }
  horizon(P, env, at, groundY, k);
}
