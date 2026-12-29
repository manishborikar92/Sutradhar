// What the film's shots and its staging trials share: the terrace at noon, the dream, Karna and the one who has come to ask.
// Karna is always on the left, looking right; whoever wants something of him, or for him, is on the right.
import { W, H } from '../../theatre/core/frame.mjs';
import { lerp, clamp, smooth, inv, drift, prng, rgba, shade, TAU } from '../../theatre/core/math.mjs';
import { INK } from '../../theatre/rig/paint.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { reach } from '../../theatre/rig/reach.mjs';
import { player, put, poseOf, seg, aimHeld, unit, PALM } from '../../theatre/actions/common.mjs';
import { at, place, one, says, step, shape, lampDark as dark } from '../../theatre/stage/scene.mjs';
import { creature } from '../../theatre/stage/puppet.mjs';
import { castOf } from '../../theatre/stage/light.mjs';
import { riverTerrace } from '../../theatre/sets/riverterrace.mjs';
import { bedChamber, couch, bolster } from '../../theatre/sets/bedchamber.mjs';
import { ghats } from '../../theatre/sets/ghats.mjs';
import { nearWater } from '../../theatre/sets/seashore.mjs';
import { battlefield } from '../../theatre/sets/battlefield.mjs';
import { wideSky, skyBank } from '../../theatre/sets/widesky.mjs';
import { blazingSun } from '../../theatre/sets/sunsky.mjs';
import { breastplate, kundala, goldFlakes } from '../../theatre/props/mail.mjs';
import { shakti } from '../../theatre/props/shakti.mjs';
import { vision } from '../../theatre/props/offerings.mjs';
import { godRays, haloRings } from '../../theatre/props/atmosphere.mjs';
import { glowDisc, gradient } from '../../theatre/props/sky.mjs';
import { flame } from '../../theatre/props/lamps.mjs';
import { chandova } from '../../theatre/props/worship.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

/** Where they stand: Karna, the other, the ground, how big a man is, and the noon sun. */
export const KX = 330, IX = 756, G = 1460, M = 1, SUN = [556, 330];
export const terrace = place((fr, t, q) => riverTerrace(fr, t, { ground: G, sun: SUN, ...q }));
export const field = place((fr, t, q) => battlefield(fr, t, { ground: 1480, sun: [820, 700], ...q }));
export const chamber = place((fr, t, q) => bedChamber(fr, t, { ground: 1470, ...q }));
/** The river by night, nobody on its steps. */
export const river = place((fr, t) => ghats(fr, t, { water: 1120, moon: [250, 330], lit: 0, afloat: 0 }), (fr, t) => nearWater(fr, t, { hour: 'night', y: 1372, clear: 0.2 }));
export const night = place((fr, t, q) => wideSky(fr, t, { hour: 'night', light: [540, 700], ...q }));
/** The dream: the sun standing in the night sky, clouds to stand on. sun: [x, y, r], how fierce. */
export const dream = place((fr, t, q) => {
  const [x, y, r] = q.sun ?? [760, 860, 250]; wideSky(fr, t, { hour: 'night', light: [x, y], ground: G + 10 });
  const c = fr.ctx; godRays(fr, c, x, y, { angle: 0, spread: TAU, n: 18, len: 1500, color: '#ffc060', alpha: 0.13, t }); at(c, x, y, (d) => blazingSun(fr, d, r, t, { fierce: q.fierce ?? 0.35 }));
  fr.lit = { ...fr.lit, rim: '#ffd890', shade: [40, 14, 40], warm: 0.3 };
}, (fr, t) => skyBank(fr, t, { hour: 'night', y: G + 110 }));

