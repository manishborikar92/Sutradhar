/**
 * The puppets, on the shared rig (puppet.js solve): the classical Bommalata convention, chest
 * from the front, head and legs in profile. Broad shoulders (the rig's shoulderW) with the arms
 * hanging from them, full limbs, big hands and feet, brass rivets at shoulder and elbow, gold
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
import { solve, blinkAt } from "../puppet.js";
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
/** The shoulder joint's distance from the spine that the drawn chest needs (bones.shoulderW). */
export const shoulderOf = (spec) => Math.round(frame(spec).sw * 0.8);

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
  c.save(); c.translate(p[0], p[1]); c.scale(1.15 * (o.k ?? 1), 1.15 * (o.k ?? 1));
  shape(c, [[-38, -30], [10, -36], [50, -18], [78, -8], [80, 4], [-40, 6]], fill);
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
function torsoBody(c, j, spec) {
  c.save(); c.translate(j.hip[0], j.hip[1]); c.rotate(j.lean);
  const L0 = j.B.shoulderY - j.B.hipY, { sw, ww } = frame(spec), ny = L0;
  shape(c, [[-30, ny - 60], [30, ny - 60], [34, ny + 30], [-34, ny + 30]], spec.skin, { smooth: false });
  const pts = [[-ww, 10], [-ww * 0.96, L0 * 0.34], [-sw * 0.8, L0 * 0.72], [-sw, L0 * 0.9], [-sw * 0.86, L0 * 1.03], [-32, L0 * 1.08], [32, L0 * 1.08],
    [sw * 0.86, L0 * 1.03], [sw, L0 * 0.9], [sw * 0.8, L0 * 0.72], [ww * 0.96, L0 * 0.34], [ww, 10]];
  shape(c, pts, spec.skin);
  c.save(); trace(c, pts); c.clip();
  shape(c, [[-sw * 1.2, 20], [-sw * 1.2, L0 * 1.2], [-sw * 0.66, L0 * 1.2], [-ww * 0.72, 20]], shade(spec.skin, 0.88), { noLine: true, smooth: false });
  if (spec.female) { // the blouse
    const top = spec.topDye ?? PAL.vermilion;
    shape(c, [[-sw * 1.2, L0 * 0.5], [sw * 1.2, L0 * 0.5], [sw * 1.2, L0 * 1.0], [20, L0 * 0.94], [-20, L0 * 0.94], [-sw * 1.2, L0 * 1.0]], top, { smooth: false, line: 0.8 });
    beads(c, [[-sw * 0.9, L0 * 0.54], [sw * 0.9, L0 * 0.54]], 16, 3.6, PAL.gold);
  }
  c.restore();
  if (!spec.female) {
    c.beginPath(); c.moveTo(-sw * 0.62, L0 * 0.7); c.quadraticCurveTo(-sw * 0.3, L0 * 0.56, 0, L0 * 0.66); c.quadraticCurveTo(sw * 0.3, L0 * 0.56, sw * 0.62, L0 * 0.7);
    c.lineWidth = inkW(c, 0.55); c.strokeStyle = css(shade(spec.skin, 0.5)); c.stroke();
    for (const sx of [-1, 1]) dot(c, sx * sw * 0.36, L0 * 0.7, 4, shade(spec.skin, 0.45));
  }
  dot(c, 0, L0 * 0.2, 4.5, shade(spec.skin, 0.45));
  c.restore();
}
/** What lies over the chest: the sacred thread, the sari's end, the collar of beads. */
function torsoFront(c, j, spec, drag) {
  c.save(); c.translate(j.hip[0], j.hip[1]); c.rotate(j.lean);
  const L0 = j.B.shoulderY - j.B.hipY, { sw, ww } = frame(spec);
  if (spec.thread) { c.beginPath(); c.moveTo(-sw * 0.7, L0 * 1.02); c.quadraticCurveTo(-sw * 0.1, L0 * 0.5, ww * 0.85, -10); c.lineWidth = inkW(c, 0.75); c.strokeStyle = css(PAL.cream); c.stroke(); }
  if (spec.female && spec.pallu !== false) { // the sari's end, over the chest and the back shoulder, falling behind
    const dye = spec.cloth, sw2 = drag ? [-drag[0] * 0.3, 0] : [0, 0];
    shape(c, [[ww * 0.9, 0], [ww * 0.4, -20], [-sw * 0.9, L0 * 0.92], [-sw * 0.7, L0 * 1.06], [-sw * 0.5, L0 * 1.0]], dye);
    shape(c, [[-sw * 0.9, L0 * 0.92], [-sw * 0.7, L0 * 1.06], add([-sw * 1.3, L0 * 0.3], sw2), add([-sw * 1.5, L0 * 0.36], sw2)], shade(dye, 0.86));
    line(c, [[ww * 0.9 - 8, 4], [-sw * 0.5 - 8, L0 * 1.0 - 4]], { w: 1.6, color: spec.border ?? PAL.gold });
  }
  const y = L0 * 1.02;
  c.beginPath(); c.moveTo(-36, y); c.quadraticCurveTo(0, y + 34, 36, y);
  c.lineWidth = inkW(c, 2.6); c.strokeStyle = css(PAL.ink); c.stroke(); c.lineWidth = inkW(c, 1.6); c.strokeStyle = css(PAL.gold); c.stroke();
  if (spec.pendant !== false) { beads(c, [[-40, y + 10], [-20, y + 36], [0, y + 44], [20, y + 36], [40, y + 10]], 13, 4.6, PAL.gold, { line: 0.3 }); dot(c, 0, y + 48, 9, PAL.vermilion, { line: 0.5 }); }
  c.restore();
}

