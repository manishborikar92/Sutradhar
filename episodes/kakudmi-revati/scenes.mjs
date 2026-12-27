// What the film's shots and its staging trials share: the places, the cast and the things shown.
// In Brahma's hall the king and Revati are always on the left, looking right and up; Brahma is on the right, on his lotus, and the
// light is his; the singers sit between. At home and on the shore the light falls between the king and whoever he faces.
import { W, H } from '../../theatre/core/frame.mjs';
import { lerp, clamp, smooth, inv, rgba, TAU } from '../../theatre/core/math.mjs';
import { humanoid, crownTurban } from '../../theatre/rig/humanoid.mjs';
import { POSES } from '../../theatre/rig/poses.mjs';
import { player, put, poseOf, seg, PALM } from '../../theatre/actions/common.mjs';
import { at, place, one, says, step, shape, lotusThrone, lampDark as dark } from '../../theatre/stage/scene.mjs';
import { brahmaHall, brahmaEdge, hangingLamps } from '../../theatre/sets/brahmaloka.mjs';
import { seaCity, seaPalace } from '../../theatre/sets/seacity.mjs';
import { ageLand } from '../../theatre/sets/ageland.mjs';
import { seaShore } from '../../theatre/sets/seashore.mjs';
import { farmland } from '../../theatre/sets/farmland.mjs';
import { mountain, snowfall } from '../../theatre/sets/mountain.mjs';
import { wideSky } from '../../theatre/sets/widesky.mjs';
import { altar } from '../../theatre/sets/sacrificehall.mjs';
import { veena, mridanga, cymbal, song } from '../../theatre/props/music.mjs';
import { yugaWheel, beads } from '../../theatre/props/yuga.mjs';
import { navSat, dial } from '../../theatre/props/navsat.mjs';
import { mandapa } from '../../theatre/props/mandapa.mjs';
import { diya } from '../../theatre/props/lamps.mjs';
import { marigolds, lotusFlower } from '../../theatre/props/flora.mjs';
import { vision } from '../../theatre/props/offerings.mjs';
import { glowText } from '../../theatre/props/effects.mjs';
import { godRays, haloRings, rock } from '../../theatre/props/atmosphere.mjs';
import { glowDisc } from '../../theatre/props/sky.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

/** Where they stand in the hall: the king, Revati, the ground, and how big a man is. Brahma's place, and the singers'. */
export const KX = 195, RX = 390, G = 1560, M = 0.92, F = 0.87, BR = [745, 1100, 0.9];
const PLAYERS = [[528, 1440, 0.62, false], [745, 1475, 0.62, true], [952, 1440, 0.62, true]];
const SHINE = [745, 640], NOON = [560, 560];
export const hall = place((fr, t, q) => brahmaHall(fr, t, { ground: 1480, light: SHINE, ...q }), (fr, t, q) => { if (q.lamps !== false) hangingLamps(fr, t, [130, 950]); });
/** The rim of the hall with the earth below; o.days: how many days have gone by there. */
export const edge = place((fr, t, q) => brahmaEdge(fr, t, { ground: 1190, earth: 1420, light: [860, 460], ...q }));
export const city = place((fr, t, q) => seaCity(fr, t, { at: [540, 1180], ...q }));
export const palace = place((fr, t, q) => seaPalace(fr, t, { ground: 1470, light: NOON, seat: [560, 0.9], ...q }));
export const ages = place((fr, t, q) => ageLand(fr, t, { ground: 1300, ...q }));
/** The way out of the palace to the water steps, the morning ahead. */
export const porch = place((fr, t, q) => seaPalace(fr, t, { ground: 1470, light: [940, 560], seat: null, ...q }));
export const shore = place((fr, t, q) => seaShore(fr, t, { hour: 'day', ground: 1460, light: NOON, ...q }));
export const canopy = place((fr, t, q) => { seaShore(fr, t, { hour: 'dusk', ground: 1460, light: [540, 700], ...q }); mandapa(fr.ctx, 540, 1500, 900, 900, t); }, (fr, t) => { mandapa(fr.ctx, 540, 1500, 980, 900, t, true); });
export const field = place((fr, t, q) => farmland(fr, t, { ground: 1460, moon: [840, 330], side: -1, ...q }));
export const peak = place((fr, t, q) => mountain(fr, t, { ground: 1480, moon: [780, 420], ...q }), (fr, t) => snowfall(fr, t, { n: 70, wind: 0.2 }));
export const orbit = place((fr, t, q) => wideSky(fr, t, { hour: 'night', ground: null, earth: 1280, light: [860, 420], ...q }));

