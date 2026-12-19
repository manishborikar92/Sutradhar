/**
 * The puppets, on the shared rig (puppet.js solve): the whole body in profile, turned one way,
 * head, chest and legs together. The arms hang from shoulders by the spine (the rig's
 * shoulderW), full limbs, big hands and feet, brass rivets at shoulder and elbow, gold
 * armlets and bangles; a draped dhoti on each leg or a sari; a large profile head with a
 * painted almond eye, kohl wing, ear disc and long hair under its crown.
 *
 * Archetype fields (cast.js) the skin reads:
 *   skin, legDye, build, child, female, height, kind
 *   cloth, border, panel, bandDye, dhotiLen (0..1 of the shin; 0.35 a short dhoti), skirtLong
 *     (female: the sari's length down the shin), topDye (a blouse), pallu (the sari's end)
 *   crown: mukuta | kirita | knot | bun | wild | none; crownDye, crownTall; hair, longHair
 *   face: moustache, beard, beardDye, fang, tusks, fierce, eyeRed, tilak, ash, nosering, inkHair
 *   thread (sacred thread), pendant, muzzle (a vanara's), tail, coils + coilDye + belly (a
 *   naga's serpent body), hoods (a fan of cobra hoods behind the head)
 * pose.maw opens the jaw into a cavern (past 1 it outgrows the head); pose.drag (kit/follow.js)
 * swings what hangs: hair, tail, sash, hem, coils.
 */
import { lerp, clamp01, mkCanvas, W, H } from "../core.js";
import { solve, blinkAt, FOOT_TIP, FOOT_HEEL } from "../puppet.js";
import { garment, placement, registerFigure, seedOf, lerp2, upmOf } from "../figure.js";
import { PAL, css, shape, line, dot, beads, shade, tint, inkW, ink, trace } from "./look.js";

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const nrm = (d) => { const l = Math.hypot(...d) || 1; return [-d[1] / l, d[0] / l]; };
const HAIR = [40, 34, 34], HAIRLINE = [88, 80, 78];

/** Shoulder and waist half-widths and the size factor for a spec (local units). */
export function frame(spec) {
  const S = (spec.child ? 0.8 : 1) * (spec.build ?? 1);
  return { sw: (spec.female ? 112 : 134) * S, ww: (spec.female ? 70 : 76) * S, S };
}
/** The shoulder joint's distance from the spine (bones.shoulderW): in profile, close by it. */
export const shoulderOf = (spec) => Math.round(20 * frame(spec).S); // in profile both shoulders sit by the spine

