// What the film's shots and its staging trials share: the places, the cast and the things shown.
// Whoever Shiva fights is on the right and above; he stands on the left and looks there from the first shot to the last.
// Those who come to him, or to Brahma, come from the right, driven from there by the cities.
import { W, H } from '../../theatre/core/frame.mjs';
import { drift, lerp, clamp, smooth, inv, prng, rgba, TAU } from '../../theatre/core/math.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { INK, paint, curve, line } from '../../theatre/rig/paint.mjs';
import { walk } from '../../theatre/rig/poses.mjs';
import { creature } from '../../theatre/stage/puppet.mjs';
import { player, put, poseOf, seg, drawHeld, PALM } from '../../theatre/actions/common.mjs';
import { shoot as archery, drawArrow } from '../../theatre/actions/shoot.mjs';
import { at, place, one, says, lampDark as dark, lotusThrone } from '../../theatre/stage/scene.mjs';
import { wideSky, skyBank } from '../../theatre/sets/widesky.mjs';
import { heavenWar, overFeet, ash } from '../../theatre/sets/heavenwar.mjs';
import { mountain, snowfall } from '../../theatre/sets/mountain.mjs';
import { openSky } from '../../theatre/sets/starterrace.mjs';
import { ghats } from '../../theatre/sets/ghats.mjs';
import { skyCity, round, threeAsOne } from '../../theatre/props/cities.mjs';
import { earthCarBack, earthCarFront, sunWheel, moonWheel, DECK, WHEEL } from '../../theatre/props/earthchariot.mjs';
import { worlds } from '../../theatre/props/worlds.mjs';
import { pothi } from '../../theatre/props/celestial.mjs';
import { bolt } from '../../theatre/props/lightning.mjs';
import { flame, diya } from '../../theatre/props/lamps.mjs';
import { petalFall } from '../../theatre/props/worship.mjs';
import { godRays, haloRings } from '../../theatre/props/atmosphere.mjs';
import { glowDisc } from '../../theatre/props/sky.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

const RIGHT = [1010, 900]; // the light is always on the side of the cities, so his face is lit
export const sky = place((fr, t, q) => wideSky(fr, t, { hour: 'dusk', light: RIGHT, ...q }), (fr, t, q) => { if (q.bank) skyBank(fr, t, { hour: q.hour ?? 'dusk', y: q.bank }); });
export const morning = place((fr, t, q) => wideSky(fr, t, { hour: 'dawn', light: RIGHT, ...q }), (fr, t, q) => { if (q.bank) skyBank(fr, t, { hour: 'dawn', y: q.bank }); });
export const west = place((fr, t, q) => wideSky(fr, t, { hour: 'fire', light: [760, 1160], ground: null, sea: 1210, ...q }));
export const stars = place((fr, t, q) => openSky(fr, t, { from: [1000, 620], light: 0.8, ...q }));
export const war = place((fr, t, q) => heavenWar(fr, t, { light: [1020, 700], ...q }), (fr, t, q) => { if (q.feet) overFeet(fr, t, { y: q.feet }); ash(fr, t); });
export const snow = place((fr, t, q) => mountain(fr, t, { moon: [1075, 330], peak: 470, ...q }), (fr, t, q) => { if (q.fall !== 0) snowfall(fr, t, { wind: 0.12, n: q.fall ?? 60 }); });
export const kashi = place(ghats);

/** Several of the gods, on the right and looking left unless told: [[which, x, ground offset, flip], ...]. */
export const gods = (fr, t, S, list, ground, scale, o = {}) => list.forEach(([k, x, dy = 0, flip = true], i) => one(fr, t, S.D[k], x, ground + dy, scale, { seed: 20 + i * 5, flip, ...(typeof o === 'function' ? o(i, k) : o) }));
/** The three brothers, the iron one in the middle and in front. */
export const brothers = (fr, t, S, list, ground, scale, o = {}) => list.forEach(([k, x, dy = 0, flip = true], i) => one(fr, t, S.T[k], x, ground + dy, scale * [1, 1, 1.06][k], { seed: 40 + i * 7, flip, hold: undefined, aloft: true, ...(typeof o === 'function' ? o(i, k) : o) }));

/** The three cities on their round. a: turns; q: { at, rx, ry, s }. track shows the path they keep. */
export function turning(fr, t, a, q, { track = 0, glow = 0.5, burn = 0 } = {}) {
  const c = fr.ctx;
  if (track > 0) for (const [w, col] of [[7, rgba(INK, 0.35 * track)], [3, `rgba(255,232,180,${0.7 * track})`]]) { c.beginPath(); c.ellipse(q.at[0], q.at[1] + 40 * q.s, q.rx, q.ry, 0, 0, TAU); c.setLineDash([22, 16]); c.lineDashOffset = -a * 900; c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.setLineDash([]); }
  for (const [x, y, s, k] of round(a, q)) at(c, x, y, (d) => skyCity(fr, d, k, s, t, { glow, burn }));
}

