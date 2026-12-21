// Deterministic maths for the theatre: seeded randomness, smooth noise, easing and keyframe tracks.
// Every frame is a pure function of time, so nothing here reads a clock or Math.random().

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export function prng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(...xs) {
  let h = 2166136261 >>> 0;
  for (const x of xs) {
    const s = String(x);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  return h;
}

function lattice(seed, i) {
  let h = Math.imul((i | 0) ^ seed, 0x27d4eb2d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296 * 2 - 1;
}

/** Smooth 1D value noise in [-1, 1]. */
export function noise1(seed, x) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return lattice(seed, i) * (1 - u) + lattice(seed, i + 1) * u;
}

/** Two octaves of noise: a slow drift with a little detail. */
export function drift(seed, t, speed = 0.3) {
  return noise1(seed, t * speed) * 0.75 + noise1(seed + 7, t * speed * 2.3) * 0.25;
}

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (k) => k * k * (3 - 2 * k);
export const smoother = (k) => k * k * k * (k * (k * 6 - 15) + 10);

export const ease = {
  linear: (k) => k,
  in: (k) => k * k * k,
  out: (k) => 1 - (1 - k) ** 3,
  inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2),
  sine: (k) => -(Math.cos(Math.PI * k) - 1) / 2,
  // a puppet's swing: past the mark and back, like a limb on a pin
  back: (k) => {
    const c1 = 1.25, c3 = c1 + 1;
    return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
  },
  // a hanging thing settling on its thread
  settle: (k) => 1 - Math.exp(-6 * k) * Math.cos(9 * k),
};

/** Window 0..1 of `t` between a and b, eased. */
export function span(t, a, b, e = ease.inOut) {
  return e(inv(a, b, t));
}

/** Pulse that rises over `rise`, holds, and falls over `fall`, between a and b. */
export function envelope(t, a, b, rise = 0.3, fall = 0.3) {
  if (t <= a || t >= b) return 0;
  return Math.min(smooth(inv(a, a + rise, t)), smooth(1 - inv(b - fall, b, t)));
}

/**
 * Keyframe track: keys are [t, value, easeName?]. Values may be numbers, arrays or flat objects
 * of numbers; the ease named on a key shapes the move that arrives at it.
 */
export function track(keys) {
  const ks = keys.slice().sort((a, b) => a[0] - b[0]);
  return (t) => {
    if (t <= ks[0][0]) return ks[0][1];
    const last = ks[ks.length - 1];
    if (t >= last[0]) return last[1];
    let i = 1;
    while (ks[i][0] < t) i++;
    const [t0, v0] = ks[i - 1];
    const [t1, v1, e] = ks[i];
    const k = (ease[e || 'inOut'])(inv(t0, t1, t));
    return mix(v0, v1, k);
  };
}

export function mix(a, b, k) {
  if (typeof a === 'number') return a + (b - a) * k;
  if (Array.isArray(a)) return a.map((x, i) => mix(x, b[i], k));
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key] ?? 0, y = b[key] ?? 0;
    out[key] = typeof x === 'number' ? x + (y - x) * k : k < 0.5 ? x : y;
  }
  return out;
}

/** Colour helpers: '#rrggbb' <-> [r,g,b], mixing and shading. */
export function rgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export function hex([r, g, b]) {
  const c = (v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
export function tint(a, b, k) {
  return hex(mix(rgb(a), rgb(b), k));
}
export function shade(a, k) {
  return k >= 0 ? tint(a, '#fff6e0', k) : tint(a, '#140c06', -k);
}
export function rgba(a, alpha) {
  const [r, g, b] = rgb(a);
  return `rgba(${r},${g},${b},${alpha})`;
}
