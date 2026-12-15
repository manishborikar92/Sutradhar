/**
 * The figure rig's geometry, shared by every look: where a character stands in the world, how
 * big it is drawn (its real height in metres on the world ruler), how a turning figure squashes,
 * how a held tool reaches a target, the garment that covers its legs in every pose, and what it
 * reports to the QA probe. The look's skin (look/figures.js) only decides how the solved
 * joints are drawn: leather, brush and ink, cut paper or paint.
 */
import { lerp } from "./core.js";
import { solve, registerSubject, stature, ik2 } from "./puppet.js";
import { UNIT, registerScale } from "./world.js";

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
export const lerp2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
/** A stable small number from any id: seeds blinks and line boil per character. */
export const seedOf = (v) => { const str = String(v); let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 9973; return h; };

/**
 * The lower garment (sari, dhoti, robe). It is the convex hull of the legs it covers, so it
 * follows them in every pose: each leg is a chain of discs (the hide's half-width plus a
 * margin) from the hip down to the hem (spec.skirtLong of the way from knee to ankle, 0 =
 * the knee), plus the hem's flare. A leg can never come through it, kneeling or striding.
 * drag: the pose's secondary motion (pose.drag), which carries the hem out by spec.hemFollow of it.
 * Returns { poly, hem (hull edges along the hem), cover (points of the covered legs) }.
 */
