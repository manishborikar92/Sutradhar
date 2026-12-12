/**
 * Scroll figures: phad people on the shared skeleton (puppet.js solve).
 *
 *   drawPhad(c, pose, spec, o)   o: { x, y (world point of the feet), t, depth (being painted
 *                                in: faint), alpha, id, key, prop, air, env }
 *
 * Painted the way a phad painter paints a figure: every part a flat field of colour closed by
 * the black line; the face in profile with a single large almond eye looking out, a sharp nose
 * and, on a man, a moustache that curls up; a king's turban with its plume, a god's tall crown
 * and the yellow halo behind it; cloth covered in rows of dots with a contrasting border. A
 * figure with spec.flames has a crown of fire that licks upward; pose.marks paints golden marks
 * over the thigh and arm.
 *
 * The epic's other folk: spec.monkey gives a vanara's face (a round head, a pale muzzle pushed
 * forward, a fringe of fur along the jaw) and spec.tail his long tail raised behind him; spec.coils
 * puts a serpent's body below the waist in place of legs, and spec.hood a fan of cobra hoods
 * behind the head (a naga); spec.wild gives a demon's flying hair and spec.fangs its tusks. On
 * any face pose.maw (0..1, and past 1 for a mouth the story makes vast) opens the jaw into a
 * cavern.
 */
import { clamp01, lerp } from "../../core.js";
import { solve, blinkAt } from "../../puppet.js";
import { garment, placement, registerFigure, seedOf, upmOf } from "../../figure.js";
import { bendChain } from "../../kit/follow.js";
import { COLORS, color, shade, css, fill, outline, dots, flower } from "./look.js";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

/** A limb: a rounded strip a..b, wa wide at a and wb at b, flat colour in a black line. */
function limb(P, a, b, wa, wb, rgb) {
  const d = sub(b, a), len = Math.hypot(...d) || 1, n = [-d[1] / len, d[0] / len], u = [d[0] / len, d[1] / len];
  const at = (p, s, w, k = 0) => [p[0] + n[0] * s * w / 2 + u[0] * k, p[1] + n[1] * s * w / 2 + u[1] * k];
  fill(P, [at(a, 1, wa), at(b, 1, wb), at(b, 0.6, wb, wb * 0.45), at(b, -0.6, wb, wb * 0.45), at(b, -1, wb), at(a, -1, wa), at(a, -0.6, wa, -wa * 0.4), at(a, 0.6, wa, -wa * 0.4)], rgb, { line: 5 });
}
function hand(P, p, ang, rgb, grip) {
  P.save(); P.translate(p[0], p[1]); P.rotate(ang);
  const fl = lerp(52, 30, grip);
  fill(P, [[-6, -13], [fl * 0.6, -14], [fl, -6], [fl + 2, 6], [fl * 0.6, 13], [0, 12]], rgb, { line: 4 });
  fill(P, [[10, -10], [22, -26], [30, -20], [22, -6]], rgb, { line: 4 });
  P.restore();
}
/** A foot in a pointed jutti, its toe curling up. */
function foot(P, p, rgb) {
  fill(P, [[p[0] - 22, p[1] - 22], [p[0] + 10, p[1] - 22], [p[0] + 40, p[1] - 10], [p[0] + 62, p[1] - 22], [p[0] + 52, p[1] + 2], [p[0] - 24, p[1] + 2]], rgb, { line: 4, sharp: true });
}

