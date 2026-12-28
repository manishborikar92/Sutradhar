// What lives in the sea and goes on it: fish, a turtle, the makara of the temple gateways, the wave the Ocean
// stands up out of, and a merchant's sewn ship with its square sail.
import { INK, paint, curve, line, dots } from '../rig/paint.mjs';
import { shade, rgba, TAU } from '../core/math.mjs';

/** A fish swimming to the right, s long. */
export function fish(c, s, color, t = 0, seed = 0) {
  const w = Math.sin(t * 7 + seed) * 0.12; c.save(); c.scale(s / 100, s / 100);
  curve(c, [[-34, 0], [-58, -24 + w * 90], [-52, w * 70], [-58, 24 + w * 90]], true, 0.3); paint(c, shade(color, -0.18), {}, { width: 3.4 });
  curve(c, [[-12, -18], [4, -36], [20, -16]], true, 0.4); paint(c, shade(color, -0.18), {}, { width: 3 });
  curve(c, [[48, 2], [28, -16], [0, -22], [-26, -10], [-38, 0], [-26, 11], [0, 21], [28, 16]], true, 0.4); paint(c, color, {}, { width: 3.6 });
  for (const x of [-18, -4, 10]) { c.beginPath(); c.arc(x - 12, 0, 16, -0.8, 0.8); c.strokeStyle = rgba('#fff4d8', 0.7); c.lineWidth = 3; c.stroke(); }
  c.beginPath(); c.arc(32, -4, 5, 0, TAU); paint(c, '#fff8e8', {}, { width: 2 }); c.beginPath(); c.arc(33, -4, 2, 0, TAU); c.fillStyle = INK; c.fill(); c.restore();
}

/** A turtle swimming to the right, s long. */
export function turtle(c, s, t = 0) {
  const w = Math.sin(t * 2.4); c.save(); c.scale(s / 100, s / 100);
  for (const [x, y, a, L] of [[22, 8, 0.7 + w * 0.4, 38], [-24, 9, 2.1 - w * 0.2, 24]]) { c.save(); c.translate(x, y); c.rotate(a); curve(c, [[0, -7], [L * 0.6, -9], [L, 2], [L * 0.5, 9], [0, 7]], true, 0.4); paint(c, '#6a9a5a', {}, { width: 3 }); c.restore(); }
  curve(c, [[36, -4], [50, -14], [64, -8], [62, 3], [46, 6]], true, 0.4); paint(c, '#7aa866', {}, { width: 3 }); c.beginPath(); c.arc(57, -6, 2.4, 0, TAU); c.fillStyle = INK; c.fill();
  curve(c, [[-46, 6], [-34, -16], [-4, -30], [26, -20], [42, 4], [10, 14], [-24, 14]], true, 0.35); paint(c, '#a8723e', {}, { width: 3.6 }); for (const [x, y] of [[-24, -4], [-4, -13], [16, -8], [-6, 4], [26, 3]]) { c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + Math.cos(k * TAU / 6) * 9, y + Math.sin(k * TAU / 6) * 7); c.closePath(); paint(c, '#d8a45a', {}, { width: 2 }); } c.restore();
}

/** The makara, half crocodile, half fish, its snout curled up like an elephant's trunk: the Ocean's own beast. Faces right; the head
 * and neck stand out of the water at the origin, s high. */
export function makara(c, s, t = 0, color = '#3f9a7a') {
  const jaw = 0.5 + 0.5 * Math.sin(t * 1.1); c.save(); c.scale(s / 200, s / 200);
  for (let k = 0; k < 6; k++) { const x = -92 + k * 17, y = -34 - k * 23; curve(c, [[x, y], [x - 30, y - 24], [x + 12, y - 24]], true, 0.3); paint(c, '#e0862e', {}, { width: 3.2 }); }
  curve(c, [[30, -96 + jaw * 9], [84, -92 + jaw * 16], [128, -100 + jaw * 18], [122, -80 + jaw * 18], [70, -62 + jaw * 8], [24, -64]], true, 0.35); paint(c, shade(color, -0.1), {}, { width: 3.6 });
  curve(c, [[-104, 20], [-96, -40], [-60, -110], [-14, -158], [40, -166], [92, -142], [130, -150], [150, -184], [138, -206], [120, -200], [128, -188], [118, -172], [96, -168], [150, -120], [104, -108], [40, -104], [22, -70], [44, -30], [50, 20]], true, 0.32); paint(c, color, {}, { width: 4 });
  for (let k = 0; k < 6; k++) { const x = 48 + k * 13; line(c, [[x, -108], [x + 6, -96], [x + 11, -109]], '#fff8e8', 5, {}); }
  c.beginPath(); c.arc(30, -138, 12, 0, TAU); paint(c, '#ffe08a', {}, { width: 3 }); c.beginPath(); c.arc(33, -138, 5, 0, TAU); c.fillStyle = INK; c.fill(); curve(c, [[8, -150], [28, -160], [52, -150]], false); c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
  for (let q = 0; q < 6; q++) for (let k = 0; k < 4 - (q > 3 ? 1 : 0); k++) { c.beginPath(); c.arc(-62 + k * 24 + q * 5, -4 - q * 21, 11, 0, Math.PI); c.strokeStyle = rgba('#ecffe0', 0.7); c.lineWidth = 3; c.stroke(); }
  dots(c, [[-50, -96], [-6, -146], [30, -152]], 13, 3, '#ffd87a', {}); c.restore();
}

