/**
 * Toon figures: cartoon people on the shared skeleton (puppet.js solve).
 *
 *   drawToon(c, pose, spec, o)   o: { x, y (world point of the feet), t, depth, alpha, id, key, prop, env }
 *
 * A big round head seen three-quarter (both eyes show, the nose points the way the figure
 * faces), a soft body, tube limbs and mitten hands, all flat colour with one cel shadow and a
 * thick even outline. The face is played by the pose's face fields (puppet.js FACE) and goes
 * further than a realistic face would: lid below 0 opens the eyes into saucers with small
 * pupils, jaw opens the mouth into a big shape. The cartoon extras: squash (-1 stretched tall,
 * 1 squashed flat), blush, sweat and mark, the symbol over the head (MARKS), and holds, a thing in
 * the front hand (HELD): drawn between the body and the front arm, so the fingers close over it.
 */
import { clamp01, lerp } from "../../core.js";
import { solve, blinkAt } from "../../puppet.js";
import { garment, placement, registerFigure, seedOf, lerp2 } from "../../figure.js";
import { COL, LINE, css, shade, col, shape, blob, line, disc, oval, LW, setLine } from "./look.js";

/** The outline in a figure's local units (a figure is about 1100 units tall). */
export const FIGURE_LINE = 13;

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

/** A tube from a to b, widths wa and wb, round ends: an arm or a leg. */
function tube(P, a, b, wa, wb, rgb, o = {}) {
  const d = sub(b, a), len = Math.hypot(...d) || 1, ang = Math.atan2(d[1], d[0]);
  blob(P, (Q) => {
    Q.beginPath();
    Q.arc(a[0], a[1], wa / 2, ang + Math.PI / 2, ang - Math.PI / 2);
    Q.arc(b[0], b[1], wb / 2, ang - Math.PI / 2, ang + Math.PI / 2);
    Q.closePath();
  }, rgb, { size: Math.max(wa, len * 0.4), dir: [0, -0.18], ...o });
}
/** A mitten hand at p, pointing along ang; grip 1 curls it into a fist. */
function hand(P, p, ang, rgb, grip = 0) {
  P.save(); P.translate(p[0], p[1]); P.rotate(ang);
  const L = lerp(46, 30, grip);
  oval(P, L * 0.6, 0, L * 0.72, 30, rgb, { dir: [0, -0.2] });
  // the thumb, up toward the figure's front
  oval(P, 18, -26, 13, 18, rgb, { rot: -0.6, shadow: 0 });
  P.restore();
}
/** Things a hand can hold, drawn at the front wrist p with the forearm's angle ang (local units:
 * a figure is about 1100 units tall). A bucket hangs from its handle; a stone sits in the palm. */
export const HELD = {
  stone: (P, p, ang) => {
    const [x, y] = [p[0] + Math.cos(ang) * 40, p[1] + Math.sin(ang) * 40];
    oval(P, x, y + 8, 46, 36, COL.stone, { size: 92 });
  },
  bucket: (P, p) => {
    const [x, y] = p, w = 74, h = 120, top = y + 34;
    line(P, [[x - w, top], [x, y - 6], [x + w, top]], 9);
    shape(P, [[x - w, top], [x + w, top], [x + w * 0.8, top + h], [x - w * 0.8, top + h]], COL.wood, { size: 150, smooth: false });
    for (const k of [0.3, 0.75]) line(P, [[x - w * (1 - 0.2 * k), top + h * k], [x + w * (1 - 0.2 * k), top + h * k]], 7, { alpha: 0.5 });
    oval(P, x, top, w, 14, [70, 110, 170], { shadow: 0, size: 150 });
  },
  pot: (P, p) => {
    const [x, y] = p;
    disc(P, x, y + 70, 70, [196, 112, 70], { size: 140 });
    oval(P, x, y + 6, 44, 14, shade([196, 112, 70], 0.7), { shadow: 0, size: 90 });
  },
};

