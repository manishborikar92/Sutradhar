// What the film's shots and its staging trials share: the places, the cast and the things shown.
// Bhima is always on the left, looking right, the way he wants to go; Hanuman is always on the right, across that way,
// looking back at him. The light falls between them, so both faces are lit.
import { W, H } from '../../theatre/core/frame.mjs';
import { drift, lerp, clamp, smooth, inv, prng, rgba, TAU } from '../../theatre/core/math.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { INK } from '../../theatre/rig/paint.mjs';
import { walk } from '../../theatre/rig/poses.mjs';
import { creature } from '../../theatre/stage/puppet.mjs';
import { player, put, poseOf, seg, PALM } from '../../theatre/actions/common.mjs';
import { at, place, one, says, lampDark as dark } from '../../theatre/stage/scene.mjs';
import { plantainGrove, plantain, lensLeaves } from '../../theatre/sets/plantaingrove.mjs';
import { hermitage, creepers } from '../../theatre/sets/hermitage.mjs';
import { battlefield } from '../../theatre/sets/battlefield.mjs';
import { heavenWar } from '../../theatre/sets/heavenwar.mjs';
import { wideSky, skyBank } from '../../theatre/sets/widesky.mjs';
import { seaCliff } from '../../theatre/sets/seacliff.mjs';
import { lankaIsle } from '../../theatre/sets/lanka.mjs';
import { chariotBack, chariotFront, DECK } from '../../theatre/props/chariot.mjs';
import { longTail, on as onTail } from '../../theatre/props/tail.mjs';
import { goldenLotus } from '../../theatre/props/flora.mjs';
import { pothi } from '../../theatre/props/celestial.mjs';
import { glowText } from '../../theatre/props/effects.mjs';
import { petalFall } from '../../theatre/props/worship.mjs';
import { godRays, haloRings, rock } from '../../theatre/props/atmosphere.mjs';
import { glowDisc } from '../../theatre/props/sky.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

/** Where they are in the grove: Bhima's x, the old monkey's x, the ground, and how big. */
export const BH = 265, HA = 765, G = 1500, OLD = 1;
const SUN = [535, 560];
export const grove = place((fr, t, q) => plantainGrove(fr, t, { ground: 1480, sun: SUN, ...q }), (fr, t, q) => { if (q.lens) lensLeaves(fr, t, { hour: q.hour ?? 'day', sides: q.lens }); });
export const home = place((fr, t, q) => hermitage(fr, t, { ground: 1480, sun: SUN, trees: [[40, 70]], home: [900, 0.72], ...q }), (fr, t) => creepers(fr, t, { long: 0.8 }));
export const field = place((fr, t, q) => battlefield(fr, t, { ground: 1500, sun: [980, 800], ...q }));
export const heaven = place((fr, t, q) => heavenWar(fr, t, { mood: 'peace', ground: 1540, light: [560, 640], ...q }));
export const isle = place((fr, t, q) => lankaIsle(fr, t, q));
export const shore = place((fr, t, q) => seaCliff(fr, t, { gold: 1, cave: 0, sun: [1010, 760], ground: 1480, ...q }));
export const above = place((fr, t, q) => wideSky(fr, t, { hour: 'dawn', light: [540, 760], ...q }), (fr, t, q) => { if (q.bank) skyBank(fr, t, { hour: q.hour ?? 'dawn', y: q.bank }); });