export const COATS = [['#f8f3e6', '#d9a43a'], ['#ecd3a4', '#8a4a22'], ['#cfcad2', '#4a4a6a'], ['#e8b890', '#a03a24']];
/** The chariot on its place. x, g: the ground under its middle; s: its size. riders: draws whoever stands in it, given
 * where its floor is. horses: 0..1 how far the four are there; run: how fast they go (0 stands). tilt: radians. */
export function chariot(fr, t, S, x, g, s, { riders = null, turn = 0, horses = 1, run = 0.12, sun = 1, moon = 1, tilt = 0, banner = 1 } = {}) {
  const c = fr.ctx, part = (fn) => { c.save(); c.translate(x, g); c.rotate(tilt); c.scale(s, s); fn(); c.restore(); };
  part(() => earthCarBack(fr, c, t, { banner }));
  c.save(); if (tilt) { c.translate(x, g); c.rotate(tilt); c.translate(-x, -g); } riders?.(g - DECK * s, s); c.restore();
  part(() => earthCarFront(fr, c, t, { turn, sun, moon, pole: horses > 0 ? 640 : 0 }));
  if (horses > 0) S.H.forEach((rig, i) => creature(fr, rig, { t, j: { ...CAST.canter(t * (0.5 + run) + i * 0.21, run) } }, { x: x + (700 + (3 - i) * 46) * s + (1 - horses) * 700, ground: g + (-46 + i * 22) * s, scale: s * 0.98, aloft: false, alpha: Math.min(1, horses * 1.4) }));
}
export const SHIVA_AT = -120, BRAHMA_AT = 128, MAN = 0.94; // where they stand in it, and their size to it
export const EMPTY = { hold: { F: null, B: null } };
const REINS = { j: { armF: -52, foreF: -34, armB: -44, foreB: -44, torso: 2, head: 0, thighF: -90, shinF: 100, thighB: -84, shinB: 104 }, hands: { F: 'fist', B: 'fist' } };
/** Brahma on the driver's seat, the reins in his hands when `reins`. */
export function driver(fr, t, S, x, y, s, { reins = 0, o = {}, to = [0, 0] } = {}) {
  const p = one(fr, t, S.B, x, y - 26 * s, s, { aloft: true, keys: [[0, REINS]], ...o });
  if (reins > 0) { const h = S.B.point(p, 'handF', PALM), c = fr.ctx; for (let i = 0; i < 4; i++) { const e = [lerp(h[0], to[0] + i * 26 * s, reins), lerp(h[1] + 60 * s, to[1] + i * 12 * s, reins)]; for (const [w, col] of [[7, INK], [4, '#c8322a']]) { c.beginPath(); c.moveTo(h[0], h[1]); c.quadraticCurveTo((h[0] + e[0]) / 2, Math.max(h[1], e[1]) + 34 * s, ...e); c.strokeStyle = col; c.lineWidth = w * s; c.stroke(); } } }
  return p;
}

/** The chariot by itself, at the origin. */
export const car = (fr, c, t, { banner = 1, ...o } = {}) => { earthCarBack(fr, c, t, { banner }); earthCarFront(fr, c, t, { pole: 0, ...o }); };
export const canter = CAST.canter;

/** A light that is someone's strength: x, y; r its size. */
export function power(fr, x, y, r, t, color = '#ffe0a0', a = 1) {
  if (a <= 0) return; const c = fr.ctx; glowDisc(fr, c, x, y, r * 3.4, color, 0.6 * a); c.save(); c.globalAlpha *= a;
  for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x, y, r * (1.34 + i * 0.16), r * 0.5, t * (1 + i * 0.4) + i * 1.05, 0, TAU); c.strokeStyle = rgba(color, 0.75 - i * 0.18); c.lineWidth = Math.max(2, r * 0.06); c.stroke(); }
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#fff4d0'); g.addColorStop(1, rgba(color, 0.85)); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill(); c.restore();
}
/** Light going from a to b in beads. k: 0..1 how much of it has set out, and all of it arrived. */
export function stream(fr, a, b, t, k, { color = '#ffd98a', n = 18, bend = -160, r = 15 } = {}) {
  for (let i = 0; i < n; i++) { const u = clamp(k * 1.9 - (i / n) * 0.9); if (u <= 0 || u >= 1) continue; const q = smooth(u), x = lerp(a[0], b[0], q), y = lerp(a[1], b[1], q) + Math.sin(q * Math.PI) * bend + Math.sin(t * 6 + i) * 9; glowDisc(fr, fr.ctx, x, y, r * 3.6, color, 0.5); fr.ctx.beginPath(); fr.ctx.arc(x, y, r * (0.5 + 0.5 * Math.sin(i * 2.1) ** 2), 0, TAU); fr.ctx.fillStyle = '#fff6da'; fr.ctx.fill(); }
}

