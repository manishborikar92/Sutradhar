// The column of fire (jyotirstambha) Shiva became between Brahma and Vishnu, and the Ketaki
// flower that fell from its middle (Shiva Purana, Vidyeshvara Samhita 7-8).
import { paint, curve, line, dots, INK } from '../rig/paint.mjs';
import { flame } from './lamps.mjs';
import { glowDisc } from './sky.mjs';
import { godRays } from './atmosphere.mjs';
import { prng, drift, rgba, shade, TAU } from '../core/math.mjs';

/**
 * A column of fire with no end: it runs from y0 to y1 (past the frame both ways), a white-gold
 * core inside banded flames that climb its sides, sparks flying off it, and a glow that lights the
 * stage. `rise` 0..1 grows it up out of the ground (y1 to y0); `open` 0..1 parts the core in a
 * mandorla where Shiva steps out. The column is Shiva, and says so to the continuity check.
 */
export function fireColumn(fr, ctx, x, t, { w = 150, y0 = -2400, y1 = 4400, rise = 1, open = 0, glow = 1, seed = 7, name = true } = {}) {
  const top = y1 - (y1 - y0) * rise;
  if (rise <= 0.001) return;
  const r = prng(seed);
  // the glow it throws on everything round it
  glowDisc(fr, ctx, x, Math.max(top, 960), 900, '#ff9a3a', 0.55 * glow);
  ctx.save();
  // the outer flames: tongues licking up both sides, drawn as stacked lamp flames
  for (let y = y1; y > top; y -= 46) {
    for (const s of [-1, 1]) {
      const k = (y * 0.013 + seed) % 1;
      ctx.save();
      ctx.translate(x + s * (w * 0.46 + drift(seed + y, t, 1.6) * 10), y);
      ctx.rotate(s * (0.22 + 0.12 * Math.sin(t * 3 + y * 0.05)));
      flame(ctx, 70 + 30 * k, t * 1.6, seed + y + s, {}, ['#c8401c', '#ff8a2a', '#ffd25a']);
      ctx.restore();
    }
  }
  // the body: banded fire from red at the rim to white at the heart
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#c8401c'); g.addColorStop(0.22, '#ff8a2a'); g.addColorStop(0.42, '#ffe2a0');
  g.addColorStop(0.5, '#ffeec0'); g.addColorStop(0.58, '#ffe2a0'); g.addColorStop(0.78, '#ff8a2a'); g.addColorStop(1, '#c8401c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x - w / 2, top, w, y1 - top, [w / 2, w / 2, 0, 0]); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
  // rising bands of heat, painted as the reference cut-outs paint fire: wavy gold lines
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba('#fff4c8', 0.55); ctx.lineWidth = 4;
  const scroll = (t * 220) % 120;
  for (let y = y1 + 120 - scroll; y > top - 120; y -= 120) {
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const xx = x - w / 2 + (k / 10) * w;
      const yy = y - Math.sin((k / 10) * Math.PI) * 30 + Math.sin(k * 1.7 + t * 4) * 6;
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // the core parting: a mandorla of white light where the god comes out
  if (open > 0) {
    const cy = 900, rh = 520 * open, rw = Math.max(20, w * 0.48 + 180 * open);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, cy, rw, rh, 0, 0, TAU);
    const m = ctx.createRadialGradient(x, cy, 0, x, cy, Math.max(rw, rh));
    m.addColorStop(0, 'rgba(236,246,255,0.92)'); m.addColorStop(0.55, 'rgba(170,205,240,0.7)'); m.addColorStop(1, 'rgba(90,130,190,0.45)');
    ctx.fillStyle = m; ctx.fill();
    ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = 6; ctx.stroke();
    ctx.restore();
    godRays(fr, ctx, x, cy, { angle: 0, spread: TAU, n: 16, len: 1400, color: '#e6f2ff', alpha: 0.16 * open, t, seed: seed + 3 });
  }
  // sparks thrown off the fire
  for (let i = 0; i < 40; i++) {
    const sx = x + (r() - 0.5) * w * 2.2, sp = 80 + r() * 160, ph = r() * 1000;
    const sy = y1 - ((t * sp + ph) % (y1 - Math.max(top, -200)));
    if (sy < top) continue;
    const a = 0.5 + 0.5 * Math.sin(t * 6 + ph);
    fr.emissive((c) => { c.fillStyle = rgba('#ffd25a', a); c.beginPath(); c.arc(sx + Math.sin(t * 2 + ph) * 20, sy, 4, 0, TAU); c.fill(); });
    ctx.fillStyle = rgba('#fff0b0', a); ctx.beginPath(); ctx.arc(sx + Math.sin(t * 2 + ph) * 20, sy, 2.4, 0, TAU); ctx.fill();
  }
  fr.emissive((c) => {
    const e = c.createLinearGradient(x - w * 1.4, 0, x + w * 1.4, 0);
    e.addColorStop(0, 'rgba(255,140,40,0)'); e.addColorStop(0.5, `rgba(255,210,140,${0.6 * glow})`); e.addColorStop(1, 'rgba(255,140,40,0)');
    c.fillStyle = e; c.fillRect(x - w * 1.4, top, w * 2.8, y1 - top);
  });
  ctx.restore();
  if (name) fr.appear(ctx, 'shiva', x, Math.max(top + 200, 700), w);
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
