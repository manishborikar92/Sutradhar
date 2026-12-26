// The beach where Rama's army came to a stop, the open water before it, and the same sea from below and from far above:
// the shore by any hour, the near water that things float in, the floor under it, that floor if the sea were burnt
// away, and the line of shoals that lies between Rameswaram and Mannar today.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { rock, godRays, fern } from '../props/atmosphere.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { wideSky, HOURS } from './widesky.mjs';
import { sand, surf } from './nightsea.mjs';
import { dayWater } from './seacliff.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const SAND = {
  day: ['#8a9a90', '#d8c294', '#c8a46c', '#6a4a3a'], dawn: ['#a08a94', '#e2b890', '#c08a66', '#4a3040'], dusk: ['#6a5668', '#c08a62', '#8a5a48', '#2a1a2c'],
  night: ['#48607c', '#707688', '#4e4c62', '#161628'], fire: ['#7a3a2c', '#c8683a', '#7a3426', '#200c14'],
};

/** The beach, looking out to sea. hour: wideSky's. ground: where one stands. light: where the light hangs. */
export function seaShore(fr, t, { hour = 'dusk', ground = H * 0.77, light = [W * 0.72, H * 0.36], turn = 0 } = {}) {
  const h = HOURS[hour];
  wideSky(fr, t, { hour, light, ground: null, sea: ground - 440 * U, turn });
  lay(fr, 1, painted(`shore sand ${hour} ${ground}`, (p) => sand(p, ground, SAND[hour])));
  view(fr.ctx, fr.cam, 1);
  surf(fr, t, ground, 1, { foam: tint(h.glow, '#ffffff', 0.45), water: h.sea[1] });
}

/** Open water to the horizon at `sea`, nothing to stand on. */
export function openSea(fr, t, { hour = 'day', sea = H * 0.6, light = [W * 0.72, H * 0.3] } = {}) { wideSky(fr, t, { hour, light, ground: null, sea }); }

/** The near water, over the foot of whatever stands or floats in it. y: its surface. clear: 0 solid .. 1 seen through. */
export function nearWater(fr, t, { hour = 'day', y, clear = 0.15, depth = 1 } = {}) {
  const h = HOURS[hour], c = fr.ctx; c.save(); c.globalAlpha *= 1 - clear;
  lay(fr, depth, painted(`near water ${hour} ${Math.round(y)}`, (p) => {
    p.beginPath(); p.moveTo(-PAD, H + PAD); for (let x = -PAD; x <= W + PAD; x += 12) p.lineTo(x, y + (Math.sin(x / (74 * U)) * 9 + Math.sin(x / (31 * U) + 1) * 4) * U); p.lineTo(W + PAD, H + PAD); p.closePath(); p.save(); p.clip();
    dayWater(p, y - 30 * U, h.sea.map((q, i) => [[0, 0.12, 0.5, 1][i], i ? shade(q, -0.08) : h.sea[1]]), h.glow, 77); p.restore();
  }), Math.sin(t * 0.7) * 14 * U); c.restore();
  view(c, fr.cam, depth); c.lineCap = 'round';
  for (const [d, a, w] of [[0, 0.85, 6], [16, 0.4, 3.4]]) { c.beginPath(); for (let x = -120; x <= W + 120; x += 14) c.lineTo(x, y + (d + Math.sin(x / (74 * U) - t * 1.1) * 9 + Math.sin(x / (31 * U) + 1 + t * 0.6) * 4) * U); c.strokeStyle = rgba(tint(h.glow, '#ffffff', 0.5), a); c.lineWidth = w * U; c.stroke(); }
  view(c, fr.cam, 1);
}

function weeds(c, y, n, seed, cols) {
  const r = prng(seed);
  for (let i = 0; i < n * MANY; i++) { c.save(); c.translate(-PAD + r() * LW, y + r() * 60 * U); c.rotate((r() - 0.5) * 0.5); if (i % 3) fern(c, (120 + r() * 240) * U, cols[i % cols.length], { bend: (r() - 0.5) * 0.8, leaflets: 13 }); else for (let k = 0; k < 6; k++) { const a = (k - 2.5) * 0.3, L = (60 + r() * 80) * U; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.sin(a) * L * 0.3, -L * 0.6, Math.sin(a) * L, -Math.cos(a) * L); for (const [w, q] of [[17, INK], [12, '#d8583e']]) { c.strokeStyle = q; c.lineWidth = w * U; c.lineCap = 'round'; c.stroke(); } } c.restore(); }
}

