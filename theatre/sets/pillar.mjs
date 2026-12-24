// Where the column of fire stood (Shiva Purana, Vidyeshvara Samhita 6-8): the first shore, before the
// worlds were made, with nothing on it but rock and still water; the inside of the earth, which the column
// goes down through; and the sky above the clouds, which it goes up past. Each is painted in layers of
// depth. When the column stands there it is the only light, and every puppet is lit from its side.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { rock } from '../props/atmosphere.mjs';
import { fireColumn } from '../props/column.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

/** Stars and the pale river of them across the sky. */
export function stars(c, n, seed, y1 = H * 0.7) {
  const r = prng(seed);
  for (let i = 0; i < 26 * MANY; i++) glowAt(c, -PAD + r() * LW, H * (0.1 + 0.34 * r()) - (i % 5) * 20 * U, (90 + r() * 200) * U, i % 3 ? '#6a5aa8' : '#a8708a', 0.1);
  for (let i = 0; i < n * MANY; i++) {
    const a = r(), x = -PAD + r() * LW, y = -PAD + r() * (y1 + PAD), s = (0.8 + a * a * a * 4) * Math.sqrt(U);
    c.fillStyle = rgba('#fff3d6', 0.25 + a * 0.7); c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    if (a > 0.965) { c.strokeStyle = rgba('#fff3d6', 0.5); c.lineWidth = 1.6; for (const [dx, dy] of [[14, 0], [0, 14]]) { c.beginPath(); c.moveTo(x - dx, y - dy); c.lineTo(x + dx, y + dy); c.stroke(); } }
  }
}

/** A bank of cloud in cut paper: heaped rounds, each ringed inside, on a line at y. */
export function clouds(c, { y, r0, color, light, n, seed, deep = 500 }) {
  const r = prng(seed), count = Math.round(n * MANY), heap = [];
  for (let i = 0; i < count; i++) heap.push([-PAD + (i + r()) * LW / count, y - r() * r0 * 0.9, r0 * (0.55 + r() * 0.75)]);
  heap.sort((a, b) => a[1] - a[2] - (b[1] - b[2]));
  for (const [x, yy, q] of heap) {
    c.beginPath(); c.arc(x, yy, q, 0, TAU);
    c.fillStyle = fall(c, yy - q, yy + q, [[0, shade(color, 0.16)], [1, shade(color, -0.22)]]); c.fill(); c.strokeStyle = rgba(INK, 0.55); c.lineWidth = 2.6; c.stroke();
    for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(x, yy, q * (1 - k * 0.2), Math.PI * 1.08, Math.PI * 1.92); c.strokeStyle = rgba(light, 0.55 - k * 0.12); c.lineWidth = 3; c.stroke(); }
  }
  c.fillStyle = fall(c, y - r0 * 0.2, y + deep, [[0, rgba(shade(color, -0.1), 0)], [0.35, shade(color, -0.16)], [1, shade(color, -0.4)]]); c.fillRect(-PAD, y - r0 * 0.2, LW, deep + r0);
}

function water(c, y) {
  c.fillStyle = fall(c, y, y + 330 * U, [[0, '#46548a'], [0.25, '#26305e'], [1, '#10152e']]); c.fillRect(-PAD, y, LW, H + PAD - y);
  const r = prng(41);
  for (let i = 0; i < 90 * MANY; i++) {
    const q = r() ** 1.4, yy = y + (8 + q * 300) * U, w = (30 + q * 120) * (0.6 + r()) * U, x = -PAD + r() * LW;
    c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x - w * 0.5, yy - 9 * (0.4 + q), x, yy); c.quadraticCurveTo(x + w * 0.5, yy + 9 * (0.4 + q), x + w, yy);
    c.strokeStyle = rgba(i % 3 ? '#9fb0e0' : '#0a0e22', 0.35); c.lineWidth = 1.6 + q * 2.4; c.stroke();
  }
}

