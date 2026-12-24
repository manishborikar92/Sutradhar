// What stands and is offered where Shiva is worshipped: the stone linga on its base, bilva leaves,
// flowers heaped before it, and the cloth canopy (chandova) hung over it.
import { lerp, prng, hash, drift, rgba, shade, clamp, TAU } from '../core/math.mjs';
import { INK, paint, topLight, curve, line, dots } from '../rig/paint.mjs';
import { glowDisc } from './sky.mjs';
import { marigolds } from './flora.mjs';
import { ketakiFlower } from './column.mjs';

/** A bilva leaf: three leaflets on one stem, tip down from (0, 0). */
export function bilva(c, s, color = '#4f7a46') {
  for (const a of [-0.85, 0.85, 0]) {
    c.save(); c.translate(0, s * 0.3); c.rotate(a);
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-s * 0.42, s * 0.2, -s * 0.3, s * 0.75, 0, s); c.bezierCurveTo(s * 0.3, s * 0.75, s * 0.42, s * 0.2, 0, 0); c.closePath();
    paint(c, a ? color : shade(color, 0.12), {}, { width: Math.max(1.2, s * 0.05) }); line(c, [[0, s * 0.08], [0, s * 0.85]], rgba(INK, 0.4), Math.max(1, s * 0.03), {}); c.restore();
  }
  line(c, [[0, 0], [0, s * 0.34]], INK, Math.max(1.4, s * 0.06), {});
}

const BLOOMS = ['#f0a02c', '#e8662a', '#c8324a', '#fbf4e2', '#f4bf3a', '#e88fa2'];
/** One flower from above: marigold, hibiscus, jasmine and the rest, by its number. */
export function bloom(c, s, k = 0) {
  const color = BLOOMS[k % BLOOMS.length], n = [12, 12, 5, 6, 12, 8][k % BLOOMS.length];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k; c.beginPath(); c.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.5, s * (n > 8 ? 0.2 : 0.34), a, 0, TAU); paint(c, i % 2 ? color : shade(color, -0.08), {}, { width: Math.max(1, s * 0.07) }); }
  c.beginPath(); c.arc(0, 0, s * 0.28, 0, TAU); paint(c, k % 6 === 3 ? '#f0c040' : shade(color, -0.25), {}, { width: Math.max(1, s * 0.06) });
}

/** Where the n-th flower of the heap on the linga's base lies, seen from the linga's foot. s: the linga's height. */
export const heapAt = (n, s) => { const u = (hash('heap', n) % 1000) / 1000, row = Math.floor(n / 7); return [lerp(-0.56, 0.56, ((n * 3) % 7 + 0.5) / 7 + (u - 0.5) * 0.1) * s * (1 - row * 0.1), -s * (0.115 + row * 0.055) + u * 5]; };

/**
 * The linga of dark stone on its round base (the yoni-pitha), water-worn and oiled, with its three lines of
 * ash. It stands on (0, 0); s: its height. offered: how many flowers lie heaped on the base. garland: 0..1.
 * leaves: bilva leaves on its crown. It is Shiva, and says so.
 */
