// The humanoid puppet: frontal chest, profile head and feet, every limb a separate piece on a pin.
// One rig serves every man, woman, god and giant; an identity (cast/*.mjs) says how each is cut
// and painted, from a vocabulary wide enough that no two characters need to share a look: hair
// styles, beards, crowns, extra heads and arms, an upper cloth and the things a character holds.
// The figure faces right (+x); y points down; the pelvis is the origin.
//
// The face takes pose.face = { open, look, lookY, brow, mouth, smile }: eye openness 0..1, where
// the pupil looks (-1 back .. 1 front; lookY up -1 .. down 1), the brows ('calm' | 'sad' |
// 'stern' | 'lift'), the mouth's opening 0..1 and a smile -1..1.
import { Rig } from './rig.mjs';
import { INK, paint, topLight, limb, pin, band, dots, poly, curve, line } from './paint.mjs';
import { shade, rgba, drift, DEG, TAU } from '../core/math.mjs';
import { check } from '../cast/canon.mjs';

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
    ctx.beginPath(); ctx.arc(3, -121 - H, 4, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    // the front jewel, a big stone in a gold petal setting
    ctx.beginPath(); ctx.moveTo(18, -74 - H * 0.2); ctx.quadraticCurveTo(30, -74 - H * 0.5, 18, -74 - H * 0.8); ctx.quadraticCurveTo(6, -74 - H * 0.5, 18, -74 - H * 0.2);
    paint(ctx, col, opts, { width: 2 });
    ctx.beginPath(); ctx.arc(18, -74 - H * 0.5, 5, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  }
  poly(ctx, [[-30, -58], [-28, -76], [32, -76], [34, -58]]);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -76, -58, 0.2) });
  if (!opts.mono) for (let x = -24; x <= 28; x += 9) { ctx.beginPath(); ctx.arc(x, -67, 3, 0, TAU); ctx.fillStyle = jewel; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); }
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
    ctx.beginPath(); ctx.rect(-40, y - 4, 80, 8); ctx.fillStyle = gold; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    for (let x = -30; x <= 28; x += 10) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fillStyle = RED; ctx.fill(); }
  }
  ctx.restore();
  // the diadem: a gold arch with a lotus over the brow
  curve(ctx, [[-28, -58], [-24, -72], [4, -80], [28, -72], [32, -58]], false);
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.stroke();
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
    ctx.beginPath(); ctx.arc(-46 + k * 9, len + 2, 6.5, 0, TAU); ctx.fillStyle = h.color; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.arc(-46 + k * 9, len + 2, 2.6, 0.4, 5); ctx.strokeStyle = rgba(h.streak || '#ffffff', 0.4); ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (h.streak) for (const dx of [-40, -30, -20]) line(ctx, [[dx + 6, -56], [dx, len - 6]], rgba(h.streak, 0.55), 2.2, opts);
}

