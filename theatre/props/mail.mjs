// Golden mail: rows of small plates laid like petals, a sun boss at the breast. Karna was born in such mail, so it is
// drawn on the body it grew with (the rig, for an identity with `mail`) and by itself once it has been cut away.
import { INK, paint, curve, topLight } from '../rig/paint.mjs';
import { clamp, rgba, shade, prng, TAU } from '../core/math.mjs';
import { glowDisc } from './sky.mjs';

const DARK = '#8a5c14', LIT = '#fff0b0';
/** How far across the breast a point is on the way the mail comes off: 0 at the far shoulder .. 1 at the near hip. */
const across = (x, y) => clamp((x * 0.62 + y * 0.78 + 170) / 212);

/** One plate, a rounded petal hanging from (x, y). */
function petal(c, x, y, w, h, color) {
  c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x - w * 0.56, y + h * 0.7, x, y + h); c.quadraticCurveTo(x + w * 0.56, y + h * 0.7, x + w / 2, y); c.closePath();
  c.fillStyle = color; c.fill(); c.strokeStyle = rgba(INK, 0.72); c.lineWidth = 1.25; c.stroke();
  c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x, y + h * 0.62); c.strokeStyle = rgba(LIT, 0.55); c.lineWidth = 1.1; c.stroke();
}

/** The sun at the breast: a boss in a ring of short rays. */
function boss(c, x, y, r, color) {
  c.save(); c.translate(x, y);
  c.beginPath(); for (let k = 0; k < 32; k++) { const a = k / 32 * TAU, q = r * (k % 2 ? 1.42 : 1.02); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); paint(c, shade(color, 0.18), {}, { width: 1.8 });
  c.beginPath(); c.arc(0, 0, r, 0, TAU); paint(c, color, {}, { width: 1.8, grad: topLight(c, color, -r, r, 0.3) });
  c.beginPath(); c.arc(0, 0, r * 0.56, 0, TAU); paint(c, '#c8402c', {}, { width: 1.5 });
  c.beginPath(); c.arc(-r * 0.16, -r * 0.18, r * 0.16, 0, TAU); c.fillStyle = 'rgba(255,240,200,0.8)'; c.fill(); c.restore();
}

/** The plates over a breast, in the rig's torso frame. shape(): traces the breast; left: how much of the mail is
 * still on it, 1 whole .. 0 none, going plate by plate from the far shoulder. */
export function mailOver(c, shape, left, color, opts = {}) {
  if (left <= 0) return;
  const gone = 1 - left;
  if (opts.mono) { if (left > 0.5) { shape(); c.fillStyle = opts.mono; c.fill(); } return; }
  c.save(); shape(); c.clip();
  const rows = []; for (let y = -166, k = 0; y < 8; y += 13.5, k++) for (let x = -78 + (k % 2) * 8.5; x < 82; x += 17) rows.push([x, y, across(x, y)]);
  const kept = rows.filter(([, , u]) => u >= gone - 1e-6);
  c.save(); c.beginPath(); for (const [x, y] of kept) c.rect(x - 9, y - 1, 18, 17); c.clip(); shape(); c.fillStyle = topLight(c, color, -160, 0, 0.2); c.fill(); c.restore(); // the ground the plates lie on
  for (const [x, y, u] of kept.reverse()) petal(c, x, y, 17.6, 19, shade(color, 0.16 - 0.3 * Math.abs(u - 0.42)));
  if (gone < 0.5) { curve(c, [[-40, -150], [-22, -134], [2, -126], [26, -131], [50, -151]], false, 0.4); c.strokeStyle = INK; c.lineWidth = 11; c.stroke(); c.strokeStyle = shade(color, 0.2); c.lineWidth = 7.4; c.stroke(); }
  if (gone < 0.52) boss(c, 2, -92, 16, color);
  if (gone > 0) for (const [x, y, u] of kept) if (u < gone + 0.085) { petal(c, x, y, 17.6, 19, u < gone + 0.045 ? '#fffbe4' : '#ffe48a'); } // the torn edge, white hot
  c.restore();
}

