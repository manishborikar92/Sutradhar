// A sea shore at night, lit by the moon that hangs over it: when the moon thins, its road on the water
// thins with it and the whole shore goes dark. Also the mouth of a river seen from high above. The shore can
// carry a temple on its sea wall (the temple of Somnath stands on such a shore at Prabhasa).
import { W, H } from '../core/frame.mjs';
import { prng, drift, clamp, lerp, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { flame } from '../props/lamps.mjs';
import { rock } from '../props/atmosphere.mjs';
import { nagaraTemple, baanStambh } from '../props/temple.mjs';
import { moonDisc, litOf } from '../props/moon.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars, clouds } from './pillar.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const MUTE = { emissive() {}, appear() {} }; // a painted layer holds no glow and no one's face

/** The dark a place falls into as its moon wanes: light 1 full moon, 0 none. Laid after everything. */
export function moonDark(fr, light, most = 0.5) {
  const k = most * (1 - clamp(light)); if (k <= 0.005) return;
  const c = fr.ctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = rgba('#04060f', k); c.fillRect(0, 0, W, H); c.restore();
}
/** The light of a moon that hangs at a point, as strong as the moon is full. */
export const moonOver = (fr, at, light) => moonlight(fr, at, { rim: tint('#33456e', '#fff0cc', clamp(0.15 + light)), shade: [10, 16, 44], warm: 0.1 + 0.1 * light });

export function nightSky(c, seed = 31) {
  c.fillStyle = fall(c, 0, H * 0.62, [[0, '#070c26'], [0.4, '#12265a'], [0.78, '#2c5480'], [1, '#6f8fa0']]); c.fillRect(-PAD, -PAD, LW, LH); stars(c, 340, seed, H * 0.5);
}

function sea(c, y) {
  c.fillStyle = fall(c, y, y + 520 * U, [[0, '#4a7894'], [0.16, '#23486a'], [0.6, '#12294a'], [1, '#0c1a34']]); c.fillRect(-PAD, y, LW, H + PAD - y);
  c.strokeStyle = rgba('#d8ecf0', 0.5); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.stroke();
  const r = prng(52);
  for (let i = 0; i < 170 * MANY; i++) { // swells in cut paper: a lit crest over a dark hollow
    const q = r() ** 1.3, yy = y + (10 + q * 430) * U, w = (26 + q * 130) * (0.6 + r()) * U, x = -PAD + r() * LW, h = (3 + q * 15) * U;
    c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x - w * 0.3, yy - h * 1.6, x, yy - h * 0.2); c.quadraticCurveTo(x + w * 0.4, yy - h * 1.2, x + w, yy); c.quadraticCurveTo(x, yy + h * 0.7, x - w, yy);
    c.fillStyle = i % 3 ? rgba('#5f93b0', 0.2 + 0.18 * (1 - q)) : 'rgba(6,14,34,0.35)'; c.fill();
    if (i % 3) { c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x - w * 0.3, yy - h * 1.6, x, yy - h * 0.2); c.strokeStyle = rgba('#dcecf0', 0.4); c.lineWidth = 1.4 + q * 2; c.stroke(); }
  }
}

