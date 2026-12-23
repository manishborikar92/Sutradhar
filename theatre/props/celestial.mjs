// The moon as a hanging stage prop that waxes and wanes, the stars as cut-out paper stars, and
// the small devices the narration leans on: a hanging palm-leaf book, a hanging lantern holding
// a shrine, a ring of stars. Every piece is a painted cut-out, lit from inside where it glows.
import { INK, paint, dots, poly, curve } from '../rig/paint.mjs';
import { rgba, shade, TAU, prng, drift } from '../core/math.mjs';
import { W, H } from '../core/frame.mjs';
import { glowDisc } from './sky.mjs';

const SILVER = '#f1ead6';
const SHADE = '#2b3350';

/**
 * A moon disc at its phase: 0 new, 0.5 full, 1 new again (waxing on the right half of the cycle,
 * as it is seen in India: the lit side grows from the right). `glow` adds the bloom.
 */
export function moonPhase(fr, ctx, x, y, r, phase, { glow = 1, ring = true, face = false, opts = {} } = {}) {
  const p = ((phase % 1) + 1) % 1;
  const lit = 1 - Math.abs(1 - 2 * p); // 0 new .. 1 full
  fr.appear(ctx, 'chandra', x, y, r, { alpha: ctx.globalAlpha }); // in every Puranic telling the moon is Chandra
  ctx.save();
  ctx.translate(x, y);
  if (glow > 0) glowDisc(fr, ctx, 0, 0, r * (1.4 + 0.6 * lit), '#eaf2ff', 0.3 * glow * (0.25 + 0.75 * lit));
  // the dark disc
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
  paint(ctx, SHADE, opts, { width: 3 });
  // the lit part: a half disc and an ellipse that adds or takes away
  const waxing = p < 0.5;
  const k = Math.cos(lit * Math.PI); // 1 new .. -1 full
  ctx.beginPath();
  const side = waxing ? 1 : -1;
  ctx.arc(0, 0, r - 1.5, -Math.PI / 2, Math.PI / 2, side < 0);
  ctx.ellipse(0, 0, Math.abs(k) * (r - 1.5), r - 1.5, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === (side > 0));
  ctx.closePath();
  ctx.fillStyle = SILVER;
  ctx.fill();
  if (glow > 0) moonGlow(fr, 0, 0, r - 1.5, p, 0.45 * glow);
  if (ring && !opts.mono) {
    const pts = [];
    for (let i = 0; i <= 48; i++) pts.push([Math.cos((i / 48) * TAU) * r * 0.9, Math.sin((i / 48) * TAU) * r * 0.9]);
    dots(ctx, pts, r * 0.12, Math.max(1.4, r * 0.022), rgba('#c9b98e', 0.8), opts);
  }
  if (face && !opts.mono) {
    // a hare on the moon, the mark the Mahabharata names: two ears and a body in pale grey
    ctx.save();
    ctx.globalAlpha = 0.28 * lit;
    ctx.fillStyle = '#8a8fa8';
    ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.18, r * 0.3, r * 0.2, -0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-r * 0.12, -r * 0.18, r * 0.07, r * 0.26, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-r * 0.02, -r * 0.22, r * 0.07, r * 0.26, -0.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.restore();
}

/** The lit part only, for the glow layer (moonPhase draws the body). */
export function moonGlow(fr, x, y, r, phase, alpha = 0.8) {
  const p = ((phase % 1) + 1) % 1;
  const lit = 1 - Math.abs(1 - 2 * p);
  const waxing = p < 0.5;
  const k = Math.cos(lit * Math.PI);
  const side = waxing ? 1 : -1;
  fr.emissive((c) => {
    c.save();
    c.translate(x, y);
    c.globalAlpha *= alpha;
    c.beginPath();
    c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, side < 0);
    c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === (side > 0));
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
    c.restore();
  });
}

/** A paper star that can be lit (0..1): dark gold when unlit, a white-gold glow when lit. */
export function paperStar(fr, ctx, x, y, r, lit = 1, { color = '#e7b844', opts = {} } = {}) {
  ctx.save();
  ctx.translate(x, y);
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * TAU;
    const rr = k % 2 ? r * 0.45 : r;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  poly(ctx, pts);
  paint(ctx, lit > 0.05 ? mixHex('#6b5a3a', color, lit) : '#5a4a32', opts, { width: Math.max(1.4, r * 0.12) });
  if (lit > 0.05) glowDisc(fr, ctx, 0, 0, r * 3.2, '#ffe9a8', 0.55 * lit);
  ctx.restore();
}

function mixHex(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
}