/** The one arrow, its point at (x, y): u its size, a the way it points. blue: Vishnu in the shaft, fire: Agni in its head. */
export function theArrow(fr, t, x, y, u, a, { blue = 0, fire = 0, glow = 0.4 } = {}) {
  const c = fr.ctx, back = (d) => [x - Math.cos(a) * d * u, y - Math.sin(a) * d * u];
  if (glow > 0) for (const d of [0, 80, 160]) glowDisc(fr, c, ...back(d), 90 * u, '#ffe0a0', 0.4 * glow);
  if (blue > 0) for (let i = 0; i < 6; i++) glowDisc(fr, c, ...back(36 + i * 30), 58 * u, '#5a9aff', 0.7 * blue);
  drawArrow(c, [x, y], a, u);
  at(c, x, y, (d) => {
    d.rotate(a); d.scale(u, u);
    if (blue > 0) { d.save(); d.globalAlpha *= blue; for (let i = 0; i < 2; i++) { d.beginPath(); for (let k = 0; k <= 40; k++) { const q = -218 + k * 4.4; d.lineTo(q, Math.sin(k * 0.5 + i * Math.PI - t * 5) * 11); } d.strokeStyle = i ? '#cfe4ff' : '#4f8fe8'; d.lineWidth = 3.4; d.stroke(); } d.restore(); }
    if (fire > 0) { d.save(); d.rotate(-Math.PI / 2); for (const [dx, dy, s] of [[-9, -36, 22], [9, -36, 22], [0, -26, 34]]) { d.save(); d.translate(dx, dy); flame(d, s * fire, t, 40 + dx, {}, ['#d8481a', '#ff9a2e', '#ffe08a']); d.restore(); } d.restore(); }
  });
  if (fire > 0) glowDisc(fr, c, x, y, 190 * u, '#ff8a3a', 0.8 * fire);
}

/** The three cities as a builder's plan: rings on the ground, or a sign in the air. join: 0 apart .. 1 one within the other. */
export function plan(fr, c, x, y, r, t, { join = 0, k = 1, flat = 1 } = {}) {
  const cols = ['#ffce6a', '#dfeeff', '#ff9a5a'];
  [2, 1, 0].forEach((i) => {
    const a = (i / 3) * TAU + t * 0.5 * (1 - join) - 0.5, d = r * 0.62 * (1 - join), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * flat, q = r * lerp(0.36, [0.3, 0.5, 0.7][i], join);
    c.save(); c.translate(px, py); c.scale(1, flat); c.strokeStyle = cols[i]; c.lineCap = 'round';
    c.lineWidth = 7; c.beginPath(); c.arc(0, 0, q, -1.2, -1.2 + TAU * k); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, q * 0.84, 1, 1 + TAU * k); c.stroke();
    for (let g = 0; g < 4; g++) { c.save(); c.rotate(g * TAU / 4 + t * 0.2); c.fillStyle = cols[i]; c.globalAlpha *= k; c.fillRect(q - 13, -9, 26, 18); c.restore(); }
    c.restore(); glowDisc(fr, c, px, py, q * 1.5, cols[i], 0.4 * k);
  });
}

/** A small brown bird. fly: 0 perched .. 1 on the wing. */
export function sparrow(c, x, y, s, t, { fly = 0, flip = false } = {}) {
  at(c, x, y, (d) => {
    d.scale(flip ? -s : s, s); const b = fly ? Math.sin(t * 34) : 0, hop = fly ? 0 : Math.max(0, Math.sin(t * 2.3)) ** 8 * 5; d.translate(0, -hop);
    if (!fly) for (const q of [-4, 5]) line(d, [[q, -6], [q, 1 + hop]], INK, 3, {});
    curve(d, [[-34, -14], [-64, -22], [-60, -10], [-30, -8]], true, 0.2); paint(d, '#5a3a22', {}, { width: 2.4 });
    curve(d, [[-34, -14], [-18, -34], [8, -40], [30, -30], [24, -10], [0, -3], [-22, -6]], true, 0.4); paint(d, '#b07a48', {}, { width: 2.8 }); curve(d, [[4, -8], [22, -24], [20, -8], [6, -3]], true, 0.4); d.fillStyle = '#f0dcb8'; d.fill();
    d.beginPath(); d.arc(26, -40, 14, 0, TAU); paint(d, '#9a6238', {}, { width: 2.6 }); d.beginPath(); d.moveTo(38, -43); d.lineTo(53, -38); d.lineTo(38, -34); d.closePath(); paint(d, '#e8a83a', {}, { width: 2 }); d.beginPath(); d.arc(30, -43, 2.8, 0, TAU); d.fillStyle = INK; d.fill();
    if (fly) for (const m of [0.8, 1]) { curve(d, [[-10, -28], [-34 * m, -40 - 46 * b * m], [-6, -62 - 60 * b * m], [14, -28]], true, 0.4); paint(d, m < 1 ? '#5a3a22' : '#8a5a34', {}, { width: 2.4 }); } else { curve(d, [[-28, -16], [-14, -32], [8, -30], [-4, -14]], true, 0.4); paint(d, '#7a4c2a', {}, { width: 2.2 }); }
  });
}

