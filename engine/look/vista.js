/**
 * The stage in depth (house look): the far scenery and the floor drawn as the camera standing in
 * front of the stage sees them (world.js depth). Back to front: ranges of faceted mountains,
 * each farther one paler and hazier; forested hills; a tree line across the far bank; the floor
 * running from the far bank to the front of the stage, lit in a pool where the lamp is; a lake
 * lying on the floor, its far side catching the glow; mist between the layers; tall grass in
 * front of the stage. All flat painted pieces with the one ink line, like the puppets. The air
 * (shafts of glow behind the ridge, motes in the light) is look/air.js.
 *
 * Blocking fields read here: backdrop { height (the ranges' scale, 1; 0 none), ridge (the
 * forested hills, on), bushes (the tree line and the far bushes, on) }; ground { dye, pond:
 * [{ x0, x1 (metres along the stage), near, far (the shores' depths, metres), lotus, seed, dye }] }.
 */
import { lerp, clamp01, prng } from "../core.js";
import { UNIT, m, project, depthScale, horizonY, EYE_D, HORIZON_M } from "../world.js";
import { PAL, css, shape, line, dot, shade, tint, mix, ink, inkW, trace, colour } from "./look.js";
import { scallop } from "./set.js";
import { rays, motes } from "./air.js";

/** How far back the tree line on the far bank stands (metres). */
export const FOREST_D = 46;
const fadeOf = (env) => {
  const dim = env.light.dim ?? 0, warm = env.light.warm ?? 0;
  return (col) => shade(mix(col, [160, 128, 88], warm * 0.3), 1 - dim * 0.4);
};
/** The haze of the night air, lit by the lamp's glow low in the sky. */
const HAZE = [150, 118, 92];
/** The world x the lamp is at for this camera. */
export const lampX = (env) => env.cam.x + ((env.light.at ?? [540])[0] - 540) / env.cam.zoom;
/** The floor's world y at depth d. */
export const floorY = (d) => { const vy = horizonY(); return vy - vy * depthScale(d); };
/** The shores of a lake (blocking ground.pond), metres back. */
const shoresOf = (p) => [p.near ?? 2, p.far ?? 12];

/**
 * Add colour stops [[at, colour], ...] to gradient g, each clamped into 0..1 and none before the
 * one before it, whatever the camera: Chrome throws on a stop outside 0..1 (a low, close camera
 * once pushed the floor's to 1.01 and crashed the probe).
 */
export function stops(g, list) {
  let last = 0;
  for (const [u, col] of list) {
    const at = Math.max(last, Number.isFinite(u) ? clamp01(u) : last);
    g.addColorStop(at, col);
    last = at;
  }
  return g;
}

// ----------------------------------------------------------------- the ranges
const RANGES = [
  { s: 0.03, tile: 110, h: [60, 95], seed: 11, dark: [96, 82, 88], lit: [146, 118, 100], mist: 0.5 },
  { s: 0.06, tile: 52, h: [26, 44], seed: 23, dark: [74, 62, 62], lit: [130, 102, 82], mist: 0.42 },
];
/** The forested hills' depth scale. */
const HILL_S = 0.13;
/** Peaks of a range s (its depth's scale) laid along the stage: deterministic tiles. */
function peaks(cam, view, s, tile, hMin, hMax, seed) {
  const X = (x) => cam.x + (x - cam.x) / s; // a front-plane x back to the range's own x
  const T = m(tile), a = X(view[0]) - T * 2, b = X(view[2]) + T * 2, out = [];
  for (let i = Math.floor(a / T); i <= Math.ceil(b / T); i++) {
    const r = prng(seed * 131 + i * 7 + 1000003);
    const x = (i + 0.2 + r() * 0.6) * T, h = m(lerp(hMin, hMax, r())), w = T * (0.75 + r() * 0.6);
    out.push({ x: cam.x + (x - cam.x) * s, h: h * s, w: w * s, j: [0.3 + r() * 0.15, 0.55 + r() * 0.2], skew: (r() - 0.5) * 0.4 });
  }
  return out;
}
/** The mountain ranges the backdrop has: [{ R, gy (the range's foot), peaks }] (none at height 0). */
function rangesOf(env, o) {
  const height = o.height ?? 1;
  if (!(height > 0)) return [];
  return RANGES.map((R) => ({ R, gy: floorY(EYE_D * (1 / R.s - 1)), peaks: peaks(env.cam, env.view, R.s, R.tile, R.h[0] * height, R.h[1] * height, R.seed) }));
}
/** The forested hills: their foot, peaks and height above the foot at a world x. */
function hillsOf(env, o) {
  const height = o.height ?? 1, gy = floorY(EYE_D * (1 / HILL_S - 1));
  const P = peaks(env.cam, env.view, HILL_S, 18, 5 * Math.max(0.6, height), 10 * Math.max(0.6, height), 37);
  const hAt = (x) => { let h = 0; for (const q of P) { const u = (x - q.x) / q.w; if (Math.abs(u) < 1) h = Math.max(h, q.h * (0.5 + 0.5 * Math.cos(u * Math.PI))); } return h; };
  return { gy, P, hAt };
}
/** The tree line on the far bank: its crowns [x, y, r, tall], trunks [x, h] and the top of the
 *  shaded canopy beneath them at a world x. */