const CLOTH_MARGIN = 16;
export function garment(j, spec, drag = null) {
  const long = spec.skirtLong ?? 0, flare = spec.flare ?? 46, pts = [], cover = [];
  const hipF = add(j.hip, rot([54, 6], j.lean)), hipB = add(j.hip, rot([-50, 6], j.lean));
  pts.push({ p: hipF }, { p: hipB });
  const disc = (c, r, hem) => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; pts.push({ p: [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], hem: hem && Math.sin(a) > 0.2 }); } };
  const chain = (a, b, wa, wb, k1, n, last) => {
    const d = sub(b, a), len = Math.hypot(...d) || 1, nrm = [-d[1] / len, d[0] / len];
    for (let i = 0; i <= n; i++) {
      const k = k1 * i / n, c = lerp2(a, b, k), w = lerp(wa, wb, k) / 2;
      disc(c, w + CLOTH_MARGIN, last && i === n);
      cover.push(c, add(c, [nrm[0] * w, nrm[1] * w]), add(c, [-nrm[0] * w, -nrm[1] * w]));
    }
  };
  const lo = [];
  for (const [leg, dx] of [[j.legF, 8], [j.legB, -8]]) {
    const h = add(j.hip, [dx, 0]);
    chain(h, leg.mid, 44, 30, 1, 4, !long);
    if (long) chain(leg.mid, leg.end, 30, 20, long, 4, true);
    lo.push(long ? lerp2(leg.mid, leg.end, long) : leg.mid);
  }
  const [loF, loB] = lo;
  pts.push({ p: add(loF, [flare, 10]), hem: true }, { p: add(loB, [-flare, 10]), hem: true }, { p: add(lerp2(loF, loB, 0.5), [0, 26]), hem: true });
  // the hem follows the body a little late (kit/follow.js): it swings out by its share of the
  // drag, and the cloth still covers the legs where they are
  if (drag && (drag[0] || drag[1])) {
    const k = spec.hemFollow ?? 0.25;
    for (const q of pts.filter((q) => q.hem)) pts.push({ p: add(q.p, [drag[0] * k, Math.min(0, drag[1]) * k * 0.5]), hem: true });
  }
  const hp = coarsen(hull(pts), 24), hem = [];
  for (let i = 0; i < hp.length; i++) { const a = hp[i], b = hp[(i + 1) % hp.length]; if (a.hem && b.hem) hem.push([a.p, b.p]); }
  // the cloth's outline is the hull with its corners rounded off (soft folds, no points);
  // poly is that curve sampled, and it is what the leg check tests, so the check sees what is drawn
  return { poly: drape(hp.map((q) => q.p)), hem, cover, hipF, hipB, loF, loB };
}
/** Drop hull points closer than d to the last kept one, so the drape rounds over whole corners. */
function coarsen(P, d) {
  const out = [P[0]];
  for (let i = 1; i < P.length; i++) if (Math.hypot(P[i].p[0] - out[out.length - 1].p[0], P[i].p[1] - out[out.length - 1].p[1]) >= d) out.push(P[i]);
  return out;
}
/** The polygon with each corner rounded off (radius r, at most half of either edge), sampled. */
function drape(P, r = 22, n = 6) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[(i - 1 + P.length) % P.length], c = P[i], q = P[(i + 1) % P.length];
    const k1 = Math.min(0.5, r / (Math.hypot(p[0] - c[0], p[1] - c[1]) || 1)), k2 = Math.min(0.5, r / (Math.hypot(q[0] - c[0], q[1] - c[1]) || 1));
    const a = [c[0] + (p[0] - c[0]) * k1, c[1] + (p[1] - c[1]) * k1], b = [c[0] + (q[0] - c[0]) * k2, c[1] + (q[1] - c[1]) * k2];
    for (let k = 0; k <= n; k++) { const u = k / n, v = 1 - u; out.push([v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]]); }
  }
  return out;
}
/** Convex hull (monotone chain) of {p:[x,y]} records, counter-clockwise. */
function hull(P) {
  const s = [...P].sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1]);
  const cross = (o, a, b) => (a.p[0] - o.p[0]) * (b.p[1] - o.p[1]) - (a.p[1] - o.p[1]) * (b.p[0] - o.p[0]);
  const lower = [], upper = [];
  for (const q of s) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = s.length - 1; i >= 0; i--) { const q = s[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
/** How many points of the covered legs lie outside the garment (0 = no leg shows through). */
export function bareCount(g) {
  const inside = ([x, y]) => {
    let c = false; const P = g.poly;
    for (let i = 0, k = P.length - 1; i < P.length; k = i++) {
      const [xi, yi] = P[i], [xk, yk] = P[k];
      if ((yi > y) !== (yk > y) && x < (xk - xi) * (y - yi) / (yk - yi) + xi) c = !c;
    }
    return c;
  };
  return g.cover.filter((p) => !inside(p)).length;
}
/** Local units per metre for a character (its stature over its real height). */
export function upmOf(spec) { return stature(spec.bones) / (spec.height ?? 1.7); }
/** World pixels per local unit: how big this character is drawn. o.size: a size the story
 *  gives the character for the moment (a hero who grows to a giant or shrinks smaller than a
 *  thumb), 1 for its own height; the real-size check is told the size it is drawn at. */
export function scaleOf(spec, o = {}) { return o.sheetScale ?? (UNIT / upmOf(spec)) * (o.size ?? 1); }

/**
 * The transform from a character's local space to world space for a pose and placement:
 * returns { toWorld(p), toLocal(p), sc, face }. Use it to put a hand on something.
 */
const EDGE = 0.34; // the narrowest a turning hide is drawn, as a fraction of its width
/** Width factor for a turn: 1 in profile, EDGE at the moment of the flip, never edge-on. */
export function turnSquash(turn) { return EDGE + (1 - EDGE) * Math.min(1, Math.abs(turn)); }

export function place(spec, pose, o = {}) {
  const turn = pose.turn ?? 1, face = turn < 0 ? -1 : 1, sq = turnSquash(turn);
  const sc = scaleOf(spec, o), r = pose.rot ?? 0, X = o.x ?? 0, Y = o.y ?? 0, cr = Math.cos(r), sr = Math.sin(r);
  // the body turns about its pivot (pose.pivot: local height above the feet, 0 = the feet;
  // a flying body turns about its middle so it stays on its path)
  const sx = sc * face * sq, sy = sc, pv = (pose.pivot ?? 0) * sy;
  return {
    sc, face,
    toWorld: ([x, y]) => { const qx = x * sx, qy = y * sy - pv; return [X + qx * cr - qy * sr, Y + pv + qx * sr + qy * cr]; },
    toLocal: ([x, y]) => { const dx = x - X, dy = y - Y - pv, qx = dx * cr + dy * sr, qy = -dx * sr + dy * cr; return [qx / sx, (qy + pv) / sy]; },
  };
}

const rotAbout = (p, a, o) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };

/**
 * Put a held tool's working point on a world target. tool: { len (metres from the front
 * hand to the working point), ang (the tool's angle at contact, local radians: 0 points
 * the way the character faces, + is downward), back (metres from the front hand down the
 * haft to the back hand, or null for one hand) }. Returns { pose, grip, reachable }: pose
 * has handF/handB set so the tool point lands on target; grip is the fixed angle between
 * forearm and tool to keep through the whole swing (draw the tool at armF.a2 + grip).
 */
export function reach(pose, spec, o, target, tool) {
  const P = place(spec, pose, o), B = solve(pose, spec.bones), upm = upmOf(spec);
  const T = P.toLocal(target), L = tool.len * upm;
  const hand = [T[0] - Math.cos(tool.ang) * L, T[1] - Math.sin(tool.ang) * L];
  const out = { ...pose };
  const aimF = B.aimF, shF = B.shF, lean = pose.lean ?? 0;
  const relF = rotAbout(hand, -lean * 0.5, aimF);
  out.handF = [relF[0] - aimF[0], relF[1] - aimF[1]];
  if (tool.back != null) {
    const hb = [hand[0] - Math.cos(tool.ang) * tool.back * upm, hand[1] - Math.sin(tool.ang) * tool.back * upm];
    const relB = rotAbout(hb, -lean * 0.5, B.aimB);
    out.handB = [relB[0] - B.aimB[0], relB[1] - B.aimB[1]];
  }
  const Bn = { ...B.B };
  const reachable = Math.hypot(hand[0] - shF[0], hand[1] - shF[1]) <= Bn.upper + Bn.fore - 1;
  const arm = ik2(shF[0], shF[1], ...rotAbout([aimF[0] + out.handF[0], aimF[1] + out.handF[1]], lean * 0.5, aimF), Bn.upper, Bn.fore, -1);
  return { pose: out, grip: tool.ang - arm.a2, reachable };
}


/**
 * Report a drawn figure to the QA probe: its screen box, joints and face (registerSubject) and
 * its real size (registerScale). at(c) applies the figure's placement transform; j: solved
 * joints; g: its garment or null; bl: its blink or null. o: the draw options (id, x, y, depth,
 * alpha, key, air, behind, sheetScale). soft: the look's judgement that the figure is out of
 * focus or faint (lifted off a cloth, mid-entrance) and not yet acting.
 */
export function registerFigure(c, at, spec, j, o, { g = null, bl = null, soft = false, face = 1, crown = 120 } = {}) {
  if (!o.id) return;
  c.save(); at(c);
  registerSubject(c, o.id, j, { key: o.key ?? true, soft, air: o.air ?? soft, crown, face,
    blink: bl ? +bl.since.toFixed(2) : null, bare: g ? bareCount(g) : 0, cloth: g ? g.poly : null,
    depth: +(o.depth ?? 0).toFixed(3), alpha: +Math.min(1, o.alpha ?? 1).toFixed(3), behind: [].concat(o.behind ?? []), size: o.size ?? 1 });
  c.restore();
  if (!o.sheetScale) {
    // the real-size check: ground to head top of the standing figure is spec.height metres
    c.save(); c.translate(o.x ?? 540, o.y ?? 1380); c.scale(scaleOf(spec, o), scaleOf(spec, o));
    registerScale(c, o.id, spec.kind ?? "person", [0, 0], [0, -stature(spec.bones)], (spec.height ?? 1.7) * (o.size ?? 1), { soft });
    c.restore();
  }
}

/** The placement transform for a figure: o.x, o.y the world point of its feet; the pose's rot;
 *  the turn's squash and facing. Returns { at(c), sc, face, squash }. */
export function placement(pose, spec, o = {}) {
  const turn = pose.turn ?? 1, face = turn < 0 ? -1 : 1, squash = turnSquash(turn), sc = scaleOf(spec, o);
  const pv = (pose.pivot ?? 0) * sc;
  return { sc, face, squash, at: (L) => { L.translate(o.x ?? 540, (o.y ?? 1380) + pv); L.rotate(pose.rot ?? 0); L.translate(0, -pv); L.scale(sc * face * squash, sc); } };
}