const edgeAt = (x, ground) => ground - (120 + Math.sin(x / (260 * U)) * 18 + Math.sin(x / (97 * U)) * 6) * U;
const NIGHT_SAND = ['#5f7488', '#8a8478', '#7a6a5c', '#241e30'];
/** The beach, wet along the water's edge and paler above it. tones: from the wet sand down to the nearest. */
export function sand(c, ground, tones = NIGHT_SAND) {
  c.beginPath(); c.moveTo(-PAD, H + PAD); for (let x = -PAD; x <= W + PAD; x += 20) c.lineTo(x, edgeAt(x, ground)); c.lineTo(W + PAD, H + PAD); c.closePath();
  c.fillStyle = fall(c, ground - 130 * U, H + 60 * U, [[0, tones[0]], [0.12, tones[1]], [0.36, tones[2]], [1, tones[3]]]); c.fill();
  const r = prng(19);
  for (let i = 0; i < 70 * MANY; i++) { // ripples the wind has left
    const q = r(), y = ground + (-70 + q * 460) * U, x = -PAD + r() * LW, w = (60 + r() * 150) * U * (0.6 + q);
    c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.4, y - 12 * U, x, y); c.quadraticCurveTo(x + w * 0.4, y + 12 * U, x + w, y); c.strokeStyle = i % 2 ? 'rgba(240,226,196,0.28)' : 'rgba(26,18,38,0.36)'; c.lineWidth = (2 + q * 3) * U; c.stroke();
  }
  for (let i = 0; i < 34 * MANY; i++) { // shells and pebbles
    const q = r(), x = -PAD + r() * LW, y = ground + (-50 + q * 430) * U, s = (7 + r() * 11) * U * (0.7 + q);
    c.save(); c.translate(x, y); c.rotate(r() * 6);
    if (i % 3) rock(c, s * 2.4, s * 1.5, i, '#5e5866'); else { c.beginPath(); c.moveTo(0, s); for (let k = -3; k <= 3; k++) c.lineTo(Math.sin(k * 0.42) * s * 1.7, -Math.cos(k * 0.42) * s * 1.1); c.closePath(); c.fillStyle = '#e8d2b8'; c.fill(); c.strokeStyle = rgba(INK, 0.7); c.lineWidth = 1.8; c.stroke(); }
    c.restore();
  }
}

/** The stars wheeling round the pole, each drawing a short arc: `turn` turns so far. Drawn in the sky's own depth. */
export function starWheel(c, turn, at = [W * 0.5, H * 0.3]) {
  const r = prng(9); c.save(); c.translate(...at); c.rotate(turn * TAU); c.lineCap = 'round';
  for (let i = 0; i < 170; i++) { const R = 60 + r() * 1500 * U, a = r() * TAU, s = 0.03 + r() * 0.05; c.beginPath(); c.arc(0, 0, R, a, a + s); c.strokeStyle = rgba('#fff3d6', 0.25 + r() * 0.5); c.lineWidth = 1.6 + r() * 2.6; c.stroke(); }
  c.restore();
}

/** The long wash of the sea up the sand and back. foam: its edge, over water of the colour `water`. */
export function surf(fr, t, ground, light, { foam = tint('#7088a8', '#f4f2e4', light), water = '#3a6484' } = {}) {
  const c = fr.ctx, wash = Math.sin(t * 0.9) * 0.5 + 0.5;
  for (const [d, a, s] of [[0, 0.75, 0], [-30, 0.4, 1.7]]) {
    c.beginPath();
    for (let x = -120; x <= W + 120; x += 18) { const y = edgeAt(x, ground) + (d + 6 + wash * 34 + Math.sin(x / 61 + t * 0.7 + s) * 7 + Math.sin(x / 23 + s * 3) * 4) * U; if (x === -120) c.moveTo(x, y); else c.lineTo(x, y); }
    c.strokeStyle = rgba(foam, a); c.lineWidth = (d ? 4 : 8) * U; c.lineJoin = 'round'; c.stroke();
    if (!d) { c.lineTo(W + 120, ground - 190 * U); c.lineTo(-120, ground - 190 * U); c.closePath(); c.fillStyle = rgba(water, 0.32); c.fill(); }
  }
}