/** The rock of the shore: worn slabs with their edges lit, pools between them. */
function slabs(c, ground, warm) {
  const top = ground - 90 * U, r = prng(63);
  c.beginPath(); c.moveTo(-PAD, H + PAD); c.lineTo(-PAD, top + 40 * U);
  for (let x = -PAD, i = 0; x < W + PAD; i++) { const w = (90 + r() * 170) * U, d = (r() * 34 - 14) * U; c.lineTo(x + 12 * U, top + d); c.lineTo(x + w, top + d + 8 * U); c.lineTo(x + w + 8 * U, top + d + 26 * U); x += w + 14 * U; }
  c.lineTo(W + PAD, H + PAD); c.closePath();
  c.fillStyle = fall(c, top, H + 80 * U, warm ? [[0, '#8a5a48'], [0.3, '#5a3a3e'], [1, '#1c1220']] : [[0, '#5a5478'], [0.3, '#3a3656'], [1, '#14122a']]); c.fill();
  c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  const lit = warm ? '#ffb870' : '#b8b4e0';
  for (let i = 0; i < 60 * MANY; i++) {
    const q = r(), y = ground + (-52 + q ** 0.9 * 500) * U, s = (0.45 + q * 1.1) * U, x = -PAD + r() * LW, w = (70 + r() * 150) * s, h = (16 + r() * 24) * s;
    c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * 0.7, y - h); c.lineTo(x + w * 0.5, y - h * (0.8 + r() * 0.5)); c.lineTo(x + w, y - h * 0.2); c.lineTo(x + w * 0.6, y + h * 0.5); c.lineTo(x - w * 0.6, y + h * 0.6); c.closePath();
    c.fillStyle = rgba(warm ? tint('#6a4648', '#2a1a28', q) : tint('#4a4668', '#1e1c38', q), 0.8); c.fill(); c.strokeStyle = rgba(INK, 0.55); c.lineWidth = 2.4 * s + 1; c.stroke();
    c.beginPath(); c.moveTo(x - w * 0.95, y - 2); c.lineTo(x - w * 0.7, y - h); c.lineTo(x + w * 0.5, y - h); c.strokeStyle = rgba(lit, 0.5 * (1 - q * 0.6)); c.lineWidth = 2.6; c.stroke();
  }
  for (let i = 0; i < 16 * MANY; i++) { const q = r(), y = ground + (30 + q * 380) * U; c.save(); c.translate(-PAD + r() * LW, y); rock(c, (26 + r() * 50) * U * (0.7 + q), (14 + r() * 22) * U * (0.7 + q), i, warm ? '#5e4044' : '#474364'); c.restore(); }
}

/**
 * The first shore. ground: where the rock lies (stand the puppets a little below it). fire: how much of the
 * column's light there is, 0 the dark shore with a glow on the water, 1 the column standing. light: where
 * the light comes from. The column itself is drawn by pillar(), before the puppets.
 */
export function firstNight(fr, t, { ground = H * 0.76, fire = 0, light = [W / 2, H * 0.4], anger = 0 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, sea = ground - 330 * U, slow = (seed, k) => drift(seed, t, 0.05) * k;
  lay(fr, 0.06, painted('first sky', (p) => { p.fillStyle = fall(p, 0, H * 0.72, [[0, '#0a0c26'], [0.45, '#1e1c4c'], [0.78, '#4a3a6e'], [1, '#8a5f78']]); p.fillRect(-PAD, -PAD, LW, LH); stars(p, 420, 11); }));
  lay(fr, 0.16, painted(`first far clouds ${sea}`, (p) => clouds(p, { y: sea - 10 * U, r0: 130 * U, color: '#5a4a80', light: '#d8b8d0', n: 26, seed: 5 })), slow(3, 60));
  lay(fr, 0.34, painted(`first water ${sea}`, (p) => water(p, sea)));
  if (fire > 0) relight(fr, 0.34, light[0], sea - 60 * U, 900 * U, fire, anger);
  else relight(fr, 0.34, light[0], sea, 420 * U, 0.35, 0, '#e8a8b0');
  if (fire > 0) for (let k = 0; k < 13; k++) { // the fire lies on the water
    const y = sea + (10 + k * k * 1.9) * U, w = (60 + k * 13) * U; c.fillStyle = rgba('#ffc46a', 0.5 * fire * (1 - k / 14)); c.beginPath(); c.ellipse(light[0] + drift(k, t, 0.8) * 16, y, w, 3.4 * U, 0, 0, TAU); c.fill();
  }
  const dark = painted(`first rock ${ground}`, (p) => slabs(p, ground, false));
  if (fire < 1) lay(fr, 1, dark);
  if (fire > 0) { c.save(); c.globalAlpha = fire; lay(fr, 1, painted(`first rock ${ground} lit`, (p) => slabs(p, ground, true))); c.restore(); }
  if (fire > 0) { c.save(); c.translate(light[0], ground + 40 * U); c.scale(1, 0.3); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 760 * U, anger > 0.5 ? '#ff5a2a' : '#ff9a44', 0.75 * fire); c.restore(); }
  moonlight(fr, light, fire > 0.5 ? { rim: anger > 0.5 ? '#ff9a5a' : '#ffd08a', shade: [30, 10, 34], warm: 0.42 } : { rim: '#e8d0ff', shade: [14, 10, 44], warm: 0.18 });
}