// ------------------------------------------------------------------ heads
/** The phad eye: a large almond seen from the front though the face is in profile. */
function eye(P, pose, o, x, y, s) {
  const lid0 = pose.lid ?? 0, lid = lid0 >= 0.9 ? 1 : Math.min(1, lid0 + (o.blink ?? 0) * (1 - Math.max(0, lid0)));
  const gaze = pose.gaze ?? 0, gazeY = pose.gazeY ?? 0, open = 1 - Math.max(0, lid);
  P.save(); P.translate(x, y); P.scale(s, s);
  if (open > 0.15) {
    const top = -14 * open;
    P.beginPath(); P.moveTo(-22, 2); P.quadraticCurveTo(-2, top - 4, 26, -2); P.quadraticCurveTo(4, 12, -22, 2); P.closePath();
    P.fillStyle = css(COLORS.white); P.fill();
    P.save(); P.clip();
    P.fillStyle = css(COLORS.black); P.beginPath(); P.arc(6 + gaze * 7, -1 + gazeY * 3, 7, 0, 7); P.fill();
    P.restore();
    P.beginPath(); P.moveTo(-22, 2); P.quadraticCurveTo(-2, top - 4, 26, -2); P.quadraticCurveTo(4, 12, -22, 2); outline(P, 3.5);
    // the long line drawn out from the eye's corner toward the ear
    P.beginPath(); P.moveTo(-22, 2); P.lineTo(-38, -2); outline(P, 3);
  } else {
    P.beginPath(); P.moveTo(-22, 2); P.quadraticCurveTo(2, 8, 26, -1); P.lineTo(-38, -2); outline(P, 3.5);
  }
  // the brow: a thin arch, raised or knitted
  const up = pose.browUp ?? 0, tilt = pose.browTilt ?? 0;
  P.save(); P.translate(2, -22 - up * 9); P.rotate(tilt * 0.3);
  P.beginPath(); P.moveTo(-24, 4); P.quadraticCurveTo(0, -8, 26, 2); outline(P, 4); P.restore();
  P.restore();
}
function mouth(P, pose, x, y, s) {
  const m = pose.mouth ?? 0, jaw = clamp01(pose.jaw ?? 0);
  P.save(); P.translate(x, y); P.scale(s, s);
  P.beginPath(); P.moveTo(-10, -m * 4); P.quadraticCurveTo(0, 3 + m * 3, 9, -m * 2);
  if (jaw > 0.05) { P.quadraticCurveTo(2, 4 + jaw * 12, -10, -m * 4); P.fillStyle = css(COLORS.maroon); P.fill(); }
  outline(P, 3); P.restore();
}

