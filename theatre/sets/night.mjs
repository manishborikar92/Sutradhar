// The night stage: an indigo sky with paper stars and clouds on threads and the hanging moon.
import { H } from '../core/frame.mjs';
import { moonPhase, starfield } from '../props/celestial.mjs';
import { hang, cloud } from '../props/sky.mjs';
import { sky, dress, boards } from './common.mjs';

/** The night: an indigo sky with paper stars and clouds on threads, and the hanging moon. */
export function nightStage(fr, t, { moon = 0.5, moonX = 720, moonY = 520, moonR = 120, stars = 1, clouds = true, glow = 1, top = '#070b1e', mid = '#16224a', bottom = '#2a2a3a', floor = null, drapes = true } = {}) {
  const { ctx } = fr;
  sky(ctx, top, mid, bottom, floor ?? H);
  starfield(fr, ctx, t, 11, { n: 140, y1: (floor ?? H) * 0.8, alpha: stars });
  if (clouds) {
    hang(ctx, 220, 760, 760, t, 4, (c) => cloud(c, 230, {}, '#3c4466'), { swing: 1.6 });
    hang(ctx, 900, 980, 980, t, 8, (c) => cloud(c, 180, {}, '#353d5e'), { swing: 1.4 });
  }
  if (moon != null) hang(ctx, moonX, moonY, moonY + 60, t, 2, (c) => moonPhase(fr, c, 0, 0, moonR, moon, { glow, face: true }), { swing: 1.2 });
  if (floor != null) boards(ctx, floor, { color: '#2c2236' });
  if (drapes) dress(fr, t, { color: '#3a1020' });
}
