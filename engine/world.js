/**
 * Sutradhar Studio world scale: one ruler for everything in a film.
 *
 * Every character, tree, hut and prop is sized in METRES and drawn in world pixels at
 * UNIT pixels per metre, so a person, a tree and a door always keep real proportions
 * whatever the camera does. Nothing in a scene takes a bare "scale" number: scenery
 * functions take a height in metres, characters carry their height in metres, and the
 * camera frames by how many metres of world fill the frame height (camera.js FRAME_M).
 *
 *   import { UNIT, m, KINDS, registerScale, registerGround, registerContact } from "./world.js";
 *   tree(L, m(14), GROUND, { h: 9 })            // a 9 m tree, 14 m along the world
 *
 * The QA probe reads what each frame registered:
 *   registerScale(ctx, id, kind, a, b, metres)  a drawn thing whose world span a..b is `metres`
 *                                               long: the picture gate checks that every
 *                                               item in a frame shares one pixels-per-metre
 *                                               and that `metres` is plausible for its kind
 *   registerGround(ctx, y)                      the ground line (world y) for this frame:
 *                                               feet and knees must rest on it
 *   registerContact(ctx, id, tool, target)      a tool point and the surface it should meet
 *                                               (a hand and what it reaches for): checked at the
 *                                               timeline's contact events
 */

/** World pixels per metre. */
export const UNIT = 400;
export const m = (metres) => metres * UNIT;

/**
 * Plausible real sizes in metres (height unless noted). The picture gate fails a frame
 * that registers a size outside its kind's range, and fails an unknown kind: add a kind
 * here (with a real range) rather than drawing something at an invented size.
 */
export const KINDS = {
  person: [1.4, 1.95],
  deity: [1.8, 2.6],        // a god may stand a head taller than people, never a tree
  child: [0.8, 1.45],
  tree: [5, 25],
  sapling: [1.5, 5],
  hut: [2.6, 5.5],          // ground to roof ridge
  door: [1.7, 2.4],
  cow: [1.0, 1.6],         // height at the hump
  bird: [0.2, 1.4],         // beak to tail, or wing tip to wing tip
  deer: [0.6, 1.3],         // height at the shoulder (a chital stag about 0.9 m)
  balance: [1.2, 3.5],      // a merchant's or a royal balance: ground to the top of the beam's post
  embankment: [0.3, 1.5],   // a field's earth bund: ground to its top
  shapeshifter: [0.02, 120], // a being its source says changes size by its own power (Hanuman
                            // grows huge or smaller than a thumb, Surasa stretches her mouth):
                            // whatever size the story gives it at that moment, from a thumb to
                            // a mountain; the figure reports the size it is drawn at
  yaksha: [1.8, 15],        // a yaksha of the epics, told as a giant ("tall as a palm tree", Mahabharata 3.297)
  rakshasa: [1.8, 15],      // a demon of the epics, told as a giant (Simhika rising from the sea)
  sun: [0, 1e9],            // sky bodies are not on the ground plane: any size
  emblem: [0, 1e9],         // symbols and pictured ideas, not physical things
};

function probeFrame() {
  return typeof window !== "undefined" ? window.__probeFrame : null;
}
const apply = (M, p) => [M.a * p[0] + M.c * p[1] + M.e, M.b * p[0] + M.d * p[1] + M.f];

/** Report a drawn thing's real size: a and b are world points (current transform) `metres` apart. */
export function registerScale(ctx, id, kind, a, b, metres, o = {}) {
  const fr = probeFrame();
  if (!fr) return;
  const M = ctx.getTransform(), A = apply(M, a), B = apply(M, b);
  (fr.scale ||= []).push({ id, kind, metres, px: Math.hypot(B[0] - A[0], B[1] - A[1]), soft: !!o.soft, lane: ctx.__depth ?? 0, ds: ctx.__ds ?? 1 });
}

/** Report the ground line (world y under the current transform) for this frame. */
export function registerGround(ctx, y, x0 = -1e5, x1 = 1e5) {
  const fr = probeFrame();
  if (!fr) return;
  const M = ctx.getTransform();
  fr.ground = { a: apply(M, [x0, y]), b: apply(M, [x1, y]), ppm: Math.hypot(M.a, M.b) * UNIT, hz: apply(M, [0, horizonY()])[1] };
}

/** Report a tool point and the target surface point it should meet (world points). */
export function registerContact(ctx, id, tool, target) {
  const fr = probeFrame();
  if (!fr) return;
  const M = ctx.getTransform();
  (fr.contacts ||= []).push({ id, tool: apply(M, tool), target: apply(M, target), ppm: Math.hypot(M.a, M.b) * UNIT, lane: ctx.__depth ?? 0, ds: ctx.__ds ?? 1 });
}

/** Report a sun or moon (a world centre and radius under the current transform): far away,
 * so it must sit in clear sky, never behind a figure, whose translucent hide it would show through. */
