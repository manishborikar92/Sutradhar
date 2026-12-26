// What the film's shots and its staging trials share: the places, the cast and the things shown.
// The sage sits on his seat of earth to the right and looks left; whoever comes to him comes from the left. In the war
// it is the same: Indra on the left, Vritra on the right. The seat is the film's place: it is asked at, and left empty.
import { W, H } from '../../theatre/core/frame.mjs';
import { drift, lerp, clamp, smooth, inv, prng, rgba, shade, TAU } from '../../theatre/core/math.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { INK, paint, curve } from '../../theatre/rig/paint.mjs';
import { walk } from '../../theatre/rig/poses.mjs';
import { creature } from '../../theatre/stage/puppet.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { player, put, poseOf, seg, drawHeld, PALM } from '../../theatre/actions/common.mjs';
import { heavenWar, overFeet, ash } from '../../theatre/sets/heavenwar.mjs';
import { hermitage, creepers } from '../../theatre/sets/hermitage.mjs';
import { forge, anvil, sparks } from '../../theatre/sets/forge.mjs';
import { openSky } from '../../theatre/sets/starterrace.mjs';
import { bolt } from '../../theatre/props/lightning.mjs';
import { pvcMedal } from '../../theatre/props/medal.mjs';
import { spine, wrapped } from '../../theatre/props/spine.mjs';
import { stoneLinga, petalFall } from '../../theatre/props/worship.mjs';
import { lotusFlower } from '../../theatre/props/flora.mjs';
import { godRays, haloRings } from '../../theatre/props/atmosphere.mjs';
import { glowDisc, gradient, motes } from '../../theatre/props/sky.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

export const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };
const opt = (o, t, S, sh) => (typeof o === 'function' ? o(t, S, sh) : o);
const place = (set, after = null) => (o, draw) => (fr, t, S, sh) => { frame(fr, sh, t); const q = opt(o, t, S, sh); set(fr, t, q); draw(fr, t, S, sh); after?.(fr, t, q); };

export const war = place(heavenWar, (fr, t, q) => { if (q.feet) overFeet(fr, t, { y: q.feet }); ash(fr, t); });
export const peace = place((fr, t, q) => heavenWar(fr, t, { mood: 'peace', ...q }), (fr, t, q) => { if (q.feet) overFeet(fr, t, { y: q.feet, mood: 'peace' }); });
export const sky = place(openSky);
export const grove = place(hermitage, (fr, t, q) => { if (q.hang !== 0) creepers(fr, t, { long: q.hang ?? 1 }); });
export const dusk = place((fr, t, q) => hermitage(fr, t, { hour: 'evening', home: null, trees: [[1010, 84]], ...q }), (fr, t, q) => { if (q.hang !== 0) creepers(fr, t, { hour: 'evening', long: q.hang ?? 0.8 }); });
export const shop = place(forge);
/** A dark cloth with one lamp on it. */
export const dark = (draw, { from = [540, 760], color = '#3a2130' } = {}) => (fr, t, S, sh) => {
  frame(fr, sh, t); const c = fr.ctx, g = c.createRadialGradient(...from, 60, ...from, 1350);
  g.addColorStop(0, color); g.addColorStop(0.55, '#170d17'); g.addColorStop(1, '#070409'); c.fillStyle = g; c.fillRect(-300, -300, W + 600, H + 600);
  for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(-200, 260 + k * 210); c.bezierCurveTo(260, 180 + k * 214 + 30 * Math.sin(k), 700, 380 + k * 200, 1300, 240 + k * 216); c.strokeStyle = k % 2 ? 'rgba(255,190,150,0.05)' : 'rgba(0,0,0,0.3)'; c.lineWidth = 34; c.stroke(); }
  draw(fr, t, S, sh); motes(c, fr, t, 4, { n: 26 });
};