function forestOf(env) {
  const { cam, view } = env, s = depthScale(FOREST_D), gy = floorY(FOREST_D), tile = 1.15;
  const X = (x) => cam.x + (x - cam.x) / s, P = (wx) => cam.x + (m(wx) - cam.x) * s;
  const a = X(view[0]) / UNIT - tile * 4, b = X(view[2]) / UNIT + tile * 4;
  const hz = (wx) => 4.6 + 1.1 * Math.sin(wx * 0.37) + 0.7 * Math.sin(wx * 1.13 + 2) + 0.5 * Math.sin(wx * 2.9);
  const crowns = [], trunks = [];
  for (let i = Math.floor(a / tile); i <= Math.ceil(b / tile); i++) {
    const r = prng(5003 + i * 17), wx = (i + r()) * tile, tall = r() < 0.12, h = hz(wx) + (tall ? 2.4 + r() * 1.5 : 0);
    if (r() < 0.55) trunks.push([P(wx), m(2.6 + r()) * s]);
    for (let k = 0; k < (tall ? 3 : 2); k++) crowns.push([P(wx + (r() - 0.5) * 0.8), gy - m(h - k * 0.9 - r() * 0.4) * s, m(0.75 + r() * 0.45) * s, tall]);
  }
  crowns.sort((p, q) => p[3] - q[3]);
  const under = (x) => gy - m(2.3) * s - m(0.25) * Math.sin(x / m(0.5));
  return { s, gy, crowns, trunks, under };
}

/**
 * The vista's silhouette against the sky: (screen x) -> the screen y of the top of the
 * scenery there (the horizon where there is none), for a sun or moon rising or setting
 * behind it. env.backdrop says which scenery there is.
 */
export function skylineAt(env) {
  const { cam } = env, o = env.backdrop ?? {}, k = cam.zoom;
  const R = rangesOf(env, o), H = o.ridge !== false ? hillsOf(env, o) : null, F = o.bushes !== false ? forestOf(env) : null;
  return (sx) => {
    const x = cam.x + (sx - 540) / k;
    let y = horizonY();
    for (const { gy, peaks: P } of R) for (const q of P) {
      // a peak's sides run straight from its foot to its top (its shoulders a little above)
      const ax = q.x + q.skew * q.w, w = x < ax ? ax - (q.x - q.w) : q.x + q.w - ax, u = 1 - Math.abs(x - ax) / w;
      if (u > 0) y = Math.min(y, gy - q.h * Math.min(1, u + 0.03));
    }
    if (H) y = Math.min(y, H.gy - H.hAt(x) - m(0.16)); // the ridge and the crowns along it
    if (F) {
      y = Math.min(y, F.under(x));
      for (const [cx, cy, r] of F.crowns) { const dx = Math.abs(x - cx); if (dx < r * 1.12) y = Math.min(y, cy - Math.sqrt(Math.max(0, r * r * 1.25 - dx * dx))); }
    }
    return 960 + (y - cam.y) * k;
  };
}

function mountain(L, gy, q, dark, lit, lx, bottom) {
  const ax = q.x + q.skew * q.w, top = [ax, gy - q.h];
  const sl = [lerp(ax, q.x - q.w, q.j[0]), gy - q.h * (1 - q.j[0]) - q.h * 0.03], sr = [lerp(ax, q.x + q.w, q.j[1]), gy - q.h * (1 - q.j[1]) + q.h * 0.04];
  const outline = [[q.x - q.w, bottom], [q.x - q.w, gy], sl, [sl[0] + q.w * 0.05, sl[1] + q.h * 0.06], top, sr, [sr[0] - q.w * 0.04, sr[1] + q.h * 0.05], [q.x + q.w, gy], [q.x + q.w, bottom]];
  shape(L, outline, dark, { smooth: false, line: 0.6 });
  const toward = lx < ax ? -1 : 1, mid = [ax + toward * q.w * 0.18, gy - q.h * 0.42], low = [ax + toward * q.w * 0.06, bottom];
  const face = toward < 0 ? [top, sl, [sl[0] + q.w * 0.05, sl[1] + q.h * 0.06], [q.x - q.w * 0.92, bottom], low, mid] : [top, sr, [sr[0] - q.w * 0.04, sr[1] + q.h * 0.05], [q.x + q.w * 0.92, bottom], low, mid];
  L.save(); trace(L, outline, false); L.clip(); shape(L, face, lit, { smooth: false, line: 0.4 });
  L.restore();
}
/** A band of mist lying at world y, h tall. */
function mist(L, env, y, h, a, col = HAZE) {
  const [x0, , x1] = env.view, g = L.createLinearGradient(0, y - h, 0, y + h * 0.6);
  stops(g, [[0, css(col, 0)], [0.55, css(col, a)], [1, css(col, 0)]]);
  L.fillStyle = g; L.fillRect(x0, y - h, x1 - x0, h * 1.6);
}

