/**
 * Paper figures: jointed cut-paper people on the shared skeleton (puppet.js solve).
 *
 *   drawPaper(c, pose, spec, o)   o: { x, y (world point of the feet), t, depth (still being
 *                                 lowered in: stands higher off the sheet), alpha, id, key, prop, air, env }
 *
 * Every limb is its own piece of coloured paper, cut with a few straight snips, and fixed to
 * the next with a brass split pin, the way a paper-theatre puppet is made; clothes are a second
 * paper laid over the body and cut into lace (rows of diamonds, a rosette), so the colour under
 * them shows through. The whole figure stands a finger's width off the backdrop and throws its
 * shadow onto it. A monkey has a tail and a muzzle; a god a crown cut into points.
 */
import { clamp01, lerp } from "../../core.js";
import { solve, blinkAt } from "../../puppet.js";
import { garment, placement, registerFigure, seedOf, upmOf } from "../../figure.js";
import { bendChain } from "../../kit/follow.js";
import { PAPERS, paper, shade, css, piece, cut, punch, diamonds, rosette, pin, ring } from "./look.js";
import { windAt } from "./set.js";

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const lerp2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** A limb cut from paper: a tapered strip a..b with blunt, snipped ends. */
function limb(P, a, b, wa, wb, rgb, seed) {
  const d = sub(b, a), len = Math.hypot(...d) || 1, n = [-d[1] / len, d[0] / len], u = [d[0] / len, d[1] / len];
  const e = (p, s, w, k) => [p[0] + n[0] * s * w / 2 + u[0] * k, p[1] + n[1] * s * w / 2 + u[1] * k];
  cut(P, [e(a, 1, wa, -wa * 0.35), e(a, 1, wa * 1.0, 0), e(b, 1, wb, 0), e(b, 1, wb * 0.7, wb * 0.4), e(b, -1, wb * 0.7, wb * 0.4), e(b, -1, wb, 0), e(a, -1, wa, 0), e(a, -1, wa * 0.7, -wa * 0.4)], rgb, { seed, snips: 2 });
}
function hand(P, p, ang, rgb, grip, seed) {
  P.save(); P.translate(p[0], p[1]); P.rotate(ang);
  const fl = lerp(46, 28, grip);
  cut(P, [[-6, -12], [fl * 0.5, -14], [fl, -8], [fl + 4, 2], [fl * 0.6, 12], [0, 12]], rgb, { seed, snips: 1 });
  cut(P, [[8, -10], [18, -24], [26, -20], [18, -8]], rgb, { seed: seed + 1, snips: 1 });
  P.restore();
}
function foot(P, p, rgb, seed) {
  cut(P, [add(p, [-20, -20]), add(p, [6, -22]), add(p, [36, -10]), add(p, [48, 0]), add(p, [-22, 2])], rgb, { seed, snips: 1 });
}

// ------------------------------------------------------------------ heads
function eye(P, pose, o, x, y, s) {
  const lid0 = pose.lid ?? 0, lid = lid0 >= 0.9 ? 1 : Math.min(1, lid0 + (o.blink ?? 0) * (1 - Math.max(0, lid0)));
  const gaze = pose.gaze ?? 0, gazeY = pose.gazeY ?? 0;
  if (lid < 0.85) {
    const top = lerp(-12, -3, Math.max(0, lid)) * s;
    P.beginPath(); P.moveTo(x - 14 * s, y); P.lineTo(x - 2 * s, y + top); P.lineTo(x + 16 * s, y - 2 * s); P.lineTo(x + 2 * s, y + 7 * s); P.closePath();
    P.fillStyle = css(PAPERS.white); P.fill();
    P.fillStyle = css(PAPERS.black); P.beginPath(); P.arc(x + (3 + gaze * 5) * s, y - (1 - gazeY * 2) * s, 5 * s, 0, 7); P.fill();
    P.fillRect(x - 15 * s, y + top - 3 * s, 32 * s, 3 * s);
  } else {
    P.fillStyle = css(PAPERS.black); P.fillRect(x - 14 * s, y - 1 * s, 30 * s, 4 * s);
  }
  // the brow: a single cut strip, raised or knitted
  const up = pose.browUp ?? 0, tilt = pose.browTilt ?? 0;
  P.save(); P.translate(x, y - 20 * s - up * 8 * s); P.rotate(tilt * 0.35);
  P.fillStyle = css(PAPERS.black); P.fillRect(-16 * s, -2.5 * s, 34 * s, 5 * s); P.restore();
}
function mouthCut(P, pose, x, y, s) {
  const m = pose.mouth ?? 0, jaw = clamp01(pose.jaw ?? 0);
  P.fillStyle = css(PAPERS.vermilion);
  P.beginPath(); P.moveTo(x - 10 * s, y - m * 5 * s); P.lineTo(x + 8 * s, y + m * 2 * s); P.lineTo(x + 8 * s, y + (3 + jaw * 10) * s); P.lineTo(x - 8 * s, y + (2 + jaw * 6) * s - m * 4 * s); P.closePath(); P.fill();
}