/** Under the surface. top: where the surface lies, or null when it is out of sight; ground: the floor. */
export function underSea(fr, t, { top = H * 0.2, ground = H * 0.82, light = [W * 0.6, -200 * U] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 }; const c = fr.ctx, y0 = top ?? -PAD;
  lay(fr, 0.2, painted(`under deep ${top}`, (p) => { p.fillStyle = fall(p, y0, H, [[0, '#8adcc8'], [0.22, '#3aa4a8'], [0.62, '#14607a'], [1, '#07283e']]); p.fillRect(-PAD, -PAD, LW, LH); glowAt(p, light[0], y0, 900 * U, '#fff4c8', 0.6); const r = prng(12); for (let i = 0; i < 9 * MANY; i++) { p.save(); p.translate(-PAD + r() * LW, ground + 40 * U); p.globalAlpha = 0.5; rock(p, (240 + r() * 300) * U, (180 + r() * 420) * U, i, '#1f6478'); p.restore(); } }));
  view(c, fr.cam, 0.3); godRays(fr, c, light[0], y0 - 300 * U, { angle: Math.PI / 2, spread: 1.3, n: 9, len: 2000 * U, color: '#d8fff0', alpha: 0.13, t });
  lay(fr, 1, painted(`under floor ${ground}`, (p) => { weeds(p, ground, 12, 5, ['#2f8a62', '#4aa45a', '#1f6a5c']); sand(p, ground + 90 * U, ['#4a9a98', '#7ab0a0', '#3a7a7e', '#0c2c3c']); weeds(p, ground + 90 * U, 5, 8, ['#2f8a62', '#6aa84a']); }));
  view(c, fr.cam, 1); const r = prng(4);
  for (let i = 0; i < 26; i++) { const u = (r() + t * (0.05 + r() * 0.06)) % 1, x = r() * W + Math.sin(t + i) * 16, y = ground - u * (ground - y0); c.beginPath(); c.arc(x, y, (5 + r() * 12) * U, 0, TAU); c.strokeStyle = 'rgba(230,255,246,0.6)'; c.lineWidth = 2.6 * U; c.stroke(); }
  moonlight(fr, [light[0], y0], { rim: '#d0fff0', shade: [6, 44, 66], warm: 0.02 });
  if (top != null) { c.beginPath(); c.moveTo(-160, -PAD); for (let x = -160; x <= W + 160; x += 14) c.lineTo(x, top + (Math.sin(x / (90 * U) + t * 1.2) * 12 + Math.sin(x / (37 * U) - t) * 5) * U); c.lineTo(W + 160, -PAD); c.closePath(); c.fillStyle = fall(c, 0, top, [[0, '#f4d89a'], [0.6, '#ffe9b8'], [1, '#e8fff0']]); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 7 * U; c.stroke(); }
}

/** The floor of the sea with the sea gone: mud cracked to the horizon under a sky on fire. */
export function dryBed(fr, t, { ground = H * 0.77, light = [W * 0.5, H * 0.34] } = {}) {
  wideSky(fr, t, { hour: 'fire', light, ground: null });
  lay(fr, 0.7, painted(`dry far ${ground}`, (p) => { const r = prng(3); for (let i = 0; i < 9 * MANY; i++) { p.save(); p.translate(-PAD + r() * LW, ground - 180 * U); rock(p, (160 + r() * 260) * U, (60 + r() * 190) * U, i, '#5a2a2a'); p.restore(); } }));
  lay(fr, 1, painted(`dry mud ${ground}`, (p) => {
    const y0 = ground - 240 * U; p.fillStyle = fall(p, y0, H + 60 * U, [[0, '#d87a42'], [0.2, '#a8583a'], [0.6, '#6a3430'], [1, '#241018']]); p.fillRect(-PAD, y0, LW, H + PAD - y0); p.strokeStyle = INK; p.lineWidth = 3; p.beginPath(); p.moveTo(-PAD, y0); p.lineTo(W + PAD, y0); p.stroke();
    const r = prng(9), rows = 17, at = (i, j) => { const u = j / rows, s = 0.16 + u * u * 1.5, g = prng(i * 71 + j * 13 + 4000); return [W / 2 + (i + (j % 2) * 0.5 + (g() - 0.5) * 0.62) * 190 * s * U, y0 + (u ** 1.7) * 820 * U + (g() - 0.5) * 44 * s * U]; };
    for (let j = 0; j < rows; j++) for (let i = -34; i < 34; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1 - (j % 2 ? 0 : 1) + (j % 2), j + 1), at(i + (j % 2), j + 1)], m = [0, 1].map((k) => q.reduce((a, b) => a + b[k], 0) / 4); if (m[0] < -PAD || m[0] > W + PAD) continue; p.beginPath(); q.forEach((v, k) => { const x = m[0] + (v[0] - m[0]) * 0.86, y = m[1] + (v[1] - m[1]) * 0.8; if (k) p.lineTo(x, y); else p.moveTo(x, y); }); p.closePath(); p.fillStyle = rgba(['#e0905a', '#c87648', '#b8663e'][(i + j + 90) % 3], 0.5 - j * 0.018); p.fill(); p.strokeStyle = rgba('#1c0a10', 0.75); p.lineWidth = (2 + j * 0.4) * U; p.stroke(); void r; }
  }));
  view(fr.ctx, fr.cam, 1);
}

const isle = (u) => [W * 0.5 + (-330 + 660 * u) * U + Math.sin(u * 7) * 34 * U, (1240 - 660 * u) * U + Math.sin(u * 5 + 1) * 26 * U];
/** The strait today from high above, north up: the tip of Rameswaram at the left, Mannar at the right, and between them
 * a line of shoals in clear shallow water. lit: 0..1, how far along them the light has gone. */
