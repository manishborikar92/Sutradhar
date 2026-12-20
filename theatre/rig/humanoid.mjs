// The humanoid puppet: frontal chest, profile head and feet, every limb a separate piece on a pin.
// One rig serves every man, woman, god and giant; an identity (cast/*.mjs) says how each is cut
// and painted. The figure faces right (+x); y points down; the pelvis is the origin.
//
// The face takes pose.face = { open, look, lookY, brow, mouth, smile }: eye openness 0..1, where
// the pupil looks (-1 back .. 1 front; lookY up -1 .. down 1), the brows ('calm' | 'sad' |
// 'stern' | 'lift'), the mouth's opening 0..1 and a smile -1..1.
import { Rig } from './rig.mjs';
import { INK, paint, topLight, limb, pin, band, dots, poly, curve, line } from './paint.mjs';
import { shade, rgba, drift, DEG, TAU } from '../core/math.mjs';

const GOLD = '#e2b13a';
const GOLD_D = '#a8731c';
const RED = '#b8322a';
const CREAM = '#fff1c8';

// ------------------------------------------------------------------ hands and feet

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

function foot(ctx, skin, opts) {
  curve(ctx, [[-10, -6], [-15, 8], [-8, 16], [24, 17], [46, 16], [49, 9], [36, 2], [14, -2], [8, -12], [-6, -12]]);
  paint(ctx, skin, opts, { width: 3 });
  if (!opts.mono) {
    line(ctx, [[34, 10], [36, 16]], rgba(INK, 0.4), 1.4, opts);
    line(ctx, [[40, 10], [42, 16]], rgba(INK, 0.4), 1.4, opts);
  }
}

// ------------------------------------------------------------------ crowns and hair

function plume(ctx, c, opts, t) {
  if (!c.plume) return;
  ctx.save();
  ctx.translate(-24, -78);
  ctx.rotate(drift(c.seed || 3, t, 0.8) * 0.08);
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((-46 - k * 18) * DEG);
    curve(ctx, [[0, 0], [-7, -18], [0, -38], [7, -18]]);
    paint(ctx, k % 2 ? shade(c.plume, -0.15) : c.plume, opts, { width: 2.2 });
    if (!opts.mono) dots(ctx, [[0, -8], [0, -30]], 9, 1.5, CREAM, opts);
    ctx.restore();
  }
  ctx.restore();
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

function crownTiered(ctx, c, opts, t) {
  const tiers = c.tiers ?? 4;
  const col = c.color || GOLD;
  plume(ctx, c, opts, t);
  poly(ctx, [[-30, -58], [-28, -75], [32, -75], [34, -58]]);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -75, -58, 0.18) });
  if (!opts.mono) {
    for (let x = -24; x <= 28; x += 9) { ctx.beginPath(); ctx.arc(x, -66.5, 3, 0, TAU); ctx.fillStyle = c.jewel || RED; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); }
    for (let x = -26; x <= 30; x += 8) { ctx.beginPath(); ctx.arc(x, -57, 4, 0, Math.PI); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke(); }
  }
  let y = -75, w0 = 58;
  const x0 = 2;
  for (let k = 0; k < tiers; k++) {
    const h = 10.5 - k * 0.5;
    const w1 = w0 * (k === tiers - 1 ? 0.55 : 0.82);
    poly(ctx, [[x0 - w0 / 2, y], [x0 - w1 / 2, y - h], [x0 + w1 / 2, y - h], [x0 + w0 / 2, y]]);
    paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, y - h, y, 0.22), width: 2.6 });
    if (!opts.mono) dots(ctx, [[x0 - w1 / 2 + 5, y - h / 2], [x0 + w1 / 2 - 4, y - h / 2]], 7, 1.8, k % 2 ? CREAM : RED, opts);
    y -= h; w0 = w1;
  }
  poly(ctx, [[x0 - 7, y], [x0, y - 20], [x0 + 7, y]]);
  paint(ctx, col, opts, { width: 2.4 });
  ctx.beginPath(); ctx.arc(x0, y - 22, 3.4, 0, TAU); paint(ctx, RED, opts, { width: 1.6 });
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
    for (let x = -26; x <= 28; x += 9) { ctx.beginPath(); ctx.arc(x, -66, 3.4, 0, TAU); ctx.fillStyle = c.jewel || '#c03a24'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(2, -88, 8, 0, TAU); paint(ctx, CREAM, opts, { width: 2 });
  }
}