const pose = (j, face = {}, hands = undefined) => ({ j, face, ...(hands ? { hands } : {}) });
export const DO = {
  // Karna
  stands: pose({ armB: 14, foreB: -12, armF: -10, foreF: -22, torso: -2, head: -3, thighB: 4, thighF: -5 }, { brow: 'calm' }),
  unmoved: pose({ armB: 20, foreB: -16, armF: -8, foreF: -14, torso: -5, head: -7, thighB: 7, thighF: -8 }, { brow: 'calm', open: 0.86 }),
  prays: pose({ armB: -25, foreB: -114, armF: 25, foreF: 137, head: -18, torso: -3, thighB: 3, thighF: -3 }, { open: 0.5, brow: 'calm', lookY: -1 }),
  tells: pose({ armB: 12, foreB: -14, armF: -40, foreF: -70, torso: 0, head: -2 }, { brow: 'calm' }, { F: 'open' }),
  gives: pose({ armB: 26, foreB: -26, armF: -58, foreF: -22, torso: 3, head: 2, thighB: 5, thighF: -6 }, { brow: 'calm', smile: 0.2 }, { F: 'open', B: 'open' }),
  offers: pose({ armB: 58, foreB: -34, armF: -30, foreF: -62, torso: -4, head: -2, thighB: 5, thighF: -6 }, { brow: 'lift', smile: 0.12 }, { F: 'open', B: 'open' }),
  knows: pose({ armB: 16, foreB: -14, armF: -16, foreF: -42, torso: -3, head: -5 }, { brow: 'calm', open: 0.82, smile: 0.62 }),
  demands: pose({ armB: 18, foreB: -16, armF: -74, foreF: -16, torso: 2, head: -2, thighB: 7, thighF: -8 }, { brow: 'stern' }, { F: 'open' }),
  listens: pose({ armB: 16, foreB: -14, armF: -10, foreF: -26, torso: 0, head: 2 }, { brow: 'stern', open: 0.95 }),
  looksHand: pose({ armB: 18, foreB: -20, armF: -44, foreF: -88, torso: 3, head: 13 }, { brow: 'calm', lookY: 0.8, open: 0.8 }),
  // who asks
  bent: pose({ armB: -22, foreB: -52, armF: 6, foreF: -16, torso: 13, head: 2, thighB: 5, thighF: -7, shinF: 6, shinB: 4 }, { brow: 'sad', open: 0.75, lookY: 0.2 }),
  begs: pose({ armB: -22, foreB: -52, armF: -58, foreF: -34, torso: 12, head: 0, thighB: 5, thighF: -7, shinF: 6, shinB: 4 }, { brow: 'sad' }, { F: 'cup' }),
  pointsAt: pose({ armB: -22, foreB: -52, armF: -72, foreF: -10, torso: 11, head: 0, thighB: 5, thighF: -7, shinF: 6, shinB: 4 }, { brow: 'calm' }, { F: 'point' }),
  refuses: pose({ armB: -22, foreB: -52, armF: -40, foreF: -96, torso: 9, head: 8, thighB: 5, thighF: -6 }, { brow: 'stern', open: 0.7 }, { F: 'open' }),
  caught: pose({ armB: -20, foreB: -48, armF: 4, foreF: -20, torso: 2, head: -6 }, { brow: 'lift', open: 1.18 }),
  // Indra, seen
  god: pose({ armB: 12, foreB: -34, armF: -12, foreF: -30, torso: -2, head: 0 }, { brow: 'lift', open: 1.05 }),
  troubled: pose({ armB: 12, foreB: -34, armF: -14, foreF: -36, torso: 3, head: 10 }, { brow: 'sad', lookY: 0.5, open: 0.8 }),
  shows: pose({ armB: 12, foreB: -34, armF: -62, foreF: -62, torso: 0, head: -2 }, { brow: 'calm' }, { F: 'fist' }),
  warns: pose({ armB: 12, foreB: -34, armF: -46, foreF: -92, torso: 2, head: 2 }, { brow: 'sad' }, { F: 'point' }),
  looksAway: pose({ armB: 12, foreB: -30, armF: -8, foreF: -18, torso: -5, head: 25 }, { brow: 'sad', open: 0.35, lookY: 1, look: -1 }),
  // the Sun
  pleads: pose({ armB: 12, foreB: -30, armF: -58, foreF: -40, torso: 6, head: 2 }, { brow: 'sad', open: 1.05 }),
  forbids: pose({ armB: 14, foreB: -36, armF: -66, foreF: -70, torso: 7, head: 0 }, { brow: 'sad', open: 1.15 }, { F: 'open' }),
  lowers: pose({ armB: 10, foreB: -14, armF: -8, foreF: -16, torso: 6, head: 24 }, { brow: 'sad', open: 0.4, lookY: 1 }),
};