/** The glow the fire throws on what lies at a depth. */
function relight(fr, depth, x, y, r, k, anger = 0, color = tint('#ff9a4a', '#ff3a1c', anger)) {
  const c = fr.ctx; view(c, fr.cam, depth); c.save(); c.globalCompositeOperation = 'screen'; glowAt(c, x, y, r, color, 0.8 * k); c.restore(); view(c, fr.cam, 1);
}

/** The column standing on the first shore. rise: 0 not there, 1 up out of sight. */
export function pillar(fr, t, x, ground, { w = 170, rise = 1, ...o } = {}) {
  fireColumn(fr, fr.ctx, x, t, { w, rise, foot: ground, ...o });
  if (rise <= 0.001) return;
  const c = fr.ctx, r = prng(47), k = Math.min(1, rise * 4); // the rock it broke through, thrown up round its foot
  for (let i = 0; i < 15; i++) { const a = Math.PI * (i / 14), s = w * (0.24 + r() * 0.3) * k; c.save(); c.translate(x - Math.cos(a) * w * (0.86 + r() * 0.12), ground + 6 + Math.sin(a) * w * 0.26); c.rotate((r() - 0.5) * 0.5 - Math.cos(a) * 0.3); rock(c, s * 1.5, s, i + 3, i % 2 ? '#7a4a40' : '#5e3a3c'); c.restore(); }
}

/** Low mist and small stones before the feet, out of focus: drawn last. */
export function nearRocks(fr, t, { warm = 1, blur = 6 } = {}) {
  lay(fr, 1.4, painted(`first lens ${warm} ${blur}`, (c) => {
    const r = prng(29);
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { c.save(); c.translate((s < 0 ? -30 : W + 30) - s * r() * 150 * U, H + (60 - r() * 70) * U); rock(c, (120 + r() * 130) * U, (70 + r() * 80) * U, 40 + k + (s > 0 ? 9 : 0), warm ? '#2c1a22' : '#1a1830'); c.restore(); }
  }, blur), drift(71, t, 0.2) * 12);
}

/** Lay a layer that repeats downwards, moved `dy`: what passes when one falls, digs or climbs. */
function scroll(fr, depth, key, draw, dy, blur = 0) {
  const img = painted(key, (c) => { for (const k of [-1, 0, 1]) { c.save(); c.translate(0, k * LH); draw(c); c.restore(); } }, blur), y = ((dy % LH) + LH) % LH;
  view(fr.ctx, fr.cam, depth);
  for (const k of [0, -1]) if (y + k * LH < LH && y + k * LH > -LH) fr.ctx.drawImage(img, -PAD, -PAD + y + k * LH + (k ? 1 : 0));
  view(fr.ctx, fr.cam, 1);
}

const EARTH = ['#6e4a34', '#5a3a30', '#7a5638', '#4c3230', '#66483a', '#583c38'];