const pose = (j, face = {}, hands = undefined) => ({ j, face, ...(hands ? { hands } : {}) });
const SIT = POSES.sit.j;
/** Someone seated, with something else done from the waist up. */
export const seated = (j = {}, face = {}, hands) => pose({ ...SIT, ...j }, face, hands);
export const DO = {
  proud: pose({ armB: 26, foreB: -54, armF: -12, foreF: -16, torso: -4, head: -6, thighB: 6, thighF: -7 }, { brow: 'calm' }),
  asks: pose({ armB: 12, foreB: -10, armF: -50, foreF: -44, torso: 2, head: -4 }, { brow: 'lift' }, { F: 'open' }),
  begins: pose({ armB: 12, foreB: -10, armF: -84, foreF: -30, torso: 3, head: -12 }, { brow: 'lift', mouth: 0.5, lookY: -0.6 }, { F: 'open' }),
  holdsBack: pose({ armB: 10, foreB: -8, armF: -24, foreF: -70, torso: -3, head: -4 }, { brow: 'calm', lookY: -0.4 }, { F: 'open' }),
  counts: pose({ armB: -30, foreB: -78, armF: -58, foreF: -58, torso: 1, head: -10 }, { brow: 'lift', lookY: -0.5 }, { F: 'open', B: 'open' }),
  dread: pose({ armB: -20, foreB: -96, armF: -38, foreF: -104, torso: -9, head: -12, thighB: 7, thighF: -9 }, { brow: 'sad', open: 1.18, mouth: 0.5, lookY: -0.6 }, { F: 'open', B: 'open' }),
  falls: pose({ armB: 6, foreB: -8, armF: -4, foreF: -8, torso: 9, head: 22 }, { brow: 'sad', open: 0.6, lookY: 0.8 }),
  shy: pose({ armB: 6, foreB: -56, armF: -8, foreF: -70, torso: 3, head: 14 }, { brow: 'calm', lookY: 0.6, open: 0.75 }),
  grieves: pose({ armB: -16, foreB: -92, armF: -24, foreF: -122, torso: 6, head: 16 }, { brow: 'sad', open: 0.6, lookY: 0.5 }, { F: 'open', B: 'open' }),
  welcomes: pose({ armB: 24, foreB: -26, armF: -64, foreF: -20, torso: 2, head: 2 }, { brow: 'calm', smile: 0.25 }, { F: 'open', B: 'open' }),
  leads: pose({ armB: 38, foreB: -10, armF: -30, foreF: -20, torso: 2, head: 0 }, { brow: 'calm' }, { B: 'open' }),
  looksUp: pose({ armB: 12, foreB: -10, armF: -18, foreF: -24, torso: -5, head: -24 }, { brow: 'lift', lookY: -1, look: 0.7 }),
  peers: pose({ armB: 8, foreB: -40, armF: -24, foreF: -60, torso: 7, head: -26 }, { brow: 'lift', lookY: -1, look: 0.8 }, { F: 'open' }),
  mighty: pose({ armB: 128, foreB: 22, handB: -150, armF: -14, foreF: -46, torso: -5, head: -8, thighB: 10, thighF: -13 }, { brow: 'calm' }, { F: 'fist' }),
  rests: pose({ armB: 12, foreB: -6, armF: -16, foreF: -34, torso: -2, head: -2 }, { brow: 'calm' }),
  // Brahma, on his lotus
  listens: seated({ head: -6, torso: -2, armF: -10, foreF: -40 }, { open: 0, brow: 'calm' }),
  wakes: seated({ head: 6, torso: 2 }, { open: 1, brow: 'lift', lookY: 0.5 }),
  speaks: seated({ head: 6, torso: 3, armF: -62, foreF: -46 }, { brow: 'calm', lookY: 0.4 }, { F: 'open' }),
  grave: seated({ head: 10, torso: 4, armF: -40, foreF: -92 }, { brow: 'sad', lookY: 0.5 }, { F: 'open' }),
  sends: seated({ head: 6, torso: 4, armF: -78, foreF: -8 }, { brow: 'calm', lookY: 0.4 }, { F: 'point' }),
};
/** He laughs: head thrown back, shoulders shaking. */
export const laughs = (t) => { const s = Math.sin(t * 21); return seated({ head: -20 + 4 * s, torso: -9 + 2.4 * s, armF: 10 + 3 * s, foreF: -96, armB: -4, foreB: -60 }, { open: 0.25, brow: 'lift', mouth: 0.7 + 0.3 * s, smile: 0.9 }); };

