// The instruments of the singers of heaven, each drawn at the origin at the size of the one who plays it (a body at scale 1).
import { INK, paint, topLight, curve, line } from '../rig/paint.mjs';
import { shade, rgba, TAU } from '../core/math.mjs';

const GOLD = '#e2b445';

/** A rudra veena along +x: a long fretted neck between two gourds. L: its length; pluck: 0..1, how far its strings are trembling. */
export function veena(c, L, t = 0, pluck = 0, opts = {}) {
  const u = L / 400, wood = '#8a4a26';
  for (const [x, r] of [[-128, 62], [122, 52]]) { c.beginPath(); c.arc(x * u, 46 * u, r * u, 0, TAU); paint(c, '#c8783a', opts, { width: 3.2, grad: opts.mono ? null : topLight(c, '#c8783a', (46 - r) * u, (46 + r) * u, 0.26) }); for (const q of [0.62, 0.3]) { c.beginPath(); c.arc(x * u, 46 * u, r * u * q, 0, TAU); c.strokeStyle = rgba('#fbe0a0', 0.7); c.lineWidth = 3 * u; c.stroke(); } }
  c.beginPath(); c.roundRect(-200 * u, -14 * u, 396 * u, 26 * u, 12 * u); paint(c, wood, opts, { width: 3.2, grad: opts.mono ? null : topLight(c, wood, -14 * u, 12 * u, 0.24) });
  for (let k = 0; k < 17; k++) line(c, [[(-150 + k * 17) * u, -24 * u], [(-150 + k * 17) * u, -12 * u]], GOLD, 4 * u, opts);
  curve(c, [[190 * u, -12 * u], [226 * u, -30 * u], [246 * u, -12 * u], [232 * u, 10 * u], [220 * u, -4 * u], [204 * u, 12 * u], [190 * u, 12 * u]], true, 0.35); paint(c, GOLD, opts, { width: 2.8 }); // a swan's head at its end
  for (const [x, m] of [[164, -1], [178, 1], [150, 1]]) { line(c, [[x * u, 0], [x * u, m * 34 * u]], INK, 8 * u, opts); line(c, [[x * u, 0], [x * u, m * 34 * u]], '#f1e9cf', 4 * u, opts); }
  for (let k = 0; k < 4; k++) { const y = (-27 + k * 4) * u; c.beginPath(); c.moveTo(-190 * u, y); for (let i = 1; i <= 12; i++) { const x = -190 + i * 30; c.lineTo(x * u, y + Math.sin(i / 12 * Math.PI) * Math.sin(t * 60 + k * 2) * 4 * u * pluck); } c.strokeStyle = rgba('#fff6dc', 0.9); c.lineWidth = 1.6 * u; c.stroke(); }
}

/** A mridanga lying along x: the barrel drum in the player's lap. hit: 0..1, how hard it has just been struck. */
export function mridanga(c, L, hit = 0, opts = {}) {
  const u = L / 200, body = () => { c.beginPath(); c.moveTo(-92 * u, -34 * u); c.bezierCurveTo(-50 * u, -66 * u, 40 * u, -66 * u, 92 * u, -26 * u); c.lineTo(92 * u, 26 * u); c.bezierCurveTo(40 * u, 66 * u, -50 * u, 66 * u, -92 * u, 34 * u); c.closePath(); };
  body(); paint(c, '#a83a28', opts, { width: 3.4, grad: opts.mono ? null : topLight(c, '#a83a28', -60 * u, 60 * u, 0.28) });
  for (let k = 0; k < 9; k++) { const y0 = (-30 + k * 7.5) * u; line(c, [[-90 * u, y0], [-20 * u, y0 * 1.7], [90 * u, (-22 + ((k + 1) % 9) * 5.6) * u]], '#f3dfae', 2.6 * u, opts); }
  for (const [x, r] of [[-92, 34], [92, 26]]) { c.beginPath(); c.ellipse(x * u, 0, (11 + 5 * hit) * u, r * u, 0, 0, TAU); paint(c, '#f1e3c0', opts, { width: 3 }); c.beginPath(); c.ellipse(x * u, 0, 5 * u, r * 0.5 * u, 0, 0, TAU); c.fillStyle = '#2a1a18'; c.fill(); }
}

/** One small brass cymbal seen half from the side, its cord down. */
export function cymbal(c, r, opts = {}) {
  line(c, [[0, 0], [3, r * 2]], '#c8322a', 3, opts); c.beginPath(); c.ellipse(0, 0, r * 0.42, r, 0, 0, TAU); paint(c, GOLD, opts, { width: 2.8 }); c.beginPath(); c.ellipse(-r * 0.1, 0, r * 0.2, r * 0.42, 0, 0, TAU); paint(c, shade(GOLD, 0.2), opts, { width: 2 });
}

/** The song itself, as it is seen here: ribbons of light with notes for flowers, streaming from (0, 0) along `path(u)`. k: how much of it there is. */
export function song(fr, c, path, t, { k = 1, color = ['#ffe0a0', '#f2a6c4', '#a8d8ff'], n = 3, wide = 60 } = {}) {
  if (k <= 0) return; c.save(); c.lineCap = 'round'; const ribbon = (d, i) => { d.beginPath(); for (let q = 0; q <= 60; q++) { const u = q / 60, [x, y] = path(u); d.lineTo(x, y + Math.sin(u * 9 - t * 2.6 + i * 2.1) * wide * Math.sin(u * Math.PI) + (i - 1) * 16); } };
  for (let i = 0; i < n; i++) { ribbon(c, i); c.strokeStyle = rgba(color[i % color.length], 0.55 * k); c.lineWidth = 9 - i * 2; c.stroke(); ribbon(c, i); c.strokeStyle = rgba('#fffaf0', 0.5 * k); c.lineWidth = 2.4; c.stroke(); }
  fr.emissive((d) => { d.lineCap = 'round'; for (let i = 0; i < n; i++) { ribbon(d, i); d.strokeStyle = rgba(color[i % color.length], 0.5 * k); d.lineWidth = 20; d.stroke(); } });
  for (let j = 0; j < 14; j++) { const u = (j / 14 + t * 0.11) % 1, [x, y] = path(u), a = Math.sin(u * Math.PI) * k, yy = y + Math.sin(u * 9 - t * 2.6 + (j % n) * 2.1) * wide * Math.sin(u * Math.PI); if (a < 0.05) continue; c.save(); c.globalAlpha *= a; c.translate(x, yy); c.rotate(t + j); for (let p = 0; p < 5; p++) { c.rotate(TAU / 5); c.beginPath(); c.ellipse(0, -10, 6, 10, 0, 0, TAU); c.fillStyle = color[j % color.length]; c.fill(); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 1.6; c.stroke(); } c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fillStyle = '#fff4c8'; c.fill(); c.restore(); }
  c.restore();
}