/** A bare foot, or a slipper (spec.feet: "bare" or a colour). */
function foot(P, p, rgb, spec) {
  P.save(); P.translate(p[0], p[1]);
  const shoe = spec.feet && spec.feet !== "bare" ? col(spec.feet) : null;
  shape(P, [[-26, -22], [10, -26], [44, -14], [56, -2], [52, 4], [-28, 4]], shoe ?? rgb, { dir: [0, -0.25] });
  if (shoe && spec.feet !== "bare" && spec.curl) line(P, [[50, -6], [66, -22], [58, -30]], LW, { rgb: LINE });
  P.restore();
}

// ------------------------------------------------------------------ the head
/** The face from the pose's face fields, in head units (R = 100), facing +x. */
function face(P, pose, spec, o) {
  const up = pose.browUp ?? 0, tilt = pose.browTilt ?? 0, mouth = pose.mouth ?? 0, jaw = clamp01(pose.jaw ?? 0);
  const gaze = pose.gaze ?? 0, gazeY = pose.gazeY ?? 0, tear = clamp01(pose.tear ?? 0);
  const lid0 = pose.lid ?? 0, lid = lid0 >= 0.9 ? 1 : Math.min(1, lid0 + (o.blink ?? 0) * (1 - Math.max(0, lid0)));
  const wide = Math.max(0, -lid);
  // the two eyes: the near one at the front, the far one smaller toward the far side
  const eyes = [[16, -12, 1], [70, -14, 0.8]];
  for (const [ex, ey, k] of eyes) {
    const rx = (17 + 6 * wide) * k, ry = (24 + 9 * wide) * k;
    if (lid < 0.95) {
      oval(P, ex, ey, rx, ry, COL.white, { shadow: 0, line: LW * 0.85 });
      // the lid comes down over the eye
      const lt = Math.max(0, lid);
      P.save(); P.beginPath(); P.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); P.clip();
      const pr = (10 - 4 * wide) * k, px = ex + gaze * rx * 0.45 + 3, py = ey + gazeY * ry * 0.4 + 2;
      P.fillStyle = css(LINE); P.beginPath(); P.arc(px, py, pr, 0, 7); P.fill();
      P.fillStyle = css(COL.white); P.beginPath(); P.arc(px + pr * 0.35, py - pr * 0.4, pr * 0.32, 0, 7); P.fill();
      if (lt > 0.02) { P.fillStyle = css(spec.skin); P.fillRect(ex - rx - 2, ey - ry - 2, rx * 2 + 4, (ry * 2 + 2) * lt); }
      P.restore();
      if (lt > 0.02) line(P, [[ex - rx, ey - ry + ry * 2 * lt], [ex, ey - ry + ry * 2 * lt + 2], [ex + rx, ey - ry + ry * 2 * lt]], LW * 0.9);
    } else {
      // shut: a smile-shaped curve when happy, a flat one otherwise
      const c = mouth > 0.3 ? -8 : 2;
      line(P, [[ex - rx, ey], [ex, ey + c], [ex + rx, ey]], LW);
    }
    // the brow: thick, its inner end (toward the nose) dropped by tilt
    const by = ey - ry - 12 - up * 12, inner = ex < 43 ? 1 : -1;
    const xi = ex + inner * rx * 0.9, xo = ex - inner * rx * 1.05;
    line(P, [[xo, by + tilt * 2 - Math.max(0, -tilt) * 6], [(xi + xo) / 2, by - 4 - up * 3], [xi, by + tilt * 12]], LW * 1.6 * (spec.brow ?? 1), { rgb: spec.hairRgb ? col(spec.hairRgb) : LINE });
  }
  // the nose: a round bulb past the front eye
  blob(P, (Q) => { Q.beginPath(); Q.moveTo(46, 12); Q.quadraticCurveTo(114, 18, 106, 40); Q.quadraticCurveTo(92, 52, 60, 42); }, shade(spec.skin, 0.95), { shadow: 0, size: 40, line: LW * 0.85 });
  // the moustache sits under the nose
  // the mouth: a curve that turns up or down, opening into a shape with the jaw
  const mx = 56, my = 74, mw = 28 + 8 * Math.abs(mouth) + 8 * jaw;
  if (jaw > 0.08) {
    const h = 6 + 40 * jaw, cy = my - mouth * 4;
    blob(P, (Q) => {
      Q.beginPath(); Q.moveTo(mx - mw, cy - mouth * 8);
      Q.quadraticCurveTo(mx, cy - 4 + mouth * 6, mx + mw, cy - mouth * 8);
      Q.quadraticCurveTo(mx + mw * 0.6, cy + h, mx, cy + h + mouth * 4);
      Q.quadraticCurveTo(mx - mw * 0.6, cy + h, mx - mw, cy - mouth * 8);
    }, [120, 36, 44], { shadow: 0, line: LW * 0.9 });
    if (jaw > 0.3) oval(P, mx, cy + h * 0.75, mw * 0.45, h * 0.18, [230, 110, 120], { shadow: 0, line: 0 });
    if (mouth > 0.5) { P.fillStyle = css(COL.white); P.fillRect(mx - mw * 0.6, cy - 2, mw * 1.2, 7); }
  } else {
    const c = mouth * 22;
    line(P, [[mx - mw, my - c * 0.6], [mx, my + c * 0.5], [mx + mw, my - c * 0.6]], LW);
    if (mouth > 0.75) line(P, [[mx - mw * 0.55, my - c * 0.2 + 2], [mx + mw * 0.55, my - c * 0.2 + 2]], LW * 0.5, { alpha: 0.6 });
  }
  if (spec.moustache) {
    const big = spec.moustache === "big" ? 1.4 : 1, curl = spec.moustache === "curl";
    const mus = (s) => [[66, 52], [66 + s * 14 * big, 50], [66 + s * 28 * big, 56 + (curl ? -4 : 4)], curl ? [66 + s * 32, 44] : [66 + s * 32 * big, 62]];
    line(P, mus(1), LW * 1.1 * big, { rgb: spec.hairRgb ? col(spec.hairRgb) : LINE });
    line(P, mus(-1), LW * 1.1 * big, { rgb: spec.hairRgb ? col(spec.hairRgb) : LINE });
  }
  const blush = clamp01(pose.blush ?? 0);
  if (blush > 0.02) for (const x of [70, 0]) oval(P, x, 30, 16, 9, [240, 110, 120], { alpha: 0.6 * blush, shadow: 0, line: 0 });
  if (tear > 0.02) {
    const ty = 18 + tear * 40;
    line(P, [[50, 16], [52, ty]], 6, { rgb: COL.water, alpha: 0.8 });
    blob(P, (Q) => { Q.beginPath(); Q.moveTo(52, ty - 6); Q.quadraticCurveTo(62, ty + 10, 52, ty + 12); Q.quadraticCurveTo(42, ty + 10, 52, ty - 6); }, COL.water, { shadow: 0, line: LW * 0.6 });
  }
}

