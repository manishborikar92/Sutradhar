// A mountain forest at night: a full moon over snow peaks, two ranks of deodars in the mist, and a
// clearing thick with grass, stones and flowers. Every part stands at its own depth and is sized by
// the picture, so it fills a tall frame or a wide one. The moon lights every puppet that stands in it.
import { W, H, LIGHT_SCALE } from '../core/frame.mjs';
import { prng, drift, clamp, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { leafHeart } from '../props/flora.mjs';
import { fern, rock } from '../props/atmosphere.mjs';
import { gradient } from '../props/sky.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';

const U = H / 1920; // the unit things are sized by: 1 in a picture 1920 high
const MANY = LW / (1720 * U); // how many times more things a wide picture needs across
const DEPTH = { sky: 0.06, peaks: 0.2, farTrees: 0.38, nearTrees: 0.62, floor: 1, canopy: 1.12, lens: 1.45 };
export const DEPTHS = Object.values(DEPTH);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

/** A round light that fades to nothing. */
export const glowAt = glow;
function glow(c, x, y, r, color, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.4, rgba(color, alpha * 0.4)); g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A deodar in cut leather: drooping tiers, each edged with light. */
export function deodar(c, x, y, h, color, light, seed) {
  const r = prng(seed), tiers = 9;
  c.save(); c.translate(x, y);
  c.fillStyle = shade(color, -0.35); c.fillRect(-h * 0.014, -h * 0.98, h * 0.028, h);
  for (let k = 0; k < tiers; k++) {
    const u = k / (tiers - 1), yy = -h * (0.16 + 0.8 * u), w = h * 0.27 * (1 - u * 0.86) * (0.9 + r() * 0.2), d = h * 0.13;
    c.beginPath(); c.moveTo(0, yy - d * 0.8);
    c.quadraticCurveTo(w * 0.45, yy - d * 0.25, w, yy + d * 0.25);
    for (let i = 1; i <= 14; i++) {
      const px = w - (i / 14) * 2 * w;
      c.lineTo(px, yy + d * 0.25 * Math.abs(px / w) + (i % 2 ? d * 0.42 : d * 0.08) * (0.7 + r() * 0.5));
    }
    c.quadraticCurveTo(-w * 0.45, yy - d * 0.25, 0, yy - d * 0.8); c.closePath();
    c.fillStyle = shade(color, -0.18 + 0.2 * u); c.fill();
    c.strokeStyle = rgba('#0a0d0c', 0.7); c.lineWidth = 2.2; c.stroke();
    c.beginPath(); c.moveTo(0, yy - d * 0.78); c.quadraticCurveTo(w * 0.45, yy - d * 0.23, w, yy + d * 0.25);
    c.strokeStyle = rgba(light, 0.55); c.lineWidth = 2.6; c.stroke();
  }
  c.restore();
}

/** The starry sky and the great paper moon at a point, with its ring of beads. */
export const moonSky = sky;
function sky(c, [mx, my]) {
  c.fillStyle = fall(c, 0, H * 0.78, [[0, '#0a1230'], [0.42, '#173056'], [0.75, '#2f5a72'], [1, '#6d7f70']]);
  c.fillRect(-PAD, -PAD, LW, LH);
  const r = prng(5);
  for (let i = 0; i < 260 * MANY; i++) {
    const a = r();
    c.fillStyle = rgba('#fff3d0', 0.25 + a * 0.7);
    c.beginPath(); c.arc(-PAD + r() * LW, -PAD + r() * (H * 0.68 + PAD), (0.8 + a * a * 2.6) * Math.sqrt(U), 0, TAU); c.fill();
  }
  glow(c, mx, my, 760 * U, '#ffe7b0', 0.55);
  c.beginPath(); c.arc(mx, my, 150 * U, 0, TAU); c.fillStyle = '#fbe8bd'; c.fill(); c.strokeStyle = '#8a6a3a'; c.lineWidth = 3; c.stroke();
  for (let k = 0; k < 44; k++) {
    const a = k / 44 * TAU;
    c.beginPath(); c.arc(mx + Math.cos(a) * 172 * U, my + Math.sin(a) * 172 * U, 4.2 * U, 0, TAU); c.fillStyle = rgba('#ffe3a0', 0.8); c.fill();
  }
  for (const [dx, dy, q] of [[-40, -30, 34], [36, 20, 46], [-20, 60, 22], [60, -50, 18]]) {
    c.beginPath(); c.arc(mx + dx * U, my + dy * U, q * U, 0, TAU); c.fillStyle = 'rgba(190,150,90,0.22)'; c.fill();
  }
}

function peaks(c) {
  for (const [base, height, color, seed] of [[980, 420, '#5a7d94', 3], [1120, 300, '#36586c', 8]]) {
    const y = base * U, a = height * U, n = 2 * Math.round(6 * MANY), r = prng(seed), P = [];
    for (let i = 0; i <= n; i++) P.push([-PAD + i / n * LW, y - (i % 2 ? a * (0.55 + r() * 0.45) : a * 0.12 * r())]);
    c.beginPath(); c.moveTo(-PAD, H + PAD); P.forEach((p) => c.lineTo(...p)); c.lineTo(W + PAD, H + PAD); c.closePath();
    c.fillStyle = fall(c, y - a, y + 250 * U, [[0, shade(color, 0.2)], [1, shade(color, -0.35)]]); c.fill();
    c.strokeStyle = 'rgba(12,22,34,0.8)'; c.lineWidth = 3; c.stroke();
    for (let i = 1; i < n; i += 2) { // snow: a lit cap with its far side in blue shade
      const [x, yy] = P[i], q = a * 0.34;
      c.beginPath(); c.moveTo(x, yy);
      for (const [px, py] of [[0.55, 0.8], [0.22, 0.62], [0.05, 1], [-0.2, 0.6], [-0.5, 0.85]]) c.lineTo(x + q * px, yy + q * py);
      c.closePath(); c.fillStyle = '#e8eee6'; c.fill(); c.strokeStyle = 'rgba(12,22,34,0.6)'; c.stroke();
      c.beginPath(); c.moveTo(x, yy);
      for (const [px, py] of [[-0.5, 0.85], [-0.2, 0.6], [0, 0.4]]) c.lineTo(x + q * px, yy + q * py);
      c.closePath(); c.fillStyle = 'rgba(70,110,140,0.55)'; c.fill();
    }
    c.fillStyle = fall(c, y - 40 * U, y + 220 * U, [[0, 'rgba(190,205,190,0)'], [1, 'rgba(190,205,190,0.4)']]);
    c.fillRect(-PAD, y - 40 * U, LW, H + PAD - y + 40 * U);
  }
}

function trees(c, { y, h, color, n, seed }) {
  const r = prng(seed), count = Math.round(n * MANY);
  c.fillStyle = shade(color, -0.2); c.fillRect(-PAD, y + 5, LW, H + PAD - y);
  for (let i = 0; i < count; i++) deodar(c, -PAD + (i + 0.3 + r() * 0.5) * LW / count, y + r() * 40 * U, h * (0.75 + r() * 0.5), shade(color, r() * 0.12 - 0.06), '#f4dca0', seed + i);
  c.fillStyle = fall(c, y - 260 * U, y + 60 * U, [[0, 'rgba(150,180,170,0)'], [1, 'rgba(170,200,180,0.5)']]); // the mist between the ranks
  c.fillRect(-PAD, y - 260 * U, LW, H + PAD - y + 260 * U);
}

/** A rock face from x to the right edge and past it, from the ground up out of the trees. */
function cliffFace(c, e) {
  const P = [[0, 1500], [26, 1180], [8, 940], [60, 700], [44, 520], [130, 380], [300, 330], [520, 260], [760, 300]].map(([x, y]) => [e + x * U, y * U]);
  c.beginPath(); c.moveTo(e - 20 * U, H * 0.9); P.forEach((p) => c.lineTo(...p)); c.lineTo(W + PAD + 900, 220 * U); c.lineTo(W + PAD + 900, H * 0.9); c.closePath();
  c.fillStyle = fall(c, 300 * U, 1500 * U, [[0, '#8f8168'], [0.5, '#75654f'], [1, '#40342a']]); c.fill();
  c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
  c.save(); c.clip();
  const r = prng(71);
  for (let i = 0; i < 70 * MANY; i++) {
    let x = -PAD + r() * LW, y = (300 + r() * 1200) * U;
    c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 120 * U; y += (20 + r() * 60) * U; c.lineTo(x, y); }
    c.strokeStyle = rgba(r() < 0.5 ? '#2a1c12' : '#c9ab7c', 0.35); c.lineWidth = 2 + r() * 2; c.stroke();
  }
  for (let i = 0; i < 26 * MANY; i++) {
    c.fillStyle = rgba(r() < 0.5 ? '#5f7a4a' : '#9a8a5a', 0.4);
    c.beginPath(); c.ellipse(-PAD + r() * LW, (320 + r() * 1100) * U, (10 + r() * 44) * U, (8 + r() * 22) * U, r() * 3, 0, TAU); c.fill();
  }
  c.restore();
}

