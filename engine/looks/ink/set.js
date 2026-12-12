/**
 * Ink set pieces, painted in brush and wash in metres (world.js UNIT), so the set keeps real
 * proportions with the cast. Each takes the paint layer P (inside painted()) at world px.
 *
 * Kalighat pats almost never paint a landscape: a figure stands on bare paper with one tree or
 * one hut to say where it is. The set here keeps that economy: a few brush marks for a field,
 * a wash for water, a mound of earth for a bund.
 */
import { prng, lerp, clamp01 } from "../../core.js";
import { UNIT, registerScale } from "../../world.js";
import { INK, PAINT, shade, paint, brush, wash, ticks, setBoil } from "./look.js";

const M = (v) => v * UNIT;
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** A keyed amount: a number, or [[t, v], ...] eased between keys. */
export function keyed(v, t, d = 0) {
  if (v == null) return d;
  if (!Array.isArray(v)) return v;
  let out = v[0][1];
  for (let i = 1; i < v.length; i++) {
    const [t0, a] = v[i - 1], [t1, b] = v[i];
    if (t >= t0) { const u = clamp01((t - t0) / Math.max(1e-6, t1 - t0)); out = a + (b - a) * u * u * (3 - 2 * u); }
  }
  return out;
}

/** Ripple marks that drift along a band of water: short curved strokes, moving with t. */
function ripples(P, x0, x1, yTop, yBot, t, speed, seed, n) {
  const r = prng(seed), span = x1 - x0;
  for (let i = 0; i < n; i++) {
    const y = lerp(yTop, yBot, r()), base = r() * span, len = M(0.25 + r() * 0.35);
    const x = x0 + ((base + t * speed * M(1)) % span + span) % span;
    if (x + len > x1) continue;
    brush(P, [[x, y], [x + len * 0.5, y - 6], [x + len, y]], 3.2, { rgb: shade(PAINT.water, 0.55), alpha: 0.75, seed: i + seed, taper: 0.35 });
  }
}

/**
 * A field's earth bank (bund) holding a water channel, with a breach. A pat stacks what is
 * farther higher up, so the channel shows as a band of water above the bank's top, with its far
 * bank of grass above that. Through the breach the channel's water stands behind whatever is in
 * the gap, and while it flows it pours out white and spreads over the field in front.
 * p: { w (metres), h (metres high, default 0.7), deep (metres of channel above the bank, 0.55),
 * breach (metres from x to the breach's middle), gap (metres wide, default 1.6), flow (keyed
 * 0..1: water pouring through), mend (keyed 0..1: earth packed into the gap), flood (keyed 0..1:
 * water spread over the field in front) }.
 */