/** Someone of the cast on their own, their hands empty unless `hold` fills them. */
export const one = (fr, t, rig, x, ground, scale, o = {}) => { const p = player(rig, x, ground, scale, { hold: { F: null, B: null }, ...o, keys: o.keys?.j ? [[0, o.keys]] : o.keys ?? 'stand' }); return put(fr, p, poseOf(p, t)); };
/** Several of the gods: [[which, x, ground offset, flip], ...]. */
export const gods = (fr, t, S, list, ground, scale, o = {}) => list.forEach(([k, x, dy = 0, flip = false], i) => one(fr, t, S.D[k], x, ground + dy, scale, { seed: 20 + i * 5, flip, ...(typeof o === 'function' ? o(i, k) : o) }));
export const horde = (fr, t, S, list, ground, scale, o = {}) => list.forEach(([k, x, dy = 0, flip = true], i) => one(fr, t, S.A[k], x, ground + dy, scale, { seed: 40 + i * 7, flip, hold: undefined, ...(typeof o === 'function' ? o(i, k) : o) }));

/** The seat of beaten earth, a mat of kusha grass on it. Its top is at y. */
export function seat(c, x, y, s = 1) {
  at(c, x, y, (d) => {
    d.scale(s, s); d.beginPath(); d.ellipse(0, 78, 250, 26, 0, 0, TAU); d.fillStyle = 'rgba(30,20,10,0.4)'; d.fill();
    curve(d, [[-210, 74], [-196, 6], [-150, -8], [150, -8], [196, 6], [210, 74], [0, 88]], true, 0.2); paint(d, '#9a7446', {}, { width: 4, grad: gradient(d, 0, -8, 0, 88, [[0, '#c39a62'], [1, '#6a4a2c']]) });
    for (const [px, py] of [[-150, 40], [-80, 56], [10, 44], [90, 60], [160, 38]]) { d.beginPath(); d.arc(px, py, 5, 0, TAU); d.fillStyle = 'rgba(255,240,210,0.6)'; d.fill(); }
    d.beginPath(); d.roundRect(-172, -20, 344, 26, 10); paint(d, '#8fa04e', {}, { width: 3 }); const r = prng(5);
    for (let k = 0; k < 44; k++) { const px = -168 + k * 7.8; d.beginPath(); d.moveTo(px, -18); d.lineTo(px + 4, 5); d.strokeStyle = 'rgba(40,40,10,0.4)'; d.lineWidth = 1.6; d.stroke(); if (k % 4 === 0) { d.beginPath(); d.moveTo(px, 2); d.lineTo(px + (r() - 0.5) * 20, 22 + r() * 12); d.strokeStyle = '#7d8c40'; d.lineWidth = 3; d.stroke(); } }
  });
}
export const MALA = { hold: { F: null, B: 'mala' } };
const TELL = { thighF: -90, shinF: 158, thighB: -88, shinB: 160, footF: -60, footB: -60, armB: -34, foreB: -72 }; // seated, the mala up before him
export const SIT = { still: { j: { ...TELL, armF: 6, foreF: -52, torso: 0, head: 2 }, face: { open: 0.1, brow: 'calm' } }, hears: { j: { ...TELL, armF: 6, foreF: -52, torso: 0, head: -4 }, face: { open: 1, look: 1, brow: 'calm' } }, speaks: { j: { ...TELL, armF: -34, foreF: -96, torso: 2, head: -2 }, face: { open: 0.95, look: 1, brow: 'calm' } }, gone: { j: { ...TELL, armB: -6, foreB: -44, armF: 6, foreF: -50, torso: 5, head: 24 }, face: { open: 0, brow: 'calm' } } };
/** The sage on his seat, facing whoever has come. */
export const sage = (fr, t, S, x, y, s, keys = SIT.still, o = {}) => { seat(fr.ctx, x, y + 6 * s, s); return one(fr, t, S.R, x, y, s, { flip: true, keys, aloft: true, ...MALA, ...o }); };

/** Brahma on his lotus in the clouds. */
export function onLotus(fr, t, S, x, y, s, o = {}) {
  const c = fr.ctx, bob = Math.sin(t * 0.9) * 8 * s;
  haloRings(c, x, y - 380 * s, 330 * s, t, { alpha: 0.5 }); glowDisc(fr, c, x, y - 330 * s, 620 * s, '#ffe2a0', 0.45);
  const p = one(fr, t, S.B, x, y - 20 * s + bob, s, { hold: undefined, aloft: true, flip: true, keys: 'sit', ...o });
  at(c, x, y + 112 * s + bob, (d) => { for (const [dx, k] of [[-150, 0.86], [150, 0.86], [-78, 0.95], [78, 0.95], [0, 1]]) at(d, dx * s, 0, (q) => lotusFlower(q, 190 * s * k, 1.3)); });
  return p;
}