function floor(c, { ground, warm, cliff }) {
  if (cliff != null) cliffFace(c, cliff);
  c.beginPath(); c.moveTo(-PAD, H + PAD); c.lineTo(-PAD, ground - 60 * U);
  c.quadraticCurveTo(W * 0.3, ground - 110 * U, W * 0.6, ground - 70 * U); c.quadraticCurveTo(W * 0.9, ground - 40 * U, W + PAD, ground - 90 * U);
  c.lineTo(W + PAD, H + PAD); c.closePath();
  c.fillStyle = fall(c, ground - 110 * U, H + 100 * U, [[0, '#4d5a3a'], [0.35, '#3a3f28'], [1, '#17160e']]); c.fill();
  c.strokeStyle = '#141a12'; c.lineWidth = 4; c.stroke();
  c.save(); c.translate(...warm); c.scale(1, 0.3); c.globalCompositeOperation = 'screen'; glow(c, 0, 0, 620 * U, '#ffb45a', 0.75); c.restore();
  const r = prng(97);
  for (let i = 0; i < 285 * MANY; i++) {
    const y = ground + (-70 + r() ** 0.8 * 470) * U, x = -PAD + r() * LW, s = (0.5 + ((y - ground) / U + 70) / 420) * U;
    const near = clamp(1 - Math.hypot((x - warm[0]) / (520 * U), (y - warm[1]) / (260 * U))), q = r();
    c.save(); c.translate(x, y);
    if (q < 0.62) grass(c, r, s, near);
    else if (q < 0.78) { c.rotate(r() * 6); leafHeart(c, 18 * s + 8 * U, tint(['#b5642e', '#8a7a34', '#c58a3a'][i % 3], '#ffd890', near * 0.4), {}); }
    else if (q < 0.9) rock(c, (30 + r() * 50) * s, (16 + r() * 24) * s, i, tint('#6a6456', '#e0a860', near * 0.45));
    else flower(c, s, i % 2 ? '#f0ead2' : '#e4703a');
    c.restore();
  }
}