/** The rock Shiva sits on, a tiger skin over it. Its top is at y. */
export function rockSeat(c, x, y, s) {
  at(c, x, y, (d) => {
    d.scale(s, s); d.beginPath(); d.ellipse(6, 92, 270, 26, 0, 0, TAU); d.fillStyle = 'rgba(10,20,44,0.4)'; d.fill();
    curve(d, [[-236, 88], [-214, 20], [-160, -6], [150, -8], [210, 16], [240, 88], [0, 100]], true, 0.2); paint(d, '#56607a', {}, { width: 4 });
    curve(d, [[-226, 84], [-120, 66], [-40, 80], [60, 62], [150, 78], [232, 84], [0, 104]], true, 0.4); d.fillStyle = '#e8eef4'; d.fill();
    curve(d, [[-176, -10], [160, -12], [186, 22], [150, 44], [96, 22], [40, 50], [-30, 26], [-100, 52], [-150, 24], [-192, 26]], true, 0.3); paint(d, '#e2a03a', {}, { width: 3.2 }); const r = prng(3);
    for (let i = 0; i < 15; i++) { const q = -160 + i * 22; d.beginPath(); d.moveTo(q, -8); d.quadraticCurveTo(q + 9, 6, q + (r() - 0.5) * 16, 18 + r() * 12); d.strokeStyle = '#3a2214'; d.lineWidth = 5; d.stroke(); }
  });
}
const SEATED = { thighF: -90, shinF: 158, thighB: -88, shinB: 160, footF: -60, footB: -60 };
export const SIT = {
  still: { j: { ...SEATED, armB: -10, foreB: -40, armF: 6, foreF: -52, torso: 0, head: 3 }, face: { open: 0.08, brow: 'calm' } },
  hears: { j: { ...SEATED, armB: -10, foreB: -40, armF: 6, foreF: -52, torso: 0, head: -2 }, face: { open: 0.9, look: 1, brow: 'calm' } },
  gives: { j: { ...SEATED, armB: -10, foreB: -40, armF: -74, foreF: -8, torso: 3, head: 0 }, hands: { F: 'open' }, face: { open: 0.9, look: 1, brow: 'calm' } },
};
/** Shiva on his seat in the snow, looking right. */
export const onRock = (fr, t, S, x, y, s, keys = SIT.hears, o = {}) => { rockSeat(fr.ctx, x, y + 8 * s, s); return one(fr, t, S.Sh, x, y, s, { keys: keys.j ? [[0, keys]] : keys, aloft: true, ...o }); };

/** An archer in the chariot (or on the cloud), the bow drawn from `drawn` and let go at `loose`. */
export const archer = (S, x, y, s, mark, drawn, loose = 9999, o = {}) => archery({ by: player(S.Sh, x, y, s, { aloft: true, ...EMPTY }), mark, drawn, releases: [loose], air: 0.6, ...o });

export function rigs() {
  return { Sh: humanoid(CAST.shiva), B: humanoid(CAST.brahma), V: humanoid(CAST.vishnu), A: humanoid(CAST.agni), I: humanoid(CAST.indra), M: humanoid(CAST.maya), W: humanoid(CAST.villagerWoman), D: [0, 1, 2, 3].map((k) => humanoid(CAST.deva(k))), T: [0, 1, 2].map((k) => humanoid(CAST.tripuri(k))), H: COATS.map(([coat, mane]) => CAST.horse({ coat, mane })), Bull: CAST.vishnuBull() };
}
export { wideSky, at, one, says, dark, lotusThrone, seg, player, put, poseOf, walk, drawHeld, PALM, archery, creature, skyCity, round, threeAsOne, sunWheel, moonWheel, DECK, WHEEL, worlds, pothi, bolt, flame, diya, petalFall, godRays, haloRings, glowDisc, W, H, lerp, clamp, inv, smooth, drift, rgba, TAU };