/** The three worlds on their threads: heaven's towers, the green earth and its river, the blue deep. */
export function worlds(fr, t, list) {
  const c = fr.ctx;
  list.forEach(([x, y, r, k], i) => {
    const sway = drift(i + 4, t, 0.3) * 10; c.beginPath(); c.moveTo(x, -80); c.lineTo(x + sway, y - r); c.strokeStyle = 'rgba(240,220,170,0.5)'; c.lineWidth = 3; c.stroke();
    glowDisc(fr, c, x + sway, y, r * 1.8, ['#ffd98a', '#c8f0a0', '#7fb8ff'][k], 0.4);
    at(c, x + sway, y, (d) => {
      d.beginPath(); d.arc(0, 0, r, 0, TAU); d.save(); d.clip(); d.fillStyle = gradient(d, 0, -r, 0, r, [[[0, '#f6d890'], [1, '#c8743c']], [[0, '#a8d8d8'], [1, '#d8e8b0']], [[0, '#22386e'], [1, '#0c1434']]][k]); d.fillRect(-r, -r, 2 * r, 2 * r); d.lineWidth = 3; d.strokeStyle = INK;
      if (k === 0) for (const [px, h] of [[-0.55, 0.7], [0, 1.15], [0.55, 0.7]]) { d.beginPath(); d.rect(px * r - r * 0.16, r * (0.75 - h), r * 0.32, r * h); d.fillStyle = '#e8b04a'; d.fill(); d.stroke(); d.beginPath(); d.moveTo(px * r - r * 0.2, r * (0.75 - h)); d.quadraticCurveTo(px * r, r * (0.35 - h), px * r + r * 0.2, r * (0.75 - h)); d.closePath(); d.fillStyle = '#c8502c'; d.fill(); d.stroke(); }
      if (k === 1) { for (const [px, w, h, col] of [[-0.4, 0.8, 0.7, '#7fa48a'], [0.45, 0.9, 0.9, '#5f8a6a']]) { d.beginPath(); d.moveTo((px - w) * r, r * 0.3); d.lineTo(px * r, r * (0.3 - h)); d.lineTo((px + w) * r, r * 0.3); d.closePath(); d.fillStyle = col; d.fill(); d.stroke(); } d.fillStyle = '#5a8a44'; d.fillRect(-r, r * 0.24, 2 * r, r); d.beginPath(); d.moveTo(r * 0.1, r * 0.24); d.quadraticCurveTo(-r * 0.4, r * 0.5, r * 0.2, r); d.lineTo(r * 0.6, r); d.quadraticCurveTo(0, r * 0.5, r * 0.24, r * 0.24); d.closePath(); d.fillStyle = '#7fc0d0'; d.fill(); d.stroke(); }
      if (k === 2) for (let w = 0; w < 6; w++) { d.beginPath(); for (let a = -10; a <= 10; a++) d.lineTo(a * r / 10, (-0.55 + w * 0.27) * r + Math.sin(a * 0.9 + w * 2 + t) * r * 0.06); d.strokeStyle = w % 2 ? '#3f7fc4' : '#7fc0e0'; d.lineWidth = 5; d.stroke(); }
      if (k !== 1) { const q = d.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r); q.addColorStop(0, 'rgba(255,255,255,0.14)'); q.addColorStop(1, 'rgba(0,0,0,0.25)'); d.fillStyle = q; d.fillRect(-r, -r, 2 * r, 2 * r); }
      d.restore(); d.beginPath(); d.arc(0, 0, r, 0, TAU); d.strokeStyle = '#d9ab4a'; d.lineWidth = 9; d.stroke(); d.strokeStyle = INK; d.lineWidth = 2.6; d.beginPath(); d.arc(0, 0, r + 6, 0, TAU); d.stroke();
    });
  });
}