function hairFall(ctx, h, opts) {
  const len = h.length ?? 44;
  curve(ctx, [[-12, -72], [-33, -52], [-40, -16], [-42, len * 0.5], [-37, len], [-28, len + 3], [-23, len * 0.5], [-19, 0], [-8, -38]]);
  paint(ctx, h.color, opts, { width: 3 });
  if (!opts.mono) for (const dx of [-34, -28]) line(ctx, [[dx + 4, -30], [dx, len * 0.8]], rgba('#ffffff', 0.10), 1.8, opts);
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
  ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.stroke();
  if (opts.mono) return;
  ctx.strokeStyle = h.color; ctx.lineWidth = 15; ctx.stroke();
  for (let k = 0; k < 9; k++) {
    const u = k / 9;
    const y = -30 + u * (len + 30);
    const x = -30 - 12 * Math.sin(u * 2.4) - 6 * u;
    ctx.beginPath(); ctx.arc(x - 9, y, 4.4, 0, TAU); ctx.fillStyle = '#fbf6ea'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-40, len); ctx.lineTo(-46, len + 26); ctx.lineTo(-34, len + 26); ctx.closePath(); ctx.fillStyle = RED; ctx.fill();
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
  ctx.beginPath(); ctx.ellipse(-12, -86, 20, 16, -0.3, 0, TAU);
  paint(ctx, h.color, opts, { width: 3 });
}

// ------------------------------------------------------------------ the face