/** How much of the mail is still on him: whole until he begins, gone when the last plate comes away. */
export function mailAt(t, S) {
  const a = S.event('begins'), b = S.event('cuts'), z = S.event('last-plate');
  return t < a ? 1 : t < b ? lerp(1, 0.74, (t - a) / (b - a)) : clamp(lerp(0.74, 0, (t - b) / (z - b)));
}
export const karna = (fr, t, S, keys = DO.stands, o = {}) => one(fr, t, S.K, o.x ?? KX, o.y ?? G, o.s ?? M, { seed: 3, keys, mail: mailAt(t, S), ...o });
/** The beggar, leaning on a staff set upright before him; plant: how far before him it stands. */
export function beggar(fr, t, S, keys = DO.bent, o = {}) {
  const x = o.x ?? IX, y = o.y ?? G, s = o.s ?? M, p = player(S.B, x, y, s, { seed: 12, flip: true, hold: { F: null, B: null }, ...o, keys: keys?.j ? [[0, keys]] : keys }), q = poseOf(p, t), H0 = [x - (o.plant ?? 128) * s, y - 392 * s], q1 = reach(S.B, { ...q, hands: { ...q.hands, B: 'fist' } }, 'B', H0, 1), c = fr.ctx;
  c.save(); c.globalAlpha *= o.alpha ?? 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(H0[0] - 3 * s, y + 10 * s); c.quadraticCurveTo(H0[0] + 5 * s, y - 330 * s, H0[0] - 2 * s, y - 640 * s); for (const [w, col] of [[18, INK], [12, '#8a6236'], [3.4, '#b88a52']]) { c.strokeStyle = col; c.lineWidth = w * s; c.stroke(); } c.beginPath(); c.arc(H0[0] - 2 * s, y - 648 * s, 13 * s, 0, TAU); c.fillStyle = '#6e4a28'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3 * s; c.stroke(); c.restore();
  put(fr, p, q1); return q1;
}
export const indra = (fr, t, S, keys = DO.god, o = {}) => one(fr, t, S.I, o.x ?? IX, o.y ?? G, o.s ?? M, { seed: 12, flip: true, keys, hold: { F: null, B: 'vajra' }, ...o });
export const sun = (fr, t, S, keys = DO.pleads, o = {}) => one(fr, t, S.Su, o.x ?? IX, o.y ?? G, o.s ?? M, { seed: 8, flip: true, keys, hold: { F: null, B: 'lotus' }, ...o });

/** Karna with his own hand laid on the gold over his heart; k: 0 where the pose has it .. 1 there. */
export function onHeart(fr, t, S, keys, k, o = {}) {
  const p = player(S.K, o.x ?? KX, o.y ?? G, o.s ?? M, { seed: 3, hold: { F: null, B: null }, keys: keys?.j ? [[0, keys]] : keys, mail: mailAt(t, S), ...o }), q0 = poseOf(p, t), a = S.K.point(q0, 'handF', PALM), b = S.K.point(q0, 'torso', [2, -88]), q = k > 0 ? reach(S.K, q0, 'F', [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], -1) : q0;
  put(fr, p, q); return q;
}

