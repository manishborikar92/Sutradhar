// Temples in elevation, cut and painted like the rest of the theatre: flat stone in a few warm
// tones, ink outlines, carved bands drawn as rows of marks.
//
// nagaraTemple() is a north-Indian (Nagara) temple of the Maru-Gurjara (Solanki) school, the style
// of Somnath as rebuilt in 1951 after the Chalukya temples of Gujarat: a high plinth (jagati) with
// moulded bands; a pillared assembly hall (sabha mandapa) under a stepped pyramid roof
// (samvarana) crowded with bell-shaped finials; and over the sanctum the curving spire (shikhara)
// ribbed by its storeys, with smaller spires (urushringa) clustered up its flanks, crowned by the
// ribbed amalaka disk, the golden kalasha and the dhvaja, a saffron flag on a tall mast. The
// entrance faces left. Every proportion is a parameter, so the same prop serves other temples.
import { TAU, rgba, shade, drift } from '../core/math.mjs';
import { INK, paint } from '../rig/paint.mjs';

const STONE = '#e3c68f';

/** A curving spire: base width w, height h, standing on (cx, base). */
function spire(ctx, cx, base, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, base);
  ctx.bezierCurveTo(cx - w * 0.53, base - h * 0.5, cx - w * 0.4, base - h * 0.86, cx - w * 0.16, base - h);
  ctx.lineTo(cx + w * 0.16, base - h);
  ctx.bezierCurveTo(cx + w * 0.4, base - h * 0.86, cx + w * 0.53, base - h * 0.5, cx + w / 2, base);
  ctx.closePath();
}

/** Fill a spire with its storeys: ribbed bands, a central band of little arched windows. */
function storeys(ctx, cx, base, w, h, stone, { arches = true, every = 26 } = {}) {
  spire(ctx, cx, base, w, h);
  paint(ctx, stone, {}, { width: 2.6 });
  ctx.save();
  spire(ctx, cx, base, w, h);
  ctx.clip();
  // the shade side and the storeys
  ctx.fillStyle = rgba(shade(stone, -0.35), 0.35);
  ctx.fillRect(cx + w * 0.12, base - h, w, h);
  for (let y = base - every, k = 0; y > base - h; y -= every, k++) {
    ctx.fillStyle = rgba(shade(stone, -0.3), 0.55);
    ctx.fillRect(cx - w, y - 3, w * 2, 5);
    ctx.fillStyle = rgba('#fff3d6', 0.35);
    ctx.fillRect(cx - w, y + 2, w * 2, 2);
  }
  if (arches) {
    // the central band (the lata): a mesh of horseshoe arches (gavaksha)
    const bw = Math.max(10, w * 0.22);
    ctx.fillStyle = rgba(shade(stone, -0.18), 0.9);
    ctx.fillRect(cx - bw / 2, base - h, bw, h);
    for (let y = base - 14; y > base - h + 10; y -= 22) {
      ctx.beginPath(); ctx.arc(cx, y, bw * 0.28, Math.PI, TAU); ctx.lineTo(cx + bw * 0.28, y + 8); ctx.lineTo(cx - bw * 0.28, y + 8); ctx.closePath();
      ctx.fillStyle = rgba(INK, 0.5); ctx.fill();
    }
  }
  ctx.restore();
}

/** The ribbed amalaka disk, the golden kalasha and the saffron flag on its mast. */
function crown(ctx, x, y, s, t, flag = true) {
  ctx.beginPath(); ctx.ellipse(x, y - 10 * s, 34 * s, 13 * s, 0, 0, TAU);
  paint(ctx, STONE, {}, { width: 2.4 });
  for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(x + k * 9 * s, y - 21 * s); ctx.lineTo(x + k * 9 * s, y + 1 * s); ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 1.6; ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(x, y - 36 * s, 14 * s, 15 * s, 0, 0, TAU); paint(ctx, '#e7b23a', {}, { width: 2.2 });
  ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 50 * s); ctx.lineTo(x, y - 66 * s); ctx.lineTo(x + 8 * s, y - 50 * s); ctx.closePath(); paint(ctx, '#e7b23a', {}, { width: 2 });
  if (!flag) return;
  const top = y - 190 * s;
  ctx.beginPath(); ctx.moveTo(x + 2 * s, y - 60 * s); ctx.lineTo(x + 2 * s, top); ctx.strokeStyle = INK; ctx.lineWidth = 3.2 * s; ctx.stroke();
  const wv = drift(3, t, 0.7) * 12 * s, wv2 = drift(5, t, 0.9) * 8 * s;
  ctx.beginPath();
  ctx.moveTo(x + 2 * s, top);
  ctx.quadraticCurveTo(x + 60 * s, top + 4 * s + wv2, x + 120 * s, top + 16 * s + wv);
  ctx.quadraticCurveTo(x + 64 * s, top + 34 * s + wv2, x + 2 * s, top + 52 * s);
  ctx.closePath();
  paint(ctx, '#e8702a', {}, { width: 2 });
}

