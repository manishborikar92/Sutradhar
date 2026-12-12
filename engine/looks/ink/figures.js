/**
 * Ink figures: a Kalighat painter's people on the shared skeleton (puppet.js solve).
 *
 *   drawInk(c, pose, spec, o)   o: { x, y (world point of the feet), t, depth (still wet),
 *                               alpha, id, key, prop, env }
 *
 * Each limb is a full, rounded tube of flat wash with the darker contour band that gives the
 * style its weight, outlined in one swelling brush line; faces are a long-browed profile with
 * a large almond eye. Turning squashes and flips the figure (figure.js placement), so a turn
 * reads as the painter drawing the figure again facing the other way.
 */
import { clamp01, lerp } from "../../core.js";
import { solve, blinkAt } from "../../puppet.js";
import { garment, placement, registerFigure, seedOf, lerp2, upmOf } from "../../figure.js";
import { INK, PAINT, shade, paint, painted, brush, wash, setBoil, boil } from "./look.js";

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** The outline of a tube from a to b, widths wa and wb, with round ends. */
function tubePts(a, b, wa, wb) {
  const d = sub(b, a), len = Math.hypot(...d) || 1, n = [-d[1] / len, d[0] / len], ang = Math.atan2(d[1], d[0]), pts = [];
  pts.push(add(a, [n[0] * wa / 2, n[1] * wa / 2]), add(b, [n[0] * wb / 2, n[1] * wb / 2]));
  for (let i = 1; i < 6; i++) { const t = ang + Math.PI / 2 - (i / 6) * Math.PI; pts.push(add(b, [Math.cos(t) * wb / 2, Math.sin(t) * wb / 2])); }
  pts.push(add(b, [-n[0] * wb / 2, -n[1] * wb / 2]), add(a, [-n[0] * wa / 2, -n[1] * wa / 2]));
  for (let i = 1; i < 6; i++) { const t = ang - Math.PI / 2 - (i / 6) * Math.PI; pts.push(add(a, [Math.cos(t) * wa / 2, Math.sin(t) * wa / 2])); }
  return pts;
}
/** A limb: wash, contour band, and the brush line down both sides (not across the ends). */
function limb(P, a, b, wa, wb, rgb, o = {}) {
  wash(P, tubePts(a, b, wa, wb), rgb, { band: o.band ?? 12, line: 0 });
  const d = sub(b, a), len = Math.hypot(...d) || 1, n = [-d[1] / len, d[0] / len];
  const side = (s) => [add(lerp2(a, b, -0.05), [s * n[0] * wa / 2, s * n[1] * wa / 2]), add(lerp2(a, b, 0.5), [s * n[0] * (wa + wb) / 4, s * n[1] * (wa + wb) / 4]), add(lerp2(a, b, 1.05), [s * n[0] * wb / 2, s * n[1] * wb / 2])];
  brush(P, side(1), o.line ?? 6, { seed: o.seed ?? 1, smooth: true });
  brush(P, side(-1), (o.line ?? 6) * 0.8, { seed: (o.seed ?? 1) + 7, smooth: true });
}
function hand(P, p, ang, rgb, grip = 0) {
  P.save(); P.translate(p[0], p[1]); P.rotate(ang);
  const fl = lerp(50, 30, grip);
  wash(P, [[-4, -13], [20, -15], [fl, -9], [fl + 5, 0], [fl - 2, 9], [22, 13], [2, 14], [-6, 8]], rgb, { band: 6, line: 4 });
  brush(P, [[10, -10], [20, -26], [28, -24]], 6, { seed: 3 });
  P.restore();
}
function foot(P, p, rgb) {
  P.save(); P.translate(p[0], p[1]);
  wash(P, [[-22, -18], [8, -22], [40, -8], [50, 0], [-24, 2]], rgb, { band: 6, line: 4 });
  // an anklet of red lac, the Kalighat touch
  brush(P, [[-20, -20], [-4, -24], [10, -22]], 5, { rgb: PAINT.vermilion, seed: 2 });
  P.restore();
}

