// How a plate is shot, after the reference films: the camera never stops (a slow push, pull or
// pan over the plate with a gentle drift on top), the set is layered in depth so near things slide
// past far ones, and the frame is filled edge to edge: hangings across the top and dark leaves or
// cloud banks in the near foreground, never a wall or drape boxing the picture in.
import { W, H } from '../core/frame.mjs';
import { view } from './camera.mjs';
import { clamp, smooth, lerp, drift, prng, rgba, shade, TAU } from '../core/math.mjs';
import { INK, paint } from '../rig/paint.mjs';
import { fern } from '../props/atmosphere.mjs';

/** How far the reference films' camera always moves over a plate: zoom and drift. */
export const MOVE = { push: 0.12, drift: 14, breathe: 0.014 };

/**
 * Point the camera for this plate and set the stage transform. The camera eases from
 * (x, y, z) to (x1, y1, z1) over the plate, and always moves: with no end given it pushes in by
 * MOVE.push. A slow drift rides on top, so no two frames are the same. Returns the progress 0..1.
 */
export function camera(fr, sh, t, { x = W / 2, y = H / 2, z = 1, x1 = null, y1 = null, z1 = null, drift: dr = 1, hold = 0.5 } = {}) {
  const len = Math.max(1, (sh.t1 ?? sh.t0 + 3) - sh.t0 + hold);
  const u = smooth(clamp((t - sh.t0) / len));
  const zz = lerp(z, z1 ?? z * (1 + MOVE.push), u) * (1 + MOVE.breathe * dr * drift(11, t, 0.15));
  const cx = lerp(x, x1 ?? x, u) + MOVE.drift * dr * drift(3, t, 0.11);
  const cy = lerp(y, y1 ?? y, u) + MOVE.drift * 0.6 * dr * drift(5, t, 0.09);
  fr.cam = { x: cx, y: cy, zoom: zz };
  view(fr.ctx, fr.cam, 1);
  return u;
}

/** Draw `fn` in a layer at `depth` (0 the far sky, 1 the stage, above 1 nearer than the stage). */
export function layer(fr, depth, fn) {
  const cam = fr.cam || { x: W / 2, y: H / 2, zoom: 1 };
  view(fr.ctx, cam, depth);
  fn(fr.ctx);
  view(fr.ctx, cam, 1);
}

/** A swag of marigold strings across the top of the frame, swinging a little. */
export function garland(ctx, t, { y = 40, sag = 90, swags = 3, seed = 1, colors = ['#e0662a', '#efa93a', '#f4c34a'], drops = true } = {}) {
  const sw = (W + 200) / swags;
  for (let i = 0; i < swags; i++) {
    const x0 = -100 + i * sw, x1 = x0 + sw;
    const s = sag + drift(seed + i, t, 0.25) * 8;
    const n = 26;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const x = lerp(x0, x1, u), yy = y + Math.sin(u * Math.PI) * s;
      ctx.beginPath(); ctx.arc(x, yy, 11, 0, TAU);
      ctx.fillStyle = colors[(k + i) % colors.length]; ctx.fill();
      ctx.strokeStyle = rgba(INK, 0.55); ctx.lineWidth = 1.6; ctx.stroke();
    }
    if (drops) {
      // a hanging string at each join
      const sx = x1, len = 120 + (i % 2) * 60, d = drift(seed + 9 + i, t, 0.3) * 4;
      for (let k = 0; k < len / 22; k++) {
        ctx.beginPath(); ctx.arc(sx + d * k / 5, y + 10 + k * 22, 10, 0, TAU);
        ctx.fillStyle = colors[k % colors.length]; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.55); ctx.stroke();
      }
    }
  }
}

/** Little bells or lamps hanging on threads along the top, each on its own swing. */
export function hangings(ctx, t, draw, { n = 5, y = 0, len = [120, 260], seed = 7 } = {}) {
  const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (W / n) + (r() - 0.5) * 80;
    const l = lerp(len[0], len[1], r());
    const a = drift(seed + i, t, 0.3) * 0.05;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.strokeStyle = rgba('#1a120c', 0.8); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, l); ctx.stroke();
    ctx.translate(0, l);
    draw(ctx, i);
    ctx.restore();
  }
}

/**
 * Dark leaves in the near foreground at the bottom corners, the way the references frame a shot
 * through foliage. Drawn as silhouettes, a little out of the light.
 */
export function foliage(ctx, t, { sides = [-1, 1], y = H + 40, color = '#0e1410', size = 1, seed = 3 } = {}) {
  const r = prng(seed);
  for (const side of sides) {
    const x0 = side < 0 ? -40 : W + 40;
    for (let k = 0; k < 7; k++) {
      ctx.save();
      ctx.translate(x0 + side * -1 * r() * 160, y - r() * 120);
      ctx.rotate((side < 0 ? 1 : -1) * (0.35 + r() * 0.9) - Math.PI / 2 * (side < 0 ? -0 : 0) + drift(seed + k * side, t, 0.35) * 0.04);
      fern(ctx, (320 + r() * 260) * size, shade(color, r() * 0.25 - 0.1), { bend: (side < 0 ? 0.4 : -0.4) * (0.6 + r()), leaflets: 12, w: 0.2 });
      ctx.restore();
    }
  }
}

/** A bank of paper clouds in the near foreground along the bottom edge. */
export function cloudBank(ctx, t, cloudFn, { y = H - 60, color = '#3a3352', n = 5, size = 300, seed = 5 } = {}) {
  const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (W + 200) - 100 + (r() - 0.5) * 80 + drift(seed + i, t, 0.12) * 14;
    ctx.save(); ctx.translate(x, y + r() * 60);
    cloudFn(ctx, size * (0.8 + r() * 0.5), color);
    ctx.restore();
  }
}

/**
 * Dust and sparks drifting through the light, in screen space over every plate: the references'
 * frames are never still, even when nothing on the stage moves.
 */
export function dust(fr, t, { seed = 21, n = 90, color = '#ffe2a6', alpha = 0.55 } = {}) {
  const { ctx } = fr;
  const r = prng(seed);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < n; i++) {
    const sx = r() * W, sy = r() * H, sp = 10 + r() * 30, ph = r() * TAU, sz = 1.4 + r() * 3.4;
    const x = (sx + Math.sin(t * 0.3 + ph) * 40 + t * sp * 0.4) % (W + 40) - 20;
    const y = ((sy - t * sp) % (H + 40) + H + 40) % (H + 40) - 20;
    const a = alpha * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * (0.8 + r()) + ph)));
    ctx.fillStyle = rgba(color, a);
    ctx.beginPath(); ctx.arc(x, y, sz, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** A painted puppet's wooden stand, as the reference puppets stand on theirs. */
export function stand(ctx, x, y, w, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.roundRect(-w / 2, -6 * s, w, 22 * s, 5 * s);
  paint(ctx, '#b58a52', {}, { width: 2.4 });
  ctx.restore();
}
