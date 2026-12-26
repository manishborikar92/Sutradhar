// What the film's shots and its staging trials share: the places, the cast and the things shown.
// Rama is always on the left, looking right, the way to Lanka; whoever answers him, the Ocean or Nala, is on the right,
// looking back. By the water the light falls between them; on the march it is ahead of them all.
import { W, H } from '../../theatre/core/frame.mjs';
import { drift, lerp, clamp, smooth, inv, rgba, TAU } from '../../theatre/core/math.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { reach } from '../../theatre/rig/reach.mjs';
import { INK } from '../../theatre/rig/paint.mjs';
import { walk } from '../../theatre/rig/poses.mjs';
import { player, put, poseOf, seg, PALM } from '../../theatre/actions/common.mjs';
import { at, place, one, says, lampDark as dark } from '../../theatre/stage/scene.mjs';
import { drawDark } from '../../theatre/stage/light.mjs';
import { seaShore, openSea, nearWater, underSea, dryBed, shoals } from '../../theatre/sets/seashore.mjs';
import { lankaIsle, ashokaGrove } from '../../theatre/sets/lanka.mjs';
import { courses, setuSide, setuAway, setuAt, piece } from '../../theatre/props/setu.mjs';
import { fish, turtle, makara, breaker, ship } from '../../theatre/props/sealife.mjs';
import { pothi, moonPhase } from '../../theatre/props/celestial.mjs';
import { arrow } from '../../theatre/props/arms.mjs';
import { vision } from '../../theatre/props/offerings.mjs';
import { glowText } from '../../theatre/props/effects.mjs';
import { godRays, haloRings } from '../../theatre/props/atmosphere.mjs';
import { glowDisc } from '../../theatre/props/sky.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

/** Where they stand at the water: Rama's x, the other's x, the ground, and how big a man is. */
export const RA = 285, TO = 780, G = 1500, M = 0.95;
const MID = [560, 520], AHEAD = [1040, 700];
export const coast = place((fr, t, q) => seaShore(fr, t, { hour: 'dusk', ground: 1460, light: AHEAD, ...q }));
export const shore = place((fr, t, q) => seaShore(fr, t, { hour: 'dusk', ground: 1460, light: MID, ...q }));
const moonlit = (fr, t, q) => { seaShore(fr, t, { hour: 'night', ground: 1460, light: MID, ...q }); moonPhase(fr, fr.ctx, MID[0], MID[1] - 60, 86, 0.5, { glow: 1.2 }); };
export const night = place(moonlit);
export const morning = place((fr, t, q) => seaShore(fr, t, { hour: 'dawn', ground: 1460, light: MID, ...q }));
export const far = place((fr, t, q) => lankaIsle(fr, t, { at: [560, 900], s: 0.3, ...q }));
export const garden = place((fr, t, q) => ashokaGrove(fr, t, { ground: 1480, ...q }));
export const deep = place((fr, t, q) => underSea(fr, t, { top: 620, ground: 1640, light: [540, -200], ...q }));
export const burnt = place((fr, t, q) => dryBed(fr, t, { ground: 1480, ...q }));
export const strait = place((fr, t, q) => shoals(fr, t, q));
export const water = place((fr, t, q) => openSea(fr, t, { hour: 'day', sea: 960, light: AHEAD, ...q }), (fr, t, q) => { if (q.near) nearWater(fr, t, { hour: q.hour ?? 'day', y: q.near }); });
/** The bridge out to the horizon at dusk, as the riddle and its answer both show it. */
export const WAY = { from: [470, 2010], to: [610, 905], bend: 90 };
export const away = place((fr, t, q) => { openSea(fr, t, { hour: 'dusk', sea: 900, light: [610, 800] }); setuAway(fr.ctx, WAY, 350, { k: q.k ?? 1 }); });

