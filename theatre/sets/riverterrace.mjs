// A king's terrace over the Ganga at noon, where he stands to worship the Sun (Mahabharata, Vana Parva 307: Karna in the
// river at midday, his palms joined): a paved floor, a pillar with a sun on it, the wide river and his city beyond.
import { W, H } from '../core/frame.mjs';
import { prng, drift, clamp, lerp, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { nagaraTemple } from '../props/temple.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars } from './pillar.mjs';

const U = H / 1920, MANY = LW / (1720 * U), MUTE = { emissive() {}, appear() {} };
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const ink = (c, w = 3) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };

function air(c, bank) {
  c.fillStyle = fall(c, -PAD, bank, [[0, '#a85a22'], [0.34, '#dd9438'], [0.72, '#f6c868'], [1, '#ffeab4']]); c.fillRect(-PAD, -PAD, LW, LH);
  const r = prng(17);
  for (let i = 0; i < 20 * MANY; i++) { const x = -PAD + r() * LW, y = (180 + r() * 720) * U, w = (120 + r() * 330) * U, q = (6 + r() * 16) * U; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.2, y - q * 2, x + w, y - q * 0.3); c.quadraticCurveTo(x + w * 0.1, y + q, x - w, y); c.fillStyle = rgba(i % 3 ? '#fff4cc' : '#c8702c', 0.2); c.fill(); }
}

/** One house or tower of the far city, flat roofed or domed. */
function tower(c, x, y, w, h, col, kind) {
  c.beginPath(); c.rect(x - w / 2, y - h, w, h + 4); c.fillStyle = fall(c, y - h, y, [[0, shade(col, 0.16)], [1, shade(col, -0.12)]]); c.fill(); ink(c, 2.4);
  if (kind) { c.beginPath(); c.moveTo(x - w * 0.56, y - h); c.quadraticCurveTo(x - w * 0.62, y - h - w * 0.62, x, y - h - w * 0.86); c.quadraticCurveTo(x + w * 0.62, y - h - w * 0.62, x + w * 0.56, y - h); c.closePath(); c.fillStyle = kind > 1 ? '#e2a93a' : shade(col, 0.1); c.fill(); ink(c, 2.4); c.beginPath(); c.moveTo(x, y - h - w * 0.84); c.lineTo(x, y - h - w * 1.3); ink(c, 3); }
  else for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x - w / 2 + (k + 0.5) * w / 5, y - h, w / 11, Math.PI, 0); c.fillStyle = shade(col, 0.2); c.fill(); ink(c, 1.8); }
  for (let row = 0; row < Math.floor(h / (54 * U)); row++) for (let k = 0; k < Math.max(1, Math.floor(w / (34 * U))); k++) { const n = Math.max(1, Math.floor(w / (34 * U))), q = x - w / 2 + (k + 0.5) * w / n, yy = y - h + (30 + row * 52) * U; c.beginPath(); c.moveTo(q - 6 * U, yy + 13 * U); c.lineTo(q - 6 * U, yy); c.quadraticCurveTo(q, yy - 13 * U, q + 6 * U, yy); c.lineTo(q + 6 * U, yy + 13 * U); c.closePath(); c.fillStyle = '#6a3a24'; c.fill(); }
}

function palm(c, x, y, h, lean, seed) {
  const r = prng(seed), tx = x + lean * h, ty = y - h; c.lineCap = 'round';
  for (const [w, col] of [[15 * U, INK], [10 * U, '#8a5c34']]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * h * 0.2, y - h * 0.6, tx, ty); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  for (let k = 0; k < 11; k++) { const a = -Math.PI / 2 + (k - 5) * 0.42 + (r() - 0.5) * 0.12, L = h * (0.42 + r() * 0.1), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.8 + L * 0.42 * Math.abs(Math.cos(a)); c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.95 - L * 0.12, ex, ey); c.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.6 + L * 0.06, tx, ty); c.fillStyle = shade('#6f8a3c', (k % 3) * 0.08 - 0.1); c.fill(); ink(c, 1.8); }
}