const K0 = { seed: 3 }, R0 = { seed: 8 };
export const king = (fr, t, S, keys = 'stand', o = {}) => one(fr, t, S.K, o.x ?? KX, o.y ?? G, o.s ?? M, { ...K0, keys, ...o });
export const revati = (fr, t, S, keys = 'stand', o = {}) => one(fr, t, S.R, o.x ?? RX, o.y ?? G + 6, o.s ?? F, { ...R0, keys, ...o });
export const brahma = (fr, t, S, keys = DO.listens, o = {}) => lotusThrone(fr, t, S.B, ...BR, { flip: true, seed: 11, keys: keys?.j ? [[0, keys]] : keys, ...o });

/** His lotus at the edge of a closer shot, where he himself is out of the picture. */
export const lotus = (fr, t) => at(fr.ctx, BR[0], BR[1] + 112 * BR[2] + Math.sin(t * 0.9) * 8 * BR[2], (d) => { for (const [dx, k] of [[-150, 0.86], [150, 0.86], [-78, 0.95], [78, 0.95], [0, 1]]) at(d, dx * BR[2], 0, (q) => lotusFlower(q, 190 * BR[2] * k, 1.3)); });

/** The singers at their places, playing. k: 1 playing .. 0 their hands still. */
export function singers(fr, t, S, k = 1, list = PLAYERS) {
  const c = fr.ctx, beat = (r, ph = 0) => Math.max(0, Math.sin(t * r + ph)) ** 3 * k;
  list.forEach((q, i) => {
    if (!q) return; const [x, y, s, flip] = q, lo = { vast: true, flip, seed: 50 + i, hold: { F: null, B: null } }, sway = 5 * Math.sin(t * 2.2 + i) * k, m = flip ? -1 : 1;
    const keys = [
      seated({ torso: sway * 0.5, head: 8 + sway, armB: -30, foreB: -66, armF: -40 - 10 * beat(9), foreF: -66 + 22 * beat(9) }, { open: 0.45 }),
      seated({ torso: sway * 0.4, head: 4 - sway, armB: 8 - 14 * beat(7), foreB: -80 + 34 * beat(7), armF: -44 - 14 * beat(7, 2), foreF: -44 + 34 * beat(7, 2) }, { open: 0.7 }),
      seated({ torso: sway * 0.4, head: -10 + sway, armB: -20, foreB: -104, armF: -8 - 8 * beat(3.6), foreF: -112 + 8 * beat(3.6) }, { open: 0.35, mouth: k * (0.4 + 0.5 * Math.abs(Math.sin(t * 2.7))) }),
    ][i];
    const p = one(fr, t, S.Ga[i], x, y, s, { ...lo, keys: [[0, keys]] }), chest = S.Ga[i].point(p, 'torso', [14, -44]);
    if (i === 0) at(c, chest[0] + 26 * s * m, chest[1] + 30 * s, (d) => { d.scale(m, 1); d.rotate(-0.72); veena(d, 400 * s, t, beat(9)); });
    if (i === 1) at(c, chest[0] + 20 * s * m, chest[1] + 60 * s, (d) => { d.scale(m, 1); mridanga(d, 280 * s, beat(7)); });
    if (i === 2) { const h = S.Ga[i].point(p, 'handF', PALM); for (const w of [-1, 1]) at(c, h[0] + w * (12 + 26 * (1 - beat(3.6))) * s, h[1], (d) => { d.scale(w, 1); cymbal(d, 34 * s); }); }
  });
}
/** The song going up from the singers to Brahma. */
export const music = (fr, t, k = 1) => song(fr, fr.ctx, (u) => [lerp(600, 735, u) - 190 * Math.sin(u * Math.PI), lerp(1240, 560, u)], t, { k, wide: 44 });