/** A profile head facing +x, the size of the solved head (headR). */
function head(P, j, spec, o) {
  const R = j.B.headR, pose = j.pose, skin = color(spec.skin);
  P.save(); P.translate(j.headC[0], j.headC[1]); P.rotate(j.headA); P.scale(R / 72, R / 72);
  if (spec.halo) {
    P.beginPath(); P.arc(-6, -20, 128, 0, 7); P.fillStyle = css(COLORS.yellow); P.fill(); outline(P, 5);
    P.beginPath(); P.arc(-6, -20, 112, 0, 7); P.strokeStyle = css(COLORS.vermilion); P.lineWidth = 5; P.stroke();
  }
  if (spec.flames) flames(P, o.t ?? 0, spec);
  if (spec.hood) hood(P, spec);
  if (spec.wild) wildHair(P, spec, o.t ?? 0);
  // a crown's ribbons hang behind the head, so the face is drawn over them
  if (spec.headdress === "crown" && spec.ribbons !== false) ribbons(P, spec, headDrag(j, o.drag));
  // neck, then the face
  fill(P, [[-24, 40], [22, 40], [24, 104], [-22, 104]], skin, { line: 5 });
  const maw = Math.max(0, pose.maw ?? 0);
  if (spec.monkey) {
    // a vanara: a round skull, a pale muzzle pushed forward, a fringe of fur along the jaw
    const fur = shade(skin, 0.82);
    fill(P, [[-62, 24], [-58, 56], [-36, 46], [-30, 74], [-8, 58], [4, 82], [20, 60], [30, 76], [40, 52], [-20, 20]], fur, { line: 4, sharp: true });
    fill(P, [[-60, -10], [-46, -58], [-6, -76], [36, -64], [58, -34], [60, 10], [44, 48], [10, 62], [-30, 50], [-56, 26]], skin, { line: 5 });
    if (maw > 0.02) jaw(P, skin, maw, [[14, 46], [100, 30]]);
    fill(P, [[16, -22], [48, -30], [70, -10], [102, 4], [108, 22], [98, 40], [70, 50], [34, 54], [18, 28]], color(spec.muzzle ?? "white"), { line: 5 });
    P.fillStyle = css(COLORS.black); P.beginPath(); P.arc(98, 12, 4.5, 0, 7); P.fill();
    eye(P, pose, o, 26, -22, 0.82);
    if (maw <= 0.02) mouth(P, pose, 84, 38, 0.9);
  } else {
    // a high round skull, a long sharp nose, a firm chin
    if (maw > 0.02) jaw(P, skin, maw, [[20, 50], [64, 34]]);
    fill(P, [[-58, -16], [-40, -62], [10, -76], [50, -56], [58, -24], [64, -6], [86, 14], [66, 18], [66, 30], [60, 40], [54, 58 - Math.min(1, maw) * 20], [26, 70 - Math.min(1, maw) * 24], [-10, 60], [-44, 34]], skin, { line: 5 });
    eye(P, pose, o, 30, -10, 1.0);
    if (maw <= 0.02) mouth(P, pose, 56, 38, 1);
  }
  if (spec.fangs && maw <= 0.02) for (const fx of [44, 58]) fill(P, [[fx - 5, 34], [fx + 5, 34], [fx, 54]], COLORS.white, { line: 3, sharp: true });
  if (spec.mustache) {
    // a moustache that sweeps out and curls up at its end, and the side whisker
    P.beginPath(); P.moveTo(62, 28); P.quadraticCurveTo(40, 34, 24, 24); P.quadraticCurveTo(14, 12, 22, 4); P.quadraticCurveTo(26, 22, 44, 22); P.closePath();
    P.fillStyle = css(COLORS.black); P.fill();
    P.beginPath(); P.moveTo(-12, -6); P.quadraticCurveTo(-4, 30, 18, 52); outline(P, 6);
  }
  // the ear and its gold ring
  fill(P, [[-20, -8], [-6, -10], [-2, 8], [-12, 20], [-24, 10]], shade(skin, 0.92), { line: 4 });
  if (spec.earring !== false) { P.beginPath(); P.arc(-12, 30, 9, 0, 7); P.fillStyle = css(COLORS.gold); P.fill(); outline(P, 3); }
  if (spec.headdress === "turban") turban(P, spec);
  else if (spec.headdress === "crown") crown(P, spec);
  else if (!spec.flames && !spec.wild && !spec.monkey) fill(P, [[-60, -14], [-44, -64], [0, -80], [40, -64], [54, -46], [8, -52], [-26, -34], [-40, 12], [-60, 14]], COLORS.black, { line: 4 });
  if (spec.tilak) { P.fillStyle = css(COLORS.vermilion); P.fillRect(44, -60, 6, 20); }
  P.restore();
}
/** A Rajput king's turban: wound bands of red and yellow, a jewel, a plume standing up. */
function turban(P, spec) {
  const a = color(spec.turban ?? "vermilion");
  fill(P, [[-66, -10], [-62, -60], [-30, -92], [18, -98], [56, -76], [62, -46], [50, -30], [-20, -30], [-50, -4]], a, { line: 5 });
  for (const k of [0.3, 0.55, 0.8]) {
    P.beginPath(); P.moveTo(-62, -12 - k * 70); P.quadraticCurveTo(0, -30 - k * 80, 58, -40 - k * 40);
    P.strokeStyle = css(COLORS.yellow); P.lineWidth = 7; P.stroke();
  }
  // the plume (kalangi) and the jewel that holds it
  P.beginPath(); P.moveTo(20, -96); P.quadraticCurveTo(10, -150, 40, -176); P.quadraticCurveTo(30, -138, 34, -98); P.closePath();
  P.fillStyle = css(COLORS.white); P.fill(); outline(P, 4);
  P.beginPath(); P.arc(24, -84, 12, 0, 7); P.fillStyle = css(COLORS.green); P.fill(); outline(P, 3);
}
/** The body's drag (pose.drag, local units) in the head's own drawing units (scaled, turned). */
function headDrag(j, drag) {
  if (!drag) return null;
  const k = 72 / j.B.headR, c = Math.cos(-j.headA), s = Math.sin(-j.headA);
  return [(drag[0] * c - drag[1] * s) * k, (drag[0] * s + drag[1] * c) * k];
}
/** Two ribbons tied at the back of a crown, hanging down behind the head; they follow the body
 *  late and settle (kit/follow.js). spec.ribbons false: none. */