function grass(c, r, s, near) {
  c.lineWidth = 3.2 * s; c.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    c.beginPath(); c.moveTo((k - 3) * 4 * s, 0);
    c.quadraticCurveTo((k - 3) * 6 * s, -20 * s, (k - 3) * (9 + r() * 6) * s, -(30 + r() * 34) * s);
    c.strokeStyle = tint(shade('#4f6a38', r() * 0.3 - 0.2), '#f6c470', near * 0.65); c.stroke();
  }
}

function flower(c, s, color) {
  for (let k = 0; k < 5; k++) {
    const a = k * TAU / 5;
    c.beginPath(); c.ellipse(Math.cos(a) * 7 * s, -26 * s + Math.sin(a) * 7 * s, 6 * s, 4.4 * s, a, 0, TAU);
    c.fillStyle = color; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
  }
  c.beginPath(); c.arc(0, -26 * s, 3.4 * s, 0, TAU); c.fillStyle = '#f3c040'; c.fill();
}

/**
 * The clearing. ground: where the floor lies (stand the puppets a little below it). moon: where the light
 * comes from. warm: where a lamp or a fire, or the eye, warms the floor. cliff: a rock face from that x to the right.
 */
export function forest(fr, t, { ground = H * 0.78, moon = [W * 0.71, H * 0.245], warm = [W / 2, ground], cliff = null } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  lay(fr, DEPTH.sky, painted(`forest sky ${moon}`, (c) => sky(c, moon)));
  fr.emissive((c) => { c.setTransform(LIGHT_SCALE, 0, 0, LIGHT_SCALE, 0, 0); glow(c, ...moon, 420 * U, '#ffe0a0', 0.5); });
  lay(fr, DEPTH.peaks, painted('forest peaks', peaks));
  const sway = (seed) => drift(seed, t, 0.1) * 5;
  lay(fr, DEPTH.farTrees, painted('forest far trees', (c) => trees(c, { y: 1330 * U, h: 560 * U, color: '#3b7470', n: 10, seed: 21 })), sway(21));
  lay(fr, DEPTH.nearTrees, painted('forest near trees', (c) => trees(c, { y: 1420 * U, h: 800 * U, color: '#1d4a42', n: 5.5, seed: 34 })), sway(34));
  lay(fr, DEPTH.floor, painted(`forest floor ${ground} ${warm} ${cliff}`, (c) => floor(c, { ground, warm, cliff })));
  moonlight(fr, moon);
}