/** The vajra in the air, its own light round it. turn: radians; k: how strong its light. */
export function vajraAt(fr, t, x, y, u, { turn = 0, k = 1, rays = 1 } = {}) {
  const c = fr.ctx; glowDisc(fr, c, x, y, 420 * u / 2, '#bfe4ff', 0.7 * k);
  if (rays > 0) godRays(fr, c, x, y, { angle: -Math.PI / 2, spread: TAU, n: 14, len: 900, color: '#d8ecff', alpha: 0.12 * k * rays, t });
  at(c, x, y, (d) => { d.rotate(turn); d.scale(u, u); drawHeld(d, 'vajra', [0, 0], 1.1); });
  const n = Math.floor(t * 9); if (k > 0.3) for (let i = 0; i < 3; i++) { const a = ((n * 7 + i * 5) % 12) / 12 * TAU, q = 60 * u + ((n * 13 + i * 29) % 70) * u; bolt(fr, c, [x + Math.cos(a) * 26 * u, y + Math.sin(a) * 40 * u], [x + Math.cos(a) * (q + 60 * u), y + Math.sin(a) * (q + 60 * u)], n * 3 + i, { alpha: 0.7 * k, w: 4.5, forks: 1 }); }
}

/** A sheet of drawing paper under a lamp: the medal drawn line by line (k 0..1), and beside it the one it was drawn for (who 0..1). */
export function drawing(fr, t, S, { k = 1, who = 0 } = {}) {
  const c = fr.ctx, pencil = 'rgba(70,44,34,0.85)';
  c.fillStyle = gradient(c, 0, 0, 0, H, [[0, '#2c1c14'], [0.5, '#5a3a24'], [1, '#22140e']]); c.fillRect(-300, -300, W + 600, H + 600);
  for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(-200, 90 + i * 126); c.bezierCurveTo(300, 70 + i * 128, 760, 120 + i * 122, 1300, 84 + i * 127); c.strokeStyle = 'rgba(20,10,6,0.35)'; c.lineWidth = 3; c.stroke(); }
  c.save(); c.translate(540, 940); c.rotate(-0.045); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 40; c.shadowOffsetY = 18; c.fillStyle = '#efe2c4'; c.fillRect(-470, -720, 940, 1440); c.shadowColor = 'transparent';
  const g = c.createRadialGradient(-80, -260, 60, 0, 0, 980); g.addColorStop(0, 'rgba(255,248,224,0.9)'); g.addColorStop(1, 'rgba(150,104,60,0.35)'); c.fillStyle = g; c.fillRect(-470, -720, 940, 1440);
  const r = 292, my = 300, on = (a, b) => clamp((k - a) / (b - a)); c.strokeStyle = pencil; c.lineCap = 'round';
  c.lineWidth = 1.6; c.globalAlpha = 0.5; for (const [x0, y0, x1, y1] of [[-400, my, 400, my], [0, my - 400, 0, my + 400]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.globalAlpha = 1;
  let tip = [r, my]; const ring = (q, u) => { if (u <= 0) return; c.beginPath(); c.arc(0, my, r * q, -0.4, -0.4 + TAU * u); c.lineWidth = 4; c.stroke(); if (u < 1) tip = [Math.cos(-0.4 + TAU * u) * r * q, my + Math.sin(-0.4 + TAU * u) * r * q]; };
  ring(1, on(0, 0.22)); ring(0.93, on(0.18, 0.36)); ring(0.3, on(0.32, 0.44));
  for (let i = 0; i < 4; i++) { const u = on(0.4 + i * 0.14, 0.56 + i * 0.14); if (u <= 0) continue; const a = i * TAU / 4; c.save(); c.translate(0, my); c.rotate(a); c.translate(0, -r * 0.6); c.rotate(TAU / 4); c.scale(0.78, 0.78); c.beginPath(); c.rect(-90, -125, 180, 250 * u); c.clip(); drawHeld(c, 'vajra', [0, 0], 1.1); c.restore(); if (u < 1) tip = [Math.sin(a) * r * 0.6, my - Math.cos(a) * r * 0.6 - 60 + 120 * u]; }
  if (who > 0) { // his head and shoulders, in the same brown
    const p = poseOf(player(S.R, 0, 0, 1.05, { flip: true, ...MALA, keys: [[0, SIT.still]] }), t), [hx, hy] = S.R.point(p, 'head', [0, -40]);
    c.save(); c.beginPath(); c.arc(0, -350, 292, 0, TAU); c.clip(); c.globalAlpha = 0.9 * who; c.translate(-hx, -400 - hy); S.R.draw(c, p, {}); c.restore(); c.beginPath(); c.arc(0, -350, 292, 0, TAU * who); c.lineWidth = 4; c.stroke();
    if (who > 0.4) fr.appear(c, 'dadhichi', 0, -400, 70);
  }
  c.save(); c.globalCompositeOperation = 'color'; c.fillStyle = '#8a6444'; c.fillRect(-470, -720, 940, 1440); c.restore();
  if (k < 1) at(c, tip[0], tip[1], (d) => { d.rotate(0.55); d.beginPath(); d.moveTo(0, 0); d.lineTo(-13, -44); d.lineTo(13, -44); d.closePath(); paint(d, '#e8c48a', {}, { width: 2.6 }); d.beginPath(); d.rect(-13, -400, 26, 356); paint(d, '#a8322c', {}, { width: 3 }); d.fillStyle = 'rgba(255,220,190,0.4)'; d.fillRect(-6, -398, 6, 352); });
  c.restore(); glowDisc(fr, c, 460, 640, 760, '#ffdca0', 0.35);
}

/** The snow ridge at dawn. */
export function ridge(fr, t, ground = 1500) {
  const c = fr.ctx; c.fillStyle = gradient(c, 0, 0, 0, ground, [[0, '#26345e'], [0.45, '#8a6a92'], [0.75, '#f0a468'], [1, '#ffdf9e']]); c.fillRect(-300, -300, W + 600, H + 600);
  glowDisc(fr, c, 760, ground - 420, 760, '#ffd890', 0.7); c.beginPath(); c.arc(760, ground - 420, 104, 0, TAU); c.fillStyle = '#fff2c4'; c.fill();
  for (const [seed, base, h, col, lit] of [[3, ground - 190, 520, '#7a6a94', '#f4c4a0'], [8, ground - 60, 330, '#5a567e', '#e8b0a0']]) { // the far peaks, their sunward faces pale
    const r = prng(seed); let x = -260; while (x < W + 260) { const w = 260 + r() * 260, q = h * (0.55 + r() * 0.5), m = x + w * (0.4 + r() * 0.2); c.beginPath(); c.moveTo(x, base + 120); c.lineTo(m, base - q); c.lineTo(x + w * 1.1, base + 120); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 3; c.stroke(); c.beginPath(); c.moveTo(m, base - q); c.lineTo(m + w * 0.16, base - q * 0.4); c.lineTo(m + w * 0.05, base - q * 0.28); c.lineTo(m + w * 0.24, base + 120); c.lineTo(x + w * 1.1, base + 120); c.closePath(); c.fillStyle = rgba(lit, 0.75); c.fill(); x += w * 0.72; }
  }
  c.beginPath(); c.moveTo(-300, ground + 40); c.quadraticCurveTo(300, ground - 50, 660, ground - 6); c.quadraticCurveTo(900, ground + 20, W + 300, ground - 40); c.lineTo(W + 300, H + 300); c.lineTo(-300, H + 300); c.closePath(); c.fillStyle = gradient(c, 0, ground - 40, 0, H, [[0, '#f6e2d4'], [0.3, '#b4a4c0'], [1, '#4a4a74']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  const r = prng(9); for (let i = 0; i < 80; i++) { const v = 90 + r() * 150, x = ((r() * 1500 + t * v) % 1500) - 200, y = r() * H; c.beginPath(); c.arc(x, y + Math.sin(t + i) * 14, 2 + r() * 3.4, 0, TAU); c.fillStyle = `rgba(255,250,240,${0.4 + r() * 0.5})`; c.fill(); }
}

const OLIVE = '#5c6040';
/** A soldier of today seen from behind the light, saluting (k 0..1): no one in particular. */
export function soldier(fr, x, y, s, k, t, seed = 0) {
  const c = fr.ctx; fr.lx.save(); fr.lx.globalCompositeOperation = 'destination-out'; fr.emissive((l) => { l.globalCompositeOperation = 'destination-out'; l.fillStyle = '#000'; l.fillRect(x - 118 * s, y - 580 * s, 236 * s, 300 * s); l.fillRect(x - 62 * s, y - 300 * s, 124 * s, 300 * s); l.fillRect(x - 54 * s, y - 735 * s, 108 * s, 170 * s); }); fr.lx.restore(); // he stands before the sun
  const sway = drift(seed + 3, t, 0.3) * 0.01, dark = '#262a24', edge = '#ffcf8c';
  at(c, x, y, (d) => {
    d.scale(s, s); d.rotate(sway); d.lineJoin = 'round'; d.lineCap = 'round';
    const shape = (pts, col = dark, ten = 0.18) => { curve(d, pts, true, ten); d.fillStyle = col; d.fill(); d.strokeStyle = INK; d.lineWidth = 3; d.stroke(); };
    d.beginPath(); d.ellipse(-30, 4, 120, 16, 0, 0, TAU); d.fillStyle = 'rgba(40,30,60,0.35)'; d.fill();
    for (const m of [-1, 1]) { shape([[m * 8, -300], [m * 62, -300], [m * 54, -150], [m * 46, -30], [m * 14, -30], [m * 8, -150]]); shape([[m * 8, -40], [m * 48, -40], [m * 54, 0], [m * 4, 0]], '#14120f'); }
    shape([[-92, -560], [-60, -588], [60, -588], [92, -560], [78, -420], [72, -288], [-72, -288], [-78, -420]]); d.fillStyle = '#6a4a24'; d.fillRect(-76, -342, 152, 24); d.fillStyle = '#d9ab4a'; d.fillRect(-14, -344, 28, 28);
    shape([[-88, -556], [-116, -530], [-122, -420], [-106, -300], [-84, -300], [-88, -420]]); // the arm at his side
    d.fillStyle = '#5a3c2c'; d.fillRect(-20, -622, 40, 44); d.beginPath(); d.ellipse(0, -660, 40, 50, 0, 0, TAU); d.fillStyle = '#6a4632'; d.fill(); d.strokeStyle = INK; d.lineWidth = 3; d.stroke();
    shape([[-50, -676], [-56, -716], [-10, -738], [48, -722], [62, -690], [30, -684]], '#3a1c22'); d.beginPath(); d.arc(26, -704, 9, 0, TAU); d.fillStyle = '#e8bd6a'; d.fill(); // a beret and its badge
    const up = smooth(k), ex = lerp(114, 168, up), ey = lerp(-430, -596, up), hx = lerp(100, 58, up), hy = lerp(-306, -690, up); // the salute
    for (const [w, col] of [[50, INK], [44, dark]]) { d.beginPath(); d.moveTo(82, -548); d.lineTo(ex, ey); d.lineTo(hx + (ex - hx) * 0.22, hy + (ey - hy) * 0.22); d.strokeStyle = col; d.lineWidth = w; d.stroke(); }
    d.beginPath(); d.moveTo(hx + (ex - hx) * 0.24, hy + (ey - hy) * 0.24); d.lineTo(hx, hy); d.strokeStyle = INK; d.lineWidth = 28; d.stroke(); d.strokeStyle = '#6a4632'; d.lineWidth = 22; d.stroke();
    d.strokeStyle = edge; d.lineWidth = 5; for (const P of [[[40, -690], [41, -650], [26, -620]], [[92, -556], [80, -420], [74, -350]], [[60, -290], [54, -150], [48, -40]]]) { d.beginPath(); P.forEach((p) => d.lineTo(...p)); d.stroke(); }
  });
}

/** The chest of an olive uniform, and the medal on it. gleam: 0..1 across it. */
export function chest(fr, t, { gleam = 0, glow = 0.5 } = {}) {
  const c = fr.ctx, b = Math.sin(t * 1.9) * 5; fr.lx.save(); fr.lx.setTransform(1, 0, 0, 1, 0, 0); fr.lx.clearRect(0, 0, W, H); fr.lx.restore(); c.save(); c.translate(0, b);
  curve(c, [[-60, 720], [150, 560], [420, 470], [660, 470], [930, 560], [1140, 720], [1240, 1300], [1200, 2300], [-120, 2300], [-160, 1300]], true, 0.2); paint(c, OLIVE, {}, { width: 6, grad: gradient(c, 0, 500, 1080, 2000, [[0, '#4a4e34'], [0.45, '#70744e'], [1, '#33361f']]) });
  c.beginPath(); c.moveTo(430, 300); c.lineTo(424, 480); c.quadraticCurveTo(540, 590, 656, 480); c.lineTo(650, 300); c.closePath(); paint(c, '#a06a46', {}, { width: 5 });
  for (const m of [-1, 1]) { c.beginPath(); c.moveTo(540, 640); c.lineTo(540 + m * 130, 440); c.lineTo(540 + m * 236, 520); c.lineTo(540 + m * 128, 740); c.closePath(); paint(c, shade(OLIVE, 0.1), {}, { width: 5 }); }
  c.beginPath(); c.moveTo(540, 650); c.lineTo(540, 2300); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); for (const y of [900, 1190, 1480]) { c.beginPath(); c.arc(566, y, 23, 0, TAU); paint(c, '#d9ab4a', {}, { width: 4 }); c.beginPath(); c.arc(560, y - 6, 8, 0, TAU); c.fillStyle = '#fff0c0'; c.fill(); }
  for (const x of [120, 690]) { c.beginPath(); c.roundRect(x, 1400, 290, 330, 14); paint(c, shade(OLIVE, 0.03), {}, { width: 4.5 }); c.beginPath(); c.moveTo(x - 6, 1396); c.lineTo(x + 296, 1396); c.lineTo(x + 280, 1476); c.lineTo(x + 145, 1506); c.lineTo(x + 10, 1476); c.closePath(); paint(c, shade(OLIVE, 0.1), {}, { width: 4.5 }); c.beginPath(); c.arc(x + 145, 1474, 13, 0, TAU); paint(c, '#d9ab4a', {}, { width: 3 }); }
  for (const m of [0, 1]) at(c, m ? 1000 : 80, 640, (d) => { d.rotate(m ? 0.42 : -0.42); d.beginPath(); d.roundRect(-120, -34, 240, 68, 12); paint(d, shade(OLIVE, -0.16), {}, { width: 4 }); d.beginPath(); d.arc(m ? -86 : 86, 0, 12, 0, TAU); paint(d, '#d9ab4a', {}, { width: 3 }); });
  at(c, 826, 1130, (d) => { d.rotate(Math.sin(t * 1.4) * 0.018); d.beginPath(); d.ellipse(14, 22, 176, 172, 0, 0, TAU); d.fillStyle = 'rgba(10,12,4,0.42)'; d.fill(); pvcMedal(fr, d, 168, { glow, shine: gleam, ribbon: 0.7 }); });
  c.restore();
}

/** A deer of the hermitage: grazing (eats 1) or with its head up. */
export function grazing(fr, t, S, x, ground, scale, flip, eats) {
  const up = eats ? 0 : 1, nod = drift(x, t, 0.5);
  creature(fr, S.De, { t, j: { neck: (up ? 214 : 300) + nod * 7, head: (up ? -206 : -236) + nod * 5 } }, { x, ground, scale, flip });
}

export function rigs() {
  const four = [0, 1, 2, 3];
  return { De: CAST.deer(), R: humanoid(CAST.dadhichi), I: humanoid(CAST.indra), V: humanoid(CAST.vritra), B: humanoid(CAST.brahma), T: humanoid(CAST.tvashtri), D: four.map((k) => humanoid(CAST.deva(k))), A: four.map((k) => humanoid(CAST.asura(k))) };
}
export { frame, seg, player, put, poseOf, walk, drawHeld, PALM, anvil, sparks, bolt, pvcMedal, spine, wrapped, stoneLinga, petalFall, godRays, haloRings, glowDisc, motes, overFeet, heavenWar, W, H, lerp, clamp, inv, smooth, drift, rgba, TAU };