/** Hair and headwear, drawn over the skull. */
function hair(P, spec, behind) {
  const kind = spec.hair ?? "short", H = spec.hairRgb ? col(spec.hairRgb) : COL.charcoal;
  if (behind) {
    if (kind === "bun") disc(P, -86, -40, 38, H);
    if (kind === "long") shape(P, [[-70, -50], [-104, 20], [-96, 120], [-50, 110], [-40, 20]], H);
    return;
  }
  if (kind === "tuft") {
    // a shaven head: a stubble cap over the back, the tuft (shikha) tied at the crown
    blob(P, (Q) => { Q.beginPath(); Q.arc(0, 0, 100, Math.PI * 1.02, Math.PI * 1.7); Q.quadraticCurveTo(-20, -60, -70, 10); Q.closePath(); }, shade(spec.skin, 0.84), { shadow: 0, line: 0, size: 120 });
    shape(P, [[-40, -92], [-60, -140], [-86, -150], [-66, -124], [-58, -96]], H, { size: 60 });
  } else if (kind === "turban") {
    // a pagdi: wrapped bands, a jewel at the front, a plume
    const T = spec.turbanRgb ? col(spec.turbanRgb) : COL.saffron;
    shape(P, [[-108, -6], [-112, -70], [-70, -128], [0, -142], [70, -120], [104, -64], [102, -46], [40, -72], [-40, -60], [-90, -30]], T, { size: 220 });
    for (const k of [0.3, 0.6]) line(P, [[-104, -20 - 100 * k], [-10, -60 - 60 * k], [96, -30 - 80 * k]], LW * 0.6, { alpha: 0.5 });
    line(P, [[46, -120], [20, -190], [-30, -230]], 14, { rgb: COL.white });
    line(P, [[46, -120], [20, -190], [-30, -230]], 4, { rgb: COL.teal });
    disc(P, 60, -96, 18, COL.red, { shadow: 0 });
    disc(P, 60, -96, 8, COL.white, { shadow: 0, line: 0 });
  } else if (kind === "cap") {
    // a thief's rag tied over the head, the knot's ends flying at the back
    const T = spec.capRgb ? col(spec.capRgb) : COL.charcoal;
    shape(P, [[-104, -10], [-94, -70], [-40, -108], [30, -110], [86, -70], [96, -40], [20, -54], [-60, -40]], T, { size: 200 });
    shape(P, [[-96, -40], [-150, -60], [-140, -30]], T, { smooth: false, size: 60 });
    shape(P, [[-96, -30], [-146, -4], [-124, 10]], T, { smooth: false, size: 60 });
  } else if (kind === "bun") {
    shape(P, [[-104, 0], [-96, -70], [-40, -106], [30, -108], [84, -76], [92, -48], [40, -70], [-20, -60], [-70, -20], [-80, 30]], H, { size: 200 });
    line(P, [[-20, -104], [0, -76]], LW * 0.6, { alpha: 0.5 });
    disc(P, -40, -84, 10, COL.marigold, { shadow: 0 }); // a flower in the hair
  } else if (kind === "bald") {
    // nothing on top: a few wisps over the ear
    line(P, [[-70, -30], [-90, -10]], LW, { rgb: H });
  } else {
    shape(P, [[-102, 4], [-98, -66], [-40, -106], [30, -106], [80, -80], [92, -50], [40, -66], [-20, -56], [-66, -20]], H, { size: 200 });
  }
}

