// The puppet figure as the reference films cut it, one rig for every man, woman, god and giant:
// flat colour pieces with a thin dark outline, a small profile head and its neck cut as one piece
// under a tall crown, a frontal chest, tube limbs joined by gold pins, plain gold bands, boot-like
// feet, and a dhoti split at the front over the knees (a sari to the ankles for a woman). An
// identity (cast/*.mjs) says how each is cut and painted, from a vocabulary wide enough that no two
// characters need to share a look: hair styles, beards, crowns, extra heads and arms, an upper
// cloth, jewels and the things a character holds.
// The figure faces right (+x); y points down; the pelvis (the middle of the belt) is the origin.
// A standing figure is about 610 units from sole to the top of the head at scale 1 (crown aside).
//
// The face takes pose.face = { open, look, lookY, brow, mouth, smile }: eye openness 0..1, where
// the pupil looks (-1 back .. 1 front; lookY up -1 .. down 1), the brows ('calm' | 'sad' |
// 'stern' | 'lift'), the mouth's opening 0..1 and a smile -1..1.
import { Rig } from './rig.mjs';
import { paint as basePaint, topLight, dots, poly, curve, line } from './paint.mjs';
import { prng, shade, rgba, drift, clamp, DEG, TAU } from '../core/math.mjs';
import { marigolds } from '../props/flora.mjs';
import { quiver } from '../props/arms.mjs';
import { mailOver, shoulder, kundala } from '../props/mail.mjs';
import { check } from '../cast/canon.mjs';

const INK = '#2e2010';
const W = 2.3;       // the outline
const LW = 0.64;     // the older ornaments' strokes, thinned to the same weight
const GOLD = '#cbac47';
const GOLD_D = '#a07c22';
const RED = '#b8322a';
const CREAM = '#f1e9cf';
const CORD = '#a8895a';  // a rope of bark fibre
const SCALE = 1.2;   // the pieces are cut at 1/1.2 of the figure's size on the stage

/** The older ornaments paint through this: the same ink, at the figure's line weight. */
function paint(ctx, fill, opts, o = {}) {
  return basePaint(ctx, fill, opts, { ...o, line: INK, width: (o.width ?? 3.6) * LW });
}

/** Fill the current path and outline it thinly (or fill flat in silhouette mode). */
function fill(ctx, color, o, { width = W, light = 0.04, y0 = null, y1 = null } = {}) {
  if (o.mono) { ctx.fillStyle = o.mono; ctx.fill(); if (width) { ctx.strokeStyle = o.mono; ctx.lineWidth = width; ctx.stroke(); } return; }
  if (light && y0 != null) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, shade(color, light)); g.addColorStop(1, shade(color, -light));
    ctx.fillStyle = g;
  } else ctx.fillStyle = color;
  ctx.fill();
  if (width) { ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}

function dotRow(ctx, pts, gap, r, color, o) {
  if (o.mono) return;
  ctx.fillStyle = color;
  let carry = gap / 2;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const L = Math.hypot(x1 - x0, y1 - y0);
    for (let d = carry; d < L; d += gap) {
      const k = d / L;
      ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, 0, TAU); ctx.fill();
    }
    carry = (carry + Math.ceil((L - carry) / gap) * gap) - L;
  }
}

/** Points along a smooth curve through pts (Catmull-Rom), n to each span. */
function along(pts, n = 24) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** A tube limb from (0,0) down to (0,len), round at both ends. */
function tube(ctx, len, w0, w1, color, o) {
  const r0 = w0 / 2, r1 = w1 / 2;
  ctx.beginPath();
  ctx.moveTo(-r0, 0); ctx.arc(0, 0, r0, Math.PI, 0, false);
  ctx.lineTo(r1, len); ctx.arc(0, len, r1, 0, Math.PI, false); ctx.closePath();
  fill(ctx, color, o, { y0: -r0, y1: len + r1 });
}

/** A plain band across a limb at y (gold unless told). */
function goldBand(ctx, y, w, h, o, color = GOLD) {
  if (o.mono) return;
  ctx.beginPath(); ctx.rect(-w / 2, y - h / 2, w, h);
  fill(ctx, color, o, { width: 1.6, light: 0 });
}

/** A joint's pin: a small gold stud. */
function stud(ctx, x, y, o, r = 2.6) {
  if (o.mono) return;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  fill(ctx, GOLD, o, { width: 1.3, light: 0 });
}

// ------------------------------------------------------------------ hands, held things, hair and crowns

function fingers(ctx, skin, opts, { len = 22, x0 = -10, x1 = 9, y0 = 26 } = {}) {
  const n = 4, w = (x1 - x0) / n;
  for (let k = 0; k < n; k++) {
    const x = x0 + w * (k + 0.5);
    const l = len * (k === 0 || k === 3 ? 0.82 : 1);
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y0 - 4, w, l + 4, w / 2);
    paint(ctx, skin, opts, { width: 2 });
  }
}

export function hand(ctx, kind, skin, opts) {
  // a hand hangs from the wrist pin (0,0) along +y; its thumb is on the +x side
  if (kind === 'fist' || kind === 'point') {
    ctx.beginPath(); ctx.ellipse(0, 16, 14, 17, 0, 0, TAU);
    paint(ctx, skin, opts, { width: 3 });
    if (!opts.mono) for (const y of [10, 17, 24]) line(ctx, [[-9, y], [4, y + 1]], rgba(INK, 0.55), 1.6, opts);
    curve(ctx, [[8, 6], [16, 12], [14, 22], [6, 20]], true, 0.4);
    paint(ctx, skin, opts, { width: 2.4 });
    if (kind === 'point') {
      ctx.beginPath(); ctx.roundRect(2, 24, 9, 30, 4.5);
      paint(ctx, skin, opts, { width: 2.4 });
    }
    return;
  }
  if (kind === 'cup') {
    curve(ctx, [[-11, 0], [-13, 16], [-6, 30], [8, 32], [16, 20], [12, 2]]);
    paint(ctx, skin, opts, { width: 3 });
    if (!opts.mono) line(ctx, [[-6, 24], [10, 22]], rgba(INK, 0.5), 1.6, opts);
    return;
  }
  // an open hand (also blessing and joined palms): a palm, four fingers and a thumb
  curve(ctx, [[-11, 0], [-13, 14], [-11, 28], [11, 28], [12, 14], [10, 0]], true, 0.35);
  paint(ctx, skin, opts, { width: 3 });
  fingers(ctx, skin, opts, { len: 20, x0: -12, x1: 11, y0: 27 });
  curve(ctx, [[9, 6], [20, 12], [23, 20], [16, 22], [9, 16]], true, 0.4);
  paint(ctx, skin, opts, { width: 2.4 });
  if (!opts.mono) {
    ctx.beginPath(); ctx.arc(-1, 16, 6, 0.2, 2.2); ctx.strokeStyle = rgba(INK, 0.4); ctx.lineWidth = 1.4; ctx.stroke();
  }
}

/**
 * Shiva's jata: matted locks coiled high on the crown, bound with rudraksha beads, a lock falling
 * at the back, and the crescent moon set at its side (its `moon` 0..1 shows it rising into place).
 * Drawn the way the reference films cut him: a tall dark column leaning slightly back.
 */
function crownJata(ctx, c, opts, moon = 1) {
  const col = c.color || '#2a1f18', lit = shade(col, 0.3);
  const H = c.height ?? 84;
  // the jata as the reference films' Shiva wears it: the locks gathered into one column above the
  // forehead, full at the base and narrowing a little to a rounded dome, bound in rows of beads
  const outline = () => curve(ctx, [[-38, -60], [-38, -62 - H * 0.45], [-32, -62 - H * 0.85], [-14, -66 - H], [6, -64 - H], [20, -62 - H * 0.85], [26, -62 - H * 0.45], [28, -62]], true, 0.3);
  outline();
  paint(ctx, col, opts, { width: 3, grad: opts.mono ? null : topLight(ctx, col, -72 - H, -58, 0.16) });
  if (opts.mono) return;
  // the locks wound round it, then the beads
  ctx.save(); outline(); ctx.clip();
  for (let y = -70; y > -70 - H; y -= 13) {
    ctx.beginPath();
    for (let x = -42; x <= 30; x += 4) ctx.lineTo(x, y + Math.sin(x * 0.16 + y * 0.3) * 2.6);
    ctx.strokeStyle = rgba(lit, 0.5); ctx.lineWidth = 1.8; ctx.stroke();
  }
  for (const u of [0.06, 0.4, 0.72]) {
    const y = -64 - u * H;
    for (let x = -34; x <= 26; x += 7) { ctx.beginPath(); ctx.arc(x, y + Math.sin((x + 5) * 0.06) * 3, 2.7, 0, TAU); ctx.fillStyle = '#efe4c8'; ctx.fill(); }
  }
  ctx.restore();
  // the crescent, set in the front of the column, high
  if (moon > 0) {
    ctx.save(); ctx.globalAlpha *= moon;
    ctx.translate(14, -64 - H * 0.56); ctx.rotate(-0.5);
    ctx.beginPath(); ctx.arc(0, 0, 18, Math.PI * 0.2, Math.PI * 1.8); ctx.arc(7, -1, 14.5, Math.PI * 1.75, Math.PI * 0.25, true); ctx.closePath();
    paint(ctx, '#f6f8ff', opts, { width: 2.2 });
    ctx.restore();
  }
}

/** Peacock feathers standing up out of the hair, leaning back: [x, y] where they are tucked, n of them. */
function peacock(ctx, x, y, n, opts, t = 0) {
  for (let k = n - 1; k >= 0; k--) {
    const L = 84 - k * 9;
    ctx.save(); ctx.translate(x - k * 7, y); ctx.rotate(-0.24 - k * 0.3 + drift(31 + k, t, 0.5) * 0.05);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-3, -L * 0.5, 0, -L);
    ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 4; ctx.stroke();
    if (!opts.mono) { ctx.strokeStyle = '#cfae4c'; ctx.lineWidth = 2; ctx.stroke(); }
    for (const [rx, ry, col] of [[14, 21, '#2f7a52'], [10, 14.5, '#c9962f'], [7.4, 10, '#2aa6a0'], [4.4, 6, '#1d2f7a']]) {
      ctx.beginPath(); ctx.ellipse(0, -L - 4 + (21 - ry) * 0.35, rx, ry, 0, 0, TAU);
      if (rx === 14) paint(ctx, col, opts, { width: 2.4 }); else if (!opts.mono) { ctx.fillStyle = col; ctx.fill(); }
    }
    ctx.restore();
  }
}

/** A mountain woman's band of leaves and beads round the hair, with peacock feathers behind. */
function crownFeathers(ctx, c, opts, t) {
  peacock(ctx, -20, -74, c.feathers ?? 2, opts, t);
  const band = [[-44, -48], [-34, -66], [-8, -76], [18, -76], [32, -66]];
  curve(ctx, band, false);
  ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
  if (opts.mono) return;
  ctx.strokeStyle = c.color || '#b8322a'; ctx.lineWidth = 6; ctx.stroke();
  band.forEach(([x, y], i) => { ctx.save(); ctx.translate(x, y); ctx.rotate(-0.9 + i * 0.4); ctx.beginPath(); ctx.ellipse(0, -9, 5, 11, 0, 0, TAU); paint(ctx, '#5b8a3c', opts, { width: 1.6 }); ctx.restore(); });
  dotRow(ctx, along(band), 8, 2.4, '#f2ead6', opts);
}

/** A craftsman's cloth wound round the brow, knotted behind, its two ends hanging loose. */
function crownHeadband(ctx, c, opts, t) {
  const col = c.color || RED;
  for (const [a, L, k] of [[2.3, 62, 0], [1.9, 50, 1]]) { ctx.save(); ctx.translate(-48, -50); ctx.rotate(a - Math.PI / 2 + drift(11 + k, t, 0.7) * 0.16); curve(ctx, [[-6, 0], [-9, L * 0.55], [-13, L], [2, L * 0.9], [11, L], [8, L * 0.5], [6, 0]], true, 0.3); paint(ctx, k ? shade(col, -0.16) : col, opts, { width: 2.8 }); ctx.restore(); }
  curve(ctx, [[-54, -56], [-34, -74], [0, -84], [30, -80], [34, -66], [2, -69], [-30, -58], [-50, -42]], true, 0.4); paint(ctx, col, opts, { width: 2.8 });
  ctx.beginPath(); ctx.arc(-49, -49, 8, 0, TAU); paint(ctx, shade(col, 0.1), opts, { width: 2.4 });
  if (!opts.mono) curve(ctx, [[-50, -52], [-31, -67], [1, -77], [31, -73]], false, 0.4), ctx.strokeStyle = c.stripe || CREAM, ctx.lineWidth = 2.6, ctx.stroke();
}

/** The Ocean's crown: branches of red coral over a gold band set with pearls, a conch at the brow. */
function crownCoral(ctx, c, opts) {
  const col = c.color || '#d8462e', H = c.height ?? 78;
  const branch = (x, y, a, L, w, deep) => {
    const X = x + Math.sin(a) * L, Y = y - Math.cos(a) * L;
    for (const [q, k] of [[opts.mono || INK, 5], [col, 0]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.sin(a) * L * 0.3, y - Math.cos(a) * L * 0.6, X, Y); ctx.strokeStyle = q; ctx.lineWidth = w + k; ctx.lineCap = 'round'; ctx.stroke(); }
    if (deep) { branch(X, Y, a - 0.5, L * 0.62, w * 0.74, deep - 1); branch(X, Y, a + 0.42, L * 0.66, w * 0.74, deep - 1); }
  };
  for (const [x, a, k] of [[-34, -0.62, 0.8], [18, 0.4, 0.72], [-18, -0.24, 1], [2, 0.08, 1.12]]) branch(x, -64, a, H * 0.46 * k, 9, 2);
  curve(ctx, [[-46, -46], [-28, -64], [2, -72], [32, -64]], false); ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 17; ctx.stroke();
  if (opts.mono) return;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 12.5; ctx.stroke(); dotRow(ctx, along([[-46, -46], [-28, -64], [2, -72], [32, -64]]), 9, 3.5, '#fbf4e6', opts);
  ctx.save(); ctx.translate(20, -80); ctx.rotate(-0.25); curve(ctx, [[-13, 8], [-14, -6], [-4, -17], [3, -27], [7, -15], [14, -3], [9, 9], [-2, 13]], true, 0.4); paint(ctx, '#fbf1dc', opts, { width: 2.6 }); for (const y of [-8, 0]) line(ctx, [[-11, y], [10, y - 5]], '#c08a6a', 2.2, opts); ctx.restore();
}

/** A king's turban (ushnisha): long cloth wound round and round, heaped higher at the back, one end let down behind, a jewel and a plume at the brow. */
export function crownTurban(ctx, c, opts = {}, t = 0) {
  const col = c.color || '#2f7f86', band = c.band || GOLD, wrap = () => curve(ctx, [[-52, -50], [-62, -76], [-54, -108], [-26, -126], [8, -120], [32, -100], [40, -76], [34, -62], [2, -70], [-28, -62]], true, 0.4);
  ctx.save(); ctx.translate(-50, -58); ctx.rotate(0.32 + drift(13, t, 0.6) * 0.08); curve(ctx, [[-10, -6], [-18, 40], [-22, 92], [-2, 98], [10, 90], [8, 40], [8, -4]], true, 0.3); paint(ctx, shade(col, -0.12), opts, { width: 2.8 }); if (!opts.mono) line(ctx, [[-20, 82], [9, 80]], band, 6, opts); ctx.restore();
  wrap(); paint(ctx, col, opts, { width: 3, grad: opts.mono ? null : topLight(ctx, col, -126, -56, 0.2) });
  if (!opts.mono) {
    ctx.save(); wrap(); ctx.clip();
    for (const [a, b, q, w] of [[[-66, -66], [36, -108], [-22, -76], 0], [[-66, -84], [24, -122], [-26, -92], 0], [[-62, -100], [0, -132], [-32, -108], 1], [[-40, -56], [44, -84], [6, -74], 1]]) { ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...q, ...b); ctx.strokeStyle = w ? band : rgba(INK, 0.55); ctx.lineWidth = w ? 5 : 2; ctx.stroke(); }
    ctx.restore();
  }
  ctx.save(); ctx.translate(22, -90); // the plume rises from behind the jewel
  for (const [a, L] of [[-0.5, 46], [-0.16, 58], [0.2, 48]]) { ctx.save(); ctx.rotate(a + drift(17, t, 0.7) * 0.05); curve(ctx, [[0, 0], [-7, -L * 0.6], [-1, -L], [8, -L * 0.55]], true, 0.4); paint(ctx, c.plume || CREAM, opts, { width: 2 }); ctx.restore(); }
  ctx.beginPath(); ctx.ellipse(0, 2, 12, 15, 0, 0, TAU); paint(ctx, GOLD, opts, { width: 2.4 }); ctx.beginPath(); ctx.arc(0, 2, 6, 0, TAU); paint(ctx, c.jewel || RED, opts, { width: 1.6 }); ctx.restore();
}

/** Flowers worn in the hair by the singers of heaven: a thick wreath, a lotus set in it over the brow. */
function crownWreath(ctx, c, opts) {
  marigolds(ctx, [[-54, -40], [-48, -62], [-28, -78], [4, -84], [36, -72]], 12, opts);
  ctx.save(); ctx.translate(10, -84); ctx.rotate(0.12); for (const k of [-2, 2, -1, 1, 0]) { ctx.save(); ctx.rotate(k * 0.44); curve(ctx, [[0, 4], [-10, -16], [0, -40 + Math.abs(k) * 5], [10, -16]], true, 0.4); paint(ctx, k % 2 ? shade(c.color || '#f2a6b4', 0.12) : c.color || '#f2a6b4', opts, { width: 2 }); ctx.restore(); } ctx.restore();
}

/** A princess's strings of pearl over the parted hair, with a drop on the brow. */
function crownPearls(ctx, c, opts) {
  for (const pts of [[[-58, -30], [-42, -56], [-10, -70], [28, -66]], [[-50, -66], [-26, -84], [4, -86], [30, -72]]]) { const q = along(pts); ctx.beginPath(); q.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke(); dotRow(ctx, q, 7.4, 3.6, '#fbf4e6', opts); }
  ctx.beginPath(); ctx.arc(30, -62, 8, 0, TAU); paint(ctx, GOLD, opts, { width: 2 }); ctx.beginPath(); ctx.arc(30, -62, 4, 0, TAU); paint(ctx, c.jewel || RED, opts, { width: 1.2 }); ctx.beginPath(); ctx.arc(31, -50, 4.4, 0, TAU); paint(ctx, '#fbf4e6', opts, { width: 1.6 });
}