// ------------------------------------------------------------------ the head
function head(P, j, spec, o = {}) {
  const R = j.B.headR, jaw = clamp01(j.pose.jaw ?? 0), skin = spec.skin;
  P.save(); P.translate(j.headC[0], j.headC[1]); P.rotate(j.headA); P.scale(R / 72, R / 72);
  // neck
  wash(P, [[-24, 40], [20, 44], [24, 98], [-20, 98]], skin, { band: 8, line: 0, smooth: false });
  brush(P, [[20, 44], [24, 98]], 5, { seed: 4 }); brush(P, [[-24, 40], [-20, 98]], 4, { seed: 5 });
  // hair behind (a sage's long matted locks fall down the back)
  if (spec.locks) wash(P, [[-50, -40], [-88, 20], [-96, 110], [-60, 130], [-40, 40], [-20, 0]], spec.hairRgb ?? INK, { band: 0, line: 3 });
  // the face: forehead, the long Kalighat nose, lips, chin, the jaw back to the ear
  const open = jaw * 10;
  const facePts = [[-56, -34], [-30, -64], [16, -70], [48, -50], [58, -26], [74, 4], [82, 12], [70, 18], [72, 24 + open * 0.3], [64, 30 + open], [70, 38 + open], [58, 54 + open], [30, 64 + open * 0.6], [-4, 58], [-34, 34], [-54, 6]];
  wash(P, facePts, skin, { band: 10, line: 0 });
  // the profile line: one stroke from brow to chin, the painter's signature line
  brush(P, [[30, -66], [52, -44], [60, -24], [76, 4], [82, 12], [70, 18], [72, 24], [64, 30 + open], [70, 40 + open], [58, 54 + open], [30, 64 + open * 0.6], [0, 58]], 6.5, { seed: 11 });
  if (jaw > 0.05) wash(P, [[60, 28], [68, 29 + open * 0.8], [62, 32 + open]], [120, 40, 30], { band: 0, line: 0, smooth: false });
  // lips
  brush(P, [[62, 26], [68, 28], [72, 26]], 5, { rgb: PAINT.vermilion, seed: 12 });
  if (spec.beard) wash(P, [[-30, 30], [20, 64], [62, 50 + open], [74, 74 + open], [56, 128], [20, 140], [-6, 96], [-34, 50]], spec.beardRgb ?? PAINT.ash, { band: 8, line: 4 });
  if (spec.beard) for (let i = 0; i < 4; i++) brush(P, [[10 + i * 12, 70], [14 + i * 12, 100], [8 + i * 12, 128]], 3, { seed: 30 + i, alpha: 0.6 });
  face(P, j.pose, spec, o);
  // hair: a black mass over the crown and the back of the head
  const hair = spec.hair ?? "short";
  if (hair === "shikha") {
    // a student's shaven head with the tuft at the crown
    brush(P, [[-50, -36], [-30, -62], [10, -70], [40, -56]], 4, { seed: 13, alpha: 0.5 });
    wash(P, [[-30, -66], [-14, -92], [6, -98], [2, -76], [-10, -64]], spec.hairRgb ?? INK, { band: 0, line: 3 });
    brush(P, [[-4, -96], [-22, -110], [-40, -104]], 7, { seed: 14 });
  } else if (hair === "jata") {
    // a sage's matted hair piled in a tall knot
    wash(P, [[-60, -28], [-50, -62], [-8, -76], [30, -66], [44, -52], [10, -60], [-30, -44], [-40, -10], [-58, 4]], spec.hairRgb ?? INK, { band: 0, line: 3 });
    wash(P, [[-30, -70], [-40, -120], [-16, -150], [10, -140], [12, -100], [0, -72]], spec.hairRgb ?? INK, { band: 0, line: 3 });
    for (let i = 0; i < 3; i++) brush(P, [[-28 + i * 10, -76], [-30 + i * 12, -112], [-18 + i * 10, -142]], 3, { rgb: PAINT.ash, seed: 40 + i, alpha: 0.7 });
  } else if (hair === "bun") {
    wash(P, [[-60, -24], [-44, -62], [-4, -76], [34, -64], [48, -48], [10, -56], [-26, -40], [-42, 10], [-58, 14]], spec.hairRgb ?? INK, { band: 0, line: 3 });
    wash(P, [[-64, -20], [-98, -6], [-100, 30], [-72, 34], [-58, 10]], spec.hairRgb ?? INK, { band: 0, line: 3 });
  } else {
    wash(P, [[-60, -24], [-44, -62], [-4, -76], [34, -64], [48, -48], [10, -56], [-26, -40], [-42, 10], [-58, 14]], spec.hairRgb ?? INK, { band: 0, line: 3 });
  }
  // the ear and its ring
  wash(P, [[-22, -10], [-8, -14], [-4, 6], [-14, 18], [-24, 10]], skin, { band: 4, line: 3.5 });
  if (spec.earring !== false) { P.lineWidth = 3; P.strokeStyle = css(PAINT.ochre); P.beginPath(); P.arc(-14, 26, 7, 0, 7); P.stroke(); }
  // the mark on the brow: three ash lines for a sage, a red dot for a student
  if (spec.mark === "tripundra") for (let i = 0; i < 3; i++) brush(P, [[18, -54 + i * 6], [40, -50 + i * 6]], 3, { rgb: PAINT.white, seed: 50 + i, taper: 0.3 });
  else if (spec.mark === "tilak") brush(P, [[46, -56], [48, -42]], 5, { rgb: PAINT.vermilion, seed: 51 });
  P.restore();
}