function ribbons(P, spec, drag = null) {
  {
    const r = color(spec.ribbonRgb ?? "vermilion");
    for (const [dx, len, wide] of [[0, 150, 13], [14, 118, 11]]) {
      let spine = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8; spine.push([-56 - dx - u * 34 - Math.sin(u * 3) * 10, -36 + u * len]); }
      spine = bendChain(spine, drag, spec.ribbonFollow ?? 0.8, 1.4);
      const side = (k) => spine.map((p, i) => {
        const a = spine[Math.max(0, i - 1)], b = spine[Math.min(8, i + 1)], ddx = b[0] - a[0], ddy = b[1] - a[1], l = Math.hypot(ddx, ddy) || 1;
        return [p[0] - (ddy / l) * wide * k, p[1] + (ddx / l) * wide * k];
      });
      fill(P, [...side(1), ...side(-1).reverse()], dx ? shade(r, 0.85) : r, { line: 4, sharp: true });
    }
  }
}
/** A god's tall crown (mukut) of gold, set with red jewels, rising to a point. */
function crown(P, spec) {
  const g = color(spec.crownRgb ?? "gold");
  fill(P, [[-62, -22], [-56, -70], [-38, -78], [-28, -132], [-12, -110], [2, -176], [16, -110], [32, -132], [40, -78], [56, -70], [58, -30], [10, -48]], g, { line: 5, sharp: true });
  dots(P, [[-50, -60], [48, -62]], "vermilion", 16, 5);
  P.beginPath(); P.arc(2, -122, 10, 0, 7); P.fillStyle = css(COLORS.vermilion); P.fill(); outline(P, 3);
}
/**
 * The jaw dropped open into a cavern (local head units): the dark mouth from the lip line back
 * to the throat, a row of teeth along each jaw, and the lower jaw hanging below. maw 1 opens it
 * as wide as a face is tall; past 1 the story's own vastness, the mouth wider than the head.
 * lip: [[x, y] at the corner of the mouth, [x, y] at the front of the upper lip].
 */
function jaw(P, skin, maw, lip) {
  const [[cx, cy], [fx, fy]] = lip, d = 90 * maw, reach = fx + 30 * Math.min(1, maw) + 40 * Math.max(0, maw - 1);
  const low = [[cx - 8, cy + 8], [reach * 0.6, fy + d * 0.9], [reach, fy + d], [reach + 6, fy + d + 26], [reach * 0.5, fy + d + 40], [cx - 20, cy + 36]];
  fill(P, low, skin, { line: 5 });
  const cave = [[cx - 10, cy], [fx, fy], [reach - 4, fy + d - 4], [reach * 0.55, fy + d * 0.86], [cx - 6, cy + 10]];
  fill(P, cave, COLORS.maroon, { line: 4, sharp: true });
  P.save(); P.beginPath(); cave.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); P.clip();
  P.fillStyle = css(shade(COLORS.maroon, 0.55)); P.beginPath(); P.ellipse(cx + 10, cy + d * 0.4, 26 + 30 * maw, 14 + 40 * maw, 0.3, 0, 7); P.fill();
  P.restore();
  const n = 4 + Math.round(3 * Math.min(2, maw));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, ux = cx + (fx - cx) * u, uy = cy + (fy - cy) * u, lx = cx + (reach - cx) * u, ly = cy + (fy + d - cy) * u;
    fill(P, [[ux - 6, uy - 1], [ux + 6, uy - 1], [ux, uy + 13]], COLORS.white, { line: 2.5, sharp: true });
    fill(P, [[lx - 6, ly + 1], [lx + 6, ly + 1], [lx, ly - 12]], COLORS.white, { line: 2.5, sharp: true });
  }
}
/** A naga's hood: five cobra hoods fanned behind the head, each with its pale spectacle mark. */
function hood(P, spec) {
  const g = color(spec.hoodRgb ?? spec.coilRgb ?? "green"), belly = color(spec.belly ?? "yellow");
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * (0.18 + 0.64 * (i / 4)), r = 92, x = Math.cos(a) * r - 20, y = Math.sin(a) * r - 10;
    P.save(); P.translate(x, y); P.rotate(a + Math.PI / 2);
    fill(P, [[0, 60], [-30, 30], [-34, -10], [-16, -44], [0, -52], [16, -44], [34, -10], [30, 30]], g, { line: 5 });
    fill(P, [[0, 10], [-14, -6], [-8, -24], [0, -14], [8, -24], [14, -6]], belly, { line: 3 });
    P.fillStyle = css(COLORS.black); for (const ex of [-9, 9]) { P.beginPath(); P.arc(ex, -38, 3.5, 0, 7); P.fill(); }
    P.restore();
  }
}
/** A demon's hair: long black locks flying out behind the head, never still. */
function wildHair(P, spec, t) {
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.62 + 0.62 * (i / 6)), len = 150 + 30 * Math.sin(t * 3 + i * 1.9), bx = Math.cos(a) * 54 - 6, by = Math.sin(a) * 54 - 18;
    const tx = Math.cos(a) * len - 30, ty = Math.sin(a) * len * 0.8 - 10 + 12 * Math.sin(t * 4 + i);
    P.beginPath(); P.moveTo(bx - 20 * Math.sin(a), by + 20 * Math.cos(a));
    P.quadraticCurveTo((bx + tx) / 2 + 20, (by + ty) / 2 - 10, tx, ty);
    P.quadraticCurveTo((bx + tx) / 2 - 10, (by + ty) / 2 + 16, bx + 20 * Math.sin(a), by - 20 * Math.cos(a));
    P.closePath(); P.fillStyle = css(COLORS.black); P.fill();
  }
  fill(P, [[-62, 10], [-50, -60], [0, -84], [44, -70], [58, -44], [12, -50], [-24, -30], [-40, 20]], COLORS.black, { line: 4 });
}

