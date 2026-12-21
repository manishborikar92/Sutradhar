// The sea shore at Prabhasa: the western sea, the Sarasvati's mouth, a shore linga, and the
// temple of Somnath on its sea wall.
import { W, H } from '../core/frame.mjs';
import { drift, rgba, tint, TAU } from '../core/math.mjs';
import { moonPhase, starfield } from '../props/celestial.mjs';
import { flame } from '../props/lamps.mjs';
import { hang, glowDisc } from '../props/sky.mjs';
import { nagaraTemple, baanStambh } from '../props/temple.mjs';
import { lake } from '../props/water.mjs';
import { godRays } from '../props/atmosphere.mjs';
import { INK, paint, dots } from '../rig/paint.mjs';
import { sky, dress } from './common.mjs';

/** The western sea at Prabhasa, with the Sarasvati running into it from the left. */
export function seaShore(fr, t, { moon = 0.5, moonX = 760, moonY = 420, moonR = 100, river = true, temple = 0, linga = 0, dawn = 0, drapes = true } = {}) {
  const { ctx } = fr;
  sky(ctx, tint('#060a1c', '#2a1a3a', dawn), tint('#14214a', '#8a4a3a', dawn), tint('#2a3a5a', '#e0a060', dawn), 1100);
  starfield(fr, ctx, t, 23, { n: 110, y1: 900, alpha: 1 - dawn });
  if (moon != null) hang(ctx, moonX, moonY, moonY + 40, t, 3, (c) => moonPhase(fr, c, 0, 0, moonR, moon, { glow: 1, face: true }), { swing: 1 });
  lake(ctx, fr, -200, W + 200, 1100, H, t, 13, { top: '#1f3e5a', bottom: '#0b1a2a', glint: '#eaf2ff', glintX: moonX });
  if (moon != null) {
    // the moon's path on the water
    for (let k = 0; k < 14; k++) {
      const y = 1120 + k * k * 4.2, w = 30 + k * 14;
      ctx.fillStyle = rgba('#eaf2ff', 0.18 * (1 - k / 14));
      ctx.fillRect(moonX - w / 2 + drift(k, t, 0.4) * 10, y, w, 4);
    }
    glowDisc(fr, ctx, moonX, 1200, 220, '#cfe2ff', 0.25);
  }
  if (river) {
    // the river: a pale band winding down from the left into the sea
    ctx.beginPath();
    ctx.moveTo(-100, 1240); ctx.bezierCurveTo(120, 1240, 220, 1180, 380, 1110);
    ctx.lineTo(470, 1110); ctx.bezierCurveTo(300, 1200, 180, 1320, -100, 1360); ctx.closePath();
    paint(ctx, '#5f8aa0', {}, { width: 2.6 });
    for (let k = 0; k < 6; k++) {
      ctx.beginPath(); ctx.moveTo(-60 + k * 70, 1300 - k * 30); ctx.lineTo(-20 + k * 70, 1295 - k * 30);
      ctx.strokeStyle = rgba('#e8f4ff', 0.5); ctx.lineWidth = 2.4; ctx.stroke();
    }
    // the near bank
    ctx.beginPath(); ctx.moveTo(-100, 1360); ctx.bezierCurveTo(200, 1330, 260, 1420, 0, 1560); ctx.lineTo(-100, 1560); ctx.closePath();
    paint(ctx, '#3a3020', {}, { width: 2.4 });
  }
  if (temple > 0) somnath(fr, ctx, temple, t);
  if (linga > 0) shoreLinga(fr, ctx, 540, 1560, 1.1, linga, t);
  if (drapes) dress(fr, t, { leaves: true });
}

/** The temple of Somnath on the shore at Prabhasa, as rebuilt in the Maru-Gurjara style: the sea
 * wall and its arrow pillar in front of the open sea, the temple rising behind them, its lamps
 * lit. `show` (0..1) brings it out of the night mist. */
export function somnath(fr, ctx, show, t) {
  ctx.save();
  ctx.globalAlpha *= show;
  // the shore and its sea wall
  const G = 1440;
  // the paved courtyard on the shore, its sea wall of dressed stone along the water
  ctx.beginPath(); ctx.rect(-200, G - 150, W + 400, H); paint(ctx, '#6a5438', {}, { width: 0 });
  for (let k = 0; k < 8; k++) { const y = G - 150 + k * k * 9; ctx.beginPath(); ctx.moveTo(-200, y); ctx.lineTo(W + 200, y); ctx.strokeStyle = rgba(INK, 0.25); ctx.lineWidth = 1.6; ctx.stroke(); }
  ctx.beginPath(); ctx.rect(-200, G - 170, W + 400, 26); paint(ctx, '#9a8058', {}, { width: 2.4 });
  for (let x = -180; x < W + 200; x += 60) { ctx.beginPath(); ctx.moveTo(x, G - 168); ctx.lineTo(x, G - 146); ctx.strokeStyle = rgba(INK, 0.4); ctx.lineWidth = 2; ctx.stroke(); }
  nagaraTemple(fr, ctx, 620, G, 0.84, { t, lit: show, lamp: (c, lx, ly, k, i) => { c.save(); c.translate(lx, ly); flame(c, 0.6 * k, t, i); c.restore(); } });
  baanStambh(ctx, 90, G - 150, 0.9);
  fr.appear(ctx, 'shiva', 620, G - 600, 300, { alpha: show }); // Somnath is Shiva who stayed as Someshwara
  ctx.restore();
  glowDisc(fr, ctx, 640, 1100, 420, '#ffcf8a', 0.18 * show);
}

/** A linga on its base, on the shore, with lamps; it glows when `glow` grows. It is Shiva. */
export function shoreLinga(fr, ctx, x, y, s, glow, t) {
  fr.appear(ctx, 'shiva', x, y - 100 * s, 120 * s);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath(); ctx.ellipse(0, -10, 150, 34, 0, 0, TAU); paint(ctx, '#2e2e36', {}, { width: 3 });
  ctx.beginPath(); ctx.moveTo(130, -14); ctx.lineTo(210, -6); ctx.lineTo(130, 4); paint(ctx, '#2e2e36', {}, { width: 3 });
  ctx.beginPath(); ctx.roundRect(-58, -190, 116, 180, [58, 58, 4, 4]); paint(ctx, '#3a3a46', {}, { width: 3 });
  for (const yy of [-140, -128, -116]) { ctx.beginPath(); ctx.moveTo(-44, yy); ctx.lineTo(44, yy); ctx.strokeStyle = '#efe8d8'; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, -122, 7, 0, TAU); ctx.fillStyle = '#c8402c'; ctx.fill();
  // a marigold string around it
  const g = [];
  for (let k = 0; k <= 14; k++) { const a = Math.PI * 0.1 + (k / 14) * Math.PI * 0.8; g.push([Math.cos(a) * 70, -40 + Math.sin(a) * 26]); }
  dots(ctx, g, 10, 7, '#efa93a', {});
  ctx.restore();
  for (const dx of [-200, 200]) {
    ctx.save(); ctx.translate(x + dx * s, y - 20 * s); flame(ctx, 0.8 * s, t, dx); ctx.restore();
    glowDisc(fr, ctx, x + dx * s, y - 30 * s, 90 * s, '#ffc86a', 0.6);
  }
  if (glow > 0) {
    glowDisc(fr, ctx, x, y - 120 * s, 320 * s, '#cfe6ff', 0.6 * glow);
    godRays(fr, ctx, x, y - 140 * s, { angle: -Math.PI / 2, spread: 0.5, n: 9, len: 1400, color: '#dfeeff', alpha: 0.14 * glow, t, seed: 5 });
  }
}