function shrineOnWall(c, y, x, s, lit) {
  const top = y - 40 * U;
  nagaraTemple(MUTE, c, x, top, s, { t: 2, lit, stone: tint('#76708e', '#d8b07a', lit * 0.75) }); baanStambh(c, x - 560 * s, top, s * 0.9, { stone: tint('#76708e', '#c8a478', lit * 0.6) });
  c.fillStyle = fall(c, top, y + 130 * U, [[0, '#8a7f88'], [0.2, '#62586c'], [1, '#2c2640']]); c.fillRect(-PAD, top, LW, 170 * U); c.fillStyle = '#a8998e'; c.fillRect(-PAD, top - 8 * U, LW, 18 * U); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(-PAD, top - 8 * U, LW, 18 * U);
  const r = prng(6); for (let row = 0; row < 4; row++) for (let q = -PAD - (row % 2) * 50 * U; q < W + PAD; q += 104 * U) { c.fillStyle = rgba(r() < 0.5 ? '#b0a2a0' : '#1c1630', 0.16); c.fillRect(q, top + (12 + row * 36) * U, 98 * U, 32 * U); c.strokeStyle = rgba(INK, 0.4); c.lineWidth = 2; c.strokeRect(q, top + (12 + row * 36) * U, 98 * U, 32 * U); }
}

/**
 * The shore. ground: where the sand lies (stand the puppets a little below it). moon: where the moon hangs;
 * phase and r: how it is; disc: false when its own is drawn by the film. light: how much light there is (as much
 * as the moon is full unless told). temple: 0..1, the temple on its sea wall, its lamps lit so far; spire: [x, scale].
 * turn: how far round the stars have wheeled; from: where the light comes from, when not from
 * the moon. road: its light on the water, there when the moon is.
 */
export function nightSea(fr, t, { ground = H * 0.76, moon = [W * 0.68, H * 0.21], phase = 0.5, r = 140, disc = true, light = litOf(phase), temple = null, spire = [W * 0.56, 0.95], from = null, turn = 0, road = disc } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, y = ground - 440 * U, near = temple !== null;
  lay(fr, 0.06, painted('sea sky', (p) => nightSky(p)));
  view(c, fr.cam, 0.06);
  if (light > 0.02) glowAt(c, ...moon, 900 * U, '#ffe0a0', 0.36 * light);
  if (turn) starWheel(c, turn);
  if (disc) { c.save(); c.translate(...moon); moonDisc(fr, c, r * U, phase); c.restore(); }
  lay(fr, 0.14, painted(`sea far clouds ${y}`, (p) => clouds(p, { y: y + 26 * U, r0: 92 * U, color: '#41648a', light: '#d8e6ee', n: 24, seed: 8, deep: 160 })), drift(4, t, 0.05) * 40);
  lay(fr, 0.34, painted(`sea water ${y}`, (p) => sea(p, y)));
  view(c, fr.cam, 0.34);
  if (road) for (let k = 0; k < 26; k++) { // the moon's road on the water, as wide as the moon is full
    const q = k / 25, yy = y + (8 + q * q * 420) * U, w = (22 + q * 170) * U * (0.12 + 0.88 * light) * (0.7 + 0.3 * Math.sin(t * 1.9 + k * 2.1)), x = moon[0] + drift(90 + k, t, 0.7) * (10 + q * 46) * U, a = (0.75 - 0.5 * q) * clamp(light * 1.6);
    if (a < 0.02) continue;
    c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x, yy - (3 + q * 8) * U, x + w, yy); c.quadraticCurveTo(x, yy + (3 + q * 8) * U, x - w, yy); c.fillStyle = rgba('#ffeec4', a); c.fill();
    fr.emissive((l) => { l.fillStyle = rgba('#ffe6b0', a * 0.5); l.beginPath(); l.ellipse(x, yy, w, (4 + q * 9) * U, 0, 0, TAU); l.fill(); });
  }
  if (near) {
    const [sx, ss] = spire, wall = (lit) => painted(`sea temple ${ground} ${spire} ${lit}`, (p) => shrineOnWall(p, ground - 130 * U, sx, ss * U, lit));
    lay(fr, 0.72, wall(0)); if (temple > 0) { c.save(); c.globalAlpha = Math.min(1, temple); lay(fr, 0.72, wall(1)); c.restore(); }
    view(c, fr.cam, 0.72);
    if (temple > 0) { for (let k = 0; k < 9; k++) { const x = sx + (-420 + k * 105) * ss * U, yy = ground - 170 * U - 90 * ss * U, on = clamp(temple * 9 - k); if (on > 0) { c.save(); c.translate(x, yy); c.globalAlpha *= on; flame(c, 26 * ss * U, t, 60 + k); c.restore(); glowDisc(fr, c, x, yy - 10 * U, 70 * U, '#ffc060', 0.8 * on); } } glowDisc(fr, c, sx + 120 * ss * U, ground - 640 * U, 520 * U, '#ffcf80', 0.32 * temple); }
  }
  lay(fr, 1, painted(`sea sand ${ground}`, (p) => sand(p, ground)));
  if (!near) surf(fr, t, ground, light);
  if (light > 0.02) { c.save(); c.translate(moon[0], ground + 60 * U); c.scale(1, 0.26); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 700 * U, '#ffe6b0', 0.34 * light); c.restore(); }
  moonOver(fr, from ?? moon, light);
}

