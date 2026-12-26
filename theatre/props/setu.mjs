// Nala's bridge: trees, grass and stones laid on the water (Mahabharata, Vana Parva 281). Seen from the side it is a
// causeway heaped course on course, and grows piece by piece; seen from the shore it runs out to the horizon.
import { INK, paint } from '../rig/paint.mjs';
import { rock } from './atmosphere.mjs';
import { prng, shade, rgba, lerp, clamp, smooth, TAU } from '../core/math.mjs';

const STONE = ['#a08e78', '#8a7f7a', '#b49a74', '#7c7468', '#94826c'];

/** A trunk with its bark on, lying along x from -L/2 to L/2, w thick. */
export function timber(c, L, w, seed = 1) {
  const r = prng(seed), h = w / 2;
  c.beginPath(); c.moveTo(-L / 2, -h); for (let k = 1; k <= 6; k++) c.lineTo(-L / 2 + (L * k) / 6, -h * (0.9 + r() * 0.2)); c.ellipse(L / 2, 0, h * 0.5, h, 0, -Math.PI / 2, Math.PI / 2); for (let k = 5; k >= 0; k--) c.lineTo(-L / 2 + (L * k) / 6, h * (0.9 + r() * 0.2)); c.ellipse(-L / 2, 0, h * 0.5, h, 0, Math.PI / 2, -Math.PI / 2); c.closePath();
  const g = c.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#a87a4c'); g.addColorStop(1, '#5a3a24'); paint(c, '#8a5c38', {}, { grad: g, width: Math.max(2, w * 0.06) });
  c.save(); c.clip(); for (let k = 0; k < 9; k++) { const y = -h + r() * w, x = -L / 2 + r() * L * 0.8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + L * 0.1, y + (r() - 0.5) * 8, x + L * (0.12 + r() * 0.14), y); c.strokeStyle = rgba(INK, 0.45); c.lineWidth = Math.max(1.4, w * 0.04); c.stroke(); } c.restore();
  c.beginPath(); c.ellipse(L / 2, 0, h * 0.5, h, 0, 0, TAU); paint(c, '#e2bc84', {}, { width: Math.max(2, w * 0.05) }); for (const q of [0.64, 0.32]) { c.beginPath(); c.ellipse(L / 2, 0, h * 0.5 * q, h * q, 0, 0, TAU); c.strokeStyle = '#9a6a3a'; c.lineWidth = Math.max(1.2, w * 0.035); c.stroke(); }
}

/** A sheaf of grass, tied in the middle, lying along x. */
export function sheaf(c, L, seed = 1, color = '#86a84a') {
  const r = prng(seed); c.lineCap = 'round';
  for (let k = 0; k < 30; k++) { const s = k % 2 ? 1 : -1, a = (r() - 0.5) * 0.62, q = L * (0.36 + r() * 0.2); c.beginPath(); c.moveTo(0, (r() - 0.5) * L * 0.08); c.quadraticCurveTo(s * q * 0.5, Math.sin(a) * q * 0.2, s * q, Math.sin(a) * q * 0.62); for (const [w, col] of [[L * 0.034, INK], [L * 0.02, shade(color, (r() - 0.4) * 0.4)]]) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); } }
  c.beginPath(); c.roundRect(-L * 0.035, -L * 0.075, L * 0.07, L * 0.15, L * 0.02); paint(c, '#c8923e', {}, { width: 2.4 });
}

/** A flat stone to walk on. */
function slab(c, w, seed) { const h = w * 0.26; c.beginPath(); c.roundRect(-w / 2, -h, w, h, h * 0.36); const col = STONE[seed % STONE.length], g = c.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, shade(col, 0.24)); g.addColorStop(1, shade(col, -0.22)); paint(c, col, {}, { grad: g, width: 3 }); c.beginPath(); c.moveTo(-w * 0.3, -h * 0.7); c.lineTo(w * (0.05 + (seed % 4) * 0.08), -h * 0.62); c.strokeStyle = 'rgba(255,244,214,0.5)'; c.lineWidth = 2.4; c.stroke(); }

/** One piece of the bridge at the origin, its foot on y = 0. kind: stone | slab | timber | grass. */
export function piece(c, kind, w, seed = 1) {
  if (kind === 'slab') slab(c, w, seed); else if (kind === 'timber') { c.save(); c.translate(0, -w * 0.09); timber(c, w * 1.5, w * 0.18, seed); c.restore(); } else if (kind === 'grass') { c.save(); c.translate(0, -w * 0.08); sheaf(c, w * 1.2, seed); c.restore(); } else rock(c, w, w * 0.62, seed, STONE[seed % STONE.length]);
}