/** The karanda-mukuta of the goddesses: rounds like upturned pots, each smaller than the one below. */
function crownKaranda(ctx, c, opts) {
  const col = c.color || GOLD, n = c.tiers ?? 5, H = c.height ?? 78, h = H / n;
  for (let k = n - 1; k >= 0; k--) {
    const y = -60 - k * h, w = 36 * (1 - (k / n) * 0.78);
    curve(ctx, [[-4 - w, y - h * 0.2], [-4 - w * 0.9, y - h * 0.95], [-4, y - h * 1.2], [-4 + w * 0.9, y - h * 0.95], [-4 + w, y - h * 0.2], [-4, y + h * 0.12]], true, 0.4);
    paint(ctx, col, opts, { width: 2.4, grad: opts.mono ? null : topLight(ctx, col, y - h * 1.2, y, 0.24) });
    if (!opts.mono) dotRow(ctx, [[-4 - w * 0.8, y - h * 0.3], [-4 + w * 0.8, y - h * 0.3]], 6, 1.5, CREAM, opts);
  }
  ctx.beginPath(); ctx.arc(-4, -66 - H, 5, 0, TAU); paint(ctx, c.jewel || RED, opts, { width: 1.8 });
  curve(ctx, [[-44, -52], [-24, -68], [6, -74], [30, -66]], false);
  ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 9; ctx.stroke();
  if (opts.mono) return;
  ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(16, -73, 5.4, 0, TAU); paint(ctx, c.jewel || RED, opts, { width: 1.6 });
}

function crownFlame(ctx, c, opts) {
  const col = c.color || GOLD;
  const pts = [[-32, -58]];
  const n = 6;
  for (let k = 0; k <= n; k++) {
    const x = -32 + (k / n) * 66;
    pts.push([x - 4, -78]);
    pts.push([x + 1, -102 - (k % 2 ? 0 : 12) - (k === 3 ? 18 : 0)]);
  }
  pts.push([34, -58]);
  poly(ctx, pts);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -118, -58, 0.22) });
  poly(ctx, [[-32, -58], [-32, -74], [34, -74], [34, -58]]);
  paint(ctx, shade(col, -0.1), opts, { width: 2.4 });
  if (!opts.mono) {
    for (let x = -26; x <= 28; x += 9) { ctx.beginPath(); ctx.arc(x, -66, 3.4, 0, TAU); ctx.fillStyle = c.jewel || '#c03a24'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * LW; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(2, -88, 8, 0, TAU); paint(ctx, CREAM, opts, { width: 2 });
  }
}

/** An asura's horns, sweeping back and up from a studded band at the brow: `span` how far they reach. */
function crownHorns(ctx, c, opts) {
  const horn = c.horn || '#d8c7a0', k = c.span ?? 1;
  for (const [x, lean, s, dark] of [[20, 0.5, 0.86, -0.22], [-18, -0.12, 1, 0]]) { // the far one first
    ctx.save(); ctx.translate(x, -70); ctx.rotate(lean); ctx.scale(s * k, s * k);
    const edge = () => { ctx.beginPath(); ctx.moveTo(-13, 6); ctx.bezierCurveTo(-34, -24, -46, -66, -18, -108); ctx.bezierCurveTo(-22, -70, -2, -40, 13, 4); ctx.closePath(); };
    edge(); paint(ctx, shade(horn, dark), opts, { width: 3 / (s * k), grad: opts.mono ? null : topLight(ctx, shade(horn, dark), -108, 6, 0.3) });
    if (!opts.mono) { ctx.save(); edge(); ctx.clip(); for (let i = 0; i < 6; i++) { const y = -4 - i * 13; ctx.beginPath(); ctx.moveTo(-50, y - 6); ctx.quadraticCurveTo(-20, y + 8, 16, y); ctx.strokeStyle = rgba(INK, 0.4); ctx.lineWidth = 2; ctx.stroke(); } ctx.restore(); }
    ctx.restore();
  }
  const col = c.color || GOLD;
  poly(ctx, [[-32, -56], [-30, -76], [-12, -80], [4, -92], [18, -80], [34, -76], [36, -56]]);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -92, -56, 0.2) });
  if (opts.mono) return;
  for (let x = -25; x <= 30; x += 9) { ctx.beginPath(); ctx.arc(x, -64, 3, 0, TAU); ctx.fillStyle = CREAM; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = LW; ctx.stroke(); }
  ctx.beginPath(); ctx.arc(4, -78, 5.6, 0, TAU); paint(ctx, c.jewel || RED, opts, { width: 1.8 });
}

/** A diadem: one band of gold round the brow, a tall leaf standing over the forehead between two small ones, the hair free above it. */
function crownDiadem(ctx, c, opts) {
  const col = c.color || GOLD, band = [[-52, -40], [-42, -56], [-18, -68], [10, -72], [34, -68]];
  const leaf = (x, y, w, h, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-w, 0); ctx.bezierCurveTo(-w * 1.2, -h * 0.5, -w * 0.3, -h * 0.72, 0, -h); ctx.bezierCurveTo(w * 0.3, -h * 0.72, w * 1.2, -h * 0.5, w, 0); ctx.closePath(); paint(ctx, col, opts, { width: 2.6, grad: opts.mono ? null : topLight(ctx, col, -h, 0, 0.26) }); if (!opts.mono) { ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -h * 0.72); ctx.strokeStyle = GOLD_D; ctx.lineWidth = 2; ctx.stroke(); } ctx.restore(); };
  leaf(-8, -66, 9, 30, -0.3); leaf(34, -66, 7, 24, 0.24); leaf(15, -68, 13, 56, 0.02);
  curve(ctx, band, false); ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke(); if (opts.mono) return;
  ctx.strokeStyle = col; ctx.lineWidth = 10; ctx.stroke(); dotRow(ctx, along(band), 8, 2, CREAM, opts);
  ctx.beginPath(); ctx.ellipse(15, -78, 6.5, 9, 0, 0, TAU); paint(ctx, c.jewel || RED, opts, { width: 2 });
}

/** The Sun's crown: a round cap of gold, long rays standing all round it, a red sun set in the front. */
function crownRays(ctx, c, opts) {
  const col = c.color || GOLD, H = c.height ?? 62, n = 9;
  for (const [k0, len, w, tone] of [[0.5, H * 0.8, 9, '#d8582a'], [0, H, 10, col]]) for (let k = 0; k < n - (k0 ? 1 : 0); k++) { const a = -1.5 + ((k + k0) / (n - 1)) * 3; ctx.save(); ctx.translate(2 + Math.sin(a) * 27, -84 - Math.cos(a) * 21); ctx.rotate(a * 0.86); ctx.beginPath(); ctx.moveTo(-w, 4); ctx.quadraticCurveTo(-w * 0.5, -len * 0.5, 0, -len); ctx.quadraticCurveTo(w * 0.5, -len * 0.5, w, 4); ctx.closePath(); paint(ctx, tone, opts, { width: 2.4 }); ctx.restore(); }
  curve(ctx, [[-32, -62], [-30, -90], [-14, -108], [4, -112], [22, -108], [36, -90], [36, -62]], true, 0.36); paint(ctx, col, opts, { width: 3, grad: opts.mono ? null : topLight(ctx, col, -112, -62, 0.26) });
  poly(ctx, [[-36, -58], [-34, -74], [36, -74], [38, -58]]); paint(ctx, shade(col, 0.1), opts, { width: 2.6 }); if (opts.mono) return;
  for (let x = -28; x <= 32; x += 9) { ctx.beginPath(); ctx.arc(x, -66, 2.9, 0, TAU); ctx.fillStyle = c.jewel || RED; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = LW; ctx.stroke(); }
  ctx.beginPath(); ctx.arc(14, -91, 10.5, 0, TAU); paint(ctx, CREAM, opts, { width: 2 }); ctx.beginPath(); ctx.arc(14, -91, 6.6, 0, TAU); paint(ctx, c.jewel || RED, opts, { width: 1.6 });
}

/** A kirita: a king's tall crown, a jewelled cylinder rising from a band, ribbed and banded in
 * gold, with a domed top, a finial and fans over the ears. */
function crownKirita(ctx, c, opts) {
  const col = c.color || GOLD, H = c.height ?? 72, jewel = c.jewel || RED;
  poly(ctx, [[-26, -74], [-22, -74 - H], [28, -74 - H], [30, -74]]);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -74 - H, -74, 0.24) });
  curve(ctx, [[-24, -72 - H], [-14, -90 - H], [3, -96 - H], [20, -90 - H], [30, -72 - H]], true, 0.4);
  paint(ctx, col, opts, { width: 2.6 });
  poly(ctx, [[-2, -94 - H], [3, -118 - H], [8, -94 - H]]);
  paint(ctx, col, opts, { width: 2.2 });
  if (!opts.mono) {
    for (let k = 1; k <= 3; k++) {
      const y = -74 - (H * k) / 4;
      line(ctx, [[-25 + k, y], [29 - k * 0.6, y]], GOLD_D, 3, opts);
      for (let x = -18; x <= 24; x += 10) { ctx.beginPath(); ctx.arc(x, y - H / 8, 2.4, 0, TAU); ctx.fillStyle = k % 2 ? jewel : CREAM; ctx.fill(); }
    }
    ctx.beginPath(); ctx.arc(3, -121 - H, 4, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * LW; ctx.stroke();
    // the front jewel, a big stone in a gold petal setting
    ctx.beginPath(); ctx.moveTo(18, -74 - H * 0.2); ctx.quadraticCurveTo(30, -74 - H * 0.5, 18, -74 - H * 0.8); ctx.quadraticCurveTo(6, -74 - H * 0.5, 18, -74 - H * 0.2);
    paint(ctx, col, opts, { width: 2 });
    ctx.beginPath(); ctx.arc(18, -74 - H * 0.5, 5, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * LW; ctx.stroke();
  }
  poly(ctx, [[-30, -58], [-28, -76], [32, -76], [34, -58]]);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -76, -58, 0.2) });
  if (!opts.mono) for (let x = -24; x <= 28; x += 9) { ctx.beginPath(); ctx.arc(x, -67, 3, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1 * LW; ctx.stroke(); }
  // the fans over the ear
  ctx.save(); ctx.translate(-30, -66);
  for (let k = 0; k < 4; k++) {
    ctx.save(); ctx.rotate((-150 + k * 22) * DEG);
    curve(ctx, [[0, 0], [6, 10], [0, 26], [-6, 10]]);
    paint(ctx, k % 2 ? shade(col, -0.12) : col, opts, { width: 1.8 });
    ctx.restore();
  }
  ctx.restore();
}

/** A jata-mukuta: the sage's or the creator's locks piled into a rounded crown, wrapped in gold
 * bands, with coils on top and a gold diadem at the front. */
function crownJataMukuta(ctx, c, opts) {
  const hair = c.hair || '#e8e2d4', gold = c.color || GOLD, H = c.height ?? 70;
  const outline = () => curve(ctx, [[-32, -60], [-38, -60 - H * 0.5], [-28, -60 - H * 0.92], [-4, -60 - H * 1.12], [20, -60 - H * 0.94], [30, -60 - H * 0.5], [30, -60]], true, 0.35);
  outline();
  paint(ctx, hair, opts, { width: 3, grad: opts.mono ? null : topLight(ctx, hair, -60 - H, -60, 0.14) });
  if (opts.mono) return;
  ctx.save(); outline(); ctx.clip();
  // the coiled locks: rows of loops
  for (let row = 0; row < 4; row++) {
    const y = -66 - row * H * 0.24;
    for (let x = -34 + (row % 2) * 6; x <= 30; x += 12) {
      ctx.beginPath(); ctx.arc(x, y, 6, Math.PI * 0.1, Math.PI * 1.7);
      ctx.strokeStyle = rgba(INK, 0.35); ctx.lineWidth = 1.6; ctx.stroke();
    }
  }
  for (const u of [0.18, 0.62]) {
    const y = -60 - u * H;
    ctx.beginPath(); ctx.rect(-40, y - 4, 80, 8); ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * LW; ctx.stroke();
    for (let x = -30; x <= 28; x += 10) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fillStyle = RED; ctx.fill(); }
  }
  ctx.restore();
  // the diadem: a gold arch with a lotus over the brow
  curve(ctx, [[-28, -58], [-24, -72], [4, -80], [28, -72], [32, -58]], false);
  ctx.strokeStyle = INK; ctx.lineWidth = 8 * LW; ctx.stroke(); ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.stroke();
  ctx.save(); ctx.translate(14, -80);
  for (let k = -2; k <= 2; k++) { ctx.save(); ctx.rotate(k * 0.42); curve(ctx, [[0, 0], [-5, -9], [0, -18], [5, -9]]); paint(ctx, gold, opts, { width: 1.6 }); ctx.restore(); }
  ctx.beginPath(); ctx.arc(0, -2, 3, 0, TAU); ctx.fillStyle = RED; ctx.fill();
  ctx.restore();
}

/** A king's or elder's hair: shoulder-length and curled, a mass behind the head ending in curls. */
function curls(ctx, h, opts) {
  const len = h.length ?? 30;
  curve(ctx, [[10, -84], [-24, -84], [-44, -60], [-50, -20], [-48, len], [-14, len + 6], [-10, -10], [-4, -46]], true, 0.36);
  paint(ctx, h.color, opts, { width: 3 });
  if (opts.mono) return;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath(); ctx.arc(-46 + k * 9, len + 2, 6.5, 0, TAU); ctx.fillStyle = h.color; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8 * LW; ctx.stroke();
    ctx.beginPath(); ctx.arc(-46 + k * 9, len + 2, 2.6, 0.4, 5); ctx.strokeStyle = rgba(h.streak || '#ffffff', 0.4); ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (h.streak) for (const dx of [-40, -30, -20]) line(ctx, [[dx + 6, -56], [dx, len - 6]], rgba(h.streak, 0.55), 2.2, opts);
}

function mane(ctx, h, opts) {
  // long hair let down behind the head, a dark mass from the crown to the shoulders (an ascetic's
  // or a god's), with a few strands catching the light
  const len = h.length ?? 90;
  curve(ctx, [[10, -84], [-26, -82], [-50, -54], [-56, 0], [-54, len * 0.6], [-44, len], [-14, len + 8], [-6, len * 0.55], [-8, 0], [-2, -46]], true, 0.36);
  paint(ctx, h.color, opts, { width: 3 });
  if (!opts.mono) for (const dx of [-40, -30, -20]) line(ctx, [[dx + 6, -50], [dx, len * 0.85]], rgba('#ffffff', 0.08), 1.8, opts);
}

function braid(ctx, h, opts) {
  // a woman's braid: a long plait with jasmine flowers, down the back
  const len = h.length ?? 200;
  ctx.beginPath();
  ctx.moveTo(-30, -40); ctx.quadraticCurveTo(-46, 40, -40, len);
  ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 20 * LW; ctx.lineCap = 'round'; ctx.stroke();
  if (opts.mono) return;
  ctx.strokeStyle = h.color; ctx.lineWidth = 15; ctx.stroke();
  for (let k = 0; k < 9; k++) {
    const u = k / 9;
    const y = -30 + u * (len + 30);
    const x = -30 - 12 * Math.sin(u * 2.4) - 6 * u;
    ctx.beginPath(); ctx.arc(x - 9, y, 4.4, 0, TAU); ctx.fillStyle = '#fbf6ea'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * LW; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-40, len); ctx.lineTo(-46, len + 26); ctx.lineTo(-34, len + 26); ctx.closePath(); ctx.fillStyle = RED; ctx.fill();
}

/** A woman's hair coiled in a great knot at the back of the head, jasmine wound round it. */
function bun(ctx, h, opts) {
  ctx.beginPath(); ctx.ellipse(-68, -34, 33, 35, -0.2, 0, TAU); paint(ctx, h.color, opts, { width: 3 });
  if (!opts.mono) for (const r of [22, 11]) { ctx.beginPath(); ctx.arc(-68, -34, r, 0.6, 5.2); ctx.strokeStyle = 'rgba(255,236,206,0.2)'; ctx.lineWidth = 2; ctx.stroke(); }
  for (let k = 0; k < 13; k++) { const a = 1.0 + (k / 12) * 4.3; ctx.beginPath(); ctx.arc(-68 + Math.cos(a) * 33, -34 + Math.sin(a) * 35, 6.6, 0, TAU); paint(ctx, k % 4 === 2 ? '#f09a5a' : '#fbf6ea', opts, { width: 1.6 }); }
}