/**
 * The far scenery: two ranges of mountains (the farther paler), forested hills and a tree line
 * on the far bank, with mist lying between them. o: the blocking's backdrop { height, ridge,
 * bushes } (see the top of this file).
 */
export function vista(L, env, o = {}) {
  const fade = fadeOf(env), lx = lampX(env), thin = 1 - (env.light.dim ?? 0) * 0.5;
  rays(L, env);
  for (const { R, gy, peaks: P } of rangesOf(env, o)) {
    const bottom = gy + m(0.4);
    for (const q of P) mountain(L, gy, q, fade(R.dark), fade(R.lit), lx, bottom);
    mist(L, env, gy - m(0.05), m(0.55), R.mist * thin);
  }
  if (o.ridge !== false) forestedHills(L, env, fade, hillsOf(env, o), thin);
  if (o.bushes !== false) treeLine(L, env, fade, forestOf(env), thin);
}
/** Rounded hills, their slopes furred with tree crowns along the ridge. */
function forestedHills(L, env, fade, { gy, hAt }, thin) {
  const { view } = env, dark = fade([48, 54, 50]), tops = fade([60, 72, 60]);
  const ridge = [[view[0] - m(1), gy + m(0.6)]];
  for (let x = view[0] - m(1); x <= view[2] + m(1); x += m(0.12)) ridge.push([x, gy - hAt(x) - m(0.12)]);
  ridge.push([view[2] + m(1), gy + m(0.6)]);
  // the forest on the hills: a furred edge of crowns along the ridge, then the slope
  const step = m(0.16), i0 = Math.floor((view[0] - m(1)) / step), i1 = Math.ceil((view[2] + m(1)) / step);
  for (let i = i0; i <= i1; i++) {
    const r = prng(7700 + i), x = (i + r() * 0.6) * step, h = hAt(x);
    L.beginPath(); L.arc(x, gy - h - m(0.04), m(0.07 + r() * 0.05), 0, Math.PI * 2); L.fillStyle = css(r() < 0.5 ? tops : shade(tops, 0.9)); L.fill();
  }
  const g = L.createLinearGradient(0, gy - m(1.6), 0, gy + m(0.3));
  stops(g, [[0, css(tops)], [1, css(shade(dark, 0.8))]]);
  shape(L, ridge, g, { smooth: true, line: 0.5 });
  mist(L, env, gy, m(0.5), 0.38 * thin);
}
/** The tree line across the far bank: a dense canopy of scalloped crowns, a few tall trees
 *  standing out of it, trunks in the shade beneath, the glow catching the tops. */
function treeLine(L, env, fade, { s, gy, crowns, trunks }, thin) {
  const { view } = env;
  const H = (c) => mix(c, HAZE, 0.22), dark = fade(H([30, 44, 38])), mid = fade(H([42, 60, 48])), bark = fade(H([50, 42, 36])), glow = fade([112, 102, 66]);
  // the canopy's underside, in shade, so no sky shows through below the crowns
  const under = [[view[0] - m(1), gy + m(0.25)]];
  for (let x = view[0] - m(1); x <= view[2] + m(1); x += m(0.2)) under.push([x, gy - m(2.3) * s - m(0.25) * Math.sin(x / m(0.5))]);
  under.push([view[2] + m(1), gy + m(0.25)]);
  shape(L, under, fade(H([24, 32, 30])), { smooth: true, line: 0.4 });
  for (const [x, h] of trunks) shape(L, [[x - m(0.09) * s, gy], [x - m(0.06) * s, gy - h], [x + m(0.06) * s, gy - h], [x + m(0.09) * s, gy]], bark, { smooth: false, line: 0.4 });
  for (const [x, y, r] of crowns) scallop(L, x, y, r, dark, { leaves: false, n: 11 });
  for (const [x, y, r] of crowns) scallop(L, x + r * 0.05, y - r * 0.16, r * 0.72, mid, { leaves: false, n: 11 });
  for (const [x, y, r] of crowns) { L.beginPath(); L.arc(x + r * 0.08, y - r * 0.4, r * 0.42, Math.PI * 1.12, Math.PI * 1.88); L.lineWidth = inkW(L, 1.2); L.strokeStyle = css(glow, 0.6); L.stroke(); }
  // the undergrowth along the foot of the trees
  const scrub = [[view[0] - m(1), gy + m(0.25)]];
  for (let x = view[0] - m(1); x <= view[2] + m(1); x += m(0.12)) scrub.push([x, gy - m(0.55) * s - m(0.18) * s * Math.sin(x / m(0.31)) - m(0.12) * s * Math.sin(x / m(0.11))]);
  scrub.push([view[2] + m(1), gy + m(0.25)]);
  shape(L, scrub, fade(H([34, 46, 38])), { smooth: true, line: 0.4 });
  mist(L, env, gy - m(0.15), m(0.7), 0.36 * thin);
}
/** Bushes scattered over the far bank, between the lakes and the tree line. */
function farBushes(L, env, fade, ponds) {
  const { cam, view } = env;
  for (const d of [43, 38, 33]) {
    const s = depthScale(d), step = m(2.2), X = (x) => cam.x + (x - cam.x) / s;
    for (let i = Math.floor(X(view[0]) / step) - 1; i <= Math.ceil(X(view[2]) / step) + 1; i++) {
      const r = prng(3100 + i * 11 + d * 7), wx = (i + r()) * step, dd = d + (r() - 0.5) * 1.5;
      if (r() < 0.6 || ponds.some((p) => wx > m(p.x0) - m(0.5) && wx < m(p.x1) + m(0.5) && dd < shoresOf(p)[1] + 0.8)) continue;
      const [x, y] = project(cam, wx, 0, dd), rr = m(0.3 + r() * 0.25) * s, col = fade(mix([34, 52, 40], HAZE, 0.18));
      L.save(); L.translate(x, y); L.scale(1, 0.72);
      for (const [dx, k] of [[-0.7, 0.7], [0.65, 0.66], [0, 1]]) scallop(L, dx * rr, -rr * k * 0.8, rr * k, col, { leaves: false, n: 9 });
      L.restore();
    }
  }
}

