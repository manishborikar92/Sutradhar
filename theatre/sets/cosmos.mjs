// Places beyond the earth, for the tales of the gods before the worlds were settled: the field of
// the sky where Brahma and Vishnu fought, the depths under the earth, the heights above the clouds,
// and the lamp-lit sanctum where Shiva is worshipped as the linga.
import { W, H } from '../core/frame.mjs';
import { hang, cloud, cloudBank, glowDisc, motes } from '../props/sky.mjs';
import { starfield } from '../props/celestial.mjs';
import { diya } from '../props/lamps.mjs';
import { shoreLinga } from './shore.mjs';
import { INK, paint, line, dots, curve } from '../rig/paint.mjs';
import { prng, drift, rgba, shade, clamp, TAU } from '../core/math.mjs';
import { sky, dress } from './common.mjs';

/**
 * The field of the sky where Brahma and Vishnu fought: a deep violet heaven before any world,
 * paper stars and clouds on threads, and a floor of painted clouds at `floor`. `fire` 0..1 warms
 * the whole sky once the column of fire stands in it; `wrath` reddens it.
 */
export function cosmos(fr, t, { floor = 1600, fire = 0, wrath = 0, stars = 1 } = {}) {
  const { ctx } = fr;
  const top = wrath > 0 ? '#1a0610' : '#0a0618';
  const mid = fire > 0 ? '#3a1a2a' : wrath > 0 ? '#3a0e18' : '#1e1640';
  sky(ctx, top, mid, fire > 0 ? '#6a2a1a' : '#2e2450', floor + 100);
  starfield(fr, ctx, t, 17, { n: 150, y1: floor, alpha: stars * (1 - 0.5 * fire) });
  hang(ctx, 200, 640, 640, t, 3, (c) => cloud(c, 240, {}, '#4a3a6a'), { swing: 1.4 });
  hang(ctx, 880, 820, 820, t, 9, (c) => cloud(c, 200, {}, '#43355e'), { swing: 1.2 });
  if (fire > 0) glowDisc(fr, ctx, W / 2, 900, 1100, '#ff8a3a', 0.25 * fire);
  const bank = fire > 0 ? '#6a4a5a' : '#4c4270';
  cloudBank(ctx, t, floor - 60, { color: shade(bank, -0.08), haze: fire > 0 ? '#c08a6a' : '#8a7aa8', rows: 4, mound: 170 });
  motes(ctx, fr, t, 19, { n: 30, color: fire > 0 ? '#ffc070' : '#d8d0ff', size: 2.4 });
  dress(fr, t, { top: true });
}

/**
 * Under the earth, where the boar dug for the column's root: bands of soil, rock and root that
 * slide upward as `depth` grows (the boar going down), darker the deeper it goes.
 */
export function depths(fr, t, { depth = 0 } = {}) {
  const { ctx } = fr;
  const dark = clamp(depth / 6);
  sky(ctx, shade('#3a2a1c', -0.3 * dark), shade('#2a1e16', -0.3 * dark), '#120c08', H);
  const band = 260;
  const off = (depth * band * 2) % band;
  const r = prng(41);
  const cols = ['#5a4028', '#4a3422', '#6a4a2e', '#3e2c1e', '#5e4632'];
  for (let i = -1; i < H / band + 2; i++) {
    const y = i * band - off;
    const k = (i + Math.floor(depth * 2)) % cols.length;
    ctx.beginPath();
    ctx.moveTo(-200, y);
    for (let x = -200; x <= W + 200; x += 80) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 22);
    ctx.lineTo(W + 200, y + band + 30); ctx.lineTo(-200, y + band + 30); ctx.closePath();
    paint(ctx, shade(cols[(k + cols.length) % cols.length], -0.35 * dark), {}, { width: 3 });
    // stones and roots in each band
    for (let s = 0; s < 6; s++) {
      const sx = (r() * (W + 200)) - 100, sy = y + 40 + r() * (band - 60);
      ctx.beginPath(); ctx.ellipse(sx, sy, 20 + r() * 26, 12 + r() * 14, r() * 3, 0, TAU);
      paint(ctx, shade('#8a7a66', -0.4 * dark), {}, { width: 2 });
    }
    if (dark < 0.6) line(ctx, [[r() * W, y], [r() * W, y + band * 0.7]], shade('#3a2a16', 0.1), 4, {});
  }
}

/**
 * Above the clouds, where the swan flew for the column's top: clouds rushing down past it as
 * `height` grows, the sky turning from dusk to the deep of space.
 */
export function heights(fr, t, { height = 0 } = {}) {
  const { ctx } = fr;
  const k = clamp(height / 6);
  sky(ctx, shade('#0a0820', -0.2 * k), shade('#2a2a5a', -0.4 * k), shade('#4a4070', -0.5 * k), H);
  starfield(fr, ctx, t, 23, { n: 120 + Math.round(100 * k), alpha: 0.5 + 0.5 * k });
  const r = prng(53);
  for (let i = 0; i < 10; i++) {
    const x = r() * (W + 300) - 150, sp = 0.6 + r() * 0.8;
    const y = ((r() * 2400 + height * 900 * sp) % 2600) - 400;
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 1 - 0.6 * k;
    cloud(ctx, 220 + r() * 180, {}, '#56507a');
    ctx.restore();
  }
}