function hairFall(ctx, h, opts) {
  const len = h.length ?? 44;
  curve(ctx, [[-12, -72], [-33, -52], [-40, -16], [-42, len * 0.5], [-37, len], [-28, len + 3], [-23, len * 0.5], [-19, 0], [-8, -38]]);
  paint(ctx, h.color, opts, { width: 3 });
  if (!opts.mono) for (const dx of [-34, -28]) line(ctx, [[dx + 4, -30], [dx, len * 0.8]], rgba(h.streak || '#ffffff', h.streak ? 0.5 : 0.10), 1.8, opts);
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
  // the puppet's eye: wide open and nearly round, a gold iris round a dark pupil, as the painted
  // leather puppets show it in a profile face
  const hw = (fierce ? 11 : 13.5) * es, hh = (fierce ? 10 : 9.5) * open * es;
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
  ctx.beginPath(); ctx.arc(px, py, fierce ? 5.6 : 6.2 * es, 0, TAU); ctx.fillStyle = fierce ? '#b3261e' : f.iris || '#d9a12a'; ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.85); ctx.lineWidth = 1.3; ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py, fierce ? 2.4 : 3.2 * es, 0, TAU); ctx.fillStyle = '#120a06'; ctx.fill();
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
    if (f.curl) {
      // the ends twirled up toward the cheek, a short hook rising from the moustache's tip
      ctx.beginPath(); ctx.moveTo(22, -20 - k * 2.4); ctx.quadraticCurveTo(14, -22 - k * 3, 16, -28 - k * 3);
      ctx.quadraticCurveTo(18, -31 - k * 3, 21, -28 - k * 3);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = hair; ctx.lineWidth = 2.2; ctx.stroke();
    }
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
  } else if (f.tilak === 'line') {
    line(ctx, [[27, -64], [28, -82]], '#c8322a', 3.4, opts);
  } else if (f.tilak === 'dot') {
    ctx.beginPath(); ctx.arc(30, -66, 3, 0, TAU); ctx.fillStyle = RED; ctx.fill();
  }
  line(ctx, [[42, -21], [46, -20]], rgba(INK, 0.55), 1.4, opts);
  if (f.tikka) {
    // a maang tikka: a chain along the parting to a jewel on the brow, here a bright star
    line(ctx, [[8, -86], [24, -78]], GOLD, 2, opts);
    ctx.save(); ctx.translate(26, -74);
    ctx.beginPath();
    for (let k = 0; k < 12; k++) { const r = k % 2 ? 3.4 : 8.5, a = (k / 12) * TAU - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); paint(ctx, f.tikka, opts, { width: 1.4 });
    ctx.restore();
  }
  if (f.noseRing) { ctx.beginPath(); ctx.arc(44, -18, 4.4, -0.4, 4.2); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke(); }
  mouth(ctx, f, face, hair);
  if (f.fangs) {
    poly(ctx, [[35, -12], [37, -3], [39, -12]]);
    paint(ctx, '#fff8e6', opts, { width: 1.4 });
  }
  if (f.beard) beard(ctx, f.beard, opts);
}

/** A beard: `full` covers the jaw, `long` falls to the chest in a point (the elders and the
 * creator), `short` is trimmed close along the jaw with a pointed tuft at the chin (a king). */
export const BEARDS = ['full', 'long', 'short'];
function beard(ctx, b, opts) {
  const style = b.style || 'full';
  const P = style === 'long'
    ? [[40, -8], [39, 8], [33, 40], [22, 80], [13, 90], [6, 68], [2, 36], [4, 8], [14, -2], [28, -4]]
    : style === 'short'
      ? [[39, -8], [37, 2], [33, 10], [34, 22], [26, 14], [10, 14], [-6, 6], [0, -2], [20, -2]]
      : [[39, -8], [36, 4], [24, 20], [4, 22], [-10, 8], [0, -2], [20, -2]];
  curve(ctx, P, true, style === 'long' ? 0.28 : 0.5);
  paint(ctx, b.color, opts, { width: 2.4 });
  if (opts.mono) return;
  const strands = style === 'long' ? [[12, 6, 8, 58], [20, 4, 16, 74], [28, 4, 24, 50], [34, 2, 30, 30]] : style === 'short' ? [[12, 4, 10, 11], [22, 4, 21, 12]] : [[8, 2, 6, 16], [16, 2, 14, 16], [24, 2, 22, 16]];
  for (const [x0, y0, x1, y1] of strands) line(ctx, [[x0, y0], [x1, y1]], rgba(INK, 0.25), 1.4, opts);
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
    ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.quadraticCurveTo(cx, cy - 7 * open, cx + 8, cy); ctx.quadraticCurveTo(cx, cy + 5 * open, cx - 8, cy);
    paint(ctx, '#fbf4e2', opts, { width: 1.8 });
    ctx.beginPath(); ctx.arc(cx, cy, 2.8 * open, 0, TAU); ctx.fillStyle = '#1a0f08'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 9); ctx.quadraticCurveTo(cx, cy - 14, cx + 9, cy - 9);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-1, -44); ctx.lineTo(-3, -24); ctx.quadraticCurveTo(0, -20, 4, -23);
  ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-7, -12); ctx.quadraticCurveTo(0, -9 + (face.smile ?? 0) * 3, 7, -12);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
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
    ctx.fillStyle = hair; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (f.beard) {
    const long = f.beard.style === 'long';
    curve(ctx, [[-22, -16], [-24, 6], [-12, long ? 54 : 16], [0, long ? 70 : 24], [12, long ? 54 : 16], [24, 6], [22, -16], [10, -6], [0, -8], [-10, -6]], true, 0.35);
    paint(ctx, f.beard.color, opts, { width: 2.2 });
    for (const x of [-8, 0, 8]) line(ctx, [[x, -2], [x * 0.7, long ? 52 : 14]], rgba(INK, 0.25), 1.3, opts);
  }
}