function head(P, j, spec, o) {
  const R = j.B.headR, s = R / 100, lw = LW;
  setLine(lw / s);
  P.save(); P.translate(j.headC[0], j.headC[1]); P.rotate(j.headA); P.scale(s, s);
  // the neck, behind the head
  tube(P, [-8, 70], [-14, 130], 52, 56, spec.skin, { shadow: 0 });
  hair(P, spec, true);
  // the ear at the back
  oval(P, -64, 8, 16, 24, spec.skin, { shadow: 0.85 });
  // the skull: round, a little fuller at the jaw, the cheek reaching toward the front
  shape(P, [[-96, -10], [-84, -66], [-30, -100], [34, -100], [84, -66], [102, -10], [96, 46], [64, 90], [10, 102], [-48, 88], [-88, 44]], spec.skin, { size: 200, dir: [0.12, -0.1] });
  hair(P, spec, false);
  if (spec.mark === "tilak") { line(P, [[30, -60], [30, -38]], 8, { rgb: COL.red }); line(P, [[22, -60], [22, -40]], 4, { rgb: COL.white }); line(P, [[38, -60], [38, -40]], 4, { rgb: COL.white }); }
  else if (spec.mark === "bindi") disc(P, 34, -50, 7, COL.red, { shadow: 0, line: 0 });
  else if (spec.mark === "vibhuti") for (let i = 0; i < 3; i++) line(P, [[4, -64 + i * 8], [62, -66 + i * 8]], 4, { rgb: COL.white });
  if (spec.beard) shape(P, [[-40, 60], [20, 90], [80, 70], [70, 120], [20, 150], [-30, 120]], spec.hairRgb ? col(spec.hairRgb) : COL.charcoal, { size: 120 });
  if (spec.stubble) for (let i = 0; i < 10; i++) disc(P, -10 + (i % 5) * 16, 74 + Math.floor(i / 5) * 12, 2.5, shade(spec.skin, 0.6), { shadow: 0, line: 0 });
  face(P, j.pose, spec, o);
  if (spec.earring !== false) { P.lineWidth = 4; P.strokeStyle = css(COL.gold); P.beginPath(); P.arc(-62, 38, 9, 0, 7); P.stroke(); }
  const sweat = clamp01(j.pose.sweat ?? 0);
  if (sweat > 0.02) blob(P, (Q) => { Q.beginPath(); Q.moveTo(-20, -80); Q.quadraticCurveTo(-4, -52, -20, -46); Q.quadraticCurveTo(-36, -52, -20, -80); }, [170, 220, 250], { alpha: sweat, shadow: 0, line: LW * 0.6 });
  P.restore();
  setLine(lw);
}