/** Grass of the dunes at the lens, out of focus. Drawn last. */
export function nearDunes(fr, t, { sides = [-1, 1] } = {}) {
  lay(fr, 1.4, painted(`sea lens ${sides}`, (c) => {
    const r = prng(23);
    for (const s of sides) for (let k = 0; k < 16; k++) { c.save(); c.translate((s < 0 ? -30 : W + 30) - s * r() * 210 * U, H + 70 * U); c.rotate(-s * (r() * 0.7 - 0.1)); c.beginPath(); c.moveTo(-9 * U, 0); c.quadraticCurveTo(-4 * U, -200 * U, s * -46 * U, -(300 + r() * 190) * U); c.quadraticCurveTo(12 * U, -190 * U, 12 * U, 0); c.closePath(); c.fillStyle = shade('#0c1526', r() * 0.12); c.fill(); c.restore(); }
  }, 6), drift(71, t, 0.25) * 16);
}

const course = (u) => [lerp(-40, 560, u) + Math.sin(u * 8.2) * 190 * (1 - u * 0.45), lerp(-120, 1240, u) + Math.sin(u * 5) * 40];
// drawn on a sheet 1080 wide and 1920 high, scaled to the picture; X0 to X1 is as far as a layer reaches on it
const X0 = 540 - (W / 2 + PAD) / U, X1 = 540 + (W / 2 + PAD) / U, XW = X1 - X0, Y0 = -PAD / U, Y1 = (H + PAD) / U;
const sheet = (c) => { c.save(); c.translate(W / 2 - 540 * U, 0); c.scale(U, U); };
/** The mouth of a river seen from high above: it winds down through dark country and opens into the sea.
 * run: 0..1, how far its shining water has come; light: the moon on it. */