// ----------------------------------------------------------------- the floor
/**
 * The floor from the far bank to the front of the stage: earth that is hazier the farther it is,
 * lit in a wide pool where the lamp is, bushes on the far bank, grass tufts at their depths.
 * o: the blocking's ground { dye, pond }.
 */
export function floor(L, env, o = {}) {
  const { cam, view } = env, b = env.backdrop ?? {}, dim = env.light.dim ?? 0, dye = colour(o.dye) ?? PAL.earth, fade = fadeOf(env);
  const ponds = [].concat(o.pond ?? []);
  // the floor starts at the tree line's foot; with no scenery at all, at the horizon
  const bare = !((b.height ?? 1) > 0) && b.ridge === false && b.bushes === false;
  const y0 = bare ? horizonY() : floorY(FOREST_D) + m(0.03), y1 = view[3] + m(1);
  const near = shade(mix(dye, [120, 92, 62], 0.5), 1 - dim * 0.35), far = fade(mix(dye, HAZE, 0.45)), front = shade(dye, 0.62 * (1 - dim * 0.35));
  if (y1 > y0) {
    const g = L.createLinearGradient(0, y0, 0, y1), at = (d) => (floorY(d) - y0) / (y1 - y0);
    stops(g, [[0, css(far)], [at(8), css(mix(far, near, 0.45))], [at(2), css(near)], [at(-1.5), css(mix(near, front, 0.5))], [at(-4.5), css(front)], [1, css(front)]]);
    L.fillStyle = g; L.fillRect(view[0], y0, view[2] - view[0], y1 - y0);
  }
  // the lamp's pool of light on the floor
  const lit = shade(mix(dye, [206, 160, 100], 0.8), 1 - dim * 0.45), [px, py] = project(cam, lampX(env), 0, 1.5), R = m(7) * depthScale(1.5);
  L.save(); L.translate(px, py); L.scale(1, 0.2);
  const pg = L.createRadialGradient(0, 0, 0, 0, 0, R);
  stops(pg, [[0, css(lit, 0.75)], [0.5, css(lit, 0.32)], [1, css(lit, 0)]]);
  L.fillStyle = pg; L.fillRect(-R, -R, 2 * R, 2 * R); L.restore();
  if (b.bushes !== false) farBushes(L, env, fade, ponds);
  // grass tufts at their depths
  const grass = shade([66, 96, 58], 1 - dim * 0.4);
  const wet = (x, d) => ponds.some((p) => { const [d0, d1] = shoresOf(p); return x > m(p.x0) - m(0.4) && x < m(p.x1) + m(0.4) && d > d0 - 0.25 && d < d1 + 0.3; });
  for (const d of [11, 8, 6, 4.4, 3.2, 2.2, 1.0, 0.1, -0.8, -1.8, -3]) {
    const s = depthScale(d), step = m(1.3), X = (x) => cam.x + (x - cam.x) / s;
    for (let i = Math.floor(X(view[0]) / step) - 1; i <= Math.ceil(X(view[2]) / step) + 1; i++) {
      const r = prng(9000 + i * 13 + Math.round(d * 100)), wx = (i + r()) * step, dd = d + (r() - 0.5) * 0.5;
      if (wet(wx, dd) || r() < 0.35) continue;
      const [gx, gy] = project(cam, wx, 0, dd), sz = m(0.1 + r() * 0.12) * depthScale(dd);
      for (const a of [-0.55, -0.2, 0.15, 0.5]) line(L, [[gx, gy], [gx + Math.sin(a) * sz, gy - Math.cos(a) * sz]], { w: 0.45, color: mix(grass, far, clamp01(dd / 14)) });
    }
  }
}