/** One leg of the dhoti: a baggy cloth tube from the hip past the knee, folds, a bordered hem.
 *  Returns its outline (for the cloth the probe is told about). */
function dhotiLeg(h, leg, spec, k) {
  const hem = lerp2(leg.mid, leg.end, spec.dhotiLen ?? 0.8);
  const side = (a, b, wa, wb, s) => { const n = nrm(sub(b, a)); return [add(a, mul(n, wa * s)), add(b, mul(n, wb * s))]; };
  const W0 = 84 * k, W1 = 78 * k, W2 = (spec.dhotiLen ?? 0.8) < 0.5 ? 74 * k : 56 * k;
  // at the knee each side is mitred between the thigh's and the shin's, so a bent knee stays
  // wrapped on its outside (the side the cloth is pulled taut over)
  const n1 = nrm(sub(leg.mid, h)), n2 = nrm(sub(hem, leg.mid)), sum = add(n1, n2), sl = Math.hypot(...sum) || 1;
  const kn = [sum[0] / sl, sum[1] / sl];
  const knee = (s) => add(leg.mid, mul(kn, (s * W1) / Math.max(0.5, kn[0] * n1[0] + kn[1] * n1[1])));
  const [a1] = side(h, leg.mid, W0, W1, 1), [, c1] = side(leg.mid, hem, W1, W2, 1), b1 = knee(1);
  const [a2] = side(h, leg.mid, W0, W1, -1), [, c2] = side(leg.mid, hem, W1, W2, -1), b2 = knee(-1);
  return { pts: [add(h, [0, -30 * k]), a1, b1, c1, c2, b2, a2], h, hem, mid: leg.mid, W0, W1, W2, a2, b2, c2 };
}
function drawDhotiLeg(c, D, spec, dye, k) {
  shape(c, D.pts, dye);
  c.save(); trace(c, D.pts); c.clip();
  const n = nrm(sub(D.hem, D.h));
  shape(c, [D.a2, D.b2, D.c2, add(D.c2, mul(n, 26 * k)), add(D.b2, mul(n, 30 * k)), add(D.a2, mul(n, 30 * k))], shade(dye, 0.84), { noLine: true, smooth: false });
  for (const f of [-0.45, 0, 0.45]) {
    const p0 = add(D.h, mul(n, D.W0 * f)), p1 = add(D.mid, mul(n, D.W1 * (f + 0.15))), p2 = add(D.hem, mul(n, D.W2 * f));
    c.beginPath(); c.moveTo(...p0); c.quadraticCurveTo(...p1, ...p2); c.lineWidth = inkW(c, 0.45); c.strokeStyle = css(shade(dye, 0.55)); c.stroke();
  }
  c.restore();
  band(c, D.mid, D.hem, 0.93, D.W2 * 2.05, 22 * k, spec.border ?? PAL.gold);
}
/** The hip wrap, the belt, the front sash, the medallion and the bead chain. */
function waist(c, j, spec, drag) {
  c.save(); c.translate(j.hip[0], j.hip[1]); c.rotate(j.lean);
  const { ww, S } = frame(spec), cloth = spec.cloth;
  if (cloth && !spec.female) {
    shape(c, [[-ww - 14, -20], [ww + 14, -20], [ww + 26, 70 * S], [0, 96 * S], [-ww - 26, 70 * S]], cloth);
    line(c, [[-ww * 0.7, 20], [-ww * 0.2, 80 * S]], { w: 0.45, color: shade(cloth, 0.55) });
    line(c, [[ww * 0.7, 20], [ww * 0.2, 80 * S]], { w: 0.45, color: shade(cloth, 0.55) });
  }
  shape(c, [[-ww - 8, -30], [ww + 8, -30], [ww + 10, 14], [-ww - 10, 14]], spec.bandDye ?? spec.panel ?? PAL.vermilion, { smooth: false });
  line(c, [[-ww - 8, -24], [ww + 8, -24]], { w: 1.4, color: PAL.gold }); line(c, [[-ww - 8, 8], [ww + 8, 8]], { w: 1.4, color: PAL.gold });
  if (spec.panel) {
    const L = (spec.dhotiLen ?? 0.8) < 0.5 ? 150 * S : 250 * S, w0 = 34 * S, w1 = 50 * S, sw = drag ? -drag[0] * 0.2 : 0;
    shape(c, [[-w0, 6], [w0, 6], [w1 + sw, L], [-w1 + sw, L]], spec.panel, { smooth: false });
    shape(c, [[-w1 + sw, L - 22 * S], [w1 + sw, L - 22 * S], [w1 + sw, L], [-w1 + sw, L]], spec.border ?? PAL.gold, { smooth: false, line: 0.6 });
    for (const x of [-0.5, 0, 0.5]) line(c, [[x * w0, 20], [x * w1 + sw, L - 26 * S]], { w: 0.45, color: shade(spec.panel, 0.55) });
  }
  dot(c, 0, -8, 30 * S, PAL.gold, { line: 0.9 }); dot(c, 0, -8, 18 * S, shade(PAL.gold, 0.8), { line: 0.5 }); dot(c, 0, -8, 8 * S, PAL.vermilion);
  if (!spec.child) { c.beginPath(); c.moveTo(-ww - 10, 0); c.quadraticCurveTo(-ww * 0.5, 120 * S, -30 * S, 10); c.setLineDash([inkW(c, 2.2), inkW(c, 1.8)]); c.lineWidth = inkW(c, 1.6); c.strokeStyle = css(PAL.gold); c.stroke(); c.setLineDash([]); }
  c.restore();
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

/** An arm from its shoulder joint: upper arm, forearm, hand; rivets and gold bands. */
function arm(c, sh, a, skin, grip, k) {
  capsule(c, sh, a.mid, 86 * k, 70 * k, skin);
  capsule(c, a.mid, a.end, 68 * k, 52 * k, skin);
  band(c, sh, a.mid, 0.3, 72 * k, 18 * k); band(c, a.mid, a.end, 0.84, 54 * k, 16 * k);
  hand(c, a.end, a.a2, skin, grip, 1.12 * k);
  rivet(c, sh, 12, skin); rivet(c, a.mid, 11, skin);
}

/** A dhoti's two baggy legs and its hip wrap for solved joints j: { legs, g }, where g is what
 *  the probe is told is cloth (poly: the outline of both legs and the wrap; cover: points along
 *  the bare legs from the hip to the hem, every one of which must lie inside it). */
export function dhotiCloth(j, spec) {
  const { S, ww } = frame(spec), hB = add(j.hip, [-22 * S, 0]), hF = add(j.hip, [22 * S, 0]);
  const legs = [dhotiLeg(hB, j.legB, spec, S), dhotiLeg(hF, j.legF, spec, S)], cover = [];
  for (const [h, leg, D] of [[hB, j.legB, legs[0]], [hF, j.legF, legs[1]]]) {
    for (let i = 0; i <= 6; i++) {
      const k = i / 6, a = k < 0.5 ? h : leg.mid, b = k < 0.5 ? leg.mid : D.hem, kk = k < 0.5 ? k * 2 : (k - 0.5) * 1.9, p = lerp2(a, b, kk), n = nrm(sub(b, a)), w = lerp(48, 30, k) * S;
      cover.push(p, add(p, mul(n, w)), add(p, mul(n, -w)));
    }
  }
  const wrap = [[-1, -20], [1, -20], [1, 70], [-1, 70]].map(([sx, y]) => add(j.hip, [sx * (ww + 26), y * S]));
  return { legs, g: { poly: hull(legs[0].pts.concat(legs[1].pts, wrap)), cover } };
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
      capsule(L, add(j.hip, [-22 * S, 0]), j.legB.mid, 96 * S, 74 * S, shade(legs, 0.9));
      capsule(L, j.legB.mid, add(j.legB.end, [0, -26 * S]), 74 * S, 54 * S, shade(legs, 0.9));
      foot(L, j.legB.end, shade(legs, 0.9), { k: Math.max(0.85, S) });
      if (legsCloth) drawDhotiLeg(L, legsCloth[0], spec, shade(cloth, 0.9), S);
      capsule(L, add(j.hip, [22 * S, 0]), j.legF.mid, 96 * S, 74 * S, legs);
      capsule(L, j.legF.mid, add(j.legF.end, [0, -26 * S]), 74 * S, 54 * S, legs);
      foot(L, j.legF.end, legs, { k: Math.max(0.85, S) });
      if (legsCloth) drawDhotiLeg(L, legsCloth[1], spec, cloth, S);
      if (spec.female && g) sari(L, spec, g);
    }
    torsoBody(L, j, spec);
    if (cloth || spec.panel) waist(L, j, spec, drag);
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