// ------------------------------------------------------------------ the marks over a head
const LIFT = 70; // head units above the crown
/** The symbols cartoons use instead of words, drawn around the head in head units, moving with t. */
export const MARKS = {
  "!": (P, t) => { const b = 6 * Math.sin(t * 18); P.save(); P.translate(30, -LIFT - 60 + b); shape(P, [[-14, -70], [14, -70], [8, 10], [-8, 10]], COL.red, { smooth: false, size: 60 }); disc(P, 0, 34, 12, COL.red); P.restore(); },
  "?": (P, t) => { P.save(); P.translate(30, -LIFT - 40); P.rotate(0.15 * Math.sin(t * 3)); line(P, [[-24, -70], [-14, -96], [20, -96], [28, -66], [0, -40], [0, -14]], 16, { rgb: LINE }); line(P, [[-24, -70], [-14, -96], [20, -96], [28, -66], [0, -40], [0, -14]], 7, { rgb: COL.marigold }); disc(P, 0, 16, 10, COL.marigold); P.restore(); },
  anger: (P, t) => { const k = 1 + 0.15 * Math.sin(t * 14); P.save(); P.translate(76, -94); P.scale(k, k); for (const a of [0, 1, 2, 3]) { P.save(); P.rotate(a * Math.PI / 2 + Math.PI / 4); line(P, [[8, -8], [22, -4], [26, -22]], 9, { rgb: COL.red }); P.restore(); } P.restore(); },
  sweat: (P, t) => { for (let i = 0; i < 3; i++) { const ph = (t * 1.6 + i / 3) % 1, x = -40 + i * 60 + (i - 1) * 50 * ph, y = -110 - 40 * Math.sin(ph * Math.PI); P.save(); P.translate(x, y); P.rotate((i - 1) * 0.6); blob(P, (Q) => { Q.beginPath(); Q.moveTo(0, -18); Q.quadraticCurveTo(14, 4, 0, 10); Q.quadraticCurveTo(-14, 4, 0, -18); }, [170, 220, 250], { alpha: 1 - ph * 0.6, shadow: 0, line: LW * 0.6 }); P.restore(); } },
  zzz: (P, t) => { P.save(); P.font = '700 60px "Sura"'; P.textAlign = "center"; for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3) % 1; P.globalAlpha = Math.sin(ph * Math.PI); P.lineWidth = 10; P.strokeStyle = css(LINE); P.fillStyle = css(COL.white); const x = 60 + ph * 90, y = -LIFT - ph * 140; P.font = `700 ${40 + ph * 40}px "Sura"`; P.strokeText("Z", x, y); P.fillText("Z", x, y); } P.restore(); },
  stars: (P, t) => { for (let i = 0; i < 4; i++) { const a = t * 4 + (i / 4) * Math.PI * 2, x = Math.cos(a) * 110, y = -110 + Math.sin(a) * 26; P.save(); P.translate(x, y); P.rotate(a); const pts = []; for (let k = 0; k < 10; k++) { const r = k % 2 ? 9 : 22, b = (k / 10) * Math.PI * 2; pts.push([Math.cos(b) * r, Math.sin(b) * r]); } shape(P, pts, COL.marigold, { smooth: false, size: 40, shadow: 0 }); P.restore(); } },
  bulb: (P, t) => { P.save(); P.translate(20, -LIFT - 70); const glow = 0.5 + 0.5 * Math.sin(t * 10); P.fillStyle = css(COL.marigold, 0.25 + 0.2 * glow); P.beginPath(); P.arc(0, 0, 90, 0, 7); P.fill(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; line(P, [[Math.cos(a) * 66, Math.sin(a) * 66], [Math.cos(a) * 88, Math.sin(a) * 88]], 8, { rgb: COL.marigold }); } disc(P, 0, -6, 44, [255, 236, 120]); shape(P, [[-20, 34], [20, 34], [16, 64], [-16, 64]], COL.grey, { smooth: false, size: 40 }); P.restore(); },
  steam: (P, t) => { for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const ph = (t * 2 + i / 2) % 1, x = s * (90 + ph * 60) - 10, y = -40 - ph * 110, r = 18 + 22 * ph; disc(P, x, y, r, COL.white, { alpha: 1 - ph, shadow: 0, line: LW * 0.7 }); } },
  hearts: (P, t) => { for (let i = 0; i < 3; i++) { const ph = (t * 0.8 + i / 3) % 1, x = -50 + i * 50 + 20 * Math.sin(ph * 6), y = -LIFT - ph * 120; P.save(); P.translate(x, y); P.scale(0.6 + ph * 0.4, 0.6 + ph * 0.4); blob(P, (Q) => { Q.beginPath(); Q.moveTo(0, 20); Q.bezierCurveTo(-40, -6, -20, -36, 0, -16); Q.bezierCurveTo(20, -36, 40, -6, 0, 20); }, COL.rani, { alpha: Math.sin(ph * Math.PI), shadow: 0 }); P.restore(); } },
  shock: (P, t) => { const k = 1 + 0.1 * Math.sin(t * 30); for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.1 + 0.8 * i / 6); line(P, [[Math.cos(a) * 130 * k, -10 + Math.sin(a) * 130 * k], [Math.cos(a) * 175 * k, -10 + Math.sin(a) * 175 * k]], 9, { rgb: LINE }); } },
};