/** Convex hull (monotone chain) of points. */
function hull(P) {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/** A capsule from a to b (widths wa, wb), flat colour, a soft shade down one side, ink round it. */
function capsule(c, a, b, wa, wb, fill) {
  const d = sub(b, a), ang = Math.atan2(d[1], d[0]), n = nrm(d);
  const path = () => { c.beginPath(); c.arc(a[0], a[1], wa / 2, ang + Math.PI / 2, ang - Math.PI / 2); c.arc(b[0], b[1], wb / 2, ang - Math.PI / 2, ang + Math.PI / 2); c.closePath(); };
  path(); c.fillStyle = css(fill); c.fill();
  c.save(); path(); c.clip();
  c.beginPath(); c.moveTo(a[0] - n[0] * wa / 2, a[1] - n[1] * wa / 2); c.lineTo(b[0] - n[0] * wb / 2, b[1] - n[1] * wb / 2);
  c.lineTo(b[0] - n[0] * wb * 0.18, b[1] - n[1] * wb * 0.18); c.lineTo(a[0] - n[0] * wa * 0.18, a[1] - n[1] * wa * 0.18); c.closePath();
  c.fillStyle = css(shade(fill, 0.86)); c.fill(); c.restore();
  path(); ink(c);
}
/** A band (armlet, bangle, hem border) across a limb at k of the way from a to b. */
function band(c, a, b, k, w, bw, dye = PAL.gold) {
  const d = sub(b, a), len = Math.hypot(...d) || 1, u = [d[0] / len, d[1] / len], n = nrm(d), p = lerp2(a, b, k), h = w / 2 + 2;
  shape(c, [add(p, [n[0] * h - u[0] * bw / 2, n[1] * h - u[1] * bw / 2]), add(p, [n[0] * h + u[0] * bw / 2, n[1] * h + u[1] * bw / 2]),
    add(p, [-n[0] * h + u[0] * bw / 2, -n[1] * h + u[1] * bw / 2]), add(p, [-n[0] * h - u[0] * bw / 2, -n[1] * h - u[1] * bw / 2])], dye, { smooth: false, line: 0.7 });
}
/** A brass rivet where two pieces are pinned. */
function rivet(c, p, r, skin) {
  dot(c, p[0], p[1], r, tint(skin, 0.12), { line: 0.6 });
  dot(c, p[0], p[1], r * 0.3, shade(skin, 0.5));
}
/** A hand along the forearm: palm, the four fingers in one piece, a thumb; grip curls it. */
function hand(c, p, ang, fill, grip = 0, size = 1) {
  c.save(); c.translate(p[0], p[1]); c.rotate(ang); c.scale(size, size);
  const f = lerp(1, 0.45, grip);
  shape(c, [[-12, -24], [30, -27], [30 + 50 * f, -20], [38 + 52 * f, -8], [34 + 50 * f, 6], [30 + 42 * f, 16], [30, 22], [-6, 24], [-16, 10]], fill);
  if (grip < 0.6) for (const y of [-10, 0, 9]) line(c, [[36, y], [30 + 44 * f, y + 1]], { w: 0.4 });
  shape(c, [[6, -20], [22, -50], [36, -50], [30, -18]], fill);
  c.restore();
}
function foot(c, p, fill, o = {}) {
  c.save(); c.translate(p[0], p[1]); if (o.rot) c.rotate(o.rot); c.scale(1.15 * (o.k ?? 1), 1.15 * (o.k ?? 1));
  shape(c, [[-38, -30], [10, -36], [50, -18], [78, -8], FOOT_TIP, FOOT_HEEL], fill);
  line(c, [[52, -6], [70, -4]], { w: 0.35 });
  if (o.anklet !== false) { shape(c, [[-30, -46], [16, -48], [18, -34], [-32, -32]], PAL.gold, { smooth: false, line: 0.6 }); beads(c, [[-26, -40], [14, -42]], 12, 3.6, PAL.vermilion); }
  c.restore();
}

// ------------------------------------------------------------------ the head
/** A fan of cobra hoods behind the head (a naga's crown), in the head's 100-unit frame. */
function hoods(c, spec) {
  const n = spec.hoods, dye = spec.coilDye ?? PAL.green, belly = spec.belly ?? PAL.cream;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42;
    c.save(); c.translate(-10, -40); c.rotate(a + Math.PI / 2);
    shape(c, [[0, 10], [-34, -60], [-46, -150], [-24, -210], [0, -224], [24, -210], [46, -150], [34, -60]], dye);
    shape(c, [[0, -30], [-22, -90], [-26, -160], [0, -200], [26, -160], [22, -90]], belly, { line: 0.6 });
    for (const sx of [-1, 1]) dot(c, sx * 11, -170, 7, PAL.ink); // the spectacle mark
    line(c, [[-11, -170], [0, -160], [11, -170]], { w: 0.6 });
    beads(c, [[-40, -100], [-38, -170], [0, -214], [38, -170], [40, -100]], 22, 3.4, PAL.gold);
    c.restore();
  }
}
/** Profile head in a 100-unit frame, facing +x. The neck is drawn by the torso. */
function head(c, j, spec, look) {
  const R = j.B.headR, jaw = clamp01(j.pose.jaw ?? 0), p = j.pose, maw = Math.max(0, p.maw ?? 0), drag = look.drag;
  c.save(); c.translate(j.headC[0], j.headC[1]); c.rotate(j.headA); c.scale(R / 100, R / 100);
  const skin = spec.skin, hair = spec.hair ?? HAIR, long = spec.longHair !== false && spec.crown !== "wild";
  const sway = drag ? [-drag[0] * 0.25 * 100 / R, Math.min(0, -drag[1]) * 0.1 * 100 / R] : [0, 0];
  if (spec.hoods) hoods(c, spec);
  if (spec.crown === "wild") { // a demon's wild mane, flung out behind
    shape(c, [[20, -96], [-30, -150], [-60, -110], [-120, -140], [-110, -70], [-170, -60], [-120, -10], [-160, 50], [-90, 50], [-100, 130], [-40, 70], [-20, 20]], hair);
  }
  if (long) {
    shape(c, [[16, -96], [-46, -100], [-90, -50], [-100, 40], add([-96, 130], sway), add([-80, 196], sway), add([-34, 200], sway), [-30, 120], [-34, 60], [-18, 20], [-10, -30], [14, -62]], hair);
    for (const [x0, x1] of [[-80, -78], [-64, -60], [-48, -46]]) line(c, [[x0, -40], add([x1 - 4, 186], sway)], { w: 0.4, color: HAIRLINE });
  }
  // the face: forehead into a straight nose, small lips, a round chin, jaw back to the ear;
  // the jaw drops with speech (jaw) and opens into a cavern (maw)
  const cj = jaw * 16 + Math.min(1, maw) * 30;
  c.beginPath();
  c.moveTo(12, -96); c.bezierCurveTo(52, -98, 78, -72, 82, -40);
  c.lineTo(112, 4); c.quadraticCurveTo(116, 12, 106, 16); c.lineTo(94, 18);
  c.quadraticCurveTo(100, 22, 98, 28); c.lineTo(90, 32);
  c.quadraticCurveTo(98, 36 + cj * 0.7, 94, 42 + cj);
  c.bezierCurveTo(94, 58 + cj, 84, 74 + cj, 60, 78 + cj * 0.6);
  c.bezierCurveTo(30, 82, 0, 72, -16, 44); c.bezierCurveTo(-36, 10, -30, -60, 12, -96); c.closePath();
  c.fillStyle = css(skin); c.fill(); ink(c);
  if (maw > 0.02) { // the mouth thrown open: a dark red cavern, past 1 bigger than the head
    const k = maw;
    c.save(); c.translate(92, 34);
    shape(c, [[-6, -6], [40 * k, -30 * k], [70 * k, -10 * k], [80 * k, 30 * k], [60 * k, 70 * k], [20 * k, 80 * k], [-10, 20]], PAL.maroon, { line: 0.9 });
    shape(c, [[4, 4], [36 * k, -14 * k], [56 * k, 6 * k], [56 * k, 40 * k], [36 * k, 58 * k], [10 * k, 56 * k]], [40, 10, 14], { line: 0.4 });
    for (let i = 0; i < 5; i++) { const q = lerp2([30 * k, -26 * k], [72 * k, 4 * k], i / 4); shape(c, [q, add(q, [6 * k, 2 * k]), add(q, [2 * k, 14 * k])], PAL.ivory, { smooth: false, line: 0.4 }); }
    c.restore();
  } else if (jaw > 0.06) shape(c, [[84, 32], [93, 33 + cj * 0.4], [86, 38 + cj * 0.8]], PAL.maroon, { smooth: false, line: 0.4 });
  const m = p.mouth ?? 0;
  if (maw <= 0.02) { line(c, [[90, 26], [97, 27]], { w: 0.8, color: PAL.vermilion }); line(c, [[76, 32 - m * 8], [90, 32]], { w: 0.55 }); }
  if (spec.muzzle) { // a vanara's pale muzzle over the mouth and chin
    shape(c, [[56, -2], [96, -6], [122, 10], [124, 34], [108, 50 + cj * 0.6], [76, 56 + cj], [52, 40]], spec.muzzle);
    dot(c, 116, 12, 5, PAL.ink);
    line(c, [[96, 38 + cj * 0.4], [116, 36]], { w: 0.6 });
  }
  if (spec.moustache) line(c, [[96, 22], [84, 28], [70, 22], [70, 14]], { w: 1.3, color: spec.inkHair ?? PAL.ink });
  if (spec.fang) shape(c, [[82, 34], [88, 34], [85, 48]], PAL.ivory, { smooth: false, line: 0.4 });
  if (spec.tusks) shape(c, [[86, 30], [94, 30], [104, 2], [98, 0]], PAL.ivory, { smooth: false, line: 0.5 });
  if (spec.beard) shape(c, [[22, 60], [92, 46 + cj], [88, 84 + cj], [60, 120 + cj], [24, 104]], spec.beardDye ?? HAIR);
  // the eye: a big white almond, the iris under the lid, a heavy lid line into a kohl wing
  const blink = look.blink ?? 0, lid0 = p.lid ?? 0, lid = lid0 >= 0.9 ? 1 : Math.min(1, lid0 + blink * (1 - Math.max(0, lid0)));
  const ex = 54, ey = -18, ew = 50;
  const topY = lid < 0 ? -20 + 8 * lid : lerp(-20, 2, Math.min(1, lid / 0.9)), botY = 14 - (lid < 0 ? 6 * lid : 0);
  const eye = () => { c.beginPath(); c.moveTo(ex - ew / 2, ey); c.quadraticCurveTo(ex - 2, ey + topY * 1.4, ex + ew / 2, ey - 4); c.quadraticCurveTo(ex + 4, ey + botY, ex - ew / 2, ey); c.closePath(); };
  if (lid < 0.92) {
    eye(); c.fillStyle = css(PAL.cream); c.fill();
    c.save(); eye(); c.clip();
    const px = ex + 8 + (p.gaze ?? 0) * 9, py = ey - 4 + (p.gazeY ?? 0) * 5;
    dot(c, px, py, spec.fierce ? 11 : 10, spec.eyeRed ? PAL.vermilion : PAL.ink);
    if (spec.eyeRed) dot(c, px, py, 5, PAL.ink); else dot(c, px + 3, py - 3, 2.6, PAL.cream);
    c.restore();
    c.beginPath(); c.moveTo(ex - ew / 2 - 2, ey + 1); c.quadraticCurveTo(ex - 2, ey + topY * 1.4, ex + ew / 2 + 1, ey - 4);
    c.lineWidth = inkW(c, 1.5 + 0.5 * Math.max(0, lid)); c.strokeStyle = css(PAL.ink); c.stroke();
    c.beginPath(); c.moveTo(ex - ew / 2, ey); c.quadraticCurveTo(ex + 4, ey + botY, ex + ew / 2, ey - 4); c.lineWidth = inkW(c, 0.5); c.stroke();
    line(c, [[ex - ew / 2, ey + 1], [ex - ew / 2 - 24, ey + 8]], { w: 1.3 });
  } else {
    line(c, [[ex - ew / 2, ey - 2], [ex, ey + 8], [ex + ew / 2, ey - 3]], { w: 1.3 });
    line(c, [[ex - ew / 2, ey], [ex - ew / 2 - 24, ey + 8]], { w: 1.2 });
  }
  // the brow: a thick arch; raised, lowered or tilted by the feeling
  const up = p.browUp ?? 0, tl = p.browTilt ?? 0;
  c.beginPath(); c.moveTo(ex - 30, ey - 22 - up * 10 + tl * 4);
  c.quadraticCurveTo(ex - 2 - tl * 4, ey - 44 - up * 12 - Math.max(0, -tl) * 6, ex + 30, ey - 28 - up * 10 + tl * 12);
  c.lineWidth = inkW(c, spec.fierce ? 2.6 : 1.9); c.strokeStyle = css(spec.inkHair ?? PAL.ink); c.lineCap = "round"; c.stroke();
  const tear = clamp01(p.tear ?? 0);
  if (tear > 0.02) shape(c, [[ex, ey + 16 + tear * 30], [ex + 7, ey + 26 + tear * 30], [ex, ey + 33 + tear * 30], [ex - 7, ey + 26 + tear * 30]], [196, 224, 236], { line: 0.4 });
  if (spec.tilak) shape(c, [[66, -94], [74, -94], [72, -62], [68, -62]], PAL.vermilion, { smooth: false, line: 0.4 });
  if (spec.ash) { for (const y of [-82, -72, -62]) line(c, [[34, y + 4], [72, y - 2]], { w: 0.9, color: PAL.cream }); dot(c, 56, -68, 5, PAL.vermilion); }
  if (spec.nosering) { c.beginPath(); c.arc(104, 18, 9, -0.6, 3.6); c.lineWidth = inkW(c, 0.8); c.strokeStyle = css(PAL.gold); c.stroke(); }
  if (long) shape(c, [[14, -98], [-30, -96], [-22, -40], [-12, 6], [6, -20], [10, -60], [30, -82]], hair, { line: 0.8 });
  dot(c, 2, 8, 23, PAL.gold, { line: 0.8 }); dot(c, 2, 8, 10, PAL.vermilion, { line: 0.4 });
  shape(c, [[2, 32], [12, 54], [-8, 54]], PAL.gold, { smooth: false, line: 0.6 });
  crown(c, spec);
  c.restore();
}

