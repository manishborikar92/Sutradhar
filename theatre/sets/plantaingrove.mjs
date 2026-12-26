// The plantain forest on the slopes of Gandhamadana (Mahabharata, Vana Parva 145): stems like pillars, leaves as
// long as a man, green light coming through them, and one narrow path. Every part stands at its own depth.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK, curve } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { rock } from '../props/atmosphere.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const HOURS = {
  day: { sky: ['#1f4a3e', '#4f8a58', '#c4d890', '#f6ecb0'], far: '#6fa86a', mid: '#3a7a48', near: '#1f5236', stem: '#8a9a5a', earth: ['#a8945a', '#6a6238', '#1f2418'], sun: '#fff2b8', rim: '#fff0b0', shade: [14, 34, 26], warm: 0.18 },
  gold: { sky: ['#3a2a3e', '#8a5a48', '#f0b060', '#ffe8a8'], far: '#a8985a', mid: '#5a7a42', near: '#2a4a34', stem: '#a88a4a', earth: ['#c09450', '#7a5a34', '#241a18'], sun: '#ffe0a0', rim: '#ffe2a0', shade: [34, 20, 34], warm: 0.32 },
};

/** One leaf from its stalk at the origin, going out along +x and hanging at the end: torn in places by the wind. */
function leaf(c, L, w, sag, color, light, r) {
  const mid = (u) => [L * u * (1 - 0.12 * u * sag), sag * L * 0.55 * u * u], N = 15, edge = (s) => Array.from({ length: N + 1 }, (_, i) => { const u = i / N, [x, y] = mid(u), h = w * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.9)) ** 0.7; return [x, y + s * h * (s > 0 ? 1.1 : 0.8)]; });
  const top = edge(-1), low = edge(1);
  c.beginPath(); c.moveTo(0, 0); for (const p of top) c.lineTo(...p);
  for (let i = N; i >= 0; i--) { const [x, y] = low[i]; c.lineTo(x, y); if (r() < 0.24 && i > 2 && i < N - 1) { const [mx, my] = mid(i / N); c.lineTo(mx + (x - mx) * 0.25 - L * 0.01, my + (y - my) * 0.25); } }
  c.closePath(); c.fillStyle = fall(c, -w, w * 1.3 + sag * L * 0.5, [[0, tint(color, light, 0.34)], [0.45, color], [1, shade(color, -0.24)]]); c.fill(); c.strokeStyle = rgba(INK, 0.75); c.lineWidth = 2.6 * U; c.stroke();
  for (let i = 1; i < N; i++) { const u = i / N, [x, y] = mid(u); for (const e of [top[i], low[i]]) { c.beginPath(); c.moveTo(x - L * 0.03, y); c.lineTo(x + (e[0] - x) * 0.86 + L * 0.02, y + (e[1] - y) * 0.86); c.strokeStyle = rgba(shade(color, -0.4), 0.4); c.lineWidth = 1.6 * U; c.stroke(); } }
  c.beginPath(); for (let i = 0; i <= N; i++) c.lineTo(...mid(i / N)); c.strokeStyle = tint(color, light, 0.62); c.lineWidth = 4.4 * U; c.lineCap = 'round'; c.stroke();
}

