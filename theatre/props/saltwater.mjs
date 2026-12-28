// Salt and the water that hides it: the lump, the clay pot whole or cut open to show what is inside, the grains nobody sees,
// and the same grains inside anything else (a person, a tree), which is what the father means.
import { canvas, W, H } from '../core/frame.mjs';
import { prng, clamp, lerp, smooth, rgba, shade, TAU } from '../core/math.mjs';
import { INK, paint, topLight, poly, curve } from '../rig/paint.mjs';
import { glowDisc, gradient } from './sky.mjs';

export const GRAIN = '#fff6d8';

/** A lump of rock salt about s across at the origin: a rough pale chunk, its broken faces catching the light. left: 1 whole .. 0 gone; it wears away and rounds off. */
export function saltLump(fr, c, s, { left = 1, glow = 0.35 } = {}) {
  if (left <= 0.02) return;
  const q = s * (0.2 + 0.8 * left), at = (x, y) => { const k = 1 - (1 - left) * 0.42 * Math.max(0, Math.hypot(x, y) - 0.42) / 0.16; return [x * q * k, y * q * k]; };
  const P = [[-0.56, 0.16], [-0.5, -0.12], [-0.3, -0.36], [-0.02, -0.4], [0.16, -0.52], [0.42, -0.3], [0.56, 0.02], [0.48, 0.3], [0.18, 0.4], [-0.16, 0.36], [-0.42, 0.4]].map((p) => at(...p));
  const face = (pts, col) => { poly(c, pts.map((p) => (typeof p === 'number' ? P[p] : at(...p)))); c.fillStyle = col; c.fill(); c.strokeStyle = rgba('#8a5a56', 0.5); c.lineWidth = 1.8; c.stroke(); };
  glowDisc(fr, c, 0, 0, s * 1.5, '#fff0d0', glow * left);
  poly(c, P); paint(c, '#f0d6cf', {}, { width: 3.6 });
  c.save(); poly(c, P); c.clip();
  face([1, 2, 3, [-0.06, -0.12], [-0.34, -0.02]], '#fffaf4'); face([3, 4, 5, [0.24, -0.1], [-0.06, -0.12]], '#fdeee6'); face([5, 6, [0.34, 0.12], [0.24, -0.1]], '#e6bdb6'); face([6, 7, 8, [0.1, 0.16], [0.34, 0.12]], '#d8a49e');
  face([[-0.34, -0.02], [-0.06, -0.12], [0.24, -0.1], [0.34, 0.12], [0.1, 0.16], [-0.2, 0.14]], '#f8e2da'); face([0, 1, [-0.34, -0.02], [-0.2, 0.14], 10], '#ecc9c1');
  for (const [x, y, l] of [[-0.28, -0.2, 0.2], [0.04, -0.3, 0.14], [0.04, 0.02, 0.22], [-0.12, 0.24, 0.16]]) { c.beginPath(); c.moveTo(...at(x, y)); c.lineTo(...at(x + l, y - l * 0.3)); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = q * 0.02 + 1; c.stroke(); }
  c.restore(); poly(c, P); c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
}

/** The inside of the pot at s 1: where its water stands and lies, and how wide it is at a height. */
export const POT = { top: -396, brim: -330, foot: -26, half: (y) => 176 * Math.sqrt(Math.max(0, 1 - ((y + 178) / 172) ** 2)) + 4 };
const BODY = [[-96, 0], [-176, -70], [-206, -180], [-178, -286], [-104, -346], [-92, -384], [-116, -412]];
const outer = (c) => { c.beginPath(); c.moveTo(...BODY[0]); c.bezierCurveTo(-150, -14, -206, -100, -206, -180); c.bezierCurveTo(-206, -262, -170, -326, -104, -346); c.quadraticCurveTo(-88, -372, -122, -412); c.lineTo(122, -412); c.quadraticCurveTo(88, -372, 104, -346); c.bezierCurveTo(170, -326, 206, -262, 206, -180); c.bezierCurveTo(206, -100, 150, -14, 96, 0); c.closePath(); };
const inner = (c) => { c.beginPath(); c.moveTo(-84, -18); c.bezierCurveTo(-134, -28, -180, -100, -180, -180); c.bezierCurveTo(-180, -248, -148, -306, -80, -330); c.quadraticCurveTo(-66, -368, -88, -400); c.lineTo(88, -400); c.quadraticCurveTo(66, -368, 80, -330); c.bezierCurveTo(148, -306, 180, -248, 180, -180); c.bezierCurveTo(180, -100, 134, -28, 84, -18); c.closePath(); };

