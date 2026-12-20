// Putting a puppet on the stage: its contact shadow, its lamp-lit halo, then the figure itself,
// and the performance helpers that turn timed keys into poses.
import { POSES, alive, addJ } from '../rig/poses.mjs';
import { mix, inv, ease, rgba, hash } from '../core/math.mjs';

export function drawFigure(fr, rig, pose, { halo = 0.45, haloColor = '#ffcf7a', haloRadius = 22, shadow = 0.5, ground = null, opts = {}, occlude = 0.9 } = {}) {
  const { ctx } = fr;
  if (shadow > 0 && ground != null) {
    const mats = rig.solve(pose);
    let x0 = Infinity, x1 = -Infinity;
    for (const p of rig.parts) {
      for (const c of p.contacts || []) {
        const m = mats[p.id];
        const x = m[0] * c[0] + m[2] * c[1] + m[4];
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      }
    }
    const cx = (x0 + x1) / 2, rx = Math.max(60, (x1 - x0) * 0.75) * (pose.root.scale ?? 1) ** 0.2;
    ctx.save();
    ctx.translate(cx, ground);
    ctx.scale(1, 0.16);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(10,6,2,${shadow})`);
    g.addColorStop(1, 'rgba(10,6,2,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (halo > 0) fr.halo((c) => rig.draw(c, pose, { mono: '#fff' }), { color: haloColor, radius: haloRadius, alpha: halo });
  rig.draw(ctx, pose, opts);
  // a solid figure stands in front of the lamps behind it: take its shape out of the glow
  if (occlude) {
    const m = ctx.getTransform();
    const k = fr.light.width / fr.cv.width;
    fr.lx.save();
    fr.lx.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k);
    fr.lx.globalCompositeOperation = 'destination-out';
    fr.lx.globalAlpha = occlude;
    rig.draw(fr.lx, pose, { mono: '#000' });
    fr.lx.restore();
  }
}

/**
 * A performance: keys [[t, pose, ease?], ...] where pose is a POSES name or {j, hands, hold}.
 * Moves use a back ease by default, the swing of a limb on its pin.
 */
export function perform(keys, t, { seed = 1, life = 1, face = null, speak = null } = {}) {
  const ks = keys.map(([kt, p, e]) => [kt, typeof p === 'string' ? POSES[p] : p, e]);
  let a = ks[0], b = ks[0];
  for (let i = 0; i < ks.length; i++) {
    if (ks[i][0] <= t) { a = ks[i]; b = ks[i + 1] || ks[i]; }
  }
  if (t < ks[0][0]) { a = b = ks[0]; }
  const k = a === b ? 0 : (ease[b[2] || 'back'])(inv(a[0], b[0], t));
  const j = mix(a[1].j || {}, b[1].j || {}, k);
  const lv = alive(seed, t, life);
  const near = k < 0.5 ? a[1] : b[1];
  const f = { ...(a[1].face || {}), ...(face || {}) };
  if (f.open == null || f.open > 0.2) f.open = (f.open ?? 1) * blink(seed, t);
  if (speak) f.mouth = Math.max(f.mouth || 0, speak(t));
  return {
    j: addJ(j, lv.j),
    hands: near.hands,
    hold: near.hold,
    root: mix(a[1].root || {}, b[1].root || {}, k),
    face: f,
    sway: lv,
    t,
  };
}

/** Eye openness for a blink every 2.5 to 5 s, closed for about 0.12 s. */
export function blink(seed, t) {
  const period = 2.6 + (hash(seed) % 100) / 40;
  const ph = ((t + (hash(seed + 7) % 100) / 37) % period + period) % period;
  const d = Math.abs(ph - 0.06);
  return d > 0.07 ? 1 : d / 0.07;
}

/** A mouth track from word timings: [{start, end}] in seconds. Opens and closes on each syllable. */
export function lips(words, { rate = 7.5, amt = 0.8 } = {}) {
  return (t) => {
    for (const w of words) {
      if (t >= w.start - 0.02 && t <= w.end + 0.04) {
        const u = (t - w.start) * rate;
        return amt * (0.35 + 0.65 * Math.abs(Math.sin(u * Math.PI)));
      }
    }
    return 0;
  };
}

export { rgba };

/**
 * Travel along keyed x positions: where the figure is, whether it is walking, and its stride phase.
 * keys: [[t, x], ...]. cycle: stage px per stride cycle.
 */
export function travel(t, keys, cycle = 150) {
  const at = (tt) => {
    if (tt <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (tt <= keys[i][0]) {
        const [t0, x0] = keys[i - 1], [t1, x1] = keys[i];
        const k = (tt - t0) / (t1 - t0);
        // ease in and out of each leg of the walk
        const e = k < 0.15 ? (k * k) / 0.3 : k > 0.85 ? 1 - ((1 - k) * (1 - k)) / 0.3 : (k - 0.075) / 0.85;
        return x0 + (x1 - x0) * Math.max(0, Math.min(1, e));
      }
    }
    return keys[keys.length - 1][1];
  };
  const x = at(t);
  const v = (at(t + 0.05) - at(t - 0.05)) / 0.1;
  return { x, v, moving: Math.min(1, Math.abs(v) / 40), phase: x / cycle };
}
