/**
 * Secondary motion: the parts that hang off a body (a tail, a crown's ribbons, a scarf, the hem
 * of a dhoti, a serpent's coils) follow it a moment late and settle, the way cloth and fur do.
 *
 * Each part hangs from a point on the body. The part is a damped spring on that point: when the
 * body speeds up, stops or turns, the part lags, swings past and settles; when the body moves
 * steadily through the air, the part streams behind it. Frames render in parallel and in any
 * order, so nothing is carried from one frame to the next: each frame runs the spring over the
 * last `window` seconds of the body's own motion, from rest, and the answer depends on t alone.
 *
 * The result is `drag`: where the part has been carried, in the figure's own local units
 * (+x the way it faces, +y down), as a vector. A look reads `pose.drag` and moves each part by
 * its share of it (the tip of a tail all of it, the root none, a hem a little), so how much a
 * part follows is the look's judgement, and a body that stands still is drawn exactly as posed.
 */

/** The spring's defaults: a cast member or a look may give its own (spec.follow). */
export const FOLLOW = {
  freq: 1.6, // Hz: how quickly a part comes back (heavier parts lower)
  damping: 0.35, // 0..1 of critical: lower swings more before it settles
  window: 1.2, // s of past motion each frame replays
  dt: 1 / 30,
  sub: 3, // spring steps per sample
  stream: 0.1, // s: how far behind a steadily moving body the part streams (air)
  max: 0.35, // the most a part is carried, as a share of the figure's height
};

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

/**
 * How far the part hanging at `sample(τ)` (a world point, px) is carried at time t: a world
 * vector, px. `o` overrides FOLLOW; o.maxPx caps the length.
 */
export function lag(sample, t, o = {}) {
  const F = { ...FOLLOW, ...o }, w = 2 * Math.PI * F.freq, z = F.damping, n = Math.max(3, Math.round(F.window / F.dt));
  const P = [];
  for (let i = 0; i <= n; i++) P.push(sample(t - (n - i) * F.dt));
  let ux = 0, uy = 0, vx = 0, vy = 0;
  const h = F.dt / F.sub, dt2 = F.dt * F.dt;
  for (let i = 1; i < n; i++) {
    // the body's acceleration at this sample: the part feels it the other way
    const ax = (P[i + 1][0] - 2 * P[i][0] + P[i - 1][0]) / dt2, ay = (P[i + 1][1] - 2 * P[i][1] + P[i - 1][1]) / dt2;
    for (let k = 0; k < F.sub; k++) {
      vx += (-w * w * ux - 2 * z * w * vx - ax) * h; vy += (-w * w * uy - 2 * z * w * vy - ay) * h;
      ux += vx * h; uy += vy * h;
    }
  }
  // a body moving steadily through the air: the part streams out behind it
  const sx = -(P[n][0] - P[n - 2][0]) / (2 * F.dt) * F.stream, sy = -(P[n][1] - P[n - 2][1]) / (2 * F.dt) * F.stream;
  let dx = ux + sx, dy = uy + sy;
  const len = Math.hypot(dx, dy), cap = o.maxPx ?? Infinity;
  if (len > cap) { dx *= cap / len; dy *= cap / len; }
  return Number.isFinite(dx) && Number.isFinite(dy) ? [dx, dy] : [0, 0];
}

/**
 * The drag of a placed figure, in its local units. hang(τ) gives, at time τ, the figure's
 * `place` transform (figure.js) and the local point its parts hang from; at the frame's own
 * time the world lag is turned back into the figure's local frame (its facing, lean and size).
 */
export function dragAt(hang, t, o = {}) {
  const now = hang(t);
  const world = (τ) => { const h = τ === t ? now : hang(τ); return h.place.toWorld(h.at); };
  const p0 = now.place.toWorld(now.at);
  const d = lag(world, t, { ...o, maxPx: (o.max ?? FOLLOW.max) * now.height * now.place.sc });
  const a = now.place.toLocal(p0), b = now.place.toLocal(add(p0, d));
  return [b[0] - a[0], b[1] - a[1]];
}

/** Move a chain of points (root first) by its share of drag: none at the root, `k` of it at the
 *  tip, eased along the way (u^1.6), so it bends rather than slides. */
export function trailChain(pts, drag, k = 1) {
  if (!drag || (!drag[0] && !drag[1])) return pts;
  const n = pts.length - 1 || 1;
  return pts.map((p, i) => { const u = Math.pow(i / n, 1.6) * k; return [p[0] + drag[0] * u, p[1] + drag[1] * u]; });
}

/** Bend a chain of points (root first) about its root so its tip swings toward tip + k·drag,
 *  the bend growing along the chain (u^0.8) and every point keeping its distance from the root:
 *  a tail or a ribbon sweeps, it never stretches. The swing is at most `limit` radians. */
export function bendChain(pts, drag, k = 1, limit = 1.2) {
  if (!drag || (!drag[0] && !drag[1]) || pts.length < 2) return pts;
  const r = pts[0], tip = pts[pts.length - 1], to = [tip[0] + drag[0] * k, tip[1] + drag[1] * k];
  let th = Math.atan2(to[1] - r[1], to[0] - r[0]) - Math.atan2(tip[1] - r[1], tip[0] - r[0]);
  th = Math.atan2(Math.sin(th), Math.cos(th));
  th = Math.max(-limit, Math.min(limit, th));
  const n = pts.length - 1;
  return pts.map((p, i) => {
    const a = th * Math.pow(i / n, 0.8), c = Math.cos(a), s = Math.sin(a), x = p[0] - r[0], y = p[1] - r[1];
    return [r[0] + x * c - y * s, r[1] + x * s + y * c];
  });
}