export const EMPTY = { hold: { F: null, B: null } };
const pose = (j, face = {}, root = undefined, hands = undefined) => ({ j, face, ...(root ? { root } : {}), ...(hands ? { hands } : {}) });
/** What Bhima does. */
export const DO = {
  proud: pose({ armB: 26, foreB: -52, armF: -24, foreF: -78, torso: -6, head: -6 }, { brow: 'stern' }),
  chest: pose({ armB: 22, foreB: -40, armF: 12, foreF: -128, torso: -7, head: -8 }, { brow: 'stern' }, undefined, { F: 'fist' }),
  roar: pose({ armB: 44, foreB: -64, armF: -58, foreF: -62, torso: -11, head: -17, thighB: 10, thighF: -14 }, { brow: 'stern', mouth: 1 }, undefined, { F: 'fist', B: 'fist' }),
  order: pose({ armB: 18, foreB: -30, armF: -96, foreF: -4, torso: 3, head: 4 }, { brow: 'stern', lookY: 0.5 }, undefined, { F: 'point' }),
  no: pose({ armB: 16, foreB: -40, armF: -52, foreF: -74, torso: -4, head: 3 }, { brow: 'calm', lookY: 0.4 }, undefined, { F: 'open' }),
  heart: pose({ armB: 14, foreB: -20, armF: 6, foreF: -118, torso: -3, head: -10 }, { brow: 'lift', smile: 0.3, lookY: -0.5 }, undefined, { F: 'open' }),
  leaps: pose({ armB: 18, foreB: -30, armF: -132, foreF: -16, torso: -4, head: -14 }, { brow: 'lift', lookY: -0.8 }, undefined, { F: 'open' }),
  smirk: pose({ armB: 18, foreB: -66, armF: -10, foreF: -20, torso: -4, head: 8 }, { brow: 'lift', smile: 0.45, lookY: 0.7 }),
  looksDown: pose({ armB: 12, foreB: -20, armF: -14, foreF: -30, torso: 4, head: 16 }, { brow: 'lift', lookY: 0.9 }),
  ashamed: pose({ armB: 6, foreB: -8, armF: -4, foreF: -10, torso: 10, head: 26 }, { open: 0.45, lookY: 1, brow: 'sad' }),
  pray: pose({ thighF: -88, shinF: 90, thighB: 18, shinB: 98, footB: -70, torso: 7, armB: -25, foreB: -114, armF: 25, foreF: 137, head: 10 }, { open: 0.4, brow: 'sad' }),
  prayUp: pose({ thighF: -88, shinF: 90, thighB: 18, shinB: 98, footB: -70, torso: 0, armB: -25, foreB: -114, armF: 25, foreF: 137, head: -9 }, { open: 1, lookY: -0.6, brow: 'lift' }),
  dazzled: pose({ armB: 18, foreB: -34, armF: -104, foreF: -74, torso: -9, head: -5, thighB: 10, thighF: -8 }, { open: 0, brow: 'sad' }, undefined, { F: 'open' }),
};
/** What the monkey does, on the ground and up. */
export const LIE = {
  sleep: pose({ thighF: -34, shinF: 52, thighB: -8, shinB: 16, armB: 30, foreB: -100, armF: 6, foreF: -62, torso: -8, head: 16 }, { open: 0 }, { rot: 72 }),
  wakes: pose({ thighF: -62, shinF: 22, thighB: -92, shinB: 84, armB: 34, foreB: -24, armF: -4, foreF: -66, torso: 0, head: 12 }, { open: 0.42, look: 1 }, { rot: 44 }),
  up: pose({ thighF: -88, shinF: 20, thighB: -112, shinB: 96, armB: 26, foreB: -10, armF: -20, foreF: -74, torso: 0, head: 6 }, { open: 0.75, look: 1 }, { rot: 18 }),
  waves: pose({ thighF: -88, shinF: 20, thighB: -112, shinB: 96, armB: 26, foreB: -10, armF: -104, foreF: -34, torso: 0, head: 4 }, { open: 0.7, look: 1 }, { rot: 18 }, { F: 'open' }),
  offers: pose({ thighF: -88, shinF: 20, thighB: -112, shinB: 96, armB: 26, foreB: -10, armF: -46, foreF: -16, torso: 5, head: 10 }, { open: 0.75, look: 1, smile: 0.3 }, { rot: 18 }, { F: 'open' }),
  sinks: pose({ thighF: -80, shinF: 40, thighB: -104, shinB: 92, armB: 34, foreB: -6, armF: 4, foreF: -58, torso: 14, head: 28 }, { open: 0.2, brow: 'sad' }, { rot: 14 }),
  blesses: pose({ thighF: -88, shinF: 20, thighB: -112, shinB: 96, armB: 26, foreB: -10, armF: -62, foreF: -68, torso: 3, head: 7 }, { open: 0.85, look: 1, smile: 0.35 }, { rot: 12 }, { F: 'open' }),
};

/** Where his tail lies: from the hip, round behind him, and over a stone and right across the path before Bhima's feet. */
export const TAIL = [[787, 1452], [938, 1478], [1000, 1545], [872, 1598], [660, 1572], [524, 1440], [420, 1388], [314, 1436], [206, 1562], [92, 1566]];
/** The old monkey across the path, his tail first. o: one()'s; flick: 0..1 its tip lifts. */
export function old(fr, t, S, keys, { flick = 0, x = HA, ...o } = {}) { laidTail(fr, t, x, flick); return one(fr, t, S.O, x, G, OLD, { flip: true, seed: 11, keys, ...o }); }
/** The tail by itself, for a shot too near to show whose it is. */
export function laidTail(fr, t, x = HA, flick = 0) {
  const P = TAIL.map((p) => [...p]); P[0][0] += x - HA; P[9][1] -= 46 * flick + 5 * Math.sin(t * 1.3); P[9][0] += 14 * Math.sin(t * 1.1) * (0.3 + flick); P[8][1] -= 12 * flick; 
  at(fr.ctx, 420, 1566, (c) => rock(c, 290, 170, 6, '#76786a')); at(fr.ctx, 336, 1574, (c) => rock(c, 110, 52, 9, '#86846c')); longTail(fr.ctx, P, { w: 60 });
}
/** Hanuman as he is, seated where the old monkey lay; the tail, now red gold, raised behind him. */
export function seated(fr, t, S, keys, o = {}) { glowDisc(fr, fr.ctx, HA + 20, 1240, 560, '#ffc070', 0.4); return one(fr, t, S.Ha, HA, G, OLD, { flip: true, seed: 11, keys, ...o }); }
export const bhima = (fr, t, S, keys, o = {}) => one(fr, t, S.Bh, BH, G, 1, { keys, ...o });