// ------------------------------------------------------------------ body and clothes
function torso(P, j, spec) {
  P.save(); P.translate(j.hip[0], j.hip[1]); P.rotate(j.lean);
  const L = j.B.shoulderY - j.B.hipY, belly = spec.belly ?? 0;
  const top = spec.top ?? "bare", T = spec.topRgb ? col(spec.topRgb) : spec.skin;
  const body = [[-70, 14], [-74, L * 0.4], [-72, L * 0.86], [-40, L * 1.06], [40, L * 1.06], [72, L * 0.86], [74 + belly * 30, L * 0.55], [70 + belly * 74, L * 0.28], [62 + belly * 44, 14]];
  shape(P, body, top === "bare" ? spec.skin : T, { size: 200, dir: [0.18, 0] });
  if (top === "bare") {
    line(P, [[20, L * 0.7], [34, L * 0.66]], LW * 0.6, { alpha: 0.5 });
    if (spec.thread !== false) line(P, [[-40, L * 1.0], [10, L * 0.55], [50 + belly * 50, L * 0.2]], 5, { rgb: COL.white });
  } else if (top === "jacket") {
    // an angarkha: the flap tied across the chest, a sash at the waist
    line(P, [[-20, L * 1.04], [40, L * 0.55], [54 + belly * 60, L * 0.3]], LW * 0.8);
    for (const k of [0.62, 0.48]) disc(P, 26 + (k - 0.48) * 80, L * k, 6, COL.gold, { shadow: 0, line: 0 });
  }
  if (spec.sash) shape(P, [[-54, 0], [50 + belly * 40, 0], [52 + belly * 48, L * 0.16], [-56, L * 0.16]], col(spec.sash), { size: 120 });
  if (spec.necklace) for (let i = 0; i < 9; i++) { const u = i / 8; disc(P, lerp(-24, 40, u), L * (1.0 - 0.2 * Math.sin(u * Math.PI)), 7, COL.gold, { shadow: 0, line: 3 }); }
  if (spec.scarf) shape(P, [[-56, L * 0.98], [-20, L * 1.06], [30, L * 0.5], [36, L * 0.12], [10, L * 0.12], [-44, L * 0.6]], col(spec.scarf), { size: 160 });
  P.restore();
}
function cloth(P, spec, g) {
  const rgb = col(spec.cloth);
  shape(P, g.poly, rgb, { smooth: false, size: 300, dir: [0.12, 0] });
  if (spec.border) for (const [a, b] of g.hem) line(P, [a, b], 12, { rgb: col(spec.border) });
}