/** How far above the head's centre the crown reaches (head units): for the probe's box. */
export const crownTop = (spec) => (spec.crown === "mukuta" || spec.crown === "kirita" ? 300 * (spec.crownTall ?? 1) : spec.hoods ? 260 : 150);

function crown(c, spec) {
  const kind = spec.crown, hair = spec.hair ?? HAIR;
  if (kind === "mukuta") { // a tall jata crown of stacked beaded coils
    const tall = spec.crownTall ?? 1, dye = spec.crownDye ?? [48, 42, 42], top = -300 * tall;
    shape(c, [[-48, -76], [-50, -150 * tall], [-38, -230 * tall], [-14, top + 12], [10, top], [34, top + 14], [52, -230 * tall], [64, -150 * tall], [66, -80]], dye);
    for (let i = 0; i < 7; i++) {
      const k = i / 7, y = lerp(-100, top + 30, k), x0 = lerp(-48, -18, k), x1 = lerp(64, 38, k);
      line(c, [[x0 + 4, y + 10], [(x0 + x1) / 2, y + 16], [x1 - 4, y + 10]], { w: 0.4, color: shade(dye, 0.45) });
      beads(c, [[x0 + 6, y], [(x0 + x1) / 2, y + 6], [x1 - 6, y]], 14, 4.6, spec.beadDye ?? tint(dye, 0.45));
    }
    shape(c, [[-54, -92], [70, -96], [72, -72], [-56, -68]], PAL.gold, { smooth: false });
    beads(c, [[-46, -81], [64, -84]], 14, 3.8, PAL.vermilion);
  } else if (kind === "kirita") { // a tall gold crown with jewels and a flame rim
    const tall = spec.crownTall ?? 1, dye = spec.crownDye ?? PAL.gold;
    const out = [[-56, -78], [-46, -150 * tall], [-26, -160 * tall], [-14, -236 * tall], [6, -310 * tall], [26, -236 * tall], [38, -160 * tall], [58, -150 * tall], [70, -82]];
    shape(c, out, dye, { smooth: false });
    c.save(); trace(c, out, false); c.clip();
    shape(c, [[6, -320 * tall], [80, -320 * tall], [80, -70], [6, -70]], shade(dye, 0.86), { noLine: true, smooth: false }); c.restore();
    trace(c, out, false); ink(c);
    line(c, [[-50, -122 * tall], [64, -124 * tall]], { w: 0.6 });
    beads(c, [[-44, -138 * tall], [58, -140 * tall]], 15, 4.6, PAL.vermilion);
    dot(c, 6, -196 * tall, 16, PAL.vermilion, { line: 0.6 }); dot(c, 6, -196 * tall, 6, PAL.cream);
    for (let i = -2; i <= 2; i++) shape(c, [[i * 24 - 4, -80], [i * 24 + 6, -104], [i * 24 + 16, -80]], PAL.vermilion, { smooth: false, line: 0.5 });
    shape(c, [[-60, -94], [74, -98], [76, -72], [-60, -68]], shade(dye, 0.8), { smooth: false });
    beads(c, [[-52, -82], [68, -85]], 15, 4, PAL.emerald);
  } else if (kind === "knot") { // a top-knot with a flower, hair cropped round the face
    shape(c, [[16, -98], [-26, -102], [-40, -60], [-30, -10], [-12, 6], [-4, -34], [10, -62], [34, -84]], hair, { line: 0.8 });
    shape(c, [[-30, -96], [-22, -146], [18, -150], [30, -110], [0, -98]], hair);
    line(c, [[-14, -134], [16, -136]], { w: 0.4, color: HAIRLINE });
    dot(c, 26, -132, 14, PAL.vermilion, { line: 0.6 }); dot(c, 26, -132, 5, PAL.gold);
    shape(c, [[-26, -104], [26, -106], [28, -94], [-28, -92]], PAL.gold, { smooth: false, line: 0.5 });
  } else if (kind === "bun") { // a shaven brow and the knot at the back (a priest's shikha, a woman's bun)
    shape(c, [[-20, -94], [-60, -84], [-90, -40], [-70, -24], [-36, -40], [-26, -70]], hair, { line: 0.8 });
    shape(c, [[-74, -68], [-112, -84], [-122, -46], [-92, -30]], hair);
    beads(c, [[-112, -68], [-96, -40]], 11, 4.4, spec.female ? PAL.vermilion : PAL.cream);
  }
}

