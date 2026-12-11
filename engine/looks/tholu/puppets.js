/**
 * Tholu puppet skins for the puppet skeleton (puppet.js).
 *
 *   drawPuppet(c, pose, spec, o)
 *     pose: a puppet.js pose (POSES name merged with STAND, or the result of act()).
 *     spec: a character from CAST below (dyes, head, crown, garment, proportions).
 *     o:    { x, y (world point of the feet), t, depth, lamp, id, key, air, prop }
 *
 * Size comes from the character's real height (spec.height, metres) and the world ruler
 * (world.js UNIT): there is no per-shot scale. Props are drawn in metres too, through the
 * units-per-metre (upm) handed to them, so an axe is an axe's length in every shot.
 * Control rods are never drawn: they cannot follow a moving camera and stay right, so the
 * films show the figures as free shadows (tests/test_studio_gates.py bans rods).
 *
 * Profile only, as in the tradition: facing comes from pose.turn (-1 left .. 1 right);
 * values between squash the hide toward a third of its width and then flip it, which is
 * how a puppeteer turns a figure. It never passes through the edge-on view: a hide seen
 * edge-on is a thin line that reads as a control rod. The jaw is a separate hinged piece
 * driven by pose.jaw (0..1).
 */
import { lerp, clamp01 } from "../../core.js";
import { solve, registerSubject, stature, ik2, blinkAt } from "../../puppet.js";
import { UNIT, registerScale } from "../../world.js";
import { DYE, leather, piece, perforate, rosette, carve, tracePath } from "./look.js";

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const darker = (c, k = 0.72) => c.map((v) => v * k);
const seedOf = (v) => { const str = String(v); let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 9973; return h; };

/** A tapered limb piece from a to b with widths wa, wb and round ends. */
function limb(L, a, b, wa, wb, dye, o = {}) {
  const d = sub(b, a), len = Math.hypot(...d) || 1, n = [-d[1] / len, d[0] / len];
  const pts = [add(a, [n[0] * wa / 2, n[1] * wa / 2]), add(b, [n[0] * wb / 2, n[1] * wb / 2]), add(b, [-n[0] * wb / 2, -n[1] * wb / 2]), add(a, [-n[0] * wa / 2, -n[1] * wa / 2])];
  piece(L, pts, dye, { smooth: false, edge: o.edge ?? 6, shade: o.shade });
  // joint caps (the rivet where two hides are pinned)
  for (const [p, w] of [[a, wa], [b, wb]]) { L.beginPath(); L.arc(p[0], p[1], w / 2, 0, 7); L.fillStyle = `rgb(${dye.map((v) => v | 0)})`; L.fill(); L.lineWidth = 5; L.strokeStyle = "rgba(42,22,8,0.9)"; L.stroke(); }
  if (o.holes !== false && len > 60) perforate(L, [lerp2(a, b, 0.2), lerp2(a, b, 0.8)], o.gap ?? 20, o.r ?? 3.6);
  if (o.band) { const m = lerp2(a, b, o.band); carveRing(L, m, (wa + wb) / 4); }
}
const lerp2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
function carveRing(L, p, r) { carve(L, (g) => { g.beginPath(); g.arc(p[0], p[1], r * 0.9, 0, 7); g.arc(p[0], p[1], r * 0.55, 0, 7, true); }); }

/** A hand: palm and thumb along the forearm direction ang; grip 1 closes it round a rod or haft. */
function hand(L, p, ang, dye, grip = 0, size = 1) {
  L.save(); L.translate(p[0], p[1]); L.rotate(ang); L.scale(size, size);
  const fl = lerp(52, 30, grip);
  piece(L, [[-6, -14], [20, -16], [fl, -10], [fl + 6, -2], [fl, 8], [24, 14], [6, 16], [-6, 12]], dye, { edge: 5 });
  piece(L, [[8, -12], [22, -30], [30, -26], [18, -8]], dye, { edge: 4 }); // thumb
  L.restore();
}
function foot(L, p, dye, size = 1) {
  L.save(); L.translate(p[0], p[1]); L.scale(size, size);
  piece(L, [[-24, -16], [10, -20], [44, -6], [52, 2], [-26, 4]], dye, { edge: 5 });
  carveRing(L, [-8, -18], 9);
  L.restore();
}