/** The hair of a woman who wears no crown: drawn back over the whole head from a parting, down behind the ear to the nape. */
function partedHair(ctx, h, o) {
  curve(ctx, [[32, -68], [31, -80], [20, -92], [0, -98], [-24, -95], [-44, -82], [-55, -60], [-57, -34], [-52, -14], [-40, -6], [-29, -10], [-23, -28], [-17, -46], [-2, -58], [14, -63]], true, 0.4);
  fill(ctx, h.color, o, { y0: -98, y1: 0 });
  if (o.mono) return;
  for (const k of [0, 1, 2, 3]) { ctx.beginPath(); ctx.moveTo(24 - k * 7, -70 - k * 7); ctx.quadraticCurveTo(-12 - k * 5, -80 - k * 3, -34 - k * 4, -28 - k * 6); ctx.strokeStyle = 'rgba(255,236,206,0.17)'; ctx.lineWidth = 1.8; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(31, -74); ctx.quadraticCurveTo(24, -89, 6, -95); ctx.strokeStyle = RED; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.stroke(); // sindoor in the parting
}

/** A veil: the sari's end drawn over the head and falling down the back, as village women wear
 * it; `color` is the cloth's (the identity passes its garment colour), with a border at its edge. */
function veil(ctx, h, opts) {
  const len = h.length ?? 160, col = h.cloth || '#8a5a3a';
  curve(ctx, [[18, -92], [-10, -100], [-40, -80], [-52, -30], [-50, len * 0.6], [-42, len], [-14, len + 4], [-10, len * 0.5], [-14, -10], [-4, -60], [24, -84]], true, 0.34);
  paint(ctx, col, opts, { width: 3, grad: opts.mono ? null : topLight(ctx, col, -100, len, 0.14) });
  if (opts.mono) return;
  curve(ctx, [[22, -88], [-8, -96], [-36, -78], [-46, -30], [-44, len * 0.6], [-38, len]], false, 0.34);
  ctx.strokeStyle = h.border || GOLD; ctx.lineWidth = 5; ctx.stroke();
}

function hairWild(ctx, h, opts) {
  // a giant's mane: thick flame-shaped locks fanning out behind and above the head
  const cx = -6, cy = -40;
  const n = 8;
  for (let k = n - 1; k >= 0; k--) {
    const a = (150 + (k / (n - 1)) * 135) * DEG;
    const len = 96 + (k % 2) * 26 - Math.abs(k - 3) * 4;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = -sa, ny = ca;
    const tip = [cx + ca * len + nx * 18, cy + sa * len + ny * 18];
    curve(ctx, [[cx + nx * 22, cy + ny * 22], [cx + ca * len * 0.55 + nx * 24, cy + sa * len * 0.55 + ny * 24], tip,
      [cx + ca * len * 0.62 - nx * 6, cy + sa * len * 0.62 - ny * 6], [cx - nx * 22, cy - ny * 22]], true, 0.45);
    paint(ctx, k % 2 ? shade(h.color, -0.12) : h.color, opts, { width: 3 });
    if (!opts.mono) line(ctx, [[cx + ca * 40, cy + sa * 40], [cx + ca * len * 0.7 + nx * 10, cy + sa * len * 0.7 + ny * 10]], rgba('#ffcf6a', 0.45), 2.4, opts);
  }
}

function topknot(ctx, h, opts) {
  ctx.beginPath(); ctx.ellipse(-12, h.brow ? -103 : -86, 20, 16, -0.3, 0, TAU);
  paint(ctx, h.color, opts, { width: 3 });
}

/** A student's shikha: the head shaved but for one long lock at the crown, knotted once and let fall behind. */
function shikha(ctx, h, opts) {
  const L = h.length ?? 74;
  curve(ctx, [[-30, -86], [-52, -84], [-70, -58], [-74, -18], [-68, L * 0.6], [-60, L], [-54, L * 0.55], [-55, -14], [-48, -50], [-30, -68]], true, 0.4); paint(ctx, h.color, opts, { width: 3 });
  ctx.beginPath(); ctx.ellipse(-46, -78, 15, 13, -0.5, 0, TAU); paint(ctx, h.color, opts, { width: 2.8 });
  if (!opts.mono) line(ctx, [[-62, -62], [-67, -18], [-62, L * 0.7]], 'rgba(255,236,206,0.2)', 2, opts);
}

/** A face turned to the viewer, for the heads beyond the first (Brahma's four faces): an oval
 * face with two eyes, the nose and mouth down its middle, the same tilak, moustache and beard. */
function headFront(ctx, id, opts, face) {
  const skin = id.skin, f = id.face || {}, hair = id.hair?.color || '#1c1612';
  ctx.beginPath(); ctx.ellipse(0, -46, 36, 44, 0, 0, TAU);
  paint(ctx, hair, opts, { width: 3 });
  ctx.beginPath(); ctx.ellipse(0, -36, 28, 42, 0, 0, TAU);
  paint(ctx, skin, opts, { grad: opts.mono ? null : topLight(ctx, skin, -78, 6, 0.08), width: 3.2 });
  if (opts.mono) return;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.arc(sx * 30, -30, 8, 0, TAU); paint(ctx, GOLD, opts, { width: 2 });
    ctx.beginPath(); ctx.arc(sx * 30, -30, 4, 0, TAU); ctx.fillStyle = f.earJewel || '#d0592a'; ctx.fill();
  }
  const open = Math.max(0.15, Math.min(1, face.open ?? 1));
  for (const sx of [-1, 1]) {
    const cx = sx * 11, cy = -46;
    const w = 8 * EYE, h = open * EYE;
    ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.quadraticCurveTo(cx, cy - 7 * h, cx + w, cy); ctx.quadraticCurveTo(cx, cy + 5 * h, cx - w, cy);
    paint(ctx, '#fbf4e2', opts, { width: 1.8 });
    ctx.beginPath(); ctx.arc(cx, cy, 2.8 * h, 0, TAU); ctx.fillStyle = IRIS; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 1.2 * h, 0, TAU); ctx.fillStyle = PUPIL; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 9); ctx.quadraticCurveTo(cx, cy - 14, cx + 9, cy - 9);
    ctx.strokeStyle = INK; ctx.lineWidth = 3 * LW; ctx.lineCap = 'round'; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-1, -44); ctx.lineTo(-3, -24); ctx.quadraticCurveTo(0, -20, 4, -23);
  ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-7, -12); ctx.quadraticCurveTo(0, -9 + (face.smile ?? 0) * 3, 7, -12);
  ctx.strokeStyle = INK; ctx.lineWidth = 2 * LW; ctx.stroke();
  if (f.tilak === 'namam') {
    ctx.beginPath(); ctx.moveTo(-6, -76); ctx.quadraticCurveTo(0, -54, 6, -76); ctx.strokeStyle = '#f1e6cc'; ctx.lineWidth = 2.4; ctx.stroke();
    line(ctx, [[0, -58], [0, -74]], '#c8322a', 2.6, opts);
  } else if (f.tilak === 'lines') {
    for (let k = 0; k < 3; k++) line(ctx, [[-12, -72 + k * 3.6], [12, -72 + k * 3.6]], '#f1e6cc', 2, opts);
  } else if (f.tilak) {
    line(ctx, [[0, -60], [0, -74]], '#c8322a', 3, opts);
  }
  if (f.moustache) {
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(-12, -22, -16, -14); ctx.quadraticCurveTo(-8, -15, 0, -14); ctx.quadraticCurveTo(8, -15, 16, -14); ctx.quadraticCurveTo(12, -22, 0, -18);
    ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * LW; ctx.stroke();
  }
  if (f.beard) {
    const long = f.beard.style === 'long';
    curve(ctx, [[-22, -16], [-24, 6], [-12, long ? 54 : 16], [0, long ? 70 : 24], [12, long ? 54 : 16], [24, 6], [22, -16], [10, -6], [0, -8], [-10, -6]], true, 0.35);
    paint(ctx, f.beard.color, opts, { width: 2.2 });
    for (const x of [-8, 0, 8]) line(ctx, [[x, -2], [x * 0.7, long ? 52 : 14]], rgba(INK, 0.25), 1.3, opts);
  }
}

/** An upper cloth: a `shawl` (angavastram) round the neck with both ends hanging down the chest,
 * or a `hide` (the black antelope skin of the sages and the creator) slung over one shoulder. */
function upperCloth(ctx, u, c, d, opts) {
  if (u.kind === 'hide') {
    const s = [[-54 * c, -150], [-30 * c, -158], [44 * d.waist, -20], [26 * d.waist, -2], [-6, -40]];
    curve(ctx, s, true, 0.3);
    paint(ctx, u.color || '#3a2c22', opts, { width: 3 });
    if (opts.mono) return;
    ctx.save(); curve(ctx, s, true, 0.3); ctx.clip();
    for (const [x, y] of [[-36, -140], [-20, -118], [-4, -96], [12, -74], [26, -52], [-28, -104], [-8, -70], [8, -46]]) {
      ctx.beginPath(); ctx.ellipse(x * c, y, 4.4, 3, 0.6, 0, TAU); ctx.fillStyle = u.spots || '#efe2c0'; ctx.fill();
    }
    ctx.restore();
    return;
  }
  const col = u.color || '#2f5f4a', bd = u.border || GOLD;
  for (const sx of [-1, 1]) {
    const band = [[sx * 30, -160], [sx * 58 * c, -146], [sx * 62 * c, -40], [sx * 44 * c, -36], [sx * 40 * c, -132], [sx * 18, -150]];
    curve(ctx, band, true, 0.3);
    paint(ctx, col, opts, { width: 3, grad: opts.mono ? null : topLight(ctx, col, -160, -36, 0.16) });
    if (!opts.mono) line(ctx, [[sx * 60 * c, -42], [sx * 46 * c, -40]], bd, 6, opts);
  }
  ctx.beginPath(); ctx.moveTo(-34, -158); ctx.quadraticCurveTo(0, -170, 34, -158);
  ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 14 * LW; ctx.stroke();
  if (!opts.mono) { ctx.strokeStyle = col; ctx.lineWidth = 10; ctx.stroke(); }
}

/** A plain length of cloth laid over the far shoulder and hanging down the chest; pose.wind 0..1 takes its end. */
function stole(ctx, u, c, o, pose) {
  const t = pose.t || 0, w = pose.wind ?? 0, sway = (k) => w * (k * k) * (-86 + 26 * Math.sin(t * 5.2 - k * 2.6)) + drift(19, t, 0.5) * 3 * k, lift = (k) => w * k * k * (-34 + 14 * Math.sin(t * 6.1 - k * 3));
  const edge = (dx) => [0, 0.25, 0.5, 0.75, 1].map((k) => [-50 * c + dx * (1 - 0.6 * w * k) + 10 * k + sway(k), -150 + k * 152 + lift(k) + w * k * k * dx * 0.95]), a = edge(-13), b = edge(15); // as it is taken it turns, and keeps its width
  curve(ctx, [...a, ...b.slice().reverse()], true, 0.3); fill(ctx, u.color || CREAM, o, { width: 2, y0: -150, y1: 10 });
  if (o.mono) return;
  line(ctx, edge(-2).slice(0, 4), rgba(INK, 0.28), 1.4, o); line(ctx, edge(6).slice(1), rgba(INK, 0.22), 1.3, o);
  const hem = (e) => [e[3][0] * 0.22 + e[4][0] * 0.78, e[3][1] * 0.22 + e[4][1] * 0.78]; line(ctx, [hem(a), hem(b)], u.border || RED, 4.4, o);
}

const serpentColors = (s) => (typeof s === 'string' ? { color: s, belly: '#efe0b0' } : { belly: '#efe0b0', ...s });