/** Rings of sound going out from a mouth. */
export function shout(fr, x, y, q, { r = 900, color = '#fff0c0', a0 = -0.7, a1 = 0.7 } = {}) { if (q < 0) return; const c = fr.ctx; for (let k = 0; k < 5; k++) { const u = (q * 1.5 - k * 0.2); if (u <= 0 || u >= 1) continue; c.beginPath(); c.arc(x, y, 50 + u * r, a0, a1); c.strokeStyle = rgba(color, 0.5 * (1 - u)); c.lineWidth = 16 * (1 - u) + 3; c.stroke(); } }
/** Leaves torn loose, flying from (x, y). q: seconds since. */
export function torn(c, q, x, y, { n = 26, seed = 5, w = 1100, dir = 1 } = {}) {
  if (q < 0) return; const r = prng(seed);
  for (let i = 0; i < n; i++) { const vx = dir * (0.3 + r()) * w, vy = -(r() * 900 - 200), px = x + (r() - 0.5) * 300 + vx * q, py = y + (r() - 0.5) * 500 + vy * q + 700 * q * q; c.save(); c.translate(px, py); c.rotate(r() * 6 + q * (r() - 0.5) * 14); c.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(q * 7 + i))); c.beginPath(); c.moveTo(-36, 0); c.quadraticCurveTo(0, -20, 40, 0); c.quadraticCurveTo(0, 20, -36, 0); c.fillStyle = ['#5a9a4a', '#c8a84a', '#3a7a42'][i % 3]; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.restore(); }
}
/** A small bird on the wing. */
export function bird(c, x, y, s, t, i = 0, col = '#f4ecd8') { const b = Math.sin(t * 16 + i * 1.7); at(c, x, y, (d) => { d.scale(s, s); d.beginPath(); d.moveTo(-34, 0); d.quadraticCurveTo(-4, -14, 34, 2); d.quadraticCurveTo(0, 14, -34, 0); d.fillStyle = col; d.fill(); d.strokeStyle = INK; d.lineWidth = 3; d.stroke(); d.beginPath(); d.moveTo(-10, -2); d.quadraticCurveTo(-24, -52 * b, 4, -58 * b); d.quadraticCurveTo(10, -26 * b, 12, -2); d.closePath(); d.fill(); d.stroke(); }); }

/** A rope hauled tight between two points. */
export function rope(c, a, b, t) {
  const y = (u) => lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * 10 + Math.sin(t * 40 + u * 9) * 1.6; c.save(); c.lineCap = 'round';
  for (const [w, col] of [[30, INK], [22, '#c8a060']]) { c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(lerp(a[0], b[0], i / 20), y(i / 20)); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  const n = Math.round(Math.abs(b[0] - a[0]) / 22); for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(a[0], b[0], u); c.beginPath(); c.moveTo(x - 7, y(u) + 10); c.lineTo(x + 7, y(u) - 10); c.strokeStyle = 'rgba(70,40,18,0.7)'; c.lineWidth = 3; c.stroke(); }
  c.restore();
}

/** Hanuman crossing the sky: arms out before him, legs behind, his tail up. */
export function flying(fr, t, S, x, y, s, { rot = 62, glow = 1, dark = 0, ...o } = {}) {
  glowDisc(fr, fr.ctx, x, y, 620 * s, '#ffb050', 0.7 * glow);
  const p = one(fr, t, S.Ha, x, y + 330 * s, s, { aloft: true, vast: true, keys: [[0, { root: { rot }, j: { armF: -164, foreF: -10, armB: -150, foreB: -14, thighF: 12, shinF: 16, thighB: 26, shinB: 20, footF: 40, footB: 40, torso: 4, head: -34 }, hands: { F: 'fist', B: 'open' }, face: { brow: 'stern', open: 1 } }]], ...o });
  return p;
}

