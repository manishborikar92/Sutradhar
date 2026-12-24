// The column of fire (jyotirstambha) Shiva became between Brahma and Vishnu, and the Ketaki
// flower that fell from its middle (Shiva Purana, Vidyeshvara Samhita 7-8).
import { paint, curve, line, dots, INK } from '../rig/paint.mjs';
import { glowDisc } from './sky.mjs';
import { godRays } from './atmosphere.mjs';
import { prng, hash, drift, rgba, TAU } from '../core/math.mjs';
import { H } from '../core/frame.mjs';

const rnd = (...xs) => hash(...xs) / 4294967296;

/** The paints of the fire, from its red rim to its gold heart: how far out each reaches, how high its
 * tongues stand, how fast it climbs. */
const FIRE = [
  { color: '#8f1f10', out: 1.0, reach: 1.0, tall: 190, fast: 150 },
  { color: '#d9481a', out: 0.86, reach: 0.86, tall: 160, fast: 210 },
  { color: '#f98a26', out: 0.7, reach: 0.7, tall: 135, fast: 280 },
  { color: '#ffc64a', out: 0.52, reach: 0.5, tall: 110, fast: 350 },
];

/** One side of the fire from y1 up to y0, as tongues that climb: each leaves the body, leans out and up
 * to its point, and falls back in under the next one. taper: how wide the whole fire is at a height. */
function tongues(ctx, side, half, y1, y0, t, { reach, tall, fast }, seed, w, taper) {
  const scroll = (t * fast) % tall, first = Math.floor((t * fast) / tall);
  ctx.lineTo(side * half, y1 - scroll);
  for (let k = 0; ; k++) {
    const y = y1 - k * tall - scroll, n = k - first; // a tongue keeps its own shape as it climbs
    if (y < y0 - tall) break;
    const h = rnd(seed, n, side), born = Math.min(1, (y1 - y) / tall), a = w * (0.3 + 0.36 * h) * reach * born * (1 + 0.16 * drift(seed + n, t, 1.4)), sway = drift(seed + n * 3, t, 1.1) * 10;
    const at = (d, up) => [side * (half + d) * taper(y - tall * up), y - tall * up];
    ctx.bezierCurveTo(...at(a * 0.5, 0.1), ...at(a * 0.95, 0.45), ...at(a * 0.8 + sway, 1.02 + 0.3 * h));
    ctx.bezierCurveTo(...at(a * 0.62, 0.8), ...at(a * 0.12, 0.86), ...at(0, 1));
  }
}

/**
 * A column of fire with no end: it runs from y1 up to y0, past the frame both ways, as cut and painted
 * sheets of flame one inside the other, each climbing faster than the one outside it, round a white-gold
 * heart. `rise` 0..1 brings it up out of the ground. `foot`: the ground it stands in, where it breaks the
 * rock. The column is Shiva, and says so to the continuity check.
 */