/** The squash and stretch a pose draws with, about the feet: [width, height] factors, wider
 * and shorter when squashed, the volume kept. */
export function squashOf(pose) {
  const sq = Math.max(-1, Math.min(1, pose.squash ?? 0));
  return [1 + 0.14 * sq, 1 - 0.2 * sq];
}

/** Draw a character. Returns its solved joints (local space). */
export function drawToon(c, pose, spec, o = {}) {
  const j = solve(pose, spec.bones);
  const { sc, face: facing, at } = placement(pose, spec, o);
  const info = { sc, face: facing, t: o.t ?? 0 };
  const bl = o.blink === false || (pose.lid ?? 0) >= 0.9 ? null : blinkAt(o.t ?? 0, o.blinkSeed ?? seedOf(o.id ?? spec.height));
  const g = spec.cloth ? garment(j, spec) : null;
  const skin = spec.skin, far = shade(skin, 0.86), sq = Math.max(-1, Math.min(1, pose.squash ?? 0));
  const [sqX, sqY] = squashOf(pose);
  const atS = (P) => { at(P); P.scale(sqX, sqY); };
  const fade = clamp01(1 - (o.depth ?? 0)) * (o.alpha ?? 1), worldLine = LW;
  setLine(FIGURE_LINE);
  c.save();
  c.globalAlpha = fade;
  atS(c);
  // a soft shadow on the ground under the feet
  c.fillStyle = "rgba(20,16,40,0.22)"; c.beginPath(); c.ellipse(0, 4, 150 + 30 * sq, 26, 0, 0, Math.PI * 2); c.fill();
  const sleeveB = spec.sleeve ? shade(col(spec.sleeve), 0.86) : far;
  tube(c, j.shB, j.armB.mid, 62, 54, sleeveB);
  tube(c, j.armB.mid, j.armB.end, 54, 46, spec.sleeve && spec.longSleeve ? sleeveB : far);
  hand(c, j.armB.end, j.armB.a2, far, pose.gripB ?? 0);
  tube(c, add(j.hip, [-12, 0]), j.legB.mid, 76, 62, far);
  tube(c, j.legB.mid, j.legB.end, 62, 50, far);
  foot(c, j.legB.end, far, spec);
  if (o.behind) o.behind(c, j, info);
  torso(c, j, spec);
  tube(c, add(j.hip, [12, 0]), j.legF.mid, 76, 62, skin);
  tube(c, j.legF.mid, j.legF.end, 62, 50, skin);
  foot(c, j.legF.end, skin, spec);
  if (g) cloth(c, spec, g);
  head(c, j, spec, { blink: bl ? bl.lid : 0 });
  if (spec.prop) spec.prop(c, j, info);
  if (o.prop) o.prop(c, j, info);
  if (pose.holds && HELD[pose.holds]) HELD[pose.holds](c, j.armF.end, j.armF.a2);
  tube(c, j.shF, j.armF.mid, 62, 54, spec.sleeve ? col(spec.sleeve) : skin);
  tube(c, j.armF.mid, j.armF.end, 54, 46, spec.sleeve && spec.longSleeve ? col(spec.sleeve) : skin);
  hand(c, j.armF.end, j.armF.a2, skin, pose.gripF ?? 0);
  if (o.front) o.front(c, j, info);
  // the mark over the head, kept upright whatever the head does
  const mk = pose.mark;
  if (mk && MARKS[mk]) {
    const s = j.B.headR / 100;
    // marks read the right way round whichever way the figure faces
    c.save(); c.translate(j.headC[0], j.headC[1] - j.B.headR * 0.6); c.scale(s * facing, s); setLine(FIGURE_LINE / s);
    MARKS[mk](c, o.t ?? 0);
    c.restore(); setLine(FIGURE_LINE);
  }
  c.restore();
  setLine(worldLine);
  const soft = (o.depth ?? 0) > 0.35 || (o.alpha ?? 1) < 0.5;
  registerFigure(c, atS, spec, j, o, { g, bl, soft, face: facing, crown: spec.hair === "turban" ? 200 : 130 });
  return j;
}
export { lerp2 };
