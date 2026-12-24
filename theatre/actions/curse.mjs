// A curse spoken at someone: the arm goes up, comes down pointing at them, and what was said crosses the space
// between as a red light. The one it reaches is thrown back and stays bent under it.
//
//   curse({ by: daksha, to: chandra, start: 3.2, strike: 4, end: 6 }).draw(fr, t);
import { reach } from '../rig/reach.mjs';
import { act } from '../stage/facts.mjs';
import { drift, rgba, TAU } from '../core/math.mjs';
import { glowDisc } from '../props/sky.mjs';
import { poseOf, put, seg, between, atMoment, unit, PALM, clamp } from './common.mjs';

const CROSS = 0.24; // seconds the light takes to cross

/** The light itself, from a to b: `out` how far its head has come, `gone` how far its tail has left. */
export function curseLight(fr, a, b, t, { out = 1, gone = 0, w = 30 } = {}) {
  if (out <= gone) return;
  const c = fr.ctx, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, n = [-dy / L, dx / L], N = 26;
  const P = (u, s) => { const v = gone + (out - gone) * u, k = Math.sin(Math.PI * clamp(u * 0.94 + 0.03)) ** 0.6, wave = Math.sin(v * 13 - t * 21) * 0.5 + drift(5, t + v * 3, 3) * 0.6; const off = (wave * 1.1 + s * k) * w; return [a[0] + dx * v + n[0] * off, a[1] + dy * v + n[1] * off]; };
  const band = (l, s, color) => { l.beginPath(); for (let i = 0; i <= N; i++) l.lineTo(...P(i / N, s)); for (let i = N; i >= 0; i--) l.lineTo(...P(i / N, -s)); l.closePath(); l.fillStyle = color; l.fill(); };
  band(c, 1.25, rgba('#5a0c14', 0.85)); band(c, 0.95, '#d8321e'); band(c, 0.5, '#ff9a3c'); band(c, 0.2, '#fff0c0');
  fr.emissive((l) => band(l, 1.4, '#ff4a22')); glowDisc(fr, c, ...P(1, 0), w * 5, '#ff6a34', 0.9);
}

/** strike: the moment it lands on the chest of `to`; the arm comes down again before `end`. */
export function curse({ by, to, start, strike, end = Infinity }) {
  const m = by.flip ? -1 : 1, leaves = strike - CROSS, palm = (pose) => by.rig.point(pose, 'handF', PALM);
  const chest = (pose) => to.rig.point(pose, 'torso', [8, -92]);
  const at = (t) => {
    const p = poseOf(by, t), up = seg(t, start, leaves - 0.2), down = seg(t, leaves - 0.2, leaves + 0.04), rest = seg(t, end - 0.7, end), k = up * (1 - rest), u = unit(by.rig, p);
    const body = { ...p, hold: { ...p.hold, F: null }, hands: { ...p.hands, F: 'open' }, j: { ...p.j, torso: (p.j.torso || 0) + k * (-7 + 13 * down), head: (p.j.head || 0) - 4 * k, thighF: (p.j.thighF || 0) - 12 * k * down, thighB: (p.j.thighB || 0) + 9 * k * down }, face: { ...p.face, brow: k > 0.2 ? 'stern' : p.face?.brow, open: 1 } };
    const A = by.rig.plant(body, by.ground), s = by.rig.point(A, 'armF'), high = [s[0] + m * 62 * u, s[1] - 142 * u], out = [s[0] + m * 146 * u, s[1] - 22 * u];
    const a = k > 0 ? reach(by.rig, A, 'F', between(between(palm(A), high, k), out, down * k)) : A;
    const q = poseOf(to, t), hit = seg(t, strike - 0.03, strike + 0.22), h = hit * (1 - 0.45 * seg(t, strike + 0.3, strike + 1.3));
    const b = hit > 0 ? to.rig.plant({ ...q, j: { ...q.j, torso: (q.j.torso || 0) - 17 * h, head: (q.j.head || 0) - 15 * h, armF: (q.j.armF || 0) - 34 * h, foreF: (q.j.foreF || 0) - 34 * h, armB: (q.j.armB || 0) + 30 * h, thighB: (q.j.thighB || 0) + 14 * h, thighF: (q.j.thighF || 0) - 9 * h, shinB: (q.j.shinB || 0) + 12 * h }, face: { ...q.face, brow: 'sad', open: 1 } }, to.ground) : q;
    return [a, b];
  };
  return {
    at,
    draw(fr, t, { only = null } = {}) {
      const [a, b] = at(t), P = palm(a), Q = chest(b);
      if (only !== 'by') put(fr, to, b);
      if (only !== 'to') put(fr, by, a);
      if (t > leaves && t < strike + 0.5) curseLight(fr, P, Q, t, { out: clamp((t - leaves) / CROSS), gone: clamp((t - strike - 0.12) / 0.36), w: 26 * unit(by.rig, a) });
      const q = t - strike;
      if (q >= 0 && q < 0.7) { const c = fr.ctx, u = unit(to.rig, b); glowDisc(fr, c, ...Q, 330 * u * (1 - q), '#ff5a2e', 1.2 * (1 - q / 0.7)); c.beginPath(); c.arc(...Q, (30 + q * 330) * u, 0, TAU); c.strokeStyle = rgba('#ff8a4a', 0.8 * (1 - q / 0.7)); c.lineWidth = 10 * u * (1 - q / 0.7); c.stroke(); }
      if (!only && t >= start && t <= end) act(fr, { kind: 'curse', by: by.id, to: to.id, ...(atMoment(t, strike) ? { mark: Q, touch: Q } : {}) });
    },
  };
}