/** A stepped pyramid roof of bell-shaped finials over a hall from x0 to x1, its eave at y. */
function samvarana(ctx, x0, x1, y, h, stone, t) {
  const tiers = 5;
  for (let k = 0; k < tiers; k++) {
    const u = k / tiers;
    const w = (x1 - x0) * (1 - u * 0.78), cx = (x0 + x1) / 2, yy = y - (h / tiers) * k;
    // the tier's slab
    ctx.beginPath(); ctx.roundRect(cx - w / 2, yy - 14, w, 16, 3); paint(ctx, shade(stone, -0.08), {}, { width: 2.2 });
    // its row of bells (ghanta)
    const n = Math.max(1, Math.round(w / 46));
    for (let i = 0; i < n; i++) {
      const bx = cx - w / 2 + (i + 0.5) * (w / n), bh = (h / tiers) * 0.9;
      ctx.beginPath();
      ctx.moveTo(bx - 20, yy - 14); ctx.quadraticCurveTo(bx - 20, yy - 14 - bh * 0.85, bx, yy - 14 - bh); ctx.quadraticCurveTo(bx + 20, yy - 14 - bh * 0.85, bx + 20, yy - 14); ctx.closePath();
      paint(ctx, i % 2 ? stone : shade(stone, -0.06), {}, { width: 2 });
      ctx.beginPath(); ctx.arc(bx, yy - 16 - bh, 4, 0, TAU); ctx.fillStyle = shade(stone, -0.25); ctx.fill();
    }
  }
  const cx = (x0 + x1) / 2;
  // the great bell at the top and its finial
  ctx.beginPath(); ctx.moveTo(cx - 46, y - h); ctx.quadraticCurveTo(cx - 46, y - h - 80, cx, y - h - 94); ctx.quadraticCurveTo(cx + 46, y - h - 80, cx + 46, y - h); ctx.closePath();
  paint(ctx, stone, {}, { width: 2.4 });
  crown(ctx, cx, y - h - 92, 0.7, t, false);
}

/** A row of carved mouldings across a plinth or wall: bands of beads, rosettes and teeth. */
function mouldings(ctx, x0, x1, y0, y1, stone) {
  const rows = 4, hh = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * hh;
    ctx.beginPath(); ctx.rect(x0 + r * 4, y, x1 - x0 - r * 8, hh); paint(ctx, r % 2 ? stone : shade(stone, -0.1), {}, { width: 1.8 });
    ctx.fillStyle = rgba(INK, 0.45);
    if (r === 1) for (let x = x0 + 14; x < x1 - 10; x += 22) { ctx.beginPath(); ctx.arc(x, y + hh / 2, hh * 0.24, 0, TAU); ctx.fill(); }
    if (r === 2) for (let x = x0 + 10; x < x1 - 8; x += 12) ctx.fillRect(x, y + hh * 0.25, 5, hh * 0.5);
    if (r === 3) for (let x = x0 + 16; x < x1 - 16; x += 28) { ctx.beginPath(); ctx.moveTo(x - 7, y + hh * 0.8); ctx.lineTo(x, y + hh * 0.2); ctx.lineTo(x + 7, y + hh * 0.8); ctx.fill(); }
  }
}

/**
 * A Nagara temple standing on (x, ground), scaled by s, entrance to the left.
 * `lit` (0..1) lights its lamps and its windows; `stone` is its colour; `spire` its height in units
 * of the sanctum's width.
 */