/** The crown an identity wears, drawn in the head's frame (shared by every one of its heads). */
function crown(ctx, id, opts, pose) {
  const c = id.crown;
  if (!c) return;
  ctx.translate(0, -16); ctx.scale(0.94, 0.94);
  const t = pose.t || 0;
  if (c.type === 'flame') crownFlame(ctx, c, opts);
  else if (c.type === 'tiered') crownTiered(ctx, { seed: id.id?.length || 3, ...c }, opts, t);
  else if (c.type === 'jata') crownJata(ctx, c, opts, pose.moon ?? c.moon ?? 1);
  else if (c.type === 'kirita') crownKirita(ctx, c, opts);
  else if (c.type === 'jatamukuta') crownJataMukuta(ctx, c, opts);
}

/** The crown types the rig draws (cast/*.mjs picks one per character). */
export const CROWNS = ['tiered', 'kirita', 'jatamukuta', 'jata', 'flame'];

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
  // the neck: long enough to show between the jaw and the collar, as the reference puppets cut it
  poly(ctx, [[-9, -146], [-8, -190], [18, -190], [19, -146]]);
  paint(ctx, shade(sk, -0.1), opts);
  if (id.face?.throat && !opts.mono) {
    // the blue throat (Neelkantha), where the poison was held: the front of the neck, between the
    // jaw and the serpent's coil
    const tg = ctx.createLinearGradient(-8, 0, 18, 0);
    tg.addColorStop(0, rgba(id.face.throat, 0)); tg.addColorStop(0.5, rgba(id.face.throat, 0.8)); tg.addColorStop(1, id.face.throat);
    poly(ctx, [[-7, -148], [-7, -189], [17, -189], [18, -148]]); ctx.fillStyle = tg; ctx.fill();
  }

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
  if (id.upper) upperCloth(ctx, id.upper, c, d, opts);
  if (!fem) {
    ctx.beginPath(); ctx.moveTo(-44 * c, -146); ctx.quadraticCurveTo(-4, -70, 30 * d.waist, -4);
    ctx.strokeStyle = INK; ctx.lineWidth = 6.6; ctx.stroke();
    ctx.strokeStyle = id.thread || '#efe2c0'; ctx.lineWidth = 3.8; ctx.stroke();
  }
  if (id.serpent) serpentCoil(ctx, id.serpent, c, opts);
  else necklace(ctx, opts);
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
  ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 14; ctx.stroke();
  if (!opts.mono) { ctx.strokeStyle = col; ctx.lineWidth = 10; ctx.stroke(); }
}

// ------------------------------------------------------------------ the serpent at Shiva's throat
// Vasuki as the temple images show him: coiled once round the base of the neck, his tail laid down
// the chest, his neck rising behind the far shoulder to a spread hood that faces the viewer beside
// the head. The body tapers from the coil to a fine tail, olive-backed with dark crossbands over a
// cream belly. The coil and the tail are drawn with the torso; the rising neck and the hood are a
// part of their own above the head and the far arm, so no pose or turn of the head can hide them.
// `serpent` is the body's colour, or { color, belly, heads } to set the belly's and how many heads
// the hood spreads (one by default; Shiva's Vasuki spreads five, as the temple images often show him).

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
  outline(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
}

/** The rudraksha mala on the chest, and the serpent's coil round the neck and its tail down the
 * chest (torso coordinates, before the torso's height scale). */