/** One curling wave in cut paper, breaking to the right, h high, its foot on y = 0. */
export function breaker(c, h, t = 0, seed = 0, tones = ['#1f6a80', '#3a9aa0', '#8ad8c8']) {
  const b = Math.sin(t * 1.5 + seed) * 0.05; c.save(); c.scale(h / 200, h / 200); c.rotate(b);
  tones.forEach((col, k) => { const q = 1 - k * 0.2; curve(c, [[-150 * q, 10], [-116 * q, -60 * q], [-62 * q, -150 * q], [22 * q, -200 * q], [96 * q, -176 * q], [118 * q, -126 * q], [92 * q, -100 * q], [82 * q, -128 * q], [44 * q, -140 * q], [16 * q, -96 * q], [30 * q, -40 * q], [78 * q, 10]], true, 0.36); paint(c, col, {}, { width: 3.8 }); });
  for (let k = 0; k < 5; k++) { const q = 0.94 - k * 0.075; curve(c, [[-140 * q, 8], [-106 * q, -62 * q], [-54 * q, -146 * q], [22 * q, -190 * q], [84 * q, -170 * q]], false, 0.36); c.strokeStyle = rgba('#e4fff0', 0.5); c.lineWidth = 3; c.stroke(); }
  for (let k = 0; k < 9; k++) { const a = -2.2 + k * 0.38, x = 50 + Math.cos(a) * 68, y = -138 + Math.sin(a) * 60; c.beginPath(); c.arc(x, y, 11 - (k % 3) * 2, 0, TAU); paint(c, '#f4fff4', {}, { width: 2.4 }); } c.restore();
}

/** A merchant's ship, sewn planks and one square sail, sailing to the right. Its waterline is y = 0; w: its length. */
export function ship(c, w, t = 0, { sail = '#f0dcb0', mark = '#b8322a' } = {}) {
  const b = Math.sin(t * 2.1) * 5; c.save(); c.scale(w / 400, w / 400);
  line(c, [[10, -60], [6, -400]], INK, 17, {}); line(c, [[10, -60], [6, -400]], '#9a6a38', 11, {}); for (const x of [-176, 178]) line(c, [[6, -392], [x, -84]], rgba(INK, 0.8), 3, {});
  curve(c, [[-104, -366], [120, -372], [150 + b, -240], [128, -118], [-96, -112], [-70 + b, -240]], true, 0.22); paint(c, sail, {}, { width: 4.4 }); for (const y of [-316, -256, -196, -150]) { c.beginPath(); c.moveTo(-88, y); c.quadraticCurveTo(20 + b, y + 14, 138, y); c.strokeStyle = 'rgba(120,80,40,0.35)'; c.lineWidth = 3; c.stroke(); }
  c.beginPath(); c.arc(26 + b, -244, 42, 0, TAU); paint(c, mark, {}, { width: 3 }); c.beginPath(); c.arc(26 + b, -244, 20, 0, TAU); paint(c, sail, {}, { width: 2.6 });
  line(c, [[-116, -370], [130, -376]], INK, 15, {}); line(c, [[-116, -370], [130, -376]], '#b07a40', 9, {});
  for (const [x, col] of [[-108, '#c98a3a'], [-70, '#8a4a5a'], [64, '#4a7a6a'], [98, '#c98a3a']]) { c.beginPath(); c.roundRect(x, -104, 34, 44, 8); paint(c, col, {}, { width: 3 }); }
  curve(c, [[-214, -112], [-150, -66], [0, -52], [150, -68], [222, -128], [188, -20], [130, 26], [-120, 26], [-182, -14]], true, 0.24); paint(c, '#8a5230', {}, { width: 4.6 }); for (const y of [-34, -10, 12]) { c.beginPath(); c.moveTo(-178 + y, y); c.quadraticCurveTo(0, y + 16, 178 - y, y - 4); c.strokeStyle = 'rgba(40,20,10,0.55)'; c.lineWidth = 3; c.stroke(); }
  for (let k = 0; k < 15; k++) line(c, [[-160 + k * 23, -26], [-152 + k * 23, -17]], '#e8c88a', 3, {}); c.beginPath(); c.arc(176, -62, 11, 0, TAU); paint(c, '#fff4d8', {}, { width: 3 }); c.beginPath(); c.arc(179, -62, 4.4, 0, TAU); c.fillStyle = INK; c.fill(); c.restore();
}