/** Points along a smooth path through `pts` (Catmull-Rom), `n` to each span. */
function smoothPath(pts, n = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** A snake's body along `pts`, `w0` wide at its start tapering to `w1`: scaled back, belly on one
 * side (`belly` 1 on the left of the direction of travel, -1 on the right), dark crossbands. */
function snakeBody(ctx, pts, w0, w1, sc, opts, belly = 1) {
  const q = smoothPath(pts, 12);
  const L = [], Rt = [], B = [];
  for (let i = 0; i < q.length; i++) {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    const nx = -dy / m, ny = dx / m, u = i / (q.length - 1);
    const w = (w0 + (w1 - w0) * u ** 1.4) / 2;
    L.push([q[i][0] + nx * w, q[i][1] + ny * w]);
    Rt.push([q[i][0] - nx * w, q[i][1] - ny * w]);
    B.push([q[i][0] + nx * w * 0.15 * belly, q[i][1] + ny * w * 0.15 * belly, nx, ny, w]);
  }
  const outline = () => poly(ctx, L.concat(Rt.slice().reverse()));
  outline();
  paint(ctx, sc.color, opts, { width: 2.6 });
  if (opts.mono) return;
  ctx.save(); outline(); ctx.clip();
  // the belly: a cream band along one side
  ctx.beginPath();
  const side = belly > 0 ? L : Rt;
  ctx.moveTo(side[0][0], side[0][1]);
  for (const p of side) ctx.lineTo(p[0], p[1]);
  for (let i = B.length - 1; i >= 0; i--) ctx.lineTo(B[i][0], B[i][1]);
  ctx.closePath(); ctx.fillStyle = sc.belly; ctx.fill();
  // the belly's plates and the back's crossbands
  for (let i = 3; i < B.length - 2; i += 3) {
    const [x, y, nx, ny, w] = B[i];
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + nx * w * belly * 1.2, y + ny * w * belly * 1.2);
    ctx.strokeStyle = rgba(INK, 0.22); ctx.lineWidth = 1; ctx.stroke();
    if (i % 9 === 0) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - nx * w * belly * 1.2, y - ny * w * belly * 1.2);
      ctx.strokeStyle = shade(sc.color, -0.45); ctx.lineWidth = Math.max(2, w * 0.45); ctx.stroke();
    }
  }
  // a light along the back
  ctx.beginPath();
  B.forEach(([x, y, nx, ny, w], i) => { const px = x - nx * w * belly * 0.55, py = y - ny * w * belly * 0.55; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
  ctx.strokeStyle = rgba('#ffffff', 0.18); ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  outline(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * LW; ctx.stroke();
}

/** The rudraksha mala on the chest, and the serpent's coil round the neck and its tail down the
 * chest (torso coordinates, before the torso's height scale). */
function serpentCoil(ctx, s, c, opts) {
  if (opts.mono) return;
  for (let k = 0; k <= 22; k++) {
    const u = k / 22;
    ctx.beginPath(); ctx.arc(-32 * c + u * 64 * c, -150 + Math.sin(u * Math.PI) * 70, 4.2, 0, TAU);
    ctx.fillStyle = '#7a3a1e'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1 * LW; ctx.stroke();
  }
  const sc = serpentColors(s);
  // one body: the coil across the base of the neck from behind it, round the front of the throat,
  // then the tail down the chest to a small curl
  snakeBody(ctx, [[-22, -160], [-12, -152], [6, -149], [24, -153], [35, -140], [31, -116], [17, -98], [3, -92], [-4, -100], [4, -107]], 14, 2, sc, opts, -1);
}

/** The serpent's neck rising behind the far shoulder and its spread hood (torso frame). */
function serpentHood(ctx, s, opts, t = 0) {
  if (opts.mono) return;
  const sc = serpentColors(s);
  const n = Math.max(1, Math.round(sc.heads ?? 1));
  const sway = drift(11, t, 0.5) * 2.5;
  const hx = -78 + sway, hy = -240;
  snakeBody(ctx, [[-20, -160], [-44, -172], [-66, -196], [hx + 4, hy + 30]], 18, 17, sc, opts, 1);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.1 + sway * 0.01);
  // a many-headed hood spreads its heads in a fan from one neck; the outer ones first, the middle
  // one in front; a single hood stands alone at full size
  const k = n > 1 ? 0.78 : 1;
  const order = [...Array(n).keys()].sort((i, j) => Math.abs(j - (n - 1) / 2) - Math.abs(i - (n - 1) / 2));
  for (const i of order) {
    const a = n > 1 ? (i / (n - 1) - 0.5) * 1.9 : 0;  // the fan's spread, radiating from one neck
    ctx.save();
    ctx.translate(0, 34); ctx.rotate(a); ctx.translate(0, n > 1 ? -46 : -34);
    ctx.scale(k, k);
    cobraHood(ctx, sc, opts);
    ctx.restore();
  }
  ctx.restore();
}

/** One cobra's spread hood seen from the front, its head at the crown looking out (hood frame:
 * the hood's middle at the origin, its foot at y 40). */
function cobraHood(ctx, sc, opts) {
  const hood = () => { ctx.beginPath(); ctx.moveTo(0, -36); ctx.bezierCurveTo(18, -36, 30, -18, 29, 0); ctx.bezierCurveTo(28, 16, 16, 28, 8, 40); ctx.lineTo(-8, 40); ctx.bezierCurveTo(-16, 28, -28, 16, -29, 0); ctx.bezierCurveTo(-30, -18, -18, -36, 0, -36); ctx.closePath(); };
  hood(); paint(ctx, sc.color, opts, { width: 2.6, grad: topLight(ctx, sc.color, -36, 40, 0.16) });
  ctx.save(); hood(); ctx.clip();
  ctx.beginPath(); ctx.moveTo(0, -22); ctx.bezierCurveTo(13, -20, 17, -2, 14, 14); ctx.quadraticCurveTo(10, 30, 6, 42); ctx.lineTo(-6, 42); ctx.quadraticCurveTo(-10, 30, -14, 14); ctx.bezierCurveTo(-17, -2, -13, -20, 0, -22);
  ctx.fillStyle = sc.belly; ctx.fill();
  for (let y = -12; y < 40; y += 5.5) { ctx.beginPath(); ctx.moveTo(-14, y); ctx.quadraticCurveTo(0, y + 3, 14, y); ctx.strokeStyle = rgba(INK, 0.25); ctx.lineWidth = 1; ctx.stroke(); }
  for (const [x, y] of [[-22, -6], [22, -6], [-20, 10], [20, 10], [-14, -24], [14, -24]]) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fillStyle = rgba(sc.belly, 0.85); ctx.fill(); }
  ctx.restore();
  hood(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * LW; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -44); ctx.bezierCurveTo(9, -44, 12, -38, 11, -32); ctx.bezierCurveTo(10, -26, 5, -23, 0, -23); ctx.bezierCurveTo(-5, -23, -10, -26, -11, -32); ctx.bezierCurveTo(-12, -38, -9, -44, 0, -44); ctx.closePath();
  paint(ctx, sc.color, opts, { width: 2.2 });
  ctx.beginPath(); ctx.moveTo(-5, -27); ctx.quadraticCurveTo(0, -25, 5, -27); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.2; ctx.stroke();
  for (const x of [-5, 5]) { ctx.beginPath(); ctx.arc(x, -35, 2.2, 0, TAU); ctx.fillStyle = '#ffd34a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9 * LW; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, -17); ctx.lineTo(-2.4, -13); ctx.moveTo(0, -17); ctx.lineTo(2.4, -13);
  ctx.strokeStyle = '#c8322a'; ctx.lineWidth = 1.3; ctx.stroke();
}

// A garment hangs from the waist and covers each leg down to its length along the leg (thigh, then
// shin). Its outline is the hull of the waist, the hips and both covered leg runs, so it drapes over
// a bent knee or a folded leg instead of hanging straight while the leg pokes out through it.
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/** The garment's outline in the pelvis frame for this pose: [[x, y], ...], plus its hem points. */
export function drape(pose, dims, { waist = 36, hip = 46, len = 330, flare = 56, legW = 40, rootX = 18 } = {}) {
  const j = pose.j || {};
  const pts = [[-waist, -6], [waist, -6], [-hip, 36], [hip, 36]];
  const hem = [];
  for (const [side, sx] of [['F', 1], ['B', -1]]) {
    const a1 = j['thigh' + side] || 0, a2 = j['shin' + side] || 0;
    const root = [sx * rootX, 40];
    const knee = [root[0] - Math.sin(a1 * DEG) * dims.TH, root[1] + Math.cos(a1 * DEG) * dims.TH];
    const ankle = [knee[0] - Math.sin((a1 + a2) * DEG) * dims.SH, knee[1] + Math.cos((a1 + a2) * DEG) * dims.SH];
    let left = len - 40, last = null;
    const run = [[root, knee, dims.TH], [knee, ankle, dims.SH]];
    for (const [a, b, L] of run) {
      if (left <= 0) break;
      const f = Math.min(1, left / L);
      const e = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      // the cloth stands off the leg: a little at the thigh, flaring toward the hem
      const end = f < 1 || b === ankle;
      const r0 = legW * 0.75, r1 = end ? flare : legW * 0.8 + (flare - legW * 0.8) * 0.5;
      for (const [q, r] of [[a, r0], [e, r1]]) { pts.push([q[0] - dy * r, q[1] + dx * r]); pts.push([q[0] + dy * r, q[1] - dx * r]); }
      last = { e, dx, dy, r: r1 };
      left -= L;
    }
    if (last) {
      const { e, dx, dy, r } = last;
      hem.push([e[0] - dy * r, e[1] + dx * r], [e[0] + dy * r, e[1] - dx * r]);
      pts.push([e[0] + dx * 8, e[1] + dy * 8]);
    }
  }
  return { outline: hull(pts), hem };
}

/** A border along the hem: the outline's edge near the hem points, with red and cream teeth. */
function hemBorder(ctx, shape, color, width) {
  const o = shape.outline;
  if (!shape.hem.length) return;
  const near = (q) => Math.min(...shape.hem.map((h) => Math.hypot(h[0] - q[0], h[1] - q[1])));
  // the run of outline points close to the hem, in outline order
  const idx = o.map((q, i) => [i, near(q)]).filter(([, dd]) => dd < width * 2.2).map(([i]) => i);
  if (idx.length < 2) return;
  let start = idx[0];
  for (const i of idx) if (!idx.includes((i - 1 + o.length) % o.length)) { start = i; break; }
  const run = [];
  for (let k = 0, i = start; k < o.length && idx.includes(i); k++, i = (i + 1) % o.length) run.push(o[i]);
  if (run.length < 2) return;
  ctx.beginPath(); ctx.moveTo(run[0][0], run[0][1]);
  for (const q of run.slice(1)) ctx.lineTo(q[0], q[1]);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = rgba(RED, 0.85); ctx.lineWidth = 2.4; ctx.setLineDash([5, 6]); ctx.stroke(); ctx.setLineDash([]);
}

function skirt(ctx, id, d, opts, pose, dims) {
  const g = id.garment;
  const len = g.length ?? 330;
  const shape = drape(pose, dims, { waist: 34, hip: 50, len, flare: 74 * (g.flare ?? 1), legW: dims.lw, rootX: 18 * d.waist });
  const outline = () => curve(ctx, shape.outline, true, 0.25);
  outline();
  const ys = shape.outline.map((q) => q[1]);
  paint(ctx, g.color, opts, { grad: opts.mono ? null : topLight(ctx, g.color, Math.min(...ys), Math.max(...ys), 0.16), width: 3.6 });
  if (opts.mono) return;
  ctx.save(); outline(); ctx.clip();
  // folds run from the waist toward the hem, wherever the hem has gone
  const [h0, h1] = shape.hem.length ? [shape.hem[0], shape.hem[shape.hem.length - 1]] : [[-60, len], [60, len]];
  for (const f of [0.15, 0.35, 0.6, 0.85]) {
    const hx = h0[0] + (h1[0] - h0[0]) * f, hy = h0[1] + (h1[1] - h0[1]) * f;
    line(ctx, [[-20 + 40 * f, 4], [hx, hy]], rgba(INK, 0.2), 2, opts);
  }
  if (g.pattern === 'bark') barkGrain(ctx, -96, 96, 6, Math.max(...ys), opts);
  else hemBorder(ctx, shape, g.border || GOLD, 40);
  ctx.restore();
  if (id.plain) return cord(ctx, 38, opts);
  poly(ctx, [[-38, -9], [38, -9], [37, 7], [-37, 7]]);
  paint(ctx, GOLD, opts, { width: 2.6 });
}

/** What a hand holds: a pose's hold, or else the attribute the identity always carries. */
export function weapon(ctx, kind, opts, across = true) {
  if (kind === 'bow') {
    // a slim bow: along the arm when carried, across the hand when drawn to shoot
    ctx.save();
    ctx.translate(0, 14);
    if (across) ctx.rotate(-Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(-3, -128); ctx.quadraticCurveTo(-62, -28, -3, 72);
    ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 6; ctx.stroke();
    if (!opts.mono) { ctx.strokeStyle = '#b79250'; ctx.lineWidth = 3.4; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-3, -128); ctx.lineTo(-3, 72);
    ctx.strokeStyle = opts.mono || rgba('#efe2c0', 0.85); ctx.lineWidth = 1.1; ctx.stroke();
    ctx.restore();
  } else if (kind === 'mace') {
    ctx.save();
    ctx.translate(0, 16);
    ctx.rotate(Math.PI);
    ctx.beginPath(); ctx.rect(-5, -30, 10, 136);
    paint(ctx, '#8a5a2b', opts, { width: 2.6 });
    ctx.beginPath(); ctx.ellipse(0, 126, 32, 36, 0, 0, TAU);
    paint(ctx, GOLD, opts, { grad: opts.mono ? null : topLight(ctx, GOLD, 90, 162, 0.28) });
    if (!opts.mono) {
      for (const yy of [108, 126, 144]) line(ctx, [[-26, yy], [26, yy]], GOLD_D, 2.6, opts);
      dots(ctx, [[-20, 117], [20, 117]], 10, 2.2, RED, opts);
    }
    poly(ctx, [[-6, 160], [0, 178], [6, 160]]);
    paint(ctx, GOLD, opts, { width: 2 });
    ctx.restore();
  } else if (kind === 'kamandalu') {
    // the water pot hanging by its handle, its spout to the front
    ctx.beginPath(); ctx.arc(0, 30, 13, Math.PI, 0); ctx.strokeStyle = INK; ctx.lineWidth = 6 * LW; ctx.stroke();
    if (!opts.mono) { ctx.strokeStyle = '#b07a2a'; ctx.lineWidth = 3; ctx.stroke(); }
    poly(ctx, [[12, 46], [30, 34], [32, 38], [16, 54]]);
    paint(ctx, '#c9952e', opts, { width: 2 });
    ctx.beginPath(); ctx.ellipse(0, 62, 21, 22, 0, 0, TAU);
    paint(ctx, '#c9952e', opts, { width: 2.6, grad: opts.mono ? null : topLight(ctx, '#c9952e', 40, 84, 0.3) });
    if (!opts.mono) line(ctx, [[-18, 56], [18, 56]], '#8a5a1c', 2.4, opts);
  } else if (kind === 'vedas') {
    // a palm-leaf book between wooden covers, tied with a cord
    poly(ctx, [[-40, 16], [40, 16], [40, 36], [-40, 36]]);
    paint(ctx, '#e9d9a8', opts, { width: 2.4 });
    if (!opts.mono) {
      for (const y of [21, 26, 31]) line(ctx, [[-36, y], [36, y]], rgba(INK, 0.35), 1.2, opts);
      for (const y of [15, 37]) line(ctx, [[-42, y], [42, y]], '#8a3a1e', 4, opts);
      line(ctx, [[-14, 12], [-14, 40]], '#c8322a', 2.2, opts);
      line(ctx, [[14, 12], [14, 40]], '#c8322a', 2.2, opts);
    }
  } else if (kind === 'square') {
    // a builder's square of brass, its long arm up, the cord of a plumb line wound on it
    poly(ctx, [[-9, 64], [-9, -96], [9, -96], [9, 46], [84, 46], [84, 64]]);
    paint(ctx, '#d9a43a', opts, { width: 2.8, grad: opts.mono ? null : topLight(ctx, '#d9a43a', -96, 64, 0.26) });
    if (!opts.mono) {
      for (let y = -84; y < 40; y += 14) line(ctx, [[-8, y], [y % 28 ? 0 : 4, y]], INK, 1.8, opts);
      for (let x = 20; x < 80; x += 14) line(ctx, [[x, 63], [x, 56]], INK, 1.8, opts);
      for (const y of [-2, 4, 10, 16]) line(ctx, [[-11, y], [11, y + 3]], '#c8322a', 3, opts);
    }
  } else if (kind === 'mala') {
    // a string of rudraksha beads looped over the fingers
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      ctx.beginPath(); ctx.arc(Math.sin(a) * 12, 52 - Math.cos(a) * 30, 3.6, 0, TAU);
      ctx.fillStyle = opts.mono || '#7a3a1e'; ctx.fill(); if (!opts.mono) { ctx.strokeStyle = INK; ctx.lineWidth = 0.8 * LW; ctx.stroke(); }
    }
  } else if (kind === 'conch') {
    // the shankha held upright on the palm, its spiral to the viewer and its lip to the right
    ctx.save(); ctx.translate(0, 34);
    curve(ctx, [[-14, 18], [-22, -4], [-10, -26], [8, -30], [22, -14], [18, 10], [6, 22]]);
    paint(ctx, '#f6f0e2', opts, { width: 2.6, grad: opts.mono ? null : topLight(ctx, '#f6f0e2', -30, 22, 0.22) });
    if (!opts.mono) {
      for (const [r, a] of [[16, 0.4], [10, 1.4], [5, 2.4]]) {
        ctx.beginPath(); ctx.arc(2, -6, r, a, a + 3.4); ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 1.6; ctx.stroke();
      }
      line(ctx, [[18, 10], [26, 18]], GOLD, 3, opts);
    }
    ctx.restore();
  } else if (kind === 'chakra') {
    // the Sudarshana discus spinning on a raised finger: a gold rim, spokes and a flame edge
    ctx.save(); ctx.translate(0, -26);
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU);
    paint(ctx, GOLD, opts, { width: 2.6, grad: opts.mono ? null : topLight(ctx, GOLD, -30, 30, 0.3) });
    if (!opts.mono) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        line(ctx, [[Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(a) * 24, Math.sin(a) * 24]], GOLD_D, 2.2, opts);
        poly(ctx, [[Math.cos(a) * 30, Math.sin(a) * 30], [Math.cos(a + 0.18) * 40, Math.sin(a + 0.18) * 40], [Math.cos(a + 0.36) * 30, Math.sin(a + 0.36) * 30]]);
        paint(ctx, '#f08a2a', opts, { width: 1 });
      }
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); paint(ctx, RED, opts, { width: 1.4 });
    }
    ctx.restore();
  } else if (kind === 'sword') {
    // a curved khadga raised from the fist, its broad blade to the sky
    ctx.save(); ctx.translate(0, 16); ctx.rotate(Math.PI);
    ctx.beginPath(); ctx.rect(-5, -16, 10, 30);
    paint(ctx, '#7a3a1e', opts, { width: 2 });
    poly(ctx, [[-20, 14], [20, 14], [20, 22], [-20, 22]]);
    paint(ctx, GOLD, opts, { width: 1.8 });
    curve(ctx, [[-8, 22], [-14, 90], [-4, 170], [16, 196], [10, 150], [10, 60], [8, 22]]);
    paint(ctx, '#d8dde6', opts, { width: 2.4, grad: opts.mono ? null : topLight(ctx, '#d8dde6', 22, 196, 0.35) });
    ctx.restore();
  } else if (kind === 'bowstave') {
    // a bow held by one end, to strike with
    ctx.save(); ctx.translate(0, 14);
    ctx.beginPath(); ctx.moveTo(-2, 14); ctx.quadraticCurveTo(-58, -92, -4, -206); ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
    if (!opts.mono) { ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 6; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-2, 14); ctx.lineTo(-4, -206); ctx.strokeStyle = opts.mono || rgba('#fbeccb', 0.9); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  } else if (kind === 'hilt') {
    // what is left of a sword that broke: the grip, the guard and a jagged stump
    ctx.save(); ctx.translate(0, 16); ctx.rotate(Math.PI);
    ctx.beginPath(); ctx.rect(-5, -16, 10, 30); paint(ctx, '#7a3a1e', opts, { width: 2 });
    poly(ctx, [[-20, 14], [20, 14], [20, 22], [-20, 22]]); paint(ctx, GOLD, opts, { width: 1.8 });
    poly(ctx, [[-8, 22], [-11, 56], [-5, 49], [-1, 66], [4, 52], [9, 60], [8, 22]]); paint(ctx, '#d8dde6', opts, { width: 2.4 });
    ctx.restore();
  } else if (kind === 'knife') {
    // a short straight blade, broad at the hilt, held point upward
    ctx.save(); ctx.translate(0, 16); ctx.rotate(Math.PI); ctx.beginPath(); ctx.roundRect(-5, -18, 10, 32, 3); paint(ctx, '#7a3a1e', opts, { width: 2 });
    poly(ctx, [[-14, 13], [14, 13], [14, 20], [-14, 20]]); paint(ctx, GOLD, opts, { width: 1.8 });
    curve(ctx, [[-9, 20], [-9, 62], [-3, 88], [1, 98], [6, 84], [9, 56], [9, 20]], true, 0.24); paint(ctx, '#e6ebf2', opts, { width: 2.2, grad: opts.mono ? null : topLight(ctx, '#dfe6ee', 20, 98, 0.3) }); if (!opts.mono) line(ctx, [[0, 24], [0, 82]], rgba(INK, 0.35), 1.4, opts);
    ctx.restore();
  } else if (kind === 'stylus') {
    // an iron pen for palm leaves
    line(ctx, [[-8, 2], [16, 44]], INK, 7, opts); line(ctx, [[-8, 2], [16, 44]], '#b9b2a2', 4, opts);
  } else if (kind === 'trishul') {
    // Shiva's trident through the fist, leaning out from the body so its prongs stand clear of
    // the head and the serpent's hood, the damaru tied below them
    ctx.save(); ctx.rotate(-0.22);
    ctx.beginPath(); ctx.roundRect(-4, -240, 8, 380, 4);
    paint(ctx, '#8a5a2a', opts, { width: 2.2 });
    const prong = (side) => {
      ctx.beginPath(); ctx.moveTo(side * 4, -240);
      ctx.quadraticCurveTo(side * 30, -248, side * 26, -286); ctx.lineTo(side * 22, -304); ctx.lineTo(side * 17, -284);
      ctx.quadraticCurveTo(side * 20, -258, side * 2, -252); ctx.closePath();
      paint(ctx, '#d8dde6', opts, { width: 2, grad: opts.mono ? null : topLight(ctx, '#d8dde6', -304, -240, 0.3) });
    };
    prong(-1); prong(1);
    poly(ctx, [[-5, -240], [-5, -304], [0, -326], [5, -304], [5, -240]]);
    paint(ctx, '#d8dde6', opts, { width: 2, grad: opts.mono ? null : topLight(ctx, '#d8dde6', -326, -240, 0.3) });
    ctx.beginPath(); ctx.rect(-9, -242, 18, 8); paint(ctx, GOLD, opts, { width: 1.6 });
    if (!opts.mono) {
      // the damaru: two drumheads meeting at a waist, on a red cord
      ctx.save(); ctx.translate(0, -210);
      poly(ctx, [[-14, -14], [14, -14], [3, 0], [14, 14], [-14, 14], [-3, 0]]);
      paint(ctx, '#c8402c', opts, { width: 1.8 });
      for (const y of [-14, 14]) { ctx.beginPath(); ctx.ellipse(0, y, 14, 3.4, 0, 0, TAU); paint(ctx, '#efe2c0', opts, { width: 1.6 }); }
      line(ctx, [[3, 0], [16, 8], [12, 22]], '#c8402c', 2, opts);
      ctx.restore();
    }
    ctx.restore();
  } else if (kind === 'sceptre' || kind === 'staff') {
    // a rod held upright through the fist; the king's sceptre is gold-capped
    const royal = kind === 'sceptre';
    ctx.beginPath(); ctx.roundRect(-4.5, -120, 9, 250, 4);
    paint(ctx, royal ? '#7a3a1e' : '#8a6a3a', opts, { width: 2.4 });
    if (!opts.mono && !royal) for (const y of [-80, -20, 60]) line(ctx, [[-5, y], [5, y + 2]], rgba(INK, 0.5), 2, opts);
    if (royal) {
      for (const y of [-60, 0, 70]) { ctx.beginPath(); ctx.rect(-6.5, y, 13, 8); paint(ctx, GOLD, opts, { width: 1.6 }); }
      curve(ctx, [[0, -118], [-14, -134], [-8, -152], [0, -160], [8, -152], [14, -134]]);
      paint(ctx, GOLD, opts, { width: 2.2, grad: opts.mono ? null : topLight(ctx, GOLD, -160, -118, 0.3) });
      ctx.beginPath(); ctx.arc(0, -140, 4.4, 0, TAU); paint(ctx, RED, opts, { width: 1.4 });
    }
  } else if (kind === 'plough') {
    // the hala held upright, a farmer's plough as a weapon: a long beam, the share at its head curving forward, the grip below
    ctx.save(); ctx.translate(0, 14); ctx.rotate(-0.16);
    ctx.beginPath(); ctx.roundRect(-6, -250, 12, 374, 5); paint(ctx, '#8a5a2b', opts, { width: 2.8 });
    ctx.save(); ctx.translate(0, -74); curve(ctx, [[-14, -158], [-12, -196], [16, -226], [66, -230], [104, -204], [68, -206], [34, -198], [16, -172], [12, -154]], true, 0.35); paint(ctx, '#aeb8c4', opts, { width: 3, grad: opts.mono ? null : topLight(ctx, '#aeb8c4', -230, -154, 0.32) }); ctx.restore();
    for (const y of [-232, -150, 96]) { ctx.beginPath(); ctx.rect(-10, y, 20, 11); paint(ctx, GOLD, opts, { width: 2 }); }
    curve(ctx, [[-6, 116], [-34, 118], [-42, 106], [-32, 104], [6, 104]], true, 0.3); paint(ctx, '#8a5a2b', opts, { width: 2.6 }); ctx.restore();
  } else if (kind === 'hammer') {
    // a smith's hammer, its head above the fist
    ctx.save(); ctx.translate(0, 16); ctx.rotate(Math.PI);
    ctx.beginPath(); ctx.roundRect(-5, -34, 10, 150, 4); paint(ctx, '#8a5a2b', opts, { width: 2.4 });
    poly(ctx, [[-34, 98], [22, 94], [34, 104], [34, 130], [22, 140], [-34, 136]]);
    paint(ctx, '#8f98a6', opts, { width: 2.6, grad: opts.mono ? null : topLight(ctx, '#8f98a6', 94, 140, 0.3) });
    for (const x of [-22, 12]) { ctx.beginPath(); ctx.rect(x, 96, 6, 42); paint(ctx, GOLD, opts, { width: 1.6 }); }
    ctx.restore();
  } else if (kind === 'vajra') {
    // the thunderbolt gripped at its middle: at each end three prongs that close on a point
    for (const e of [-1, 1]) {
      ctx.save(); ctx.scale(1, e);
      for (const sx of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sx * 5, 28); ctx.bezierCurveTo(sx * 34, 34, sx * 30, 74, sx * 5, 92); ctx.bezierCurveTo(sx * 17, 72, sx * 18, 50, sx * 3, 42); ctx.closePath();
        paint(ctx, GOLD, opts, { width: 2.4, grad: opts.mono ? null : topLight(ctx, GOLD, 28, 92, 0.24) });
      }
      poly(ctx, [[-5.5, 30], [-7, 58], [0, 108], [7, 58], [5.5, 30]]);
      paint(ctx, '#f0d98a', opts, { width: 2.4 });
      ctx.beginPath(); ctx.ellipse(0, 30, 13, 6.5, 0, 0, TAU); paint(ctx, GOLD, opts, { width: 2.2 });
      ctx.beginPath(); ctx.rect(-6, 0, 12, 26); paint(ctx, GOLD, opts, { width: 2 });
      ctx.restore();
    }
  } else if (kind === 'lotus') {
    ctx.save(); ctx.translate(4, 12);
    for (let k = -2; k <= 2; k++) {
      ctx.save(); ctx.rotate(k * 0.35);
      curve(ctx, [[0, 0], [-7, -14], [0, -28], [7, -14]]);
      paint(ctx, '#f2a6b4', opts, { width: 1.8 });
      ctx.restore();
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------------ the head
// The head and neck are one piece hung on a pin under the jaw (head frame: the neck's pin at the
// origin). The profile: a flat forehead under the crown, a long straight nose, a small mouth set
// back under it, a small round chin, the jaw's line back to the hair, and the neck ending in a
// rounded edge that rests on the chest.

const FACE = [[-20, -80], [31, -79], [31, -70], [33, -64], [35.5, -61.5], [31.3, -54], [31.8, -49], [33.5, -45], [38.5, -37.5], [44.5, -28.5],
  [43.5, -26], [38, -24], [36, -22], [35.5, -19.5], [32.5, -16.5], [34.5, -13.5], [31, -9.5], [29.5, -5], [30, -1], [27, 2.5], [21, 5.5],
  [12, 7], [8, 9.5], [5, 17], [0, 23.5], [-10, 26.5], [-21, 24.5], [-28, 17], [-28, 0], [-25, -30], [-22, -60]];
// a woman's face: the same cut with a shorter, finer nose
const FACE_F = FACE.map(([x, y]) => (y > -46 && y < -20 ? [x - (x > 33 ? (x - 33) * 0.35 : 0), y] : [x, y]));
// the neck below the jaw (for a coloured throat)
const NECK = [[10, 7.5], [8, 9.5], [5, 17], [0, 23.5], [-10, 26.5], [-21, 24.5], [-28, 17], [-28, -2], [-14, -0.5], [0, 5]];
// the hair: one long straight fall from under the crown to the shoulder, behind the face; a cap
// (the same, cut off above the neck) under every other style
const FALL = [[-20.5, -82], [-39.5, -77.5], [-51, -62.5], [-59, -28.5], [-58, 16.5], [-47, 34], [-31, 32.5], [-27, 24], [-24, 13], [-23.5, -43.5]];
const CAP = [[-20.5, -82], [-39.5, -77.5], [-51, -62.5], [-57, -36], [-53, -16], [-40, -8], [-29, -12], [-24, -30], [-23.5, -50]];

// a vanara's face, one of the monkey people: the brow heavy, the nose short and the muzzle standing out, over
// the same neck, so every crown sits on it as on a man's
const MUZZLE = [[-20, -80], [31, -79], [34, -71], [37, -64], [36, -57], [32.5, -52], [35, -45], [43, -38], [51, -33], [55, -27], [53.5, -22], [54.5, -17], [51, -10], [43, -4], [33, 0], [24, 4],
  [12, 7], [8, 9.5], [5, 17], [0, 23.5], [-10, 26.5], [-21, 24.5], [-28, 17], [-28, 0], [-25, -30], [-22, -60]];
const MASK = [[13, -66], [24, -68], [35, -63], [36, -57], [32.5, -52], [35, -45], [43, -38], [51, -33], [55, -27], [53.5, -22], [54.5, -17], [51, -10], [43, -4], [30, 0], [18, -4], [12, -16], [14, -34], [8, -46], [7, -58]];

/** The head of one of the monkey people: a furred skull, a bare face with its muzzle, a round ear, whiskers of fur along the jaw. */
function headVanara(ctx, id, o, face) {
  const f = id.face || {}, fur = id.skin, v = id.vanara, tuft = v.tuft || shade(fur, -0.16);
  if (v.beard) for (const [x, y, a, L] of [[-34, -4, 128, 1.3], [-18, 8, 112, 1.7], [0, 12, 98, 2], [16, 8, 88, 1.8], [28, 2, 76, 1.4]]) { // an old one's whiskers hang
    ctx.save(); ctx.translate(x, y); ctx.rotate(a * DEG); curve(ctx, [[-12, -11], [12 * L, -9], [30 * L, 2], [10 * L, 9], [-12, 11]], true, 0.35); fill(ctx, v.beard, o, { width: 1.8, light: 0 }); ctx.restore();
  }
  // the fur stands out behind the head and under the jaw
  const locks = [...(id.crown ? [] : [[26, -74, -62], [11, -79, -92]]), [-6, -78, -118], [-24, -76, -136], [-40, -64, -160], [-49, -46, -178], [-50, -26, 166], [-44, -8, 148], [-32, 6, 128], [-16, 14, 108], [0, 14, 92], [14, 10, 78]];
  for (const [x, y, a] of locks) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a * DEG); curve(ctx, [[-10, -11], [10, -9], [25, 1], [8, 9], [-10, 11]], true, 0.35); fill(ctx, tuft, o, { width: 1.8, light: 0 }); ctx.restore();
  }
  curve(ctx, [[-20, -81], [-40, -74], [-52, -56], [-54, -30], [-44, -6], [-26, 8], [-6, 13], [14, 10], [22, -10], [20, -50], [10, -78]], true, 0.4); fill(ctx, fur, o, { width: 0, light: 0 });
  curve(ctx, MUZZLE, true, 0.2); fill(ctx, fur, o, { width: 0, light: 0 });
  if (o.mono) return;
  curve(ctx, MUZZLE.slice(id.crown ? 0 : 1, 23), false, 0.2); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.lineJoin = 'round'; ctx.stroke();
  for (let k = 0; k < 11; k++) { const x = -46 + (k % 4) * 13, y = -64 + Math.floor(k / 4) * 24 + (k % 2) * 7; line(ctx, [[x, y], [x - 6, y + 9]], rgba(INK, 0.32), 1.4, o); }
  curve(ctx, MASK, true, 0.3); fill(ctx, v.face, o, { width: 1.3, light: 0.05, y0: -68, y1: 0 });
  curve(ctx, MUZZLE.slice(2, 16), false, 0.2); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.stroke();
  // the ear, round, set level with the eye
  ctx.beginPath(); ctx.arc(-14, -44, 13, 0, TAU); fill(ctx, fur, o, { width: 1.9, light: 0 }); ctx.beginPath(); ctx.arc(-12, -43, 7.6, 0, TAU); fill(ctx, v.face, o, { width: 1.2, light: 0 });
  if (f.earJewel) { ctx.beginPath(); ctx.arc(-13, -27, 6.4, 0, TAU); fill(ctx, GOLD, o, { width: 1.5, light: 0 }); ctx.beginPath(); ctx.arc(-13, -27, 2.8, 0, TAU); ctx.fillStyle = f.earJewel; ctx.fill(); }
  eye(ctx, f, o, face); brow(ctx, f, face); tilak(ctx, f, o);
  // the nostril and the long mouth, which opens as he speaks
  ctx.beginPath(); ctx.ellipse(50, -29.5, 2.6, 1.7, 0.6, 0, TAU); ctx.fillStyle = INK; ctx.fill();
  const m = Math.max(0, Math.min(1, face.mouth ?? 0)), sad = face.brow === 'sad' ? 2.4 : 0;
  if (m > 0.05) { ctx.beginPath(); ctx.moveTo(53, -18.5); ctx.quadraticCurveTo(42, -18 + m, 31, -13); ctx.quadraticCurveTo(42, -12 + m * 6, 51, -15 + m * 5); ctx.closePath(); ctx.fillStyle = '#4a1a16'; ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(54, -18.5); ctx.quadraticCurveTo(42, -17.5, 29, -13.5 + sad - (face.smile ?? 0) * 2); ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.stroke();
}

// a bear's: a long straight snout with a black nose, a low skull, shaggy all round
const SNOUT = [[-20, -78], [14, -79], [28, -70], [36, -58], [44, -48], [58, -42], [71, -37], [75, -29], [71, -20], [58, -14], [44, -6], [30, 2], [18, 8], [8, 14], [0, 23.5], [-10, 26.5], [-24, 24.5], [-32, 14], [-34, -10], [-32, -40]];
const PALE = [[44, -46], [58, -42], [71, -37], [75, -29], [71, -20], [58, -14], [44, -8], [34, -12], [31, -26], [34, -40]];

/** The head of one of the bear people: a round ear standing up from a shaggy skull, a long pale snout. */
function headRiksha(ctx, id, o, face) {
  const f = id.face || {}, fur = id.skin, v = id.riksha, tuft = v.tuft || shade(fur, -0.2);
  const ear = (x, y, near) => { ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); fill(ctx, near ? fur : tuft, o, { width: 2.2, light: 0 }); if (near && !o.mono) { ctx.beginPath(); ctx.arc(x + 1, y + 1, 9, 0, TAU); fill(ctx, shade(v.face, -0.25), o, { width: 1.2, light: 0 }); } };
  ear(12, -84, false);
  for (const [x, y, a] of [[-6, -78, -116], [-24, -76, -136], [-42, -62, -158], [-52, -42, -176], [-54, -20, 168], [-50, 0, 150], [-40, 16, 134], [-24, 26, 116], [-6, 28, 98], [10, 20, 80], [22, 10, 66]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a * DEG); curve(ctx, [[-12, -13], [12, -10], [31, 1], [10, 11], [-12, 13]], true, 0.3); fill(ctx, tuft, o, { width: 1.8, light: 0 }); ctx.restore(); }
  curve(ctx, [[-20, -79], [-42, -72], [-56, -52], [-58, -24], [-48, 4], [-28, 20], [-6, 24], [14, 14], [24, -10], [20, -50], [10, -78]], true, 0.4); fill(ctx, fur, o, { width: 0, light: 0 });
  curve(ctx, SNOUT, true, 0.25); fill(ctx, fur, o, { width: 0, light: 0 }); if (o.mono) { ear(-22, -76, true); return; }
  curve(ctx, SNOUT.slice(0, 16), false, 0.25); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.lineJoin = 'round'; ctx.stroke();
  for (let k = 0; k < 12; k++) { const x = -46 + (k % 4) * 14, y = -52 + Math.floor(k / 4) * 24 + (k % 2) * 8; line(ctx, [[x, y], [x - 7, y + 11]], rgba('#ffffff', 0.16), 1.8, o); }
  curve(ctx, PALE, true, 0.3); fill(ctx, v.face, o, { width: 1.4, light: 0.05, y0: -46, y1: -8 });
  ctx.beginPath(); ctx.arc(22, -53.6, 13, 0, TAU); ctx.fillStyle = rgba(v.face, 0.8); ctx.fill(); ear(-22, -76, true);
  eye(ctx, f, o, face); brow(ctx, f, face); tilak(ctx, f, o);
  curve(ctx, [[64, -42], [76, -38], [78, -29], [70, -27], [62, -33]], true, 0.4); fill(ctx, '#241c1a', o, { width: 1.6, light: 0 });
  const m = Math.max(0, Math.min(1, face.mouth ?? 0)); if (m > 0.05) { ctx.beginPath(); ctx.moveTo(71, -20); ctx.quadraticCurveTo(54, -20 + m, 38, -14); ctx.quadraticCurveTo(54, -8 + m * 6, 66, -14 + m * 7); ctx.closePath(); ctx.fillStyle = '#4a1a16'; ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(72, -21); ctx.quadraticCurveTo(54, -18, 36, -14 + (face.brow === 'sad' ? 2 : 0) - (face.smile ?? 0) * 3); ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.stroke();
}

/** A monkey's tail from behind the hip: down, back and up in a curl, moving a little with the breath. */
function tail(ctx, id, o, t, lie = 0) {
  const s = drift(17, t, 0.5) * 10, up = 1 - lie;
  const path = () => { ctx.beginPath(); ctx.moveTo(-34, 22); ctx.bezierCurveTo(-92, 74, -150 + s, 96 * up + 60 * lie, -164 + s, 6 * up + 74 * lie); ctx.bezierCurveTo(-172 + s, -62 * up + 80 * lie, -120 + s * 1.6, -96 * up + 84 * lie, -104 + s * 1.8, -56 * up + 70 * lie); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; path(); ctx.strokeStyle = o.mono || INK; ctx.lineWidth = 19; ctx.stroke(); if (o.mono) return;
  path(); ctx.strokeStyle = id.skin; ctx.lineWidth = 14.4; ctx.stroke(); path(); ctx.strokeStyle = rgba('#fff0cc', 0.2); ctx.lineWidth = 4; ctx.stroke();
}

function head(ctx, id, o, face, pose = {}) {
  if (id.vanara) return headVanara(ctx, id, o, face);
  if (id.riksha) return headRiksha(ctx, id, o, face);
  const f = id.face || {};
  const sk = id.skin;
  const h = id.hair || {};
  const hair = h.color || '#2a2520';
  const style = h.style || (id.female ? 'braid' : (id.heads ?? 1) > 1 ? 'cap' : 'fall');
  const P = id.female || id.child ? FACE_F : FACE;
  curve(ctx, P, true, 0.14);
  fill(ctx, sk, o, { y0: -80, y1: 25 });
  if (f.throat && !o.mono) {
    // the blue throat (Neelkantha), where the poison was held
    ctx.save(); curve(ctx, P, true, 0.14); ctx.clip();
    const g = ctx.createLinearGradient(-28, 0, 12, 0);
    g.addColorStop(0, rgba(f.throat, 0.35)); g.addColorStop(0.6, rgba(f.throat, 0.85)); g.addColorStop(1, f.throat);
    curve(ctx, NECK, true, 0.3); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  }
  // the hair over the back of the skull (a veil's cloth instead, for a veiled woman)
  const capCol = style === 'veil' ? (id.garment?.color || hair) : style === 'shikha' ? shade(sk, -0.16) : hair;
  const len = style === 'fall' && h.length ? h.length / 44 : 1;
  curve(ctx, style === 'fall' ? FALL.map(([x, y]) => [x, y > 0 ? y * len : y]) : CAP, true, 0.4);
  if (h.parted) partedHair(ctx, h, o); else fill(ctx, capCol, o, { y0: -82, y1: 32 });
  if (o.mono) return;
  if (style === 'veil') {
    curve(ctx, CAP.slice(0, 5), false, 0.4); ctx.strokeStyle = id.garment?.border || GOLD; ctx.lineWidth = 4; ctx.stroke();
  }
  if (style === 'veil' && !id.female) { // a man's hood: the cloth comes forward over the skull to shade the brow
    curve(ctx, [[-26, -2], [-34, -30], [-40, -62], [-28, -90], [-4, -104], [22, -102], [41, -88], [46, -72], [38, -66], [24, -73], [8, -74], [-5, -64], [-12, -44], [-14, -18], [-20, 2]], true, 0.36); fill(ctx, capCol, o, { y0: -104, y1: 6 });
    curve(ctx, [[44, -73], [38, -67], [24, -74], [8, -75], [-5, -65], [-12, -45], [-14, -18]], false, 0.36); ctx.strokeStyle = id.garment?.border || CORD; ctx.lineWidth = 5; ctx.stroke();
    for (const [a, q, b] of [[[34, -92], [4, -92], [-22, -58]], [[18, -99], [-14, -92], [-31, -50]]]) { ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...q, ...b); ctx.strokeStyle = rgba(INK, 0.4); ctx.lineWidth = 1.8; ctx.stroke(); }
  }
  if (h.streak) for (const dx of [-48, -40, -32]) line(ctx, [[dx + 4, -64], [dx, style === 'fall' ? 26 : -14]], rgba(h.streak, 0.5), 2, o);
  if (h.brow) browHair(ctx, id, h, style, o);
  // the jaw's line, back from under the chin to the hair
  curve(ctx, [[22, 4.5], [14, 6], [7, 6.5], [0, 5], [-8, 3], [-14, -0.5], [-20, -3], [-25, -5]], false, 0.5);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  if (f.bead) { ctx.beginPath(); ctx.arc(-7, 7.5, 2.8, 0, TAU); fill(ctx, GOLD, o, { width: 1.3, light: 0 }); }
  eye(ctx, f, o, face);
  brow(ctx, f, face);
  tilak(ctx, f, o);
  mouth(ctx, id, f, o, face);
  if (f.moustache) moustache(ctx, f, hair, o);
  if (id.mail) { if ((pose.mail ?? 1) > 0) kundala(ctx, -8.6, -34, 12.5, id.mail, o); } else if (!id.plain) earOrnament(ctx, f, o);
  if (f.noseRing) { ctx.beginPath(); ctx.arc(37.5, -24.5, 4, -0.6, 4.4); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke(); }
  if (f.beard) beard(ctx, f.beard, o);
}

/** The eye: a small almond under a heavy brow, its back corner a little higher than its front one,
 * with a line drawn out toward the ear; a fierce one is round and red. */
/** The eye's size over the face's first measure, and the colours of its iris and pupil: dark enough
 * to read at a distance. */
const EYE = 1.1, IRIS = '#3b3029', PUPIL = '#120c08';

function eye(ctx, f, o, face) {
  const open = Math.max(0, Math.min(1.2, face.open ?? 1));
  const es = (f.eye ?? 1) * EYE;
  const ex = 22, ey = -53.6, ew = 8.8 * es, eh = (f.fierce ? 5 : 3.5) * open * es;
  const bx = ex - ew, by = ey - 0.6, fx = ex + ew * 0.95, fy = ey + 0.9;
  if (open < 0.14) {
    // closed: the lid's line, and a lash
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(ex, ey + 3, fx, fy);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - 4.5, by - 2, bx - 10, by - 5.4); ctx.lineWidth = 1.5; ctx.stroke();
    return;
  }
  const lids = () => {
    ctx.beginPath(); ctx.moveTo(bx, by);
    ctx.bezierCurveTo(ex - 4, ey - eh * 1.35, ex + 3, ey - eh * 1.4, fx, fy);
    ctx.bezierCurveTo(ex + 3, ey + eh * (f.fierce ? 1.2 : 0.75), ex - 4, ey + eh * (f.fierce ? 1.1 : 0.55), bx, by); ctx.closePath();
  };
  lids(); fill(ctx, '#ddd8ca', o, { width: 0, light: 0 });
  ctx.save(); lids(); ctx.clip();
  const px = ex - 0.3 + (face.look ?? 0.4) * 2, py = ey - 0.4 + (face.lookY ?? 0) * 1.6;
  ctx.beginPath(); ctx.arc(px, py, (f.fierce ? 3.6 : 3.1) * es, 0, TAU); ctx.fillStyle = f.fierce ? '#a8281e' : f.iris || IRIS; ctx.fill();
  ctx.beginPath(); ctx.arc(px, py, (f.fierce ? 1.5 : 1.35) * es, 0, TAU); ctx.fillStyle = PUPIL; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.bezierCurveTo(ex + 3, ey + eh * (f.fierce ? 1.2 : 0.75), ex - 4, ey + eh * (f.fierce ? 1.1 : 0.55), bx, by);
  ctx.strokeStyle = rgba(INK, 0.8); ctx.lineWidth = 1.1; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx - 0.5, by + 0.2); ctx.bezierCurveTo(ex - 4, ey - eh * 1.35 - 0.3, ex + 3, ey - eh * 1.4 - 0.3, fx + 0.3, fy);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - 4.5, by - 2, bx - (f.liner ? 12 : 10), by - (f.liner ? 6.4 : 5.4));
  ctx.strokeStyle = rgba(INK, f.liner ? 1 : 0.8); ctx.lineWidth = f.liner ? 1.9 : 1.5; ctx.stroke();
}