export const EMPTY = { hold: { F: null, B: null } };
const pose = (j, face = {}, root = undefined, hands = undefined) => ({ j, face, ...(root ? { root } : {}), ...(hands ? { hands } : {}) });
export const DO = {
  looksOut: pose({ armB: 12, foreB: -8, armF: -34, foreF: -126, torso: -2, head: -5 }, { look: 1, brow: 'lift' }),
  asks: pose({ armB: 12, foreB: -10, armF: -46, foreF: -46, torso: 1, head: 2 }, { brow: 'sad' }, undefined, { F: 'open' }),
  points: pose({ armB: 12, foreB: -8, armF: -82, foreF: -6, torso: 0, head: -2 }, { brow: 'stern' }, undefined, { F: 'point' }),
  stern: pose({ armB: 14, foreB: -10, armF: -40, foreF: -40, torso: -3, head: -3 }, { brow: 'stern' }, undefined, { F: 'fist' }),
  shakes: pose({ armB: 12, foreB: -10, armF: -30, foreF: -64, torso: 0, head: 10 }, { brow: 'sad', lookY: 0.5 }, undefined, { F: 'open' }),
  refuses: pose({ armB: 10, foreB: -10, armF: -52, foreF: -70, torso: -3, head: 6 }, { brow: 'calm', lookY: 0.4 }, undefined, { F: 'open' }),
  welcomes: pose({ armB: 26, foreB: -26, armF: -66, foreF: -20, torso: 2, head: 4 }, { brow: 'calm', smile: 0.3 }, undefined, { F: 'open', B: 'open' }),
  beckons: pose({ armB: 10, foreB: -8, armF: -70, foreF: -52, torso: 1, head: 0 }, { brow: 'calm', smile: 0.25 }, undefined, { F: 'open' }),
  offers: pose({ armB: -30, foreB: -58, armF: -44, foreF: -44, torso: 6, head: 8 }, { brow: 'sad' }, undefined, { F: 'cup', B: 'cup' }),
  me: pose({ armB: 10, foreB: -14, armF: 6, foreF: -118, torso: -5, head: -8 }, { brow: 'lift', open: 1.15 }, undefined, { F: 'open' }),
  boasts: pose({ armB: 34, foreB: -60, armF: -128, foreF: -20, torso: -8, head: -14, thighB: 9, thighF: -12 }, { brow: 'stern', mouth: 1 }, undefined, { F: 'fist', B: 'fist' }),
  springs: pose({ armB: -120, foreB: -20, armF: -150, foreF: -14, torso: 12, head: -16, thighB: 34, shinB: 40, thighF: -58, shinF: 60 }, { brow: 'stern', mouth: 1 }, undefined, { F: 'open', B: 'open' }),
  cringes: pose({ armB: -24, foreB: -96, armF: -34, foreF: -108, torso: 12, head: 14, thighF: -26, shinF: 40 }, { brow: 'sad', lookY: 0.7 }),
  shrinks: pose({ armB: -40, foreB: -96, armF: -96, foreF: -70, torso: -12, head: -8 }, { brow: 'sad', open: 0.8 }, undefined, { F: 'open', B: 'open' }),
  gives: pose({ armB: 14, foreB: -16, armF: -96, foreF: -8, torso: 2, head: 0 }, { brow: 'calm' }, undefined, { F: 'point' }),
  holdsUp: pose({ armB: 152, foreB: 24, armF: -140, foreF: -26, torso: 0, head: -20 }, { brow: 'calm', lookY: -1 }, undefined, { F: 'cup', B: 'cup' }),
  carries: pose({ armB: 192, foreB: 26, armF: -192, foreF: -26, torso: 0, head: 2 }, { brow: 'stern' }, undefined, { F: 'cup', B: 'cup' }),
  proud: pose({ armB: 20, foreB: -34, armF: 46, foreF: -96, torso: -4, head: -8, thighB: 7, thighF: -9 }, { brow: 'calm', smile: 0.3 }),
  dozes: pose({ thighF: -122, shinF: 128, thighB: -90, shinB: 160, footB: -60, torso: 14, head: 28, armB: -6, foreB: -40, armF: -46, foreF: -36 }, { open: 0 }),
};
/** One step of a walk, `ph` out of time with the next one. */
export const step = (t, ph = 0, rate = 1.15, stride = 0.95, face = { brow: 'calm' }) => ({ ...walk(t * rate + ph, { stride }), face });