/** The monkey banner: a red cloth streaming back from the top of its staff, Hanuman himself on it. roar: his mouth and arm. L: its length. */
export function kapiFlag(fr, c, S, t, L, { roar = 0, id = true } = {}) {
  const h = L * 0.62, N = 22, wave = (u) => Math.sin(u * 5.4 - t * 6.4) * L * 0.045 * u + u * u * L * 0.05, up = (u) => [-u * L, wave(u)], low = (u) => [-u * L * (1 - 0.0 * u), h * (1 - 0.1 * u) + wave(u + 0.06)];
  const shape = () => { c.beginPath(); for (let i = 0; i <= N; i++) c.lineTo(...up(i / N)); const e = up(1), f = low(1); c.lineTo(e[0] + L * 0.16, (e[1] + f[1]) / 2); for (let i = N; i >= 0; i--) c.lineTo(...low(i / N)); c.closePath(); };
  c.save(); shape(); const g = c.createLinearGradient(0, 0, -L, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#b8281e' : '#dc4a2c'); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(3, L * 0.008); c.stroke(); c.clip();
  for (const [a, b] of [[0.035, 0.012], [0.075, 0.005]]) { c.strokeStyle = '#f2cf6a'; c.lineWidth = L * b * 1.6; c.beginPath(); for (let i = 0; i <= N; i++) { const p = up(i / N); c.lineTo(p[0], p[1] + L * a); } c.stroke(); c.beginPath(); for (let i = 0; i <= N; i++) { const p = low(i / N); c.lineTo(p[0], p[1] - L * a); } c.stroke(); }
  c.beginPath(); c.arc(-L * 0.46, h * 0.5 + wave(0.46), h * 0.35, 0, TAU); c.fillStyle = 'rgba(255,216,120,0.9)'; c.fill(); c.strokeStyle = '#8a3a1a'; c.lineWidth = L * 0.006; c.stroke();
  const s = h / 640 * 0.86, p = poseOf(player(S.Ha, -L * 0.46, h * 0.93 + wave(0.46), s, { seed: 7, ...EMPTY, keys: [[0, { j: { armB: 40, foreB: -70, armF: lerp(-40, -128, roar), foreF: lerp(-60, -30, roar), thighB: 14, thighF: -24, shinF: 20, torso: -6 * roar, head: -6 - 12 * roar }, hands: { F: 'fist', B: 'fist' }, face: { brow: 'stern', mouth: roar } }]] }), t);
  S.Ha.draw(c, p, {}); if (id) fr.appear(c, 'hanuman', ...S.Ha.point(p, 'head', [10, -40]), 46 * s); c.restore();
}
export const COATS = [['#fbf6ea', '#e8e0d0'], ['#f6efdf', '#dfd4c0'], ['#fffaf0', '#eee4d4'], ['#f2eadb', '#d8ccb8']];
/** Arjuna's chariot, four white horses before it. riders: (y, s) draws who stands in it. */
export function warCar(fr, t, S, x, g, s, { riders = null, run = 0, turn = 0, roar = 0, L = 400, horses = true } = {}) {
  const c = fr.ctx, part = (fn) => at(c, x, g, (d) => { d.scale(s, s); fn(d); });
  part((d) => chariotBack(d, t, { turn, flag: (q) => kapiFlag(fr, q, S, t, L, { roar }) })); riders?.(g - DECK * s, s); part((d) => chariotFront(d, t, { turn, pole: horses ? 470 : 0 }));
  if (horses) S.W.forEach((rig, i) => creature(fr, rig, { t, j: { ...CAST.canter(t * (0.4 + run) + i * 0.21, run) } }, { x: x + (610 + (3 - i) * 40) * s, ground: g + (-36 + i * 20) * s, scale: s * 0.92 }));
}

export function rigs() {
  return { Bh: humanoid(CAST.bhimaVana), O: humanoid(CAST.hanumanVriddha), Ha: humanoid(CAST.hanuman), Dr: humanoid(CAST.draupadiVana), Ar: humanoid(CAST.arjuna), Kr: humanoid(CAST.krishna), D: [0, 1, 2].map((k) => humanoid(CAST.deva(k))), E: [CAST.elephant(), CAST.elephant({ hide: '#6e6a7e', cloth: '#2f6f74' }), CAST.elephant({ hide: '#857c8c', cloth: '#c98a2a' })], Deer: CAST.deer(), W: COATS.map(([coat, mane]) => CAST.horse({ coat, mane })) };
}
export { plantainGrove, plantain, at, one, says, dark, seg, player, put, poseOf, walk, creature, PALM, DECK, CAST, onTail, goldenLotus, pothi, glowText, petalFall, godRays, haloRings, glowDisc, W, H, lerp, clamp, inv, smooth, drift, rgba, TAU };