function farCity(c, y) {
  const r = prng(29), cols = ['#d89a5c', '#e2ae70', '#c9844e', '#eec48a'];
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 17 * MANY; i++) { const x = -PAD + (i + 0.2 + r() * 0.6) * LW / (17 * MANY), w = (62 + r() * 66) * U, h = (pass ? 90 + r() * 120 : 190 + r() * 200) * U; tower(c, x, y, w, h, tint(cols[Math.floor(r() * 4)], '#ffe6b0', pass ? 0.12 : 0.42), r() < 0.36 ? (r() < 0.4 ? 2 : 1) : 0); }
  for (const [x, s] of [[W * 0.3, 0.42], [W * 0.92, 0.36], [-W * 0.14, 0.4]]) nagaraTemple(MUTE, c, x, y, s * U, { t: 2, lit: 0, stone: '#e0a868' });
  for (let i = 0; i < 15 * MANY; i++) palm(c, -PAD + (i + r()) * LW / (15 * MANY), y + 6 * U, (110 + r() * 90) * U, (r() - 0.5) * 0.4, i + 3);
  c.fillStyle = '#b98a4c'; c.fillRect(-PAD, y - 3 * U, LW, 22 * U); c.beginPath(); c.moveTo(-PAD, y - 3 * U); c.lineTo(W + PAD, y - 3 * U); ink(c, 2.6);
}

function river(c, y) {
  c.fillStyle = fall(c, y, y + 520 * U, [[0, '#f8dc98'], [0.16, '#c8b070'], [0.5, '#5f9a90'], [1, '#2c6470']]); c.fillRect(-PAD, y, LW, H + PAD - y);
  const r = prng(35); for (let i = 0; i < 120 * MANY; i++) { const q = r() ** 1.3, yy = y + (8 + q * 460) * U, w = (20 + q * 120) * U * (0.6 + r()), x = -PAD + r() * LW; c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x, yy - (3 + q * 9) * U, x + w, yy); c.strokeStyle = rgba(i % 3 ? '#fff2c4' : '#2a5a60', 0.34); c.lineWidth = 1.4 + q * 2.4; c.stroke(); }
}

function terrace(c, ground) {
  const top = ground - 78 * U;
  c.fillStyle = fall(c, top, H + 80 * U, [[0, '#f0cc90'], [0.26, '#cf9a60'], [0.7, '#7e5238'], [1, '#2e1c1c']]); c.fillRect(-PAD, top, LW, H + PAD - top);
  for (let row = 0, y = top; y < H + PAD; row++) { const h = (26 + row * 24) * U; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.strokeStyle = rgba(INK, 0.42); c.lineWidth = 2.6; c.stroke(); for (let x = -9; x <= 9; x++) { const q = W / 2 + (x + (row % 2) / 2) * (160 + row * 44) * U; c.beginPath(); c.moveTo(q, y); c.lineTo(q + (q - W / 2) * 0.05, y + h); c.stroke(); } y += h; }
  // a sun cut into the paving
  c.save(); c.translate(W * 0.5, ground + 150 * U); c.scale(1, 0.25); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; c.beginPath(); c.moveTo(Math.cos(a - 0.1) * 150 * U, Math.sin(a - 0.1) * 150 * U); c.lineTo(Math.cos(a) * (k % 2 ? 260 : 330) * U, Math.sin(a) * (k % 2 ? 260 : 330) * U); c.lineTo(Math.cos(a + 0.1) * 150 * U, Math.sin(a + 0.1) * 150 * U); c.closePath(); c.fillStyle = rgba(k % 2 ? '#b8442a' : '#e8b23c', 0.62); c.fill(); c.strokeStyle = rgba(INK, 0.4); c.lineWidth = 3; c.stroke(); } c.beginPath(); c.arc(0, 0, 138 * U, 0, TAU); c.fillStyle = rgba('#e8b23c', 0.62); c.fill(); c.stroke(); c.restore();
  // the low wall over the river, its posts like lotus buds
  c.beginPath(); c.rect(-PAD, top - 64 * U, LW, 68 * U); c.fillStyle = fall(c, top - 64 * U, top, [[0, '#f6d8a0'], [1, '#c48c54']]); c.fill(); ink(c, 3.4);
  for (let x = -PAD + 20; x < W + PAD; x += 60 * U) { c.beginPath(); c.moveTo(x, top - 8 * U); c.lineTo(x, top - 34 * U); c.quadraticCurveTo(x + 15 * U, top - 58 * U, x + 30 * U, top - 34 * U); c.lineTo(x + 30 * U, top - 8 * U); c.closePath(); c.fillStyle = '#8a5a3a'; c.fill(); ink(c, 2.4); }
  for (let x = -PAD + 110 * U; x < W + PAD; x += 300 * U) { c.beginPath(); c.rect(x - 23 * U, top - 86 * U, 46 * U, 92 * U); c.fillStyle = '#e6bc7e'; c.fill(); ink(c, 3.4); c.beginPath(); c.moveTo(x - 25 * U, top - 86 * U); c.bezierCurveTo(x - 36 * U, top - 122 * U, x - 8 * U, top - 134 * U, x, top - 154 * U); c.bezierCurveTo(x + 8 * U, top - 134 * U, x + 36 * U, top - 122 * U, x + 25 * U, top - 86 * U); c.closePath(); c.fillStyle = '#d8683c'; c.fill(); ink(c, 3.4); }
}