/** Agni's crown of fire: tongues of flame round the head that lick up and flicker. */
function flames(P, t, spec) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.1 + 0.8 * (i / (n - 1))), h = 120 + 40 * Math.sin(t * 7 + i * 1.7), w = 30;
    const bx = Math.cos(a) * 60 - 6, by = Math.sin(a) * 60 - 20, tx = Math.cos(a) * h - 6 + Math.sin(t * 9 + i) * 10, ty = Math.sin(a) * h - 20;
    for (const [rgb, k] of [[color(spec.flameRgb ?? "vermilion"), 1], [COLORS.yellow, 0.55]]) {
      P.beginPath(); P.moveTo(bx - w * k * Math.sin(a), by + w * k * Math.cos(a));
      P.quadraticCurveTo(lerp(bx, tx, 0.6) - 18 * k, lerp(by, ty, 0.6), lerp(bx, tx, k), lerp(by, ty, k));
      P.quadraticCurveTo(lerp(bx, tx, 0.6) + 18 * k, lerp(by, ty, 0.6), bx + w * k * Math.sin(a), by - w * k * Math.cos(a));
      P.closePath(); P.fillStyle = css(rgb); P.fill(); if (k === 1) outline(P, 4);
    }
  }
}

// ------------------------------------------------------------------ body and cloth
function torso(P, j, spec) {
  P.save(); P.translate(j.hip[0], j.hip[1]); P.rotate(j.lean);
  const L0 = j.B.shoulderY - j.B.hipY, skin = color(spec.skin);
  fill(P, [[-44, 8], [-38, L0 * 0.45], [-46, L0 * 0.9], [-18, L0 * 1.05], [26, L0 * 1.05], [52, L0 * 0.86], [54, L0 * 0.5], [44, L0 * 0.22], [48, 8]], skin, { line: 5 });
  if (spec.jacket) {
    // the angarkha: a fitted coat tied across the chest, its body dotted, its edge bordered
    const a = color(spec.jacket);
    fill(P, [[-46, 10], [-42, L0 * 0.5], [-48, L0 * 0.92], [-16, L0 * 1.04], [24, L0 * 1.03], [54, L0 * 0.84], [56, L0 * 0.46], [48, 10]], a, { line: 5 });
    for (let k = 0.2; k < 0.95; k += 0.16) dots(P, [[-38, L0 * k], [48, L0 * k]], COLORS.white, 20, 3);
    P.beginPath(); P.moveTo(-16, L0 * 1.03); P.quadraticCurveTo(30, L0 * 0.7, 50, L0 * 0.3); P.strokeStyle = css(color(spec.border ?? "yellow")); P.lineWidth = 8; P.stroke();
  }
  if (spec.jewels) {
    P.beginPath(); P.moveTo(-30, L0 * 0.98); P.quadraticCurveTo(12, L0 * 0.62, 50, L0 * 0.9);
    P.strokeStyle = css(COLORS.gold); P.lineWidth = 12; P.stroke(); dots(P, [[-24, L0 * 0.92], [44, L0 * 0.86]], COLORS.vermilion, 14, 4);
  }
  if (spec.sash) {
    // the patka: a sash tied at the waist, its end hanging down in front
    const s = color(spec.sash);
    fill(P, [[-46, 26], [50, 26], [50, -10], [-46, -10]], s, { line: 4, sharp: true });
    fill(P, [[30, 0], [46, 0], [52, -150], [24, -150]], s, { line: 4, sharp: true });
    dots(P, [[-40, 8], [44, 8]], COLORS.yellow, 14, 3);
  }
  P.restore();
}
/** The dhoti or jama below the waist: flat colour covered in dots, a border at the hem. */
function cloth(P, j, spec, g) {
  const rgb = color(spec.cloth);
  fill(P, g.poly, rgb, { line: 5, sharp: true });
  const ys = g.poly.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), xs = g.poly.map((p) => p[0]);
  P.save(); P.beginPath(); g.poly.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); P.clip();
  for (let y = y0 + 30; y < y1 - 30; y += 34) dots(P, [[Math.min(...xs), y], [Math.max(...xs), y]], spec.clothDot ?? COLORS.white, 26, 3.5);
  P.restore();
  if (spec.border) for (const [a, b] of g.hem) {
    P.beginPath(); P.moveTo(a[0], a[1] - 10); P.lineTo(b[0], b[1] - 10); P.strokeStyle = css(color(spec.border)); P.lineWidth = 16; P.stroke();
  }
}