export function bund(P, p, x, y, t) {
  const w = M(p.w ?? 12), h = M(p.h ?? 0.7), bx = x + M(p.breach ?? 0), gw = M(p.gap ?? 1.6), deep = M(p.deep ?? 0.55);
  const flow = keyed(p.flow, t, 0), mend = keyed(p.mend, t, 0), flood = keyed(p.flood, t, 0);
  const x0 = x - w / 2, x1 = x + w / 2, g0 = bx - gw / 2, g1 = bx + gw / 2, slope = M(0.6), top = y - h, tb = M(0.2);
  registerScale(P, p.id ?? "bund", "embankment", [x0 + slope + M(1), y], [x0 + slope + M(1), top], p.h ?? 0.7);
  // the channel: water beyond the bank's top, up to its grassy far bank, rounded at both ends
  const wy = top - tb - deep, wave = (xx) => 5 * Math.sin(xx * 0.004 + t * 0.6);
  const water = [[x0 + slope * 0.9, top + 12]];
  for (let k = 0; k <= 24; k++) {
    const u = k / 24, xx = lerp(x0 + slope * 0.4, x1 - slope * 0.4, u), end = Math.min(1, Math.min(u, 1 - u) * 14);
    water.push([xx, lerp(top + 6, wy + wave(xx), Math.sqrt(end))]);
  }
  water.push([x1 - slope * 0.9, top + 12]);
  wash(P, water, PAINT.water, { band: 22, line: 0, smooth: true });
  brush(P, water.slice(2, -2), 5.5, { seed: 81, taper: 0.04 });
  ticks(P, [x0 + slope, wy - 2], [x1 - slope, wy - 2], Math.round((p.w ?? 12) * 7), M(0.26), { rgb: PAINT.leaf, w: 4.5, seed: 85, alpha: 0.9 });
  // ripples drift toward the breach while it runs, and idle when it is held
  const r0 = prng(83), n = Math.round((p.w ?? 12) * 3), span = w - 2 * slope;
  for (let i = 0; i < n; i++) {
    const u = r0(), yy = lerp(wy + 16, top - 10, r0()), len = M(0.22 + r0() * 0.3), dir = x0 + slope + u * span < bx ? 1 : -1;
    const xx = x0 + slope + (((u * span + dir * t * M(0.15 + 0.9 * flow)) % span) + span) % span;
    if (Math.abs(xx - bx) < gw * 0.45 && flow > 0.3) continue;
    brush(P, [[xx, yy], [xx + len * 0.5, yy - 5], [xx + len, yy]], 3.4, { rgb: shade(PAINT.water, 0.55), alpha: 0.8, seed: i + 83, taper: 0.35 });
  }
  // the breach: the channel's water stands in the gap; while it flows it rushes out white
  wash(P, [[g0, top - tb + 8], [g1, top - tb + 8], [g1, y + 2], [g0, y + 2]], PAINT.water, { band: 0, line: 0, smooth: false });
  if (flow < 0.6) {
    for (let k = 0; k < 3; k++) { const yy = lerp(top - tb + 18, y - 16, k / 2); brush(P, [[g0 + 34, yy], [bx, yy - 4], [g1 - 34, yy]], 3, { rgb: shade(PAINT.water, 0.6), alpha: 0.6 * (1 - flow / 0.6), seed: 140 + k, taper: 0.3 }); }
  }
  if (flow > 0.01) {
    const r = prng(91);
    // the rush: curved white strokes pouring over the lip and down through the gap, toward us
    for (let i = 0; i < 18; i++) {
      const fx = lerp(g0 + 12, g1 - 12, (i + 0.5) / 18) + (r() - 0.5) * 12, ph = (t * (1.4 + r()) * (0.4 + flow) + r()) % 1;
      const ya = lerp(top - tb, y - 6, ph * 0.8), yb = Math.min(y + 6, ya + M(0.16 + 0.12 * r())), bend = (fx - bx) * 0.08;
      brush(P, [[fx, ya], [fx + bend, (ya + yb) / 2], [fx + bend * 2.2, yb]], (4 + 3.5 * r()) * flow + 0.5, { rgb: PAINT.white, alpha: 0.95 * Math.min(1, flow * 1.4), seed: 92 + i, taper: 0.45 });
    }
    // the tongue of water pushed out onto the field, white along its edge and curling
    const tw = gw * (0.55 + 0.25 * flow), tl = M(0.22) * flow;
    const tongue = [[bx - tw, y - 2]];
    for (let k = 0; k <= 16; k++) { const a = Math.PI * (k / 16); tongue.push([bx - tw * Math.cos(a), y + tl * Math.sin(a) * (1 + 0.12 * Math.sin(t * 9 + k * 1.7))]); }
    wash(P, tongue, [236, 244, 244], { band: 10, line: 3.5, smooth: true, alpha: 0.95 });
    for (let i = 0; i < 8; i++) {
      const ph = (t * 1.6 + i / 8) % 1, cx = bx + (i - 3.5) * tw * 0.24, cy = y + tl * 0.35 + ph * tl * 0.5, rr = 9 + 8 * Math.sin(ph * Math.PI);
      brush(P, [[cx - rr, cy], [cx - rr * 0.2, cy - rr * 0.8], [cx + rr * 0.6, cy - rr * 0.2], [cx + rr * 0.1, cy + rr * 0.2]], 3, { rgb: shade(PAINT.water, 0.65), alpha: 0.85 * Math.sin(ph * Math.PI), seed: 160 + i, taper: 0.4 });
    }
    // spray thrown up where it lands
    for (let i = 0; i < 9; i++) {
      const ph = (t * 1.3 + i / 9) % 1, sx = bx + (i - 4) * M(0.1) * (0.5 + ph), sy = y - M(0.32) * Math.sin(ph * Math.PI) * flow;
      brush(P, [[sx, sy], [sx + (i - 4) * 5, sy - 6]], 4 * flow, { rgb: PAINT.white, alpha: 0.9 * (1 - ph), seed: 150 + i, taper: 0.5 });
    }
  }
  // the bank either side of the breach: earth heaped round-shouldered, grass on top, wet cut faces
  const mound = (a, b, cutRight) => {
    // seen from a little above, the way a pat painter stacks it: the bank's grassy top as a band,
    // its earthen front below, and the breach's cut walls slanting in toward the floor
    const face = cutRight ? b : a, s = cutRight ? 1 : -1, foot = face + s * M(0.16);
    const shoulder = (xx) => Math.sin(Math.min(1, (cutRight ? xx - a : b - xx) / slope) * Math.PI / 2);
    const lump = (xx) => 4 * Math.sin(xx * 0.011 + a);
    const span = (fn) => { const out = []; for (let k = 0; k <= 22; k++) { const xx = lerp(cutRight ? a : face, cutRight ? face : b, k / 22); out.push(fn(xx)); } return out; };
    const front = span((xx) => [xx, y - (h - lump(xx)) * shoulder(xx)]);
    const back = span((xx) => [xx, y - (h + tb - lump(xx)) * shoulder(xx)]).reverse();
    wash(P, [...front, ...back], [168, 160, 98], { band: 10, line: 4.5, smooth: false });
    const tA = cutRight ? a + slope : face, tB = cutRight ? face : b - slope;
    ticks(P, [tA, top - tb + 4], [tB, top - tb + 4], Math.max(2, Math.round((tB - tA) / M(0.14))), M(0.24), { rgb: shade(PAINT.leaf, 0.85), w: 4, seed: Math.round(a), alpha: 0.9 });
    ticks(P, [tA, top + 2], [tB, top + 2], Math.max(2, Math.round((tB - tA) / M(0.2))), M(0.16), { rgb: PAINT.leaf, w: 3.5, seed: Math.round(a) + 3, alpha: 0.8 });
    const poly = cutRight ? [[a, y], ...front, [foot, y]] : [[foot, y], ...front, [b, y]];
    wash(P, poly, PAINT.mud, { band: 18, line: 5.5, smooth: false });
    // the cut wall: wet dark earth from the top band's back edge down to the floor
    wash(P, [[face, top - tb + 6], [face, top + 4], [foot, y], [foot + s * M(0.12), y], [face + s * M(0.1), top - tb + 10]], shade(PAINT.mud, 0.58), { band: 0, line: 4, smooth: false, alpha: 0.95 });
    for (let i = 0; i < 4; i++) { const yy = lerp(top + 10, y - 10, i / 3), xx = lerp(face, foot, i / 3); brush(P, [[xx + s * 6, yy], [xx + s * 14, yy + 18]], 2.5, { rgb: shade(PAINT.water, 0.5), alpha: 0.6, seed: 170 + i + (cutRight ? 0 : 9) }); }
    const r = prng(Math.round(a) + 7);
    for (let i = 0; i < (b - a) / M(0.4); i++) { const cx = lerp(a + slope, b - slope, r()), cy = top + h * (0.25 + 0.6 * r()); brush(P, [[cx, cy], [cx + 12, cy - 5], [cx + 24, cy]], 2.8, { seed: i, alpha: 0.55 }); }
  };
  mound(x0, g0, true);
  mound(g1, x1, false);
  // earth packed into the gap: a lumpy heap that rises, then slumps as the water takes it
  if (mend > 0.01) {
    const mh = h * mend, r = prng(97), pts = [[g0 - 2, y + 2]];
    for (let i = 0; i <= 8; i++) pts.push([lerp(g0 + 6, g1 - 6, i / 8), y - mh * (0.78 + 0.22 * Math.sin(i * 1.7)) + (r() - 0.5) * 10]);
    pts.push([g1 + 2, y + 2]);
    wash(P, pts, shade(PAINT.mud, 0.85), { band: 12, line: 4.5, smooth: true });
  }
  // the flood: water spread over the field in front of the breach, toward the viewer
  if (flood > 0.01) {
    const fw = M(0.8 + 3.4 * flood), fy = y + M(0.12 + 0.34 * flood), FLOOD = [176, 210, 222];
    wash(P, [[bx - fw, y + 4], [bx + fw, y + 4], [bx + fw * 0.85, fy], [bx - fw * 0.85, fy]], FLOOD, { band: 14, line: 3, alpha: 0.95 });
    ripples(P, bx - fw * 0.7, bx + fw * 0.7, y + 18, fy - 8, t, 0.4 * (0.3 + flow), 99, Math.round(6 + 10 * flood));
  }
}