// ------------------------------------------------------------------ heads
function head(L, j, spec, look = {}) {
  const R = j.B.headR, jaw = clamp01(j.pose.jaw ?? 0);
  L.save();
  L.translate(j.headC[0], j.headC[1]);
  L.rotate(j.headA);
  L.scale(R / 72, R / 72);
  const skin = spec.skin;
  // neck
  piece(L, [[-24, 40], [22, 44], [26, 96], [-20, 96]], skin, { smooth: false, edge: 5 });
  // hair behind the head
  if (spec.hair) piece(L, spec.hair, spec.hairDye ?? DYE.soot, { edge: 5 });
  // jaw: hinged under the ear, opens with pose.jaw
  L.save();
  L.translate(-6, 30); L.rotate(jaw * 0.32); L.translate(6, -30);
  piece(L, [[-8, 28], [50, 32], [70, 38], [64, 56], [42, 70], [6, 66], [-14, 48]], skin, { edge: 5 });
  if (spec.beard) piece(L, spec.beard, DYE.soot, { edge: 4 });
  L.beginPath(); L.moveTo(56, 38); L.quadraticCurveTo(64, 44, 70, 40); L.lineWidth = 6; L.strokeStyle = `rgb(${DYE.lac})`; L.stroke();
  L.restore();
  // face (upper)
  const brow = spec.fierce ? [64, -26] : [60, -22];
  piece(L, [[-58, -36], [-34, -66], [20, -70], [52, -48], brow, [70, -4], [86, 10], [70, 18], [74, 26], [62, 34], [-8, 30], [-56, 20]], skin, { edge: 6 });
  face(L, j.pose, spec, look);
  if (spec.moustache) { L.lineWidth = 7; L.strokeStyle = `rgb(${spec.ink ?? DYE.soot})`; L.beginPath(); L.moveTo(70, 22); L.quadraticCurveTo(52, 34, 40, 20); L.quadraticCurveTo(34, 12, 40, 6); L.stroke(); }
  if (spec.fang) carve(L, (g) => { g.beginPath(); g.moveTo(60, 30); g.lineTo(66, 30); g.lineTo(62, 42); g.closePath(); });
  // ear ornament
  carveRing(L, [-14, 6], 14);
  L.fillStyle = `rgb(${DYE.turmeric})`; L.beginPath(); L.arc(-14, 26, 9, 0, 7); L.fill();
  if (spec.nosering) { L.lineWidth = 3; L.strokeStyle = `rgb(${DYE.turmeric})`; L.beginPath(); L.arc(74, 20, 9, 0.2, 3.6); L.stroke(); }
  // crown or hair knot
  if (spec.crown === "kirita") kirita(L, spec);
  else if (spec.crown === "knot") { piece(L, [[-62, -40], [-40, -76], [-6, -84], [-30, -46]], DYE.soot, { edge: 5 }); rosette(L, -34, -66, 16, 6); L.fillStyle = `rgb(${DYE.lac})`; L.beginPath(); L.arc(-58, -64, 10, 0, 7); L.fill(); }
  else if (spec.crown === "bun") { piece(L, [[-74, -26], [-96, -4], [-86, 26], [-58, 22], [-52, -14]], DYE.soot, { edge: 5 }); for (let i = 0; i < 4; i++) { L.fillStyle = `rgb(${i % 2 ? DYE.pale : DYE.turmeric})`; L.beginPath(); L.arc(-92 + i * 6, -14 + i * 12, 6, 0, 7); L.fill(); } piece(L, [[-56, -50], [-20, -74], [30, -74], [-10, -58]], DYE.soot, { edge: 4 }); }
  L.restore();
}
/**
 * The face, drawn from the pose's face fields (puppet.js FACE): brows, the carved eye and its
 * lid, the pupil's gaze, the mouth's corner and a carved tear. Head-local units, facing +x.
 * look.blink adds a blink's closing to the lid.
 */