export function shoals(fr, t, { lit = 1 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 }; const c = fr.ctx;
  lay(fr, 0.96, painted('shoals', (p) => {
    p.fillStyle = p.createLinearGradient(-PAD, -PAD, W + PAD, H + PAD); for (const [u, q] of [[0, '#0f5a78'], [0.45, '#1f8a9a'], [0.6, '#2494a0'], [1, '#0a4464']]) p.fillStyle.addColorStop(u, q); p.fillRect(-PAD, -PAD, LW, LH);
    const r = prng(21); for (let i = 0; i < 240 * MANY; i++) { const x = -PAD + r() * LW, y = -PAD + r() * LH, w = (30 + r() * 90) * U; p.beginPath(); p.moveTo(x - w, y); p.quadraticCurveTo(x, y - 14 * U, x + w, y); p.strokeStyle = rgba('#d8fff0', 0.13); p.lineWidth = 3 * U; p.stroke(); }
    for (const [w, col, a] of [[250, '#3ab4ac', 0.35], [170, '#6ad0bc', 0.4], [100, '#a8e4cc', 0.42]]) { p.beginPath(); for (let i = -4; i <= 64; i++) p.lineTo(...isle(i / 60)); p.lineCap = 'round'; p.lineJoin = 'round'; p.strokeStyle = rgba(col, a); p.lineWidth = w * U; p.stroke(); }
    for (let i = 0; i < 27; i++) { const u = 0.05 + i / 27 * 0.92, [x, y] = isle(u), w = (26 + r() * 34) * U, a = -0.72 + (r() - 0.5) * 0.4; p.save(); p.translate(x + (r() - 0.5) * 20 * U, y + (r() - 0.5) * 20 * U); p.rotate(a); p.beginPath(); p.ellipse(0, 0, w + 9 * U, w * 0.46 + 8 * U, 0, 0, TAU); p.fillStyle = 'rgba(244,255,244,0.75)'; p.fill(); p.beginPath(); p.ellipse(0, 0, w, w * 0.44, 0, 0, TAU); p.fillStyle = i % 3 ? '#e8cf98' : '#cdb890'; p.fill(); p.strokeStyle = INK; p.lineWidth = 2.6 * U; p.stroke(); if (i % 2) { p.translate(-6 * U, -2 * U); rock(p, w * 0.8, w * 0.5, i, '#8a7a68'); } p.restore(); }
    const land = (pts, seed) => { const g = () => { p.beginPath(); pts.forEach((q, i) => (i ? p.lineTo(q[0] * U + (W / 2 - 540 * U), q[1] * U) : p.moveTo(q[0] * U + (W / 2 - 540 * U), q[1] * U))); p.closePath(); }; g(); p.lineJoin = 'round'; p.strokeStyle = 'rgba(200,250,226,0.6)'; p.lineWidth = 60 * U; p.stroke(); p.strokeStyle = '#efdcaa'; p.lineWidth = 26 * U; p.stroke(); p.fillStyle = '#5a8a4a'; p.fill(); p.save(); g(); p.clip(); const q = prng(seed); for (let i = 0; i < 260; i++) { const [x, y] = pts[Math.floor(q() * pts.length)], X = x * U + (W / 2 - 540 * U) + (q() - 0.5) * 420 * U, Y = y * U + (q() - 0.5) * 420 * U, s = (13 + q() * 16) * U; p.beginPath(); p.arc(X, Y, s, 0, TAU); p.fillStyle = shade('#3f7a40', q() * 0.3 - 0.12); p.fill(); p.strokeStyle = rgba(INK, 0.5); p.lineWidth = 2 * U; p.stroke(); } p.restore(); };
    land([[-420, 1180], [-160, 1130], [20, 1210], [120, 1290], [196, 1262], [214, 1300], [140, 1350], [10, 1370], [-120, 1460], [-420, 1540]], 4); land([[1500, 300], [1240, 330], [1080, 420], [980, 500], [884, 560], [880, 600], [960, 612], [1060, 640], [1160, 780], [1500, 900]], 8);
  }));
  view(c, fr.cam, 0.96);
  for (let i = 0; i <= 26 * lit; i++) { const [x, y] = isle(0.05 + i / 27 * 0.92); glowDisc(fr, c, x, y, (64 + 14 * Math.sin(t * 2 + i)) * U, '#ffe6a0', 0.42); }
  for (let i = 0; i < 40; i++) { const x = ((i * 397) % 1300 - 110) * U + drift(i, t, 0.4) * 20, y = ((i * 211) % 1900) * U; c.beginPath(); c.ellipse(x, y, 26 * U * Math.abs(Math.sin(t * 1.3 + i)), 2.4 * U, 0, 0, TAU); c.fillStyle = 'rgba(255,255,240,0.4)'; c.fill(); }
  view(c, fr.cam, 1); moonlight(fr, [W * 0.78, H * 0.1], { rim: '#fff4cc', shade: [20, 60, 80], warm: 0.08 });
}