/** A plantain at (x, y), h high, its leaves arching over; fruit: a bunch hanging with its flower. roots: torn out, they show. */
export function plantain(c, x, y, h, color, { light = '#fff2b8', stem = '#8a9a5a', seed = 1, fruit = false, roots = false, turn = 0 } = {}) {
  const r = prng(seed), w = h * 0.052, lean = (r() - 0.5) * 0.1; c.save(); c.translate(x, y); c.rotate(lean + turn);
  if (roots) for (let k = 0; k < 13; k++) { const a = (k / 12 - 0.5) * 2.7, L = h * (0.07 + r() * 0.07); c.beginPath(); c.moveTo(Math.sin(a) * w * 0.6, -w * 0.4); c.quadraticCurveTo(Math.sin(a) * L * 0.8, L * 0.2, Math.sin(a) * L * 1.2 + (r() - 0.5) * 14, Math.cos(a) * L); c.strokeStyle = INK; c.lineWidth = 9 * U; c.stroke(); c.strokeStyle = '#8a6238'; c.lineWidth = 5 * U; c.stroke(); }
  const L = Array.from({ length: 9 }, (_, i) => ({ a: -Math.PI / 2 + (i - 4) * 0.33 + (r() - 0.5) * 0.2, L: h * (0.4 + r() * 0.14), back: i % 2 }));
  const spread = (q) => { c.save(); c.translate(0, -h * 0.7); const flip = Math.cos(q.a) < 0; c.scale(flip ? -1 : 1, 1); const a = flip ? Math.PI - q.a : q.a; c.rotate(Math.atan2(Math.sin(a), Math.cos(a))); leaf(c, q.L, h * 0.064, 0.5 + 0.7 * Math.abs(Math.cos(q.a)), shade(color, q.back ? -0.16 : 0.02), light, r); c.restore(); };
  L.filter((q) => q.back).forEach(spread);
  curve(c, [[-w * 1.2, 4 * U], [-w * 0.95, -h * 0.3], [-w * 0.5, -h * 0.72], [w * 0.5, -h * 0.72], [w * 0.95, -h * 0.3], [w * 1.2, 4 * U]], true, 0.2); const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, shade(stem, -0.3)); g.addColorStop(0.6, stem); g.addColorStop(1, tint(stem, light, 0.4)); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 3.6 * U; c.stroke();
  for (let k = 0; k < 6; k++) { const yy = -h * (0.06 + k * 0.105), s = k % 2 ? 1 : -1; c.beginPath(); c.moveTo(-s * w, yy); c.quadraticCurveTo(s * w * 0.4, yy - h * 0.03, s * w * 0.8, yy - h * 0.12); c.strokeStyle = rgba('#5a4a2a', 0.6); c.lineWidth = 2.6 * U; c.stroke(); }
  if (fruit) { c.save(); c.translate(w * 0.6, -h * 0.7); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(h * 0.1, -h * 0.02, h * 0.1, h * 0.24); c.strokeStyle = INK; c.lineWidth = 9 * U; c.stroke(); c.strokeStyle = '#7a9a4a'; c.lineWidth = 5 * U; c.stroke();
    for (let row = 0; row < 4; row++) for (let k = -2; k <= 2; k++) { c.save(); c.translate(h * 0.1 + k * h * 0.013, h * (0.06 + row * 0.036)); c.rotate(k * 0.3); c.beginPath(); c.ellipse(0, 0, h * 0.0095, h * 0.028, 0, 0, TAU); c.fillStyle = tint('#c8b83a', light, 0.1 * row); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8 * U; c.stroke(); c.restore(); }
    c.beginPath(); c.moveTo(h * 0.1, h * 0.22); c.quadraticCurveTo(h * 0.13, h * 0.26, h * 0.1, h * 0.31); c.quadraticCurveTo(h * 0.07, h * 0.26, h * 0.1, h * 0.22); c.fillStyle = '#8a2a4a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4 * U; c.stroke(); c.restore(); }
  L.filter((q) => !q.back).forEach(spread); c.restore();
}

function air(c, P, [sx, sy]) {
  c.fillStyle = fall(c, 0, H * 0.74, P.sky.map((s, i) => [i / 3, s])); c.fillRect(-PAD, -PAD, LW, LH); glowAt(c, sx, sy, 900 * U, P.sun, 0.85);
  const r = prng(8); for (let i = 0; i < 26 * MANY; i++) plantain(c, -PAD + r() * LW, H * (0.7 + r() * 0.05), (560 + r() * 420) * U, tint(P.far, P.sky[2], 0.35 + r() * 0.25), { light: P.sun, stem: tint(P.stem, P.sky[2], 0.4), seed: 100 + i });
  c.fillStyle = fall(c, H * 0.3, H * 0.76, [[0, rgba(P.sun, 0)], [1, rgba(P.sun, 0.42)]]); c.fillRect(-PAD, -PAD, LW, LH);
}

/** Two walls of stems with the path between them. gap: [x, half width] of the opening. */
function wall(c, P, y, [gx, gw], [h0, color, n, seed]) {
  const r = prng(seed), xs = []; for (let i = 0; i < n * MANY; i++) xs.push(-PAD + (i + r() * 0.8) * LW / (n * MANY));
  for (const x of xs) if (Math.abs(x - gx) > gw) plantain(c, x, y + r() * 26 * U, (h0 + r() * 260) * U, shade(color, r() * 0.14 - 0.07), { light: P.sun, stem: P.stem, seed: Math.round(x) + 700, fruit: r() < 0.4 });
}

