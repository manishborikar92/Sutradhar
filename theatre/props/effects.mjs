// Story effects drawn as light and paint: glowing letters, a curse's bolt, a wasting smoke,
// mantra syllables rising, a turning mandala of petals, a god's attributes.
import { clamp, lerp, prng, rgba, TAU, envelope } from '../core/math.mjs';
import { glowDisc } from './sky.mjs';
import { INK, paint, poly } from '../rig/paint.mjs';

export function glowText(fr, ctx, text, x, y, size, { color = '#ffd98a', alpha = 1, font = 'Tiro Devanagari Hindi' } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${size}px "${font}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = size * 0.08; ctx.strokeStyle = rgba('#2a1406', 0.9); ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  fr.emissive((c) => { c.save(); c.globalAlpha *= 0.9; c.font = ctx.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, x, y); c.restore(); });
  ctx.restore();
}

/** A curling dark smoke around a point: the wasting sickness. */
export function sickness(fr, ctx, x, y, r, amt, t) {
  if (amt <= 0) return;
  ctx.save();
  for (let k = 0; k < 7; k++) {
    const a = t * 0.6 + k * TAU / 7;
    const rr = r * (0.9 + 0.15 * Math.sin(t * 1.3 + k));
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rr * 0.3, y + Math.sin(a) * rr * 0.3, rr * (0.55 + 0.1 * Math.sin(t + k)), a, a + 2.2);
    ctx.strokeStyle = rgba('#1a1420', 0.5 * amt);
    ctx.lineWidth = 14 + 6 * Math.sin(t * 2 + k);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/** The curse: a red-gold bolt from a pointing hand to its mark. */
export function bolt(fr, ctx, a, b, t, k) {
  if (k <= 0) return;
  const r = prng(Math.floor(t * 12));
  const pts = [a];
  const n = 9;
  for (let i = 1; i < n; i++) {
    const u = i / n;
    pts.push([lerp(a[0], b[0], u) + (r() - 0.5) * 60, lerp(a[1], b[1], u) + (r() - 0.5) * 60]);
  }
  pts.push(b);
  const m = Math.max(2, Math.round(pts.length * clamp(k)));
  const draw = (c, w, col) => { c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < m; i++) c.lineTo(...pts[i]); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
  draw(ctx, 10, '#ffd27a');
  draw(ctx, 4, '#fff6dc');
  fr.emissive((c) => draw(c, 26, '#ff5a2a'));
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

/** A wheel of gold and red petals that turns slowly behind a god (the references' divine halo). */
export function mandala(fr, ctx, x, y, r, t, { alpha = 1 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= alpha;
  glowDisc(fr, ctx, 0, 0, r * 1.3, '#ffd9a0', 0.35);
  for (const [rr, n, col, spin] of [[r, 24, '#c8452e', 0.04], [r * 0.82, 18, '#e2b13a', -0.06], [r * 0.6, 12, '#f2d38a', 0.08]]) {
    ctx.save(); ctx.rotate(t * spin);
    for (let k = 0; k < n; k++) {
      ctx.save(); ctx.rotate((k / n) * TAU);
      ctx.beginPath(); ctx.moveTo(0, -rr * 0.55); ctx.quadraticCurveTo(rr * 0.12, -rr * 0.8, 0, -rr); ctx.quadraticCurveTo(-rr * 0.12, -rr * 0.8, 0, -rr * 0.55);
      paint(ctx, col, {}, { width: 2 });
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, TAU); ctx.strokeStyle = rgba('#f3d27a', 0.7); ctx.lineWidth = 4; ctx.setLineDash([3, 9]); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}

/** The light of the crescent in Shiva's jata (the rig draws the jata and the crescent itself). */
export function crescentGlow(fr, ctx, rig, p, crescent = 0) {
  if (crescent <= 0 || !fr.emissive) return;
  const [x, y] = rig.point(p, 'crown', [26, -148]);
  glowDisc(fr, ctx, x, y, 90 * p.root.scale, '#eaf2ff', 0.6 * crescent);
}

/** Shiva's trident in his back hand. */
export function trident(ctx, rig, p) {
  const [x, y] = rig.point(p, 'handB', [0, 20]);
  const s = p.root.scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath(); ctx.roundRect(-5, -420, 10, 620, 4); paint(ctx, '#8a6a3a', {}, { width: 2.4 });
  ctx.beginPath();
  ctx.moveTo(0, -420); ctx.lineTo(0, -520);
  ctx.moveTo(-40, -440); ctx.quadraticCurveTo(-46, -480, -30, -510);
  ctx.moveTo(40, -440); ctx.quadraticCurveTo(46, -480, 30, -510);
  ctx.moveTo(-40, -440); ctx.lineTo(40, -440);
  ctx.strokeStyle = '#c9c4b8'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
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