/** Near the front of the stage: patches of darker earth, stones with their lit tops, small
 *  flowering weeds, each foreshortened at its depth. o: the blocking's ground. */
export function floorDetail(L, env, o = {}) {
  const { cam, view } = env, dim = env.light.dim ?? 0, dye = colour(o.dye) ?? PAL.earth, ponds = [].concat(o.pond ?? []);
  const wet = (x, d) => ponds.some((p) => x > m(p.x0) - m(0.6) && x < m(p.x1) + m(0.6) && d > shoresOf(p)[0] - 0.5 && d < shoresOf(p)[1] + 0.5);
  const stone = shade([128, 112, 94], 1 - dim * 0.35), patch = shade(dye, 0.78 * (1 - dim * 0.3)), flower = shade(PAL.saffron, 1 - dim * 0.3);
  for (const d of [3.0, 1.6, 0.6, -0.4, -1.4, -2.4]) {
    const step = m(1.9), s = depthScale(d), X = (x) => cam.x + (x - cam.x) / s;
    for (let i = Math.floor(X(view[0]) / step) - 1; i <= Math.ceil(X(view[2]) / step) + 1; i++) {
      const r = prng(7100 + i * 19 + Math.round(d * 31)), wx = (i + r()) * step, dd = d + (r() - 0.5) * 0.6, k = r();
      const [x, y] = project(cam, wx, 0, dd), sk = depthScale(dd), flat = Math.max(0.08, HORIZON_M * sk / EYE_D * 1.4);
      if (k < 0.35) { // a patch of darker earth
        L.save(); L.translate(x, y); L.scale(1, flat); L.beginPath(); L.arc(0, 0, m(0.25 + r() * 0.4) * sk, 0, Math.PI * 2); L.fillStyle = css(patch, 0.22); L.fill(); L.restore();
      } else if (k < 0.6 && !wet(wx, dd)) { // a stone
        const w = m(0.1 + r() * 0.16) * sk, h = w * (0.45 + r() * 0.2);
        shape(L, [[x - w, y + h * 0.15], [x - w * 0.7, y - h * 0.8], [x + w * 0.2, y - h], [x + w, y - h * 0.3], [x + w * 0.9, y + h * 0.15]], stone, { line: 0.55 });
        shape(L, [[x - w * 0.6, y - h * 0.7], [x + w * 0.15, y - h * 0.92], [x + w * 0.5, y - h * 0.6], [x - w * 0.2, y - h * 0.45]], tint(stone, 0.18), { noLine: true });
      } else if (k < 0.72 && !wet(wx, dd)) { // a weed in flower
        const h = m(0.18 + r() * 0.14) * sk;
        for (const a of [-0.4, 0, 0.35]) line(L, [[x, y], [x + Math.sin(a) * h, y - Math.cos(a) * h]], { w: 0.45, color: shade([70, 100, 58], 1 - dim * 0.4) });
        for (const a of [-0.4, 0.35]) dot(L, x + Math.sin(a) * h, y - Math.cos(a) * h, m(0.025) * sk, flower, { line: 0.35 });
      }
    }
  }
}

// ----------------------------------------------------------------- the lake
const SHORE_N = 48;
/** The shore of a lake lying on the floor: points [x (world px), d (metres)] round it, the near
 *  shore first, left to right. */
function shore(p) {
  const x0 = m(p.x0), x1 = m(p.x1), [d0, d1] = shoresOf(p), R = prng(p.seed ?? 41), ph = R() * 6, out = [], N = SHORE_N;
  const nearE = (u) => Math.pow(Math.max(0, 1 - Math.pow(2 * u - 1, 16)), 0.5), farE = (u) => Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 2)));
  for (let i = 0; i <= N; i++) { const u = i / N; out.push([lerp(x0, x1, u), d0 + (d1 - d0) * 0.5 * (1 - nearE(u)) + 0.06 * Math.sin(u * 23 + ph)]); }
  for (let i = N - 1; i >= 1; i--) { const u = i / N; out.push([lerp(x0, x1, u), d1 - (d1 - d0) * 0.5 * (1 - farE(u)) + 0.25 * Math.sin(u * 9 + ph)]); }
  return out;
}
const waterOf = (p, dim) => {
  const dye = colour(p.dye) ?? PAL.teal;
  return { deep: shade(mix(dye, [22, 46, 56], 0.45), 1 - dim * 0.35), glow: shade(mix(dye, [212, 168, 104], 0.55), 1 - dim * 0.4) };
};
/** A lake on the floor (the blocking's ground.pond: { x0, x1 } metres along the stage, near the
 *  near shore's depth, far the far shore's, lotus, seed, dye): water darkening toward the near
 *  bank, the glow lying on its far side and in a broken column under the lamp, slow ripples,
 *  lotus pads and buds, reeds at its ends, a wet rim of mud along the near shore. */
