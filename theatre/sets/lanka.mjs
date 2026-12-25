// Lanka as one who sees a hundred yojanas would see it: far out on the sea, a mountain with three peaks and a golden
// city on it; and inside its walls the grove of ashoka trees where the captive sits.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { clouds } from './pillar.mjs';
import { dayWater } from './seacliff.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const dusk = (c) => { c.fillStyle = fall(c, -PAD, H * 0.72, [[0, '#16284e'], [0.45, '#3f6684'], [0.8, '#e0a874'], [1, '#ffe2a8']]); c.fillRect(-PAD, -PAD, LW, LH); };

/** One house of the city, at the origin, s wide: storeys stepping in, a dome or a spire, arched windows. */
function mansion(c, s, kind, r) {
  let w = s, y = 0; const col = ['#e2b04a', '#d09a3a', '#f0c866'][kind % 3];
  for (let k = 0; k < 2 + (kind % 3); k++) { const h = s * (0.5 - k * 0.06); c.beginPath(); c.rect(-w / 2, y - h, w, h); c.fillStyle = shade(col, -0.05 * k); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.3; c.beginPath(); c.moveTo(x - w * 0.07, y - h * 0.12); c.lineTo(x - w * 0.07, y - h * 0.5); c.arc(x, y - h * 0.5, w * 0.07, Math.PI, 0); c.lineTo(x + w * 0.07, y - h * 0.12); c.closePath(); c.fillStyle = r() < 0.4 ? '#fff0b8' : '#6a3420'; c.fill(); } c.beginPath(); c.rect(-w * 0.56, y - h - s * 0.05, w * 1.12, s * 0.06); c.fillStyle = '#fbe0a0'; c.fill(); c.stroke(); y -= h + s * 0.05; w *= 0.74; }
  c.beginPath(); c.moveTo(-w * 0.5, y); c.bezierCurveTo(-w * 0.72, y - w * 0.6, -w * 0.12, y - w * 0.8, 0, y - w * 1.24); c.bezierCurveTo(w * 0.12, y - w * 0.8, w * 0.72, y - w * 0.6, w * 0.5, y); c.closePath(); c.fillStyle = kind % 2 ? '#c8452e' : '#f0c866'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); c.beginPath(); c.moveTo(0, y - w * 1.2); c.lineTo(0, y - w * 1.7); c.stroke();
}

function island(c, x, y, s) {
  const r = prng(77), peaks = [[-560, 0], [-430, -150], [-330, -240], [-270, -420], [-190, -330], [-100, -470], [0, -640], [90, -500], [150, -400], [250, -480], [320, -300], [430, -170], [570, 0]];
  c.save(); c.translate(x, y); c.scale(s * U, s * U); const shape = () => { c.beginPath(); c.moveTo(-620, 26); for (const p of peaks) c.lineTo(...p); c.lineTo(620, 26); c.quadraticCurveTo(0, 74, -620, 26); c.closePath(); };
  shape(); c.fillStyle = fall(c, -640, 60, [[0, '#8a7a86'], [0.5, '#5a6a5e'], [1, '#34503e']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  c.save(); shape(); c.clip(); for (let i = 0; i < 60; i++) { const px = -600 + r() * 1200, py = -600 + r() * 640; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 26, py + 60 + r() * 60); c.strokeStyle = rgba(i % 2 ? '#fff0cc' : '#141826', 0.18); c.lineWidth = 6; c.stroke(); } for (let i = 0; i < 120; i++) { const px = -600 + r() * 1200, py = -70 + r() * 110; c.beginPath(); c.arc(px, py, 14 + r() * 16, 0, TAU); c.fillStyle = shade('#3a5e42', (r() - 0.5) * 0.3); c.fill(); c.strokeStyle = 'rgba(16,24,22,0.5)'; c.lineWidth = 2; c.stroke(); } c.restore();
  c.beginPath(); c.rect(-370, -116, 740, 46); c.fillStyle = '#d8a848'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); for (let k = 0; k < 19; k++) { c.beginPath(); c.rect(-370 + k * 40, -130, 22, 16); c.fillStyle = '#e8c060'; c.fill(); c.stroke(); } // the wall
  for (const [px, py, q, k] of [[-250, -190, 78, 1], [250, -196, 80, 2], [-160, -250, 84, 3], [160, -262, 86, 5], [-60, -320, 96, 4], [72, -310, 92, 1], [-300, -112, 84, 2], [300, -112, 84, 4], [-200, -112, 92, 0], [200, -112, 92, 3], [-95, -112, 100, 5], [100, -112, 100, 1], [0, -190, 150, 2]]) { c.save(); c.translate(px, py); mansion(c, q, k, r); c.restore(); }
  c.restore();
}

