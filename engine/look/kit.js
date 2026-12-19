/**
 * The house look's kit for the stage (engine/kit/stage.js): Bommalata, painted jointed puppets
 * on a lamp-lit night stage. The surface is the night sky, its clouds and the amber glow of the
 * lamp behind the hills; on earth the backdrop is the vista (look/vista.js: mountains, forested
 * hills, a tree line on the far bank) and the ground a floor receding to it, with its lakes; at
 * sea, the waves under a haze on the horizon and drifting mist, and only the mountains, ridge or
 * bushes the blocking asks for (set.js hills); the air (look/air.js) is fog lying on the floor in
 * layers, shafts of glow, motes and dust; the set and the cast are opaque painted pieces with
 * one ink line; captions sit on gold-ruled plaques. The kit contract is in engine/kit/stage.js.
 *
 * Blocking fields read here:
 *   light.at  [x, y]: where the lamp is on the screen (the glow rises behind the hills at x)
 *   backdrop  { height (1: the mountains' scale, 0 none), ridge (the forested hills), bushes
 *               (the tree line and far bushes): on, off at sea }
 *   ground    { kind: earth | sea, dye, flow (sea: +1 waves roll right, -1 left), swell,
 *               pond (earth: [{ x0, x1 metres along, near, far the shores' depths }], lakes on the floor) }
 *   sky       [{ body: sun | moon, r, path }]
 *   air       { fog, dust, rays, motes }: 0 none, 1 the house air, 2 heavy (env.air)
 */
import { clamp01, smoother } from "../core.js";
import { m, registerSky, skyPath, horizonY } from "../world.js";
import { vista, floor, floorDetail, lake, shadow as floorShadow, foreground as front, clouds, wade, lakeAt, skylineAt } from "./vista.js";
import { fogVeils, dust, seaAir } from "./air.js";
import { upmOf } from "../figure.js";
import { look, caption, plate, stageSky, PAL } from "./look.js";
import { drawFigure } from "./figures.js";
import { castOf } from "./cast.js";
import { hills, skyline, sea, tree, hut, altar, gate, cow, fire, fort, pavilion, throne, sky, emblem, crane, deer, volley } from "./set.js";

export { look, caption, plate, upmOf, castOf, drawFigure };

/** Its own cuts (look.js transitions): the lamp is cupped and opened; a curtain sweeps across. */
export const TRANSITIONS = { lamp: 0.9, curtain: 0.8 };
/** Puppets move on ones: a puppeteer's hand is continuous. */
export const MOTION = { step: 1 };
export const FONTS = [
  '700 54px "Noto Sans Devanagari"',
  '800 54px "Noto Sans Devanagari"',
  '700 28px "Poppins"',
  '800 32px "Poppins"',
  '900 112px "Poppins"',
  '400 112px "Rozha One"',
];
/** The thumbnail's P1-R1 Hinglish upper-sky lockup: white + warm-gold stacked headline with dark contour, gold eyebrow pill and dark bordered sub-pill. */
export const POSTER = {
  fontFam: "Poppins",
  weight: 900,
  px: 112,
  lineGap: 20,
  gap: 28,
  eyebrowY: 294,
  fill: [255, 255, 255],
  gold: [252, 206, 84],
  stroke: [12, 10, 14],
  kicker: [246, 246, 252],
  eyebrowFill: [252, 206, 84],
  eyebrowText: [18, 16, 20],
  kickerFill: [12, 16, 30, 0.92],
  kickerBorder: [120, 178, 220],
  haloCol: [255, 198, 92],
};

/** The night sky and the lamp's glow, rising from the horizon (on earth the floor's, at sea the
 *  waterline), and its clouds; the model sheet's plain stage. */
export function surface(c, env) {
  if (env.sheet) return stageSky(c, 0, { lamp: [540], horizon: 1100, warm: 0.1, reach: 900 });
  const k = env.cam.zoom, atSea = env.ground?.kind === "sea";
  const horizon = atSea ? 960 + (env.groundY - env.cam.y) * k - 40 : 960 + (horizonY() - env.cam.y) * k;
  stageSky(c, env.t, { lamp: env.light.at, horizon, reach: 820 + 120 * Math.min(2, k), warm: env.light.warm, dim: env.light.dim });
  clouds(c, env, horizon);
}
/** A puppet coming on: lifted from the dark (soft and faint) for 0.4 s, then sharp. */
export const enter = (t, t0) => (t >= t0 ? 0 : smoother(clamp01((t0 - t) / 0.4)));