export function lake(L, env, p) {
  const { cam, t } = env, dim = env.light.dim ?? 0, R = prng((p.seed ?? 41) + 7), [d0, d1] = shoresOf(p);
  const S = shore(p), pts = S.map(([x, d]) => project(cam, x, 0, d)), { deep, glow } = waterOf(p, dim);
  // the wet mud rim, a little in front of the water
  const rim = S.map(([x, d], i) => project(cam, x, 0, i <= SHORE_N ? d - 0.16 : d + 0.12));
  shape(L, rim, shade([84, 64, 46], 1 - dim * 0.35), { line: 0.6 });
  const yFar = floorY(d1), yNear = floorY(d0);
  const g = L.createLinearGradient(0, yFar - m(0.1), 0, yNear);
  stops(g, [[0, css(glow)], [0.45, css(mix(glow, deep, 0.6))], [1, css(deep)]]);
  shape(L, pts, g, { line: 0.8 });
  L.save(); trace(L, pts); L.clip();
  // the tree line's reflection along the far side
  L.fillStyle = css(shade(deep, 0.7), 0.5); L.fillRect(env.view[0], yFar - m(0.05), env.view[2] - env.view[0], (yNear - yFar) * 0.16);
  // the lamp's glow in a broken column of light on the water
  const lx = lampX(env);
  for (let i = 0; i < 26; i++) {
    const d = lerp(d1, d0, (i + 0.5) / 26), s = depthScale(d), y = floorY(d), w = m(0.25 + 1.3 * (1 - i / 26)) * s * (0.6 + 0.4 * Math.sin(t * 1.7 + i * 2.3));
    const x = lx + Math.sin(t * 0.9 + i) * m(0.05) * s;
    line(L, [[x - w, y], [x + w, y]], { w: 0.9, color: tint(glow, 0.35), a: 0.55 * (1 - i / 30) });
  }
  // slow ripples across the water, smaller and closer together far away
  for (let i = 0; i < 46; i++) {
    const u = R(), d = lerp(d0 + 0.1, d1 - 0.2, Math.pow(R(), 0.8)), s = depthScale(d), span = m(p.x1 - p.x0);
    const drift = (t * m(0.05) * (0.6 + R())) % span, wx = m(p.x0) + ((u * span + drift) % span), w = m(0.25 + R() * 0.55) * s;
    const [x, y] = project(cam, wx, 0, d);
    line(L, [[x - w, y], [x + w, y]], { w: 0.45, color: tint(mix(glow, deep, clamp01((d1 - d) / (d1 - d0))), 0.3), a: 0.4 + 0.25 * Math.sin(t * 1.3 + i) });
  }
  // lotus pads (flat on the water, foreshortened by their depth) and closed buds
  const Rl = prng(p.seed ?? 41);
  for (let i = 0; i < (p.lotus ?? 8) * 2; i++) {
    const wx = lerp(m(p.x0), m(p.x1), 0.08 + Rl() * 0.84), d = lerp(d0 + 0.3, Math.min(d1 - 0.5, d0 + 4.5), Rl()), s = depthScale(d), r = m(0.16 + Rl() * 0.1) * s;
    const [x, y] = project(cam, wx, 0, d), squash = HORIZON_M * s / EYE_D * 1.6;
    L.save(); L.translate(x, y); L.scale(1, Math.max(0.12, squash));
    L.beginPath(); L.arc(0, 0, r, 0.25, Math.PI * 2 - 0.05); L.lineTo(0, 0); L.closePath(); L.fillStyle = css(shade(mix(PAL.green, deep, 0.25), 1 - dim * 0.35)); L.fill(); ink(L, 0.45);
    L.restore();
    if (Rl() < 0.4) shape(L, [[x - r * 0.25, y - r * 0.1], [x, y - r * 1.05], [x + r * 0.25, y - r * 0.1]], shade(PAL.rose, 1 - dim * 0.3), { line: 0.45 });
  }
  L.restore();
  // reeds where the shore curves back at each end
  for (const [u, sgn] of [[0.04, -1], [0.96, 1]]) {
    const [wx, d] = S[Math.round(u * SHORE_N)];
    for (let k = 0; k < 9; k++) {
      const dd = d - 0.1 + (k % 3) * 0.12, s = depthScale(dd), [bx, by] = project(cam, wx + sgn * m(0.09 * k) - sgn * m(0.2), 0, dd);
      const h = m(0.7 + 0.6 * ((k * 37) % 7) / 7) * s, lean = sgn * (0.06 + 0.04 * Math.sin(t * 0.9 + k)), tx = bx + Math.sin(lean) * h, ty = by - h;
      line(L, [[bx, by], [tx, ty]], { w: 0.7, color: shade([92, 120, 64], 1 - dim * 0.35) });
      if (k % 3 === 0) shape(L, [[tx - m(0.025) * s, ty + m(0.04) * s], [tx, ty - m(0.13) * s], [tx + m(0.025) * s, ty + m(0.04) * s]], shade([120, 84, 52], 1 - dim * 0.35), { line: 0.4 });
    }
  }
}