/** The face from the pose's face fields (puppet.js FACE), head-local units facing +x. */
function face(P, pose, spec, o) {
  const up = pose.browUp ?? 0, tilt = pose.browTilt ?? 0, mouth = pose.mouth ?? 0;
  const gaze = pose.gaze ?? 0, gazeY = pose.gazeY ?? 0, tear = clamp01(pose.tear ?? 0);
  const lid0 = pose.lid ?? 0, lid = lid0 >= 0.9 ? 1 : Math.min(1, lid0 + (o.blink ?? 0) * (1 - Math.max(0, lid0)));
  const top = lid < 0 ? -30 + 10 * lid : lerp(-30, -9, Math.min(1, lid / 0.9)), bot = lid < 0 ? 4 - 6 * lid : 4 - 3 * lid;
  if (lid < 0.9) {
    // the large almond eye: white of the eye, a black pupil, a heavy upper lid line
    P.beginPath(); P.moveTo(10, -10); P.quadraticCurveTo(34, top, 60, -12); P.quadraticCurveTo(34, bot, 10, -10); P.closePath();
    P.fillStyle = css(PAINT.white); P.fill();
    P.save(); P.clip();
    P.fillStyle = css(INK);
    P.beginPath(); P.arc(40 + gaze * 9, -11 + gazeY * 4, 7.5 * (lid < 0 ? 0.85 : 1), 0, 7); P.fill();
    P.restore();
    brush(P, [[6, -8], [20, (top - 10) * 0.7 - 2], [36, top + 3], [62, -12], [74, -16]], 4 + 3 * Math.max(0, lid), { seed: 21, smooth: true });
    brush(P, [[12, -8], [34, bot + 2], [56, -10]], 2.5, { seed: 22, alpha: 0.7 });
  } else {
    brush(P, [[8, -12], [34, -2], [62, -12], [72, -16]], 5, { seed: 23 });
  }
  // the brow: the long Kalighat arch running out toward the temple
  const by = -32 - up * 11 - tilt * 7, bx = Math.min(-16, -26 - up * 13 + tilt * 15);
  brush(P, [[bx, by + 6], [8, by - 4], [36 - tilt * 6, -46 - up * 14 + Math.max(0, tilt) * 9], [60, by + 8 + tilt * 6]], 6, { seed: 24 });
  // the mouth's corner turns up or down
  const cy = 28 - mouth * 9;
  brush(P, [[54, cy], [60, 28 + mouth * 3], [66, 27]], 4, { seed: 25 });
  if (tear > 0.02) {
    const ty = 2 + tear * 34;
    brush(P, [[46, 0], [44, ty * 0.6], [44, ty]], 5, { rgb: PAINT.indigo, alpha: 0.8, seed: 26 });
    P.fillStyle = css(PAINT.indigo, 0.85); P.beginPath(); P.arc(44, ty + 3, 5, 0, 7); P.fill();
  }
}

