/**
 * What the scene kit (engine/kit/stage.js) needs from the tholu look: its cloth and lamp, its
 * cast library, its set library and its sky. A new look provides the same names in its own
 * looks/<name>/kit.js, and every blocking file works in it unchanged.
 */
import { clamp01 } from "../../core.js";
import { m, registerSky, skyPath } from "../../world.js";
import { DYE, look, caption, plate, screen, leather, pressOn } from "./look.js";
import { drawPuppet, upmOf } from "./puppets.js";
import { castOf } from "./cast.js";
import { tree, groundStrip, sun, hut, emblem, flame, farHills, hillHeight } from "./scenery.js";
import { cow, altar, gate } from "./props.js";

export { look, caption, plate, screen, leather, pressOn, drawPuppet, upmOf, castOf, groundStrip };

export const FONTS = ['400 64px "Tiro Devanagari Hindi"', '400 112px "Rozha One"'];

/** A dye by name ("lac") or an [r, g, b]; anything else passes through. */
export const dye = (v) => (typeof v === "string" && DYE[v] ? DYE[v] : Array.isArray(v) && typeof v[0] === "string" ? v.map(dye) : v);
const dyed = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k.toLowerCase().includes("dye") || k === "dye" ? dye(v) : v]));

/**
 * The set library. Each piece is drawn in the leather layer L at world px (x, y on the ground)
 * from its blocking fields (metres): one entry per kind in sutradhar/blocking.py SET_KINDS.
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
 * bodies: [{ body: "sun" | "moon", r (screen px), path: [{ t, x, y | "set" }] }].
 */
export function backdrop(L, cam, t, ground, bodies = [], hills = {}) {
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