/** Where the mail is being cut, in the frame of his chest: gone 0 at the far shoulder .. 1 at the near hip. */
const edge = (gone) => { const x = lerp(-44, 40, gone); return [x, clamp((212 * gone - 170 - 0.62 * x) / 0.78, -140, -14)]; };
/** Karna cutting his own mail away, the knife in his near hand always at the torn edge. dart: the god's weapon in his other hand. */
export function cutting(fr, t, S, keys, o = {}) {
  const left = o.mail ?? mailAt(t, S), p = player(S.K, o.x ?? KX, o.y ?? G, o.s ?? M, { seed: 3, hold: { F: 'knife', B: null }, keys: keys?.j ? [[0, keys]] : keys, ...o, mail: left }), q0 = { ...poseOf(p, t), hands: { F: 'fist', B: 'fist' } }, u = unit(S.K, q0);
  const E = S.K.point(q0, 'torso', edge(1 - left)), saw = Math.sin(t * 13) * 7 * u * (left < 1 && left > 0 ? 1 : 0), grip = [E[0] + (62 + saw) * u, E[1] + (34 + saw * 0.4) * u], q = aimHeld(S.K, reach(S.K, q0, 'F', grip, -1), 'F', [0, -74], E);
  if (o.dart) { const h = S.K.point(q, 'handB', PALM); at(fr.ctx, ...h, (c) => { c.rotate(-Math.PI / 2 - 0.16); shakti(fr, c, 430 * (o.s ?? M), t, { power: 0.8 }); }); }
  put(fr, p, q);
  const hot = left < 1 && left > 0 ? 1 : 0; glowDisc(fr, fr.ctx, ...E, 170 * u, '#ffd070', 0.4 * hot); glowDisc(fr, fr.ctx, ...E, 60 * u, '#fff0b0', 0.55 * hot);
  return { pose: q, edge: E, left };
}

/** Someone holding the god's weapon upright in a fist: `side` F before the body, B behind it. a: how it leans. */
export function armed(fr, t, S, rig, keys, o = {}) {
  const side = o.side ?? 'F', p = player(rig, o.x ?? KX, o.y ?? G, o.s ?? M, { seed: 3, hold: { F: null, B: null }, keys: keys?.j ? [[0, keys]] : keys, ...(rig === S.K ? { mail: mailAt(t, S) } : {}), ...o }), q0 = poseOf(p, t), q = { ...q0, hands: { ...q0.hands, [side]: 'fist' } }, h = rig.point(q, `hand${side}`, PALM), L = (o.L ?? 430) * (o.s ?? M);
  const dart = () => at(fr.ctx, ...h, (c) => { c.rotate(-Math.PI / 2 + (o.a ?? 0.12) * (p.flip ? -1 : 1)); shakti(fr, c, L, t, { power: o.power ?? 0.9 }); });
  if (side === 'B') dart(); put(fr, p, q); if (side === 'F') { dart(); const hide = new Set(rig.parts.map((z) => z.id).filter((id) => id !== 'handF')); rig.draw(fr.ctx, q, { hide }); }
  return { pose: q, hand: h };
}

/** A gleam where his mail throws its light into his shadow on the paving. */
export function goldInShadow(fr, k = 1, x = KX, g = G) { const { from, lean } = castOf(x, g, SUN), X = x - lean * from * 440, Y = g + 0.3 * 440, c = fr.ctx; at(c, X, Y, (d) => { d.scale(1, 0.4); const z = d.createRadialGradient(0, 0, 6, 0, 0, 90); z.addColorStop(0, rgba('#ffd870', 0.85 * k)); z.addColorStop(1, rgba('#ffd870', 0)); d.fillStyle = z; d.fillRect(-90, -90, 180, 180); }); glowDisc(fr, c, X, Y, 120, '#ffd070', 0.4 * k); }