function strata(c) {
  const n = EARTH.length, r = prng(17);
  for (let k = 0; k < n; k++) {
    const y = -PAD + (k / n) * LH, h = LH / n + 3, edge = (x) => Math.sin(x * 0.006 * U + k * 2) * 26 * U + Math.sin(x * 0.017 + k) * 9 * U;
    c.beginPath(); c.moveTo(-PAD, y + h + 40 * U); for (let x = -PAD; x <= W + PAD; x += 40) c.lineTo(x, y + edge(x)); c.lineTo(W + PAD, y + h + 40 * U); c.closePath();
    c.fillStyle = fall(c, y, y + h, [[0, shade(EARTH[k], 0.1)], [1, shade(EARTH[k], -0.16)]]); c.fill();
    c.beginPath(); for (let x = -PAD; x <= W + PAD; x += 40) c.lineTo(x, y + edge(x)); c.strokeStyle = rgba(INK, 0.8); c.lineWidth = 4; c.stroke();
    c.beginPath(); for (let x = -PAD; x <= W + PAD; x += 40) c.lineTo(x, y + edge(x) + 9); c.strokeStyle = 'rgba(255,214,150,0.28)'; c.lineWidth = 3; c.stroke();
  }
  for (let i = 0; i < 110 * MANY; i++) {
    const x = -PAD + r() * LW, y = -PAD + r() * LH, q = r();
    c.save(); c.translate(x, y);
    if (q < 0.6) { c.rotate(r() * 6); rock(c, (12 + r() * 34) * U, (9 + r() * 22) * U, i, tint('#8a7058', '#5a4a4a', r())); }
    else if (q < 0.72) for (let k = 0; k < 3; k++) { c.save(); c.rotate((k - 1) * 0.5); c.beginPath(); c.moveTo(-7 * U, 0); c.lineTo(-4 * U, -(34 + r() * 22) * U); c.lineTo(5 * U, -(40 + r() * 20) * U); c.lineTo(8 * U, 0); c.closePath(); c.fillStyle = ['#7fa8c8', '#b89ad0', '#9fc8b0'][i % 3]; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.restore(); }
    else { c.fillStyle = 'rgba(255,220,170,0.22)'; c.beginPath(); c.arc(0, 0, (3 + r() * 5) * U, 0, TAU); c.fill(); }
    c.restore();
  }
}

/** The dark sides of a shaft dug through the earth, open from x0 to x1. */
function shaft(c, x0, x1) {
  const r = prng(83);
  for (const s of [-1, 1]) {
    const x = s < 0 ? x0 : x1, edge = [];
    for (let i = 0; i <= 18; i++) edge.push([x + s * -(r() * 60 - 30) * U * (i % 18 ? 1 : 0), -PAD + i / 18 * LH]);
    c.beginPath(); c.moveTo(s < 0 ? -PAD : W + PAD, -PAD); edge.forEach((p) => c.lineTo(...p)); c.lineTo(s < 0 ? -PAD : W + PAD, LH - PAD); c.closePath();
    c.fillStyle = '#23161c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 6; c.stroke();
    c.beginPath(); edge.forEach((p) => c.lineTo(p[0] - s * -7, p[1])); c.strokeStyle = 'rgba(255,170,90,0.35)'; c.lineWidth = 4; c.stroke();
    for (let i = 0; i < 12; i++) { c.save(); c.translate(x + s * (70 + r() * 200) * U, -PAD + r() * LH); c.rotate(r() * 6); rock(c, (20 + r() * 40) * U, (14 + r() * 26) * U, i + (s > 0 ? 30 : 0), '#3a2830'); c.restore(); }
  }
}

/**
 * Inside the earth beside the column: its layers pass upwards as one goes down. down: how far, in stage
 * units. fireX: where the column stands. deep: 0..1, darker and bluer the deeper it is.
 */