export const BOW = { hold: { F: null, B: 'bow' } };
export const rama = (fr, t, S, keys = 'stand', o = {}) => one(fr, t, S.R, o.x ?? RA, o.y ?? G, o.s ?? M, { seed: 3, keys, ...BOW, ...o });
export const lakshmana = (fr, t, S, keys = 'stand', o = {}) => one(fr, t, S.L, o.x ?? 110, o.y ?? G - 24, o.s ?? M * 0.97, { seed: 5, keys, ...o });
export const nala = (fr, t, S, keys = 'stand', o = {}) => one(fr, t, S.N, o.x ?? TO, o.y ?? G, o.s ?? M * 0.94, { seed: 9, flip: true, keys, ...o });
/** The army: [who, x, dy, scale, keys?] each; who: v0..v3 a monkey, b0..b2 a bear. */
export function army(fr, t, S, list, keys, o = {}) { for (const [k, x, dy = 0, s = M * 0.92, own = null] of list) one(fr, t, k[0] === 'v' ? S.V[+k[1]] : S.K[+k[1]], x, G + dy, s, { seed: 20 + k.charCodeAt(1) * 3 + (k[0] === 'b' ? 11 : 0) + Math.round(x / 90), keys: own ?? (typeof keys === 'function' ? keys(x) : keys), ...o }); }

/** The rest of the army, rank behind rank and too far off to know: [x, dy, scale] each. */
export function host(fr, t, S, list, keys = 'stand', col = '#3c2844', amt = 0.9) { list.forEach(([x, dy, s], i) => shape(fr, t, (i % 3 === 1 ? S.K : S.V)[i % 3], x, G + dy, s, typeof keys === 'function' ? keys(i) : keys, { seed: 70 + i }, amt, col)); }