/** The lake under world x (the thing's own x) at depth d: { p, near, far }, or null. */
function waterAt(env, x, d) {
  for (const p of [].concat(env.ground?.pond ?? [])) {
    if (x <= m(p.x0) || x >= m(p.x1)) continue;
    const S = shore(p), N = SHORE_N, u = (x - m(p.x0)) / (m(p.x1) - m(p.x0)), i = Math.min(N - 1, Math.floor(u * N)), k = u * N - i;
    const near = lerp(S[i][1], S[i + 1][1], k);
    const farPts = [S[N], ...S.slice(N + 1), S[0]].reverse(); // the far shore, left to right
    const fi = Math.min(farPts.length - 2, Math.floor(u * (farPts.length - 1))), fk = u * (farPts.length - 1) - fi;
    const far = lerp(farPts[fi][1], farPts[fi + 1][1], fk);
    if (d > near + 0.05 && d < far - 0.05) return { p, near, far };
  }
  return null;
}
/** Is world x at depth d in a lake (between its shores)? */
export const lakeAt = (env, x, d) => !!waterAt(env, x, d);

/** Feet in the lake: the water over them, a lit rim and rings spreading slowly. Drawn at the
 *  figure's own depth, after the figure. False when x, d is not in a lake. */
export function wade(L, x, y, d, env, alpha = 1) {
  const w = waterAt(env, x, d);
  if (!w) return false;
  const { p, near, far } = w, t = env.t, { deep, glow } = waterOf(p, env.light.dim ?? 0);
  const col = mix(glow, deep, clamp01((far - d) / (far - near)) * 0.8 + 0.2);
  L.save(); L.globalAlpha = alpha;
  L.beginPath(); L.ellipse(x, y + m(0.02), m(0.5), m(0.11), 0, 0, Math.PI * 2); L.fillStyle = css(col); L.fill();
  L.beginPath(); L.ellipse(x, y - m(0.03), m(0.42), m(0.06), 0, Math.PI * 1.05, Math.PI * 1.95); L.lineWidth = inkW(L, 0.9); L.strokeStyle = css(tint(glow, 0.4), 0.8); L.stroke();
  for (let k = 0; k < 3; k++) {
    const age = ((t / 2.6) + k / 3) % 1;
    L.beginPath(); L.ellipse(x, y + m(0.02), m(0.45 + 0.9 * age), m(0.09 + 0.14 * age), 0, 0, Math.PI * 2);
    L.lineWidth = inkW(L, 0.6); L.strokeStyle = css(tint(glow, 0.5), 0.55 * (1 - age)); L.stroke();
  }
  L.restore();
  return true;
}

// ----------------------------------------------------------------- on the floor, in front
/** A soft shadow on the floor under what stands on it, from x0 to x1 (world px, at the thing's
 *  own depth: drawn inside its depth transform); air: how high above the floor it is. */
export function shadow(L, x0, x1, y, air, env, alpha = 1) {
  const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 + m(0.2), ry = m(0.075) + (x1 - x0) * 0.025;
  const a = 0.5 * alpha * clamp01(1 - air / m(1.6)) * (1 - (env.light.dim ?? 0) * 0.3);
  if (a <= 0.01) return;
  L.save(); L.translate(cx, y + m(0.01)); L.scale(1, ry / rx);
  const g = L.createRadialGradient(0, 0, 0, 0, 0, rx);
  stops(g, [[0, `rgba(16,11,8,${a})`], [0.55, `rgba(16,11,8,${a * 0.6})`], [1, "rgba(16,11,8,0)"]]);
  L.fillStyle = g; L.beginPath(); L.arc(0, 0, rx, 0, Math.PI * 2); L.fill(); L.restore();
}
/** In front of the stage, nearest the eye: dark clumps of tall grass at the bottom of a wide
 *  frame, motes hanging in the light, and fireflies drifting over the floor at night. */