// ------------------------------------------------------------------ body and cloth
function torso(P, j, spec) {
  P.save(); P.translate(j.hip[0], j.hip[1]); P.rotate(j.lean);
  const L0 = j.B.shoulderY - j.B.hipY;
  const pts = [[-44, 6], [-38, L0 * 0.36], [-46, L0 * 0.9], [-18, L0 * 1.04], [24, L0 * 1.04], [50, L0 * 0.88], [58, L0 * 0.66], [46, L0 * 0.42], [42, L0 * 0.2], [50, 6]];
  wash(P, pts, spec.skin, { band: 16, line: 6 });
  // the belly's fold and the chest, two short strokes
  brush(P, [[34, L0 * 0.22], [24, L0 * 0.18], [14, L0 * 0.22]], 3.5, { seed: 31, alpha: 0.7 });
  if (spec.thread) brush(P, [[-30, L0 * 0.96], [6, L0 * 0.6], [44, L0 * 0.16]], 3, { rgb: PAINT.white, seed: 32, taper: 0.05 });
  if (spec.thread) brush(P, [[-30, L0 * 0.96], [6, L0 * 0.6], [44, L0 * 0.16]], 1.2, { seed: 33, alpha: 0.6, taper: 0.05 });
  // an upper cloth over the far shoulder
  if (spec.uttariya) {
    wash(P, [[-46, L0 * 0.98], [-12, L0 * 1.04], [30, L0 * 0.5], [36, L0 * 0.1], [10, L0 * 0.1], [-40, L0 * 0.6]], paint(spec.uttariya), { band: 10, line: 5 });
    for (let i = 0; i < 3; i++) brush(P, [[-30 + i * 14, L0 * 0.9], [10 + i * 8, L0 * 0.25]], 2.5, { rgb: shade(paint(spec.uttariya), 0.6), seed: 34 + i, alpha: 0.7 });
  }
  if (spec.beads) for (let i = 0; i < 9; i++) { const u = i / 8; P.fillStyle = css([120, 60, 40]); P.beginPath(); P.arc(lerp(-8, 40, u), L0 * (0.98 - 0.3 * Math.sin(u * Math.PI * 0.8)), 4.5, 0, 7); P.fill(); }
  P.restore();
}
function cloth(P, j, spec, g) {
  const rgb = paint(spec.cloth);
  wash(P, g.poly, rgb, { band: 14, line: 6, smooth: false });
  // the weave's stripes, painted across the cloth
  if (spec.stripes !== false) {
    P.save(); P.beginPath(); g.poly.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); P.clip();
    const cx = g.poly.reduce((a, p) => a + p[0], 0) / g.poly.length, cy = g.poly.reduce((a, p) => a + p[1], 0) / g.poly.length;
    for (let k = -5; k <= 5; k++) brush(P, [[cx + k * 26 - 30, cy - 260], [cx + k * 26, cy], [cx + k * 26 + 20, cy + 260]], 3, { rgb: shade(rgb, 0.66), alpha: 0.55, seed: 60 + k, taper: 0.05 });
    P.restore();
  }
  if (spec.border) for (const [a, b] of g.hem) brush(P, [a, b], 10, { rgb: paint(spec.border), seed: 70, taper: 0.08 });
}

/** Draw a character on the sheet. Returns its solved joints (local space). */
export function drawInk(c, pose, spec, o = {}) {
  const j = solve(pose, spec.bones);
  const { sc, face, at } = placement(pose, spec, o), upm = upmOf(spec);
  const info = { upm, sc, face, t: o.t ?? 0 };
  const bl = o.blink === false || (pose.lid ?? 0) >= 0.9 ? null : blinkAt(o.t ?? 0, o.blinkSeed ?? seedOf(o.id ?? spec.height));
  const g = spec.cloth ? garment(j, spec, pose.drag) : null;
  const skin = spec.skin, far = shade(skin, 0.9);
  if (o.env) setBoil(o.env.drawing + seedOf(o.id ?? 1), 1.8);
  painted(c, (P) => {
    at(P);
    limb(P, j.shB, j.armB.mid, 34, 28, far, { seed: 1 });
    limb(P, j.armB.mid, j.armB.end, 28, 20, far, { seed: 2 });
    hand(P, j.armB.end, j.armB.a2, far, pose.gripB ?? 0);
    limb(P, add(j.hip, [-8, 0]), j.legB.mid, 46, 32, far, { seed: 3 });
    limb(P, j.legB.mid, j.legB.end, 32, 22, far, { seed: 4 });
    foot(P, j.legB.end, far);
    if (spec.behind) spec.behind(P, j, o);
    torso(P, j, spec);
    limb(P, add(j.hip, [8, 0]), j.legF.mid, 46, 32, skin, { seed: 5 });
    limb(P, j.legF.mid, j.legF.end, 32, 22, skin, { seed: 6 });
    foot(P, j.legF.end, skin);
    if (g) cloth(P, j, spec, g);
    head(P, j, spec, { blink: bl ? bl.lid : 0 });
    limb(P, j.shF, j.armF.mid, 34, 28, skin, { seed: 7 });
    limb(P, j.armF.mid, j.armF.end, 28, 20, skin, { seed: 8 });
    hand(P, j.armF.end, j.armF.a2, skin, pose.gripF ?? 0);
    if (spec.prop) spec.prop(P, j, info);
    if (o.prop) o.prop(P, j, info);
  }, { wet: o.depth ?? 0, alpha: o.alpha, mode: "source-over" }); // gouache: opaque over the set
  const soft = (o.depth ?? 0) > 0.35 || (o.alpha ?? 1) < 0.5;
  registerFigure(c, at, spec, j, o, { g, bl, soft, face, crown: spec.hair === "jata" ? 170 : 120 });
  return j;
}
export { boil };