export function registerSky(ctx, id, centre, r, o = {}) {
  const fr = probeFrame();
  if (!fr) return;
  const M = ctx.getTransform();
  // vis: how much of the disc shows (0..1) above the hills and inside the frame; alpha: how
  // opaque it is drawn. The gate wants a sky body to come and go by rising, setting or leaving
  // the frame (vis), never by fading (alpha) or popping.
  (fr.sky ||= []).push({ id, c: apply(M, centre), r: r * Math.hypot(M.a, M.b), vis: o.vis ?? 1, alpha: +(o.alpha ?? ctx.globalAlpha).toFixed(3) });
}

/** The world rectangle a camera sees (no roll), padded by `pad` world px: for culling long strips. */
export function viewOf(cam, pad = 200) {
  const hw = 540 / cam.zoom + pad, hh = 960 / cam.zoom + pad;
  return [cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh];
}

/** Where a sky body is on the screen at time t: keys [{ t, x, y }] in screen px, where y may be
 *  "set" (just hidden below the horizon at that x: setY(x)). The path is C1 (Hermite through the
 *  keys, still at the first and last and where it turns), so a body rises, crosses and sets without stopping at
 *  each key. Returns null outside the keys' span. */
export function skyPath(keys, t, setY) {
  if (t < keys[0].t || t > keys[keys.length - 1].t) return null;
  const P = keys.map((k) => [k.x, k.y === "set" ? setY(k.x) : k.y]);
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const t0 = keys[i].t, t1 = keys[i + 1].t, h = t1 - t0, u = h > 0 ? (t - t0) / h : 0;
  // a key where a coordinate turns back (or is the first or last) is passed with zero speed in
  // it, so the body never overshoots a key: a rising sun eases into its place and does not
  // bob above it before moving on
  const tan = (j) => (j === 0 || j === keys.length - 1 ? [0, 0]
    : [0, 1].map((c) => ((P[j][c] - P[j - 1][c]) * (P[j + 1][c] - P[j][c]) <= 0 ? 0 : (P[j + 1][c] - P[j - 1][c]) / (keys[j + 1].t - keys[j - 1].t))));
  const m0 = tan(i), m1 = tan(i + 1), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  return [0, 1].map((c) => h00 * P[i][c] + h10 * h * m0[c] + h01 * P[i + 1][c] + h11 * h * m1[c]);
}

/** A keyed amount: a number, or [[t, v], ...] eased between keys. */
export function keyed(v, t, d = 0) {
  if (v == null) return d;
  if (!Array.isArray(v)) return v;
  let out = v[0][1];
  for (let i = 1; i < v.length; i++) {
    const [t0, a] = v[i - 1], [t1, b] = v[i];
    if (t >= t0) { const u = Math.min(1, Math.max(0, (t - t0) / Math.max(1e-6, t1 - t0))); out = a + (b - a) * u * u * (3 - 2 * u); }
  }
  return out;
}

// ----------------------------------------------------------------- depth on the stage
/**
 * The stage has depth: the floor runs back from the front of the stage (depth 0) to the
 * horizon, and everything on it stands at a depth in metres. A thing d metres back is drawn
 * smaller and higher, toward the horizon, as a camera EYE_D metres in front of the stage with
 * its eye HORIZON_M above the floor sees it, and slides less as the camera pans. Depth 0 is
 * drawn exactly as before.
 *
 *   withDepth(c, cam, 1.5, () => drawFigure(c, ...));   // 1.5 m back
 */
export const HORIZON_M = 3.0, EYE_D = 7.5;
/** How big a thing d metres back is drawn (1 at the front of the stage). */
export const depthScale = (d) => EYE_D / (EYE_D + Math.max(-EYE_D * 0.7, d));
/** The world y of the horizon (the ground is y 0; up is -y). */
export const horizonY = () => -m(HORIZON_M);
/** Move the drawing d metres back (world space, after applyCamera) and tell the probe how far. */
export function atDepth(c, cam, d) {
  c.__depth = d; c.__ds = depthScale(d);
  if (!d) return;
  const s = c.__ds, vy = horizonY();
  c.translate(cam.x, vy); c.scale(s, s); c.translate(-cam.x, -vy);
}
/** Run fn at depth d, then put back the transform and the depth the context had before. */
export function withDepth(c, cam, d, fn) {
  const had = [c.__depth, c.__ds];
  c.save();
  try { atDepth(c, cam, d); return fn(); } finally { c.restore(); c.__depth = had[0]; c.__ds = had[1]; }
}
/** Where world point (x, y) at depth d is drawn, in world px of the front plane. */
export function project(cam, x, y, d) {
  const s = depthScale(d), vy = horizonY();
  return [cam.x + (x - cam.x) * s, vy + (y - vy) * s];
}
/** The depth of the floor drawn at world y (front-plane px): Infinity at or above the horizon. */
export function floorDepth(y) {
  const vy = horizonY(), s = (y - vy) / -vy;
  return s <= 1e-4 ? Infinity : EYE_D * (1 / s - 1);
}

/** Report a place (a pool, a path, a clearing) a figure may stand on or must keep out of. */
export function registerPlace(ctx, place) {
  const fr = probeFrame();
  if (!fr) return;
  (fr.places ||= []).push(place);
}
/** Report a solid (a trunk, a rock, a wall) a figure must not overlap. */
export function registerSolid(ctx, solid) {
  const fr = probeFrame();
  if (!fr) return;
  (fr.solids ||= []).push(solid);
}
