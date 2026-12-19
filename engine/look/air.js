/**
 * The air (house look): what hangs between the eye and the stage. Long soft shafts of glow
 * fanning up behind the far ridge; ground fog lying on the floor in layers, so what stands
 * farther back stands deeper in it; specks of dust and pollen drifting in the light; dust kicked
 * up where a foot lands or a body falls. At sea, a haze band on the horizon and mist drifting
 * over the swell instead. Every piece is seeded (prng) and moves only with env.t.
 *
 * Blocking field read here: air { fog, dust, rays, motes } (0 none, 1 the house default, 2 heavy),
 * carried on env.air; a blocking that says nothing has the house air.
 */
import { lerp, clamp01, prng } from "../core.js";
import { m, project, depthScale } from "../world.js";
import { css, shade, mix } from "./look.js";
import { stops, lampX } from "./vista.js";

/** The blocking's air, the house default for what it leaves out. */
export const airOf = (env) => ({ fog: 1, dust: 1, rays: 1, motes: 1, ...(env.air ?? {}) });
const atSea = (env) => env.ground?.kind === "sea";
/** The night air's colour where the glow lights it (dimmer as the light dims). */
const airCol = (env) => shade(mix([168, 150, 130], [196, 160, 112], env.light.warm ?? 0), 1 - (env.light.dim ?? 0) * 0.45);

/** Long soft wisps lying along y = 0 from x0 to x1 and drifting slowly: a: how thick, seed: the
 *  layer's own wisps and drift. */
function wisps(L, env, x0, x1, a, seed, col) {
  const t = env.t, step = m(2.6), shift = t * m(0.1 + 0.04 * (seed % 3)) * (seed % 2 ? 1 : -1);
  for (let k = Math.floor((x0 - shift) / step) - 1; k <= Math.ceil((x1 - shift) / step) + 1; k++) {
    const r = prng(seed * 977 + k * 31), cx = k * step + shift + r() * step * 0.7, w = m(1.8 + r() * 2.6), h = m(0.16 + r() * 0.3);
    const cy = -m(0.04 + r() * 0.3), aa = a * Math.pow(r(), 1.5) * (0.75 + 0.25 * Math.sin(t * 0.25 + k * 1.7));
    L.save(); L.translate(cx, cy); L.scale(w / h, 1);
    const g = L.createRadialGradient(0, 0, 0, 0, 0, h);
    stops(g, [[0, css(col, aa)], [0.45, css(col, aa * 0.6)], [1, css(col, 0)]]);
    L.fillStyle = g; L.fillRect(-h, -h, 2 * h, 2 * h); L.restore();
  }
}
/** Ground fog at depth d (drawn at that depth, so the floor is y = 0): a thin even layer under
 *  long soft wisps. a: how thick. The layer fades out again just in front of its depth, so the
 *  floor shows no step where one layer ends. */
function fogAt(L, env, d, a, seed) {
  const { cam, view } = env, s = depthScale(d), X = (x) => cam.x + (x - cam.x) / s, col = airCol(env);
  const x0 = X(view[0]) - m(4), x1 = X(view[2]) + m(4), top = -m(0.7), bottom = m(0.3);
  const base = L.createLinearGradient(0, top, 0, bottom), at = (y) => (y - top) / (bottom - top);
  stops(base, [[0, css(col, 0)], [at(-m(0.18)), css(col, a * 0.14)], [at(0), css(col, a * 0.24)], [1, css(col, 0)]]);
  L.fillStyle = base; L.fillRect(x0, top, x1 - x0, bottom - top);
  wisps(L, env, x0, x1, a, seed, col);
}
/** The fog's layers on the floor, as items for the stage's depth sort ({ d, draw(c) }): thicker
 *  toward the far bank, a breath of it at the front. None at sea or with the fog off. */
export function fogVeils(env) {
  const fog = airOf(env).fog;
  if (atSea(env) || !(fog > 0)) return [];
  const k = fog * (1 - (env.light.dim ?? 0) * 0.3);
  return [[34, 0.34, 1], [20, 0.3, 2], [11, 0.26, 3], [5.5, 0.22, 4], [2.4, 0.15, 5], [-0.9, 0.07, 6]]
    .map(([d, a, seed]) => ({ d, draw: (L) => fogAt(L, env, d, a * k, seed) }));
}

/** At sea, over the waves drawn at y: a haze band on the horizon and two rows of mist drifting
 *  over the swell, the fog's strengths for open water. */
export function seaAir(L, y, env) {
  const fog = airOf(env).fog;
  if (!(fog > 0)) return;
  const [x0, , x1] = env.view, col = airCol(env), k = fog * (1 - (env.light.dim ?? 0) * 0.3);
  const g = L.createLinearGradient(0, y - m(0.8), 0, y);
  stops(g, [[0, css(col, 0)], [1, css(col, 0.35 * fog)]]);
  L.fillStyle = g; L.fillRect(x0, y - m(0.8), x1 - x0, m(0.8));
  // the two rows drift opposite ways (the wisps' own drift goes by their seed)
  for (const [dy, a, seed] of [[0.55, 0.22, 7], [2.1, 0.15, 8]]) {
    L.save(); L.translate(0, y + m(dy)); wisps(L, env, x0 - m(4), x1 + m(4), a * k, seed, col); L.restore();
  }
}