/** A person's head in profile, cut from skin paper, facing +x. */
function humanHead(P, j, spec, o) {
  const R = j.B.headR, pose = j.pose, skin = spec.skin;
  P.save(); P.translate(j.headC[0], j.headC[1]); P.rotate(j.headA); P.scale(R / 72, R / 72);
  cut(P, [[-22, 40], [22, 40], [24, 100], [-22, 100]], skin, { seed: 40, snips: 1 });
  if (spec.hair === "long") cut(P, [[-40, -60], [-80, -10], [-86, 120], [-40, 130], [-30, 20]], paper(spec.hairRgb ?? PAPERS.black), { seed: 41 });
  cut(P, [[-58, -30], [-34, -66], [14, -72], [50, -52], [60, -26], [78, 6], [66, 16], [70, 30], [62, 40], [56, 58], [24, 66], [-12, 56], [-44, 32], [-60, 4]], skin, { seed: 42 });
  eye(P, pose, o, 34, -12, 1.25);
  mouthCut(P, pose, 58, 34, 1);
  if (spec.mustache) cut(P, [[40, 24], [70, 22], [62, 30], [40, 32], [26, 40], [30, 28]], PAPERS.black, { seed: 43, snips: 1, edge: false });
  // the ear and an earring
  cut(P, [[-22, -8], [-6, -12], [-2, 8], [-14, 20], [-26, 10]], shade(skin, 0.9), { seed: 44, snips: 1 });
  if (spec.earring !== false) { P.fillStyle = css(PAPERS.gold); P.beginPath(); P.arc(-14, 28, 8, 0, 7); P.fill(); }
  // hair or crown
  if (spec.crown) crown(P, spec);
  else cut(P, [[-62, -22], [-44, -66], [-2, -80], [36, -66], [50, -50], [8, -58], [-28, -40], [-44, 10], [-62, 12]], paper(spec.hairRgb ?? PAPERS.black), { seed: 45 });
  if (spec.mark) { P.fillStyle = css(PAPERS.vermilion); P.fillRect(42, -58, 6, 18); }
  P.restore();
}
/** A god's crown: a tall gold mukut cut into points, a red jewel in its band, lace in its face. */
function crown(P, spec) {
  const g = paper(spec.crownRgb ?? PAPERS.gold);
  cut(P, [[-64, -30], [-60, -70], [-40, -76], [-34, -128], [-18, -100], [-4, -168], [12, -102], [28, -130], [32, -78], [52, -70], [54, -36], [10, -52]], g, { seed: 46, snips: 2 });
  punch(P, (Q) => { diamonds(Q, [-50, -60], [44, -62], 7, 6); rosette(Q, -4, -112, 16, 6); });
  P.fillStyle = css(PAPERS.vermilion); P.beginPath(); P.arc(-4, -64, 9, 0, 7); P.fill();
}
/** A monkey's head: a round fur skull, a pale muzzle that pushes forward, a small ear. */
function monkeyHead(P, j, spec, o) {
  const R = j.B.headR, pose = j.pose, fur = spec.fur, face = spec.skin;
  P.save(); P.translate(j.headC[0], j.headC[1]); P.rotate(j.headA); P.scale(R / 72, R / 72);
  cut(P, [[-26, 36], [22, 36], [26, 100], [-24, 100]], fur, { seed: 50, snips: 1 });
  cut(P, ring(-4, -6, 70, 66, 14), fur, { seed: 51 });
  // the face and muzzle (a heart-shaped pale patch, and the jaw that swells forward)
  const jawOpen = clamp01(pose.jaw ?? 0) * 10, swell = clamp01(pose.swell ?? 0);
  cut(P, [[-8, -46], [34, -52], [56, -30], [62, -6], [92, 6], [96, 26], [84, 42 + jawOpen], [56, 58 + jawOpen + swell * 12], [20, 60 + swell * 16], [0, 40], [-14, 0]], face, { seed: 52 });
  // the jaw: Indra's thunderbolt broke it (pose.swell 0..1, set by the film); a darker bruise of paper
  if (swell > 0.05) cut(P, [[20, 44], [56, 46], [70, 62], [40, 80], [14, 66]], shade(face, 0.82), { seed: 53, snips: 1 });
  P.fillStyle = css(PAPERS.black); P.beginPath(); P.arc(88, 12, 4, 0, 7); P.fill(); // the nostril
  eye(P, pose, o, 34, -18, 1.15);
  mouthCut(P, pose, 78, 38 + swell * 4, 0.9);
  cut(P, ring(-30, -4, 18, 22, 10), shade(face, 0.95), { seed: 54, snips: 1 });
  P.fillStyle = css(shade(fur, 0.6)); P.beginPath(); P.arc(-30, -2, 8, 0, 7); P.fill();
  // a tuft of fur on the crown
  cut(P, [[-30, -60], [-18, -92], [-6, -66], [6, -96], [14, -64]], fur, { seed: 55, snips: 1 });
  P.restore();
}