export function stoneLinga(fr, c, s, t, { offered = 0, garland = 1, leaves = 3, glow = 0.4, name = true } = {}) {
  const w = s * 0.2, y0 = -s * 0.2, top = -s, stone = '#3c3a4c';
  if (name) fr.appear(c, 'shiva', 0, -s * 0.62, s * 0.34);
  if (glow > 0) glowDisc(fr, c, 0, -s * 0.6, s * 0.95, '#ffcf80', glow * 0.55);
  c.save();
  c.beginPath(); c.ellipse(0, s * 0.02, s * 0.74, s * 0.1, 0, 0, TAU); c.fillStyle = 'rgba(8,4,10,0.5)'; c.fill();
  // the base: a foot, a waist and a spreading lip with the spout at one side
  curve(c, [[-s * 0.5, 0], [-s * 0.46, -s * 0.05], [s * 0.46, -s * 0.05], [s * 0.5, 0], [0, s * 0.045]], true, 0.3); paint(c, '#57505e', {}, { width: 3.4, grad: topLight(c, '#57505e', -s * 0.05, s * 0.04, 0.2) });
  c.beginPath(); c.moveTo(-s * 0.4, -s * 0.03); c.lineTo(-s * 0.34, -s * 0.1); c.lineTo(s * 0.34, -s * 0.1); c.lineTo(s * 0.4, -s * 0.03); c.closePath(); paint(c, '#443e4e', {}, { width: 3 });
  c.beginPath(); c.moveTo(-s * 0.6, -s * 0.15); c.quadraticCurveTo(-s * 0.58, -s * 0.09, -s * 0.36, -s * 0.085); c.lineTo(s * 0.4, -s * 0.085); c.lineTo(s * 0.84, -s * 0.125); c.lineTo(s * 0.84, -s * 0.16); c.lineTo(s * 0.56, -s * 0.175); c.ellipse(0, -s * 0.16, s * 0.58, s * 0.055, 0, 0, Math.PI, true); c.closePath();
  paint(c, '#625a6a', {}, { width: 3.6, grad: topLight(c, '#625a6a', -s * 0.22, -s * 0.08, 0.26) });
  c.beginPath(); c.ellipse(0, -s * 0.168, s * 0.5, s * 0.036, 0, 0, TAU); paint(c, '#2c2836', {}, { width: 2.4 });
  dots(c, Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1 - i / 24); return [Math.cos(a) * s * 0.52, -s * 0.132 + Math.sin(a) * s * 0.028]; }), s * 0.05, s * 0.009, '#c9b48a', {});
  // the shaft
  c.beginPath(); c.moveTo(-w, y0 + s * 0.05); c.lineTo(-w, top + w * 1.05); c.bezierCurveTo(-w, top - w * 0.2, w, top - w * 0.2, w, top + w * 1.05); c.lineTo(w, y0 + s * 0.05); c.quadraticCurveTo(0, y0 + s * 0.085, -w, y0 + s * 0.05); c.closePath();
  const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, shade(stone, 0.4)); g.addColorStop(0.22, shade(stone, 0.12)); g.addColorStop(0.6, stone); g.addColorStop(1, shade(stone, -0.45)); paint(c, stone, {}, { width: 4, grad: g });
  c.beginPath(); c.moveTo(-w * 0.66, top + w * 1.9); c.quadraticCurveTo(-w * 0.76, top + w * 0.8, -w * 0.3, top + w * 0.38); c.strokeStyle = 'rgba(255,240,214,0.5)'; c.lineWidth = s * 0.016; c.lineCap = 'round'; c.stroke();
  for (let i = 0; i < 3; i++) { const y = -s * (0.735 - i * 0.045); c.beginPath(); c.moveTo(-w * 0.74, y - s * 0.006); c.quadraticCurveTo(0, y + s * 0.02, w * 0.74, y - s * 0.006); c.strokeStyle = '#f1ead8'; c.lineWidth = s * 0.02; c.stroke(); }
  c.beginPath(); c.ellipse(0, -s * 0.683, s * 0.019, s * 0.028, 0, 0, TAU); paint(c, '#c8322a', {}, { width: 2 });
  if (garland > 0) { c.save(); c.globalAlpha *= clamp(garland); marigolds(c, Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1 - i / 16); return [Math.cos(a) * w * 1.12, -s * 0.6 + Math.sin(a) * s * 0.27]; }), s * 0.026); c.restore(); }
  for (let k = 0; k < leaves; k++) { c.save(); c.translate((k - (leaves - 1) / 2) * w * 0.62, top + w * 0.16 + Math.abs(k - (leaves - 1) / 2) * w * 0.26); c.rotate((k - (leaves - 1) / 2) * -0.5 + drift(k, t, 0.4) * 0.03); bilva(c, s * 0.085, k % 2 ? '#5d8a4c' : '#4f7a46'); c.restore(); }
  for (let n = 0; n < offered; n++) { const [x, y] = heapAt(n, s); c.save(); c.translate(x, y); if (n % 5 === 4) { c.rotate(1.2 + n); bilva(c, s * 0.07); } else bloom(c, s * 0.042, n); c.restore(); }
  c.restore();
}