/** Long soft shafts of light fanning up from the glow behind the far ridge, slowly breathing. */
export function rays(L, env) {
  const amt = airOf(env).rays;
  if (!(amt > 0)) return;
  const { cam, t } = env, at = env.light.at ?? [540, 700], z = cam.zoom ?? 1;
  const sx = cam.x + (at[0] - 540) / z, sy = (cam.y ?? 0) + ((at[1] ?? 700) - 960) / z + m(0.6), len = m(16);
  const k = amt * (1 - (env.light.dim ?? 0) * 0.6), col = mix([255, 214, 160], [255, 196, 120], env.light.warm ?? 0);
  L.save(); L.globalCompositeOperation = "screen";
  const R = prng(5151);
  for (let i = 0; i < 6; i++) {
    const ang = -Math.PI / 2 + (i - 2.5) * 0.26 + (R() - 0.5) * 0.14, wid = 0.025 + R() * 0.035, a = (0.012 + R() * 0.012) * k * (0.6 + 0.4 * Math.sin(t * (0.1 + R() * 0.08) + i * 2));
    const g = L.createRadialGradient(sx, sy, 0, sx, sy, len);
    stops(g, [[0, css(col, a)], [0.35, css(col, a * 0.5)], [1, css(col, 0)]]);
    // a soft-edged shaft: nested wedges, each wider and as faint
    for (const sp of [1, 1.7, 2.5, 3.4]) { L.beginPath(); L.moveTo(sx, sy); L.arc(sx, sy, len, ang - wid * sp, ang + wid * sp); L.closePath(); L.fillStyle = g; L.fill(); }
  }
  L.restore();
}

/** Specks of dust and pollen hanging in the air, drifting, catching the light near the glow:
 *  far ones fine and faint, near ones larger and soft. */
export function motes(L, env) {
  const amt = airOf(env).motes;
  if (!(amt > 0)) return;
  const { cam, t } = env, k = amt * (1 - (env.light.dim ?? 0) * 0.5), R = prng(9090), lx = lampX(env);
  for (let i = 0; i < 46; i++) {
    const d = -1.6 + R() * 7, wx = cam.x + (R() - 0.5) * m(9) / depthScale(d), hy = 0.2 + R() * 2.6, ph = R() * 6.28, sp = 0.05 + R() * 0.08;
    const x = wx + Math.sin(t * sp + ph) * m(0.35) + t * m(0.04), y = -m(hy) + Math.sin(t * sp * 1.6 + ph) * m(0.2) + ((t * m(0.03) + ph * m(0.3)) % m(0.6));
    const [px, py] = project(cam, x, y, d), sk = depthScale(d), near = d < 0 ? 1 + (-d) * 1.2 : 1;
    const lit = 0.5 + 0.5 * clamp01(1 - Math.abs(px - lx) / m(5)), tw = 0.55 + 0.45 * Math.sin(t * (0.8 + sp * 8) + ph * 3);
    const rr = m(0.008) * sk * near, a = 0.5 * k * lit * tw / near;
    const g = L.createRadialGradient(px, py, 0, px, py, rr * 2.4);
    stops(g, [[0, css([255, 236, 200], a)], [0.4, css([240, 210, 170], a * 0.5)], [1, css([240, 210, 170], 0)]]);
    L.fillStyle = g; L.fillRect(px - rr * 2.4, py - rr * 2.4, rr * 4.8, rr * 4.8);
  }
}

/** Dust kicked up from the floor: puffs [{ age (s), x, size (1 a footfall), seed }] rolling out
 *  low and rising a little as they thin; a body's fall (size > 1) raises it all along the body
 *  (span: [x0, x1] of what lies on the floor). Drawn at the actor's depth, y the floor. None at
 *  sea or with the dust off. */
export function dust(L, puffs, y, env, span) {
  const amt = airOf(env).dust;
  if (atSea(env) || !(amt > 0)) return;
  const col = mix(airCol(env), [214, 190, 160], 0.35), k = amt * (1 - (env.light.dim ?? 0) * 0.3);
  for (const p of puffs) {
    const R = prng(7300 + p.seed * 13 + Math.round(p.x)), life = p.size > 1 ? 1.6 : 0.9, u = clamp01(p.age / life), grow = 1 - Math.pow(1 - u, 2.4);
    const n = p.size > 1 ? 9 : 4, a0 = Math.min(1, (p.size > 1 ? 0.5 : 0.34) * k * Math.pow(1 - u, 1.4) * clamp01(p.age / 0.06));
    for (let i = 0; i < n; i++) {
      const side = (i % 2 ? 1 : -1) * (0.3 + R() * 0.7), r = m(0.05 + R() * 0.05) * p.size ** 0.7 * (0.5 + grow * 1.2);
      const along = p.size > 1 && span ? lerp(span[0], span[1], (i + 0.5) / n) : p.x;
      const cx = along + side * m(0.1 + grow * 0.32) * (p.size > 1 ? 0.6 : 1), cy = y - r * 0.5 - grow * m(0.1 + R() * 0.12) * p.size ** 0.5;
      const g = L.createRadialGradient(cx, cy, 0, cx, cy, r);
      stops(g, [[0, css(col, a0)], [0.55, css(col, a0 * 0.5)], [1, css(col, 0)]]);
      L.save(); L.translate(cx, cy); L.scale(1.5, 0.8); L.translate(-cx, -cy); L.fillStyle = g; L.fillRect(cx - r, cy - r, 2 * r, 2 * r); L.restore();
    }
  }
}