// ------------------------------------------------------------------ the body
/** How much of the lean each height of the spine takes (u: 0 at the hip joint, 1 at the
 *  shoulders): the pelvis tips a little, the waist more and the chest the whole lean, so a body
 *  that bows curves through its back instead of tipping over like a plank. */
const bendAt = (u) => 0.15 + 0.85 * (1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 2));
/** A point on the torso in the figure's local space: u up the spine (0 the hip joint, 1 the
 *  shoulders), w across the body in profile (+ toward the front, the way the figure faces;
 *  - toward the back), the bend applied. */
function torsoPt(j, u, w) {
  const L0 = j.B.shoulderY - j.B.hipY, a = j.lean * bendAt(u), c = Math.cos(a), s = Math.sin(a), y = L0 * u;
  return [j.hip[0] + w * c - y * s, j.hip[1] + w * s + y * c];
}
/** The torso in profile, turned the same way as the head and legs: the front of the body (the
 *  way the figure faces, +) and the back (-) at each height up the spine (u), in local units at
 *  build 1: the seat, the lumbar curve in at the waist, the ribcage and the chest swelling
 *  forward, the shoulder blade behind, the slope of the shoulders into the neck. */
export const PROFILE_M = [[-0.02, 74, -96], [0.15, 70, -82], [0.3, 70, -66], [0.45, 78, -68], [0.6, 92, -76], [0.73, 108, -82], [0.86, 100, -84], [0.95, 76, -76], [1.02, 50, -58], [1.08, 28, -34]];
export const PROFILE_F = [[-0.02, 78, -102], [0.15, 66, -86], [0.32, 56, -58], [0.48, 63, -60], [0.62, 94, -64], [0.72, 112, -66], [0.84, 90, -68], [0.95, 64, -62], [1.02, 44, -48], [1.08, 24, -30]];
/** The front (side 1) or back (side 2) of the torso at height u, scaled by the figure's build. */
export function profileAt(spec, u, side) {
  const T = spec.female ? PROFILE_F : PROFILE_M, { S } = frame(spec);
  if (u <= T[0][0]) return T[0][side] * S;
  for (let i = 1; i < T.length; i++) if (u <= T[i][0]) { const a = T[i - 1], b = T[i]; return lerp(a[side], b[side], (u - a[0]) / (b[0] - a[0])) * S; }
  return T[T.length - 1][side] * S;
}
const frontAt = (spec, u) => profileAt(spec, u, 1), backAt = (spec, u) => profileAt(spec, u, 2);
function torsoBody(c, j, spec) {
  const T = spec.female ? PROFILE_F : PROFILE_M, { S } = frame(spec), P = (u, w) => torsoPt(j, u, w);
  // the neck, under the head: the throat in front, the nape behind
  shape(c, [P(0.9, -34 * S), P(1.2, -26 * S), P(1.2, 28 * S), P(0.9, 36 * S)], spec.skin, { smooth: false });
  const front = T.map(([u, f]) => P(u, f * S)), back = T.map(([u, , b]) => P(u, b * S));
  const pts = front.concat(back.reverse());
  shape(c, pts, spec.skin);
  c.save(); trace(c, pts); c.clip();
  // the back and the far side in shade: a band along the back, softening toward the chest
  shape(c, [...T.map(([u, , b]) => P(u, b * S - 40)), ...T.map(([u, , b]) => P(u, b * S + 34 * S)).reverse()], shade(spec.skin, 0.86), { noLine: true });
  if (spec.female) { // the blouse, over the bust and round the back
    const top = spec.topDye ?? PAL.vermilion;
    shape(c, [P(0.54, -140), P(1.2, -140), P(1.2, 160), P(0.56, 160), P(0.6, frontAt(spec, 0.6) - 10)], top, { line: 0.8, smooth: false });
    beads(c, [P(0.55, backAt(spec, 0.55) + 12), P(0.58, 0), P(0.6, frontAt(spec, 0.6) - 8)], 16, 3.6, PAL.gold);
  }
  c.restore();
  if (!spec.female) {
    // the lower edge of the chest, the nipple, the line of the belly and the navel, all in front
    const f = (u) => frontAt(spec, u);
    c.beginPath(); c.moveTo(...P(0.79, f(0.79) - 52 * S)); c.quadraticCurveTo(...P(0.64, f(0.64) - 26 * S), ...P(0.67, f(0.67) + 1));
    c.lineWidth = inkW(c, 0.55); c.strokeStyle = css(shade(spec.skin, 0.55)); c.stroke();
    dot(c, ...P(0.71, f(0.71) - 12 * S), 4, shade(spec.skin, 0.45));
    c.beginPath(); c.moveTo(...P(0.6, f(0.6) - 22 * S)); c.quadraticCurveTo(...P(0.48, f(0.48) - 16 * S), ...P(0.36, f(0.36) - 18 * S));
    c.lineWidth = inkW(c, 0.4); c.strokeStyle = css(shade(spec.skin, 0.66)); c.stroke();
    // the shoulder blade, a soft curve on the back
    c.beginPath(); c.moveTo(...P(0.92, backAt(spec, 0.92) + 26 * S)); c.quadraticCurveTo(...P(0.8, backAt(spec, 0.8) + 34 * S), ...P(0.68, backAt(spec, 0.68) + 14 * S));
    c.lineWidth = inkW(c, 0.4); c.strokeStyle = css(shade(spec.skin, 0.66)); c.stroke();
  }
  dot(c, ...P(0.4, frontAt(spec, 0.4) - 10 * S), 4.5, shade(spec.skin, 0.45)); // the navel
}
/** What lies over the chest: the sacred thread, the sari's end, the collar of beads. */
function torsoFront(c, j, spec, drag) {
  const { S } = frame(spec), P = (u, w) => torsoPt(j, u, w), f = (u) => frontAt(spec, u), b = (u) => backAt(spec, u);
  // the sacred thread, from over the shoulder down across the chest to the waist in front
  if (spec.thread) { c.beginPath(); c.moveTo(...P(1.0, -26 * S)); c.quadraticCurveTo(...P(0.66, f(0.66) * 0.35), ...P(0.33, f(0.33) - 4)); c.lineWidth = inkW(c, 0.75); c.strokeStyle = css(PAL.cream); c.stroke(); }
  if (spec.female && spec.pallu !== false) { // the sari's end: up over the bust, over the shoulder, falling down the back
    const dye = spec.cloth, sw2 = drag ? [-drag[0] * 0.3, 0] : [0, 0];
    shape(c, [P(0.02, f(0.02) + 4), P(0.5, f(0.5) + 6), P(0.72, f(0.72) + 6), P(0.96, f(0.96) * 0.5), P(1.04, -8 * S), P(0.9, b(0.9) * 0.4), P(0.3, f(0.3) * 0.2)], dye);
    shape(c, [P(1.04, -8 * S), P(0.92, b(0.92) - 6), add(P(0.3, b(0.3) - 30 * S), sw2), add(P(0.38, b(0.38) - 64 * S), sw2)], shade(dye, 0.86));
    line(c, [P(0.04, f(0.04) - 4), P(0.72, f(0.72) - 4), P(0.96, f(0.96) * 0.45)], { w: 1.6, color: spec.border ?? PAL.gold });
  }
  // the collar of beads hangs from the back of the neck round to the chest in front
  const a = P(1.03, -22 * S), m = P(0.92, f(0.92) * 0.55), e = P(0.86, f(0.86) - 6 * S);
  c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m, ...e);
  c.lineWidth = inkW(c, 2.6); c.strokeStyle = css(PAL.ink); c.stroke(); c.lineWidth = inkW(c, 1.6); c.strokeStyle = css(PAL.gold); c.stroke();
  if (spec.pendant !== false) { beads(c, [P(1.0, -10 * S), P(0.93, f(0.93) * 0.5), P(0.87, f(0.87) - 10 * S)], 13, 4.6, PAL.gold, { line: 0.3 }); dot(c, ...P(0.83, f(0.83) - 8 * S), 9, PAL.vermilion, { line: 0.5 }); }
}