/** The island across the sea. at: the foot of it; s: its size. */
export function lankaIsle(fr, t, { at = [W * 0.5, H * 0.58], s = 0.8, glow = 1 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, y = at[1] - 6 * U;
  lay(fr, 0.1, painted('lanka sky', (p) => { dusk(p); clouds(p, { y: y + 10 * U, r0: 90 * U, color: '#a8806e', light: '#ffeac8', n: 24, seed: 18, deep: 60 }); }), drift(4, t, 0.05) * 30);
  view(c, fr.cam, 0.2); glowAt(c, at[0], at[1] - 300 * s * U, 900 * U, '#ffd890', 0.5 * glow);
  lay(fr, 0.36, painted(`lanka water ${Math.round(y)}`, (p) => dayWater(p, y, [[0, '#ffdc9c'], [0.1, '#74a0a0'], [0.5, '#225a70'], [1, '#0d2c40']])));
  lay(fr, 0.36, painted(`lanka isle ${at} ${s}`, (p) => { island(p, ...at, s); for (let k = 0; k < 14; k++) { p.beginPath(); p.ellipse(at[0], at[1] + (16 + k * 17) * s * U, (610 - k * 22) * s * U, 5 * U, 0, 0, TAU); p.fillStyle = rgba('#e8c060', 0.18 - k * 0.011); p.fill(); } }));
  view(c, fr.cam, 0.36);
  for (let k = 0; k < 9; k++) glowDisc(fr, c, at[0] + (-300 + k * 75) * s * U, at[1] - (150 + (k % 3) * 90) * s * U, 46 * U, '#ffe0a0', 0.4 * glow * (0.7 + 0.3 * Math.sin(t * 1.6 + k * 2)));
  for (let k = 0; k < 24; k++) { const q = k / 23, yy = at[1] + (60 + q * q * 620) * U, w = (30 + q * 120) * U * (0.5 + 0.5 * Math.sin(t * 1.5 + k * 1.7)), x = at[0] + drift(40 + k, t, 0.6) * 300 * U; c.beginPath(); c.ellipse(x, yy, Math.abs(w), (2 + q * 4) * U, 0, 0, TAU); c.fillStyle = rgba('#fff0c8', 0.3 * (1 - q * 0.5)); c.fill(); }
  view(c, fr.cam, 1); moonlight(fr, [at[0], at[1] - 200 * U], { rim: '#ffe8b8', shade: [16, 24, 50], warm: 0.14 });
}

function ashoka(c, x, y, h, seed, far) {
  const r = prng(seed), bark = far ? '#4a4a58' : '#6a4636'; c.save(); c.translate(x, y); const tips = [];
  const limb = (x0, y0, a, L, w, d) => { const x1 = x0 + Math.sin(a) * L, y1 = y0 - Math.cos(a) * L; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * L * 0.3, (y0 + y1) / 2, x1, y1); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = w + 5; c.stroke(); c.strokeStyle = bark; c.lineWidth = w; c.stroke(); tips.push([x1, y1]); if (d) for (let k = 0; k < 3; k++) limb(x1, y1, a + (k - 1) * 0.62 + (r() - 0.5) * 0.3, L * 0.62, w * 0.55, d - 1); };
  limb(0, 0, (r() - 0.5) * 0.1, h * 0.42, h * 0.052, 2);
  for (const [tx, ty] of tips) for (let k = 0; k < 9; k++) { const px = tx + (r() - 0.5) * h * 0.3, py = ty + (r() - 0.5) * h * 0.22, s = h * (0.045 + r() * 0.03), a = 1.2 + (r() - 0.5) * 1.5; c.save(); c.translate(px, py); c.rotate(a); c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.62, s * 1.5, 0); c.quadraticCurveTo(0, s * 0.62, -s, 0); c.fillStyle = shade(far ? '#3a6058' : '#3f7446', (r() - 0.5) * 0.3); c.fill(); c.strokeStyle = rgba(INK, 0.6); c.lineWidth = 2; c.stroke(); c.restore(); }
  for (const [tx, ty] of tips) for (let q = 0; q < (far ? 1 : 2); q++) { const px = tx + (r() - 0.5) * h * 0.24, py = ty + (r() - 0.5) * h * 0.16; for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, d = h * (0.012 + r() * 0.022); c.beginPath(); c.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, h * 0.0095, 0, TAU); c.fillStyle = k % 3 ? '#e8602a' : '#ffc04a'; c.fill(); c.strokeStyle = rgba('#6a1a0a', 0.6); c.lineWidth = 1.3; c.stroke(); } }
  c.restore();
}