export function fireColumn(fr, ctx, x, t, { w = 150, y0 = -160, y1 = H + 160, rise = 1, glow = 1, seed = 7, foot = null, name = true } = {}) {
  if (rise <= 0.001) return;
  const base = foot ?? y1, top = base - (base - y0) * rise, tip = rise < 1 ? w * 1.5 : 0;
  const taper = (y) => (rise < 1 ? Math.max(0, Math.min(1, (y - top + tip) / (w * 3.4))) ** 0.7 : 1); // while it rises it comes to a point
  glowDisc(fr, ctx, x, Math.max(top, H * 0.45), 900, '#ff8a2a', 0.5 * glow);
  if (foot != null) {
    ctx.save(); ctx.translate(x, foot); ctx.scale(1, 0.24);
    const g = ctx.createRadialGradient(0, 0, w * 0.3, 0, 0, w * 3.2);
    g.addColorStop(0, 'rgba(255,240,190,0.95)'); g.addColorStop(0.3, 'rgba(255,160,60,0.6)'); g.addColorStop(1, 'rgba(255,110,30,0)');
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(-w * 3.2, -w * 3.2, w * 6.4, w * 6.4); ctx.restore();
  }
  ctx.save(); ctx.translate(x, 0);
  FIRE.forEach((f, i) => {
    const half = (w / 2) * f.out, y = base + (foot == null ? 0 : (3 - i) * 5);
    ctx.beginPath(); ctx.moveTo(-half, y);
    if (foot != null) ctx.quadraticCurveTo(0, y + 40 * f.out, half, y); else ctx.lineTo(half, y);
    ctx.save(); // each side is climbed from the foot, the left one on its own path
    tongues(ctx, 1, half, y, top, t, f, seed + i * 9, w, taper);
    ctx.lineTo(half * taper(top - tip), top - tip); for (let k = 0; k <= 12; k++) { const q = top - tip + ((y - top + tip) * k) / 12; ctx.lineTo(-half * taper(q), q); } ctx.closePath(); ctx.fillStyle = f.color; ctx.fill();
    if (i < 2) { ctx.strokeStyle = rgba(INK, i ? 0.4 : 0.8); ctx.lineWidth = i ? 2 : 4; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-half + 1, y); tongues(ctx, -1, half - 1, y, top, t + 0.37, f, seed + i * 9 + 4, w, taper); for (let k = 0; k <= 12; k++) { const q = top - tip + ((y - top + tip) * k) / 12; ctx.lineTo((-half + 1) * taper(q), q); } ctx.closePath(); ctx.fill();
    if (i < 2) ctx.stroke();
    ctx.restore();
  });
  // the heart, white with heat, and the bands of light that run up it
  const half = w * 0.2, g = ctx.createLinearGradient(-half * 1.5, 0, half * 1.5, 0);
  g.addColorStop(0, 'rgba(255,226,140,0)'); g.addColorStop(0.25, '#ffe9a8'); g.addColorStop(0.5, '#fffbea'); g.addColorStop(0.75, '#ffe9a8'); g.addColorStop(1, 'rgba(255,226,140,0)');
  ctx.fillStyle = g; ctx.beginPath(); for (const q of [1, -1]) for (let k = 0; k <= 12; k++) { const y = top - tip * 0.5 + ((base - top + tip * 0.5) * (q > 0 ? k : 12 - k)) / 12; ctx.lineTo(q * half * 1.5 * taper(y), y); } ctx.closePath(); ctx.fill();
  ctx.lineCap = 'round';
  for (let y = base - ((t * 430) % 150); y > top + tip; y -= 150) {
    ctx.beginPath(); ctx.moveTo(-w * 0.3, y + 26); ctx.quadraticCurveTo(0, y - 34, w * 0.3, y + 26); ctx.strokeStyle = 'rgba(255,248,214,0.8)'; ctx.lineWidth = 5; ctx.stroke();
    for (const q of [-1, 1]) { ctx.beginPath(); ctx.arc(q * w * 0.36, y + 40, 4.5, 0, TAU); ctx.fillStyle = 'rgba(255,240,190,0.85)'; ctx.fill(); }
  }
  ctx.restore();
  embers(fr, ctx, x, t, { w, y0: top, y1: base, seed });
  fr.emissive((c) => {
    const e = c.createLinearGradient(x - w * 1.3, 0, x + w * 1.3, 0);
    e.addColorStop(0, 'rgba(255,120,30,0)'); e.addColorStop(0.5, `rgba(255,205,120,${0.55 * glow})`); e.addColorStop(1, 'rgba(255,120,30,0)');
    c.fillStyle = e; c.fillRect(x - w * 1.3, top, w * 2.6, base - top);
  });
  if (name) fr.appear(ctx, 'shiva', x, Math.max(top + 200, 700), w);
}

/** Sparks thrown off a fire, carried up and aside. */
function embers(fr, ctx, x, t, { w, y0, y1, seed, n = 46 }) {
  const r = prng(seed), tall = Math.max(200, y1 - y0);
  for (let i = 0; i < n; i++) {
    const side = r() < 0.5 ? -1 : 1, sp = 120 + r() * 240, ph = r() * tall, out = r(), q = ((t * sp + ph) % tall) / tall, s = 2 + r() * 3.5;
    const px = x + side * w * (0.5 + out * 1.6 * q) + Math.sin(t * 2 + i) * 14, py = y1 - q * tall, a = Math.sin(Math.min(1, q * 1.3) * Math.PI);
    if (py < y0 || a <= 0.02) continue;
    ctx.fillStyle = rgba('#ffd98a', a); ctx.beginPath(); ctx.arc(px, py, s, 0, TAU); ctx.fill();
    glowDisc(fr, ctx, px, py, s * 5, '#ffb04a', a * 0.6);
  }
}

/**
 * The fire parted: a round of white light inside a ring of flames (the prabhavali of the temple bronzes),
 * where the god stands in the middle of his column. open: 0 shut, 1 wide. rx, ry: its half width and height.
 */