/** One leg of the dhoti: cloth from the hip past the knee to the hem, close enough to the leg
 *  to show it, folds and a bordered hem. Returns its outline and the points that build it. */
function dhotiLeg(h, leg, spec, k) {
  const short = (spec.dhotiLen ?? 0.8) < 0.5, hem = lerp2(leg.mid, leg.end, spec.dhotiLen ?? 0.8);
  const W0 = 80 * k, W1 = 56 * k, W2 = short ? 60 * k : 52 * k;
  const side = (a, b, wa, wb, s) => { const n = nrm(sub(b, a)); return [add(a, mul(n, wa * s)), add(b, mul(n, wb * s))]; };
  // at the knee each side is mitred between the thigh's and the shin's, so a bent knee stays
  // wrapped on its outside
  const n1 = nrm(sub(leg.mid, h)), n2 = nrm(sub(hem, leg.mid)), sum = add(n1, n2), sl = Math.hypot(...sum) || 1;
  const kn = [sum[0] / sl, sum[1] / sl];
  const knee = (s) => add(leg.mid, mul(kn, (s * W1) / Math.max(0.5, kn[0] * n1[0] + kn[1] * n1[1])));
  const [a1] = side(h, leg.mid, W0, W1, 1), [, c1] = side(leg.mid, hem, W1, W2, 1), b1 = knee(1);
  const [a2] = side(h, leg.mid, W0, W1, -1), [, c2] = side(leg.mid, hem, W1, W2, -1), b2 = knee(-1);
  // the back of the thigh rounds out a little below the seat
  const t1 = add(lerp2(a1, b1, 0.35), mul(n1, 8 * k));
  return { pts: [add(h, [0, -40 * k]), a1, t1, b1, c1, c2, b2, a2], h, hem, mid: leg.mid, W0, W1, W2, a2, b2, c2 };
}
function drawDhotiLeg(c, D, spec, dye, k) {
  shape(c, D.pts, dye);
  c.save(); trace(c, D.pts); c.clip();
  const n = nrm(sub(D.hem, D.h));
  shape(c, [D.a2, D.b2, D.c2, add(D.c2, mul(n, 20 * k)), add(D.b2, mul(n, 22 * k)), add(D.a2, mul(n, 24 * k))], shade(dye, 0.84), { noLine: true, smooth: false });
  // folds: from the hip round the thigh, and gathered at the knee
  for (const f of [-0.5, 0.05, 0.5]) {
    const p0 = add(D.h, mul(n, D.W0 * f)), p1 = add(D.mid, mul(n, D.W1 * (f + 0.25))), p2 = add(lerp2(D.mid, D.hem, 0.6), mul(n, D.W2 * f));
    c.beginPath(); c.moveTo(...p0); c.quadraticCurveTo(...p1, ...p2); c.lineWidth = inkW(c, 0.4); c.strokeStyle = css(shade(dye, 0.55)); c.stroke();
  }
  c.restore();
  band(c, D.mid, D.hem, 0.94, D.W2 * 2.0, 16 * k, spec.border ?? PAL.gold);
}
/** The dhoti's wrap round the hips, seen from the side (the legs are in profile): the seat
 *  behind, the belly in front, from the waist down into the thighs. Its lower edge is left
 *  without a line so it runs on into the legs as one cloth. */