// ------------------------------------------------------------------ body and cloth
function torso(P, j, spec, wind = 1, t = 0, drag = null) {
  P.save(); P.translate(j.hip[0], j.hip[1]); P.rotate(j.lean);
  const L0 = j.B.shoulderY - j.B.hipY, body = spec.fur ?? spec.skin;
  cut(P, [[-42, 8], [-36, L0 * 0.4], [-44, L0 * 0.9], [-16, L0 * 1.05], [24, L0 * 1.05], [50, L0 * 0.86], [54, L0 * 0.5], [44, L0 * 0.24], [48, 8]], body, { seed: 60 });
  if (spec.fur) cut(P, [[8, L0 * 0.18], [40, L0 * 0.24], [44, L0 * 0.7], [20, L0 * 0.8], [6, L0 * 0.5]], spec.skin, { seed: 61, snips: 1 });
  // a necklace and armlets of gold paper for a god
  if (spec.jewels) {
    cut(P, [[-30, L0 * 0.98], [10, L0 * 0.76], [46, L0 * 0.9], [44, L0 * 0.82], [10, L0 * 0.66], [-28, L0 * 0.9]], PAPERS.gold, { seed: 62, snips: 2 });
    punch(P, (Q) => diamonds(Q, [-22, L0 * 0.92], [40, L0 * 0.84], 6, 4));
  }
  if (spec.scarf) {
    // a long scarf: a ribbon from the shoulder that streams out behind in waves on the wind
    // and hangs straight down the back when the wind stops; it tapers to a forked tip
    const s = paper(spec.scarf), w = clamp01(wind * (spec.flyScarf ?? 1)), N = 9, spine = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, wave = Math.sin(u * 5.5 - t * 6.0) * 26 * u * w;
      const hang = [-42 - u * 18, L0 * (0.96 - u * 0.78)];
      const fly = [-40 - u * 250, L0 * (0.97 - u * 0.12) + wave];
      spine.push(lerp2(hang, fly, w));
    }
    // and follows the body late, settling after it stops (kit/follow.js)
    const bent = bendChain(spine, drag, spec.scarfFollow ?? 0.9, 1.4);
    spine.splice(0, spine.length, ...bent);
    const side = (k) => spine.map((p, i) => {
      const a = spine[Math.max(0, i - 1)], b = spine[Math.min(N, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const half = lerp(13, 7, i / N) * k;
      return [p[0] - (dy / l) * half, p[1] + (dx / l) * half];
    });
    const L = side(1), R = side(-1), tip = spine[N], back = spine[N - 1];
    const fork = [lerp(tip[0], back[0], 0.6), lerp(tip[1], back[1], 0.6)];
    const pts = [...L, fork, ...R.reverse()];
    cut(P, pts, s, { seed: 63 });
    punch(P, (Q) => { for (let i = 2; i < N - 1; i += 1) diamonds(Q, spine[i], spine[i], 1, 4); });
  }
  P.restore();
}
function cloth(P, j, spec, g) {
  const rgb = paper(spec.cloth);
  cut(P, g.poly, rgb, { seed: 70, snips: 1 });
  // the lace: a band of diamonds above the hem and a rosette, so the leg shows through
  punch(P, (Q) => {
    for (const [a, b] of g.hem) diamonds(Q, [a[0], a[1] - 26], [b[0], b[1] - 26], Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 26)), 7);
    const cx = g.poly.reduce((s, p) => s + p[0], 0) / g.poly.length, cy = g.poly.reduce((s, p) => s + p[1], 0) / g.poly.length;
    if (spec.rosette !== false) rosette(Q, cx, cy, 26, 8);
  });
  if (spec.border) for (const [a, b] of g.hem) cut(P, [a, b, add(b, [0, -12]), add(a, [0, -12])], paper(spec.border), { seed: 71, snips: 2 });
}