/** The Sun's pillar: a tall shaft on a stepped foot, a gold sun on top. */
function sunPillar(c, x, y, h) {
  for (const [w, q, dy] of [[150, 30, 0], [118, 28, 30], [92, 24, 58]]) { c.beginPath(); c.rect(x - w / 2 * U, y - (dy + q) * U, w * U, q * U); c.fillStyle = '#d6a066'; c.fill(); ink(c, 3.4); }
  const top = y - h, g = c.createLinearGradient(x - 30 * U, 0, x + 30 * U, 0); g.addColorStop(0, '#a8703c'); g.addColorStop(0.55, '#f0c88c'); g.addColorStop(1, '#a06a3a');
  c.beginPath(); c.moveTo(x - 32 * U, y - 82 * U); c.lineTo(x - 25 * U, top); c.lineTo(x + 25 * U, top); c.lineTo(x + 32 * U, y - 82 * U); c.closePath(); c.fillStyle = g; c.fill(); ink(c, 3.6);
  for (const u of [0.25, 0.5, 0.75]) { const yy = lerp(y - 82 * U, top, u); c.beginPath(); c.rect(x - 34 * U, yy - 9 * U, 68 * U, 18 * U); c.fillStyle = '#b8442a'; c.fill(); ink(c, 3); }
  c.beginPath(); c.moveTo(x - 26 * U, top); c.quadraticCurveTo(x - 62 * U, top - 20 * U, x - 44 * U, top - 44 * U); c.lineTo(x + 44 * U, top - 44 * U); c.quadraticCurveTo(x + 62 * U, top - 20 * U, x + 26 * U, top); c.closePath(); c.fillStyle = '#d8683c'; c.fill(); ink(c, 3.4);
  const sy = top - 104 * U; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; c.beginPath(); c.moveTo(x + Math.cos(a - 0.15) * 44 * U, sy + Math.sin(a - 0.15) * 44 * U); c.lineTo(x + Math.cos(a) * (k % 2 ? 66 : 80) * U, sy + Math.sin(a) * (k % 2 ? 66 : 80) * U); c.lineTo(x + Math.cos(a + 0.15) * 44 * U, sy + Math.sin(a + 0.15) * 44 * U); c.closePath(); c.fillStyle = k % 2 ? '#d8582a' : '#f0be46'; c.fill(); ink(c, 2.8); }
  c.beginPath(); c.arc(x, sy, 47 * U, 0, TAU); c.fillStyle = '#f4c850'; c.fill(); ink(c, 3.4); c.beginPath(); c.arc(x, sy, 26 * U, 0, TAU); c.fillStyle = '#d8582a'; c.fill(); ink(c, 2.8);
}

