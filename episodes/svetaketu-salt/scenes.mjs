// What the film's shots and its staging trials share: the yard by the river at its hours, the pot, the father and the son.
// In the yard the son is always on the left, looking right; his father is on the right by his own door, and the light falls between them.
import { W, H } from '../../theatre/core/frame.mjs';
import { lerp, clamp, smooth, inv, rgba, TAU } from '../../theatre/core/math.mjs';
import { INK } from '../../theatre/rig/paint.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { reach } from '../../theatre/rig/reach.mjs';
import { player, put, poseOf, seg, PALM } from '../../theatre/actions/common.mjs';
import { at, place, one, says, step, lampDark as dark } from '../../theatre/stage/scene.mjs';
import { hermitage, creepers } from '../../theatre/sets/hermitage.mjs';
import { openSea, underSea } from '../../theatre/sets/seashore.mjs';
import { wideSky } from '../../theatre/sets/widesky.mjs';
import { saltLump, waterPot, leafCup, within, grainsAbout, POT } from '../../theatre/props/saltwater.mjs';
import { globe, townToScale } from '../../theatre/props/globe.mjs';
import { pothi } from '../../theatre/props/celestial.mjs';
import { fish, turtle } from '../../theatre/props/sealife.mjs';
import { rock, godRays, haloRings } from '../../theatre/props/atmosphere.mjs';
import { glowText } from '../../theatre/props/effects.mjs';
import { glowDisc } from '../../theatre/props/sky.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

/** Where they stand: the son, his father, the ground, how big a man is; and the pot on its stone. */
export const SX = 345, UX = 760, G = 1450, M = 0.98, POTAT = [555, 1440, 0.47];
const LIGHT = [640, 500];
const yardOf = (hour, sun = LIGHT) => place((fr, t, q) => hermitage(fr, t, { hour, sun, ground: 1390, home: [930, 0.92], trees: [[40, 72]], ...q }), (fr, t, q) => { if (q.near !== false) creepers(fr, t, { hour }); });
export const leaving = yardOf('morning'), yard = yardOf('evening'), night = yardOf('night'), dawn = yardOf('dawn');
/** The way along the river: he goes left as a boy, and comes back right as a man, always towards the light. */
export const road = (hour, sun) => place((fr, t, q) => hermitage(fr, t, { hour, sun, ground: 1390, home: null, trees: [[120, 84], [700, 60], [1010, 92]], ...q }), (fr, t) => creepers(fr, t, { hour, seed: 5 }));
export const sea = place((fr, t, q) => openSea(fr, t, { hour: 'day', sea: 900, light: [760, 480], ...q }));
export const under = place((fr, t, q) => underSea(fr, t, { top: 420, ground: 1500, ...q }));
export const space = place((fr, t, q) => wideSky(fr, t, { hour: 'night', ground: null, light: [860, 380], ...q }));
export const world = place((fr, t, q) => wideSky(fr, t, { hour: 'night', ground: null, earth: 1290, light: [540, 640], ...q }));