/** A monkey's tail: an S of fur paper from the base of the spine, curling up at the tip. */
function tail(P, j, spec, t, drag) {
  const base = j.hip, sway = Math.sin((t ?? 0) * 2.2) * 0.15 + (spec.tailLift ?? 0);
  let pts = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10, a = Math.PI * (0.95 + 0.9 * u) + sway * u;
    pts.push([base[0] - 30 - u * 170 + Math.cos(a) * 30 * u, base[1] - 20 - Math.sin(a + u) * 150 * u]);
  }
  pts = bendChain(pts, drag, spec.tailFollow ?? 1.0, 0.7); // it follows the body late (kit/follow.js)
  const L = [], R = [];
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)], r = pts[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, w = lerp(16, 7, i / 10);
    L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]); R.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
  });
  cut(P, [...L, ...R.reverse()], spec.fur, { seed: 80, snips: 1 });
}

/** Draw a character as a jointed paper figure. Returns its solved joints (local space). */
export function drawPaper(c, pose, spec, o = {}) {
  const j = solve(pose, spec.bones);
  const { sc, face, at } = placement(pose, spec, o), upm = upmOf(spec);
  const info = { upm, sc, face, t: o.t ?? 0 };
  const bl = o.blink === false || (pose.lid ?? 0) >= 0.9 ? null : blinkAt(o.t ?? 0, o.blinkSeed ?? seedOf(o.id ?? spec.height));
  const g = spec.cloth ? garment(j, spec, pose.drag) : null;
  const body = spec.fur ?? spec.skin, far = shade(body, 0.86), near = body, s = seedOf(o.id ?? 1);
  piece(c, (P) => {
    at(P);
    if (spec.tail) tail(P, j, spec, o.t, pose.drag);
    limb(P, j.shB, j.armB.mid, 32, 26, far, s + 1);
    limb(P, j.armB.mid, j.armB.end, 26, 18, far, s + 2);
    hand(P, j.armB.end, j.armB.a2, spec.fur ? shade(spec.skin, 0.9) : far, pose.gripB ?? 0, s + 3);
    limb(P, j.hip, j.legB.mid, 44, 30, far, s + 4);
    limb(P, j.legB.mid, j.legB.end, 30, 20, far, s + 5);
    foot(P, j.legB.end, spec.fur ? shade(spec.skin, 0.9) : far, s + 6);
    pin(P, j.armB.mid, 5); pin(P, j.legB.mid, 6);
    if (spec.behind) spec.behind(P, j, o);
    torso(P, j, spec, windAt(o.env, o.t ?? 0), o.t ?? 0, pose.drag);
    limb(P, j.hip, j.legF.mid, 44, 30, near, s + 7);
    limb(P, j.legF.mid, j.legF.end, 30, 20, near, s + 8);
    foot(P, j.legF.end, spec.fur ? spec.skin : near, s + 9);
    if (g) cloth(P, j, spec, g);
    pin(P, j.hip, 7); pin(P, j.legF.mid, 6);
    if (spec.monkey) monkeyHead(P, j, spec, { blink: bl ? bl.lid : 0 }); else humanHead(P, j, spec, { blink: bl ? bl.lid : 0 });
    limb(P, j.shF, j.armF.mid, 32, 26, near, s + 10);
    limb(P, j.armF.mid, j.armF.end, 26, 18, near, s + 11);
    hand(P, j.armF.end, j.armF.a2, spec.fur ? spec.skin : near, pose.gripF ?? 0, s + 12);
    pin(P, j.shF, 7); pin(P, j.armF.mid, 6);
    if (spec.prop) spec.prop(P, j, info);
    if (o.prop) o.prop(P, j, info);
  }, { lift: (o.air ? 26 : 14) + (o.depth ?? 0) * 40, alpha: o.alpha });
  registerFigure(c, at, spec, j, o, { g, bl, soft: (o.depth ?? 0) > 0.35 || (o.alpha ?? 1) < 0.5, face, crown: spec.crown ? 170 : spec.monkey ? 100 : 120 });
  return j;
}