/**
 * The canopy hung over an image of the god: a cloth with a scalloped, tasselled edge on two poles or from
 * cords, swagged with marigolds. Its front edge runs from -w/2 to w/2 at (0, 0). flowers: how many Ketaki
 * hang from it, heads down; the `last` one is on its way in (0..1).
 */
export function chandova(fr, c, w, t, { flowers = 5, last = 1, cords = 900, color = '#9a2436', size = 0.15, lit = 0.6 } = {}) {
  const h = w * 0.2, sway = (k) => drift(60 + k, t, 0.45) * 0.05, n = 9;
  for (const q of [-1, 1]) line(c, [[q * w * 0.5, 0], [q * w * 0.5, -cords]], INK, 8, {});
  for (const q of [-1, 1]) line(c, [[q * w * 0.5, 0], [q * w * 0.5, -cords]], '#c99a3a', 4, {});
  c.beginPath(); c.moveTo(-w * 0.5, 0); c.lineTo(-w * 0.36, -h); c.quadraticCurveTo(0, -h * 0.72, w * 0.36, -h); c.lineTo(w * 0.5, 0); c.quadraticCurveTo(0, h * 0.34, -w * 0.5, 0); c.closePath();
  paint(c, color, {}, { width: 4, grad: topLight(c, color, -h, h * 0.2, 0.28) });
  c.save(); c.clip();
  for (let k = -5; k <= 5; k++) line(c, [[k * w * 0.07, -h], [k * w * 0.105, h * 0.3]], 'rgba(40,6,14,0.35)', 3, {});
  for (let r = 0; r < 3; r++) for (let k = -6; k <= 6; k++) { c.save(); c.translate((k + (r % 2) / 2) * w * (0.066 + r * 0.012), -h * (0.72 - r * 0.3)); c.beginPath(); c.arc(0, 0, w * 0.009, 0, TAU); c.fillStyle = '#f0c65a'; c.fill(); c.restore(); }
  c.restore();
  const edge = (u) => [lerp(-w * 0.5, w * 0.5, u), h * 0.17 * Math.sin(u * Math.PI)];
  for (let k = 0; k < n; k++) { // the valance
    const [x0, y0] = edge(k / n), [x1, y1] = edge((k + 1) / n), xm = (x0 + x1) / 2, d = h * 0.36;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.quadraticCurveTo(x1, y1 + d * 0.7, xm, (y0 + y1) / 2 + d); c.quadraticCurveTo(x0, y0 + d * 0.7, x0, y0); c.closePath(); paint(c, k % 2 ? '#d9a23a' : '#1f6a5c', {}, { width: 3 });
    line(c, [[xm, (y0 + y1) / 2 + d], [xm + sway(k) * 60, (y0 + y1) / 2 + d * 1.35]], '#f0c65a', 5, {}); c.beginPath(); c.arc(xm + sway(k) * 60, (y0 + y1) / 2 + d * 1.4, 6, 0, TAU); paint(c, '#c8322a', {}, { width: 1.8 });
  }
  marigolds(c, Array.from({ length: 41 }, (_, i) => { const u = i / 40, [x, y] = edge(u); return [x, y + Math.abs(Math.sin(u * Math.PI * 3)) * h * 0.16]; }), w * 0.013);
  for (let k = 0; k < flowers; k++) {
    const u = (k + 1) / (flowers + 1), [x, y] = edge(u), mid = k === Math.floor(flowers / 2), on = mid ? last : 1, len = h * (0.55 + (k % 2) * 0.24);
    if (on <= 0) continue;
    c.save(); c.translate(x, y + h * 0.2); c.rotate(sway(k + 20)); line(c, [[0, 0], [0, len]], '#c99a3a', 3.4, {}); c.translate(0, len + w * size * 0.1); c.rotate(Math.PI); c.globalAlpha *= clamp(on * 2);
    ketakiFlower(fr, c, w * size, t, { seed: 80 + k, glow: lit * (mid ? 1 : 0.6), name: mid }); c.restore();
  }
}