/**
 * The sanctum: a dark stone shrine lit by lamps, the linga on its pedestal (Shiva), flowers
 * falling on it, and above it a cloth canopy (vitana) from which Ketaki flowers may hang. `hang`
 * draws what hangs from the canopy, `fall` 0..1 lets flowers fall on the linga.
 */
export function shrine(fr, t, { canopy = 1, fall = 0, glow = 0, hang: hangFn = null, floor = 1500 } = {}) {
  const { ctx } = fr;
  sky(ctx, '#140c08', '#2a1a10', '#3a2416', H);
  // the sanctum's back wall in depth: a deep arched niche behind the linga, its edge lamp-lit
  ctx.beginPath(); ctx.moveTo(330, floor); ctx.lineTo(330, 760); ctx.quadraticCurveTo(330, 470, 540, 430); ctx.quadraticCurveTo(750, 470, 750, 760); ctx.lineTo(750, floor); ctx.closePath();
  paint(ctx, '#1e130c', {}, { width: 3 });
  ctx.strokeStyle = rgba('#e2b13a', 0.5); ctx.lineWidth = 6; ctx.stroke();
  // chains of small lamps hanging from the roof
  for (const [x, len] of [[90, 380], [990, 420]]) {
    hang(ctx, x, 0, len, t, x, (c) => {
      c.beginPath(); c.ellipse(0, 0, 26, 12, 0, 0, Math.PI); c.closePath(); paint(c, '#c9902e', {}, { width: 2 });
    }, { swing: 1 });
    diya(fr, ctx, x, len + 4, 18, t, x * 3);
  }
  // the stone walls: carved pilasters at the back, never framing the sides
  for (const x of [180, 900]) {
    ctx.beginPath(); ctx.rect(x - 60, 200, 120, floor - 200); paint(ctx, '#3e2e22', {}, { width: 3 });
    for (let y = 260; y < floor; y += 140) { ctx.beginPath(); ctx.rect(x - 70, y, 140, 22); paint(ctx, '#5a4230', {}, { width: 2 }); }
  }
  // the floor
  ctx.fillStyle = '#2a1c12'; ctx.fillRect(-400, floor, W + 800, H);
  line(ctx, [[-400, floor], [W + 400, floor]], INK, 3, {});
  // lamps in niches round the linga
  for (const [x, y] of [[180, 900], [900, 900], [180, 1240], [900, 1240]]) diya(fr, ctx, x, y, 26, t, x + y);
  // the canopy over the linga: a red and gold cloth with a fringe, hung on four cords
  if (canopy > 0) {
    ctx.save(); ctx.globalAlpha = canopy;
    for (const x of [300, 780]) line(ctx, [[x, 0], [x, 560]], '#c9a25a', 4, {});
    const sag = 30 + Math.sin(t * 0.7) * 4;
    ctx.beginPath(); ctx.moveTo(270, 520); ctx.quadraticCurveTo(540, 520 + sag, 810, 520);
    ctx.lineTo(810, 600); ctx.quadraticCurveTo(540, 600 + sag, 270, 600); ctx.closePath();
    paint(ctx, '#a8281e', {}, { width: 3 });
    dots(ctx, [[290, 560 + sag * 0.3], [790, 560 + sag * 0.3]], 26, 4, '#e2b13a', {});
    for (let x = 280; x <= 800; x += 24) line(ctx, [[x, 598 + Math.sin(((x - 270) / 540) * Math.PI) * sag], [x, 626 + Math.sin(((x - 270) / 540) * Math.PI) * sag]], '#e2b13a', 3, {});
    if (hangFn) hangFn(ctx, 600 + sag);
    ctx.restore();
  }
  shoreLinga(fr, ctx, 540, floor - 20, 1.6, glow, t);
  // flowers falling on the linga: marigold, hibiscus and bilva leaves, never a Ketaki
  if (fall > 0) {
    const r = prng(61);
    for (let i = 0; i < 26; i++) {
      const x = 400 + r() * 280, sp = 120 + r() * 120, ph = r() * 10;
      const y = 640 + ((t * sp + ph * 100) % 700);
      ctx.save(); ctx.translate(x + Math.sin(t * 2 + ph) * 18, y); ctx.rotate(t * 2 + ph); ctx.globalAlpha = fall;
      const kind = i % 3;
      if (kind === 2) { curve(ctx, [[0, -10], [7, 0], [0, 10], [-7, 0]], true, 0.4); paint(ctx, '#4a7a3a', {}, { width: 1.4 }); }
      else { ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); paint(ctx, kind ? '#e0662a' : '#c8202a', {}, { width: 1.4 }); }
      ctx.restore();
    }
  }
}