/** The brow: a heavy arch, its mood set by the face (calm, sad, stern, lifted). */
function brow(ctx, f, face) {
  const b = face.brow || 'calm';
  const lift = b === 'lift' ? -2.2 : 0;
  const inner = b === 'sad' ? -2.6 : b === 'stern' ? 2.2 : 0;   // the end by the nose
  const outer = b === 'sad' ? 1.6 : b === 'stern' ? -1.2 : 0;
  const t = f.fierce ? 1.5 : 1;
  ctx.beginPath(); ctx.moveTo(4.5, -63.2 + lift + outer); ctx.quadraticCurveTo(15.5, -70.4 + lift, 31, -66.4 + lift + inner);
  ctx.lineTo(30.6, -66.4 + 2.6 * t + lift + inner); ctx.quadraticCurveTo(15.5, -70.4 + 3.2 * t + lift, 5.5, -63.2 + 2.2 * t + lift + outer); ctx.closePath();
  ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.stroke();
}

/** The mark on the forehead: three ash lines, the namam, a red line or a dot; and a closed third eye. */
function tilak(ctx, f, o) {
  if (f.tilak === 'lines') {
    for (let k = 0; k < 3; k++) line(ctx, [[15, -77 + k * 3.2], [29.5, -76.5 + k * 3.2]], '#f1e6cc', 1.8, o);
    ctx.beginPath(); ctx.arc(28.5, -71.5, 1.6, 0, TAU); ctx.fillStyle = RED; ctx.fill();
  } else if (f.tilak === 'namam') {
    ctx.beginPath(); ctx.moveTo(23, -78); ctx.quadraticCurveTo(26, -66, 30, -78); ctx.strokeStyle = '#f1e6cc'; ctx.lineWidth = 2; ctx.stroke();
    line(ctx, [[26.6, -69], [27, -77.5]], '#c8322a', 2.4, o);
  } else if (f.tilak === 'line') {
    line(ctx, [[28.5, -68], [29, -78]], '#c8322a', 2.8, o);
  } else if (f.tilak === 'dot') {
    ctx.beginPath(); ctx.arc(29, -71, 2.2, 0, TAU); ctx.fillStyle = RED; ctx.fill();
  }
  if (f.thirdEye) {
    ctx.beginPath(); ctx.moveTo(29, -79); ctx.quadraticCurveTo(31.6, -74, 29, -68.5); ctx.quadraticCurveTo(26.4, -74, 29, -79);
    fill(ctx, '#c8322a', o, { width: 1.2, light: 0 });
    line(ctx, [[29, -77.5], [29, -70]], GOLD, 1.1, o);
  }
  if (f.tikka) {
    // a maang tikka: a chain along the parting to a jewel on the brow, here a bright star
    line(ctx, [[2, -80], [24, -76]], GOLD, 1.6, o);
    ctx.save(); ctx.translate(26, -74);
    ctx.beginPath();
    for (let k = 0; k < 12; k++) { const r = k % 2 ? 2.6 : 6.4, a = (k / 12) * TAU - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); fill(ctx, f.tikka, o, { width: 1.1, light: 0 });
    ctx.restore();
  }
}