export function fireDoor(fr, ctx, x, y, t, { open = 1, rx = 330, ry = 620, seed = 5, rays = 1 } = {}) {
  if (open <= 0.001) return;
  const a = rx * open, b = ry * (0.35 + 0.65 * open), n = 44;
  if (rays > 0) godRays(fr, ctx, x, y, { angle: 0, spread: TAU, n: 18, len: 1500, color: '#fff0cc', alpha: 0.13 * open * rays, t, seed: seed + 3 });
  ctx.save(); ctx.translate(x, y);
  FIRE.forEach((f, i) => {
    const long = (120 - i * 24) * (0.5 + 0.5 * open);
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const P = (u, d) => { const q = (u / n) * TAU - Math.PI / 2; return [Math.cos(q) * (a + d), Math.sin(q) * (b + d)]; };
      const L = long * (0.7 + 0.5 * rnd(seed, i, k)) * (1 + 0.22 * drift(seed + k * 3 + i, t, 1.7)), lean = 0.45 * (k < n / 2 ? -1 : 1); // the tongues of both sides lean up
      if (!k) ctx.moveTo(...P(0, 0));
      ctx.quadraticCurveTo(...P(k + 0.1, L * 0.7), ...P(k + 0.5 + lean, L));
      ctx.quadraticCurveTo(...P(k + 0.85, L * 0.45), ...P(k + 1, 0));
    }
    ctx.closePath(); ctx.fillStyle = f.color; ctx.fill();
    if (i < 2) { ctx.strokeStyle = rgba(INK, i ? 0.35 : 0.8); ctx.lineWidth = i ? 2 : 4; ctx.stroke(); }
  });
  ctx.beginPath(); ctx.ellipse(0, 0, a, b, 0, 0, TAU);
  ctx.save(); ctx.scale(a / b, 1);
  const g = ctx.createRadialGradient(0, -b * 0.1, 0, 0, 0, b);
  g.addColorStop(0, '#f2f7ff'); g.addColorStop(0.45, '#b9d3ee'); g.addColorStop(0.8, '#5f86bd'); g.addColorStop(1, '#33508c');
  ctx.fillStyle = g; ctx.restore(); ctx.fill();
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = rgba(INK, 0.7); ctx.lineWidth = 2; ctx.stroke();
  for (let k = 0; k < 60; k++) { const q = (k / 60) * TAU; ctx.beginPath(); ctx.arc(Math.cos(q) * (a - 24), Math.sin(q) * (b - 24), 4.4, 0, TAU); ctx.fillStyle = 'rgba(255,246,214,0.8)'; ctx.fill(); }
  ctx.restore();
  glowDisc(fr, ctx, x, y, b * 1.15, '#dcebff', 0.32 * open);
}

/**
 * The Ketaki (screw-pine, Pandanus) flower: a sheaf of long, narrow, cream-gold spathes, curved
 * like a fan round a pollen spike. s is its height. It is the flower that lied, and says so.
 */
export function ketakiFlower(fr, ctx, s, t, { seed = 3, glow = 0.5, wilt = 0, name = true, opts = {} } = {}) {
  const sway = drift(seed, t, 0.8) * 0.06;
  ctx.save();
  ctx.rotate(sway);
  // the stalk
  line(ctx, [[0, 0], [0, s * 0.2]], opts.mono || '#6a7a3a', s * 0.05, opts);
  // the spathes, outer to inner, each a long tapering leaf curling outward at the tip
  const n = 7;
  for (let k = 0; k < n; k++) {
    const a = (k - (n - 1) / 2) * (0.2 + wilt * 0.08);
    const len = s * (0.95 - Math.abs(k - (n - 1) / 2) * 0.08);
    const col = k % 2 ? '#f3e7b6' : '#fbf3d2';
    ctx.save();
    ctx.rotate(a + wilt * 0.3 * Math.sign(a || 1));
    curve(ctx, [[-s * 0.05, 0], [-s * 0.08, -len * 0.5], [-s * 0.02, -len * 0.92], [s * 0.04, -len], [s * 0.05, -len * 0.5], [s * 0.05, 0]], true, 0.4);
    paint(ctx, col, opts, { width: Math.max(1.4, s * 0.012) });
    if (!opts.mono) line(ctx, [[0, -s * 0.05], [0, -len * 0.85]], rgba('#c8a040', 0.6), Math.max(1, s * 0.008), opts);
    ctx.restore();
  }
  // the golden pollen spike at its heart
  if (!opts.mono) {
    ctx.beginPath(); ctx.ellipse(0, -s * 0.3, s * 0.035, s * 0.22, 0, 0, TAU);
    paint(ctx, '#e8b830', opts, { width: Math.max(1, s * 0.01) });
    dots(ctx, [[0, -s * 0.45], [0, -s * 0.15]], s * 0.05, Math.max(1, s * 0.012), '#fff1a8', opts);
  }
  ctx.restore();
  if (glow > 0 && !opts.mono) glowDisc(fr, ctx, 0, -s * 0.5, s * 0.9, '#fff0c0', glow * 0.5);
  if (name) fr.appear(ctx, 'ketaki', 0, -s * 0.5, s * 0.6);
}