function face(L, pose, spec, look = {}) {
  const fierce = !!spec.fierce;
  const up = pose.browUp ?? 0, tilt = pose.browTilt ?? 0, mouth = pose.mouth ?? 0;
  const gaze = pose.gaze ?? 0, gazeY = pose.gazeY ?? 0, tear = clamp01(pose.tear ?? 0);
  const lid0 = pose.lid ?? 0, lid = lid0 >= 0.9 ? 1 : Math.min(1, lid0 + (look.blink ?? 0) * (1 - Math.max(0, lid0)));
  const soot = `rgb(${DYE.soot})`, ink = `rgb(${spec.ink ?? DYE.soot})`; // ink: painted lines, light on a dark hide
  L.lineCap = "round"; L.lineJoin = "round";
  // the eye: a long almond cut through the hide; the upper lid comes down over it
  const top = lid < 0 ? -30 + 10 * lid : lerp(-30, -9, Math.min(1, lid / 0.9)), bot = lid < 0 ? 4 - 6 * lid : 4 - 3 * lid;
  const eye = (g) => { g.beginPath(); g.moveTo(8, -10); g.quadraticCurveTo(34, top, 58, -10); g.quadraticCurveTo(34, bot, 8, -10); g.closePath(); };
  if (lid < 0.9) {
    carve(L, eye);
    L.save(); eye(L); L.clip();
    L.fillStyle = soot;
    const pr = (fierce ? 7 : 6) * (lid < 0 ? 0.85 : 1);
    L.beginPath(); L.arc((fierce ? 40 : 38) + gaze * 9, -11 + gazeY * 4, pr, 0, 7); L.fill();
    L.restore();
    // the lid's edge, heavier as it closes
    L.strokeStyle = ink; L.lineWidth = 3 + 3 * Math.max(0, lid);
    L.beginPath(); L.moveTo(8, -10); L.quadraticCurveTo(34, top, 58, -10); L.stroke();
  } else {
    // shut: the lid line curves down, lashes below it
    L.strokeStyle = ink; L.lineWidth = 5;
    L.beginPath(); L.moveTo(8, -12); L.quadraticCurveTo(34, -2, 58, -12); L.stroke();
    L.lineWidth = 2.5;
    for (const x of [22, 32, 42]) { L.beginPath(); L.moveTo(x, -5.5); L.lineTo(x - 2, 1); L.stroke(); }
  }
  // the eyeline runs back to the ear
  L.strokeStyle = ink; L.lineWidth = 4; L.beginPath(); L.moveTo(8, -10); L.lineTo(-18, -4); L.stroke();
  // the brow: raised or lowered as a whole; tilt drops its front end (anger) or lifts it (sorrow).
  // Moves are large on purpose: a face is a few dozen pixels high in a wide shot.
  const bx = Math.min(-17, -25 - up * 13 + tilt * 15), by = -31 - up * 11 - tilt * 7;
  L.lineWidth = fierce ? 9 : 6.5;
  L.beginPath(); L.moveTo(8, by); L.quadraticCurveTo(36 - tilt * 6, -45 - up * 14 + Math.max(0, tilt) * 9, 62, bx); L.stroke();
  // the mouth: the corner turns up into a smile or down into a frown, the lower lip follows
  const cy = 28 - mouth * 10;
  L.lineWidth = 7; L.strokeStyle = `rgb(${DYE.lac})`;
  L.beginPath(); L.moveTo(56 + Math.abs(mouth) * 2, cy); L.quadraticCurveTo(66, 28 + mouth * 4, 75, 26); L.stroke();
  // a tear: carved, so the lamp shines through it; it runs down the cheek as tear goes 0..1
  if (tear > 0.02) {
    const ty = 4 + tear * 32, tx = 46 - tear * 4;
    carve(L, (g) => {
      g.beginPath(); g.moveTo(48, 2); g.quadraticCurveTo(49, 2 + tear * 15, tx + 2.5, ty - 6); g.lineTo(tx - 2.5, ty - 6); g.quadraticCurveTo(43, 2 + tear * 15, 44, 2); g.closePath();
      g.moveTo(tx, ty - 13); g.quadraticCurveTo(tx + 8.5, ty, tx, ty + 7); g.quadraticCurveTo(tx - 8.5, ty, tx, ty - 13); g.closePath();
    });
  }
}