/** The leaves of a near tree across the top of the picture, moving. Drawn after the puppets. */
export function canopy(fr, t, { seed = 9, n = 130, depth = DEPTH.canopy } = {}) {
  const c = fr.ctx, r = prng(seed), over = 80 + PAD * 0.4;
  view(c, fr.cam, depth);
  c.strokeStyle = '#2a1e16'; c.lineCap = 'round';
  for (const [x0, y0, x1, y1, w] of [[-0.11, 60, 0.52, 210, 34], [0.19, 110, 0.39, 330, 16], [1.13, -30, 0.7, 190, 28], [0.89, 90, 0.83, 300, 12]]) {
    c.lineWidth = w * U; c.beginPath(); c.moveTo(x0 * W, y0 * U); c.quadraticCurveTo((x0 + x1) / 2 * W, (y0 - 10) * U, x1 * W, y1 * U); c.stroke();
  }
  for (let i = 0; i < n * W / (1080 * U); i++) {
    const x = -over + r() * (W + over * 2), side = Math.abs(x - W / 2) / (W / 2), y = (-60 + r() * (170 + 300 * side ** 1.6)) * U, s = (46 + r() * 40) * U, d = r();
    c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 1.1 + drift(seed + i, t, 0.55) * 0.2);
    leafHeart(c, s, tint(shade('#2f5a3a', d * 0.35 - 0.2), '#f2d48a', d * d * 0.4), {});
    c.restore();
  }
  view(c, fr.cam, 1);
}

/** Ferns right at the lens, out of focus, in the bottom corners. Drawn last. */
export function nearLeaves(fr, t, { sides = [-1, 1], blur = 7, low = 0, seed = 38 } = {}) {
  lay(fr, DEPTH.lens, painted(`forest lens ${sides} ${blur} ${low} ${seed}`, (c) => {
    const r = prng(seed);
    for (const s of sides) for (let k = 0; k < 9; k++) {
      c.save(); c.translate((s < 0 ? 0 : W) + s * (60 - r() * 120) * U, H + (90 + low - r() * 160) * U); c.rotate(-s * (0.15 + r() * 0.8));
      fern(c, (240 + r() * 200) * U, shade('#0a1712', r() * 0.1), { bend: -s * 0.5, leaflets: 11, w: 0.22 });
      c.restore();
    }
  }, blur), drift(77, t, 0.22) * 16);
}