/** A painted round let down on its thread, as a theatre shows what is spoken of: draw fills it. down: 0 above the picture .. 1 in its place. */
export function round(fr, t, x, y, r, down, seed, draw) {
  if (down <= 0) return; const c = fr.ctx, Y = lerp(-r - 160, y, down), a = drift(seed, t, 0.5) * 0.05 * (0.4 + down) + (1 - down) * 0.12;
  c.save(); c.translate(x, Y); c.rotate(a); c.beginPath(); c.moveTo(0, -r); c.lineTo(0, -r - 1500); c.strokeStyle = 'rgba(40,20,10,0.7)'; c.lineWidth = 4; c.stroke();
  c.beginPath(); c.arc(0, 0, r + 15, 0, TAU); c.fillStyle = '#d8a040'; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); for (let k = 0; k < 28; k++) { const z = k / 28 * TAU; c.beginPath(); c.arc(Math.cos(z) * (r + 8), Math.sin(z) * (r + 8), 3.4, 0, TAU); c.fillStyle = '#8a2f2c'; c.fill(); }
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); draw(c); c.restore(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.restore();
}
/** Ploughed land, a hut, two trees and a cow, for a round of radius r. */
export function landIn(fr, c, r, t, S) {
  c.fillStyle = gradient(c, 0, -r, 0, r, [[0, '#7ab0b0'], [0.45, '#e8dc9c'], [0.46, '#7a9a48'], [1, '#3f5a2c']]); c.fillRect(-r, -r, r * 2, r * 2);
  for (let k = -7; k <= 7; k++) { c.beginPath(); c.moveTo(k * r * 0.07, 0); c.lineTo(k * r * 0.34, r); c.strokeStyle = 'rgba(40,40,16,0.55)'; c.lineWidth = 5; c.stroke(); }
  for (const [x, s] of [[-0.66, 1], [0.7, 0.8]]) { c.beginPath(); c.rect(x * r - 5, -r * 0.2 * s, 10, r * 0.24 * s); c.fillStyle = '#5a3a22'; c.fill(); for (const [dx, dy, q] of [[0, -0.34, 0.2], [-0.13, -0.24, 0.15], [0.13, -0.24, 0.15]]) { c.beginPath(); c.arc((x + dx * s) * r, dy * r * s, q * r * s, 0, TAU); c.fillStyle = '#4f7a3c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); } }
  const p = S.Cow.plant({ t, j: { ...S.Cow.rest?.j }, root: { x: 0, y: 0, scale: r / 330 } }, r * 0.62); S.Cow.draw(c, p, {});
}
/** The king's seat under its umbrella, treasure heaped before it. */
export function realmIn(fr, c, r, t) {
  c.fillStyle = gradient(c, 0, -r, 0, r, [[0, '#4a1a3a'], [0.6, '#a8402c'], [0.62, '#7a3428'], [1, '#3a1820']]); c.fillRect(-r, -r, r * 2, r * 2); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + t * 0.05; c.beginPath(); c.moveTo(0, -r * 0.1); c.lineTo(Math.cos(a) * r * 1.4, -r * 0.1 + Math.sin(a) * r * 1.4); c.lineTo(Math.cos(a + 0.2) * r * 1.4, -r * 0.1 + Math.sin(a + 0.2) * r * 1.4); c.closePath(); c.fillStyle = 'rgba(255,210,120,0.12)'; c.fill(); }
  const box = (x, y, w, h, q, col) => { c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, q); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); };
  c.beginPath(); c.moveTo(-r * 0.3, r * 0.2); c.quadraticCurveTo(-r * 0.42, -r * 0.44, 0, -r * 0.56); c.quadraticCurveTo(r * 0.42, -r * 0.44, r * 0.3, r * 0.2); c.closePath(); c.fillStyle = '#e8b53a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.beginPath(); c.moveTo(-r * 0.2, r * 0.18); c.quadraticCurveTo(-r * 0.28, -r * 0.3, 0, -r * 0.4); c.quadraticCurveTo(r * 0.28, -r * 0.3, r * 0.2, r * 0.18); c.closePath(); c.fillStyle = '#b8322a'; c.fill(); c.stroke();
  box(0, r * 0.3, r * 0.86, r * 0.16, 8, '#e8b53a'); box(0, r * 0.2, r * 0.7, r * 0.1, 14, '#c8402c'); for (const m of [-1, 1]) box(m * r * 0.34, r * 0.52, r * 0.12, r * 0.24, 4, '#d8a040');
  c.save(); c.translate(0, -r * 0.66); c.beginPath(); c.moveTo(-r * 0.44, 0); c.quadraticCurveTo(0, -r * 0.42, r * 0.44, 0); c.closePath(); c.fillStyle = '#f6ecd2'; c.fill(); c.strokeStyle = INK; c.stroke(); for (let k = -4; k <= 4; k++) { c.beginPath(); c.arc(k * r * 0.1, r * 0.03, r * 0.035, 0, TAU); c.fillStyle = '#e2b13a'; c.fill(); } c.restore();
  const z = prng(5); for (let k = 0; k < 46; k++) { c.beginPath(); c.arc((z() - 0.5) * r * 1.5, r * (0.62 + z() * 0.3), r * 0.045, 0, TAU); c.fillStyle = shade('#f0c04a', z() * 0.3 - 0.1); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
}