/** The hair of a bare head, over the top of the skull to the brow: in curls, or combed back; a woman's
 * loose hair (`mane`) also falls in front of her shoulder. */
function browHair(ctx, id, h, style, o) {
  if (id.female && style === 'mane') {
    curve(ctx, [[-12, -62], [-14, -30], [-20, 0], [-22, 44], [-30, 96], [-44, 70], [-46, 20], [-40, -30], [-30, -62]], true, 0.35);
    fill(ctx, h.color, o, { width: 2, light: 0 });
    for (const x of [-24, -32]) line(ctx, [[x + 6, -48], [x + 2, 6], [x - 4, 66]], rgba('#ffffff', 0.12), 1.6, o);
  }
  const rise = style === 'mane' && !id.female ? 5 : 0;
  curve(ctx, [[-22, -50], [-34, -66], [-26, -86 - rise], [-6, -96 - rise], [16, -95 - rise], [31, -87], [34, -76], [24, -78], [10, -75], [-4, -67], [-10, -54]], true, 0.36);
  fill(ctx, h.color, o, { width: 2, light: 0 });
  if (style === 'curls') {
    for (const [x, y] of [[29, -83], [18, -90], [6, -93], [-7, -92], [-19, -86], [-29, -76], [-35, -64], [-20, -70], [-6, -79], [8, -82]]) {
      ctx.beginPath(); ctx.arc(x, y, 7.6, 0, TAU); fill(ctx, h.color, o, { width: 1.7, light: 0 });
      ctx.beginPath(); ctx.arc(x + 0.6, y + 0.4, 3.6, -0.6, 3.6); ctx.strokeStyle = rgba('#fff0d0', 0.3); ctx.lineWidth = 1.4; ctx.stroke();
    }
  } else for (const k of [0, 1, 2]) {
    ctx.beginPath(); ctx.moveTo(28 - k * 8, -81 - k * 4); ctx.quadraticCurveTo(4 - k * 6, -88 - k * 3 - rise, -18 - k * 4, -66 - k * 6);
    ctx.strokeStyle = h.streak ? rgba(h.streak, 0.6) : rgba(h.color > '#8' ? INK : '#ffffff', 0.16); ctx.lineWidth = 1.7; ctx.stroke();
  }
}

function mouth(ctx, id, f, o, face) {
  const m = Math.max(0, Math.min(1, face.mouth ?? 0));
  const s = face.smile ?? 0;
  if (f.lips) {
    ctx.beginPath(); ctx.moveTo(35.5, -19.5); ctx.quadraticCurveTo(33, -18.5, 31, -16.6); ctx.lineTo(34.2, -14); ctx.quadraticCurveTo(35, -16.5, 32.8, -16.6); ctx.closePath();
    ctx.fillStyle = f.lips; ctx.fill();
  }
  if (m > 0.05) {
    ctx.beginPath(); ctx.ellipse(31.5, -16.5 + m * 1.5, 1.8, 0.6 + m * 2.6, 0, 0, TAU);
    ctx.fillStyle = '#3a1612'; ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(32.5, -16.5); ctx.lineTo(29.3, -16.3 - s * 1.4);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.stroke();
  if (f.fangs) {
    poly(ctx, [[30.5, -15.5], [32, -9.5], [33.6, -15]]);
    fill(ctx, '#fff8e6', o, { width: 1.1, light: 0 });
  }
}

/** The moustache: a thick stroke from under the nose's tip along the cheek, hooked up at its end;
 * `moustache` sets its weight, `curl` twirls the hook higher, `droop` lets it fall. */
function moustache(ctx, f, hair, o) {
  const k = Math.max(0.4, Math.min(2.8, f.moustache));
  const t = k ** 0.7;                         // the stroke's weight
  if (f.droop) {
    // an old man's: it falls past the corner of the mouth into the beard
    ctx.beginPath(); ctx.moveTo(39.5, -25.6); ctx.bezierCurveTo(32, -26.5 - t, 23, -25 - t, 17, -18); ctx.quadraticCurveTo(13, -12, 13, -5);
    ctx.quadraticCurveTo(18, -9, 21, -13); ctx.bezierCurveTo(25, -19.5 + t, 32, -21.5 + t, 39.5, -24.2); ctx.closePath();
    ctx.fillStyle = f.moustacheColor || hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.stroke();
    return;
  }
  const hook = (f.curl ? 4.5 : 0) + (k - 1) * 2;
  const top = -22.8 - 2 * t, bot = -22.8 + 2 * t;
  ctx.beginPath(); ctx.moveTo(39.5, -25.6);
  ctx.bezierCurveTo(32, top, 22, top, 14, top - 0.2); ctx.quadraticCurveTo(11, top - 2.4, 10.2 + (1 - t), -33.5 - hook); ctx.quadraticCurveTo(9.6, -36.6 - hook, 7.4, -36.6 - hook);
  ctx.quadraticCurveTo(4.2 - t, -35.5 - hook, 3.8 - t, -28.5); ctx.quadraticCurveTo(4.2 - t, bot - 0.6, 12, bot + 0.2);
  ctx.bezierCurveTo(22, bot, 32, bot - 1.4, 39.5, -24.2); ctx.closePath();
  ctx.fillStyle = f.moustacheColor || hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.stroke();
}

/** The ear's ornament: a gold disc round a stone, its rim plain, dotted or cut into petals, and a
 * drop (a bead or a point). */
function earOrnament(ctx, f, o) {
  const ear = { rim: 'plain', drop: 'bead', ...(f.ear || {}) };
  const [ax, ay] = [-8.6, -41];
  const jewel = f.earJewel || '#b2452c';
  if (ear.rim === 'petals') {
    ctx.beginPath();
    for (let k = 0; k <= 48; k++) { const a = k / 48 * TAU, r = 10 + Math.cos(a * 12) * 0.9; ctx.lineTo(ax + Math.cos(a) * r, ay + Math.sin(a) * r); }
    ctx.closePath(); fill(ctx, GOLD, o, { width: 1.6, light: 0 });
  } else {
    ctx.beginPath(); ctx.arc(ax, ay, 9.4, 0, TAU); fill(ctx, GOLD, o, { width: 1.8, light: 0 });
    if (ear.rim === 'dots') dotRow(ctx, Array.from({ length: 25 }, (_, k) => [ax + Math.cos(k / 24 * TAU) * 6.6, ay + Math.sin(k / 24 * TAU) * 6.6]), 2.6, 0.55, rgba(INK, 0.55), o);
  }
  ctx.beginPath(); ctx.arc(ax, ay, 6.2, 0, TAU); ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(ax, ay, 3.6, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 0.8; ctx.stroke();
  if (ear.drop === 'bead') {
    line(ctx, [[ax, ay + 9.5], [ax, ay + 15]], GOLD, 1.4, o);
    ctx.beginPath(); ctx.arc(ax, ay + 18, 3, 0, TAU); fill(ctx, jewel, o, { width: 1.2, light: 0 });
  } else if (ear.drop === 'point') {
    poly(ctx, [[ax, ay + 16.5], [ax - 3.2, ay + 24], [ax + 3.2, ay + 24]]);
    fill(ctx, GOLD, o, { width: 1.2, light: 0 });
  }
}

/** A beard: `full` covers the jaw, `long` falls to the chest in a point (the elders and the
 * creator), `short` is trimmed close along the jaw with a pointed tuft at the chin (a king). */
function beard(ctx, b, o) {
  const style = b.style || 'full';
  const P = style === 'long'
    ? [[34, -14], [32, -4], [29, 10], [23, 44], [13, 76], [5, 62], [-1, 32], [-10, 8], [-22, -2], [-24, -14], [-10, -10], [8, -8], [22, -14]]
    : style === 'short'
      ? [[33, -13], [30, -2], [27, 6], [25, 15], [16, 9], [0, 9], [-16, 3], [-22, -8], [-10, -6], [8, -5], [22, -12]]
      : [[33, -13], [31, -2], [27, 6], [17, 13], [0, 14], [-17, 8], [-24, -3], [-22, -14], [-10, -10], [6, -7], [20, -12]];
  curve(ctx, P, true, style === 'long' ? 0.28 : 0.45);
  fill(ctx, b.color, o, { y0: -14, y1: style === 'long' ? 76 : 14 });
  if (o.mono) return;
  const strands = style === 'long' ? [[8, 0, 6, 56], [16, -2, 14, 66], [24, -2, 22, 44], [-2, 0, 0, 30]] : style === 'short' ? [[8, -2, 8, 7], [18, -4, 18, 8]] : [[2, -4, 2, 10], [12, -4, 12, 11], [22, -6, 20, 8]];
  for (const [x0, y0, x1, y1] of strands) line(ctx, [[x0, y0], [x1, y1]], rgba(INK, 0.28), 1.2, o);
}

// ------------------------------------------------------------------ crowns

/** A plume of petals fanning back from behind a crown (at its origin). */
function petalPlume(ctx, color, opts, t, seed = 3) {
  ctx.save();
  ctx.rotate(drift(seed, t, 0.8) * 0.08);
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((-46 - k * 18) * DEG);
    curve(ctx, [[0, 0], [-7, -18], [0, -38], [7, -18]]);
    paint(ctx, k % 2 ? shade(color, -0.15) : color, opts, { width: 2.6 });
    if (!opts.mono) dots(ctx, [[0, -8], [0, -30]], 9, 1.4, CREAM, opts);
    ctx.restore();
  }
  ctx.restore();
}

/** The tiers of a stepped crown, `n` of them on the brow band, each a little narrower. */
function steppedTiers(n, jewel) {
  const out = [];
  let y = -86.8, b = [-18.7, 38];
  for (let k = 0; k < n; k++) {
    const h = 21 - k * 1.5, inset = 3.2, cx = (b[0] + b[1]) / 2, half = (b[1] - b[0]) / 2 - inset;
    const t = [cx - half, cx + half];
    out.push({ y: [y - h, y], b, t, r: k ? 3.4 : 4.6, jewel, dots: k > 0 });
    y -= h;
    const nh = Math.max(9, half * (k === n - 2 ? 0.78 : 0.9));
    b = [cx - nh, cx + nh];
  }
  return out;
}

/** A crown in stepped tiers on a dotted band at the brow, each tier set with a jewel, rising to a
 * finial: a pointed `spire` or a lotus `bud`. A `plume` stands at its back: petals in a colour, or
 * a dark `feather` with a gold quill. Drawn in the head's frame. */
function crownTower(ctx, c, o, t = 0) {
  const col = c.color || GOLD;
  const pl = c.plume && (typeof c.plume === 'string' ? { kind: 'petals', color: c.plume } : c.plume);
  if (pl?.kind === 'feather') {
    // a long feather swept back from behind the crown, its quill gold, its tip gold
    ctx.save(); ctx.translate(-14, -96); ctx.rotate(-0.72 + drift(5, t, 0.7) * 0.05);
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(-11, -22, -3, -58); ctx.quadraticCurveTo(1, -66, 4, -58); ctx.quadraticCurveTo(12, -24, 0, 4); ctx.closePath();
    fill(ctx, pl.color, o, { width: 1.8, light: 0 });
    if (!o.mono) {
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(0, -30, 0.5, -60); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.stroke();
      for (let k = 1; k < 6; k++) { const y = -8 * k; line(ctx, [[0.3, y], [-5.5, y + 6]], rgba(CREAM, 0.35), 0.9, o); line(ctx, [[0.3, y], [6, y + 6]], rgba(CREAM, 0.35), 0.9, o); }
      ctx.beginPath(); ctx.arc(0.6, -60, 2.2, 0, TAU); fill(ctx, GOLD, o, { width: 1, light: 0 });
    }
    ctx.restore();
  } else if (pl) {
    ctx.save(); ctx.translate(-12, -94); petalPlume(ctx, pl.color, o, t); ctx.restore();
  }
  const tiers = Array.isArray(c.tiers) ? c.tiers : steppedTiers(c.tiers ?? 3, c.jewel || RED);
  const top = tiers[tiers.length - 1];
  const fx = (top.t[0] + top.t[1]) / 2, fy = top.y[0];
  if (c.finial === 'bud') {
    // a lotus bud on a short neck, its point turned up
    const w = (top.t[1] - top.t[0]) * 0.42;
    ctx.beginPath(); ctx.rect(fx - w * 0.45, fy - 6, w * 0.9, 7); fill(ctx, col, o, { light: 0 });
    ctx.beginPath(); ctx.moveTo(fx - w, fy - 10); ctx.quadraticCurveTo(fx - w * 1.1, fy - 26, fx, fy - 40); ctx.quadraticCurveTo(fx + w * 1.1, fy - 26, fx + w, fy - 10); ctx.quadraticCurveTo(fx, fy - 3, fx - w, fy - 10); ctx.closePath();
    fill(ctx, col, o, { y0: fy - 40, y1: fy - 4 });
    if (!o.mono) {
      ctx.beginPath(); ctx.moveTo(fx, fy - 6); ctx.quadraticCurveTo(fx - w * 0.5, fy - 22, fx, fy - 36); ctx.moveTo(fx, fy - 6); ctx.quadraticCurveTo(fx + w * 0.5, fy - 22, fx, fy - 36);
      ctx.strokeStyle = rgba(INK, 0.55); ctx.lineWidth = 1.2; ctx.stroke();
    }
  } else {
    // a pointed finial with a jewel at its tip
    const w = (top.t[1] - top.t[0]) * 0.3, h = c.spire ?? 24;
    ctx.beginPath(); ctx.moveTo(fx - w, fy); ctx.quadraticCurveTo(fx - w * 0.8, fy - h * 0.6, fx, fy - h); ctx.quadraticCurveTo(fx + w * 0.8, fy - h * 0.6, fx + w, fy); ctx.closePath();
    fill(ctx, col, o, { y0: fy - h, y1: fy });
    ctx.beginPath(); ctx.arc(fx, fy - h - 2.4, 2.8, 0, TAU); fill(ctx, c.jewel || RED, o, { width: 1.2, light: 0 });
  }
  for (let k = tiers.length - 1; k >= 0; k--) {
    const tr = tiers[k];
    poly(ctx, [[tr.b[0], tr.y[1]], [tr.t[0], tr.y[0]], [tr.t[1], tr.y[0]], [tr.b[1], tr.y[1]]]);
    fill(ctx, col, o, { y0: tr.y[0], y1: tr.y[1] });
    if (o.mono) continue;
    if (tr.dots !== false) dotRow(ctx, [[tr.b[0] + 2, tr.y[1] - 2.4], [tr.b[1] - 2, tr.y[1] - 2.4]], 4.2, 0.85, CREAM, o);
    const cx = (tr.b[0] + tr.b[1]) / 2, cy = (tr.y[0] + tr.y[1]) / 2 - 1;
    const jewel = tr.jewel || c.jewel || RED;
    if (tr.petals) {
      for (let p = 0; p < 8; p++) { const a = p / 8 * TAU; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * tr.r * 1.3, cy + Math.sin(a) * tr.r * 1.3, tr.r * 0.55, tr.r * 0.35, a, 0, TAU); ctx.fillStyle = shade(col, -0.18); ctx.fill(); }
    }
    ctx.beginPath(); ctx.arc(cx, cy, tr.r, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.75); ctx.lineWidth = 1; ctx.stroke();
  }
  // the band on the brow
  poly(ctx, [[-18.7, -78.5], [-18.7, -86.8], [35.5, -86.8], [35.5, -78.5]]);
  fill(ctx, col, o, { light: 0 });
  if (!o.mono) dotRow(ctx, [[-17.5, -82.2], [33.5, -82.2]], 3.6, 0.95, CREAM, o);
}

