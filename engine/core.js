/**
 * Core helpers: frame size, easing, seeded randomness and canvases. Everything is a pure
 * function of its inputs, so any frame can be rendered in any order (HyperFrames seeks
 * frames out of order across workers). Never use Math.random() or Date.now() in a
 * composition: use prng(seed) instead.
 */
export const W = 1080;
export const H = 1920;

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Unclamped linear interpolation (extrapolates past 0..1 on purpose). */
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
export const smoother = (t) => { const c = clamp01(t); return c * c * c * (c * (c * 6 - 15) + 10); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeIn = (t) => Math.pow(clamp01(t), 3);
/** Anticipation + small overshoot, for things that should land with weight. */
export const easeBack = (t) => {
  const k = clamp01(t), c2 = 0.75 * 1.525;
  return k < 0.5 ? (Math.pow(2 * k, 2) * ((c2 + 1) * 2 * k - c2)) / 2 : (Math.pow(2 * k - 2, 2) * ((c2 + 1) * (k * 2 - 2) + c2) + 2) / 2;
};
/** 0..1 progress of t through [a, b]. */
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));
/** Envelope that is 1 inside [a, b], with fade-in fi and fade-out fo. */
export const win = (t, a, b, fi, fo) => Math.min(ramp(t, a, a + fi), 1 - ramp(t, b - fo, b));
export const frac = (v) => v - Math.floor(v);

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

/** Devanagari text gets Devanagari digits (२०२६, not 2026); Latin text is left alone. */
export function devaDigits(text) {
  return /[ऀ-ॿ]/.test(text) ? String(text).replace(/[0-9]/g, (d) => "०१२३४५६७८९"[+d]) : String(text);
}

export const mkCanvas = (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; };