/** The Ocean standing up out of the water at the right, waves for a throne. up: 0..1 how far he has risen. */
export function ocean(fr, t, S, keys, { up = 1, x = TO, beasts = true, ...o } = {}) {
  const c = fr.ctx, k = smooth(clamp(up)), y = G + 60, s = M * 1.26, w = (dx, dy, h, f, i) => at(c, x + dx, y + dy + (1 - k) * h * 0.8, (d) => { d.scale(f, 1); breaker(d, h * (0.5 + 0.5 * k), t, i); });
  glowDisc(fr, c, x, 1000, 720, '#7af0d8', 0.55 * k); if (k > 0.5) haloRings(c, x, 760, 260, t, { color: '#c8fff0', alpha: 0.5 * (k - 0.5) * 2 });
  c.save(); c.beginPath(); c.rect(-600, -600, 2400, y + 70 + 600); c.clip(); // whatever has not risen yet is under the water
  w(-150, 0, 330, 1, 0); w(170, 0, 360, -1, 2);
  if (beasts) at(c, x + 190, y + 20 + (1 - k) * 400, (d) => makara(d, 250, t));
  const p = one(fr, t, S.O, x, y - 40 + (1 - k) * 900, s, { flip: true, aloft: true, seed: 13, keys, ...o });
  c.restore();
  // the near water, over his feet, thinning out up the sand
  const top = (u) => y + 34 - 66 * Math.sin(Math.min(1, u * 2.6) * Math.PI / 2) + Math.sin(u * 19 + t * 2) * 7, X = (u) => x - 420 + u * 900; c.beginPath(); c.moveTo(X(0), y + 60); for (let q = 0; q <= 40; q++) c.lineTo(X(q / 40), top(q / 40)); c.lineTo(X(1), y + 260); c.quadraticCurveTo(x - 60, y + 230, X(0), y + 60); c.closePath(); const g = c.createLinearGradient(0, y - 40, 0, y + 200); g.addColorStop(0, '#2c7f96'); g.addColorStop(0.45, 'rgba(28,84,110,0.95)'); g.addColorStop(1, 'rgba(18,48,78,0)'); c.fillStyle = g; c.fill();
  c.beginPath(); for (let q = 0; q <= 40; q++) c.lineTo(X(q / 40), top(q / 40)); c.strokeStyle = 'rgba(232,255,246,0.8)'; c.lineWidth = 6; c.stroke();
  for (const [dx, dy, h, f] of [[-230, 62, 120, 1], [-70, 50, 150, 1], [110, 54, 140, -1], [270, 70, 160, -1]]) w(dx, dy, h * (0.25 + 0.75 * k), f, dx);
  return p;
}
/** Fish leaping in an arc over (x, y); q: seconds since the first. */
export function leaps(c, x, y, q, list) { for (const [dx, d, h, s, col] of list) { const u = (q - d) / 1.1; if (u <= 0 || u >= 1) continue; const px = x + dx + (u - 0.5) * 260, py = y - Math.sin(u * Math.PI) * h; at(c, px, py, (k) => { k.rotate(Math.atan2(-Math.cos(u * Math.PI) * h * Math.PI, 260)); fish(k, s, col, q); }); } }
/** Where something strikes the water: rings going out and drops going up. q: seconds since. */
export function splash(c, x, y, q, s = 1) { if (q < 0 || q > 1.5) return; const a = 1 - q / 1.5; for (let k = 0; k < 3; k++) { const r = (40 + (q * 220 - k * 34)) * s; if (r <= 0) continue; c.beginPath(); c.ellipse(x, y, r, r * 0.22, 0, 0, TAU); c.strokeStyle = rgba('#f4fff8', a * 0.8); c.lineWidth = 6 * s * a + 1; c.stroke(); } for (let k = 0; k < 11; k++) { const g = -Math.PI * (k + 0.5) / 11, px = x + Math.cos(g) * 230 * q * s, py = y + Math.sin(g) * 520 * q * s * (0.6 + (k % 3) * 0.25) + 760 * q * q * s; if (py < y) { c.beginPath(); c.arc(px, py, (11 - (k % 3) * 3) * s, 0, TAU); c.fillStyle = '#e8fff6'; c.fill(); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2; c.stroke(); } } }
/** The bed of kusa grass he lies on. */
export function kusa(c, x, y, w) { c.lineCap = 'round'; for (let k = 0; k < 150; k++) { const u = (k * 0.618) % 1, v = ((k * 0.377) % 1) - 0.5, px = x + (u - 0.5) * w, py = y + v * 74, L = 70 + (k % 7) * 14, a = (((k * 0.271) % 1) - 0.5) * 0.7; for (const [q, col] of [[7, INK], [4.2, ['#7aa04a', '#a0b85a', '#5a8444'][k % 3]]]) { c.beginPath(); c.moveTo(px - L / 2, py); c.quadraticCurveTo(px, py - 12 + a * 20, px + L / 2, py + a * 30); c.strokeStyle = col; c.lineWidth = q; c.stroke(); } } }
/** The sea drawn apart, k: 0..1, into two walls of water with the wet sand between them, seen from the shore. */
export function parted(c, t, k, { horizon = 1026, foot = 1392, x = 540 } = {}) {
  if (k <= 0) return; const wide = 175 * k; c.save(); c.globalAlpha *= Math.min(1, k * 4);
  const bed = c.createLinearGradient(0, horizon, 0, foot + 40); bed.addColorStop(0, '#7c8496'); bed.addColorStop(1, '#6a6474'); c.beginPath(); c.moveTo(x - 16 * k, horizon); c.lineTo(x + 16 * k, horizon); c.lineTo(x + wide + 40, foot + 40); c.lineTo(x - wide - 40, foot + 40); c.closePath(); c.fillStyle = bed; c.fill();
  for (const m of [-1, 1]) {
    // the wall: its near corner stands on the path's edge; it runs back to the horizon and out of the frame
    const top = (u) => lerp(horizon - 6, foot - 470 * k, u) + Math.sin(u * 15 - t * 3) * 9 * u, inner = (u) => x + m * lerp(16 * k, wide, u), low = (u) => lerp(horizon, foot, u);
    const face = (a, b) => { const g = c.createLinearGradient(0, horizon - 300, 0, foot); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); };
    c.beginPath(); for (let i = 0; i <= 16; i++) c.lineTo(inner(i / 16), top(i / 16)); for (let i = 16; i >= 0; i--) c.lineTo(inner(i / 16), low(i / 16)); c.closePath(); face('#4aa8b0', '#123a58');
    for (let r = 1; r < 6; r++) { c.beginPath(); for (let i = 0; i <= 16; i++) { const u = i / 16; c.lineTo(inner(u), lerp(top(u), low(u), r / 6) + Math.sin(u * 12 + r * 2 + t * 2.4) * 6 * u); } c.strokeStyle = 'rgba(224,255,244,0.3)'; c.lineWidth = 3.4; c.stroke(); }
    const near = (d) => top(1) + Math.sin(d / 46 + t * 2.6) * 11; c.beginPath(); for (let d = 0; d <= 700; d += 20) c.lineTo(inner(1) + m * d, near(d)); c.lineTo(inner(1) + m * 700, foot + 14); c.lineTo(inner(1), foot + 14); c.closePath(); face('#8ae0d2', '#1c587a');
    for (let r = 1; r < 6; r++) { c.beginPath(); for (let d = 0; d <= 700; d += 20) c.lineTo(inner(1) + m * d, lerp(near(d), foot, r / 6) + Math.sin(d / 60 + r * 2 + t * 2) * 8); c.strokeStyle = 'rgba(232,255,246,0.34)'; c.lineWidth = 4; c.stroke(); }
    c.beginPath(); for (let d = -10; d <= 700; d += 20) c.lineTo(inner(1) + m * d, foot + 12 + Math.sin(d / 40 + t * 3) * 6); c.strokeStyle = '#eafff6'; c.lineWidth = 11; c.lineJoin = 'round'; c.stroke();
    for (let i = 0; i <= 10; i++) { const u = i / 10; c.beginPath(); c.arc(inner(u), top(u), 3 + 13 * u, 0, TAU); c.fillStyle = '#f0fff8'; c.fill(); } for (let d = 0; d <= 700; d += 38) { c.beginPath(); c.arc(inner(1) + m * d, near(d), 17 + 6 * Math.sin(d + t * 4), 0, TAU); c.fillStyle = '#f0fff8'; c.fill(); c.strokeStyle = 'rgba(43,27,16,0.55)'; c.lineWidth = 2.4; c.stroke(); }
    if (k > 0.3) { c.save(); c.globalAlpha *= 0.55; at(c, inner(1) + m * 170, foot - 230 * k, (d) => { d.scale(m, 1); fish(d, 120, '#e8862e', t); }); at(c, inner(1) + m * 90, foot - 110 * k, (d) => { d.scale(-m, 1); fish(d, 84, '#d84a5a', t, 2); }); c.restore(); }
  }
  c.restore();
}
/** A shaft of light on someone from above. */
export function beam(fr, x, y, k, w = 190) { if (k <= 0) return; const c = fr.ctx, g = c.createLinearGradient(0, y - 1500, 0, y); g.addColorStop(0, rgba('#fff0c0', 0.05 * k)); g.addColorStop(1, rgba('#ffdf96', 0.6 * k)); c.save(); c.globalCompositeOperation = 'screen'; c.beginPath(); c.moveTo(x - w * 0.3, y - 1500); c.lineTo(x + w * 0.3, y - 1500); c.lineTo(x + w, y); c.ellipse(x, y, w, w * 0.2, 0, 0, Math.PI); c.closePath(); c.fillStyle = g; c.fill(); c.restore(); glowDisc(fr, c, x, y - 330, 420, '#ffe0a0', 0.6 * k); }
/** Someone against the light, no more than a shape. */
export function shape(fr, t, rig, x, y, s, keys, o = {}, amt = 1, col = '#150c1c') { const p = player(rig, x, y, s, { ...EMPTY, ...o, keys: keys?.j ? [[0, keys]] : keys }), q = poseOf(p, t); drawDark(fr, rig, q, col, amt); fr.emissive((l) => { l.save(); l.globalCompositeOperation = 'destination-out'; l.globalAlpha *= amt; rig.draw(l, q, { mono: '#000000' }); l.restore(); }); return q; }
/** The bridge from its side, its deck at y: laid once, so every shot of it shows the same stones. */
export const DECK = 1330;
export const SPAN = courses({ x0: -260, x1: 1420, y: DECK, h: 220, size: 128 });

export const rigs = () => ({ R: humanoid(CAST.rama), L: humanoid(CAST.lakshmana), N: humanoid(CAST.nala), O: humanoid(CAST.samudra), Si: humanoid(CAST.sita), Vk: humanoid(CAST.tvashtri), A: humanoid(CAST.villager), V: [0, 1, 2, 3].map((k) => humanoid(CAST.vanara(k))), K: [0, 1, 2].map((k) => humanoid(CAST.riksha(k))) });
export { at, one, says, dark, seg, player, put, poseOf, reach, PALM, setuSide, setuAway, setuAt, piece, fish, turtle, makara, breaker, ship, pothi, arrow, vision, glowText, godRays, haloRings, glowDisc, seaShore, W, H, lerp, clamp, inv, smooth, drift, rgba, TAU, CAST, INK };