function kirita(L, spec) {
  const base = spec.crownDye ?? DYE.turmeric, tall = spec.crownTall ?? 1;
  const pts = [[-50, -48], [-40, -100 * tall], [-24, -110 * tall], [-18, -170 * tall], [0, -230 * tall], [18, -170 * tall], [26, -110 * tall], [44, -96 * tall], [52, -50]];
  piece(L, pts, base, { smooth: false, edge: 6, holes: [[[[-36, -70], [40, -70]], 16, 4], [[[-12, -120 * tall], [12, -120 * tall]], 12, 4]] });
  rosette(L, 0, -150 * tall, 20, 8);
  rosette(L, 0, -200 * tall, 10, 6);
  // flames along the crown rim
  for (let i = -2; i <= 2; i++) piece(L, [[i * 18 - 7, -52], [i * 18, -66], [i * 18 + 7, -52]], DYE.lac, { smooth: false, edge: 3 });
}

// ------------------------------------------------------------------ body
function torso(L, j, spec) {
  L.save();
  L.translate(j.hip[0], j.hip[1]); L.rotate(j.lean);
  const L0 = j.B.shoulderY - j.B.hipY; // negative
  const f = spec.female;
  const pts = [[-46, 6], [-40, L0 * 0.36], [-48, L0 * 0.9], [-20, L0 * 1.03], [24, L0 * 1.03], [50, L0 * 0.88],
    ...(f ? [[66, L0 * 0.68], [56, L0 * 0.56], [44, L0 * 0.4]] : [[58, L0 * 0.7], [46, L0 * 0.45]]), [42, L0 * 0.2], [52, 6]];
  piece(L, pts, spec.skin, { edge: 6 });
  // upper cloth: a sash or choli
  if (spec.top) piece(L, spec.top(L0), spec.topDye ?? DYE.lac, { edge: 5, holes: [[[[-30, L0 * 0.62], [44, L0 * 0.62]], 16, 3.4]] });
  // necklace
  perforate(L, [[-10, L0 * 0.98], [20, L0 * 0.86], [44, L0 * 0.8]], 13, 4);
  L.fillStyle = `rgb(${DYE.turmeric})`; L.beginPath(); L.arc(40, L0 * 0.76, 8, 0, 7); L.fill();
  // waist band with rosettes
  piece(L, [[-50, -18], [54, -18], [56, 14], [-50, 14]], spec.bandDye ?? DYE.turmeric, { smooth: false, edge: 4 });
  for (let x = -34; x <= 40; x += 26) rosette(L, x, -2, 10, 6);
  L.restore();
}
/**
 * The lower garment (sari, dhoti, robe). It is the convex hull of the legs it covers, so it
 * follows them in every pose: each leg is a chain of discs (the hide's half-width plus a
 * margin) from the hip down to the hem (spec.skirtLong of the way from knee to ankle, 0 =
 * the knee), plus the hem's flare. A leg can never come through it, kneeling or striding.
 * Returns { poly, hem (hull edges along the hem), cover (points of the covered legs) }.
 */
