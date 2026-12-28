// One hill by one river, seen through the four ages: a grove of sages, a city of altars, a city of towers, and a crowded town of clay
// under a tired sky. As the ages turn, each stands up out of the hill, stays its while, and goes back into it.
import { W, H } from '../core/frame.mjs';
import { prng, clamp, smooth, rgba, shade, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { nagaraTemple } from '../props/temple.mjs';
import { view } from '../stage/camera.mjs';
import { moonlight } from '../stage/light.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { clouds } from './pillar.mjs';

const U = H / 1920, fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops), MUTE = { emissive() {}, appear() {} };
const ink = (c, w = 3) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
const SKY = [[['#3a7ab0', '#a8d4d8', '#fff2cc'], '#fff4d0', ['#d8e8e0', '#ffffff']], [['#6a2440', '#d8604a', '#ffcf8a'], '#ffd890', ['#c87868', '#ffd8b0']], [['#6a5a24', '#d8a83a', '#fff0b0'], '#fff0a8', ['#d8b878', '#fff6d8']], [['#1c2030', '#4a4a58', '#a8887a'], '#e8a888', ['#4a4a5c', '#a89a98']]];
const LAND = [['#8ac07a', '#3f7a4c', '#16382c'], ['#c89a5a', '#7a5a34', '#2c1c1c'], ['#b8b45a', '#6a7a34', '#24301c'], ['#8a8070', '#54504c', '#1a1a22']];
const LIGHT = [{ rim: '#fff4cc', shade: [30, 50, 74], warm: 0.12 }, { rim: '#ffd08a', shade: [54, 18, 34], warm: 0.24 }, { rim: '#fff0a8', shade: [54, 44, 20], warm: 0.2 }, { rim: '#d8b0a0', shade: [18, 18, 34], warm: 0.08 }];

const hill = (x, y) => y - 150 * U * Math.exp(-(((x - W * 0.5) / (430 * U)) ** 2)) - 30 * U * Math.sin(x / (240 * U));
function land(c, y, [top, mid, low]) {
  for (const [d, a, col] of [[-120, 0.7, shade(top, -0.2)], [0, 1, mid]]) { c.beginPath(); c.moveTo(-PAD, H + PAD); for (let x = -PAD; x <= W + PAD; x += 20) c.lineTo(x, d ? y + d * U + 60 * U * Math.sin(x / (170 * U) + 1) : hill(x, y)); c.lineTo(W + PAD, H + PAD); c.closePath(); c.globalAlpha = a; c.fillStyle = d ? col : fall(c, y - 180 * U, H, [[0, top], [0.35, mid], [1, low]]); c.fill(); c.globalAlpha = 1; ink(c, 4); }
  c.beginPath(); c.moveTo(W * 0.56, y + 20 * U); c.bezierCurveTo(W * 0.9, y + 90 * U, W * 0.1, y + 200 * U, W * 0.34, H + PAD); c.lineTo(W * 0.86, H + PAD); c.bezierCurveTo(W * 0.42, y + 240 * U, W * 1.1, y + 110 * U, W * 0.61, y + 20 * U); c.closePath(); c.fillStyle = shade('#7fc0d0', low === '#1a1a22' ? -0.4 : -0.05); c.fill(); ink(c, 4);
}
const tree = (c, x, y, s, col) => { const r = prng(Math.round(x * 7 + s)); c.save(); c.translate(x, y); c.beginPath(); c.moveTo(-s * 0.07, 0); c.lineTo(-s * 0.04, -s * 0.6); c.lineTo(s * 0.04, -s * 0.6); c.lineTo(s * 0.07, 0); c.closePath(); c.fillStyle = '#6a4632'; c.fill(); ink(c, 3); for (let k = 0; k < 13; k++) { const a = r() * TAU, d = s * 0.3 * r(); c.beginPath(); c.arc(Math.cos(a) * d * 1.2, -s * 0.78 + Math.sin(a) * d, s * (0.15 + r() * 0.09), 0, TAU); c.fillStyle = shade(col, (r() - 0.4) * 0.34); c.fill(); ink(c, 2.4); } c.restore(); };
const block = (c, x, y, w, n, col, roof) => { let q = w, yy = y; for (let i = 0; i < n; i++) { const h = w * 0.5; c.beginPath(); c.rect(x - q / 2, yy - h, q, h); c.fillStyle = shade(col, -0.05 * i); c.fill(); ink(c, 2.6); for (const k of [-0.28, 0, 0.28]) { c.beginPath(); c.rect(x + k * q - q * 0.06, yy - h * 0.7, q * 0.12, h * 0.44); c.fillStyle = (i + k * 10) % 2 ? '#3a2430' : '#ffd88a'; c.fill(); ink(c, 1.6); } yy -= h; q *= 0.84; } c.beginPath(); if (roof === 'flat') c.rect(x - q * 0.56, yy - 8 * U, q * 1.12, 10 * U); else { c.moveTo(x - q * 0.6, yy); c.quadraticCurveTo(x - q * 0.5, yy - q * 0.8, x, yy - q * 1.3); c.quadraticCurveTo(x + q * 0.5, yy - q * 0.8, x + q * 0.6, yy); c.closePath(); } c.fillStyle = roof === 'flat' ? shade(col, -0.3) : roof; c.fill(); ink(c, 2.8); };