const pose = (j, face = {}, hands = undefined) => ({ j, face, ...(hands ? { hands } : {}) });
export const DO = {
  proud: pose({ armB: 26, foreB: -58, armF: -14, foreF: -20, torso: -6, head: -13, thighB: 6, thighF: -7 }, { brow: 'stern', open: 0.8, lookY: 0.3 }),
  knows: pose({ armB: 34, foreB: -78, armF: -52, foreF: -96, torso: -6, head: -14, thighB: 7, thighF: -8 }, { brow: 'lift', open: 0.75, lookY: 0.2, smile: 0.25 }, { F: 'open' }),
  halts: pose({ armB: 14, foreB: -24, armF: -14, foreF: -30, torso: -3, head: -4 }, { brow: 'lift', open: 1.15 }),
  thinks: pose({ armB: 6, foreB: -60, armF: -44, foreF: -122, torso: 2, head: 6 }, { brow: 'sad', lookY: -0.5, look: 0.2 }),
  humbled: pose({ armB: 6, foreB: -10, armF: -6, foreF: -14, torso: 7, head: 22 }, { brow: 'sad', open: 0.55, lookY: 0.8 }),
  admits: pose({ armB: 10, foreB: -18, armF: -34, foreF: -50, torso: 4, head: 8 }, { brow: 'sad', lookY: 0.2 }, { F: 'open' }),
  asks: pose({ armB: -25, foreB: -114, armF: 25, foreF: 137, head: 10, torso: 8, thighB: 3, thighF: -3 }, { brow: 'calm', open: 0.8 }),
  drops: pose({ armB: 12, foreB: -12, armF: -62, foreF: -16, torso: 7, head: 12 }, { brow: 'calm', lookY: 0.8 }, { F: 'open' }),
  peers: pose({ armB: 6, foreB: -40, armF: -30, foreF: -40, torso: 16, head: 24, thighB: 8, thighF: -8 }, { brow: 'lift', lookY: 1, open: 1.1 }, { F: 'open' }),
  feels: pose({ armB: 6, foreB: -40, armF: -42, foreF: -10, torso: 20, head: 22, thighB: 10, thighF: -10 }, { brow: 'lift', lookY: 1, open: 1.15 }, { F: 'open' }),
  holds: pose({ armB: 8, foreB: -50, armF: -38, foreF: -78, torso: 0, head: 6 }, { brow: 'calm', lookY: 0.5 }, { F: 'cup' }),
  salty: pose({ armB: 12, foreB: -46, armF: -30, foreF: -112, torso: -5, head: -8 }, { brow: 'lift', open: 1.3, mouth: 0.45 }, { F: 'cup' }),
  amazed: pose({ armB: -14, foreB: -90, armF: -40, foreF: -84, torso: -5, head: -6 }, { brow: 'lift', open: 1.25, mouth: 0.3, smile: 0.3 }, { F: 'cup', B: 'open' }),
  ownHands: pose({ armB: -30, foreB: -74, armF: -34, foreF: -78, torso: 4, head: 20 }, { brow: 'lift', lookY: 1 }, { F: 'open', B: 'open' }),
  understands: pose({ armB: -26, foreB: -96, armF: -14, foreF: -118, torso: -2, head: -6 }, { brow: 'calm', open: 0.95, smile: 0.35 }, { F: 'open', B: 'open' }),
  opens: pose({ armB: 34, foreB: -18, armF: -34, foreF: -16, torso: -3, head: -14, thighB: 5, thighF: -5 }, { brow: 'calm', open: 0.4, smile: 0.35 }, { F: 'open', B: 'open' }),
  // his father
  waits: pose({ armB: 12, foreB: -12, armF: -10, foreF: -26, torso: 0, head: 0 }, { brow: 'calm', smile: 0.15 }),
  waves: pose({ armB: 12, foreB: -10, armF: -120, foreF: -26, torso: -2, head: -4 }, { brow: 'calm', smile: 0.3 }, { F: 'open' }),
  welcomes: pose({ armB: 26, foreB: -28, armF: -58, foreF: -26, torso: 2, head: 2 }, { brow: 'calm', smile: 0.35 }, { F: 'open', B: 'open' }),
  speaks: pose({ armB: 10, foreB: -16, armF: -46, foreF: -62, torso: 1, head: 2 }, { brow: 'calm' }, { F: 'open' }),
  oneThing: pose({ armB: 10, foreB: -16, armF: -58, foreF: -92, torso: 1, head: 0 }, { brow: 'calm', smile: 0.15 }, { F: 'point' }),
  shows: pose({ armB: 12, foreB: -14, armF: -50, foreF: -8, torso: 5, head: 10 }, { brow: 'calm', lookY: 0.6 }, { F: 'point' }),
  tender: pose({ armB: 4, foreB: -70, armF: -52, foreF: -40, torso: 5, head: 6 }, { brow: 'calm', smile: 0.35 }, { F: 'open' }),
};

export const son = (fr, t, S, keys = 'stand', o = {}) => one(fr, t, S.Sv, o.x ?? SX, o.y ?? G, o.s ?? M, { seed: 3, keys, ...o });
export const father = (fr, t, S, keys = DO.waits, o = {}) => one(fr, t, S.U, o.x ?? UX, o.y ?? G, o.s ?? M, { seed: 12, flip: true, keys, ...o });

