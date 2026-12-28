// The workshop of the gods' craftsman: a hall of dark stone inlaid with gold, his tools on the wall, the furnace
// in its arch and the anvil before it. The furnace is the only light, and every puppet is lit from its side.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, TAU } from '../core/math.mjs';
import { INK, paint, poly } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { flame } from '../props/lamps.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920;
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const GOLD = '#d9ab4a';

function wall(c, ground, fx) {
  c.fillStyle = fall(c, -PAD, ground, [[0, '#141222'], [0.55, '#2c2436'], [1, '#4a3436']]); c.fillRect(-PAD, -PAD, LW, LH);
  const r = prng(12);
  for (let row = 0, y = -PAD; y < ground; row++, y += 118 * U) for (let x = -PAD - (row % 2) * 110 * U; x < W + PAD; x += 220 * U) { c.beginPath(); c.roundRect(x + 3, y + 3, 220 * U - 6, 118 * U - 6, 8); c.fillStyle = rgba(r() < 0.5 ? '#6a4a48' : '#0c0a16', 0.12 + r() * 0.16); c.fill(); c.strokeStyle = rgba('#08060c', 0.55); c.lineWidth = 3; c.stroke(); }
  glowAt(c, fx, ground - 420 * U, 1100 * U, '#ff7a2c', 0.5);
  for (const y of [ground - 1220 * U, ground - 1140 * U]) { c.fillStyle = fall(c, y, y + 26 * U, [[0, '#f0cd78'], [1, '#8a5a22']]); c.fillRect(-PAD, y, LW, 26 * U); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(-PAD, y, LW, 26 * U); }
  for (let x = -PAD; x < W + PAD; x += 74 * U) { c.save(); c.translate(x, ground - 1168 * U); poly(c, [[0, -22 * U], [22 * U, 0], [0, 22 * U], [-22 * U, 0]]); paint(c, '#2f8f86', {}, { width: 2.4 }); c.restore(); }
}

/** The tools on the wall: tongs, chisels, hammers, wheels; hung from pegs between x0 and x1. */
function tools(c, x0, x1, y) {
  const n = 7, iron = '#8a8f9c', wood = '#8a5a2b';
  for (let i = 0; i < n; i++) {
    c.save(); c.translate(x0 + (i + 0.5) / n * (x1 - x0), y); c.scale(U, U);
    c.beginPath(); c.arc(0, -8, 7, 0, TAU); paint(c, GOLD, {}, { width: 2 });
    if (i % 4 === 0) { c.beginPath(); c.roundRect(-6, 0, 12, 170, 4); paint(c, wood, {}, { width: 2.6 }); c.beginPath(); c.roundRect(-40, 160, 80, 44, 6); paint(c, iron, {}, { width: 3 }); }
    else if (i % 4 === 1) { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 4, 0); c.quadraticCurveTo(s * 34, 90, 0, 140); c.quadraticCurveTo(-s * 30, 178, -s * 6, 214); c.strokeStyle = INK; c.lineWidth = 13; c.stroke(); c.strokeStyle = iron; c.lineWidth = 8; c.stroke(); } }
    else if (i % 4 === 2) { c.beginPath(); c.arc(0, 66, 58, 0, TAU); c.strokeStyle = INK; c.lineWidth = 17; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 11; c.stroke(); for (let k = 0; k < 8; k++) { const a = k * TAU / 8; c.beginPath(); c.moveTo(0, 66); c.lineTo(Math.cos(a) * 52, 66 + Math.sin(a) * 52); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 3.6; c.stroke(); } }
    else for (const [dx, l] of [[-22, 150], [0, 190], [22, 128]]) { poly(c, [[dx - 7, 0], [dx + 7, 0], [dx + 5, l], [dx, l + 22], [dx - 5, l]]); paint(c, dx ? iron : '#b9bfca', {}, { width: 2.6 }); }
    c.restore();
  }
}

function furnace(c, x, y) {
  c.save(); c.translate(x, y); c.scale(U, U);
  c.beginPath(); c.moveTo(-300, 10); c.lineTo(-280, -520); c.quadraticCurveTo(-230, -760, 0, -800); c.quadraticCurveTo(230, -760, 280, -520); c.lineTo(300, 10); c.closePath(); paint(c, '#5a3c38', {}, { width: 5, grad: fall(c, -800, 0, [[0, '#3a2830'], [1, '#7a4a3a']]) });
  for (let k = 0; k < 13; k++) { const a = Math.PI * (1 + k / 12), px = Math.cos(a) * 214, py = -350 + Math.sin(a) * 250; c.save(); c.translate(px, py); c.rotate(a + Math.PI / 2); c.beginPath(); c.roundRect(-30, -34, 60, 66, 6); paint(c, k % 2 ? '#a4643e' : '#8a4f36', {}, { width: 3 }); c.restore(); }
  c.beginPath(); c.moveTo(-180, 4); c.lineTo(-180, -350); c.arc(0, -350, 180, Math.PI, 0); c.lineTo(180, 4); c.closePath(); paint(c, '#1c0c0a', {}, { width: 5 });
  c.beginPath(); c.arc(0, -690, 34, 0, TAU); paint(c, GOLD, {}, { width: 3 }); c.beginPath(); c.arc(0, -690, 15, 0, TAU); paint(c, '#2f8f86', {}, { width: 2 });
  c.restore();
}