function hipWrap(c, j, spec, dye) {
  const { S } = frame(spec), hd = 92 * S, L0 = j.B.shoulderY - j.B.hipY, tilt = j.lean * bendAt(0), co = Math.cos(tilt), si = Math.sin(tilt);
  const P = ([x, y]) => [j.hip[0] + x * co - y * si, j.hip[1] + x * si + y * co];
  const top = L0 * 0.31;
  const front = [[hd * 0.8, top], [hd * 1.02, L0 * 0.12], [hd * 0.92, 50 * S]].map(P), back = [[-hd * 1.0, 70 * S], [-hd * 1.26, L0 * 0.06], [-hd * 0.9, top]].map(P);
  const pts = [...front, ...back];
  shape(c, pts, dye, { noLine: true });
  c.save(); trace(c, pts); c.clip();
  shape(c, [P([-hd * 1.4, top]), P([-hd * 0.3, top]), P([-hd * 0.45, 60]), P([-hd * 1.4, 60])], shade(dye, 0.86), { noLine: true });
  for (const f of [-0.6, -0.1, 0.4]) line(c, [P([hd * f, top + 10]), P([hd * (f + 0.18), 30 * S])], { w: 0.4, color: shade(dye, 0.55) });
  c.restore();
  // the outline: down the front and up the back, open along the bottom
  const smoothLine = (Q) => { c.beginPath(); c.moveTo(...Q[0]); for (let i = 1; i < Q.length - 1; i++) { const m = lerp2(Q[i], Q[i + 1], 0.5); c.quadraticCurveTo(...Q[i], ...m); } c.lineTo(...Q[Q.length - 1]); ink(c); };
  smoothLine([lerp2(back[2], front[0], 0.5), front[0], front[1], front[2]]);
  smoothLine([back[0], back[1], back[2], lerp2(back[2], front[0], 0.5)]);
}
/** The waistband, its medallion, the pleated front fall (hanging straight down whatever the
 *  body does) and the bead chain. down: the way down in the figure's local space. */
function waist(c, j, spec, drag, down) {
  const { S } = frame(spec), P = (u, w) => torsoPt(j, u, w);
  const f0 = frontAt(spec, 0.24) + 12, f1 = frontAt(spec, 0.36) + 8, b0 = backAt(spec, 0.24) - 14, b1 = backAt(spec, 0.36) - 8;
  shape(c, [P(0.36, b1), P(0.36, f1), P(0.24, f0), P(0.24, b0)], spec.bandDye ?? spec.panel ?? PAL.vermilion, { smooth: false });
  line(c, [P(0.345, b1), P(0.345, f1)], { w: 1.4, color: PAL.gold }); line(c, [P(0.255, b0), P(0.255, f0)], { w: 1.4, color: PAL.gold });
  // the pleated fall hangs from the front of the waist, straight down whatever the body does
  if (spec.panel && !spec.female) {
    const L = (spec.dhotiLen ?? 0.8) < 0.5 ? 150 * S : 240 * S, a0 = 18 * S, a1 = 30 * S, top = P(0.27, f0 - 22 * S);
    const sway = drag ? -drag[0] * 0.2 : 0, d = [down[0] + sway / L, down[1]], dl = Math.hypot(...d) || 1, u = [d[0] / dl, d[1] / dl], n = [-u[1], u[0]];
    const at = (k, w) => add(add(top, mul(u, L * k)), mul(n, w));
    shape(c, [at(0, -a0), at(0, a0), at(1, a1), at(1, -a1)], spec.panel, { smooth: false });
    shape(c, [at(0.9, -a1), at(0.9, a1), at(1, a1), at(1, -a1)], spec.border ?? PAL.gold, { smooth: false, line: 0.6 });
    for (const x of [-0.5, 0, 0.5]) line(c, [at(0.05, x * a0), at(0.88, x * a1)], { w: 0.45, color: shade(spec.panel, 0.55) });
  }
  const mc = P(0.3, f0 - 14 * S);
  dot(c, ...mc, 24 * S, PAL.gold, { line: 0.9 }); dot(c, ...mc, 14 * S, shade(PAL.gold, 0.8), { line: 0.5 }); dot(c, ...mc, 6.5 * S, PAL.vermilion);
  // a bead chain swags from the back of the band down over the hip and up to the medallion
  if (!spec.child) { c.beginPath(); c.moveTo(...P(0.27, b0 * 0.7)); c.quadraticCurveTo(...P(0.06, (b0 + f0) * 0.1), ...P(0.27, f0 - 34 * S)); c.setLineDash([inkW(c, 2.2), inkW(c, 1.8)]); c.lineWidth = inkW(c, 1.6); c.strokeStyle = css(PAL.gold); c.stroke(); c.setLineDash([]); }
}
/** A bare leg from the hip joint: the thigh tapering to the knee, the calf swelling behind the
 *  shin and narrowing to the ankle. */