/** Rice seedlings in rows in front of the bund. p: { w (metres), rows, h (metres high) }. */
export function field(P, p, x, y, t) {
  const w = M(p.w ?? 10), rows = p.rows ?? 3;
  for (let k = 0; k < rows; k++) {
    const yy = y + M(0.12 + k * 0.16), sway = 0.12 * Math.sin(t * 1.2 + k);
    ticks(P, [x - w / 2, yy], [x + w / 2, yy], Math.round((p.w ?? 10) * 6), M((p.h ?? 0.3) * (1 + 0.2 * k)), { rgb: PAINT.paddy, w: 4.5, seed: 101 + k, lean: 0.4, sway, alpha: 0.85 });
  }
}

/** A hermitage hut: mud walls, a thatched roof brushed in long strokes. p: { h (metres to the ridge) }. */
export function hut(P, p, x, y, t) {
  const h = M(p.h ?? 3.4), w = h * 1.25;
  registerScale(P, p.id ?? "hut", "hut", [x, y], [x, y - h], p.h ?? 3.4);
  wash(P, [[x - w * 0.38, y], [x - w * 0.38, y - h * 0.52], [x + w * 0.38, y - h * 0.52], [x + w * 0.38, y]], [228, 196, 150], { band: 18, line: 5.5, smooth: false });
  wash(P, [[x - w * 0.1, y], [x - w * 0.1, y - h * 0.38], [x + w * 0.1, y - h * 0.38], [x + w * 0.1, y]], shade(PAINT.mud, 0.55), { band: 0, line: 4.5, smooth: false });
  const roof = [[x - w * 0.56, y - h * 0.44], [x - w * 0.1, y - h * 0.98], [x + w * 0.1, y - h], [x + w * 0.56, y - h * 0.44]];
  wash(P, roof, [196, 168, 108], { band: 20, line: 6, smooth: true });
  for (let i = 0; i < 14; i++) { const u = i / 13; brush(P, [[lerp(x - w * 0.1, x + w * 0.1, u), y - h * 0.97], [lerp(x - w * 0.5, x + w * 0.5, u), y - h * 0.47]], 2.5, { seed: 110 + i, alpha: 0.55 }); }
}