function floor(c, ground, fx) {
  const top = ground - 70 * U; c.fillStyle = fall(c, top, H + 60 * U, [[0, '#7a5040'], [0.35, '#46303a'], [1, '#120e1a']]); c.fillRect(-PAD, top, LW, H + PAD - top); c.beginPath(); c.moveTo(-PAD, top); c.lineTo(W + PAD, top); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  for (let row = 0, y = top; y < H + PAD; row++) { const h = (46 + row * 30) * U, w = (210 + row * 70) * U; for (let k = -6; k <= 6; k++) { const x = W / 2 + (k + (row % 2) / 2) * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x * 1 + (x - W / 2) * 0.08, y + h); c.strokeStyle = rgba('#08060c', 0.5); c.lineWidth = 3; c.stroke(); } y += h; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.stroke(); }
  c.save(); c.translate(fx, ground + 40 * U); c.scale(1, 0.3); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 820 * U, '#ff8a3c', 0.8); c.restore();
}

/** The hall. ground: where the floor lies. fire: x of the furnace. heat: 0 banked .. 1 roaring. */
export function forge(fr, t, { ground = H * 0.77, fire = W * 0.78, heat = 0.8 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, y = ground - 60 * U, flick = 0.9 + 0.1 * Math.sin(t * 9.1) * Math.sin(t * 5.3);
  lay(fr, 0.55, painted(`forge wall ${ground} ${fire}`, (p) => { wall(p, ground, fire); tools(p, fire > W / 2 ? -40 * U : W * 0.42, fire > W / 2 ? W * 0.6 : W + 40 * U, ground - 1060 * U); }));
  lay(fr, 0.8, painted(`forge mouth ${ground} ${fire}`, (p) => furnace(p, fire, y)));
  view(c, fr.cam, 0.8);
  c.save(); c.beginPath(); c.moveTo(fire - 172 * U, y); c.lineTo(fire - 172 * U, y - 350 * U); c.arc(fire, y - 350 * U, 172 * U, Math.PI, 0); c.lineTo(fire + 172 * U, y); c.closePath(); c.clip();
  glowAt(c, fire, y - 120 * U, 420 * U, '#ff7a24', 0.95 * heat * flick);
  for (const [row, dy, size, alpha, palette] of [[0, 20, 1.25, 0.85, ['#c8341a', '#f0682a', '#ffa040']], [1, 26, 0.92, 0.9, ['#f0682a', '#ff9a34', '#ffc860']], [2, 30, 0.5, 0.95, ['#ffa840', '#ffd878', '#fff0c0']]]) { // red at the back, pale at the heart
    for (let k = 0; k < 9; k++) { const u = (k - 4 + (row % 2) * 0.4) / 4.4; c.save(); c.translate(fire + u * 172 * U, y + dy * U); c.globalAlpha = alpha; flame(c, (70 + 130 * (1 - u * u) + 95 * drift(k * 3 + row * 40, t, 1.5)) * size * U * (0.5 + 0.7 * heat), t * 1.1 + row, 60 + k + row * 9, {}, palette); c.restore(); }
  }
  c.restore();
  fr.emissive((q) => glowAt(q, fire, y - 210 * U, 380 * U, '#ff7a28', 0.42 * heat * flick));
  view(c, fr.cam, 1);
  lay(fr, 1, painted(`forge floor ${ground} ${fire}`, (p) => floor(p, ground, fire)));
  moonlight(fr, [fire, ground - 420 * U], { rim: '#ffc078', shade: [16, 10, 30], warm: 0.42 });
}

/** The anvil on its block, its face at (x, y - 190 * s). */
export function anvil(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.ellipse(0, 4, 150, 22, 0, 0, TAU); c.fillStyle = 'rgba(8,4,10,0.55)'; c.fill();
  c.beginPath(); c.roundRect(-92, -86, 184, 92, 10); paint(c, '#7a5030', {}, { width: 4, grad: fall(c, -86, 6, [[0, '#a87040'], [1, '#4e301e']]) });
  for (const yy of [-66, -20]) { c.fillStyle = GOLD; c.fillRect(-92, yy, 184, 10); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-92, yy, 184, 10); }
  poly(c, [[-62, -84], [-34, -132], [-70, -150], [-96, -188], [112, -188], [176, -172], [104, -146], [40, -132], [62, -84]]); paint(c, '#6d7484', {}, { width: 4, grad: fall(c, -190, -84, [[0, '#a9b2c2'], [0.4, '#6d7484'], [1, '#3a3e4c']]) });
  c.restore();
}

/** Sparks off a blow at `at`, q seconds after it. */
export function sparks(fr, q, at, { n = 34, seed = 3, size = 1, color = '#ffd27a' } = {}) {
  if (q < 0 || q > 0.9) return;
  const c = fr.ctx, r = prng(seed), k = 1 - q / 0.9;
  const draw = (g, w) => { for (let i = 0, p = prng(seed); i < n; i++) { const a = -Math.PI * (0.06 + p() * 0.88), v = (260 + p() * 720) * size, z = p(), px = (s) => at[0] + Math.cos(a) * v * s * (1 - s * 0.3), py = (s) => at[1] + Math.sin(a) * v * s + 900 * size * s * s, s0 = Math.max(0, q - 0.05); g.beginPath(); g.moveTo(px(s0), py(s0)); g.lineTo(px(q), py(q)); g.strokeStyle = rgba(i % 4 ? color : '#ffffff', k * (0.5 + z * 0.5)); g.lineWidth = w * (1.4 + z * 2.4) * size; g.lineCap = 'round'; g.stroke(); } };
  void r; draw(c, 1); fr.emissive((g) => { draw(g, 2.2); glowAt(g, ...at, 260 * size, '#ffe0a0', 0.9 * k * k); });
}