/** Grains scattered evenly through the water, each always at its own place: [x, y, size, phase]. */
const GRAINS = (() => { const r = prng(613), out = []; while (out.length < 230) { const y = lerp(POT.brim + 8, POT.foot, r()), x = (r() * 2 - 1) * 176, z = r(); if (Math.abs(x) < POT.half(y) - 14) out.push([x, y, 2.2 + z * 3.4, r() * TAU]); } return out; })();

/**
 * A clay water pot standing on the origin, about 410 wide and 410 high at s 1.
 * cut: draw it cut open. seen(y): 0..1, how plainly the grains at that depth are seen (y from POT.brim, the top, to POT.foot).
 * from: [x, y, k], the grains still gathered at a lump there (k 1) or spread through the water (k 0). settle: 0..1, the grains lying at the bottom.
 * inside(c): drawn in the water, before its shine. water: its colours, from the top down.
 */
export function waterPot(fr, c, s, t, { cut = false, seen = null, from = null, settle = 0, inside = null, water = ['#bfe4e6', '#5fa8b8', '#23566e'], clay = '#b5613a', lit = 0.3 } = {}) {
  c.save(); c.scale(s, s);
  outer(c); paint(c, clay, {}, { width: 4.4 / s ** 0.5, grad: topLight(c, clay, -412, 0, 0.2) });
  if (!cut) {
    c.save(); outer(c); c.clip();
    const g = c.createLinearGradient(-206, 0, 206, 0); g.addColorStop(0, 'rgba(30,8,10,0.42)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(255,220,170,0.3)'); g.addColorStop(1, 'rgba(40,10,10,0.12)'); c.fillStyle = g; c.fillRect(-210, -420, 420, 424);
    for (const y of [-300, -278]) { c.beginPath(); c.ellipse(0, y - 26, 196, 40, 0, 0.1, Math.PI - 0.1); c.strokeStyle = '#f0d9b0'; c.lineWidth = 5; c.stroke(); }
    for (let k = -5; k <= 5; k++) { const x = k * 36, y = -232 + (1 - (k / 5.6) ** 2) * 26; c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x, y + 26); c.lineTo(x + 14, y); c.strokeStyle = '#f0d9b0'; c.lineWidth = 4.4; c.stroke(); }
    c.restore();
    c.beginPath(); c.ellipse(0, -408, 118, 19, 0, 0, TAU); paint(c, shade(clay, 0.08), {}, { width: 4 }); c.beginPath(); c.ellipse(0, -407, 90, 12, 0, 0, TAU); paint(c, '#5fa8b8', {}, { width: 3 }); c.beginPath(); c.ellipse(-20, -409, 40, 4, 0, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
    c.restore(); return;
  }
  inner(c); paint(c, '#2c1a1c', {}, { width: 3.6 });
  c.save(); inner(c); c.clip();
  const top = (x) => POT.brim + Math.sin(x / 38 + t * 1.8) * 3 + Math.sin(x / 17 - t * 1.3) * 1.4;
  c.beginPath(); c.moveTo(-200, 10); for (let x = -200; x <= 200; x += 10) c.lineTo(x, top(x)); c.lineTo(200, 10); c.closePath();
  c.fillStyle = gradient(c, 0, POT.brim, 0, POT.foot, [[0, water[0]], [0.42, water[1]], [1, water[2]]]); c.fill();
  for (let k = 0; k < 7; k++) { const y = lerp(POT.brim + 26, POT.foot - 10, k / 6), x = Math.sin(t * 0.5 + k * 2.2) * 60; c.beginPath(); c.moveTo(x - 60, y); c.quadraticCurveTo(x, y - 9, x + 60, y); c.strokeStyle = 'rgba(255,255,255,0.13)'; c.lineWidth = 4; c.stroke(); }
  inside?.(c);
  if (seen) for (const [gx, gy, z, ph] of GRAINS) {
    const k = clamp(seen(gy)); if (k <= 0.02) continue;
    let x = gx + Math.sin(t * 0.7 + ph) * 6, y = gy + Math.cos(t * 0.6 + ph * 2) * 5;
    if (from) { const q = smooth(clamp(from[2])); x = lerp(x, from[0] + Math.cos(ph) * 26, q); y = lerp(y, from[1] + Math.sin(ph * 3) * 20, q); }
    if (settle > 0) { const q = smooth(clamp(settle * 1.5 - (gy - POT.foot) / (POT.brim - POT.foot) * 0.5)); x = lerp(x, gx * 0.44, q); y = lerp(y, POT.foot - 1 - (z - 2) * 3, q); }
    const tw = 0.72 + 0.28 * Math.sin(t * 3 + ph * 5); c.beginPath(); c.arc(x, y, z, 0, TAU); c.fillStyle = rgba(GRAIN, k * tw); c.fill();
    fr.emissive((l) => { l.beginPath(); l.arc(x, y, z * 2.1, 0, TAU); l.fillStyle = rgba('#ffe6a8', 0.6 * k * tw); l.fill(); });
  }
  c.beginPath(); for (let x = -200; x <= 200; x += 10) c.lineTo(x, top(x)); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 5; c.stroke();
  c.beginPath(); c.moveTo(-150, -236); c.quadraticCurveTo(-176, -170, -146, -92); c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 9; c.lineCap = 'round'; c.stroke();
  c.restore(); c.restore();
  if (lit > 0) glowDisc(fr, c, 0, -190 * s, 330 * s, '#bfe8ff', lit);
}