/** A tree in brush strokes: a curving trunk and a crown of leaf marks. p: { h (metres), seed, lean }. */
export function tree(P, p, x, y, t) {
  const h = M(p.h ?? 7), r = prng(p.seed ?? 3), lean = p.lean ?? 0.1, sway = 0.015 * Math.sin(t * 0.8 + (p.seed ?? 3));
  registerScale(P, p.id ?? `tree${p.seed ?? 3}`, h < M(5) ? "sapling" : "tree", [x, y], [x, y - h], p.h ?? 7);
  const top = [x + h * lean, y - h * 0.62];
  wash(P, [[x - h * 0.04, y], [x - h * 0.02 + h * lean * 0.5, y - h * 0.35], [top[0] - h * 0.015, top[1]], [top[0] + h * 0.015, top[1]], [x + h * 0.02 + h * lean * 0.5, y - h * 0.35], [x + h * 0.045, y]], [140, 100, 70], { band: 10, line: 5, smooth: true });
  P.save(); P.translate(top[0], top[1]); P.rotate(sway);
  const crown = [[0, -h * 0.14, h * 0.2], [-h * 0.16, -h * 0.06, h * 0.14], [h * 0.16, -h * 0.07, h * 0.15], [0, -h * 0.3, h * 0.14]];
  for (const [cx, cy, cr] of crown) {
    const pts = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, rr = cr * (0.85 + 0.15 * Math.sin(i * 2.3 + (p.seed ?? 3))); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    wash(P, pts, PAINT.leaf, { band: 20, line: 0 });
  }
  for (let i = 0; i < 46; i++) {
    const [cx, cy, cr] = crown[i % crown.length], a = r() * Math.PI * 2, d = r() * cr * 0.9;
    const lx = cx + Math.cos(a) * d, ly = cy + Math.sin(a) * d, ang = r() * Math.PI;
    brush(P, [[lx - Math.cos(ang) * 14, ly - Math.sin(ang) * 14], [lx + Math.cos(ang) * 14, ly + Math.sin(ang) * 14]], 7, { rgb: shade(PAINT.leaf, 0.6), alpha: 0.7, seed: i, taper: 0.45 });
  }
  P.restore();
}

