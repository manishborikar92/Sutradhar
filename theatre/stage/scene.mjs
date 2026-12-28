// What the shots of most films are put together from: a place with something drawn in it, one figure on their own,
// words on the lips, a lotus throne, and a dark cloth under a lamp for whatever has to be seen by itself.
import { W, H } from '../core/frame.mjs';
import { TAU } from '../core/math.mjs';
import { player, put, poseOf } from '../actions/common.mjs';
import { haloRings } from '../props/atmosphere.mjs';
import { lotusFlower } from '../props/flora.mjs';
import { glowDisc, motes } from '../props/sky.mjs';
import { lips } from './actor.mjs';
import { shoot as frame } from './direct.mjs';
import { drawDark } from './light.mjs';
import { walk } from '../rig/poses.mjs';

export const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };
const opt = (o, t, S, sh) => (typeof o === 'function' ? o(t, S, sh) : o);
/** A plate's drawing in a set: place(set, after)(options, draw). options: the set's own, or (t, S, sh) => them; `after` draws what lies in front. */
export const place = (set, after = null) => (o, draw) => (fr, t, S, sh) => { frame(fr, sh, t); const q = opt(o, t, S, sh); set(fr, t, q); draw(fr, t, S, sh); after?.(fr, t, q); };

/** A dark cloth with one lamp on it. */
export const lampDark = (draw, { from = [540, 760], color = '#3a2130' } = {}) => (fr, t, S, sh) => {
  frame(fr, sh, t); const c = fr.ctx, g = c.createRadialGradient(...from, 60, ...from, 1350);
  g.addColorStop(0, color); g.addColorStop(0.55, '#170d17'); g.addColorStop(1, '#070409'); c.fillStyle = g; c.fillRect(-300, -300, W + 600, H + 600);
  for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(-200, 260 + k * 210); c.bezierCurveTo(260, 180 + k * 214 + 30 * Math.sin(k), 700, 380 + k * 200, 1300, 240 + k * 216); c.strokeStyle = k % 2 ? 'rgba(255,190,150,0.05)' : 'rgba(0,0,0,0.3)'; c.lineWidth = 34; c.stroke(); }
  draw(fr, t, S, sh); motes(c, fr, t, 4, { n: 26 });
};

/** Someone of the cast on their own, their hands empty unless `hold` fills them. */
export const one = (fr, t, rig, x, ground, scale, o = {}) => { const p = player(rig, x, ground, scale, { hold: { F: null, B: null }, ...o, keys: o.keys?.j ? [[0, o.keys]] : o.keys ?? 'stand' }); return put(fr, p, poseOf(p, t)); };

/** One step of a walk, `ph` out of time with the next one. */
export const step = (t, ph = 0, rate = 1.15, stride = 0.95, face = { brow: 'calm' }) => ({ ...walk(t * rate + ph, { stride }), face });

/** Someone against the light, no more than a shape. amt: 1 dark .. 0 seen. */
export function shape(fr, t, rig, x, y, s, keys, o = {}, amt = 1, col = '#150c1c') { const p = player(rig, x, y, s, { hold: { F: null, B: null }, ...o, keys: keys?.j ? [[0, keys]] : keys }), q = poseOf(p, t); drawDark(fr, rig, q, col, amt); fr.emissive((l) => { l.save(); l.globalCompositeOperation = 'destination-out'; l.globalAlpha *= amt; rig.draw(l, q, { mono: '#000000' }); l.restore(); }); return q; }

/** Words i to j of a line of the narration on someone's lips (one()'s `speak`). */
export const says = (S, line, i, j) => lips(Array.from({ length: j - i + 1 }, (_, k) => { const a = S.word(line, i + k); let b = a + 0.4; try { b = S.word(line, i + k + 1); } catch { /* the last word */ } return { start: a, end: Math.min(b, a + 0.55) }; }));

/** Someone seated on a great lotus in the clouds, haloed (Brahma sits so). y: where they sit. */
export function lotusThrone(fr, t, rig, x, y, s, o = {}) {
  const c = fr.ctx, bob = Math.sin(t * 0.9) * 8 * s;
  haloRings(c, x, y - 380 * s, 330 * s, t, { alpha: 0.5 }); glowDisc(fr, c, x, y - 330 * s, 620 * s, '#ffe2a0', 0.45);
  const p = one(fr, t, rig, x, y - 20 * s + bob, s, { hold: undefined, aloft: true, keys: 'sit', ...o });
  at(c, x, y + 112 * s + bob, (d) => { for (const [dx, k] of [[-150, 0.86], [150, 0.86], [-78, 0.95], [78, 0.95], [0, 1]]) at(d, dx * s, 0, (q) => lotusFlower(q, 190 * s * k, 1.3)); });
  return p;
}
