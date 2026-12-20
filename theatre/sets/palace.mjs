// Royal interiors: a palace of arches under the night sky, and a king's court with its throne.
import { W } from '../core/frame.mjs';
import { rgba, tint } from '../core/math.mjs';
import { paperStar, starfield } from '../props/celestial.mjs';
import { flame } from '../props/lamps.mjs';
import { hang, glowDisc } from '../props/sky.mjs';
import { paint, dots } from '../rig/paint.mjs';
import { sky, boards } from './common.mjs';
import { pelmet } from '../stage/curtain.mjs';
import { layer, garland } from '../stage/plate.mjs';

/** The palace of the night sky: scalloped arches and pillars, lamps, a starry floor. */
export function palace(fr, t, { lit = 1, warm = '#e8b04a' } = {}) {
  const { ctx } = fr;
  sky(ctx, '#0a0f2a', '#1a2458', '#2a2340');
  starfield(fr, ctx, t, 5, { n: 90, y1: 700 });
  // the arches: dark indigo cut-outs edged in gold
  const n = 3, aw = W / n;
  for (let i = 0; i < n; i++) {
    const x = i * aw;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 380, aw, 1150);
    ctx.moveTo(x + aw * 0.14, 1530);
    ctx.lineTo(x + aw * 0.14, 820);
    for (let k = 0; k <= 6; k++) {
      const a = Math.PI + (k / 6) * Math.PI;
      const r = aw * 0.36;
      ctx.lineTo(x + aw / 2 + Math.cos(a) * r, 820 + Math.sin(a) * r * 1.2 - (k % 2 ? 0 : 14));
    }
    ctx.lineTo(x + aw * 0.86, 1530);
    ctx.closePath();
    ctx.fillStyle = '#1b1838';
    ctx.fill('evenodd');
    ctx.strokeStyle = rgba(warm, 0.85); ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    // a hanging lamp in each arch
    hang(ctx, x + aw / 2, 640, 300, t, 20 + i, (c) => {
      c.beginPath(); c.moveTo(-18, 0); c.lineTo(18, 0); c.lineTo(10, 26); c.lineTo(-10, 26); c.closePath();
      paint(c, '#a8731c', {}, { width: 2 });
      flame(c, 0.7, t, 30 + i);
    }, { swing: 2 });
    glowDisc(fr, ctx, x + aw / 2, 650, 120, '#ffc86a', 0.35 * lit);
  }
  // the cornice
  ctx.fillStyle = '#26204a'; ctx.fillRect(-40, 330, W + 80, 70);
  dots(ctx, [[0, 365], [W, 365]], 24, 4, rgba(warm, 0.9), {});
  boards(ctx, 1530, { color: '#251d3a' });
  // stars set in the floor
  for (let i = 0; i < 9; i++) paperStar(fr, ctx, 80 + i * 115, 1700 + (i % 2) * 40, 10, 0.5 * lit);
  layer(fr, 1.1, (c) => garland(c, t, { y: 320, sag: 80, swags: 3, seed: 4 }));
}

/** Daksha's court: red drapes, a throne on a dais, lamps on stands. */
export function court(fr, t, { anger = 0 } = {}) {
  const { ctx } = fr;
  sky(ctx, tint('#3a1410', '#5a0a08', anger), tint('#6a2a1a', '#8a1a10', anger), '#2a140c');
  // hanging red drapes in swags
  for (let k = 0; k < 5; k++) {
    const x = k * (W / 4);
    ctx.beginPath(); ctx.moveTo(x - 140, 250); ctx.quadraticCurveTo(x, 420, x + 140, 250);
    ctx.lineTo(x + 140, 200); ctx.lineTo(x - 140, 200); ctx.closePath();
    paint(ctx, '#8f1f22', {}, { width: 3 });
  }
  pelmet(ctx, {}, 60, 150);
  // the dais and the throne
  ctx.beginPath(); ctx.roundRect(260, 1380, 560, 120, 10); paint(ctx, '#6a3a1a', {}, { width: 3 });
  dots(ctx, [[280, 1440], [800, 1440]], 30, 4, '#e2b13a', {});
  ctx.beginPath(); ctx.moveTo(380, 1380); ctx.lineTo(380, 900); ctx.quadraticCurveTo(540, 760, 700, 900); ctx.lineTo(700, 1380); ctx.closePath();
  paint(ctx, '#a8731c', {}, { width: 3.4 });
  ctx.beginPath(); ctx.moveTo(410, 1360); ctx.lineTo(410, 930); ctx.quadraticCurveTo(540, 820, 670, 930); ctx.lineTo(670, 1360); ctx.closePath();
  paint(ctx, '#7d1a1c', {}, { width: 2.4 });
  dots(ctx, [[540, 860], [540, 860]], 10, 9, '#f3d27a', {});
  for (const x of [150, 930]) {
    ctx.beginPath(); ctx.roundRect(x - 10, 1100, 20, 400, 6); paint(ctx, '#a8731c', {}, { width: 2.4 });
    ctx.save(); ctx.translate(x, 1090); flame(ctx, 1.1, t, x); ctx.restore();
    glowDisc(fr, ctx, x, 1060, 160, '#ff9a3a', 0.5);
  }
  boards(ctx, 1500, { color: '#3a1e12' });
  if (anger > 0) glowDisc(fr, ctx, 540, 900, 700, '#ff3a1a', 0.35 * anger);
  layer(fr, 1.1, (c) => garland(c, t, { y: 300, sag: 90, swags: 3, seed: 6 }));
}
