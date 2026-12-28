// The field of Kurukshetra on the first morning (Bhagavad Gita 1): a plain of dust with the sun low in it, the two
// armies drawn up along the horizon as ranks of spears, elephants and banners.
import { W, H } from '../core/frame.mjs';
import { prng, rgba, shade, tint } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { rock } from '../props/atmosphere.mjs';
import { moonlight } from '../stage/light.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);

function air(c, [sx, sy]) {
  c.fillStyle = fall(c, 0, H * 0.72, [[0, '#2f3f66'], [0.4, '#8a6a78'], [0.75, '#e8a468'], [1, '#ffe0a0']]); c.fillRect(-PAD, -PAD, LW, LH); glowAt(c, sx, sy, 900 * U, '#ffe6b0', 0.8);
  c.beginPath(); c.arc(sx, sy, 104 * U, 0, Math.PI * 2); c.fillStyle = '#fff0c4'; c.fill(); c.strokeStyle = rgba('#a8562a', 0.6); c.lineWidth = 3; c.stroke();
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; c.beginPath(); c.arc(sx + Math.cos(a) * 126 * U, sy + Math.sin(a) * 126 * U, 3.6 * U, 0, Math.PI * 2); c.fillStyle = 'rgba(255,240,196,0.8)'; c.fill(); }
}

/** An army seen from far off: heads and spears, an elephant with its tower here and there, banners over all. */
function army(c, y, s, color, seed) {
  const r = prng(seed), n = Math.round(LW / (26 * s * U)); c.save(); c.fillStyle = color; c.strokeStyle = color; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = -PAD + i * 26 * s * U, h = (58 + r() * 14) * s * U; c.beginPath(); c.ellipse(x, y - h * 0.36, 13 * s * U, h * 0.5, 0, 0, Math.PI * 2); c.arc(x, y - h, 9 * s * U, 0, Math.PI * 2); c.fill(); if (i % 2) { c.lineWidth = 3 * s * U; const L = h + (60 + r() * 50) * s * U; c.beginPath(); c.moveTo(x + 8 * s * U, y); c.lineTo(x + 12 * s * U, y - L); c.stroke(); c.beginPath(); c.moveTo(x + 7 * s * U, y - L); c.lineTo(x + 12 * s * U, y - L - 22 * s * U); c.lineTo(x + 17 * s * U, y - L); c.fill(); } }
  for (let i = 0; i < 5 * MANY / s; i++) { const x = -PAD + (i + 0.3 + r() * 0.4) * LW / (5 * MANY / s), q = s * U; c.save(); c.translate(x, y); c.scale(i % 2 ? q : -q, q); c.beginPath(); c.ellipse(0, -118, 84, 56, 0, 0, Math.PI * 2); c.ellipse(88, -136, 40, 42, 0, 0, Math.PI * 2); c.rect(-70, -100, 34, 100); c.rect(30, -100, 34, 100); c.rect(-40, -230, 76, 64); c.fill(); c.beginPath(); c.moveTo(110, -130); c.quadraticCurveTo(140, -80, 122, -20); c.lineWidth = 18; c.stroke(); c.restore(); }
  for (let i = 0; i < 9 * MANY / s; i++) { const x = -PAD + r() * LW, h = (230 + r() * 150) * s * U, d = r() < 0.5 ? -1 : 1; c.lineWidth = 5 * s * U; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.beginPath(); c.moveTo(x, y - h); c.quadraticCurveTo(x + d * 50 * s * U, y - h - 14 * s * U, x + d * 104 * s * U, y - h + 26 * s * U); c.quadraticCurveTo(x + d * 50 * s * U, y - h + 34 * s * U, x, y - h + 56 * s * U); c.fillStyle = [tint(color, '#c8442e', 0.5), color, tint(color, '#e0a83a', 0.45)][i % 3]; c.fill(); c.fillStyle = color; }
  c.restore();
}

function floor(c, ground) {
  const y0 = ground - 170 * U; c.fillStyle = fall(c, y0, H + 60 * U, [[0, '#f0bc78'], [0.3, '#b87c48'], [1, '#3a2420']]); c.fillRect(-PAD, y0, LW, H + PAD - y0); c.strokeStyle = rgba(INK, 0.6); c.lineWidth = 3; c.beginPath(); c.moveTo(-PAD, y0); c.lineTo(W + PAD, y0); c.stroke();
  const r = prng(44); for (let i = 0; i < 170 * MANY; i++) { const v = r(), y = ground + (-150 + v ** 0.85 * 560) * U, x = -PAD + r() * LW, s = (0.4 + v * 0.9) * U; if (i % 6 === 0) { c.save(); c.translate(x, y); rock(c, (20 + r() * 34) * s, (9 + r() * 14) * s, i, '#a87a54'); c.restore(); } else { c.beginPath(); c.moveTo(x - 60 * s, y); c.quadraticCurveTo(x, y - 9 * s, x + 60 * s, y); c.strokeStyle = rgba(i % 2 ? '#ffe0a8' : '#5a3022', 0.35); c.lineWidth = 3 * s; c.stroke(); } }
}

/** ground: where a chariot stands. sun: where the light comes from. */
export function battlefield(fr, t, { ground = H * 0.78, sun = [W * 0.78, H * 0.4] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 }; const c = fr.ctx, y = ground - 150 * U;
  lay(fr, 0.06, painted(`field air ${sun}`, (p) => air(p, sun)));
  lay(fr, 0.3, painted(`field far ${ground}`, (p) => { army(p, y - 40 * U, 0.7, '#a87466', 5); p.fillStyle = fall(p, y - 260 * U, y + 60 * U, [[0, 'rgba(255,214,150,0)'], [1, 'rgba(255,214,150,0.75)']]); p.fillRect(-PAD, y - 260 * U, LW, 340 * U); }));
  lay(fr, 0.55, painted(`field near ${ground}`, (p) => { army(p, y + 4 * U, 1.15, shade('#6a4450', 0), 9); p.fillStyle = fall(p, y - 200 * U, y + 60 * U, [[0, 'rgba(240,176,110,0)'], [1, 'rgba(240,176,110,0.7)']]); p.fillRect(-PAD, y - 200 * U, LW, 280 * U); }));
  lay(fr, 1, painted(`field floor ${ground}`, (p) => floor(p, ground)));
  for (let k = 0; k < 7; k++) { const q = ((t * 0.05 + k / 7) % 1), x = -300 + q * (W + 600), g = c.createRadialGradient(x, y + 90 * U, 0, x, y + 90 * U, 330 * U); g.addColorStop(0, `rgba(255,216,160,${0.24 * Math.sin(q * Math.PI)})`); g.addColorStop(1, 'rgba(255,216,160,0)'); c.fillStyle = g; c.fillRect(x - 340 * U, y - 260 * U, 680 * U, 680 * U); }
  moonlight(fr, sun, { rim: '#ffe0a0', shade: [44, 20, 34], warm: 0.3 });
}