function eye(ctx, f, opts, face) {
  const open = Math.max(0, Math.min(1.2, face.open ?? 1));
  const cx = 21, cy = -47;
  const fierce = f.fierce;
  if (open < 0.14) {
    ctx.beginPath(); ctx.moveTo(cx - 12, cy); ctx.quadraticCurveTo(cx, cy + 5, cx + 12, cy - 1);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
    for (const x of [-6, 0, 6]) line(ctx, [[cx + x, cy + 3], [cx + x - 1, cy + 7]], INK, 1.6, opts);
    line(ctx, [[cx - 16, cy - 0.5], [cx - 11, cy]], INK, 2.6, opts);
    return;
  }
  const es = f.eye ?? 1;
  const hw = (fierce ? 11 : 15) * es, hh = (fierce ? 10 : 7.5) * open * es;
  const almond = () => {
    ctx.beginPath();
    if (fierce) { ctx.ellipse(cx, cy, hw, hh, 0, 0, TAU); return; }
    ctx.moveTo(cx - hw, cy + 0.5);
    ctx.quadraticCurveTo(cx - 1, cy - hh * 1.5, cx + hw, cy - 1.2);
    ctx.quadraticCurveTo(cx + 1, cy + hh * 1.2, cx - hw, cy + 0.5);
  };
  almond();
  paint(ctx, '#fbf4e2', opts, { width: 1.6 });
  ctx.save();
  almond(); ctx.clip();
  const px = cx + 3 + (face.look ?? 0.4) * 4, py = cy - 0.5 + (face.lookY ?? 0) * 3;
  ctx.beginPath(); ctx.arc(px, py, fierce ? 5.6 : 4.4, 0, TAU); ctx.fillStyle = fierce ? '#b3261e' : '#3a2416'; ctx.fill();
  ctx.beginPath(); ctx.arc(px, py, fierce ? 2.4 : 2.6, 0, TAU); ctx.fillStyle = '#120a06'; ctx.fill();
  ctx.beginPath(); ctx.arc(px - 1.4, py - 1.6, 1.1, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(cx - hw - 6, cy + 1.5);
  ctx.lineTo(cx - hw, cy + 0.5);
  if (fierce) ctx.ellipse(cx, cy, hw, hh, 0, Math.PI, TAU);
  else ctx.quadraticCurveTo(cx - 1, cy - hh * 1.5, cx + hw, cy - 1.2);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke();
  if (f.liner) {
    // kohl: a lower lid line and a wing drawn out toward the ear
    ctx.beginPath(); ctx.moveTo(cx + hw - 2, cy); ctx.quadraticCurveTo(cx, cy + hh * 1.25, cx - hw, cy + 1);
    ctx.lineTo(cx - hw - 10, cy - 2.5);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  }
}

function brow(ctx, f, face) {
  const b = face.brow || 'calm';
  const lift = b === 'lift' ? -4 : 0;
  const inner = b === 'sad' ? -5 : b === 'stern' ? 4 : 0;
  const outer = b === 'sad' ? 3 : b === 'stern' ? -2 : 0;
  ctx.beginPath();
  ctx.moveTo(6, -56 + outer + lift);
  ctx.quadraticCurveTo(20, -63 + lift + (inner + outer) / 2, 34, -56 + inner + lift);
  ctx.strokeStyle = INK; ctx.lineWidth = f.fierce ? 5 : 3.6; ctx.lineCap = 'round'; ctx.stroke();
}

function mouth(ctx, f, face, hair) {
  const m = Math.max(0, Math.min(1, face.mouth ?? 0));
  const s = face.smile ?? 0;
  if (m > 0.05) {
    ctx.beginPath(); ctx.ellipse(38, -13 + m * 2, 3.4, 1 + m * 4.2, 0, 0, TAU);
    ctx.fillStyle = '#4a1a14'; ctx.fill();
  }
  if (f.lips) {
    // full lips, tinted: an upper bow and a rounder lower lip
    ctx.beginPath(); ctx.moveTo(33.5, -14.6); ctx.quadraticCurveTo(37, -17.5, 39, -15.6); ctx.quadraticCurveTo(41, -17, 42.6, -14.8);
    ctx.quadraticCurveTo(39, -13.2, 33.5, -14.6); ctx.fillStyle = f.lips; ctx.fill();
    ctx.beginPath(); ctx.moveTo(34.5, -12); ctx.quadraticCurveTo(38.5, -6.5 + m * 5, 41, -11.5); ctx.quadraticCurveTo(38, -12.6, 34.5, -12); ctx.fillStyle = f.lips; ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(34, -14.5 - s * 2.4); ctx.quadraticCurveTo(38, -15.5, 42, -14.8);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(35, -11 + m * 5 - s * 1.5); ctx.quadraticCurveTo(38, -9 + m * 5, 40.5, -10 + m * 5);
  ctx.strokeStyle = rgba(INK, 0.75); ctx.lineWidth = 1.8; ctx.stroke();
  if (f.moustache) {
    const k = f.moustache;
    ctx.beginPath();
    ctx.moveTo(43, -18);
    ctx.quadraticCurveTo(35, -21 - k * 2, 25, -16);
    ctx.quadraticCurveTo(18, -12, 19, -20 - k * 3);
    ctx.quadraticCurveTo(28, -14.5, 42, -15.5);
    ctx.closePath();
    ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  }
}

function head(ctx, id, opts, face) {
  const skin = id.skin;
  const f = id.face || {};
  const hair = id.hair?.color || '#1c1612';
  // a tall flat forehead, a long straight nose, small lips and a round chin, as the painted
  // leather puppets cut them
  const P = [[-12, 8], [-30, -12], [-36, -42], [-28, -70], [-6, -86], [20, -82], [31, -66], [33, -50],
    [36, -44], [44, -30], [51, -21], [43, -18.5], [42, -15], [38.5, -12.5], [41, -9.5], [38, -4], [33, 2], [20, 8]];
  curve(ctx, P, true, 0.32);
  paint(ctx, skin, opts, { grad: opts.mono ? null : topLight(ctx, skin, -86, 8, 0.08), width: 3.4 });
  if (opts.mono) return;
  const cg = ctx.createRadialGradient(18, -20, 0, 18, -20, 18);
  cg.addColorStop(0, rgba('#d9705a', 0.2)); cg.addColorStop(1, rgba('#d9705a', 0));
  ctx.fillStyle = cg; ctx.fillRect(-2, -40, 40, 40);
  // hair over the back of the skull, its line sweeping to the temple
  curve(ctx, [[22, -80], [-6, -88], [-30, -72], [-38, -42], [-32, -10], [-20, 4], [-16, -14], [-14, -40], [-4, -58], [14, -66], [26, -72]], true, 0.36);
  paint(ctx, hair, opts, { width: 2.6 });
  line(ctx, [[-8, -70], [-24, -40], [-24, -16]], rgba('#ffffff', 0.09), 2, opts);
  // the ear's ornament: a big ring with a coloured centre, and its drop
  ctx.beginPath(); ctx.arc(-4, -30, 12, 0, TAU);
  paint(ctx, GOLD, opts, { width: 2.4, grad: topLight(ctx, GOLD, -42, -18, 0.18) });
  ctx.beginPath(); ctx.arc(-4, -30, 6.4, 0, TAU);
  ctx.fillStyle = f.earJewel || '#d0592a'; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.8); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, -17); ctx.quadraticCurveTo(-11, -6, -4, 0); ctx.quadraticCurveTo(3, -6, -4, -17);
  paint(ctx, GOLD, opts, { width: 1.8 });
  eye(ctx, f, opts, face);
  brow(ctx, f, face);
  if (f.thirdEye) {
    // the third eye, closed: a vertical almond in red and gold above the brow
    ctx.beginPath(); ctx.moveTo(26, -80); ctx.quadraticCurveTo(31, -72, 26, -63); ctx.quadraticCurveTo(21, -72, 26, -80);
    paint(ctx, '#c8322a', opts, { width: 1.4 });
    line(ctx, [[26, -78], [26, -65]], GOLD, 1.4, opts);
  }
  if (f.tilak === 'lines') {
    for (let k = 0; k < 3; k++) line(ctx, [[12, -74 + k * 3.6], [28, -73 + k * 3.6]], '#f1e6cc', 2, opts);
    ctx.beginPath(); ctx.arc(27, -69, 2, 0, TAU); ctx.fillStyle = RED; ctx.fill();
  } else if (f.tilak === 'namam') {
    ctx.beginPath(); ctx.moveTo(19, -80); ctx.quadraticCurveTo(25, -61, 31, -79); ctx.strokeStyle = '#f1e6cc'; ctx.lineWidth = 2.4; ctx.stroke();
    line(ctx, [[25, -65], [25.5, -78]], '#c8322a', 2.8, opts);
  } else if (f.tilak === 'dot') {
    ctx.beginPath(); ctx.arc(30, -66, 3, 0, TAU); ctx.fillStyle = RED; ctx.fill();
  }
  line(ctx, [[42, -21], [46, -20]], rgba(INK, 0.55), 1.4, opts);
  if (f.throat) {
    // the blue throat (Neelkantha): a dark-blue patch under the jaw, where the poison was held
    ctx.beginPath(); ctx.ellipse(14, 12, 16, 10, -0.15, 0, TAU);
    ctx.fillStyle = f.throat; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.35); ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (f.noseRing) { ctx.beginPath(); ctx.arc(44, -18, 4.4, -0.4, 4.2); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke(); }
  mouth(ctx, f, face, hair);
  if (f.fangs) {
    poly(ctx, [[35, -12], [37, -3], [39, -12]]);
    paint(ctx, '#fff8e6', opts, { width: 1.4 });
  }
  if (f.beard) {
    curve(ctx, [[39, -8], [36, 4], [24, 20], [4, 22], [-10, 8], [0, -2], [20, -2]], true);
    paint(ctx, f.beard, opts, { width: 2.4 });
    for (const x of [8, 16, 24]) line(ctx, [[x, 2], [x - 2, 16]], rgba(INK, 0.25), 1.4, opts);
  }
}