export function foreground(L, env) {
  const { cam, view, t } = env, dim = env.light.dim ?? 0, warm = env.light.warm ?? 0;
  const d = -2.7, s = depthScale(d), X = (x) => cam.x + (x - cam.x) / s, step = m(4.2);
  for (let i = Math.floor(X(view[0]) / step) - 1; i <= Math.ceil(X(view[2]) / step) + 1; i++) {
    const r = prng(4400 + i * 29);
    if (r() < 0.55) continue;
    const wx = (i + r()) * step;
    for (let k = 0; k < 9; k++) {
      const dd = d + (r() - 0.5) * 0.3, sk = depthScale(dd), [bx, by] = project(cam, wx + m((r() - 0.5) * 0.7), 0, dd);
      const h = m(0.35 + r() * 0.45) * sk, lean = (r() - 0.5) * 0.7 + 0.04 * Math.sin(t * 0.8 + k + i), tx = bx + Math.sin(lean) * h, ty = by - Math.cos(lean) * h, w = m(0.03) * sk;
      const mx = (bx + tx) / 2 + Math.sin(lean) * h * 0.25, my = (by + ty) / 2;
      L.beginPath(); L.moveTo(bx - w, by); L.quadraticCurveTo(mx - w * 0.5, my, tx, ty); L.quadraticCurveTo(mx + w * 0.5, my, bx + w, by); L.closePath();
      L.fillStyle = css(shade(k % 3 ? [34, 48, 36] : [48, 66, 44], 1 - dim * 0.25)); L.fill(); ink(L, 0.5);
    }
  }
  motes(L, env);
  if (warm > 0.5) return;
  const R = prng(808), a0 = clamp01(0.9 - warm * 1.6);
  for (let i = 0; i < 16; i++) {
    const wx = cam.x + (R() - 0.5) * m(14), d0 = 0.5 + R() * 6, h = 0.4 + R() * 1.5, ph = R() * 6.28, sp = 0.15 + R() * 0.25;
    const wxx = wx + Math.sin(t * sp + ph) * m(0.6), hh = h + 0.25 * Math.sin(t * sp * 1.7 + ph * 2);
    const [x, y] = project(cam, wxx, -m(hh), d0), blink = 0.5 + 0.5 * Math.sin(t * (1.2 + sp * 3) + ph * 3);
    const rr = m(0.022) * depthScale(d0);
    const g = L.createRadialGradient(x, y, 0, x, y, rr * 3);
    stops(g, [[0, css([255, 240, 170], a0 * blink)], [0.35, css([250, 214, 120], a0 * blink * 0.45)], [1, css([250, 214, 120], 0)]]);
    L.fillStyle = g; L.fillRect(x - rr * 3, y - rr * 3, rr * 6, rr * 6);
  }
}

// ----------------------------------------------------------------- the sky
/** Night clouds in screen space, in the manner of painted miniatures: long banks of round
 *  puffs with flat undersides, a paler layer on top catching the glow, drifting slowly (the
 *  farther, the slower and higher). hz: the horizon's screen y. */
export function clouds(c, env, hz) {
  const { cam, t } = env, dim = env.light.dim ?? 0, warm = env.light.warm ?? 0, lx = (env.light.at ?? [540])[0];
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const R = prng(612);
  for (let i = 0; i < 6; i++) {
    const par = 0.012 + R() * 0.02, y0 = hz - 260 - R() * 820, w = 300 + R() * 360, r0 = 22 + R() * 20;
    const span = 1080 + w * 2, x0 = (((R() * span - cam.x * cam.zoom * par + t * (1.5 + R() * 2.5)) % span) + span) % span - w;
    if (y0 < 30 || y0 > hz - 160) continue;
    const near = clamp01(1 - Math.abs(x0 + w / 2 - lx) / 800) * clamp01(1 - (hz - y0) / 1200);
    const body = shade(mix([54, 58, 84], [92, 84, 92], warm * 0.6), 1 - dim * 0.3), top = mix(body, [200, 156, 112], 0.22 + 0.4 * near);
    const n = Math.max(4, Math.round(w / (r0 * 1.3))), puffs = [];
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, r = r0 * (0.6 + 0.7 * Math.sin(u * Math.PI)) * (0.85 + 0.3 * R()); puffs.push([x0 + u * w, y0 - r * 0.55, r]); }
    const union = (P, fill, edged) => {
      c.save(); c.beginPath(); c.rect(x0 - r0 * 3, y0 - r0 * 5, w + r0 * 6, r0 * 5 + 1); c.clip(); // flat underside
      if (edged) { for (const [x, y, r] of P) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = css(PAL.ink, 0.75); c.stroke(); } }
      for (const [x, y, r] of P) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = css(fill); c.fill(); }
      c.restore();
    };
    c.globalAlpha = 0.9;
    union(puffs, body, true);
    c.beginPath(); c.moveTo(x0 - puffs[0][2], y0); c.lineTo(x0 + w + puffs[n - 1][2] * 0.4, y0); c.lineWidth = 2.5; c.strokeStyle = css(PAL.ink, 0.7); c.stroke();
    // the lit upper half: the same puffs a little smaller, only above a line through the bank
    c.save(); c.beginPath(); c.rect(x0 - r0 * 3, y0 - r0 * 5, w + r0 * 6, r0 * 5 - r0 * 0.85); c.clip();
    union(puffs.map(([x, y, r]) => [x - r * 0.06, y - r * 0.1, r * 0.84]), top, false);
    c.restore();
  }
  c.restore();
}
