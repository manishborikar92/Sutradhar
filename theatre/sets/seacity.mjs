// Kushasthali, the city Revata built in the depths of the ocean (Bhagavata Purana 9.3.28): white walls and coral roofs standing
// straight out of the water, and the hall of its kings, open to the sea. Both can be seen again when their people are long gone.
import { W, H } from '../core/frame.mjs';
import { prng, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { fern, rock } from '../props/atmosphere.mjs';
import { flame } from '../props/lamps.mjs';
import { view } from '../stage/camera.mjs';
import { moonlight } from '../stage/light.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { openSea } from './seashore.mjs';
import { HOURS } from './widesky.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920, fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const ink = (c, w = 3) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
const STONE = { live: ['#f3ead6', '#d8583e', '#2f8f98', '#ffe6a0'], lost: ['#8a94a0', '#6e6470', '#5a6a78', '#1a2230'] };

/** One house at the origin, w wide: storeys of white stone, arched windows, a roof of coral or sea-green. */
function house(c, w, tall, k, S, r, lost) {
  let y = 0, q = w;
  for (let i = 0; i < tall; i++) {
    const h = w * (0.62 - i * 0.05); c.beginPath(); c.rect(-q / 2, y - h, q, h); c.fillStyle = shade(S[0], -0.05 * ((i + k) % 3)); c.fill(); ink(c, 2.6);
    const n = Math.max(2, Math.round(q / 34)); for (let j = 0; j < n; j++) { const x = (j + 0.5) / n * q - q / 2, a = q / n * 0.27; c.beginPath(); c.moveTo(x - a, y - h * 0.16); c.lineTo(x - a, y - h * 0.56); c.arc(x, y - h * 0.56, a, Math.PI, 0); c.lineTo(x + a, y - h * 0.16); c.closePath(); c.fillStyle = r() < 0.55 ? S[3] : shade(S[2], -0.3); c.fill(); ink(c, 1.8); }
    c.beginPath(); c.rect(-q * 0.55, y - h - 7, q * 1.1, 9); c.fillStyle = S[2]; c.fill(); ink(c, 2.2); y -= h + 7; q *= 0.76;
  }
  if (lost && k % 2) { c.beginPath(); c.moveTo(-q * 0.5, y); c.lineTo(-q * 0.44, y - q * 0.5); c.lineTo(-q * 0.1, y - q * 0.24); c.lineTo(q * 0.12, y - q * 0.6); c.lineTo(q * 0.5, y); c.closePath(); c.fillStyle = S[1]; c.fill(); ink(c, 2.6); return; } // a roof fallen in
  c.beginPath(); c.moveTo(-q * 0.56, y); c.bezierCurveTo(-q * 0.8, y - q * 0.7, -q * 0.14, y - q * 0.86, 0, y - q * 1.4); c.bezierCurveTo(q * 0.14, y - q * 0.86, q * 0.8, y - q * 0.7, q * 0.56, y); c.closePath(); c.fillStyle = k % 3 === 1 ? S[2] : S[1]; c.fill(); ink(c, 2.8);
  c.beginPath(); c.moveTo(0, y - q * 1.35); c.lineTo(0, y - q * 2); ink(c, 4); if (!lost) { c.beginPath(); c.moveTo(0, y - q * 2); c.lineTo(q * 0.7, y - q * 1.84); c.lineTo(0, y - q * 1.64); c.closePath(); c.fillStyle = '#f0a83a'; c.fill(); ink(c, 2); }
}

function city(c, x, y, s, lost) {
  const S = STONE[lost ? 'lost' : 'live'], r = prng(28); c.save(); c.translate(x, y); c.scale(s * U, s * U);
  for (const [px, py, w, tall, k] of [[-330, -196, 96, 3, 1], [320, -204, 100, 3, 2], [-210, -236, 112, 4, 0], [200, -240, 116, 4, 4], [0, -262, 168, 5, 3], [-400, -120, 92, 2, 2], [404, -120, 96, 2, 0], [-100, -196, 104, 3, 5], [108, -196, 104, 3, 1], [-280, -118, 112, 2, 3], [284, -118, 110, 2, 5], [-150, -112, 118, 2, 1], [152, -112, 118, 2, 4], [0, -112, 132, 2, 0]]) { c.save(); c.translate(px, py); if (lost) c.rotate((r() - 0.5) * 0.08); house(c, w, tall, k, S, r, lost); c.restore(); }
  c.beginPath(); c.moveTo(-500, 24); c.lineTo(-476, -126); c.lineTo(476, -126); c.lineTo(500, 24); c.closePath(); c.fillStyle = fall(c, -126, 24, [[0, shade(S[0], -0.04)], [1, shade(S[0], -0.34)]]); c.fill(); ink(c, 4);
  for (let k = 0; k < 23; k++) { if (lost && r() < 0.4) continue; c.beginPath(); c.rect(-474 + k * 41.4, -146, 26, 22); c.fillStyle = S[0]; c.fill(); ink(c, 2.6); }
  for (let row = 0; row < 3; row++) for (let k = 0; k < 14; k++) { c.beginPath(); c.moveTo(-480 + k * 72 + (row % 2) * 36, -92 + row * 38); c.lineTo(-436 + k * 72 + (row % 2) * 36, -92 + row * 38); c.strokeStyle = rgba(INK, 0.26); c.lineWidth = 3; c.stroke(); }
  c.beginPath(); c.moveTo(-54, 24); c.lineTo(-54, -58); c.arc(0, -58, 54, Math.PI, 0); c.lineTo(54, 24); c.closePath(); c.fillStyle = lost ? '#141c28' : '#4a2a2e'; c.fill(); ink(c, 5); if (!lost) { c.beginPath(); c.arc(0, -58, 66, Math.PI, 0); c.strokeStyle = '#f0c65a'; c.lineWidth = 9; c.stroke(); } // the water gate
  for (const m of [-1, 1]) { c.save(); c.translate(m * 486, 0); c.beginPath(); c.rect(-34, -214, 68, 240); c.fillStyle = shade(S[0], -0.08); c.fill(); ink(c, 4); c.beginPath(); c.arc(0, -214, 40, Math.PI, 0); c.closePath(); c.fillStyle = S[1]; c.fill(); ink(c, 3.4); c.restore(); }
  if (lost) for (let i = 0; i < 26; i++) { c.save(); c.translate(-470 + r() * 940, -110 - r() * 330 * (i % 2)); c.rotate(Math.PI + (r() - 0.5)); fern(c, 60 + r() * 70, '#4a6a52', { bend: 0.4, leaflets: 9 }); c.restore(); }
  c.restore();
}

/** The city from over the water. at: the foot of its wall; s: its size; lost: true when nobody lives there any more. */
export function seaCity(fr, t, { hour = 'dawn', at = [W * 0.5, H * 0.6], s = 1, light = [W * 0.76, H * 0.26], lost = false } = {}) {
  const c = fr.ctx, y = at[1] - 60 * U, h = HOURS[hour];
  openSea(fr, t, { hour, sea: y, light });
  view(c, fr.cam, 0.5); glowAt(c, at[0], at[1] - 300 * s * U, 760 * s * U, h.glow, lost ? 0.12 : 0.4);
  lay(fr, 0.5, painted(`sea city ${at} ${s} ${lost}`, (p) => { city(p, ...at, s, lost); for (let k = 0; k < 11; k++) { p.beginPath(); p.ellipse(at[0], at[1] + (34 + k * 20) * s * U, (500 - k * 28) * s * U, 6 * U, 0, 0, TAU); p.fillStyle = rgba(lost ? '#5a6a7a' : '#fbeed0', 0.22 - k * 0.018); p.fill(); } }));
  view(c, fr.cam, 0.5);
  for (const [d, a] of [[0, 0.9], [16, 0.45]]) { c.beginPath(); for (let q = -540; q <= 540; q += 12) c.lineTo(at[0] + q * s * U, at[1] + (22 + d + Math.sin(q / 34 + t * 2.2) * 6) * s * U); c.strokeStyle = rgba('#f6fff8', a); c.lineWidth = 6 * s * U; c.lineCap = 'round'; c.stroke(); } // surf along the wall
  if (!lost) for (let k = 0; k < 9; k++) glowDisc(fr, c, at[0] + (-340 + k * 85) * s * U, at[1] - (150 + (k % 3) * 100) * s * U, 44 * s * U, '#ffe0a0', 0.35 * (0.7 + 0.3 * Math.sin(t * 1.4 + k * 2)));
  view(c, fr.cam, 1); moonlight(fr, light, h.light);
}

function hall(c, ground, lost) {
  const S = lost ? ['#76808e', '#5a5664', '#4a5c6a'] : ['#f0e6d2', '#d8583e', '#2f8f98'], r = prng(6), top = ground - 90 * U;
  // the floor: great slabs, a lotus let into it
  c.fillStyle = fall(c, top, H + 60 * U, lost ? [[0, '#6a7480'], [0.4, '#444c5a'], [1, '#1a2030']] : [[0, '#e8dcc4'], [0.35, '#b8a898'], [1, '#4a4450']]); c.fillRect(-PAD, top, LW, H + PAD - top); c.beginPath(); c.moveTo(-PAD, top); c.lineTo(W + PAD, top); ink(c, 4);
  for (let row = 0, y = top; y < H + PAD; row++) { const h = (34 + row * 22) * U; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.strokeStyle = rgba(INK, 0.4); c.lineWidth = 2.6; c.stroke(); for (let x = -8; x <= 8; x++) { const q = W / 2 + (x + (row % 2) / 2) * (170 + row * 46) * U; c.beginPath(); c.moveTo(q, y); c.lineTo(q + (q - W / 2) * 0.06, y + h); c.stroke(); } y += h; }
  c.save(); c.translate(W / 2, ground + 130 * U); c.scale(1, 0.26); for (let k = 0; k < 16; k++) { c.save(); c.rotate(k / 16 * TAU); c.beginPath(); c.moveTo(60 * U, 0); c.quadraticCurveTo(170 * U, -56 * U, 300 * U, 0); c.quadraticCurveTo(170 * U, 56 * U, 60 * U, 0); c.fillStyle = rgba(k % 2 ? S[1] : S[2], lost ? 0.2 : 0.5); c.fill(); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 3; c.stroke(); c.restore(); } c.restore();
  if (lost) for (let i = 0; i < 30; i++) { c.save(); c.translate(-PAD + r() * LW, ground + (-40 + r() * 420) * U); if (i % 3) { c.rotate((r() - 0.5) * 0.7); fern(c, (60 + r() * 90) * U, ['#5a7a5a', '#48684e'][i % 2], { bend: (r() - 0.5), leaflets: 9 }); } else rock(c, (40 + r() * 80) * U, (24 + r() * 46) * U, i, '#7a828e'); c.restore(); }
}

function columns(c, ground, lost) {
  const col = lost ? '#8a94a0' : '#f3ead6', cap = lost ? '#5e6a78' : '#2f8f98', bell = lost ? '#6a6470' : '#d8583e';
  for (const [x, broken] of [[-150, 0], [70, 0], [1010, lost ? 620 : 0], [1230, 0]]) {
    const w = 104 * U, X = x * U * (W / (1080 * U)), foot = ground - 60 * U, up = broken ? foot - broken * U : -PAD;
    const g = c.createLinearGradient(X - w / 2, 0, X + w / 2, 0); g.addColorStop(0, shade(col, -0.26)); g.addColorStop(0.5, shade(col, 0.05)); g.addColorStop(1, shade(col, -0.3));
    c.beginPath(); c.moveTo(X - w / 2, foot); c.lineTo(X - w / 2, up + (broken ? 40 : 0)); if (broken) { c.lineTo(X - w * 0.2, up - 20); c.lineTo(X, up + 34); c.lineTo(X + w * 0.24, up - 6); } c.lineTo(X + w / 2, up + (broken ? 60 : 0)); c.lineTo(X + w / 2, foot); c.closePath(); c.fillStyle = g; c.fill(); ink(c, 4);
    for (const q of [-0.26, 0, 0.26]) { c.beginPath(); c.moveTo(X + q * w, foot - 90 * U); c.lineTo(X + q * w, Math.max(up + 80, 470 * U)); c.strokeStyle = rgba(INK, 0.22); c.lineWidth = 4; c.stroke(); }
    for (const [y, k, h, q] of [[foot, 1.5, 44, col], [foot - 44 * U, 1.26, 34, cap], ...(broken ? [] : [[430 * U, 1.3, 40, cap], [390 * U, 1.6, 46, bell], [344 * U, 1.9, 40, col]])]) { c.beginPath(); c.roundRect(X - w * k / 2, y - h * U, w * k, h * U, 8 * U); c.fillStyle = q; c.fill(); ink(c, 3.6); }
    if (lost) for (let i = 0; i < 5; i++) { c.save(); c.translate(X + (i - 2) * 22 * U, Math.max(up, 0) + (i * 170 + 60) * U); c.rotate(Math.PI + (i - 2) * 0.2); fern(c, 130 * U, '#55765a', { bend: 0.5, leaflets: 11 }); c.restore(); }
  }
  // the beam over them, hung with cloth and shells while anyone is there to hang it
  if (!lost) { c.beginPath(); c.rect(-PAD, 170 * U, LW, 134 * U); c.fillStyle = '#d8583e'; c.fill(); ink(c, 4); for (let x = -PAD; x < W + PAD; x += 74 * U) { c.beginPath(); c.arc(x, 304 * U, 37 * U, 0, Math.PI); c.fillStyle = Math.round(x / (74 * U)) % 2 ? '#f0c65a' : '#2f8f98'; c.fill(); ink(c, 3); } }
  else for (const [x0, x1] of [[-PAD, 330 * U], [760 * U, W + PAD]]) { c.beginPath(); c.moveTo(x0, 170 * U); c.lineTo(x1, 180 * U); c.lineTo(x1 + (x0 < 0 ? -60 : 50) * U, 300 * U); c.lineTo(x0, 304 * U); c.closePath(); c.fillStyle = '#5a5664'; c.fill(); ink(c, 4); }
}

/** The king's seat at the origin, about 420 high: a shell for its back. */
export function shellThrone(c, s, lost = false) {
  c.save(); c.scale(s, s); const col = lost ? ['#7a8492', '#5e5a68', '#6a7480'] : ['#fbeedc', '#f0a08a', '#e2b445'];
  for (let k = -5; k <= 5; k++) { const a = k * 0.2; c.beginPath(); c.moveTo(0, -120); c.quadraticCurveTo(Math.sin(a - 0.12) * 260, -120 - Math.cos(a - 0.12) * 260, Math.sin(a) * 320, -120 - Math.cos(a) * 320); c.quadraticCurveTo(Math.sin(a + 0.12) * 260, -120 - Math.cos(a + 0.12) * 260, 0, -120); c.fillStyle = k % 2 ? col[1] : col[0]; c.fill(); ink(c, 3.4); }
  for (const [y, w, h, q] of [[0, 330, 40, col[2]], [-40, 280, 66, col[0]], [-106, 310, 30, col[2]]]) { c.beginPath(); c.roundRect(-w / 2, y - h, w, h, 10); c.fillStyle = q; c.fill(); ink(c, 4); }
  if (!lost) { c.beginPath(); c.roundRect(-128, -156, 256, 30, 14); c.fillStyle = '#d8402c'; c.fill(); ink(c, 3.4); }
  c.restore();
}

/** The hall of its kings, open to the sea. ground: where one stands. seat: where the throne is, [x, size], or null. lost: as nobody has left it for ages. */
export function seaPalace(fr, t, { ground = H * 0.77, hour = 'dawn', light = [W * 0.62, H * 0.32], seat = [W * 0.5, 0.9], lost = false } = {}) {
  const c = fr.ctx, h = HOURS[hour];
  openSea(fr, t, { hour, sea: ground - 380 * U, light });
  lay(fr, 1, painted(`sea hall ${ground} ${lost}`, (p) => { hall(p, ground, lost); }));
  if (seat) { view(c, fr.cam, 1); c.save(); c.translate(seat[0], ground - 40 * U); shellThrone(c, seat[1] * U, lost); c.restore(); }
  lay(fr, 1, painted(`sea hall columns ${ground} ${lost}`, (p) => columns(p, ground, lost)));
  view(c, fr.cam, 1);
  if (!lost) for (const x of [70, 1010]) { c.save(); c.translate(x * U, 520 * U); flame(c, 40 * U, t, x); c.restore(); glowDisc(fr, c, x * U, 500 * U, 200 * U, '#ffb860', 0.6); }
  moonlight(fr, light, h.light);
}