/** Draw a character as a painted phad figure. Returns its solved joints (local space). */
export function drawPhad(c, pose, spec, o = {}) {
  const j = solve(pose, spec.bones);
  const { sc, face, at } = placement(pose, spec, o), upm = upmOf(spec);
  const info = { upm, sc, face, t: o.t ?? 0 };
  const bl = o.blink === false || (pose.lid ?? 0) >= 0.9 ? null : blinkAt(o.t ?? 0, o.blinkSeed ?? seedOf(o.id ?? spec.height));
  const g = spec.cloth && !spec.coils ? garment(j, spec, pose.drag) : null;
  const skin = color(spec.skin), far = shade(skin, 0.9), shoe = color(spec.shoe ?? "maroon");
  c.save();
  c.globalAlpha = (o.alpha ?? 1) * (1 - 0.7 * clamp01(o.depth ?? 0));
  at(c);
  const P = c;
  limb(P, j.shB, j.armB.mid, 34, 28, far);
  limb(P, j.armB.mid, j.armB.end, 28, 20, far);
  hand(P, j.armB.end, j.armB.a2, far, pose.gripB ?? 0);
  if (!spec.coils) {
    limb(P, j.hip, j.legB.mid, 46, 32, far);
    limb(P, j.legB.mid, j.legB.end, 32, 22, far);
    if (spec.shoe !== false) foot(P, j.legB.end, shade(shoe, 0.85)); else limb(P, j.legB.end, [j.legB.end[0] + 40, j.legB.end[1]], 22, 18, far);
  }
  if (spec.tail) tail(P, j, spec, o.t ?? 0, pose.drag);
  if (spec.behind) spec.behind(P, j, o);
  if (spec.coils) coils(P, j, spec, o.t ?? 0, pose.drag);
  torso(P, j, spec);
  if (!spec.coils) {
    limb(P, j.hip, j.legF.mid, 46, 32, skin);
    limb(P, j.legF.mid, j.legF.end, 32, 22, skin);
    if (spec.shoe !== false) foot(P, j.legF.end, shoe); else limb(P, j.legF.end, [j.legF.end[0] + 40, j.legF.end[1]], 22, 18, skin);
  }
  if (g) cloth(P, j, spec, g);
  if (pose.marks) marks(P, j, pose.marks);
  head(P, j, spec, { blink: bl ? bl.lid : 0, t: o.t ?? 0, drag: pose.drag });
  limb(P, j.shF, j.armF.mid, 34, 28, skin);
  limb(P, j.armF.mid, j.armF.end, 28, 20, skin);
  hand(P, j.armF.end, j.armF.a2, skin, pose.gripF ?? 0);
  if (spec.jewels) for (const p of [j.armF.mid, j.armF.end]) { P.beginPath(); P.arc(p[0], p[1], 14, 0, 7); P.strokeStyle = css(COLORS.gold); P.lineWidth = 8; P.stroke(); }
  if (spec.prop) spec.prop(P, j, info);
  if (o.prop) o.prop(P, j, info);
  c.restore();
  registerFigure(c, at, spec, j, o, { g, bl, soft: (o.depth ?? 0) > 0.35 || (o.alpha ?? 1) < 0.5, face, crown: spec.headdress === "crown" ? 180 : spec.headdress === "turban" ? 180 : spec.flames ? 160 : 110 });
  return j;
}