/** A palm-leaf book (pothi) on a thread: leaves tied between two boards, its title glowing. */
export function pothi(fr, ctx, w, title, t, { glow = 1, open = 0, leaves = 5, fan = 0.04, pivot = null, opts = {} } = {}) {
  const h = w * 0.26, mid = (leaves - 1) / 2;
  ctx.save();
  // the leaves, fanned a little when open
  for (let k = 0; k < leaves; k++) {
    ctx.save();
    if (pivot == null) ctx.rotate((k - mid) * fan * open);
    else { ctx.translate(pivot * w, 0); ctx.rotate((k - leaves + 1) * fan * open); ctx.translate(-pivot * w, 0); } // fanned like a hand fan about its string
    ctx.translate(0, (k - mid) * 2);
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.4);
    paint(ctx, k % 2 ? '#e8d3a0' : '#dcc58e', opts, { width: 2.2 });
    ctx.restore();
  }
  // the boards
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.roundRect(-w / 2 - 6, s * (h / 2 + 4) - 6, w + 12, 12, 6);
    paint(ctx, '#8a4a22', opts, { width: 2.4 });
  }
  // the string through the leaves
  for (const sx of [-0.28, 0.28]) { ctx.beginPath(); ctx.arc(sx * w, 0, 5, 0, TAU); paint(ctx, '#c8452e', opts, { width: 1.6 }); }
  if (!opts.mono && title) {
    ctx.font = `600 ${Math.round(h * 0.42)}px "Tiro Devanagari Hindi"`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5a2a10';
    ctx.fillText(title, 0, 2);
    if (glow > 0) fr.emissive((c) => { c.save(); c.globalAlpha *= 0.7 * glow; c.font = ctx.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd27a'; c.fillText(title, 0, 2); c.restore(); });
  }
  ctx.restore();
}

/** A hanging temple lantern holding a small shrine (a linga), lit from inside by `lit`. */
export function shrineLantern(fr, ctx, s, t, seed, lit = 1, { opts = {} } = {}) {
  ctx.save();
  ctx.scale(s, s);
  // the cap and the bell-shaped body
  poly(ctx, [[-34, -70], [0, -104], [34, -70]]);
  paint(ctx, '#8a5a22', opts, { width: 2.6 });
  ctx.beginPath();
  ctx.moveTo(-46, -66); ctx.bezierCurveTo(-60, -10, -52, 40, -34, 62); ctx.lineTo(34, 62); ctx.bezierCurveTo(52, 40, 60, -10, 46, -66); ctx.closePath();
  const inner = lit > 0.05 ? '#3a2416' : '#24180f';
  paint(ctx, inner, opts, { width: 3 });
  if (!opts.mono) {
    // the dotted rim of a cut-out lantern
    const rim = [];
    for (let k = 0; k <= 26; k++) { const a = Math.PI + (k / 26) * Math.PI; rim.push([Math.cos(a) * 40, -20 + Math.sin(a) * 44]); }
    dots(ctx, rim, 9, 2.2, lit > 0.05 ? '#ffe2a0' : '#7a6040', opts);
    // the linga inside
    ctx.beginPath(); ctx.ellipse(0, 40, 26, 7, 0, 0, TAU); paint(ctx, '#2a2a30', opts, { width: 2 });
    ctx.beginPath(); ctx.roundRect(-12, 0, 24, 40, [12, 12, 2, 2]); paint(ctx, '#3a3a44', opts, { width: 2 });
    for (const y of [10, 15, 20]) { ctx.beginPath(); ctx.moveTo(-10, y); ctx.lineTo(10, y); ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 1.8; ctx.stroke(); }
  }
  // the base and the flame under it
  ctx.beginPath(); ctx.roundRect(-38, 60, 76, 14, 6); paint(ctx, '#a8731c', opts, { width: 2.4 });
  ctx.restore();
  if (lit > 0.05) glowDisc(fr, ctx, 0, 10 * s, 130 * s, '#ffc86a', 0.65 * lit);
}

/** Specks of starlight: tiny glints scattered over the sky, twinkling. */
export function starfield(fr, ctx, t, seed, { n = 120, x0 = 0, x1 = W, y0 = 0, y1 = Math.round(H * 0.573), alpha = 1 } = {}) {
  const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = 0.8 + r() * 2.2, ph = r() * TAU;
    const a = alpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + r() * 1.4) + ph)));
    ctx.fillStyle = rgba('#fff4dc', a * 0.9);
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    if (s > 2) glowDisc(fr, ctx, x, y, s * 5, '#fff4dc', a * 0.5);
  }
}

export { drift, shade };