/** The crown an identity wears, drawn in the head's frame (shared by every one of its heads). */
function crown(ctx, id, opts, pose) {
  const c = id.crown;
  if (!c) return;
  const t = pose.t || 0;
  if (c.type === 'tiered') return crownTower(ctx, c, opts, t);
  ctx.translate(4, -16); ctx.scale(0.92, 0.92);
  if (c.type === 'flame') crownFlame(ctx, c, opts);
  else if (c.type === 'jata') {
    if (c.feathers) peacock(ctx, -22, -66 - (c.height ?? 84) * 0.55, c.feathers, opts, t);
    crownJata(ctx, c, opts, pose.moon ?? c.moon ?? 1);
  } else if (c.type === 'feathers') crownFeathers(ctx, c, opts, t);
  else if (c.type === 'headband') crownHeadband(ctx, c, opts, t);
  else if (c.type === 'coral') crownCoral(ctx, c, opts);
  else if (c.type === 'turban') crownTurban(ctx, c, opts, t);
  else if (c.type === 'wreath') crownWreath(ctx, c, opts);
  else if (c.type === 'pearls') crownPearls(ctx, c, opts);
  else if (c.type === 'karanda') crownKaranda(ctx, c, opts);
  else if (c.type === 'kirita') crownKirita(ctx, c, opts);
  else if (c.type === 'horns') crownHorns(ctx, c, opts);
  else if (c.type === 'diadem') crownDiadem(ctx, c, opts);
  else if (c.type === 'rays') crownRays(ctx, c, opts);
  else if (c.type === 'jatamukuta') crownJataMukuta(ctx, c, opts);
}

/** A garland worn on the head: round the hair above the brow, an end of it hanging by the ear. */
function wornWreath(ctx, amt, o) {
  ctx.save(); ctx.globalAlpha *= Math.min(1, amt);
  marigolds(ctx, [[-54, -46], [-46, -66], [-24, -80], [6, -85], [32, -78], [40, -66]], 11, o);
  marigolds(ctx, [[-54, -46], [-60, -22], [-58, 4], [-52, 28]], 9.5, o);
  ctx.restore();
}

// ------------------------------------------------------------------ chest

const lerpN = (a, b, k) => a + (b - a) * k;

/** The chest's outline for a build: broad square shoulders narrowing to the waist (a man), or
 * slighter shoulders over a narrow waist (a woman), the neck's base rising under the head. */
function chestShape(id, d) {
  const P = id.female
    ? [[-43, 4], [-41, -20], [-45, -60], [-50, -100], [-55, -125], [-52, -143], [-38, -150], [-12, -156], [10, -158], [27, -154], [42, -148], [54, -140], [56, -122], [50, -96], [45, -60], [42, -20], [42, 4]]
    : [[-49, 4], [-47, -18.5], [-50, -48.5], [-54.5, -78.5], [-66, -98.5], [-68, -113.5], [-67, -134], [-58.5, -147.5],
      [-43.5, -151], [-15, -157], [10, -160], [29, -156.5], [47.5, -150], [64, -145], [66, -130], [62, -102], [60.5, -78.5], [54, -48.5], [50, -18.5], [50, 4]];
  // the chest widens with `chest`, the waist with `waist`; the neck's base keeps its place
  return P.map(([x, y]) => {
    const k = Math.min(1, Math.max(0, -y / 120));
    const neck = y < -150 && x > -30 && x < 40;
    return [neck ? x : x * lerpN(d.waist, d.chest, k), y];
  });
}

function torso(ctx, id, d, o, pose = {}) {
  const sk = id.skin;
  const fem = !!id.female;
  const P = chestShape(id, d);
  const shape = () => curve(ctx, P, true, 0.3);
  shape();
  fill(ctx, sk, o, { y0: -160, y1: 0 });
  if (o.mono) return fem ? null : belt(ctx, d, o, null, id.plain);
  const c = d.chest;
  if (fem) {
    // the blouse, short, with a gold edge under the bust
    ctx.save(); shape(); ctx.clip();
    curve(ctx, [[-60, -150], [-12, -160], [30, -156], [62, -142], [60, -92], [10, -84], [-56, -92]], true, 0.3);
    fill(ctx, id.blouse || RED, o, { y0: -160, y1: -84 });
    ctx.beginPath(); ctx.moveTo(-56, -93); ctx.quadraticCurveTo(4, -80, 60, -93); ctx.strokeStyle = id.plain ? CORD : GOLD; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    shape(); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.stroke();
    ctx.beginPath(); ctx.arc(4, -40, 1.8, 0, TAU); ctx.fillStyle = rgba(INK, 0.5); ctx.fill();
  } else {
    // the chest's two curves
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-51 * c, -91); ctx.quadraticCurveTo(-26 * c, -74, -6, -86); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -88.5); ctx.quadraticCurveTo(27 * c, -70, 56.5 * c, -87.5); ctx.stroke();
  }
  if (id.eyes) {
    // the eyes that opened over Indra's body
    ctx.save(); shape(); ctx.clip();
    for (const [x, y, a] of [[-46, -120, 0.2], [-22, -108, -0.1], [22, -108, 0.1], [47, -122, -0.2], [-40, -78, 0.1], [-6, -66, 0], [30, -76, -0.1], [-26, -40, 0.1], [12, -34, 0], [38, -44, -0.1], [-34, -20, 0]]) bodyEye(ctx, x * c, y, a, o);
    ctx.restore();
  }
  if (id.riksha) { // the pale blaze a bear has across its chest
    curve(ctx, [[-44, -128], [-34, -132], [0, -92], [36, -130], [46, -126], [6, -70], [-4, -70]], true, 0.3); fill(ctx, id.riksha.face, o, { width: 1.4, light: 0 });
  }
  if (id.armour) {
    ctx.save(); shape(); ctx.clip();
    for (let y = -150; y < 0; y += 11) {
      for (let x = -70; x < 70; x += 13) {
        const xx = x + (Math.round(y / 11) % 2 ? 6.5 : 0);
        ctx.beginPath(); ctx.arc(xx, y, 7, 0, Math.PI); ctx.fillStyle = id.armour; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.1; ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (id.sash) {
    // the sash, from behind the far shoulder down to the near hip
    ctx.save(); shape(); ctx.clip();
    const s = fem ? [[60, -150], [80, -150], [-24, -6], [-46, -6]] : [[-80 * c, -136], [-56 * c, -136], [49 * d.waist, -6], [26 * d.waist, -6]];
    poly(ctx, s);
    fill(ctx, id.sash, o, { width: 1.8, light: 0 });
    ctx.restore();
    shape(); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.stroke();
  } else if (!fem) {
    // the sacred thread, a fine cord from the far shoulder to the near hip
    ctx.save(); shape(); ctx.clip();
    ctx.beginPath(); ctx.moveTo(-60 * c, -146); ctx.quadraticCurveTo(-4, -70, 36 * d.waist, -6);
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.stroke();
    ctx.strokeStyle = id.thread || '#efe2c0'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.restore();
  }
  if (id.mail) { mailOver(ctx, shape, pose.mail ?? 1, id.mail, o); shape(); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.stroke(); } // what he was born in: pose.mail 1 whole .. 0 cut away
  if (id.upper?.kind === 'stole') stole(ctx, id.upper, c, o, pose);
  else if (id.upper) upperCloth(ctx, id.upper, c, d, o);
  if (id.serpent) serpentCoil(ctx, id.serpent, c, o);
  else if (!id.plain && !id.mail) collar(ctx, id, o);
  if (!fem) belt(ctx, d, o, id.jewel, id.plain);
  if (id.garland) marigolds(ctx, along([[-44 * c, -146], [-46 * c, -90], [-34, -30], [-4, 8], [30, -24], [48 * c, -86], [46 * c, -146]], 6), 8.6, o); // forest flowers, to the waist and below
}

/** One small open eye on the skin. */
function bodyEye(ctx, x, y, a, o, k = 1) {
  if (o.mono) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, -7.4, 8, 0); ctx.quadraticCurveTo(0, 5.6, -8, 0); fill(ctx, CREAM, o, { width: 1.3, light: 0 });
  ctx.beginPath(); ctx.arc(0, -0.5, 2.7, 0, TAU); ctx.fillStyle = IRIS; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -0.5, 1.2, 0, TAU); ctx.fillStyle = PUPIL; ctx.fill();
  ctx.restore();
}

/** The collar: a gold band round the base of the neck, dotted along its middle, with a pendant
 * when the identity wears a jewel. */
function collar(ctx, id, o) {
  const col = [[-37.5, -147.5], [-21, -136], [1.5, -128.5], [24, -132.5], [47.5, -149]];
  curve(ctx, col, false, 0.4);
  ctx.strokeStyle = INK; ctx.lineWidth = 7.4; ctx.lineCap = 'butt'; ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.stroke();
  dotRow(ctx, along(col), 3.2, 0.65, rgba(CREAM, 0.6), o);
  if (id.jewel) {
    line(ctx, [[1.5, -127], [1.5, -122]], GOLD, 1.6, o);
    ctx.beginPath(); ctx.moveTo(1.5, -122); ctx.quadraticCurveTo(-4.5, -115, 1.5, -108); ctx.quadraticCurveTo(7.5, -115, 1.5, -122); fill(ctx, GOLD, o, { width: 1.4, light: 0 });
    ctx.beginPath(); ctx.arc(1.5, -115, 2.6, 0, TAU); ctx.fillStyle = id.jewel; ctx.fill();
  }
}

/** The belt at the waist, over the top of the dhoti, with a jewelled clasp when there is a jewel. */
function belt(ctx, d, o, jewel = null, plain = false) {
  const w = 57 * d.waist;
  if (plain) return cord(ctx, w, o);
  poly(ctx, [[-w, -9.5], [w, -9.5], [w, 9], [-w, 9]]);
  fill(ctx, GOLD, o, { light: 0.05, y0: -9.5, y1: 9 });
  if (o.mono) return;
  dotRow(ctx, [[-w + 2, 0], [w - 2, 0]], 5, 0.9, CREAM, o);
  if (jewel) {
    poly(ctx, [[0, -13], [12, 0], [0, 13], [-12, 0]]); fill(ctx, GOLD, o, { width: 1.6, light: 0 });
    ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.7); ctx.lineWidth = 1; ctx.stroke();
  }
}

/** What ties a plain cloth at the waist: a twisted cord of bark fibre, its ends hanging in front. */
function cord(ctx, w, o, y = 0) {
  if (!o.mono) for (const [x0, x1, y1] of [[6, 13, 34], [3, -3, 40]]) { line(ctx, [[x0, y], [x1, y + y1]], INK, 5.4, o); line(ctx, [[x0, y], [x1, y + y1]], CORD, 3, o); }
  ctx.beginPath(); ctx.roundRect(-w, y - 5, w * 2, 10, 5); fill(ctx, CORD, o, { width: 1.8, light: 0 });
  if (!o.mono) for (let x = -w + 5; x < w - 3; x += 8) line(ctx, [[x, y + 4], [x + 5, y - 4]], rgba(INK, 0.45), 1.2, o);
}

/** Cloth beaten from bark, on the clipped cloth between two edges: long uneven fibres down it, and slubs. */
function barkGrain(ctx, x0, x1, y0, y1, o, seed = 7) {
  const r = prng(seed);
  for (let x = x0; x < x1; x += 5 + r() * 6) {
    const a = y0 + r() * (y1 - y0) * 0.5, b = a + (y1 - y0) * (0.25 + r() * 0.6), lean = (r() - 0.5) * 6 + x * 0.12;
    line(ctx, [[x, a], [x + lean * 0.5 + 1.5, (a + b) / 2], [x + lean, b]], r() < 0.7 ? rgba(INK, 0.32) : rgba(CREAM, 0.3), 1 + r() * 1.2, o);
  }
}

/** The torn edge of a bark cloth: tufts of fibre hanging past the hem `run`. */
function frayed(ctx, run, color, o, seed = 5) {
  const r = prng(seed), q = along(run, 8);
  for (const [x, y] of q) { const l = 5 + r() * 9, dx = (r() - 0.5) * 5; line(ctx, [[x, y - 3], [x + dx, y + l]], INK, 3.4, o); line(ctx, [[x, y - 3], [x + dx, y + l - 1]], color, 1.8, o); }
}

// ------------------------------------------------------------------ the dhoti

/** The cloth of one who sits with the legs crossed: one piece over both knees, the near shin a fold across it, the fall laid in the lap. */
function lapCloth(ctx, g, d, o, L) {
  const w = d.waist, k = 0.9 + 0.1 * L, color = g.color;
  const pts = [[-57 * w, 4], [-72 * w, 30], [-96, 62], [-88, 88 * k], [-40, 99 * k], [30, 101 * k], [98, 97 * k], [134, 80 * k], [128, 56], [96, 36], [57 * w, 4]];
  const hem = [[-88, 86 * k], [-40, 94 * k], [30, 96 * k], [98, 92 * k], [131, 78 * k]];
  if (g.pattern === 'bark' && !o.mono) frayed(ctx, hem, shade(color, -0.1), o, 7);
  curve(ctx, pts, true, 0.24); fill(ctx, color, o, { y0: 0, y1: 104 * k });
  if (o.mono) return;
  ctx.save(); curve(ctx, pts, true, 0.24); ctx.clip();
  if (g.pattern === 'bark') barkGrain(ctx, -100, 136, 6, 104 * k, o);
  else if ((g.motif ?? 'rosettes') !== 'none') for (let y = 26; y < 90; y += 20) for (let x = -92; x < 130; x += 20) { ctx.beginPath(); ctx.arc(x + (Math.round(y / 20) % 2 ? 10 : 0), y, 2.2, 0, TAU); ctx.fillStyle = rgba(g.dots || CREAM, 0.6); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(-90, 84 * k); ctx.bezierCurveTo(-30, 52, 60, 48, 132, 66); ctx.lineTo(140, 120); ctx.lineTo(-100, 120); ctx.closePath(); ctx.fillStyle = rgba(INK, 0.13); ctx.fill();
  if (g.pattern !== 'bark') { curve(ctx, hem, false, 0.3); ctx.strokeStyle = INK; ctx.lineWidth = 16.5; ctx.stroke(); ctx.strokeStyle = g.border || GOLD; ctx.lineWidth = 13; ctx.stroke(); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-86, 82 * k); ctx.bezierCurveTo(-30, 52, 60, 48, 128, 64); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); // the near shin
  for (const [x0, x1, y1] of [[-30, -54, 58], [22, 52, 46], [40, 86, 46]]) line(ctx, [[x0, 10], [(x0 + x1) / 2, 26], [x1, y1]], rgba(INK, 0.4), 1.6, o);
  const pc = typeof g.pleat === 'object' ? g.pleat.color : g.pleat || g.border || GOLD;
  poly(ctx, [[-3, 6], [4, 6], [16, 50], [10, 56], [4, 51], [-2, 58], [-8, 52], [-13, 55]]); fill(ctx, pc, o, { width: 1.8, y0: 6, y1: 58 });
  curve(ctx, pts, true, 0.24); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.stroke();
}

/**
 * The dhoti: two panels from the belt to the knee (or lower, by `length`), split at the front over
 * the legs, each hem edged by `border` and rising to the split; a pleated fall hangs in the split.
 * The panels follow the thighs a little. `motif` decorates the cloth: 'rosettes' (the default),
 * 'diamonds' along the hem, or none; `pattern: 'tiger'` paints a tiger skin's stripes.
 */