function floor(c, P, ground, gx) {
  const y0 = ground - 150 * U; c.beginPath(); c.moveTo(-PAD, H + PAD); c.lineTo(-PAD, y0 + 10 * U); c.quadraticCurveTo(W * 0.4, y0 - 36 * U, W + PAD, y0 + 14 * U); c.lineTo(W + PAD, H + PAD); c.closePath(); c.fillStyle = fall(c, y0, H + 60 * U, [[0, tint(P.mid, P.earth[0], 0.5)], [0.35, shade(P.near, 0.1)], [1, shade(P.near, -0.4)]]); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke();
  // the path, narrow at the far end and coming down to us
  c.beginPath(); c.moveTo(gx - 50 * U, y0 - 12 * U); c.bezierCurveTo(gx - 130 * U, ground, gx - 560 * U, ground + 130 * U, gx - 760 * U, H + PAD); c.lineTo(gx + 760 * U, H + PAD); c.bezierCurveTo(gx + 540 * U, ground + 130 * U, gx + 120 * U, ground, gx + 50 * U, y0 - 12 * U); c.closePath(); c.fillStyle = fall(c, y0, H + 60 * U, [[0, tint(P.earth[0], P.sun, 0.4)], [0.3, P.earth[0]], [0.6, P.earth[1]], [1, P.earth[2]]]); c.fill(); c.strokeStyle = rgba(INK, 0.6); c.lineWidth = 3; c.stroke();
  const r = prng(31);
  for (let i = 0; i < 300 * MANY; i++) {
    const v = r(), y = ground + (-130 + v ** 0.85 * 560) * U, x = -PAD + r() * LW, s = (0.45 + ((y - ground) / U + 130) / 470) * U, path = Math.abs(x - gx) < (60 + (y - y0) / U * 1.25) * U, q = r();
    c.save(); c.translate(x, y);
    if (path) { if (q < 0.34) { c.rotate(r() * 6); c.beginPath(); c.ellipse(0, 0, 26 * s, 9 * s, 0, 0, TAU); c.fillStyle = ['#c8a04a', '#8a8a3e', '#a86a34'][i % 3]; c.fill(); c.strokeStyle = rgba(INK, 0.7); c.lineWidth = 1.8; c.stroke(); } else if (q < 0.42) rock(c, (18 + r() * 24) * s, (9 + r() * 10) * s, i, tint('#8a8068', P.sun, 0.2)); }
    else if (q < 0.82) { c.lineCap = 'round'; for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo((k - 3) * 4 * s, 0); c.quadraticCurveTo((k - 3) * 7 * s, -20 * s, (k - 3) * 12 * s, -(28 + r() * 34) * s); c.strokeStyle = tint(shade(P.mid, r() * 0.3 - 0.2), P.sun, 0.3 * r()); c.lineWidth = 3.4 * s; c.stroke(); } }
    else for (let k = 0; k < 5; k++) { const a = k * TAU / 5; c.beginPath(); c.ellipse(Math.cos(a) * 7 * s, -22 * s + Math.sin(a) * 7 * s, 6 * s, 4 * s, a, 0, TAU); c.fillStyle = i % 2 ? '#fbf0d0' : '#f0a04a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke(); }
    c.restore();
  }
}

/** The grove. ground: where the floor lies. sun: where the light falls from. path: [x, half width] of the opening the path goes into. hour: day | gold. */
export function plantainGrove(fr, t, { ground = H * 0.77, sun = [W * 0.5, H * 0.3], path = [W * 0.52, 170 * U], hour = 'day' } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 }; const P = HOURS[hour], key = `plantains ${hour}`, c = fr.ctx, sway = (s) => drift(s, t, 0.12) * 6;
  lay(fr, 0.1, painted(`${key} air ${sun}`, (p) => air(p, P, sun)));
  lay(fr, 0.42, painted(`${key} far ${ground} ${path}`, (p) => wall(p, P, ground - 190 * U, [path[0], path[1] * 0.62], [820, P.mid, 9, 17])), sway(3));
  view(c, fr.cam, 0.42); c.save(); c.globalCompositeOperation = 'screen'; for (let k = 0; k < 6; k++) { const a = -0.5 + k * 0.2 + drift(k, t, 0.1) * 0.03, x = sun[0] + Math.sin(a) * 1500 * U; const g = c.createLinearGradient(sun[0], sun[1], x, ground); g.addColorStop(0, rgba(P.sun, 0.2)); g.addColorStop(1, rgba(P.sun, 0)); c.beginPath(); c.moveTo(sun[0] - 20, sun[1]); c.lineTo(x - 90 * U, ground + 100 * U); c.lineTo(x + 90 * U, ground + 100 * U); c.lineTo(sun[0] + 20, sun[1]); c.closePath(); c.fillStyle = g; c.fill(); } c.restore(); view(c, fr.cam, 1);
  lay(fr, 0.74, painted(`${key} near ${ground} ${path}`, (p) => wall(p, P, ground - 118 * U, [path[0], path[1] * 1.9], [1080, P.near, 5, 41])), sway(5));
  lay(fr, 1, painted(`${key} floor ${ground} ${path[0]}`, (p) => floor(p, P, ground, path[0])));
  moonlight(fr, sun, { rim: P.rim, shade: P.shade, warm: P.warm });
}

/** Leaves right at the lens, out of focus, down the sides. Drawn last. */
export function lensLeaves(fr, t, { sides = [-1, 1], hour = 'day', depth = 1.4 } = {}) {
  const P = HOURS[hour];
  lay(fr, depth, painted(`plantain lens ${sides} ${hour}`, (c) => { const r = prng(12); for (const s of sides) for (let k = 0; k < 4; k++) { c.save(); c.translate(s < 0 ? -230 * U : W + 230 * U, H * (0.02 + k * 0.05) + (k === 3 ? H * 0.94 : 0)); c.scale(-s, 1); c.rotate(k === 3 ? -0.5 : 0.05 + k * 0.3); leaf(c, (470 + r() * 120) * U, 84 * U, 0.6, shade(P.near, -0.34), P.near, r); c.restore(); } }, 7), drift(61, t, 0.2) * 14);
}
