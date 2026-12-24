// Story effects drawn as light and paint: glowing letters, mantra syllables rising, chips flying
// from a blow.
import { prng, rgba, envelope } from '../core/math.mjs';
import { paint, poly } from '../rig/paint.mjs';

export function glowText(fr, ctx, text, x, y, size, { color = '#ffd98a', alpha = 1, font = 'Tiro Devanagari Hindi' } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${size}px "${font}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = size * 0.08; ctx.strokeStyle = rgba('#2a1406', 0.9); ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  fr.emissive((c) => { c.save(); c.globalAlpha *= 0.9; c.font = ctx.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, x, y); c.restore(); });
  ctx.restore();
}

/** Mantra syllables rising and fading as light. */
export function mantra(fr, ctx, x, y, t, t0, { amt = 1 } = {}) {
  const sy = ['ॐ', 'त्र्य', 'म्ब', 'कं', 'य', 'जा', 'म', 'हे'];
  for (let i = 0; i < 10; i++) {
    const age = ((t - t0) * 0.55 + i * 0.37) % 3.2;
    const a = envelope(age, 0, 3.2, 0.5, 1.2) * amt;
    const xx = x + Math.sin(i * 2.3 + t * 0.5) * 120;
    glowText(fr, ctx, sy[i % sy.length], xx, y - age * 160, 54, { color: '#ffe2a0', alpha: a });
  }
}

/** Something hard bursting on something harder: chips fly back and fall to the ground, with a puff of dust.
 * q: seconds since it struck; m: the way it came (1 from the left); colors: the chips'. */
export function shatter(c, q, [x, y], ground, r, { m = 1, colors = ['#8b8577', '#5f5a50'], n = 16, seed = 5, long = 1 } = {}) {
  if (q < 0) return;
  const rnd = prng(seed), dust = 1 - q / 0.9;
  if (dust > 0) { const g = c.createRadialGradient(x, y, 0, x, y, r * (1.2 + q * 2)); g.addColorStop(0, `rgba(226,206,170,${0.45 * dust})`); g.addColorStop(1, 'rgba(226,206,170,0)'); c.fillStyle = g; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); }
  for (let k = 0; k < n; k++) {
    const vx = (-m * (0.6 + rnd() * 3.4) + (rnd() - 0.5) * 2) * r, vy = -(1 + rnd() * 5) * r, g = 17 * r, y1 = ground + rnd() * r * 0.6, w = (rnd() - 0.5) * 14, s = r * (0.14 + rnd() * 0.24);
    const land = (-vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, y1 - y))) / g, z = Math.min(q, land);
    c.save(); c.translate(x + vx * z, y + vy * z + 0.5 * g * z * z); c.rotate(q < land ? w * z : w * 0.1);
    poly(c, [[-s * long, -s * 0.5], [s * 0.2, -s * 0.8], [s * long, s * 0.1], [s * 0.1, s * 0.7]]); paint(c, colors[k % colors.length], {}, { width: 2 }); c.restore();
  }
}