/** A cup folded from a leaf, held at the origin, water in it. */
export function leafCup(c, s, full = 1) {
  c.save(); c.scale(s, s); curve(c, [[-46, -20], [-34, 18], [0, 30], [34, 18], [48, -22], [0, -12]], true, 0.4); paint(c, '#5f8f4a', {}, { width: 3 });
  c.beginPath(); c.ellipse(0, -19, 45, 10, 0, 0, TAU); paint(c, '#3f6c3a', {}, { width: 2.6 }); if (full > 0) { c.beginPath(); c.ellipse(0, -18, 36 * full, 6.4, 0, 0, TAU); c.fillStyle = '#a8dce4'; c.fill(); }
  for (const x of [-22, 0, 22]) { c.beginPath(); c.moveTo(x, -8); c.quadraticCurveTo(x * 0.7, 10, x * 0.3, 26); c.strokeStyle = 'rgba(240,250,210,0.45)'; c.lineWidth = 2; c.stroke(); }
  c.restore();
}

/**
 * The grains inside whatever `draw(c)` draws (a rig, a tree, a hill): as `amt` rises it is drawn again in the blue of `body`, and the
 * grains shine in it, brightest where [x, y, r] of `heart` is. veil: 1 the shape alone .. 0 as it was drawn, so its own lines can show.
 */
export function within(fr, draw, t, { amt = 1, seed = 7, n = 900, size = 1, heart = null, body = '#14284e', veil = 1 } = {}) {
  if (amt <= 0.01) return;
  const c = fr.ctx, m = c.getTransform(), off = canvas(W, H), o = off.getContext('2d'); o.setTransform(m); draw(o); o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-atop';
  o.globalAlpha = veil; o.fillStyle = body; o.fillRect(0, 0, W, H); o.globalAlpha = 1; const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * W + Math.sin(t * 0.5 + i) * 9, y = (((r() * H - t * (8 + r() * 14)) % H) + H) % H, z = (1.6 + r() ** 3 * 5) * size, tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + r()) + i));
    o.beginPath(); o.arc(x, y, z, 0, TAU); o.fillStyle = rgba(GRAIN, tw); o.fill();
  }
  if (heart) { const p = [m.a * heart[0] + m.c * heart[1] + m.e, m.b * heart[0] + m.d * heart[1] + m.f], R = heart[2] * Math.hypot(m.a, m.b), g = o.createRadialGradient(...p, 0, ...p, R); g.addColorStop(0, 'rgba(255,240,196,0.95)'); g.addColorStop(0.4, 'rgba(255,206,120,0.5)'); g.addColorStop(1, 'rgba(255,190,90,0)'); o.fillStyle = g; o.fillRect(0, 0, W, H); }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= amt; c.drawImage(off, 0, 0);
  fr.emissive((l) => { l.globalAlpha *= 0.55; l.drawImage(off, 0, 0); }); c.restore();
}

/** Grains loose in the air of the whole picture, drifting. */
export function grainsAbout(fr, t, { amt = 1, n = 160, seed = 4, y0 = 0, y1 = H, rise = 16, size = 1 } = {}) {
  const c = fr.ctx, r = prng(seed); if (amt <= 0) return;
  for (let i = 0; i < n; i++) { const x = r() * W + Math.sin(t * 0.6 + i) * 14, q = r() * (y1 - y0), v = rise * (0.5 + r()), y = y0 + (((q - t * v) % (y1 - y0)) + (y1 - y0)) % (y1 - y0), z = (1.6 + r() ** 2 * 4.4) * size, k = amt * (0.35 + 0.65 * Math.abs(Math.sin(t * (0.7 + r()) + i))); c.beginPath(); c.arc(x, y, z, 0, TAU); c.fillStyle = rgba(GRAIN, k); c.fill(); fr.emissive((l) => { l.beginPath(); l.arc(x, y, z * 2.4, 0, TAU); l.fillStyle = rgba('#ffdf98', 0.5 * k); l.fill(); }); }
}