/** The sea's waves under the haze and mist, or the floor with its lakes and, near the front, its
 *  stones and weeds. */
export function ground(L, y, env) {
  const g = env.ground ?? {};
  if (g.kind === "sea") { sea(L, y, env, g); seaAir(L, y, env); return; }
  floor(L, env, g);
  for (const p of [].concat(g.pond ?? [])) lake(L, env, p);
  floorDetail(L, env, g);
}
/** A soft shadow on the floor under what stands on it; none on the sea (nothing to fall on at
 *  the waterline). */
export function shadow(L, x0, x1, y, air, env, alpha = 1) { if (env.ground?.kind !== "sea") floorShadow(L, x0, x1, y, air, env, alpha); }
/** The fog's layers for the stage's depth sort ([{ d, draw(c) }]); none at sea. */
export const veils = (env) => fogVeils(env);
export { wade, lakeAt, dust };
/** Nearest the eye, over the cast: tall grass at the front of the stage, fireflies at night. */
export function foreground(c, env) { if (env.ground?.kind !== "sea") front(c, env); }

/**
 * The far backdrop: sky bodies (far away, so fixed on the screen; they rise and set behind
 * the scenery and never fade), then the scenery that hides them: on earth the vista, at sea
 * whatever mountains, ridge and bushes the blocking asks for (set.js hills, none by default).
 */
export function backdrop(L, env) {
  if (env.ground?.kind !== "sea") return depthBackdrop(L, env);
  const { cam, t, groundY: ground, sky: bodies = [], backdrop: o = {} } = env;
  const k = cam.zoom, at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k];
  const groundY = 960 + (ground - cam.y) * k;
  const top = skyline(cam, k, o, true);
  for (const [i, b] of bodies.entries()) {
    const r = b.r ?? 80, p = skyPath(b.path, t, (sx) => groundY - top(sx) + r * 1.2);
    if (!p) continue;
    const [x, y] = at(p[0], p[1]);
    L.save();
    L.beginPath(); L.rect(cam.x - 1e5, ground - 1e5, 2e5, 1e5); L.clip(); // nothing of it below the ground
    sky(L, x, y, r / k, t, { moon: b.body === "moon" });
    L.restore();
    const shown = clamp01((groundY - top(p[0]) - p[1]) / (2 * r) + 0.5); // share of the disc above the backdrop
    if (shown > 0) registerSky(L, `${b.body}${i || ""}`, [x, y], r / k, { vis: +shown.toFixed(2) });
  }
  hills(L, env, at, groundY, k, o);
}

/** The backdrop on the floor: sky bodies above the floor's horizon (vis: the share of the disc
 *  above the vista's skyline; a "set" key sits just hidden behind it), then the vista. */
function depthBackdrop(L, env) {
  const { cam, t, sky: bodies = [], backdrop: o = {} } = env;
  if (bodies.length) {
    const k = cam.zoom, at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k], top = skylineAt(env), hy = horizonY();
    for (const [i, b] of bodies.entries()) {
      const r = b.r ?? 80, p = skyPath(b.path, t, (sx) => top(sx) + r * 1.2);
      if (!p) continue;
      const [x, y] = at(p[0], p[1]);
      L.save();
      L.beginPath(); L.rect(cam.x - 1e5, hy - 1e5, 2e5, 1e5); L.clip(); // nothing of it below the horizon
      sky(L, x, y, r / k, t, { moon: b.body === "moon" });
      L.restore();
      const shown = clamp01((top(p[0]) - p[1]) / (2 * r) + 0.5); // share of the disc above the vista
      if (shown > 0) registerSky(L, `${b.body}${i || ""}`, [x, y], r / k, { vis: +shown.toFixed(2) });
    }
  }
  vista(L, env, o);
}

/** fire: a number, or [[t, amount], ...] eased between. */
function fireAt(f, t) {
  if (!Array.isArray(f)) return f;
  let v = f[0][1];
  for (let i = 1; i < f.length; i++) { const [t0, a] = f[i - 1], [t1, b] = f[i]; if (t >= t0) v = a + (b - a) * clamp01((t - t0) / Math.max(1e-6, t1 - t0)); }
  return v;
}

/**
 * The set library. Each piece is drawn at world px (x, y on the ground) from its blocking
 * fields (metres). The blocking gate reads the kinds from this table. half(p): half its width
 * in world px, to skip pieces outside the frame; at(p, t): how far it has moved by t; foot(p):
 * half the width in metres of what it puts on the floor (read from its drawing in set.js), the
 * room a body must keep out of. A piece without foot takes no room: a pavilion frames the stage
 * and the cast stands between its posts.
 */
