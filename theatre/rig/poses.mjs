// The pose library: named poses as pin angles, a walk cycle, and the small motions that keep a
// puppet alive (the sway on its strings, the breath, the settle after a move).
import { drift, mix, lerp, clamp, smooth } from '../core/math.mjs';

// No pose smiles: a face is calm until a film asks for more (puppet's face: { smile: 0.3 }).
// angle sign: negative swings a limb toward the figure's front (+x), positive toward its back
export const POSES = {
  stand: { j: { armB: 10, foreB: -8, armF: -10, foreF: -12, thighB: 3, thighF: -3, shinB: 0, shinF: 0, head: 0, torso: 0 } },
  standHold: { j: { armB: 12, foreB: -6, armF: -18, foreF: -40, thighB: 4, thighF: -4 }, hands: { F: 'fist' } },
  namaste: { j: { armB: -25, foreB: -114, armF: 25, foreF: 137, head: 6, torso: 2, thighB: 3, thighF: -3 }, face: { open: 0.85, brow: 'calm' } },
  bless: { j: { armB: 10, foreB: -10, armF: -40, foreF: -112, head: 0, thighB: 3, thighF: -3 }, face: { open: 0.85 } },
  blessHigh: { j: { armB: 14, foreB: -12, armF: -118, foreF: -22, head: -10, torso: -3, thighB: 3, thighF: -3 }, face: { open: 0.8 } },
  point: { j: { armB: 10, foreB: -6, armF: -84, foreF: -6, head: 0, thighB: 3, thighF: -3 }, face: { brow: 'stern' } },
  lookUp: { j: { armB: 14, foreB: -10, armF: -28, foreF: -30, head: -24, torso: -4, thighB: 3, thighF: -3 }, face: { lookY: -1, brow: 'lift', look: 0.6 } },
  shade: { j: { armB: 12, foreB: -8, armF: -40, foreF: -128, head: -8, torso: -2, thighB: 3, thighF: -3 }, face: { look: 1, brow: 'lift' } },
  shoot: { j: { armF: -92, foreF: 2, armB: -64, foreB: -118, head: -16, torso: -8, thighB: 12, thighF: -16 }, hands: { B: 'fist', F: 'fist' }, face: { brow: 'stern' } },
  shootUp: { j: { armF: -142, foreF: 2, armB: -112, foreB: -86, head: -38, torso: -12, thighB: 12, thighF: -16 }, hands: { B: 'fist', F: 'fist' }, face: { brow: 'stern', lookY: -1 } },
  kneel: { j: { thighF: -86, shinF: 88, thighB: 18, shinB: 96, footB: -70, torso: 4, armB: 8, foreB: -18, armF: -16, foreF: -26 } },
  kneelDrink: { j: { thighF: -92, shinF: 96, thighB: 22, shinB: 104, footB: -70, torso: 50, head: 24, armB: -40, foreB: -20, armF: -62, foreF: -14 }, face: { open: 0.25, lookY: 1 } },
  kneelGrief: { j: { thighF: -90, shinF: 98, thighB: 22, shinB: 100, footB: -70, torso: 22, head: 30, armB: -30, foreB: -110, armF: -40, foreF: -112 }, face: { open: 0.5, brow: 'sad', lookY: 1, look: 0.1 } },
  kneelTouch: { j: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70, torso: 32, head: 20, armB: 6, foreB: -30, armF: -78, foreF: -4 }, face: { open: 0.6, brow: 'sad', lookY: 1 } },
  sit: { j: { thighF: -90, shinF: 158, thighB: -88, shinB: 160, footF: -60, footB: -60, torso: 0, armB: -10, foreB: -40, armF: 6, foreF: -52 } },
  sitTired: { j: { thighF: -122, shinF: 128, thighB: -90, shinB: 160, footB: -60, torso: 12, head: 16, armB: -6, foreB: -40, armF: -46, foreF: -36 }, face: { open: 0.6, brow: 'sad', lookY: 0.6 } },
  lie: { root: { rot: -90 }, j: { thighF: 4, shinF: 6, thighB: -2, shinB: 4, armF: 6, foreF: -6, armB: -8, foreB: -4, head: -4, torso: 0 }, face: { open: 0 } },
  lieCurl: { root: { rot: -90 }, j: { thighF: -20, shinF: 30, thighB: -10, shinB: 24, armF: -20, foreF: -30, armB: 10, foreB: -20, head: 8, torso: 0 }, face: { open: 0 } },
  onLeg: { j: { thighB: -4, thighF: -64, shinF: 140, footF: 10, armB: 14, foreB: -12, armF: -40, foreF: -112, torso: 0 }, face: { open: 0.7 } },
  tapas: { j: { thighB: -4, thighF: -64, shinF: 140, footF: 10, armB: 196, foreB: -14, armF: -166, foreF: -22, torso: 0, head: -4 }, face: { open: 0.15, brow: 'calm' } },
  dare: { j: { armB: 46, foreB: -24, armF: -48, foreF: 4, torso: -6, head: -3, thighB: 9, thighF: -9 }, face: { brow: 'calm' } },
  beaten: { j: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70, torso: 24, head: 26, armB: -14, foreB: -20, armF: -30, foreF: -16 }, face: { open: 0.5, brow: 'sad', lookY: 1 } },
  kneelPray: { j: { thighF: -88, shinF: 90, thighB: 18, shinB: 98, footB: -70, torso: 4, armB: -25, foreB: -114, armF: 25, foreF: 137, head: 2 }, face: { open: 0.6, brow: 'calm' } },
  bow: { j: { torso: 36, head: 18, armB: -25, foreB: -114, armF: 25, foreF: 137, thighB: 4, thighF: -4 }, face: { open: 0.1 } },
};