function serpentCoil(ctx, s, c, opts) {
  if (opts.mono) return;
  for (let k = 0; k <= 22; k++) {
    const u = k / 22;
    ctx.beginPath(); ctx.arc(-32 * c + u * 64 * c, -150 + Math.sin(u * Math.PI) * 70, 4.2, 0, TAU);
    ctx.fillStyle = '#7a3a1e'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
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
  const hx = -82 + sway, hy = -268;
  snakeBody(ctx, [[-20, -186], [-46, -196], [-70, -218], [hx + 4, hy + 30]], 18, 17, sc, opts, 1);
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
  hood(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -44); ctx.bezierCurveTo(9, -44, 12, -38, 11, -32); ctx.bezierCurveTo(10, -26, 5, -23, 0, -23); ctx.bezierCurveTo(-5, -23, -10, -26, -11, -32); ctx.bezierCurveTo(-12, -38, -9, -44, 0, -44); ctx.closePath();
  paint(ctx, sc.color, opts, { width: 2.2 });
  ctx.beginPath(); ctx.moveTo(-5, -27); ctx.quadraticCurveTo(0, -25, 5, -27); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.2; ctx.stroke();
  for (const x of [-5, 5]) { ctx.beginPath(); ctx.arc(x, -35, 2.2, 0, TAU); ctx.fillStyle = '#ffd34a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, -17); ctx.lineTo(-2.4, -13); ctx.moveTo(0, -17); ctx.lineTo(2.4, -13);
  ctx.strokeStyle = '#c8322a'; ctx.lineWidth = 1.3; ctx.stroke();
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

/** What a hand can hold: a pose's hold, or else the attribute the identity always carries. */
export const HELD = ['bow', 'mace', 'lotus', 'kamandalu', 'vedas', 'mala', 'sceptre', 'staff', 'conch', 'chakra', 'sword', 'trishul'];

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
  } else if (kind === 'kamandalu') {
    // the water pot hanging by its handle, its spout to the front
    ctx.beginPath(); ctx.arc(0, 30, 13, Math.PI, 0); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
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
  } else if (kind === 'mala') {
    // a string of rudraksha beads looped over the fingers
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      ctx.beginPath(); ctx.arc(Math.sin(a) * 12, 52 - Math.cos(a) * 30, 3.6, 0, TAU);
      ctx.fillStyle = opts.mono || '#7a3a1e'; ctx.fill(); if (!opts.mono) { ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke(); }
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
  const UA = 96 * d.arm, FA = 84 * d.arm, TH = 128 * d.leg, SH = 132 * d.leg;
  const TS = 1.16 * (b.torso ?? 1);
  // limbs as the reference puppets cut them: round, solid wooden pieces, not sticks
  const aw = (fem ? 35 : 46) * d.limb, lw = (fem ? 42 : 53) * d.limb;
  const HS = id.headScale ?? 0.94;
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
  // a hand holds what the pose gives it, or else the attribute the identity always carries
  // (pose.hold.X = null frees the hand); a holding hand closes round its handle
  const held = (c, side, pose, skin, o) => {
    const thing = pose.hold && side in pose.hold ? pose.hold[side] : id.holds?.[side];
    hand(c, pose.hands?.[side] || (thing && !['lotus', 'conch', 'chakra'].includes(thing) ? 'fist' : 'open'), skin, o);
    if (thing) weapon(c, thing, o);
  };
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
    { id: 'handB', parent: 'foreB', at: [0, FA], z: 3.2, draw: (c, p, pose, o) => { held(c, 'B', pose, back, o); pin(c, 4.5, back, o); } },
    { id: 'hips', parent: 'pelvis', at: [0, 0], z: 4, draw: (c, p, pose, o) => (fem ? skirt(c, id, d, o, pose, dims) : hips(c, id, d, o, pose, dims)) },
    { id: 'torso', parent: 'pelvis', at: [0, -2], z: 5, draw: (c, p, pose, o) => { c.scale(1, TS); torso(c, id, d, o); }, contacts: [[-44, -140 * TS], [44, -140 * TS], [0, 0]] },
    { id: 'head', parent: 'torso', at: [5, -178 * TS], z: 9, scale: HS, draw: (c, p, pose, o) => {
      // more heads than one (Brahma's four faces): a face to the viewer and one turned away behind
      // the profile, each crowned, as the leather puppets cut the four-faced god
      if ((id.heads ?? 1) > 1) {
        c.save(); c.translate(-108, 6); c.scale(-0.86, 0.86); head(c, id, o, face(pose)); crown(c, id, o, pose); c.restore();
        c.save(); c.translate(-54, 0); c.scale(0.9, 0.9); headFront(c, id, o, face(pose)); crown(c, id, o, pose); c.restore();
      }
      head(c, id, o, face(pose));
    }, contacts: [[0, -80], [-32, -44], [30, -46]] },
    { id: 'hair', parent: 'head', at: [-20, -40], z: 4.8, draw: (c, p, pose, o) => {
      // hair hangs: it turns against the head's and the body's tilt and sways a little
      const tilt = -((pose.j && pose.j.head) || 0) * 0.5 - ((pose.j && pose.j.torso) || 0) * 0.4 + drift(7, pose.t || 0, 0.6) * 3;
      c.rotate(tilt * DEG); c.translate(20, 40);
      const h = id.hair || { color: '#1c1612' };
      const style = h.style || (fem ? 'braid' : 'fall');
      if (style === 'wild') hairWild(c, h, o);
      else if (style === 'mane') mane(c, h, o);
      else if (style === 'braid') braid(c, h, o);
      else if (style === 'curls') curls(c, h, o);
      else if (style === 'veil') veil(c, { cloth: id.garment?.color, border: id.garment?.border, ...h }, o);
      else if (style === 'fall') hairFall(c, h, o);
      if (h.topknot) topknot(c, h, o);
    } },
    { id: 'crown', parent: 'head', at: [0, 0], z: 10, draw: (c, p, pose, o) => crown(c, id, o, pose) },
    ...(id.serpent ? [{ id: 'hood', parent: 'torso', at: [0, 0], z: 10.3, draw: (c, p, pose, o) => serpentHood(c, id.serpent, o, pose.t || 0) }] : []),
    { id: 'armF', parent: 'torso', at: [56 * d.chest, -132 * TS], z: 11, draw: (c, p, pose, o) => { limb(c, UA, aw, aw * 0.84, sk, o); armlet(c, o, aw * 0.9); pin(c, 6, sk, o); } },
    { id: 'foreF', parent: 'armF', at: [0, UA], z: 11.1, draw: (c, p, pose, o) => { limb(c, FA, aw * 0.8, aw * 0.66, sk, o); bangles(c, o, FA, aw * 0.72); pin(c, 5.5, sk, o); } },
    { id: 'handF', parent: 'foreF', at: [0, FA], z: 11.2, draw: (c, p, pose, o) => { held(c, 'F', pose, sk, o); pin(c, 4.5, sk, o); } },
  ];
  if ((id.arms ?? 2) > 2) {
    // the second pair of arms, raised from behind the shoulders and holding the identity's
    // attributes; a pose may move them (armB2, foreB2, armF2, foreF2), else they rest raised
    parts.push(
      { id: 'armB2', parent: 'torso', at: [-50 * d.chest, -136 * TS], z: 2.8, rest: 40, draw: (c, p, pose, o) => { limb(c, UA * 0.92, aw * 0.9, aw * 0.76, back, o, -1); armlet(c, o, aw * 0.8); pin(c, 6, back, o); } },
      { id: 'foreB2', parent: 'armB2', at: [0, UA * 0.92], z: 2.85, rest: 122, draw: (c, p, pose, o) => { limb(c, FA * 0.92, aw * 0.72, aw * 0.6, back, o, -1); bangles(c, o, FA * 0.92, aw * 0.64); pin(c, 5.5, back, o); } },
      { id: 'handB2', parent: 'foreB2', at: [0, FA * 0.92], z: 2.9, draw: (c, p, pose, o) => { held(c, 'B2', pose, back, o); pin(c, 4.5, back, o); } },
      { id: 'armF2', parent: 'torso', at: [50 * d.chest, -136 * TS], z: 10.4, rest: -40, draw: (c, p, pose, o) => { limb(c, UA * 0.92, aw * 0.9, aw * 0.76, sk, o); armlet(c, o, aw * 0.8); pin(c, 6, sk, o); } },
      { id: 'foreF2', parent: 'armF2', at: [0, UA * 0.92], z: 10.45, rest: -122, draw: (c, p, pose, o) => { limb(c, FA * 0.92, aw * 0.72, aw * 0.6, sk, o); bangles(c, o, FA * 0.92, aw * 0.64); pin(c, 5.5, sk, o); } },
      { id: 'handF2', parent: 'foreF2', at: [0, FA * 0.92], z: 10.5, draw: (c, p, pose, o) => { held(c, 'F2', pose, sk, o); pin(c, 4.5, sk, o); } },
    );
  }
  const rig = new Rig(parts);
  rig.identity = id;
  rig.canon = check(id);  // whether this is the library's own design for the character (cast/canon.mjs)
  rig.dims = { UA, FA, TH, SH };
  return rig;
}
