// A 2D puppet rig: flat parts joined by pins. Each part is drawn in its own frame, whose origin is
// its pin in the parent; a pose is one angle per pin plus where the whole figure stands.
import { DEG } from '../core/math.mjs';

// affine [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f
export const I = [1, 0, 0, 1, 0, 0];
export function mul(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}
export const T = (x, y) => [1, 0, 0, 1, x, y];
export const R = (deg) => {
  const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  return [c, s, -s, c, 0, 0];
};
export const S = (sx, sy = sx) => [sx, 0, 0, sy, 0, 0];
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export class Rig {
  /** parts: [{id, parent, at: [x, y], z, rest?, draw(ctx, part, pose, opts), contacts?: [[x, y], ...]}];
   * a part's `rest` is its angle when the pose names none (a second pair of arms holding still). */
  constructor(parts) {
    this.parts = parts;
    this.byId = Object.fromEntries(parts.map((p) => [p.id, p]));
    this.order = parts.slice().sort((a, b) => a.z - b.z);
  }

  /** World matrix of every part, from the root transform and the pose's pin angles. */
  solve(pose) {
    const r = pose.root || {};
    const flip = r.flip ? -1 : 1;
    const sc = r.scale ?? 1;
    const base = mul(mul(T(r.x ?? 0, r.y ?? 0), R(r.rot ?? 0)), S(sc * flip, sc));
    const mats = {};
    const get = (p) => {
      if (mats[p.id]) return mats[p.id];
      const parent = p.parent ? get(this.byId[p.parent]) : base;
      const ang = pose.j?.[p.id] ?? p.rest ?? 0;
      const sx = (pose.sx && pose.sx[p.id]) || 1;
      mats[p.id] = mul(mul(mul(parent, T(p.at[0], p.at[1])), R(ang)), S(sx * (p.scale ?? 1), p.scale ?? 1));
      return mats[p.id];
    };
    for (const p of this.parts) get(p);
    return mats;
  }

  /** Lowest point of the figure's contacts (feet, knees, seat) in world space. */
  lowest(pose) {
    const mats = this.solve(pose);
    let low = -Infinity;
    for (const p of this.parts) {
      for (const c of p.contacts || []) low = Math.max(low, apply(mats[p.id], c)[1]);
    }
    return low;
  }

  /** Move the pose's root so its lowest contact rests on groundY. */
  plant(pose, groundY) {
    const low = this.lowest(pose);
    return { ...pose, root: { ...pose.root, y: (pose.root.y ?? 0) + (groundY - low) } };
  }

  /** Where a named point on a part is, in world space (for props held in a hand and the like). */
  point(pose, partId, xy = [0, 0]) {
    return apply(this.solve(pose)[partId], xy);
  }

  draw(ctx, pose, opts = {}) {
    const base = ctx.getTransform();
    const B = [base.a, base.b, base.c, base.d, base.e, base.f];
    const mats = this.solve(pose);
    const hidden = opts.hide || new Set();
    for (const p of this.order) {
      if (hidden.has(p.id) || !p.draw) continue;
      const m = mul(B, mats[p.id]);
      ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      ctx.save();
      p.draw(ctx, p, pose, opts);
      ctx.restore();
    }
    ctx.setTransform(base);
  }
}