/**
 * The terrace. ground: where one stands. sun: where the noon light comes from. pillar: where the Sun's pillar stands, or null. city: 0..1, how
 * brightly the far city shines. dim: 0 full noon .. 1 the light drawn out of the sky, as when a god's weapon burns in it.
 */
export function riverTerrace(fr, t, { ground = H * 0.77, sun = [W * 0.72, H * 0.17], pillar = W * 0.13, city = 0, dim = 0 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, bank = ground - 400 * U, k = clamp(dim);
  lay(fr, 0.06, painted(`terrace sky ${bank}`, (p) => air(p, bank)));
  if (k > 0) { c.save(); c.globalAlpha = k; lay(fr, 0.06, painted(`terrace dark sky ${bank}`, (p) => { p.fillStyle = fall(p, -PAD, bank, [[0, '#0c0720'], [0.45, '#2a1448'], [0.82, '#6a3258'], [1, '#c87850']]); p.fillRect(-PAD, -PAD, LW, LH); stars(p, 260, 21, H * 0.44); })); c.restore(); }
  view(c, fr.cam, 0.06); glowAt(c, ...sun, 760 * U, k > 0.5 ? '#b890ff' : '#fff6cc', 0.75 - 0.45 * k);
  c.save(); c.translate(...sun); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU + t * 0.03; c.beginPath(); c.arc(Math.cos(a) * 128 * U, Math.sin(a) * 128 * U, 3.6 * U, 0, TAU); c.fillStyle = rgba('#fff6d0', 0.9 - 0.4 * k); c.fill(); }
  c.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU - t * 0.02, q = (i % 2 ? 98 : i % 4 ? 116 : 124) * U; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = tint('#f0902c', '#8a5ab8', k); c.fill(); c.strokeStyle = rgba('#8a3a14', 0.55); c.lineWidth = 2.6; c.stroke();
  c.beginPath(); c.arc(0, 0, 94 * U, 0, TAU); c.fillStyle = tint('#ffd45a', '#b48ad0', k); c.fill(); c.stroke();
  c.restore();
  glowDisc(fr, c, ...sun, 420 * U, k > 0.5 ? '#c8a0ff' : '#ffd880', 0.4 - 0.15 * k);
  lay(fr, 0.34, painted(`terrace city ${bank}`, (p) => farCity(p, bank)));
  if (city > 0) { view(c, fr.cam, 0.34); for (let i = 0; i < 9; i++) glowDisc(fr, c, W * (0.06 + i * 0.11), bank - (110 + (i * 53) % 130) * U, 150 * U, '#ffd880', 0.55 * city); }
  lay(fr, 0.46, painted(`terrace river ${bank}`, (p) => river(p, bank + 18 * U))); view(c, fr.cam, 0.46);
  for (let i = 0; i < 34; i++) { const q = i / 33, y = bank + (30 + q * q * 330) * U, w = (12 + q * 74) * U * (0.55 + 0.45 * Math.sin(t * 2.1 + i * 2.3)), x = sun[0] + (drift(60 + i, t, 0.7) * (40 + q * 90) + ((i * 97) % 260 - 130) * (0.4 + q)) * U; c.beginPath(); c.ellipse(x, y, Math.max(1, w), (2 + q * 4) * U, 0, 0, TAU); c.fillStyle = rgba(k > 0.5 ? '#d8b0ff' : '#fffbe0', 0.62 - 0.25 * k); c.fill(); }
  lay(fr, 1, painted(`terrace floor ${ground} ${pillar}`, (p) => { terrace(p, ground); if (pillar != null) sunPillar(p, pillar, ground - 52 * U, 640 * U); }));
  view(c, fr.cam, 1);
  if (k > 0) { c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = k; c.fillStyle = fall(c, bank - 400 * U, H, [[0, 'rgba(70,40,120,0)'], [0.3, '#5a3a90'], [1, '#4a2c78']]); c.fillRect(-PAD, bank - 400 * U, LW, H + PAD * 2); c.restore(); }
  moonlight(fr, sun, k > 0.5 ? { rim: '#d8b4ff', shade: [20, 8, 48], warm: 0.2 } : { rim: '#fff0b4', shade: [66, 30, 22], warm: 0.22 });
}
