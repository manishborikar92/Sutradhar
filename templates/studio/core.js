/**
 * Sutradhar Studio core: math, easing, seeded randomness, colour and path helpers.
 * Everything is a pure function of its inputs, so any frame can be rendered in any
 * order (HyperFrames seeks frames out of order across workers). Never use
 * Math.random() or Date.now() in a composition: use prng(seed) instead.
 */
export const W = 1080;
export const H = 1920;
export const HORIZON_Y = 1142;
export const SAFE = { top: 288, left: 48, right: 888, captionTop: 1244, captionBottom: 1395 };

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Unclamped linear interpolation (extrapolates past 0..1 on purpose). */
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
export const smoother = (t) => { const c = clamp01(t); return c * c * c * (c * (c * 6 - 15) + 10); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeIn = (t) => Math.pow(clamp01(t), 3);
export const easeInOut = (t) => { const c = clamp01(t); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
/** Anticipation + small overshoot, for things that should land with weight. */
export const easeBack = (t) => {
  const k = clamp01(t), c2 = 0.75 * 1.525;
  return k < 0.5 ? (Math.pow(2 * k, 2) * ((c2 + 1) * 2 * k - c2)) / 2 : (Math.pow(2 * k - 2, 2) * ((c2 + 1) * (k * 2 - 2) + c2) + 2) / 2;
};
/** Damped spring settle: 0 -> 1 with a decaying wobble (for impacts and pops). */
export const spring = (t, freq = 3.2, damp = 5.5) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(freq * 2 * Math.PI * t));
/** 0..1 progress of t through [a, b]. */
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));
/** Envelope that is 1 inside [a, b], with fade-in fi and fade-out fo. */
export const win = (t, a, b, fi, fo) => Math.min(ramp(t, a, a + fi), 1 - ramp(t, b - fo, b));
export const frac = (v) => v - Math.floor(v);

export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp01(t));
export const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp01(a).toFixed(3)})`;

/** mulberry32: small, fast, deterministic PRNG. Same seed, same sequence. */
export function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Smooth deterministic noise in about -1..1, for camera shake and wobble. */
export const shakeN = (t, s) => Math.sin(t * 37.1 + s) * 0.5 + Math.sin(t * 23.7 + s * 2.1) * 0.3 + Math.sin(t * 61.3 + s * 3.7) * 0.2;
/** Slow organic drift in about -1..1 (handheld float, breathing). */
export const driftN = (t, s) => Math.sin(t * 0.71 + s) * 0.6 + Math.sin(t * 1.37 + s * 1.9) * 0.4;

/** Catmull-Rom spline through pts, with an arc-length table for even-speed travel. */
export function catmull(pts, samples = 12) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < samples; s++) {
      const t = s / samples, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  let L = 0;
  const lens = [0];
  for (let i = 1; i < out.length; i++) { L += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]); lens.push(L); }
  return { pts: out, lens, L };
}
/** Point [x, y, angle] at fraction u (0..1) of a catmull() path's length. */
export function pathAt(path, u) {
  const target = clamp01(u) * path.L;
  let lo = 0, hi = path.lens.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.lens[m] < target) lo = m; else hi = m; }
  const seg = Math.max(1e-6, path.lens[hi] - path.lens[lo]);
  const k = (target - path.lens[lo]) / seg;
  const a = path.pts[lo], b = path.pts[hi];
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
}

/**
 * Keyframe track for any number or array: keys = [[t, value, ease?], ...].
 * Holds the first/last value outside the range. ease defaults to smoother.
 */
export function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1, e] = keys[i + 1];
    if (t < t1) {
      const k = (e || smoother)((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], k)) : lerp(v0, v1, k);
    }
  }
  return keys[keys.length - 1][1];
}

export const mkCanvas = (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; };