export function underEarth(fr, t, { down = 0, fireX = W * 0.74, w = 200, deep = 0, sides = [60, W - 40] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx;
  scroll(fr, 0.6, 'earth strata', strata, -down * 0.6);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = rgba('#120a22', 0.2 + 0.42 * deep); c.fillRect(0, 0, W, H); c.restore();
  relight(fr, 1, fireX, H * 0.5, 900 * U, 0.9);
  fireColumn(fr, c, fireX, t, { w });
  scroll(fr, 1.15, `earth shaft ${sides}`, (p) => shaft(p, ...sides), -down * 1.15);
  moonlight(fr, [fireX, H * 0.5], { rim: '#ffd08a', shade: [24, 10, 26], warm: 0.4 });
}

/** The bottom of the shaft, heaped with what has been dug: what the digger stands on. */
export function rubble(fr, ground, seed = 4) {
  lay(fr, 1, painted(`earth rubble ${ground} ${seed}`, (c) => {
    const r = prng(seed);
    c.beginPath(); c.moveTo(-PAD, H + PAD); for (let x = -PAD; x <= W + PAD; x += 60) c.lineTo(x, ground - (50 + r() * 30) * U); c.lineTo(W + PAD, H + PAD); c.closePath();
    c.fillStyle = fall(c, ground - 80 * U, H, [[0, '#6a4636'], [0.4, '#40292a'], [1, '#1a1018']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
    for (let i = 0; i < 70 * MANY; i++) { const q = r(); c.save(); c.translate(-PAD + r() * LW, ground + (-46 + q * 420) * U); rock(c, (18 + r() * 46) * U * (0.6 + q), (12 + r() * 28) * U * (0.6 + q), i, tint('#7a5644', '#3a262a', q)); c.restore(); }
  }));
}

/** Clods and stones thrown up from a point where something digs. */
export function clods(fr, x, y, t, { seed = 3, n = 16, dir = -1, amt = 1 } = {}) {
  const c = fr.ctx, r = prng(seed);
  for (let i = 0; i < n; i++) {
    const life = 0.7 + r() * 0.35, q = ((t + r() * life) % life) / life, vx = dir * (90 + r() * 420) * U, vy = -(520 + r() * 620) * U, s = (20 + r() * 36) * U * amt, turn = r() * 9;
    const px = x + vx * q * life, py = y + vy * q * life + 0.5 * 2300 * U * (q * life) ** 2;
    if (py > y + 40) continue;
    c.save(); c.translate(px, py); c.rotate(turn * q); rock(c, s, s * 0.8, i, i % 3 ? '#7a5644' : '#5a4038'); c.restore();
  }
}

function skyCloud(n, r0, color, light, seed, loose = 0.7) {
  return (c) => {
    const r = prng(seed), count = Math.round(n * MANY);
    for (let i = 0; i < count; i++) {
      const x = -PAD + r() * LW, y = -PAD + ((i + (1 - loose) * 0.5 + r() * loose) / count) * LH, s = r0 * (0.7 + r() * 0.7), puffs = [];
      for (let k = -3; k <= 3; k++) puffs.push([x + k * s * 0.52, y - (3 - Math.abs(k)) * s * 0.16 * (0.7 + r() * 0.6), s * (0.62 - Math.abs(k) * 0.12)]);
      for (const [px, py, q] of puffs) { c.beginPath(); c.arc(px, py, q, 0, TAU); c.fillStyle = shade(color, -0.1); c.fill(); c.strokeStyle = rgba(INK, 0.6); c.lineWidth = 3; c.stroke(); }
      for (const [px, py, q] of puffs) { c.beginPath(); c.arc(px, py, q - 2, 0, TAU); c.fillStyle = fall(c, py - q, py + q, [[0, shade(color, 0.14)], [1, shade(color, -0.22)]]); c.fill(); for (let k = 1; k <= 2; k++) { c.beginPath(); c.arc(px, py, q * (1 - k * 0.26), Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = rgba(light, 0.45); c.lineWidth = 3; c.stroke(); } }
    }
  };
}

/**
 * Above the clouds beside the column: they pass downwards as one goes up. up: how far, in stage units
 * (falling, it runs back). high: 0 among the clouds, 1 past the last of them, only stars.
 */
export function highSky(fr, t, { up = 0, fireX = W * 0.26, w = 200, high = 0, fire = true } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx;
  lay(fr, 0.04, painted('high sky', (p) => { p.fillStyle = fall(p, -PAD, H + PAD, [[0, '#070a22'], [0.5, '#15184a'], [1, '#3a2f68']]); p.fillRect(-PAD, -PAD, LW, LH); }));
  scroll(fr, 0.1, 'high stars', (p) => stars(p, 460, 23, LH - PAD), up * 0.1);
  if (high < 1) { c.save(); c.globalAlpha = 1 - high; scroll(fr, 0.35, 'high far clouds', skyCloud(7, 120 * U, '#4a4684', '#c8b8e8', 7), up * 0.35); c.restore(); }
  if (fire) { relight(fr, 1, fireX, H * 0.5, 820 * U, 0.75); fireColumn(fr, c, fireX, t, { w }); }
  if (high < 1) { c.save(); c.globalAlpha = 1 - high; scroll(fr, 1, 'high near clouds', skyCloud(3.4, 190 * U, '#6a5a96', '#ffd8b8', 19), up); c.restore(); }
  moonlight(fr, [fireX, H * 0.5], { rim: '#ffd08a', shade: [16, 12, 50], warm: 0.22 });
}

/** Cloud at the lens, passing fast: drawn after whoever flies there. */
export function nearClouds(fr, { up = 0, high = 0 } = {}) {
  if (high >= 1) return;
  const c = fr.ctx; c.save(); c.globalAlpha = 0.42 * (1 - high); scroll(fr, 1.5, 'high lens clouds', skyCloud(1.5, 230 * U, '#7a5a86', '#c8a0b8', 31, 0.1), up * 1.7, 8); c.restore();
}