/** The pot in the yard, on its stone. */
export const pot = (fr, t, o = {}) => at(fr.ctx, POTAT[0], POTAT[1], (c) => { at(c, 0, 74, (d) => rock(d, 290, 128, 5, '#8a8290')); waterPot(fr, c, POTAT[2], t, o); });
/** The pot by itself, cut open, large, on the dark cloth. */
export const BIG = [540, 1330, 1.72];
export const inside = (fr, t, o = {}) => at(fr.ctx, BIG[0], BIG[1], (c) => { c.beginPath(); c.ellipse(0, 6, 330, 30, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,0.4)'; c.fill(); waterPot(fr, c, BIG[2], t, { cut: true, ...o }); });
/** The lump let go over the pot at `e`: where it is, how much is left of it. Give both to `inside`. */
export function falling(fr, t, e, { gone = 1e9, size = 96, from = -560 } = {}) {
  const q = t - e, y = q < 0 ? from : q < 0.24 ? lerp(from, POT.brim, (q / 0.24) ** 2) : lerp(POT.brim, POT.foot - 26, 1 - Math.exp(-(q - 0.24) * 1.7)), x = 14 * Math.sin(Math.max(0, q) * 2.4), left = 1 - clamp((t - gone) / 1.7);
  const lump = (c) => at(c, x, y, (d) => { d.rotate(Math.min(q > 0 ? q * 0.8 : 0, 0.5)); saltLump(fr, d, size, { left, glow: 0.3 }); });
  const drops = (c) => { const z = q - 0.24; if (z < 0 || z > 0.9) return; for (let i = 0; i < 12; i++) { const a = (i / 11 - 0.5) * 1.7, v = 330 + (i * 97) % 170; c.beginPath(); c.arc(Math.sin(a) * v * z * 0.7, POT.brim - Math.cos(a) * v * z + 620 * z * z, 6 * (1 - z), 0, TAU); c.fillStyle = 'rgba(214,244,250,0.95)'; c.fill(); } };
  const bubbles = (c) => { const z = q - 0.3; if (z < 0 || z > 2.4) return; for (let i = 0; i < 16; i++) { const u = z - i * 0.07; if (u < 0) continue; const by = y - u * 150 - 10; if (by < POT.brim + 6) continue; c.beginPath(); c.arc(x + Math.sin(i * 2.3 + u * 5) * (10 + i), by, 3 + (i % 4) * 1.6, 0, TAU); c.strokeStyle = 'rgba(240,255,255,0.8)'; c.lineWidth = 2; c.stroke(); } };
  return { x, y, left, before: y < POT.brim ? lump : null, inside: (c) => { bubbles(c); if (y >= POT.brim) lump(c); }, drops };
}

/** The leaf cup in his hand, and the hand brought to his mouth. k: 0 at the chest .. 1 drinking. */
export function sips(fr, t, S, keys, k, o = {}) {
  const p = player(S.Sv, o.x ?? SX, o.y ?? G, o.s ?? M, { seed: 3, hold: { F: null, B: null }, keys: keys?.j ? [[0, keys]] : keys }), q0 = poseOf(p, t), palm = S.Sv.point(q0, 'handF', PALM), lips = S.Sv.point(q0, 'head', [46, 18]);
  const q = k > 0 ? reach(S.Sv, q0, 'F', [lerp(palm[0], lips[0], k), lerp(palm[1], lips[1], k)]) : q0; put(fr, p, q);
  const h = S.Sv.point(q, 'handF', PALM); at(fr.ctx, h[0], h[1] - 14 * p.scale, (c) => { c.rotate(-0.5 * k); leafCup(c, 0.92 * p.scale, 1 - 0.7 * k); }); return q;
}

/** Him behind the great pot, his hand held out over its mouth: the palm at `to`. */
export function overPot(fr, t, S, to, keys = DO.drops) {
  const p = player(S.Sv, 205, 1190, 1.3, { seed: 3, hold: { F: null, B: null }, keys: [[0, keys]] }), q = reach(S.Sv, poseOf(p, t), 'F', to); put(fr, p, q); return S.Sv.point(q, 'handF', PALM);
}
/** Him on a rock with the sea before him. */
export const onRock = (fr, t, S, keys) => { at(fr.ctx, 250, 1590, (c) => rock(c, 620, 230, 8, '#7a7a84')); return one(fr, t, S.Sv, 270, 1440, 0.9, { seed: 3, keys }); };

/** What he has learned, about his head: the four Vedas. amt(k): how clearly each is there; open: how far their leaves are fanned. */
const VEDAS = [['ऋग्वेद', -196, -96, -0.3], ['यजुर्वेद', -84, -214, -0.1], ['सामवेद', 104, -214, 0.12], ['अथर्ववेद', 214, -92, 0.3]];
export const vedas = (fr, t, [x, y], s, amt, open = 0) => VEDAS.forEach(([name, dx, dy, a], k) => { const q = clamp(amt(k)); if (q <= 0.01) return; at(fr.ctx, x + dx * s, y + dy * s + Math.sin(t * 1.3 + k) * 7 + (1 - q) * 50, (c) => { c.globalAlpha *= q; c.rotate(a); glowDisc(fr, c, 0, 0, 150 * s, '#ffd890', 0.4 * q); pothi(fr, c, 176 * s, name, t, { glow: 0.7 * q, open, fan: 0.12 }); }); });

/** A figure of the cast filled with the grains. */
export const filled = (fr, t, rig, p, o = {}) => within(fr, (c) => rig.draw(c, p, {}), t, { veil: 0.76, ...o });

export const rigs = () => ({ Sv: humanoid(CAST.svetaketu), Bo: humanoid(CAST.svetaketuBala), U: humanoid(CAST.uddalaka), Vi: humanoid(CAST.villager), De: CAST.deer(), El: CAST.elephant(), Sw: CAST.swan() });
export { at, one, says, step, dark, seg, player, put, poseOf, PALM, saltLump, waterPot, leafCup, within, grainsAbout, POT, globe, townToScale, fish, turtle, godRays, haloRings, glowText, glowDisc, hermitage, W, H, INK, lerp, clamp, inv, smooth, rgba, TAU };