export function riverMouth(fr, t, { run = 1, light = 0.5 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, coast = (x) => 1190 + Math.sin(x / 190) * 46 + Math.sin(x / 71) * 14 - (x - 540) * 0.16;
  lay(fr, 0.96, painted('river country', (p) => {
    sheet(p);
    p.fillStyle = fall(p, Y0, 1300, [[0, '#16263a'], [0.6, '#2a4a44'], [1, '#56603e']]); p.fillRect(X0, Y0, XW, Y1 - Y0);
    const r = prng(37);
    for (let i = 0; i < 90 * MANY; i++) { const x = X0 + r() * XW, y = Y0 + r() * 1560, w = 70 + r() * 130; p.save(); p.translate(x, y); p.rotate(-0.3 + (r() - 0.5) * 0.5); p.fillStyle = rgba(['#4a6a44', '#6a6a3e', '#2c4a40', '#7a7044'][i % 4], 0.5); p.fillRect(-w / 2, -w * 0.2, w, w * 0.4); p.strokeStyle = 'rgba(12,16,24,0.5)'; p.lineWidth = 2.4; p.strokeRect(-w / 2, -w * 0.2, w, w * 0.4); for (let k = 1; k < 5; k++) { p.beginPath(); p.moveTo(-w / 2, -w * 0.2 + k * w * 0.08); p.lineTo(w / 2, -w * 0.2 + k * w * 0.08); p.strokeStyle = 'rgba(232,220,160,0.16)'; p.stroke(); } p.restore(); }
    for (let i = 0; i < 150 * MANY; i++) { const x = X0 + r() * XW, y = Y0 + r() * 1540, s = 12 + r() * 20; p.beginPath(); p.arc(x, y, s, 0, TAU); p.fillStyle = shade('#24463c', r() * 0.2 - 0.05); p.fill(); p.strokeStyle = 'rgba(8,14,22,0.6)'; p.lineWidth = 2; p.stroke(); p.beginPath(); p.arc(x, y, s * 0.62, Math.PI * 1.1, Math.PI * 1.8); p.strokeStyle = 'rgba(190,214,190,0.35)'; p.stroke(); }
    const shore = (d) => { p.beginPath(); p.moveTo(X0, Y1); for (let x = X0; x <= X1; x += 16) p.lineTo(x, coast(x) + d); p.lineTo(X1, Y1); p.closePath(); };
    shore(-34); p.fillStyle = '#b8a47e'; p.fill(); p.strokeStyle = INK; p.lineWidth = 3; p.stroke(); shore(12); p.fillStyle = fall(p, 1180, 2120, [[0, '#3f7a96'], [0.3, '#1e466a'], [1, '#0a1a36']]); p.fill();
    for (let i = 0; i < 80 * MANY; i++) { const x = X0 + r() * XW, y = 1260 + r() * 980, w = 40 + r() * 100; p.beginPath(); p.moveTo(x - w, y); p.quadraticCurveTo(x, y - 14, x + w, y); p.strokeStyle = rgba('#a8d0dc', 0.24); p.lineWidth = 3; p.stroke(); }
    const bed = (w) => { p.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = course(i / 60); if (i) p.lineTo(x, y); else p.moveTo(x, y); } p.lineWidth = w; p.lineJoin = 'round'; p.lineCap = 'round'; };
    bed(112); p.strokeStyle = '#a8946e'; p.stroke(); bed(88); p.strokeStyle = '#1c3a52'; p.stroke(); p.restore();
  }));
  sheet(c); const end = clamp(run) * 60; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [w, col, a] of [[78, '#5fa8c4', 0.85], [44, '#a8dcE8', 0.5], [12, '#fff6dc', 0.55]]) { // the water itself, coming down
    c.beginPath(); for (let i = 0; i <= end; i++) { const [x, y] = course(i / 60); if (i) c.lineTo(x + Math.sin(i * 0.9 + t * 2) * (w < 20 ? 14 : 0), y); else c.moveTo(x, y); }
    c.strokeStyle = rgba(col, a); c.lineWidth = w; c.stroke();
  }
  for (let k = 0; k < 26; k++) { const u = ((k / 26 + t * 0.11) % 1) * clamp(run), [x, y] = course(u); glowDisc(fr, c, x + Math.sin(k * 7) * 26, y, 34, '#fff0c8', 0.75 * (0.4 + light)); }
  const met = clamp((run - 0.92) / 0.08), [mx, my] = course(1);
  for (let k = 1; k <= 6; k++) { const q = ((k / 6 + t * 0.16) % 1), R = 70 + q * 420; c.beginPath(); for (let i = 0; i <= 24; i++) { const a = Math.PI * (0.05 + 0.9 * i / 24), x = mx + Math.cos(a) * R, y = my + 40 + Math.sin(a) * R * 0.62; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = rgba('#e8f8f4', 0.6 * met * (1 - q)); c.lineWidth = 7 * (1 - q) + 2; c.stroke(); }
  if (met > 0) glowDisc(fr, c, mx, my + 60, 330, '#ffeec0', 0.6 * met); c.restore();
  moonOver(fr, [W * 0.7, H * 0.2], light);
}