function legShape(c, h, leg, fill, k, thigh = true) {
  const seg = (a, b, wa, wm, wb, bulge) => {
    const n = nrm(sub(b, a)), m = lerp2(a, b, 0.32);
    return { L: [add(a, mul(n, wa)), add(m, mul(n, wm + bulge)), add(b, mul(n, wb))], R: [add(a, mul(n, -wa)), add(m, mul(n, -wm)), add(b, mul(n, -wb))] };
  };
  const ankle = add(leg.end, [0, -26 * k]);
  if (thigh) {
    const T = seg(h, leg.mid, 46 * k, 42 * k, 32 * k, 4 * k);
    shape(c, [...T.L, ...T.R.reverse()], fill);
  }
  const C = seg(leg.mid, ankle, 32 * k, 30 * k, 19 * k, 9 * k);
  shape(c, [...C.L, ...C.R.reverse()], fill);
}

/** An arm from its shoulder joint: upper arm, forearm, hand; rivets and gold bands. */
function arm(c, sh, a, skin, grip, k) {
  capsule(c, sh, a.mid, 74 * k, 58 * k, skin);
  capsule(c, a.mid, a.end, 56 * k, 42 * k, skin);
  band(c, sh, a.mid, 0.3, 62 * k, 16 * k); band(c, a.mid, a.end, 0.84, 44 * k, 14 * k);
  hand(c, a.end, a.a2, skin, grip, 1.0 * k);
  rivet(c, sh, 9, skin); rivet(c, a.mid, 8, skin);
}

/** A dhoti's two legs and its hip wrap for solved joints j: { legs, g }, where g is what the
 *  probe is told is cloth (poly: the outline of both legs and the wrap; cover: points along the
 *  bare legs from the hip to the hem, every one of which must lie inside it). */
export function dhotiCloth(j, spec) {
  const { S } = frame(spec), hB = add(j.hip, [-22 * S, 0]), hF = add(j.hip, [22 * S, 0]);
  const legs = [dhotiLeg(hB, j.legB, spec, S), dhotiLeg(hF, j.legF, spec, S)], cover = [];
  for (const [h, leg, D] of [[hB, j.legB, legs[0]], [hF, j.legF, legs[1]]]) {
    for (let i = 0; i <= 6; i++) {
      const k = i / 6, a = k < 0.5 ? h : leg.mid, b = k < 0.5 ? leg.mid : D.hem, kk = k < 0.5 ? k * 2 : (k - 0.5) * 1.9, p = lerp2(a, b, kk), n = nrm(sub(b, a)), w = lerp(40, 26, k) * S;
      cover.push(p, add(p, mul(n, w)), add(p, mul(n, -w)));
    }
  }
  const hd = 92 * S, L0 = j.B.shoulderY - j.B.hipY;
  const wrap = [[hd * 0.8, L0 * 0.31], [hd * 1.02, L0 * 0.12], [hd * 0.92, 50 * S], [-hd, 70 * S], [-hd * 1.26, L0 * 0.06], [-hd * 0.9, L0 * 0.31]].map(([x, y]) => add(j.hip, [x, y]));
  return { legs, g: { poly: hull(legs[0].pts.concat(legs[1].pts, wrap)), cover } };
}

/** The sari's skirt: the garment hull to the ankle, pleats in front, a gold border at the hem. */
function sari(c, spec, g) {
  shape(c, g.poly, spec.cloth, { smooth: false });
  const cx = g.poly.reduce((a, p) => a + p[0], 0) / g.poly.length, cy = g.poly.reduce((a, p) => a + p[1], 0) / g.poly.length;
  const inset = (p, d) => { const v = [cx - p[0], cy - p[1]], n = Math.hypot(...v) || 1; return [p[0] + v[0] / n * d, p[1] + v[1] / n * d]; };
  c.save(); trace(c, g.poly, false); c.clip();
  const top = lerp2(g.hipB, g.hipF, 0.6), bot = lerp2(g.loF, g.loB, 0.4);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) { c.beginPath(); c.moveTo(...add(top, [k * 12, 30])); c.lineTo(...add(bot, [k * 22, 20])); c.lineWidth = inkW(c, 0.45); c.strokeStyle = css(shade(spec.cloth, 0.55)); c.stroke(); }
  for (const [a, b] of g.hem) line(c, [inset(a, 14), inset(b, 14)], { w: 3.4, color: spec.border ?? PAL.gold });
  c.restore();
  trace(c, g.poly, false); ink(c);
}
/** A naga's serpent body from the hip: a tapering scaled tube that sinks to the ground and
 *  curls behind, its belly banded. Drawn instead of legs. */