/** Golden marks on the body where flesh was given (pose.marks: 0..1, how bright, set by the film): flowers of
 *  gold painted over the front thigh and the arms. */
function marks(P, j, k) {
  if (k <= 0.01) return;
  P.save(); P.globalAlpha *= clamp01(k);
  for (const [a, b] of [[j.hip, j.legF.mid], [j.shF, j.armF.mid]]) {
    for (const u of [0.35, 0.7]) flower(P, lerp(a[0], b[0], u), lerp(a[1], b[1], u), 16, "gold", "white", 5);
  }
  P.restore();
}

/** A vanara's tail: from the base of the spine it sweeps back and rises high behind him in an S,
 *  curling over at the tip, swaying a little (spec.tailLift lifts it). */
function tail(P, j, spec, t, drag) {
  const base = [j.hip[0] - 34, j.hip[1] - 20], sway = Math.sin(t * 2.0) * 0.12 + (spec.tailLift ?? 0);
  let pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    pts.push([base[0] - 210 * Math.sin(u * 1.4) + 60 * u * u, base[1] + 40 * u - 420 * u * u * (1 + sway) + 70 * Math.sin(u * 9 + t * 2) * u * u * 0.3]);
  }
  const tip = pts[pts.length - 1];
  for (let i = 1; i <= 5; i++) { const a = Math.PI * (1.0 - i * 0.28); pts.push([tip[0] + 40 + Math.cos(a) * 44, tip[1] - Math.sin(a) * 44 + 10]); }
  // the tail follows the body late and settles (kit/follow.js): it sweeps about its root
  pts = bendChain(pts, drag, spec.tailFollow ?? 1.0, 0.7);
  const L = [], R = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)], r = pts[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, w = lerp(17, 9, i / (pts.length - 1));
    L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]); R.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
  });
  fill(P, [...L, ...R.reverse()], shade(color(spec.skin), 0.86), { line: 5, sharp: true });
}
/** A naga's body below the waist: a long serpent trunk that falls from the hips and coils away
 *  behind (dotted scales, a pale banded belly), swaying in slow waves. */
function coils(P, j, spec, t, drag) {
  const g = color(spec.coilRgb ?? "green"), belly = color(spec.belly ?? "yellow"), N = 18;
  let pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, y = j.hip[1] + u * 760, x = j.hip[0] + Math.sin(u * 5.2 - t * 1.6) * 60 * u - u * 120;
    pts.push([x, y]);
  }
  // the long serpent body trails the woman's and settles behind her (kit/follow.js)
  pts = bendChain(pts, drag, spec.coilFollow ?? 0.6, 0.6);
  const L = [], R = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(N, i + 1)], r = pts[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, w = lerp(54, 30, i / N);
    L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]); R.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
  });
  fill(P, [...L, ...R.slice().reverse()], g, { line: 5, sharp: true });
  // the pale belly down the front, banded
  const B = pts.map((p, i) => [lerp(p[0], R[i][0], 0.55), p[1]]);
  for (let i = 0; i < N; i++) fill(P, [L[i].map((v, k) => lerp(v, pts[i][k], 0.3)), B[i], B[i + 1], L[i + 1].map((v, k) => lerp(v, pts[i + 1][k], 0.3))], belly, { line: 2.5, sharp: true });
  for (let i = 1; i < N; i += 2) dots(P, [lerp2(pts[i], R[i], 0.5), lerp2(pts[i + 1], R[i + 1], 0.5)], COLORS.black, 14, 3);
  // a jewelled girdle where the woman's body meets the serpent's
  P.save(); P.translate(j.hip[0], j.hip[1]); P.rotate(j.lean);
  fill(P, [[-52, 30], [56, 30], [56, -6], [-52, -6]], COLORS.gold, { line: 4, sharp: true });
  dots(P, [[-44, 12], [50, 12]], COLORS.vermilion, 16, 4);
  P.restore();
}
const lerp2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