/** What Karna was as a child: asleep in a basket on the river at night, already in gold. */
export function cradle(fr, t, S, x, y, s) {
  const c = fr.ctx, a = Math.sin(t * 1.6) * 0.035; c.save(); c.translate(x, y); c.scale(s, s); c.rotate(a);
  glowDisc(fr, c, 0, -120, 520, '#ffd070', 0.7); haloRings(c, 0, -120, 250, t, { alpha: 0.5 });
  c.beginPath(); c.moveTo(-270, -70); c.quadraticCurveTo(-220, 92, 0, 98); c.quadraticCurveTo(220, 92, 270, -70); c.closePath(); c.fillStyle = '#a8703a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
  c.save(); c.clip(); for (let k = 0; k < 6; k++) for (let i = -9; i <= 9; i++) { c.beginPath(); c.roundRect(i * 34 + (k % 2) * 17 - 15, -66 + k * 28, 30, 22, 8); c.fillStyle = (i + k) % 2 ? '#c89250' : '#b07a3e'; c.fill(); c.strokeStyle = 'rgba(46,32,16,0.5)'; c.lineWidth = 2.4; c.stroke(); } c.restore();
  c.beginPath(); c.ellipse(0, -72, 262, 40, 0, 0, TAU); c.fillStyle = '#f3e6cc'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  const p = S.Ks.plant({ t, j: { thighF: -26, shinF: 40, thighB: -12, shinB: 30, armF: -30 + 10 * Math.sin(t * 2.2), foreF: -50, armB: 14, foreB: -30, head: -4 }, face: { open: 0, brow: 'calm', smile: 0.4 }, root: { x: 34, y: 0, scale: 0.82, rot: -90 } }, -52); S.Ks.draw(c, p, {}); fr.appear(c, 'karnaShishu', -150, -130, 60);
  c.beginPath(); c.moveTo(-266, -66); c.quadraticCurveTo(0, 26, 266, -66); c.quadraticCurveTo(0, 6, -266, -66); c.closePath(); c.fillStyle = '#d8a45c'; c.fill(); c.stroke(); c.restore();
}

/** Night air drawn over a place seen by day. */
export const nightfall = (fr, k = 1) => { const c = fr.ctx; c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = rgba('#2a3478', 0.86 * k); c.fillRect(-400, -400, W + 800, H + 800); c.restore(); };

export const rigs = () => ({
  K: humanoid(CAST.karna), Ks: humanoid(CAST.karnaShishu), I: humanoid(CAST.indra), B: humanoid(CAST.indraBhikshu), Su: humanoid(CAST.surya), A: humanoid(CAST.arjuna), Kr: humanoid(CAST.krishna),
  P: [0, 1, 2, 3].map((k) => humanoid(CAST.rajkumar(k))), E: humanoid(CAST.villagerElder), D: [0, 1, 2, 3].map((k) => humanoid(CAST.asura(k))), Cow: CAST.cow(),
});
export { at, one, says, step, shape, dark, seg, player, put, poseOf, unit, PALM, reach, vision, breastplate, kundala, goldFlakes, shakti, couch, bolster, godRays, haloRings, glowDisc, flame, creature, chandova, wideSky, skyBank, blazingSun, INK, W, H, lerp, clamp, inv, smooth, drift, prng, rgba, shade, TAU };