/** What stands on the hill in each age. */
const TOWN = [
  (c, y) => { for (const [x, s] of [[60, 420], [990, 460], [250, 340], [820, 360], [420, 250], [680, 260]]) tree(c, x * U, hill(x * U, y) + 14 * U, s * U, ['#5aa05a', '#e8b04a', '#7ab86a'][Math.round(s) % 3]); for (const x of [470, 610]) { const g = hill(x * U, y) + 10 * U; c.beginPath(); c.moveTo((x - 70) * U, g); c.quadraticCurveTo((x - 40) * U, g - 130 * U, x * U, g - 170 * U); c.quadraticCurveTo((x + 40) * U, g - 130 * U, (x + 70) * U, g); c.closePath(); c.fillStyle = '#d8b46a'; c.fill(); ink(c, 3.6); c.beginPath(); c.ellipse(x * U, g - 28 * U, 20 * U, 36 * U, 0, 0, TAU); c.fillStyle = '#4a3024'; c.fill(); ink(c, 3); } },
  (c, y) => { for (const [x, s] of [[230, 0.3], [860, 0.32], [540, 0.52]]) nagaraTemple(MUTE, c, x * U, hill(x * U, y) + 16 * U, s * U, { stone: '#e08a5a', lit: 0.8 }); for (const x of [380, 710]) { const g = hill(x * U, y) + 14 * U; c.beginPath(); c.rect((x - 34) * U, g - 40 * U, 68 * U, 44 * U); c.fillStyle = '#a84a34'; c.fill(); ink(c, 3); c.beginPath(); c.moveTo((x - 24) * U, g - 40 * U); c.quadraticCurveTo((x - 30) * U, g - 84 * U, x * U, g - 130 * U); c.quadraticCurveTo((x + 30) * U, g - 84 * U, (x + 24) * U, g - 40 * U); c.closePath(); c.fillStyle = '#ffb03a'; c.fill(); ink(c, 3); } },
  (c, y) => { for (const [x, w, n] of [[120, 110, 3], [960, 120, 3], [270, 130, 4], [820, 130, 4], [420, 150, 5], [680, 150, 5], [550, 180, 6]]) block(c, x * U, hill(x * U, y) + 16 * U, w * U, n, '#f0dca0', ['#2f7f86', '#c8452e', '#d8a03a'][n % 3]); },
  (c, y) => { const r = prng(4); for (let k = 0; k < 34; k++) { const x = (-60 + (k % 17) * 75 + (k > 16 ? 36 : 0)) * U, d = k > 16 ? 60 : 4; block(c, x, hill(x, y) + d * U, (70 + r() * 34) * U, 1 + Math.floor(r() * 3), ['#8a7464', '#746a68', '#9a8a78'][k % 3], 'flat'); } for (let k = 0; k < 7; k++) { const x = (90 + k * 148) * U, g = hill(x, y) - 110 * U; for (let i = 0; i < 13; i++) { const q = i / 12; c.beginPath(); c.arc(x + (Math.sin(q * 5 + k) * 34 + q * 60) * U, g - q * (260 + (k % 3) * 60) * U, (9 + q * 26) * U, 0, TAU); c.fillStyle = `rgba(66,62,76,${0.34 * (1 - q)})`; c.fill(); } } }, // the last with the smoke of its hearths
];

/** age: which age it is, counted on from 0 (Krita) and coming round every four; the fraction is how far through it. ground: the foot of the hill. */
export function ageLand(fr, t, { age = 0, ground = H * 0.68, light = [W * 0.72, H * 0.26] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 }; const c = fr.ctx, u = ((age % 4) + 4) % 4, k = Math.floor(u), f = u - k, next = (k + 1) % 4, turn = smooth(clamp((f - 0.86) / 0.14));
  const show = (name, depth, draw) => { lay(fr, depth, painted(`age ${name} ${k} ${ground}`, (p) => draw(p, k))); if (turn > 0) { c.save(); c.globalAlpha *= turn; lay(fr, depth, painted(`age ${name} ${next} ${ground}`, (p) => draw(p, next))); c.restore(); } };
  show('sky', 0.1, (p, i) => { const [s, glow, cl] = SKY[i]; p.fillStyle = fall(p, 0, ground, s.map((q, j) => [[0, 0.55, 1][j], q])); p.fillRect(-PAD, -PAD, LW, LH); glowAt(p, ...light, 700 * U, glow, 0.7); clouds(p, { y: ground - 190 * U, r0: 110 * U, color: cl[0], light: cl[1], n: 20, seed: 5 + i, deep: 200 }); });
  const up = Math.min(smooth(clamp(f / 0.11)), 1 - smooth(clamp((f - 0.89) / 0.11))), img = painted(`age town ${k} ${ground}`, (p) => TOWN[k](p, ground));
  view(c, fr.cam, 1); c.save(); c.beginPath(); c.rect(-PAD, -PAD, LW, ground + PAD + 120 * U); c.clip(); c.translate(Math.sin(t * 50) * 5 * (1 - up) * (up > 0 ? 1 : 0), (1 - up) * 640 * U); c.drawImage(img, -PAD, -PAD); c.restore();
  show('land', 1, (p, i) => land(p, ground + 40 * U, LAND[i]));
  if (up < 1) { const r = prng(8); for (let i = 0; i < 16; i++) { const x = r() * W, q = (r() + t * 1.4) % 1; c.beginPath(); c.arc(x, hill(x, ground) - q * 130 * U, (30 + r() * 60) * U * (0.5 + q), 0, TAU); c.fillStyle = rgba('#e8d8b8', 0.4 * (1 - q) * (1 - up)); c.fill(); } }
  moonlight(fr, light, LIGHT[turn > 0.5 ? next : k]);
}