function dhoti(ctx, id, d, o, pose, dims) {
  const g = id.garment;
  const j = pose.j || {};
  const L = (g.length ?? 112) / 112;           // how far down the leg the cloth falls
  const wx = d.waist * (g.flare ?? 1);
  if (Math.max(j.thighF || 0, j.thighB || 0) < -60) return lapCloth(ctx, g, d, o, L);
  const fit = ([x, y]) => [x * (y > 10 ? wx : d.waist), y > 8 ? 8 + (y - 8) * L : y];
  const hemAt = (side, sx) => {
    const a = ((j['thigh' + side] || 0) - dims.rest[side]) * 0.6;
    const r = a * DEG;
    const [rx0, ry0] = dims.root[side];
    const rot = ([x, y]) => [rx0 + (x - rx0) * Math.cos(r) - (y - ry0) * Math.sin(r), ry0 + (x - rx0) * Math.sin(r) + (y - ry0) * Math.cos(r)];
    return sx < 0
      ? { side: [[-66, 8], [-71.5, 22], [-72.5, 50], [-72, 84]].map(fit).map(rot), hem: [[-69, 108], [-56, 114], [-41, 116], [-25, 107], [-11, 89]].map(fit).map(rot) }
      : { side: [[66, 8], [70.5, 22], [71.5, 50], [70.5, 86]].map(fit).map(rot), hem: [[69, 114], [52, 119], [37, 120], [20, 108], [5, 91.5]].map(fit).map(rot) };
  };
  const B = hemAt('B', -1), F = hemAt('F', 1);
  const top = 57 * d.waist;
  for (const pan of [B, F]) {
    const pts = pan === B ? [[-1, 4], [-top, 4], ...pan.side, ...pan.hem, [-1, 36]] : [[top, 4], ...pan.side, ...pan.hem, [1, 36], [1, 4]];
    if (g.pattern === 'bark' && !o.mono) frayed(ctx, pan.hem, shade(g.color, -0.1), o, pan === B ? 5 : 9);
    curve(ctx, pts, true, 0.22);
    fill(ctx, g.color, o, { y0: 0, y1: 120 * L });
    if (o.mono) continue;
    ctx.save(); curve(ctx, pts, true, 0.22); ctx.clip();
    if (g.pattern === 'tiger') {
      ctx.fillStyle = rgba(INK, 0.78);
      for (const [x, y, r] of [[-52, 24, 0.3], [-30, 46, -0.2], [-50, 74, 0.1], [-26, 86, 0.3], [24, 30, 0.4], [48, 54, 0.1], [30, 78, -0.3], [54, 96, 0.2]]) {
        ctx.save(); ctx.translate(x * wx, 8 + (y - 8) * L); ctx.rotate(r);
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(0, -6.5, 10, 0); ctx.quadraticCurveTo(0, -1.8, -10, 0); ctx.fill();
        ctx.restore();
      }
    } else if (g.pattern === 'bark') {
      barkGrain(ctx, -76, 76, 6, 118 * L, o);
    } else if ((g.motif ?? 'rosettes') === 'rosettes') {
      for (let y = 22; y < 100 * L; y += 20) {
        for (let x = -66; x < 70; x += 20) {
          const xx = x + (Math.round(y / 20) % 2 ? 10 : 0);
          for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(xx + Math.cos(k * Math.PI / 2) * 2.4, y + Math.sin(k * Math.PI / 2) * 2.4, 1.1, 0, TAU); ctx.fillStyle = rgba(g.dots || CREAM, 0.7); ctx.fill(); }
        }
      }
    }
    // the hem's border
    if (g.pattern !== 'bark') {
      curve(ctx, pan.hem, false, 0.3);
      ctx.strokeStyle = INK; ctx.lineWidth = 16.5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = g.border || GOLD; ctx.lineWidth = 13; ctx.stroke();
    }
    ctx.restore();
    curve(ctx, pts, true, 0.22); ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.stroke();
  }
  if (!o.mono && g.motif === 'diamonds') {
    // a band of small lozenges above each hem, following it
    for (const pan of [B, F]) {
      const run = along(pan.hem, 10).map(([x, y]) => [x, y - 15]);
      let carry = 0;
      for (let i = 1; i < run.length; i++) {
        const [x0, y0] = run[i - 1], [x1, y1] = run[i], Ln = Math.hypot(x1 - x0, y1 - y0);
        for (let dd = carry; dd < Ln; dd += 9) {
          const k = dd / Ln, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
          if (Math.abs(x) < 9) continue;
          poly(ctx, [[x, y - 3.4], [x + 2.4, y], [x, y + 3.4], [x - 2.4, y]]);
          fill(ctx, g.dots || GOLD, o, { width: 0.9, light: 0 });
        }
        carry = (carry + Math.ceil((Ln - carry) / 9) * 9) - Ln;
      }
    }
  }
  if (!o.mono) line(ctx, [[-1, 8], [-1, 36]], INK, 1.6, o);
  // the pleated fall in the split: folds fanning from the waist to a zig-zag end
  const pleat = typeof g.pleat === 'object' ? g.pleat : { color: g.pleat || g.border || GOLD };
  const e = 30 + 102 * L;
  poly(ctx, [[-2.5, 30], [2, 30], [9, e], [5, e + 6], [1.5, e], [-2, e + 7], [-5.5, e], [-9, e + 6], [-12, e]]);
  fill(ctx, pleat.color, o, { width: 1.8, y0: 30, y1: e + 6 });
  if (!o.mono) {
    line(ctx, [[-0.5, 34], [1.5, e]], rgba(INK, 0.55), 1.2, o);
    line(ctx, [[-0.5, 34], [-5.5, e]], rgba(INK, 0.55), 1.2, o);
    const edge = pleat.edge || (pleat.color === (g.border || GOLD) ? INK : g.border || GOLD);
    line(ctx, [[-12, e], [-9, e + 6], [-5.5, e], [-2, e + 7], [1.5, e], [5, e + 6], [9, e]], edge, 2.2, o);
    line(ctx, [[-2.5, 30], [-12, e]], edge, 1.4, o);
    line(ctx, [[2, 30], [9, e]], edge, 1.4, o);
  }
}

// ------------------------------------------------------------------ legs and feet

/** A leg below the knee: full at the calf, narrowing to the ankle, the knee end a sleeve joint. */
function shinPiece(ctx, len, w, color, o) {
  const a = 20 * w, b = 15 * w, c = 12.5 * w;
  const edges = () => {
    ctx.moveTo(-a, 0); ctx.quadraticCurveTo(-a * 0.95, len * 0.5, -b, len - 14); ctx.lineTo(-c, len + 2);
    ctx.moveTo(c, len + 2); ctx.lineTo(b, len - 14); ctx.quadraticCurveTo(a * 0.975, len * 0.45, a, 0);
  };
  ctx.beginPath();
  ctx.moveTo(-a, 0); ctx.quadraticCurveTo(-a * 0.95, len * 0.5, -b, len - 14); ctx.lineTo(-c, len + 2);
  ctx.lineTo(c, len + 2); ctx.lineTo(b, len - 14); ctx.quadraticCurveTo(a * 0.975, len * 0.45, a, 0);
  ctx.arc(0, 0, a, 0, Math.PI, true); ctx.closePath();
  if (o.mono) return fill(ctx, color, o);
  fill(ctx, color, o, { y0: 0, y1: len, width: 0 });
  ctx.beginPath(); edges();
  ctx.strokeStyle = INK; ctx.lineWidth = W; ctx.lineJoin = 'round'; ctx.stroke();
}

function foot(ctx, w, color, o) {
  // a boot-like foot: a round heel behind the ankle, a flat sole and a sloped instep to the toe
  ctx.save(); ctx.scale(w, 1);
  ctx.beginPath();
  ctx.moveTo(-11.5, -5); ctx.quadraticCurveTo(-13, 2, -17.5, 6); ctx.quadraticCurveTo(-21, 12, -19, 19); ctx.quadraticCurveTo(-17.5, 24, -12, 24);
  ctx.lineTo(30, 24); ctx.quadraticCurveTo(36, 24, 33.5, 20.5); ctx.quadraticCurveTo(18, 13, 12.5, 1); ctx.lineTo(11.5, -5); ctx.closePath();
  ctx.restore();
  fill(ctx, color, o, { y0: -5, y1: 24 });
}

/** What someone carries slung behind the shoulders: an archer's quiver, alone or with the unstrung bow beside it
 * (`bow`), or a builder's mallet and adze (`tools`). */
function slung(ctx, kind, o) {
  if (kind === 'tools') return builderTools(ctx, o);
  ctx.save(); ctx.translate(-26, -62); ctx.rotate(-0.42); quiver(ctx, 150, 7, { opts: o }); ctx.restore();
  if (kind !== 'bow') return;
  ctx.save(); ctx.translate(-62, -96); ctx.rotate(-0.2);
  for (const [w, col] of [[15, INK], [10, '#b07a34']]) { ctx.beginPath(); ctx.moveTo(4, -214); ctx.quadraticCurveTo(-46, -110, -6, 0); ctx.quadraticCurveTo(-46, 100, 4, 176); ctx.strokeStyle = o.mono || col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); }
  if (!o.mono) for (const y of [-196, -8, 8, 160]) line(ctx, [[-24 * Math.exp(-(((Math.abs(y) - 100) / 60) ** 2)) - 9, y], [12 - 24 * Math.exp(-(((Math.abs(y) - 100) / 60) ** 2)), y]], GOLD, 6, o);
  ctx.restore();
}

/** A builder's mallet and adze, crossed behind the shoulders, their heads standing out over them. */
function builderTools(ctx, o) {
  const shaft = (L) => { poly(ctx, [[-5, 96], [-4.4, -L], [4.4, -L], [5, 96]]); paint(ctx, '#9a6a38', o, { width: 3.4 }); };
  ctx.save(); ctx.translate(-22, -76); ctx.rotate(-1.12); shaft(150); // the adze: a broad iron blade bound across its handle
  curve(ctx, [[-46, -128], [-20, -150], [14, -158], [20, -138], [2, -134], [-22, -126]], true, 0.25); paint(ctx, '#7f8c98', o, { width: 3.4 });
  if (!o.mono) for (const y of [-132, -124, -116]) line(ctx, [[-7, y], [7, y + 4]], '#d8b060', 3.4, o);
  ctx.restore();
  ctx.save(); ctx.translate(-14, -76); ctx.rotate(-0.62); shaft(140); // the mallet: a barrel of hard wood
  ctx.beginPath(); ctx.roundRect(-40, -176, 80, 50, 10); paint(ctx, '#c08a48', o, { width: 3.6 });
  if (!o.mono) for (const x of [-26, 26]) line(ctx, [[x, -174], [x, -128]], '#7a4a24', 4.6, o);
  ctx.restore();
}

// ------------------------------------------------------------------ the rig

/** Build a figure rig for an identity (see cast/). */
export function humanoid(id) {
  const b = id.build || {};
  const fem = !!id.female;
  const d = { chest: (b.chest ?? 1) * (fem ? 0.9 : 1), waist: (b.waist ?? 1) * (fem ? 0.86 : 1), limb: (b.limb ?? 1) * (fem ? 0.84 : 1), arm: b.arm ?? 1, leg: b.leg ?? 1 };
  const sk = id.skin, palm = (id.vanara ?? id.riksha)?.face ?? sk; // a monkey's or a bear's hands and feet are bare
  const UA = 89 * d.arm, FA = 65 * d.arm, TH = 86 * d.leg, SH = 104 * d.leg;
  const lw = d.limb;
  const root = { B: [-6 * d.waist, 36], F: [6 * d.waist, 36] };
  // the dhoti's panels are cut for the thighs a little apart, the near leg stepping forward
  const dims = { TH, SH, lw: 42 * lw, root, rest: { B: -2.5, F: -12.5 } };
  const HS = id.headScale ?? 1;
  // a sari that reaches the ankles hides the legs: they are never drawn, so they cannot poke out
  const skirtLen = (id.garment?.length ?? 330) * 0.74;
  const covered = fem && skirtLen - 40 >= TH + SH * 0.85;
  // a god in meditation looks out under lowered lids unless a pose says otherwise
  const face = (pose) => ({ open: id.face?.calm ? 0.62 : 1, look: 0.4, brow: 'calm', mouth: 0, smile: 0, ...(pose.face || {}) });
  const upper = (c, o, k = 1, pose = null, side = 0) => {
    c.save(); c.translate(0, 2.5); tube(c, UA * k - 2.5, 30 * lw, 27 * lw, sk, o); c.restore();
    if (id.eyes) for (const y of [24, 68]) bodyEye(c, 0, y * k, 0, o, 0.85);
    if (!id.plain) goldBand(c, UA * k * 0.53, 29 * lw, 6.5, o); stud(c, 0, 0, o);
    if (id.mail && (pose?.mail ?? 1) > side) shoulder(c, 34 * lw, id.mail, o);
  };
  const fore = (c, o, k = 1) => {
    c.save(); c.translate(0, 9); tube(c, FA * k - 9, 26 * lw, 23 * lw, sk, o); c.restore();
    if (!id.plain) goldBand(c, FA * k - 2, 24 * lw, 6.5, o); stud(c, 0, 0, o);
  };
  const thigh = (c, o) => covered ? null : tube(c, TH, 44 * lw, 40 * lw, sk, o);
  const shin = (c, o) => { if (covered) return; shinPiece(c, SH, lw, sk, o); if (!id.plain) goldBand(c, SH - 14.5, 31 * lw, 7, o); };
  // a hand holds what the pose gives it, or else the attribute the identity always carries
  // (pose.hold.X = null frees the hand); a holding hand closes round its handle
  const held = (c, side, pose, o) => {
    const thing = pose.hold && side in pose.hold ? pose.hold[side] : id.holds?.[side];
    c.save(); c.scale(0.8 * lw, 0.8 * lw);
    hand(c, pose.hands?.[side] || (thing && !['lotus', 'conch', 'chakra'].includes(thing) ? 'fist' : 'open'), palm, o);
    c.restore();
    if (thing) { c.save(); c.scale(0.9, 0.9); weapon(c, thing, o, !!pose.hands?.[side]); c.restore(); }
  };
  const parts = [
    { id: 'pelvis', parent: null, at: [0, 0], z: 0, scale: SCALE, contacts: [[0, 50]] },
    ...(id.vanara && id.vanara.tail !== 'laid' ? [{ id: 'tail', parent: 'pelvis', at: [0, 0], z: 0.5, draw: (c, p, pose, o) => tail(c, id, o, pose.t || 0, pose.tail ?? 0) }] : []),
    { id: 'thighB', parent: 'pelvis', at: root.B, z: 1, draw: (c, p, pose, o) => thigh(c, o), contacts: [[0, TH + 8]] },
    { id: 'shinB', parent: 'thighB', at: [0, TH], z: 1.1, draw: (c, p, pose, o) => shin(c, o) },
    { id: 'footB', parent: 'shinB', at: [0, SH], z: 1.2, draw: (c, p, pose, o) => foot(c, lw, palm, o), contacts: [[-18, 24], [30, 24]] },
    { id: 'thighF', parent: 'pelvis', at: root.F, z: 2, draw: (c, p, pose, o) => thigh(c, o), contacts: [[0, TH + 8]] },
    { id: 'shinF', parent: 'thighF', at: [0, TH], z: 2.1, draw: (c, p, pose, o) => shin(c, o) },
    { id: 'footF', parent: 'shinF', at: [0, SH], z: 2.2, draw: (c, p, pose, o) => foot(c, lw, palm, o), contacts: [[-18, 24], [30, 24]] },
    ...(id.back ? [{ id: 'back', parent: 'torso', at: [0, 0], z: 2.7, draw: (c, p, pose, o) => slung(c, id.back, o) }] : []),
    { id: 'armB', parent: 'torso', at: [-58.5 * d.chest, -131], z: 3, draw: (c, p, pose, o) => upper(c, o, 1, pose, 0.9) },
    { id: 'foreB', parent: 'armB', at: [0, UA], z: 3.1, draw: (c, p, pose, o) => fore(c, o) },
    { id: 'handB', parent: 'foreB', at: [0, FA + 2], z: 3.2, draw: (c, p, pose, o) => held(c, 'B', pose, o) },
    { id: 'hips', parent: 'pelvis', at: [0, 0], z: 4, draw: (c, p, pose, o) => (fem ? skirt(c, { ...id, garment: { ...id.garment, length: skirtLen } }, d, o, pose, dims) : dhoti(c, id, d, o, pose, dims)) },
    { id: 'torso', parent: 'pelvis', at: [0, 0], z: 5, draw: (c, p, pose, o) => torso(c, id, d, o, pose), contacts: [[-50, -140], [50, -140], [0, 0]] },
    { id: 'head', parent: 'torso', at: [21, -165], z: 9, scale: HS, draw: (c, p, pose, o) => {
      // more heads than one (Brahma's four faces): a face to the viewer and one turned away behind
      // the profile, each crowned, as the leather puppets cut the four-faced god
      if ((id.heads ?? 1) > 1) {
        c.save(); c.translate(-128, 4); c.scale(-0.86, 0.86); head(c, id, o, face(pose)); crown(c, id, o, pose); c.restore();
        c.save(); c.translate(-66, -2); c.scale(0.9, 0.9); headFront(c, id, o, face(pose)); crown(c, id, o, pose); c.restore();
      }
      head(c, id, o, face(pose), pose);
    }, contacts: [[0, -80], [-40, -40], [30, -46]] },
    { id: 'hair', parent: 'head', at: [-20, -40], z: 4.8, draw: (c, p, pose, o) => {
      // hair hangs: it turns against the head's and the body's tilt and sways a little
      const tilt = -((pose.j && pose.j.head) || 0) * 0.5 - ((pose.j && pose.j.torso) || 0) * 0.4 + drift(7, pose.t || 0, 0.6) * 3;
      c.rotate(tilt * DEG); c.translate(20, 40);
      if (id.vanara || id.riksha) return; // fur, not hair
      const h = id.hair || { color: '#1c1612' };
      const style = h.style || (fem ? 'braid' : 'fall');
      if (style === 'wild') hairWild(c, h, o);
      else if (style === 'mane') mane(c, h, o);
      else if (style === 'braid') braid(c, h, o);
      else if (style === 'bun') bun(c, h, o);
      else if (style === 'shikha') shikha(c, h, o);
      else if (style === 'curls') curls(c, h, o);
      else if (style === 'veil') veil(c, { cloth: id.garment?.color, border: id.garment?.border, ...h }, o);
      if (h.topknot) topknot(c, h, o);
    } },
    { id: 'crown', parent: 'head', at: [0, 0], z: 10, draw: (c, p, pose, o) => {
      c.save(); crown(c, id, o, pose); c.restore();
      if (pose.wreath) wornWreath(c, pose.wreath, o); // a garland laid on the head: 0 none, 1 there
    } },
    ...(id.serpent ? [{ id: 'hood', parent: 'torso', at: [0, 0], z: 10.3, draw: (c, p, pose, o) => serpentHood(c, id.serpent, o, pose.t || 0) }] : []),
    { id: 'armF', parent: 'torso', at: [67.5 * d.chest, -132.5], z: 11, draw: (c, p, pose, o) => upper(c, o, 1, pose, 0.3) },
    { id: 'foreF', parent: 'armF', at: [0, UA], z: 11.1, draw: (c, p, pose, o) => fore(c, o) },
    { id: 'handF', parent: 'foreF', at: [0, FA + 2], z: 11.2, draw: (c, p, pose, o) => held(c, 'F', pose, o) },
  ];
  if ((id.arms ?? 2) > 2) {
    // the second pair of arms, raised from behind the shoulders and holding the identity's
    // attributes; a pose may move them (armB2, foreB2, armF2, foreF2), else they rest raised
    parts.push(
      { id: 'armB2', parent: 'torso', at: [-52 * d.chest, -128], z: 2.8, rest: 40, draw: (c, p, pose, o) => upper(c, o, 0.92) },
      { id: 'foreB2', parent: 'armB2', at: [0, UA * 0.92], z: 2.85, rest: 122, draw: (c, p, pose, o) => fore(c, o, 0.92) },
      { id: 'handB2', parent: 'foreB2', at: [0, FA * 0.92 + 2], z: 2.9, draw: (c, p, pose, o) => held(c, 'B2', pose, o) },
      { id: 'armF2', parent: 'torso', at: [58 * d.chest, -128], z: 10.4, rest: -40, draw: (c, p, pose, o) => upper(c, o, 0.92) },
      { id: 'foreF2', parent: 'armF2', at: [0, UA * 0.92], z: 10.45, rest: -122, draw: (c, p, pose, o) => fore(c, o, 0.92) },
      { id: 'handF2', parent: 'foreF2', at: [0, FA * 0.92 + 2], z: 10.5, draw: (c, p, pose, o) => held(c, 'F2', pose, o) },
    );
  }
  const rig = new Rig(parts);
  rig.identity = id;
  rig.canon = check(id);  // whether this is the library's own design for the character (cast/canon.mjs)
  rig.dims = { UA, FA, TH, SH };
  return rig;
}