// ------------------------------------------------------------------ chest and dhoti

function necklace(ctx, opts) {
  ctx.beginPath(); ctx.moveTo(-30, -152); ctx.quadraticCurveTo(0, -126, 30, -152);
  ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 6.6; ctx.stroke();
  dots(ctx, [[-22, -144], [-10, -138], [0, -137], [10, -138], [22, -144]], 6.5, 1.7, RED, opts);
  for (let k = 0; k <= 16; k++) {
    const u = k / 16;
    ctx.beginPath(); ctx.arc(-34 + u * 68, -150 + Math.sin(u * Math.PI) * 44, 3.2, 0, TAU);
    ctx.fillStyle = '#f4e6c0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, -104); ctx.quadraticCurveTo(-9, -92, 0, -84); ctx.quadraticCurveTo(9, -92, 0, -104);
  paint(ctx, RED, opts, { width: 2 });
  ctx.beginPath(); ctx.arc(0, -94, 2.6, 0, TAU); ctx.fillStyle = GOLD; ctx.fill();
}

function torso(ctx, id, d, opts) {
  const c = d.chest, sk = id.skin;
  const fem = id.female;
  poly(ctx, [[-11, -146], [-10, -178], [20, -178], [21, -146]]);
  paint(ctx, shade(sk, -0.1), opts);

  const P = fem
    ? [[-30 * d.waist, 0], [-34 * c, -70], [-44 * c, -110], [-50 * c, -132], [-40 * c, -148], [-14, -156], [16, -156], [42 * c, -148], [52 * c, -132], [46 * c, -110], [36 * c, -70], [30 * d.waist, 0]]
    : [[-34 * d.waist, 0], [-46 * c, -96], [-60 * c, -124], [-54 * c, -146], [-16, -158], [16, -158], [54 * c, -146], [60 * c, -124], [46 * c, -96], [34 * d.waist, 0]];
  curve(ctx, P, true, 0.35);
  paint(ctx, sk, opts, { grad: opts.mono ? null : topLight(ctx, sk, -156, 0, 0.12), width: 3.6 });
  if (opts.mono) return;
  if (fem) {
    curve(ctx, [[-44 * c, -120], [-40 * c, -146], [-14, -150], [16, -150], [42 * c, -146], [48 * c, -118], [40 * c, -86], [10, -80], [-34 * c, -84]], true, 0.35);
    paint(ctx, id.blouse || RED, opts, { width: 3 });
    ctx.beginPath(); ctx.moveTo(-34 * c, -86); ctx.quadraticCurveTo(4, -78, 40 * c, -88);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.arc(2, -40, 2.4, 0, TAU); ctx.fillStyle = rgba(INK, 0.5); ctx.fill();
  } else {
    ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36 * c, -114); ctx.quadraticCurveTo(-18 * c, -100, -3, -112); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(36 * c, -114); ctx.quadraticCurveTo(18 * c, -100, 3, -112); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -44); ctx.stroke();
    ctx.strokeStyle = rgba(INK, 0.22);
    for (const y of [-80, -62]) { ctx.beginPath(); ctx.moveTo(-14, y); ctx.quadraticCurveTo(0, y + 4, 14, y); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, -32, 2.6, 0, TAU); ctx.fillStyle = rgba(INK, 0.5); ctx.fill();
  }
  if (id.armour) {
    ctx.save(); curve(ctx, P, true, 0.35); ctx.clip();
    for (let y = -150; y < 0; y += 11) {
      for (let x = -70; x < 70; x += 13) {
        const xx = x + (Math.round(y / 11) % 2 ? 6.5 : 0);
        ctx.beginPath(); ctx.arc(xx, y, 7, 0, Math.PI); ctx.fillStyle = id.armour; ctx.fill(); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.4; ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (id.sash) {
    const s = fem ? [[-40 * c, -146], [-24 * c, -152], [36 * d.waist, -4], [20 * d.waist, 6]] : [[30 * c, -154], [52 * c, -140], [-24 * d.waist, -4], [-40 * d.waist, -14]];
    poly(ctx, s);
    paint(ctx, id.sash, opts, { width: 2.8 });
    ctx.save(); poly(ctx, s); ctx.clip();
    for (let k = 0; k < 18; k++) { const u = k / 18; ctx.beginPath(); ctx.arc(s[0][0] + (s[3][0] - s[0][0]) * u + 10, s[0][1] + (s[3][1] - s[0][1]) * u, 2, 0, TAU); ctx.fillStyle = CREAM; ctx.fill(); }
    ctx.restore();
    line(ctx, [s[1], s[2]], GOLD, 3, opts);
  }
  if (!fem) {
    ctx.beginPath(); ctx.moveTo(-44 * c, -146); ctx.quadraticCurveTo(-4, -70, 30 * d.waist, -4);
    ctx.strokeStyle = INK; ctx.lineWidth = 6.6; ctx.stroke();
    ctx.strokeStyle = id.thread || '#efe2c0'; ctx.lineWidth = 3.8; ctx.stroke();
  }
  if (id.serpent) serpent(ctx, id.serpent, c, opts);
  else necklace(ctx, opts);
}

/** The serpent Vasuki round the neck, its hood raised at the right shoulder, and a rudraksha mala. */
function serpent(ctx, color, c, opts) {
  if (opts.mono) return;
  // the mala
  for (let k = 0; k <= 22; k++) {
    const u = k / 22;
    ctx.beginPath(); ctx.arc(-32 * c + u * 64 * c, -150 + Math.sin(u * Math.PI) * 70, 4.2, 0, TAU);
    ctx.fillStyle = '#7a3a1e'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  }
  // the body: a thick band over the collarbones, its tail hanging at the left
  const path = () => { ctx.beginPath(); ctx.moveTo(-50 * c, -92); ctx.quadraticCurveTo(-62 * c, -134, -26, -146); ctx.quadraticCurveTo(10, -152, 38 * c, -136); ctx.quadraticCurveTo(52 * c, -122, 44 * c, -112); };
  path(); ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.lineCap = 'round'; ctx.stroke();
  path(); ctx.strokeStyle = color; ctx.lineWidth = 11; ctx.stroke();
  path(); ctx.setLineDash([3, 7]); ctx.strokeStyle = shade(color, 0.35); ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
  // the cobra's spread hood rising beside the neck, with its spectacle mark and eyes
  ctx.save(); ctx.translate(44 * c, -118); ctx.rotate(0.35 * c);
  ctx.beginPath(); ctx.moveTo(0, 22); ctx.bezierCurveTo(-24, 8, -20, -26, 0, -30); ctx.bezierCurveTo(20, -26, 24, 8, 0, 22); ctx.closePath();
  paint(ctx, color, opts, { width: 2.4 });
  ctx.beginPath(); ctx.ellipse(0, -4, 9, 14, 0, 0, TAU); ctx.fillStyle = shade(color, 0.35); ctx.fill();
  ctx.beginPath(); ctx.arc(-4, 0, 3, 0, TAU); ctx.arc(4, 0, 3, 0, TAU); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.4; ctx.stroke();
  for (const x of [-6, 6]) { ctx.beginPath(); ctx.arc(x, -20, 2.2, 0, TAU); ctx.fillStyle = '#ffe27a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke(); }
  ctx.restore();
}


// ------------------------------------------------------------------ garments that follow the legs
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

function hips(ctx, id, d, opts, pose, dims) {
  const g = id.garment;
  const len = g.length ?? 112;
  const w = d.waist * 1.08;
  const flare = (g.flare ?? 1) * 1.12;
  const shape = drape(pose, dims, { waist: 40 * w, hip: 54 * w * flare, len, flare: 52 * w * flare, legW: dims.lw, rootX: 18 * d.waist });
  const outline = () => curve(ctx, shape.outline, true, 0.25);
  outline();
  paint(ctx, g.color, opts, { grad: opts.mono ? null : topLight(ctx, g.color, 0, len, 0.18), width: 3.6 });
  if (!opts.mono) {
    ctx.save();
    outline(); ctx.clip();
    for (const x of [-26, -12, 14, 28]) line(ctx, [[x * w, 10], [x * w * 1.15, len - 12]], rgba(INK, 0.18), 2, opts);
    if (g.pattern === 'tiger') {
      ctx.fillStyle = rgba(INK, 0.78);
      for (const [x, y, r] of [[-30, 20, 0.3], [-10, 40, -0.2], [18, 22, 0.4], [32, 52, 0.1], [-34, 58, -0.3], [4, 66, 0.2]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(r);
        ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(0, -7, 11, 0); ctx.quadraticCurveTo(0, -2, -11, 0); ctx.fill();
        ctx.restore();
      }
    } else {
      for (let y = 18; y < len - 16; y += 18) {
        for (let x = -50; x < 54; x += 18) {
          const xx = x + (Math.round(y / 18) % 2 ? 9 : 0);
          for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(xx + Math.cos(k * Math.PI / 2) * 2.6, y + Math.sin(k * Math.PI / 2) * 2.6, 1.3, 0, TAU); ctx.fillStyle = rgba(g.dots || CREAM, 0.7); ctx.fill(); }
        }
      }
    }
    // the hem: a gold border along the drape's lower edge, with red and cream teeth
    hemBorder(ctx, shape, g.border || GOLD, 20);
    ctx.restore();
  }
  // the front pleat hangs from the waist, but never below the drape (a seated figure tucks it in)
  const pl = Math.min(len + 26, Math.max(...shape.outline.map((q) => q[1])) - 10);
  poly(ctx, [[-10, 6], [10, 6], [5, pl], [0, pl + 10], [-5, pl]]);
  paint(ctx, g.pleat || g.border || GOLD, opts, { width: 2.6 });
  if (!opts.mono) dots(ctx, [[0, 14], [0, pl - 4]], 9, 1.7, RED, opts);
  poly(ctx, [[-42 * w, -9], [42 * w, -9], [41 * w, 8], [-41 * w, 8]]);
  paint(ctx, GOLD, opts, { grad: opts.mono ? null : topLight(ctx, GOLD, -9, 8, 0.22), width: 2.8 });
  if (!opts.mono) {
    dots(ctx, [[-36 * w, -0.5], [36 * w, -0.5]], 10, 2.6, RED, opts);
    for (let x = -30; x <= 30; x += 15) { ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x, 15); ctx.strokeStyle = GOLD_D; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.arc(x, 17, 2.4, 0, TAU); ctx.fillStyle = GOLD; ctx.fill(); }
  }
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
  hemBorder(ctx, shape, g.border || GOLD, 40);
  ctx.restore();
  poly(ctx, [[-38, -9], [38, -9], [37, 7], [-37, 7]]);
  paint(ctx, GOLD, opts, { width: 2.6 });
}

// ------------------------------------------------------------------ held things

function weapon(ctx, kind, opts) {
  if (kind === 'bow') {
    ctx.save();
    ctx.translate(0, 16);
    ctx.rotate(-Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(-4, -130); ctx.quadraticCurveTo(-50, 0, -4, 130);
    ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 11; ctx.stroke();
    if (!opts.mono) { ctx.strokeStyle = '#c28a3c'; ctx.lineWidth = 7; ctx.stroke(); dots(ctx, [[-26, -60], [-27, 60]], 20, 2.2, RED, opts); }
    ctx.beginPath(); ctx.moveTo(-4, -130); ctx.lineTo(-4, 130);
    ctx.strokeStyle = opts.mono || '#efe2c0'; ctx.lineWidth = 1.6; ctx.stroke();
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

// ------------------------------------------------------------------ the rig

/** Build a humanoid rig for an identity (see cast/). */
export function humanoid(id) {
  const b = id.build || {};
  // a fuller frame by default (broad shoulders, a solid waist); each identity's build scales it
  const d = { chest: (b.chest ?? 1) * (id.female ? 1.08 : 1.2), waist: (b.waist ?? 1) * 1.08, limb: b.limb ?? 1, arm: b.arm ?? 1, leg: b.leg ?? 1 };
  const sk = id.skin;
  const fem = !!id.female;
  // natural proportions: the head about a seventh of the height (crown aside), the hands reaching
  // mid-thigh, the legs about half the figure
  const UA = 96 * d.arm, FA = 84 * d.arm, TH = 118 * d.leg, SH = 122 * d.leg;
  const TS = 1.16 * (b.torso ?? 1);
  // limbs as the reference puppets cut them: round, solid wooden pieces, not sticks
  const aw = (fem ? 35 : 46) * d.limb, lw = (fem ? 42 : 53) * d.limb;
  const HS = id.headScale ?? 1.08;
  const back = shade(sk, -0.14);
  const dims = { TH, SH, lw };
  // a skirt that reaches the ankles hides the legs: they are never drawn, so they cannot poke out
  const covered = fem && (id.garment?.length ?? 330) - 40 >= TH + SH * 0.85;
  const armlet = (c, o, w) => {
    band(c, 20, w, 10, o);
    if (o.mono) return;
    c.beginPath(); c.moveTo(0, 25); c.quadraticCurveTo(-6, 33, 0, 39); c.quadraticCurveTo(6, 33, 0, 25);
    c.fillStyle = RED; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  };
  const bangles = (c, o, len, w) => { band(c, len - 8, w, 6, o); band(c, len - 16, w, 5, o, '#c8322a'); };
  // a god in meditation looks out under lowered lids unless a pose says otherwise
  const face = (pose) => ({ open: id.face?.calm ? 0.62 : 1, look: 0.4, brow: 'calm', mouth: 0, smile: id.face?.calm ? 0.25 : 0, ...(pose.face || {}) });
  const parts = [
    { id: 'pelvis', parent: null, at: [0, 0], z: 0, contacts: [[0, 60]] },
    { id: 'thighB', parent: 'pelvis', at: [-18 * d.waist, 40], z: 1, draw: (c, p, pose, o) => covered ? null : limb(c, TH, lw, lw * 0.8, back, o), contacts: [[0, TH + 8]] },
    { id: 'shinB', parent: 'thighB', at: [0, TH], z: 1.1, draw: (c, p, pose, o) => { if (covered) return; limb(c, SH, lw * 0.8, lw * 0.6, back, o); band(c, SH - 10, lw * 0.66, 8, o); pin(c, 5.5, back, o); } },
    { id: 'footB', parent: 'shinB', at: [0, SH], z: 1.2, draw: (c, p, pose, o) => foot(c, back, o), contacts: [[-8, 16], [46, 16]] },
    { id: 'thighF', parent: 'pelvis', at: [18 * d.waist, 40], z: 2, draw: (c, p, pose, o) => covered ? null : limb(c, TH, lw, lw * 0.8, sk, o), contacts: [[0, TH + 8]] },
    { id: 'shinF', parent: 'thighF', at: [0, TH], z: 2.1, draw: (c, p, pose, o) => { if (covered) return; limb(c, SH, lw * 0.8, lw * 0.6, sk, o); band(c, SH - 10, lw * 0.66, 8, o); if (!o.mono) dots(c, [[-lw * 0.3, SH - 3], [lw * 0.3, SH - 3]], 5, 1.6, GOLD, o); pin(c, 5.5, sk, o); } },
    { id: 'footF', parent: 'shinF', at: [0, SH], z: 2.2, draw: (c, p, pose, o) => foot(c, sk, o), contacts: [[-8, 16], [46, 16]] },
    { id: 'armB', parent: 'torso', at: [-56 * d.chest, -132 * TS], z: 3, draw: (c, p, pose, o) => { limb(c, UA, aw, aw * 0.84, back, o, -1); armlet(c, o, aw * 0.9); pin(c, 6, back, o); } },
    { id: 'foreB', parent: 'armB', at: [0, UA], z: 3.1, draw: (c, p, pose, o) => { limb(c, FA, aw * 0.8, aw * 0.66, back, o, -1); bangles(c, o, FA, aw * 0.72); pin(c, 5.5, back, o); } },
    { id: 'handB', parent: 'foreB', at: [0, FA], z: 3.2, draw: (c, p, pose, o) => { hand(c, pose.hands?.B || 'open', back, o); if (pose.hold?.B) weapon(c, pose.hold.B, o); pin(c, 4.5, back, o); } },
    { id: 'hips', parent: 'pelvis', at: [0, 0], z: 4, draw: (c, p, pose, o) => (fem ? skirt(c, id, d, o, pose, dims) : hips(c, id, d, o, pose, dims)) },
    { id: 'torso', parent: 'pelvis', at: [0, -2], z: 5, draw: (c, p, pose, o) => { c.scale(1, TS); torso(c, id, d, o); }, contacts: [[-44, -140 * TS], [44, -140 * TS], [0, 0]] },
    { id: 'head', parent: 'torso', at: [6, -166 * TS], z: 9, scale: HS, draw: (c, p, pose, o) => head(c, id, o, face(pose)), contacts: [[0, -80], [-32, -44], [30, -46]] },
    { id: 'hair', parent: 'head', at: [-20, -40], z: 4.8, draw: (c, p, pose, o) => {
      // hair hangs: it turns against the head's and the body's tilt and sways a little
      const tilt = -((pose.j && pose.j.head) || 0) * 0.5 - ((pose.j && pose.j.torso) || 0) * 0.4 + drift(7, pose.t || 0, 0.6) * 3;
      c.rotate(tilt * DEG); c.translate(20, 40);
      const h = id.hair || { color: '#1c1612' };
      if (h.wild) hairWild(c, h, o);
      else if (h.mane) mane(c, h, o);
      else if (fem) braid(c, h, o);
      else if (h.fall !== false) hairFall(c, h, o);
      if (h.topknot) topknot(c, h, o);
    } },
    { id: 'crown', parent: 'head', at: [0, 0], z: 10, draw: (c, p, pose, o) => { c.translate(0, -16); c.scale(0.94, 0.94); return (id.crown?.type === 'flame' ? crownFlame(c, id.crown, o) : id.crown?.type === 'tiered' ? crownTiered(c, { seed: id.id?.length || 3, ...id.crown }, o, pose.t || 0) : id.crown?.type === 'jata' ? crownJata(c, id.crown, o, pose.moon ?? id.crown.moon ?? 1) : null); } },
    { id: 'armF', parent: 'torso', at: [56 * d.chest, -132 * TS], z: 11, draw: (c, p, pose, o) => { limb(c, UA, aw, aw * 0.84, sk, o); armlet(c, o, aw * 0.9); pin(c, 6, sk, o); } },
    { id: 'foreF', parent: 'armF', at: [0, UA], z: 11.1, draw: (c, p, pose, o) => { limb(c, FA, aw * 0.8, aw * 0.66, sk, o); bangles(c, o, FA, aw * 0.72); pin(c, 5.5, sk, o); } },
    { id: 'handF', parent: 'foreF', at: [0, FA], z: 11.2, draw: (c, p, pose, o) => { hand(c, pose.hands?.F || 'open', sk, o); if (pose.hold?.F) weapon(c, pose.hold.F, o); pin(c, 4.5, sk, o); } },
  ];
  const rig = new Rig(parts);
  rig.identity = id;
  rig.dims = { UA, FA, TH, SH };
  return rig;
}
