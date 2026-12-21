// Open country: fields of herbs under the moon, green or wilting.
import { W, H } from '../core/frame.mjs';
import { clamp, prng, drift, rgba, tint, shade, TAU } from '../core/math.mjs';
import { moonPhase, starfield } from '../props/celestial.mjs';
import { hang, gradient } from '../props/sky.mjs';
import { paint } from '../rig/paint.mjs';
import { sky } from './common.mjs';

/** Fields under a fading moon: rows of herbs that wilt from green to straw as `wilt` grows. */
export function fields(fr, t, { wilt = 0, moon = 0.12, crops = true } = {}) {
  const { ctx } = fr;
  sky(ctx, '#0b0d1a', tint('#1e2a44', '#3a3020', wilt), tint('#3a4a3a', '#5a4a2a', wilt), 1200);
  starfield(fr, ctx, t, 17, { n: 80, y1: 900, alpha: 0.7 });
  hang(ctx, 760, 420, 480, t, 6, (c) => moonPhase(fr, c, 0, 0, 90, moon, { glow: 0.5 }), { swing: 1 });
  // hills as layered cut-outs
  for (const [y, col, amp] of [[1080, '#1f2a28', 60], [1160, '#2a3020', 40]]) {
    ctx.beginPath(); ctx.moveTo(-100, H);
    for (let x = -100; x <= W + 100; x += 60) ctx.lineTo(x, y - Math.sin(x * 0.006 + y) * amp);
    ctx.lineTo(W + 100, H); ctx.closePath();
    paint(ctx, tint(col, '#4a3a22', wilt * 0.7), {}, { width: 2.4 });
  }
  // the earth, cracking as it dries
  ctx.fillStyle = gradient(ctx, 0, 1200, 0, H, [[0, tint('#3a3a22', '#7a5a32', wilt)], [1, tint('#1e1a10', '#3a2614', wilt)]]);
  ctx.fillRect(-200, 1200, W + 400, H);
  if (wilt > 0.3) {
    const r = prng(41);
    ctx.strokeStyle = rgba('#1a0e06', (wilt - 0.3) * 0.9); ctx.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      let x = r() * W, y = 1300 + r() * 600;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 90; y += r() * 40; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
  if (crops) {
    const r = prng(9);
    for (let row = 0; row < 5; row++) {
      const y = 1300 + row * 120, s = 0.6 + row * 0.22;
      for (let i = 0; i < 9; i++) {
        const x = (i + 0.5) * (W / 9) + (r() - 0.5) * 40;
        herb(ctx, x, y, 90 * s, wilt, t, row * 10 + i);
      }
    }
  }
}

/** One herb: a stem and leaves, upright and green, or bent and straw-coloured as `wilt` grows. */
export function herb(ctx, x, y, h, wilt, t, seed) {
  const bend = wilt * 1.3 + drift(seed, t, 0.4) * 0.05;
  const col = tint('#4f8a3a', '#a08a4a', clamp(wilt * 1.2));
  ctx.save();
  ctx.translate(x, y);
  const tipX = Math.sin(bend) * h * 0.8, tipY = -Math.cos(bend) * h;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0, -h * 0.6, tipX, tipY);
  ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = 3; ctx.stroke();
  for (let k = 1; k <= 3; k++) {
    const u = k / 4, lx = tipX * u * u, ly = -h * u;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(s * (0.9 - 0.3 * k / 3) + bend * 1.2);
      ctx.beginPath(); ctx.ellipse(0, -h * 0.11, h * 0.05, h * 0.12, 0, 0, TAU);
      paint(ctx, col, {}, { width: 1.6 });
      ctx.restore();
    }
  }
  ctx.restore();
}