export function nagaraTemple(fr, ctx, x, ground, s, { t = 0, lit = 1, stone = STONE, tall = 1, lamp = null } = {}) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(s, s);
  const st = stone;
  // the steps up to the door and the high plinth with its mouldings
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.rect(-500 + k * 12, -18 * (k + 1), 70, 18); paint(ctx, shade(st, -0.12), {}, { width: 1.8 }); }
  mouldings(ctx, -440, 440, -90, 0, st);
  // the sanctum's walls with their niches, and the curving spire with its clustered spires
  const sx0 = -30, sx1 = 320, wall = -320, cx = (sx0 + sx1) / 2, w = sx1 - sx0;
  ctx.beginPath(); ctx.rect(sx0, wall, w, -90 - wall); paint(ctx, st, {}, { width: 2.6 });
  for (const nx of [sx0 + 50, cx, sx1 - 50]) {
    ctx.beginPath(); ctx.moveTo(nx - 26, -110); ctx.lineTo(nx - 26, -230); ctx.quadraticCurveTo(nx, -270, nx + 26, -230); ctx.lineTo(nx + 26, -110); ctx.closePath();
    paint(ctx, shade(st, -0.45), {}, { width: 2 });
  }
  mouldings(ctx, sx0 - 6, sx1 + 6, wall - 26, wall, st);
  const H = 560 * tall;
  // the main spire, then the smaller spires clustered up its flanks in front of it: the tall inner
  // pair, then the low outer pair, each with its own little amalaka
  storeys(ctx, cx, wall - 26, w * 0.86, H, st, { arches: true, every: 30 });
  crown(ctx, cx, wall - 26 - H + 4, 1.4, t);
  for (const [dx, sw, sh, c] of [[-0.3, 0.36, 0.66, st], [0.3, 0.36, 0.66, st], [-0.44, 0.3, 0.4, shade(st, -0.05)], [0.44, 0.3, 0.4, shade(st, -0.05)]]) {
    const x = cx + dx * w, ww = sw * w, hh = sh * H;
    storeys(ctx, x, wall - 26, ww, hh, c, { arches: false, every: 24 });
    ctx.beginPath(); ctx.ellipse(x, wall - 26 - hh - 6, ww * 0.2, 7, 0, 0, TAU); paint(ctx, st, {}, { width: 1.8 });
    ctx.beginPath(); ctx.arc(x, wall - 26 - hh - 18, 6, 0, TAU); paint(ctx, '#e7b23a', {}, { width: 1.4 });
  }
  // the hall: its pillars open to the night, a carved railing, and its roof of bells
  const hx0 = -400, hx1 = -40, eave = -300;
  ctx.beginPath(); ctx.rect(hx0, eave, hx1 - hx0, -90 - eave); paint(ctx, shade(st, -0.5), {}, { width: 2.6 });
  // the inside, warm with lamplight
  ctx.fillStyle = rgba('#ffb85a', 0.35 * lit); ctx.fillRect(hx0, eave, hx1 - hx0, -90 - eave);
  for (let k = 0; k <= 5; k++) {
    const px = hx0 + 8 + k * ((hx1 - hx0 - 36) / 5);
    ctx.beginPath(); ctx.rect(px, eave + 16, 22, -90 - eave - 16); paint(ctx, st, {}, { width: 2 });
    ctx.beginPath(); ctx.rect(px - 6, eave + 6, 34, 14); paint(ctx, shade(st, -0.1), {}, { width: 1.6 });
  }
  mouldings(ctx, hx0 - 10, hx1 + 10, -150, -90, st);
  ctx.beginPath(); ctx.rect(hx0 - 20, eave - 22, hx1 - hx0 + 40, 22); paint(ctx, shade(st, -0.05), {}, { width: 2.2 });
  samvarana(ctx, hx0 - 10, hx1 + 10, eave - 22, 230, st, t);
  ctx.restore();
  // lamps along the plinth, and the glow of the shrine
  if (lit > 0) {
    for (let k = 0; k < 9; k++) {
      const lx = x + (-420 + k * 105) * s, ly = ground - 96 * s;
      if (lamp) lamp(ctx, lx, ly, s * (0.4 + 0.6 * lit), k);
      fr.emissive?.((c) => { const g = c.createRadialGradient(lx, ly, 0, lx, ly, 46 * s); g.addColorStop(0, rgba('#ffc86a', 0.6 * lit)); g.addColorStop(1, rgba('#ffc86a', 0)); c.fillStyle = g; c.fillRect(lx - 46 * s, ly - 46 * s, 92 * s, 92 * s); });
    }
  }
}

/** The Baan Stambh, the arrow pillar on Somnath's sea wall: a column with a globe and an arrow
 * pointing south over the open sea. */
export function baanStambh(ctx, x, ground, s, { stone = STONE } = {}) {
  ctx.save(); ctx.translate(x, ground); ctx.scale(s, s);
  ctx.beginPath(); ctx.rect(-26, -30, 52, 30); paint(ctx, shade(stone, -0.12), {}, { width: 2 });
  ctx.beginPath(); ctx.rect(-12, -230, 24, 200); paint(ctx, stone, {}, { width: 2.2 });
  for (const y of [-80, -150, -220]) { ctx.beginPath(); ctx.rect(-16, y, 32, 8); paint(ctx, shade(stone, -0.15), {}, { width: 1.4 }); }
  ctx.beginPath(); ctx.arc(0, -252, 22, 0, TAU); paint(ctx, '#7fa6c0', {}, { width: 2 });
  ctx.beginPath(); ctx.moveTo(-34, -286); ctx.lineTo(30, -286); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, -286); ctx.lineTo(26, -296); ctx.lineTo(26, -276); ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
  ctx.restore();
}