/** The ashoka grove: flowering trees round a clearing, the golden city behind. ground: where one sits. */
export function ashokaGrove(fr, t, { ground = H * 0.77 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, y = ground - 250 * U;
  lay(fr, 0.12, painted(`grove sky ${ground}`, (p) => { dusk(p); const r = prng(3); for (let k = 0; k < 9; k++) { p.save(); p.translate(-PAD + (k + 0.5) * LW / 9, y + 10 * U); mansion(p, (130 + r() * 80) * U, k, r); p.restore(); } p.fillStyle = 'rgba(40,60,90,0.42)'; p.fillRect(-PAD, -PAD, LW, LH); }));
  lay(fr, 0.5, painted(`grove far ${ground}`, (p) => { for (let k = 0; k < 9; k++) ashoka(p, -PAD + (k + 0.4) * LW / 9, y + 80 * U, 760 * U, 60 + k, true); p.fillStyle = 'rgba(30,56,70,0.2)'; p.fillRect(-PAD, -PAD, LW, y + 80 * U + PAD); }), drift(21, t, 0.1) * 4);
  lay(fr, 1, painted(`grove floor ${ground}`, (p) => {
    const top = ground - 190 * U; p.beginPath(); p.moveTo(-PAD, H + PAD); for (let x = -PAD; x <= W + PAD; x += 30) p.lineTo(x, top + Math.sin(x / (210 * U)) * 12 * U); p.lineTo(W + PAD, H + PAD); p.closePath(); p.fillStyle = fall(p, top, H, [[0, '#6e8250'], [0.4, '#44583e'], [1, '#18242a']]); p.fill(); p.strokeStyle = INK; p.lineWidth = 3.6; p.stroke();
    const r = prng(9); for (let i = 0; i < 260 * MANY; i++) { const q = r(), x = -PAD + r() * LW, yy = top + (16 + q * 620) * U, s = (4 + q * 8) * U; if (i % 3) { p.beginPath(); p.moveTo(x, yy); p.lineTo(x + (r() - 0.5) * 14 * U, yy - s * 3.4); p.strokeStyle = rgba('#a8b870', 0.4); p.lineWidth = 2.6 * U; p.stroke(); } else { p.beginPath(); p.ellipse(x, yy, s, s * 0.5, r() * 3, 0, TAU); p.fillStyle = r() < 0.6 ? '#e06a30' : '#f0b84a'; p.fill(); } }
    ashoka(p, W * 0.17, ground - 60 * U, 1250 * U, 5, false); ashoka(p, W * 0.99, ground - 100 * U, 1100 * U, 8, false);
  }));
  moonlight(fr, [W * 0.78, ground - 900 * U], { rim: '#ffdca8', shade: [14, 26, 50], warm: 0.12 });
}