/** The near and far shoulder's plates, over the top of an arm (the arm's own frame). */
export function shoulder(c, w, color, opts = {}) {
  if (opts.mono) return;
  for (const [y, n, h] of [[24, 3, 17], [12, 3, 17], [-4, 3, 19]]) for (let k = 0; k < n; k++) petal(c, (k - (n - 1) / 2) * w * 0.36, y - 6, w * 0.42, h, shade(color, 0.12 - k * 0.07));
  c.beginPath(); c.ellipse(0, -6, w * 0.6, 9, 0, Math.PI, 0); c.closePath(); paint(c, shade(color, 0.14), {}, { width: 1.8 });
}

/** The great ring worn in the ear with it: a sun with its rays, (x, y) its middle. */
export function kundala(c, x, y, r, color, opts = {}) {
  c.save(); c.translate(x, y); c.beginPath(); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, q = r * (k % 2 ? 1.34 : 1); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); paint(c, color, opts, { width: 1.8 });
  if (!opts.mono) { c.beginPath(); c.arc(0, 0, r * 0.66, 0, TAU); paint(c, shade(color, 0.3), {}, { width: 1.3 }); c.beginPath(); c.arc(0, 0, r * 0.36, 0, TAU); paint(c, '#c8402c', {}, { width: 1.2 }); }
  c.restore();
}

const PLATE = [[-62, -132], [-44, -150], [-24, -133], [2, -124], [28, -131], [48, -150], [66, -132], [60, -98], [58, -70], [50, -22], [26, -6], [2, 2], [-24, -6], [-48, -22], [-56, -70], [-60, -98]];
/**
 * The mail by itself, whole, upright round its middle at the origin; s: its size (1 as it sat on him). glow: how much
 * light it still gives. rings: the two ear-rings lying on it.
 */
export function breastplate(fr, c, s, t, { color = '#e8b53a', glow = 0.6, rings = false } = {}) {
  if (glow > 0) glowDisc(fr, c, 0, 0, 190 * s * (1 + 0.04 * Math.sin(t * 3)), '#ffd87a', 0.7 * glow);
  c.save(); c.scale(s, s); c.translate(0, 76);
  const shape = () => curve(c, PLATE, true, 0.3);
  shape(); paint(c, DARK, {}, { width: 5 }); mailOver(c, shape, 1, color); shape(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  curve(c, PLATE, true, 0.3); c.save(); c.clip(); const u = (t * 0.42) % 2 * 260 - 200, g = c.createLinearGradient(u - 46, -150, u + 46, -40); g.addColorStop(0, 'rgba(255,250,220,0)'); g.addColorStop(0.5, 'rgba(255,250,220,0.5)'); g.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = g; c.fillRect(-90, -170, 180, 190); c.restore(); // light running over it
  if (rings) for (const x of [-20, 24]) kundala(c, x, -28, 14, color);
  c.restore();
}

/** Flakes of gold let go where it is cut, falling and going out. q: seconds since the first; [x, y]: where; n a second. */
export function goldFlakes(fr, c, [x, y], q, { n = 26, w = 70, seed = 3, size = 1, fall = 210, until = 1e9 } = {}) {
  if (q < 0) return;
  const r = prng(seed);
  for (let i = 0; i < Math.min(q, until) * n; i++) {
    const a = r(), b = r(), d = r(), age = q - i / n, life = 1.1 + d * 0.8; if (age > life) continue;
    const k = 1 - age / life, X = x + ((a - 0.5) * w + Math.sin(age * (3 + b * 4) + i) * 16 + (b - 0.4) * 90 * age) * size, Y = y + ((d - 0.5) * w * 0.7 - 60 * age + fall * age * age) * size, z = (7 + b * 9) * size;
    c.save(); c.translate(X, Y); c.rotate(age * (4 + a * 5) + i); c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(age * (5 + b * 6)))); c.globalAlpha *= Math.min(1, k * 2); petal(c, 0, -z / 2, z, z * 1.1, d < 0.4 ? '#fff3c0' : '#f2c04a'); c.restore();
    if (i % 3 === 0) glowDisc(fr, c, X, Y, 34 * size, '#ffd87a', 0.5 * k);
  }
}
