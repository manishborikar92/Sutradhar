/**
 * The tholu look's kit for the stage (engine/kit/stage.js): leather shadow puppets pressed on a
 * lamp-lit cloth. The surface is the cloth and its lamp, the set and the cast are dyed hides
 * multiplied onto it, an entrance presses a hide onto the cloth from the lamp, the far backdrop
 * is a pale hide of hills, captions are carved into leather plates. The kit contract is in
 * engine/kit/stage.js.
 *
 * Blocking params: none. backdrop: { dye, base, roll, ridge } (the far hills).
 * ground: { dye }. light.at: the lamp's point on the screen.
 */
import { clamp01 } from "../../core.js";
import { m, registerSky, skyPath } from "../../world.js";
import { DYE, look, caption, plate, screen, leather, pressOn } from "./look.js";
import { drawPuppet } from "./puppets.js";
import { upmOf } from "../../figure.js";
import { castOf as castFrom } from "./cast.js";
import { tree, groundStrip, sun, hut, emblem, flame, farHills, hillHeight } from "./scenery.js";
import { cow, altar, gate } from "./props.js";

export { look, caption, plate, upmOf };

/** Its own cuts (look.js transitions): the puppeteer cups the lamp, a panel slides behind the cloth. */
export const TRANSITIONS = { lamp: 0.9, cloth: 0.8 };
/** Hides move on ones: a puppeteer's hand is continuous. */
export const MOTION = { step: 1 };

export const castOf = (archetype, dress = {}) => castFrom(archetype, dress);

/** The cloth, lit by the lamp; the hot spot widens as the camera comes close. */
export function surface(c, env) {
  if (env.sheet) return screen(c, 0, { warm: 0.4, frame: false });
  const zoomLight = Math.min(1.9, Math.max(0.95, 0.85 + 0.35 * env.cam.zoom));
  screen(c, env.t, { lamp: env.light.at, reach: 1250 * zoomLight, warm: env.light.warm, dim: env.light.dim });
}
/** The set is one hide layer multiplied onto the cloth. */
export const layer = (c, fn) => leather(c, fn);
/** A hide pressed onto the cloth from the lamp. */
export const enter = (t, t0) => pressOn(t, t0, 0.4);
export function ground(L, y, env) {
  groundStrip(L, y, env.t, { view: env.view, dye: env.ground.dye ? dye(env.ground.dye) : undefined });
}
export const drawFigure = (c, pose, spec, o = {}) => drawPuppet(c, pose, spec, { ...o, lamp: o.env?.light?.at });

export const FONTS = ['400 64px "Tiro Devanagari Hindi"', '400 112px "Rozha One"'];

/** A dye by name ("lac") or an [r, g, b]; anything else passes through. */
export const dye = (v) => (typeof v === "string" && DYE[v] ? DYE[v] : Array.isArray(v) && typeof v[0] === "string" ? v.map(dye) : v);
const dyed = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k.toLowerCase().includes("dye") || k === "dye" ? dye(v) : v]));

/**
 * The set library. Each piece is drawn in the leather layer L at world px (x, y on the ground)
 * from its blocking fields (metres). The blocking gate reads the kinds from this table.
 * half(p): half its width in world px, to skip pieces outside the frame.
 */
export const SET = {
  tree: { half: (p) => m((p.h ?? 8) * 0.5), draw: (L, p, x, y, t) => tree(L, x, y, { ...dyed(p), h: p.h ?? 8, seed: p.seed ?? 3, sway: 0.012 * Math.sin(t * 0.7 + (p.seed ?? 3)), id: p.id ?? `tree${p.seed ?? 3}` }) },
  hut: { half: () => m(2.5), draw: (L, p, x, y) => hut(L, x, y, { h: p.h ?? 3.9, id: p.id }) },
  altar: { half: (p) => m(p.w ?? 1), draw: (L, p, x, y, t) => altar(L, x, t, { h: p.h ?? 0.5, w: p.w ?? 1.0, s: p.flame ?? 2.6, fire: fireAt(p.fire ?? 1, t), seed: p.seed ?? 2, y }) },
  gate: { half: () => m(1.2), draw: (L, p, x, y) => gate(L, x, { y, id: p.id }) },
  cow: { half: () => m(1.4), at: (p, t) => -m((p.speed ?? 1.22) * t), draw: (L, p, x, y, t) => cow(L, x, t, { seed: p.seed ?? 3, dye: dye(p.dye ?? [196, 172, 140]), speed: p.speed, y, id: p.id }) },
  emblem: { half: (p) => m(p.r ?? 0.15), draw: (L, p, x, y) => emblem(L, x, y, m(p.r ?? 0.15), p.emblem ?? "lotus") },
  flame: { half: () => m(0.6), draw: (L, p, x, y, t) => flame(L, x, y, p.size ?? 1.5, t, p.seed ?? 1) },
};
/** fire: a number, or [[t, amount], ...] eased between. */
function fireAt(f, t) {
  if (!Array.isArray(f)) return f;
  let v = f[0][1];
  for (let i = 1; i < f.length; i++) { const [t0, a] = f[i - 1], [t1, b] = f[i]; if (t >= t0) v = a + (b - a) * clamp01((t - t0) / Math.max(1e-6, t1 - t0)); }
  return v;
}

/**
 * The far backdrop, in the leather layer: sky bodies (far away, so fixed on the screen; they rise
 * and set behind the hills, never fade) and then the hills that hide them.
 * env.sky: [{ body: "sun" | "moon", r (screen px), path: [{ t, x, y | "set" }] }]; env.backdrop: the hills.
 */
export function backdrop(L, env) {
  const { cam, t, groundY: ground, sky: bodies = [], backdrop: hills = {} } = env;
  const k = cam.zoom, at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k];
  const groundY = 960 + (ground - cam.y) * k; // the horizon on the screen
  const hl = dyed(hills), top = (sx) => groundY - hillHeight(sx, hl);
  for (const [i, b] of bodies.entries()) {
    const r = b.r ?? 80, p = skyPath(b.path, t, (sx) => top(sx) + r * 1.2);
    if (!p) continue;
    const [x, y] = at(p[0], p[1]);
    L.save();
    L.beginPath(); L.rect(cam.x - 1e5, ground - 1e5, 2e5, 1e5); L.clip(); // nothing of it below the ground
    sun(L, x, y, r / k, t, { moon: b.body === "moon" });
    L.restore();
    const shown = clamp01((top(p[0]) - p[1]) / (2 * r) + 0.5); // share of the disc above the hills
    if (shown > 0) registerSky(L, `${b.body}${i || ""}`, [x, y], r / k, { vis: +shown.toFixed(2) });
  }
  farHills(L, at, groundY, k, hl); // drawn after the sky, so it hides it
}