function coils(c, j, spec, drag) {
  const { ww } = frame(spec), dye = spec.coilDye ?? PAL.green, belly = spec.belly ?? PAL.cream;
  const sw = drag ? [-drag[0] * 0.5, -drag[1] * 0.2] : [0, 0];
  const P = [j.hip, add(j.hip, [30, 160]), [10, -150], [-90, -40], [-230, -26], add([-350, -70], mul(sw, 0.6)), add([-400, -170], sw), add([-360, -250], sw)];
  const pts = [];
  for (let i = 0; i < P.length - 1; i++) for (let s = 0; s < 6; s++) pts.push(lerp2(P[i], P[i + 1], s / 6));
  pts.push(P[P.length - 1]);
  const width = (k) => lerp(ww * 2.1, 22, Math.pow(k, 0.8));
  const L = [], R = [];
  pts.forEach((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], n = nrm(sub(q, o)), w = width(i / (pts.length - 1)) / 2; L.push(add(p, mul(n, w))); R.push(add(p, mul(n, -w))); });
  shape(c, L.concat(R.reverse()), dye);
  R.reverse();
  for (let i = 3; i < pts.length - 2; i += 3) { // scale bands and the belly stripe
    line(c, [L[i], R[i]], { w: 0.5, color: shade(dye, 0.55) });
    dot(c, lerp2(L[i], R[i], 0.3)[0], lerp2(L[i], R[i], 0.3)[1], 5, PAL.gold);
  }
  const B = pts.map((p, i) => lerp2(p, R[i], 0.55));
  line(c, B, { w: 2.4, color: belly });
}
/** A vanara's tail: from the base of the back, curving up behind, swinging late (drag). */
function tail(c, j, spec, drag) {
  const sw = drag ? [-drag[0] * 0.7, -drag[1] * 0.3] : [0, 0], fur = shade(spec.skin, 0.92);
  const P = [add(j.hip, [-40, 10]), add(j.hip, [-200, 60]), add(add(j.hip, [-320, -180]), mul(sw, 0.5)), add(add(j.hip, [-240, -420]), sw), add(add(j.hip, [-160, -440]), sw)];
  c.beginPath(); c.moveTo(...P[0]); c.bezierCurveTo(...P[1], ...P[2], ...P[3]); c.quadraticCurveTo(...lerp2(P[3], P[4], 0.2), ...P[4]);
  c.lineCap = "round"; c.lineWidth = 44 + inkW(c, 2); c.strokeStyle = css(PAL.ink); c.stroke();
  c.lineWidth = 44; c.strokeStyle = css(fur); c.stroke();
  dot(c, P[4][0], P[4][1], 30, fur, { line: 1 });
}

const POOL = [];
let level = 0;
const layer = (i) => (POOL[i] ??= mkCanvas(W, H));

/** Draw a character. Returns the solved joints (local space). o: { t, x, y, depth, alpha, id,
 *  prop, air, size, env, sheetScale, blink, blinkSeed, behind, key } */
export function drawFigure(c, pose, spec, o = {}) {
  const j = solve(pose, spec.bones);
  const { sc, face, at } = placement(pose, spec, o), upm = upmOf(spec);
  const info = { upm, sc, face, t: o.t ?? 0 };
  const bl = o.blink === false || (pose.lid ?? 0) >= 0.9 ? null : blinkAt(o.t ?? 0, o.blinkSeed ?? seedOf(o.id ?? spec.height));
  const drag = pose.drag ?? null, { S } = frame(spec);
  // what the probe is told is cloth: the sari's hull, or the dhoti's legs and wrap
  let g = null, legsCloth = null;
  if (spec.cloth && spec.female) g = garment(j, spec, drag);
  else if (spec.cloth && !spec.coils) ({ g, legs: legsCloth } = dhotiCloth(j, spec));
  const depth = clamp01(o.depth ?? 0), alpha = o.alpha ?? 1, off = depth > 0.01 || alpha < 0.999;
  const cv = off ? layer(level++) : null, L = off ? cv.getContext("2d") : c;
  try {
    if (off) { L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, W, H); L.setTransform(c.getTransform()); }
    L.save(); at(L);
    const skin = spec.skin, legs = spec.legDye ?? skin, cloth = spec.cloth;
    if (spec.behind) spec.behind(L, j, o);
    if (spec.tail) tail(L, j, spec, drag);
    arm(L, j.shB, j.armB, shade(skin, 0.9), pose.gripB ?? 0, S);
    if (spec.coils) coils(L, j, spec, drag);
    else {
      const hB = add(j.hip, [-22 * S, 0]), hF = add(j.hip, [22 * S, 0]);
      legShape(L, hB, j.legB, shade(legs, 0.9), S);
      foot(L, j.legB.end, shade(legs, 0.9), { k: Math.max(0.85, S), rot: pose.rollB ?? 0 });
      if (legsCloth) drawDhotiLeg(L, legsCloth[0], spec, shade(cloth, 0.9), S);
      legShape(L, hF, j.legF, legs, S);
      foot(L, j.legF.end, legs, { k: Math.max(0.85, S), rot: pose.rollF ?? 0 });
      if (legsCloth) drawDhotiLeg(L, legsCloth[1], spec, cloth, S);
      if (spec.female && g) sari(L, spec, g);
    }
    torsoBody(L, j, spec);
    if (legsCloth) hipWrap(L, j, spec, cloth);
    const down = [face * Math.sin(pose.rot ?? 0), Math.cos(pose.rot ?? 0)];
    if (cloth || spec.panel) waist(L, j, spec, drag, down);
    if (spec.scarf) spec.scarf(L, j, o);
    head(L, j, spec, { blink: bl ? bl.lid : 0, drag });
    torsoFront(L, j, spec, drag);
    arm(L, j.shF, j.armF, skin, pose.gripF ?? 0, S);
    if (spec.prop) spec.prop(L, j, info);
    if (o.prop) o.prop(L, j, info);
    L.restore();
    if (off) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = alpha * (1 - depth * 0.7);
      c.filter = depth > 0.01 ? `blur(${(depth * 18).toFixed(1)}px)` : "none";
      c.drawImage(cv, 0, 0); c.restore();
    }
  } finally { if (off) level--; }
  const soft = depth > 0.35 || alpha < 0.5;
  registerFigure(c, at, spec, j, o, { g, bl, soft, face, crown: crownTop(spec) * j.B.headR / 100 });
  return j;
}