export const SET = {
  // the trunk: 42 of the tree's 800 units each side of the centre at the base
  tree: { half: (p) => m((p.h ?? 8) * 0.5), foot: (p) => 0.0525 * (p.h ?? 8), draw: (L, p, x, y, t) => tree(L, x, y, { ...p, h: p.h ?? 8, seed: p.seed ?? 3, sway: 0.012 * Math.sin(t * 0.7 + (p.seed ?? 3)), id: p.id ?? `tree${p.seed ?? 3}` }) },
  // the plinth: 170 of the hut's 334 units (ground to ridge) each side of the centre
  hut: { half: (p) => m((p.h ?? 3.6) * 0.66), foot: (p) => ((p.h ?? 3.6) * 170) / 334, draw: (L, p, x, y) => hut(L, x, y, { ...p, h: p.h ?? 3.6 }) },
  // the lower step: 1.25 times the half-width w / 2
  altar: { half: (p) => m(p.w ?? 1), foot: (p) => (p.w ?? 1) * 0.625, draw: (L, p, x, y, t) => altar(L, x, y, t, { h: p.h ?? 0.5, w: p.w ?? 1.0, s: p.flame ?? 2.6, fire: fireAt(p.fire ?? 1, t), seed: p.seed ?? 2 }) },
  // the pillars' outer edges and the back wall: 120 units of 0.01 m each side
  gate: { half: () => m(1.6), foot: () => 1.2, draw: (L, p, x, y) => gate(L, x, y, p) },
  // its legs, outer edges standing: 72 units of 1.3 / 150 m from the centre
  cow: { half: () => m(1.4), foot: () => (72 * 1.3) / 150, at: (p, t) => -m((p.speed ?? 1.22) * t), draw: (L, p, x, y, t) => cow(L, x, y, t, { seed: p.seed ?? 3, dye: p.dye, speed: p.speed, id: p.id }) },
  fort: { half: (p) => m((p.w ?? 6) / 2 + 0.6), draw: (L, p, x, y) => fort(L, x, y, p) },
  pavilion: { half: (p) => m((p.w ?? 4) / 2 + 0.8), draw: (L, p, x, y, t) => pavilion(L, x, y, t, p) },
  // the dais: 0.7 of the seat's width each side
  throne: { half: (p) => m((p.w ?? 1.1) * 0.7), foot: (p) => (p.w ?? 1.1) * 0.7, draw: (L, p, x, y) => throne(L, x, y, p) },
  emblem: { half: (p) => m(p.r ?? 0.15), draw: (L, p, x, y) => emblem(L, x, y, m(p.r ?? 0.15), p.emblem ?? "lotus") },
  flame: { half: () => m(0.6), draw: (L, p, x, y, t) => fire(L, x, y, p.size ?? 1.5, t, p.seed ?? 1) },
  /** a sarus crane in the shallows; calls: [[t0, t1], ...] when its bill opens; peck: [[t0, t1], ...] */
  crane: { half: () => m(0.8), draw: (L, p, x, y, t, E) => crane(L, x, y, t, { ...p, call: spans(p.calls, t, 9), peck: spans(p.peck, t, 1.5), dim: E?.light?.dim }) },
  /** a chital stag running from `from` (seconds) at `speed` m/s the way it faces; sticks: the fire-sticks in its antlers */
  deer: { half: () => m(1.2), at: (p, t) => (p.face ?? 1) * m((p.speed ?? 0) * Math.max(0, t - (p.from ?? 0))), draw: (L, p, x, y, t, E) => deer(L, x, y, t, { ...p, run: p.speed ? 1 : 0, dim: E?.light?.dim }) },
  /** a volley of arrows shot up into the sky from x, y (metres above the ground) at each of `times` */
  volley: { half: () => m(30), draw: (L, p, x, y, t) => volley(L, [x, y], t, p) },
};

/** 0..1: inside one of the spans [[t0, t1], ...], flickering open and shut at `rate` Hz (a bill
 *  calling) or held (rate under 2), each eased in and out over 0.15 s. */
function spans(list, t, rate) {
  for (const [a, b] of list ?? []) {
    if (t < a || t > b) continue;
    const e = Math.min(clamp01((t - a) / 0.15), clamp01((b - t) / 0.15));
    return rate >= 2 ? e * (0.5 + 0.5 * Math.sin((t - a) * rate * 2 * Math.PI - Math.PI / 2)) : smoother(e);
  }
  return 0;
}

/** The palette, for a film's own scene code to draw in the house colours. */
export { PAL };