/** Blend named or literal poses: blend([[pose, weight], ...]). */
export function pose(name) {
  const p = POSES[name];
  if (!p) throw new Error(`no pose ${name}`);
  return p;
}

export function blendPose(a, b, k) {
  const A = typeof a === 'string' ? pose(a) : a;
  const B = typeof b === 'string' ? pose(b) : b;
  return {
    j: mix(A.j || {}, B.j || {}, k),
    root: mix(A.root || {}, B.root || {}, k),
    hands: k < 0.5 ? A.hands : B.hands,
    face: k < 0.5 ? A.face : B.face,
  };
}

/** A walk: the stride swings legs and arms; the body bobs twice a cycle. phase in cycles. */
export function walk(phase, { stride = 1, limp = 0 } = {}) {
  const s = Math.sin(phase * Math.PI * 2);
  const c = Math.cos(phase * Math.PI * 2);
  const a = 24 * stride;
  return {
    j: {
      thighF: -a * s - 4, thighB: a * s + 4,
      shinF: Math.max(0, c) * 34 * stride + 4, shinB: Math.max(0, -c) * 34 * stride + 4,
      footF: 0, footB: 0,
      armF: a * 0.8 * s - 8, armB: -a * 0.8 * s + 10,
      foreF: -14 - Math.max(0, -s) * 16, foreB: -10 - Math.max(0, s) * 16,
      torso: -3 * stride, head: 2 + limp * 3 * s,
    },
    bob: -Math.abs(Math.sin(phase * Math.PI * 2)) * 8 * stride - (limp ? limp * 10 * Math.max(0, s) : 0),
  };
}

export function run(phase, k = 1) {
  const w = walk(phase, { stride: 1.5 * k });
  w.j.torso = -12 * k;
  w.j.foreF = -70; w.j.foreB = -70;
  w.bob *= 1.6;
  return w;
}

/** The life a puppet has on its strings: sway, breath and a slow head drift. */
export function alive(seed, t, amt = 1) {
  return {
    j: {
      torso: drift(seed, t, 0.25) * 2.2 * amt,
      head: drift(seed + 3, t, 0.2) * 4 * amt,
      armF: drift(seed + 5, t, 0.3) * 3 * amt,
      armB: drift(seed + 9, t, 0.28) * 3 * amt,
      foreF: drift(seed + 11, t, 0.33) * 4 * amt,
      foreB: drift(seed + 13, t, 0.31) * 4 * amt,
    },
    dx: drift(seed + 17, t, 0.15) * 3 * amt,
    dy: Math.sin(t * 1.7 + seed) * 2.2 * amt,
  };
}

export function addJ(...ps) {
  const out = {};
  for (const p of ps) for (const [k, v] of Object.entries(p || {})) out[k] = (out[k] || 0) + v;
  return out;
}

export { lerp, clamp, smooth };