/** The courses of a causeway from x0 to x1 whose top is at y and whose foot is h below, in the order they are laid. */
export function courses({ x0, x1, y, h, size = 120, seed = 5 }) {
  const r = prng(seed), n = Math.max(2, Math.round(h / (size * 0.42))), out = [], dir = Math.sign(x1 - x0);
  for (let k = 0; k < n; k++) { const cols = Math.ceil((Math.abs(x1 - x0) + (n - k) * size * 0.3) / (size * 0.66)); for (let i = 0; i < cols; i++) out.push({ x: x0 + dir * (i + 0.2 + (k % 2) * 0.5) * size * 0.66, y: y + h - k * (h - size * 0.3) / Math.max(1, n - 1), w: size * (0.86 + r() * 0.5), kind: k === n - 1 ? (i % 4 === 1 ? 'timber' : 'slab') : k && (i * 7 + k * 3) % 11 === 3 ? 'grass' : 'stone', seed: Math.floor(r() * 900) + 1, order: i + (n - k) * -1.4 + r() * 0.6 }); }
  const lo = Math.min(...out.map((p) => p.order)), hi = Math.max(...out.map((p) => p.order)); for (const p of out) p.order = (p.order - lo) / (hi - lo);
  return out;
}

/** The causeway from the side. k: 0..1 how much of it has been laid; each piece drops into its place. Its deck is flat at y. */
export function setuSide(c, all, k = 1, { drop = 420, fall = 0.07 } = {}) {
  for (const p of all) { const q = clamp((k * (1 + fall) - p.order) / fall); if (q <= 0) continue; const u = 1 - (1 - q) * (1 - q) * (1 + q); c.save(); c.translate(p.x, p.y - drop * (1 - smooth(u))); c.rotate((1 - q) * ((p.seed % 5) - 2) * 0.3); piece(c, p.kind, p.w, p.seed); c.restore(); }
}

/** Where the bridge lies u of the way out (0 the near end, 1 the far) and how large things are there. */
export function setuAt({ from, to, bend = 60 }, u) { const s = 12 ** -u, v = 1 - (s - 1 / 12) / (11 / 12); return { x: lerp(from[0], to[0], v) + Math.sin(v * Math.PI * 1.6) * bend * (1 - v), y: lerp(from[1], to[1], v), s }; }
/** The bridge running out from the shore to the horizon. way: { from, to, bend }; w: half its width at the near end; k: how much is built. */
export function setuAway(c, way, w, { k = 1, rows = 46, seed = 9 } = {}) {
  const r = prng(seed), N = Math.floor(rows * clamp(k)), plan = Array.from({ length: rows }, () => Array.from({ length: 9 }, () => [r(), r(), r()]));
  const p = Array.from({ length: rows + 1 }, (_, i) => setuAt(way, i / rows)), end = p[N];
  const strip = (m, col, a, d = 0) => { c.beginPath(); for (let i = 0; i <= N; i++) c.lineTo(p[i].x - p[i].s * w * m, p[i].y + d * p[i].s); for (let i = N; i >= 0; i--) c.lineTo(p[i].x + p[i].s * w * m, p[i].y + d * p[i].s); c.closePath(); c.fillStyle = rgba(col, a); c.fill(); };
  if (N < 1) return end;
  strip(1.42, '#ffffff', 0.3, 34); strip(1.3, '#08222e', 0.5, 30);
  for (let i = N; i >= 0; i--) { const { x, y, s } = p[i], q = plan[Math.min(i, rows - 1)]; for (const e of [-1, 1]) for (let j = 0; j < 2; j++) { c.save(); c.translate(x + e * (0.98 + j * 0.14) * w * s, y + (24 + j * 22) * s); rock(c, (0.42 + q[j][0] * 0.2) * w * s, (0.3 + q[j][1] * 0.14) * w * s, i * 3 + j + (e > 0 ? 50 : 0), STONE[(i + j) % 5]); c.restore(); } }
  strip(1, '#8a7660', 1);
  for (let i = N - 1; i >= 0; i--) { const a = p[i], b = p[i + 1], gap = a.y - b.y; plan[i].slice(0, 6).forEach(([u, v, z], j) => { const x = a.x + ((j + 0.5 + (i % 2) * 0.4) / 6 * 2 - 1 + (u - 0.5) * 0.1) * w * a.s * 0.96, L = w * a.s * (0.36 + v * 0.14); if (j === 5 && i % 2) return; c.beginPath(); c.ellipse(x, a.y - gap * 0.5, L * 0.5, Math.max(1, gap * 0.52), 0, 0, TAU); c.fillStyle = shade(STONE[(i + j * 2) % 5], 0.12 - z * 0.24); c.fill(); c.strokeStyle = rgba(INK, 0.6); c.lineWidth = Math.max(0.7, 3 * a.s); c.stroke(); }); if (i % 5 === 2) { c.save(); c.translate(a.x, a.y - gap * 0.4); timber(c, w * a.s * 1.9, Math.max(1.6, 40 * a.s), i); c.restore(); } if (i % 7 === 4) { c.save(); c.translate(a.x + (plan[i][7][0] - 0.5) * w * a.s, a.y - gap * 0.5); sheaf(c, w * a.s * 0.6, i); c.restore(); } }
  return end;
}