/** A plantain (banana) plant, the Bengal painter's favourite: broad torn leaves. p: { h (metres) }. */
export function plantain(P, p, x, y, t) {
  const h = M(p.h ?? 3), sway = 0.04 * Math.sin(t * 1.1 + x * 0.001);
  registerScale(P, p.id ?? "plantain", "sapling", [x, y], [x, y - h], p.h ?? 3);
  wash(P, [[x - h * 0.04, y], [x - h * 0.03, y - h * 0.55], [x + h * 0.03, y - h * 0.55], [x + h * 0.04, y]], [150, 160, 90], { band: 8, line: 4.5, smooth: false });
  for (const [a, l] of [[-2.3, 0.55], [-1.9, 0.6], [-1.3, 0.62], [-0.8, 0.55], [-2.7, 0.4]]) {
    const ang = a + sway, b = [x, y - h * 0.55], tip = [b[0] + Math.cos(ang) * h * l, b[1] + Math.sin(ang) * h * l];
    const n = [-Math.sin(ang), Math.cos(ang)], wd = h * 0.09, mid = [(b[0] + tip[0]) / 2, (b[1] + tip[1]) / 2];
    wash(P, [b, [mid[0] + n[0] * wd, mid[1] + n[1] * wd], tip, [mid[0] - n[0] * wd * 0.6, mid[1] - n[1] * wd * 0.6]], PAINT.leaf, { band: 10, line: 4, smooth: true });
    brush(P, [b, tip], 3, { seed: Math.round(a * 10), alpha: 0.7 });
  }
}

/** Reeds by the water: a clump of tall thin strokes. p: { h (metres), w (metres) }. */
export function reeds(P, p, x, y, t) {
  ticks(P, [x - M((p.w ?? 1) / 2), y], [x + M((p.w ?? 1) / 2), y], Math.round(10 * (p.w ?? 1)), M(p.h ?? 1.2), { rgb: [110, 130, 70], w: 4, seed: 121 + Math.round(x), sway: 0.08 * Math.sin(t * 1.3), lean: 0.5 });
}

/**
 * The far backdrop: a pale band of trees on the horizon, fixed to the screen (far away), and
 * any sky bodies (env.sky) as a vermilion disc, which a Bengal painter uses for the sun.
 * env.backdrop: { rgb (the far trees' wash), rise (how high the band reaches, screen px) }.
 */
export function horizon(P, env, at, groundY) {
  const b = env.backdrop ?? {}, rise = b.rise ?? 90, rgb = paint(b.rgb) ?? [196, 206, 170];
  const pts = [at(-60, groundY + 40)];
  for (let sx = -60; sx <= 1140; sx += 30) pts.push(at(sx, groundY - rise * (0.55 + 0.25 * Math.sin(sx * 0.013) + 0.2 * Math.sin(sx * 0.037 + 1))));
  pts.push(at(1140, groundY + 40));
  wash(P, pts, rgb, { band: 0, line: 0, smooth: true, alpha: 0.55 });
}
export { setBoil, INK };