/** The song as it is heard from the rim: ribbons out of the light at the right. */
export const drifts = (fr, t, k = 1) => song(fr, fr.ctx, (u) => [lerp(1240, 120, u), lerp(560, 760, u) - 90 * Math.sin(u * 4)], t, { k: 0.8 * k, wide: 50 });

/** The princes he has in his heart, seen over his head. amt(i): how clearly each is there. */
export const SUITORS = [[92, 940, 0], [232, 868, 1], [380, 868, 2], [520, 940, 3]];
export const suitors = (fr, t, S, amt, lift = 0) => SUITORS.forEach(([x, y, k]) => { const a = clamp(amt(k)); vision(fr, S.P[k], k % 2 ? [[0, DO.proud]] : 'stand', t, x, y - lift, 0.5, { amt: a, r: 250, color: ['#ffd8a0', '#c8f0c0', '#ffe8c0', '#d8c8ff'][k] }); });
/** Someone gone to dust: grains blown off to the right. q: 0..1. */
export function dust(c, x, y, q, h = 300, col = '#ffdca0', seed = 1) { if (q <= 0 || q >= 1) return; for (let i = 0; i < 90; i++) { const a = Math.sin(i * 12.9898 + seed) * 43758.5453, r = a - Math.floor(a), b = Math.sin(i * 78.233 + seed) * 12543.123, z = b - Math.floor(b), px = x + (r - 0.5) * h * 0.34 + q * q * (120 + z * 340), py = y - z * h - q * (40 + r * 170); c.beginPath(); c.arc(px, py, (2 + r * 4) * (1 - q * 0.6), 0, TAU); c.fillStyle = rgba(col, (1 - q) * 0.9); c.fill(); } }

/** A stair of light: step i of it, from [x0, y0] to [x1, y1]. */
export const stair = ([x0, y0], [x1, y1], n = 15) => (i) => { const u = i / (n - 1), s = lerp(1, 0.4, u); return { x: lerp(x0, x1, u), y: lerp(y0, y1, u ** 0.86), s }; };
export function stairs(fr, t, way, n = 15, k = 1) { const c = fr.ctx; for (let i = n - 1; i >= 0; i--) { const p = way(i), w = 330 * p.s, h = 34 * p.s; at(c, p.x, p.y, (d) => { d.globalAlpha *= k; d.beginPath(); d.moveTo(-w / 2, 0); d.quadraticCurveTo(0, -h * 0.7, w / 2, 0); d.lineTo(w * 0.42, h); d.quadraticCurveTo(0, h * 1.6, -w * 0.42, h); d.closePath(); const g = d.createLinearGradient(0, -h, 0, h * 1.6); g.addColorStop(0, '#fff6d8'); g.addColorStop(1, '#e0a060'); d.fillStyle = g; d.fill(); d.strokeStyle = 'rgba(70,40,30,0.8)'; d.lineWidth = 3; d.stroke(); }); glowDisc(fr, c, p.x, p.y, w * 0.7, '#ffe2a0', 0.22 * k); } }

/** The clocks: the one in the sky and the one on the ground, set together and never together again. */
export const skyTime = (t) => 0.08 + (t - 94) * 0.05, groundTime = (t) => 0.08 + (t - 94) * 0.036;

export const rigs = () => ({ K: humanoid(CAST.kakudmi), Kv: humanoid(CAST.kakudmiVana), R: humanoid(CAST.revati), B: humanoid(CAST.brahma), Ba: humanoid(CAST.balarama), Ga: [0, 1, 2].map((k) => humanoid(CAST.gandharva(k))), P: [0, 1, 2, 3].map((k) => humanoid(CAST.rajkumar(k))), Vi: [humanoid(CAST.villager), humanoid(CAST.villagerWoman), humanoid(CAST.villagerElder)] });
export { at, one, says, step, shape, dark, seg, player, put, poseOf, PALM, crownTurban, yugaWheel, beads, navSat, dial, mandapa, altar, diya, marigolds, vision, glowText, godRays, haloRings, rock, glowDisc, brahmaHall, W, H, lerp, clamp, inv, smooth, rgba, TAU };