/** Flowers falling: `n` of them from y0 to y1 between x0 and x1, turning; heap them with stoneLinga's `offered`. */
export function petalFall(c, t, { x0, x1, y0, y1, n = 26, seed = 9, size = 15, fast = 240 }) {
  const r = prng(seed);
  for (let i = 0; i < n; i++) { const sp = fast * (0.7 + r() * 0.6), tall = y1 - y0, q = ((t * sp + r() * tall) % tall) / tall, x = lerp(x0, x1, r()) + Math.sin(t * 1.3 + i * 2) * 26; c.save(); c.translate(x, y0 + q * tall); c.rotate(t * (r() - 0.5) * 4 + i); c.globalAlpha *= Math.min(1, q * 8, (1 - q) * 8); if (i % 4 === 3) bilva(c, size * 1.7); else { c.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 2 + i))); bloom(c, size, i); } c.restore(); }
}

/** A string of feast flags between two points. drop: seconds since the string was cut (0: still hanging). */
export function bunting(c, a, b, t, { n = 12, seed = 3, size = 58, drop = 0, ground = 1500 } = {}) {
  const r = prng(seed), colors = ['#e8662a', '#d9a23a', '#c8324a', '#1f6a5c'], sag = 70, P = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * sag];
  const down = (y, k) => Math.min(ground + (k % 5) * 26, y + 0.5 * 1500 * drop * drop * (0.75 + ((k * 7) % 5) * 0.1));
  if (drop <= 0) { c.beginPath(); for (let i = 0; i <= 30; i++) { const p = P(i / 30); if (i) c.lineTo(...p); else c.moveTo(...p); } c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); }
  for (let k = 0; k < n; k++) {
    const [x, y0] = P((k + 0.5) / n), y = down(y0, k), landed = drop > 0 && y >= ground + (k % 5) * 26 - 1, wave = drift(seed * 9 + k, t, 0.9) * 0.16;
    c.save(); c.translate(x + (drop > 0 ? Math.sin(drop * 5 + k) * 34 * Math.min(1, drop) : 0), y); if (landed) c.scale(1, 0.3); c.rotate(wave + (drop > 0 ? (r() - 0.5) * Math.min(1, drop) * 3 : 0));
    c.beginPath(); c.moveTo(-size * 0.42, 0); c.lineTo(size * 0.42, 0); c.quadraticCurveTo(size * 0.2 + wave * 40, size * 0.6, 0, size * 1.25); c.quadraticCurveTo(-size * 0.2 + wave * 40, size * 0.6, -size * 0.42, 0); c.closePath(); paint(c, colors[k % 4], {}, { width: 3 }); c.restore();
  }
}

/** A drop gathering at a point and falling from it, over and over: a flower's or a face's tear. */
export function dew(c, x, y, s, t, { fall = 140, every = 1.4 } = {}) {
  const q = (((t / every) % 1) + 1) % 1, grow = clamp(q / 0.55), go = clamp((q - 0.55) / 0.45);
  c.save(); c.globalAlpha *= 1 - go * go; c.translate(x, y + fall * go * go); c.scale(grow, grow);
  c.beginPath(); c.moveTo(0, -s * 1.3); c.bezierCurveTo(s * 0.9, -s * 0.1, s * 0.8, s * 0.9, 0, s * 0.9); c.bezierCurveTo(-s * 0.8, s * 0.9, -s * 0.9, -s * 0.1, 0, -s * 1.3); c.closePath(); paint(c, '#a8d4f0', {}, { width: 2.2 });
  c.beginPath(); c.arc(-s * 0.25, s * 0.2, s * 0.2, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill(); c.restore();
}