const CLOTH_MARGIN = 16;
export function garment(j, spec) {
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
function skirt(L, j, spec, g = garment(j, spec)) {
  piece(L, g.poly, spec.cloth, { smooth: false, edge: 6 }); // g.poly is already the draped curve
  // a row of holes just inside the hem, and the border painted along it
  const cx = g.poly.reduce((a, p) => a + p[0], 0) / g.poly.length, cy = g.poly.reduce((a, p) => a + p[1], 0) / g.poly.length;
  const inset = (p, d) => { const v = [cx - p[0], cy - p[1]], n = Math.hypot(...v) || 1; return [p[0] + v[0] / n * d, p[1] + v[1] / n * d]; };
  for (const [a, b] of g.hem) perforate(L, [inset(a, 16), inset(b, 16)], 18, 4);
  // pleats: carved slits fanning from the waist toward the hem
  const mid = lerp2(g.hipB, g.hipF, 0.5), bot = lerp2(g.loF, g.loB, 0.5);
  for (let k = -2; k <= 2; k++) perforate(L, [add(mid, [k * 12, 20]), add(bot, [k * 26, -10])], 22, 3);
  if (spec.border) {
    L.lineWidth = 9; L.strokeStyle = `rgb(${spec.border})`; L.lineCap = "round";
    for (const [a, b] of g.hem) { const p = inset(a, 4), q = inset(b, 4); L.beginPath(); L.moveTo(...p); L.lineTo(...q); L.stroke(); }
  }
}

/** Local units per metre for a character (its stature over its real height). */
export function upmOf(spec) { return stature(spec.bones) / (spec.height ?? 1.7); }
/** World pixels per local unit: how big this character is drawn. */
export function scaleOf(spec, o = {}) { return o.sheetScale ?? (UNIT / upmOf(spec)); }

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
  const sx = sc * face * sq, sy = sc;
  return {
    sc, face,
    toWorld: ([x, y]) => { const qx = x * sx, qy = y * sy; return [X + qx * cr - qy * sr, Y + qx * sr + qy * cr]; },
    toLocal: ([x, y]) => { const dx = x - X, dy = y - Y, qx = dx * cr + dy * sr, qy = -dx * sr + dy * cr; return [qx / sx, qy / sy]; },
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
  const shF = B.shF, lean = pose.lean ?? 0;
  const relF = rotAbout(hand, -lean * 0.5, shF);
  out.handF = [relF[0] - shF[0], relF[1] - shF[1]];
  if (tool.back != null) {
    const hb = [hand[0] - Math.cos(tool.ang) * tool.back * upm, hand[1] - Math.sin(tool.ang) * tool.back * upm];
    const relB = rotAbout(hb, -lean * 0.5, B.shB);
    out.handB = [relB[0] - B.shB[0], relB[1] - B.shB[1]];
  }
  const Bn = { ...B.B };
  const reachable = Math.hypot(hand[0] - shF[0], hand[1] - shF[1]) <= Bn.upper + Bn.fore - 1;
  const arm = ik2(shF[0], shF[1], ...rotAbout([shF[0] + out.handF[0], shF[1] + out.handF[1]], lean * 0.5, shF), Bn.upper, Bn.fore, -1);
  return { pose: out, grip: tool.ang - arm.a2, reachable };
}

/** Draw a character. Returns the solved joints (local space) for props and sounds. */
export function drawPuppet(c, pose, spec, o = {}) {
  const j = solve(pose, spec.bones);
  const turn = pose.turn ?? 1, face = turn < 0 ? -1 : 1, squash = turnSquash(turn);
  const sc = scaleOf(spec, o), upm = upmOf(spec);
  const at = (L) => { L.translate(o.x ?? 540, o.y ?? 1380); L.rotate(pose.rot ?? 0); L.scale(sc * face * squash, sc); };
  const lamp = o.lamp ?? [540, 820];
  const info = { upm, sc, face, t: o.t ?? 0 };
  // a living face blinks; o.blink false (or a shut lid) stops it
  const bl = o.blink === false || (pose.lid ?? 0) >= 0.9 ? null : blinkAt(o.t ?? 0, o.blinkSeed ?? seedOf(o.id ?? spec.height));
  const g = spec.cloth ? garment(j, spec) : null;
  leather(c, (L) => {
    at(L);
    const back = { shade: 0.22 };
    limb(L, j.shB, j.armB.mid, 32, 26, darker(spec.skin, 0.86), { ...back, band: 0.85 });
    limb(L, j.armB.mid, j.armB.end, 26, 18, darker(spec.skin, 0.86), { ...back, band: 0.9 });
    hand(L, j.armB.end, j.armB.a2, darker(spec.skin, 0.86), pose.gripB ?? 0);
    limb(L, add(j.hip, [-8, 0]), j.legB.mid, 44, 30, darker(spec.legDye ?? spec.skin, 0.86), back);
    limb(L, j.legB.mid, j.legB.end, 30, 20, darker(spec.legDye ?? spec.skin, 0.86), { ...back, band: 0.86 });
    foot(L, j.legB.end, darker(spec.legDye ?? spec.skin, 0.86));
    if (spec.behind) spec.behind(L, j, o);
    torso(L, j, spec);
    limb(L, add(j.hip, [8, 0]), j.legF.mid, 44, 30, spec.legDye ?? spec.skin);
    limb(L, j.legF.mid, j.legF.end, 30, 20, spec.legDye ?? spec.skin, { band: 0.86 });
    foot(L, j.legF.end, spec.legDye ?? spec.skin);
    if (g) skirt(L, j, spec, g);
    if (spec.scarf) spec.scarf(L, j, o);
    head(L, j, spec, { blink: bl ? bl.lid : 0 });
    limb(L, j.shF, j.armF.mid, 32, 26, spec.skin, { band: 0.85 });
    limb(L, j.armF.mid, j.armF.end, 26, 18, spec.skin, { band: 0.9 });
    hand(L, j.armF.end, j.armF.a2, spec.skin, pose.gripF ?? 0);
    if (spec.prop) spec.prop(L, j, info);
    if (o.prop) o.prop(L, j, info);
  }, { depth: o.depth ?? 0, lamp, alpha: o.alpha, grow: o.grow, keepAs: o.keepAs, behind: o.behind });
  if (o.id) {
    const soft = (o.depth ?? 0) > 0.35 || (o.alpha ?? 1) < 0.5;
    c.save(); at(c);
    registerSubject(c, o.id, j, { key: o.key ?? true, soft, air: o.air ?? soft, crown: spec.crown === "kirita" ? 240 : 120, face,
      blink: bl ? +bl.since.toFixed(2) : null, bare: g ? bareCount(g) : 0, cloth: g ? g.poly : null,
      depth: +(o.depth ?? 0).toFixed(3), alpha: +Math.min(1, o.alpha ?? 1).toFixed(3), behind: [].concat(o.behind ?? []) });
    c.restore();
    if (!o.sheetScale) {
      // the real-size check: ground to head top of the standing figure is spec.height metres
      c.save(); c.translate(o.x ?? 540, o.y ?? 1380); c.scale(sc, sc);
      registerScale(c, o.id, spec.kind ?? "person", [0, 0], [0, -stature(spec.bones)], spec.height ?? 1.7, { soft });
      c.restore();
    }
  }
  return j;
}

// ------------------------------------------------------------------ cast
export const CAST = {
  savitri: {
    female: true, skin: DYE.skin, cloth: DYE.lac, border: DYE.leaf, legDye: DYE.skin, skirtLong: 0.9, flare: 36,
    crown: "bun", nosering: true, bandDye: DYE.turmeric, height: 1.58, kind: "person",
    top: (L0) => [[-42, L0 * 0.52], [-46, L0 * 0.86], [52, L0 * 0.84], [62, L0 * 0.66], [46, L0 * 0.52]],
    topDye: DYE.leaf,
    scarf: (L, j) => { // the end of the sari over the shoulder, hanging behind
      const s = j.shB, h = j.hip;
      piece(L, [[s[0] - 20, s[1] - 10], [s[0] + 26, s[1] - 6], [h[0] - 40, h[1] + 120], [h[0] - 96, h[1] + 90]], DYE.lac, { smooth: false, edge: 5, holes: [[[[s[0] - 6, s[1] + 30], [h[0] - 66, h[1] + 90]], 18, 4]] });
    },
  },
  satyavan: {
    skin: [214, 186, 120], cloth: DYE.turmeric, border: DYE.lac, crown: "knot", moustache: false, height: 1.72, kind: "person",
    top: (L0) => [[-40, L0 * 0.5], [-20, L0 * 0.98], [10, L0 * 0.98], [46, L0 * 0.44]], topDye: DYE.leaf,
    bones: {},
  },
  yama: {
    skin: DYE.indigo, cloth: DYE.lac, border: DYE.turmeric, crown: "kirita", crownTall: 1.15, crownDye: DYE.turmeric,
    fierce: true, moustache: true, fang: true, ink: DYE.pale, height: 2.15, kind: "deity", legDye: DYE.indigo, bandDye: DYE.lac, flare: 40,
    top: (L0) => [[-44, L0 * 0.46], [-50, L0 * 0.9], [56, L0 * 0.86], [58, L0 * 0.6], [46, L0 * 0.46]], topDye: DYE.turmeric,
    bones: { headR: 96 },
  },
};

/** Yama's noose: a rope from the front hand ending in a loop. open 0..1 swings it wide.
 * Sized in metres through upm (the holder's local units per metre). */
const ROPE = 0.95, LOOP = 0.2; // rope reach and loop half-width in metres
function nooseGeom(ang, open, upm) {
  const a = ang + 0.6 + open * 0.8, R = ROPE * upm, lw = LOOP * upm * (1 + open * 0.5), lh = lw * 0.7;
  const cx = R, cy = R * 0.25 + open * R * 0.3;
  return { a, R, cx, cy, lw, lh };
}
export function noose(L, p, ang, open = 0, upm = 455) {
  const g = nooseGeom(ang, open, upm);
  L.save(); L.translate(p[0], p[1]); L.rotate(g.a);
  L.lineCap = "round"; L.strokeStyle = `rgb(${DYE.soot})`;
  L.lineWidth = 10; L.beginPath(); L.moveTo(0, 0); L.quadraticCurveTo(g.R * 0.45, g.R * 0.3, g.cx - g.lw * 0.9, g.cy); L.stroke();
  L.lineWidth = 9; L.beginPath(); L.ellipse(g.cx, g.cy, g.lw, g.lh, 0.3, 0, 7); L.stroke();
  L.lineWidth = 4; L.strokeStyle = `rgb(${DYE.turmeric})`; L.beginPath(); L.ellipse(g.cx, g.cy, g.lw, g.lh, 0.3, 0, 7); L.stroke();
  L.restore();
}
/** The noose loop's centre in the holder's local space (j: solved joints). */
export function nooseLoop(j, open, upm) {
  const g = nooseGeom(j.armF.a2, open, upm), p = j.armF.end, c = Math.cos(g.a), s = Math.sin(g.a);
  return [p[0] + g.cx * c - g.cy * s, p[1] + g.cx * s + g.cy * c];
}

/** Satyavan's axe, held in the front hand at angle ang; 0.8 m from the hand to the edge.
 * The edge is the axe's working point: AXE_REACH metres from the hand along ang. */
export const AXE_REACH = 0.62;
export function axe(L, p, ang, upm = 573) {
  const k = (AXE_REACH * upm) / 206; // the drawing's edge sits 206 units from the grip
  L.save(); L.translate(p[0], p[1]); L.rotate(ang); L.scale(k, k);
  piece(L, [[-40, -5], [170, -5], [170, 5], [-40, 5]], [120, 72, 30], { smooth: false, edge: 4 / k });
  piece(L, [[140, -10], [190, -46], [206, -10], [206, 18], [190, 40], [140, 12]], DYE.ash, { smooth: false, edge: 5 / k });
  rosette(L, 178, 0, 12, 5);
  registerScale(L, "axe", "axe", [-40, 0], [206, 0], AXE_REACH * 246 / 206);
  L.restore();
}
/** World point of the axe edge for a character placed with place(). */
export function axeEdge(j, P, upm, ang) {
  const L = AXE_REACH * upm, h = j.armF.end;
  return P.toWorld([h[0] + Math.cos(ang) * L, h[1] + Math.sin(ang) * L]);
}
