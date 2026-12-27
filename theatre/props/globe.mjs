// The earth as a ball that turns, its lands where they are, so something can be spread over them; and a slice of ground with a
// measured layer lying on it.
import { INK, paint, topLight } from '../rig/paint.mjs';
import { prng, clamp, lerp, rgba, shade, TAU } from '../core/math.mjs';
import { glowDisc, gradient } from './sky.mjs';
import { nagaraTemple } from './temple.mjs';

// the lands, as [longitude, latitude] round their coasts, simplified by hand
const LANDS = [
  [[-17, 15], [-16, 24], [-9, 32], [-5, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 12], [42, -2], [40, -15], [35, -24], [28, -33], [18, -34], [12, -18], [9, 0], [5, 5], [-8, 5]],
  [[-9, 37], [-9, 43], [-1, 46], [-4, 48], [8, 54], [10, 58], [5, 60], [14, 67], [26, 71], [42, 67], [60, 69], [75, 73], [105, 77], [140, 73], [178, 69], [178, 64], [162, 59], [156, 52], [142, 58], [136, 54], [140, 48], [130, 42], [129, 36], [126, 35], [122, 39], [119, 36], [122, 30], [117, 23], [108, 21], [109, 12], [105, 9], [100, 13], [103, 2], [98, 9], [97, 17], [91, 22], [86, 20], [80, 14], [78, 8], [74, 14], [72, 21], [66, 25], [57, 26], [51, 29], [56, 25], [59, 22], [52, 16], [43, 13], [39, 21], [35, 29], [36, 36], [27, 37], [23, 37], [19, 41], [13, 45], [17, 40], [12, 42], [8, 44], [3, 42], [-1, 37]],
  [[114, -22], [122, -17], [130, -12], [137, -12], [141, -17], [143, -11], [150, -23], [153, -29], [148, -38], [140, -38], [131, -32], [116, -35]],
  [[-168, 66], [-140, 70], [-95, 72], [-80, 68], [-62, 58], [-56, 52], [-66, 45], [-76, 36], [-81, 26], [-90, 30], [-97, 26], [-95, 18], [-87, 21], [-83, 10], [-78, 8], [-92, 15], [-105, 21], [-115, 31], [-124, 40], [-124, 49], [-140, 59], [-160, 57]],
  [[-78, 8], [-62, 11], [-50, 1], [-35, -6], [-39, -18], [-48, -27], [-58, -37], [-66, -46], [-70, -54], [-75, -48], [-71, -30], [-71, -18], [-81, -5]],
  [[-52, 60], [-42, 60], [-20, 70], [-18, 80], [-45, 83], [-70, 78], [-54, 69]],
  [[44, -25], [47, -25], [50, -15], [44, -17]], [[80, 9], [82, 7], [80, 6]], [[131, 31], [141, 36], [142, 43], [138, 37]], [[95, 5], [106, -6], [104, -2]], [[109, 1], [117, 6], [116, -4]], [[131, -1], [141, -3], [150, -10], [138, -8]], [[-5, 50], [1, 52], [-3, 58], [-6, 56]],
  Array.from({ length: 24 }, (_, k) => [-180 + k * 15, -70 + 4 * Math.sin(k * 1.7)]),
];

/** The earth, r across from its middle at the origin. lon: the longitude that faces us; lat: how far it is tipped. white: 0..1, how much of the land is covered. */
export function globe(fr, c, r, { lon = 78, lat = 16, white = 0 } = {}) {
  const f = lat * Math.PI / 180, project = ([a, b]) => { const l = (a - lon) * Math.PI / 180, p = b * Math.PI / 180, x = Math.cos(p) * Math.sin(l), y = Math.sin(p), z = Math.cos(p) * Math.cos(l); return [x, -(y * Math.cos(f) - z * Math.sin(f)), y * Math.sin(f) + z * Math.cos(f)]; };
  glowDisc(fr, c, 0, 0, r * 1.5, '#8fd0ff', 0.5);
  c.beginPath(); c.arc(0, 0, r, 0, TAU); paint(c, '#2f7fa4', {}, { width: 6, grad: gradient(c, 0, -r, 0, r, [[0, '#6fc0d0'], [0.5, '#2f7fa4'], [1, '#123a60']]) });
  c.save(); c.beginPath(); c.arc(0, 0, r - 2, 0, TAU); c.clip();
  for (let k = -5; k <= 5; k++) { c.beginPath(); for (let a = -90; a <= 90; a += 6) { const [x, y, z] = project([lon + a, k * 15 + 7]); if (z > 0) c.lineTo(x * r, y * r); } c.strokeStyle = 'rgba(255,255,255,0.1)'; c.lineWidth = 3; c.stroke(); }
  for (const [i, L] of LANDS.entries()) {
    const fine = L.flatMap((p, k) => { const q = L[(k + 1) % L.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)); return Math.abs(q[0] - p[0]) > 180 ? [p] : Array.from({ length: n }, (_, j) => [lerp(p[0], q[0], j / n), lerp(p[1], q[1], j / n)]); }).map(project);
    if (!fine.some((p) => p[2] > 0)) continue;
    const coast = () => { c.beginPath(); for (const [x, y, z] of fine) { const d = z > 0 ? 1 : 1 / Math.max(1e-6, Math.hypot(x, y)); c.lineTo(x * r * d, y * r * d); } if (i === LANDS.length - 1) { c.lineTo(r, r * 1.2); c.lineTo(-r, r * 1.2); } c.closePath(); };
    const ice = i === LANDS.length - 1 || i === 5, land = ice ? '#dfe8ea' : ['#c8a45a', '#7a9a54', '#c88a4a', '#6a9458', '#5a9450'][i] ?? '#7a9a54';
    coast(); c.fillStyle = land; c.fill();
    if (white > 0) { c.save(); c.clip(); const R = prng(i + 3); c.fillStyle = '#fffaf0'; if (white >= 1) c.fillRect(-r, -r, 2 * r, 2 * r); else for (let k = 0; k < 420; k++) { const x = (R() * 2 - 1) * r, y = (R() * 2 - 1) * r, q = clamp(white * 1.6 - R() * 0.6); if (q > 0) { c.beginPath(); c.arc(x, y, q * r * 0.13, 0, TAU); c.fill(); } } c.restore(); }
    coast(); c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
  }
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,10,34,0.62)'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
  if (white > 0) glowDisc(fr, c, 0, 0, r * 0.9, '#fff4dc', 0.25 * white);
}

/** A town to scale on the ground line at y, `px` pixels to a foot: huts of 15, trees of 50, a temple of 200 and towers of flats up to 450 feet. */
export function townToScale(c, y, px) {
  const MUTE = { emissive() {}, appear() {} }, r = prng(9), ink = () => { c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); };
  for (const [x, w, ft, col] of [[96, 118, 320, '#c89a7a'], [980, 126, 400, '#8aa0a8'], [250, 104, 450, '#d8b48a'], [838, 110, 260, '#b88a80']]) {
    c.beginPath(); c.rect(x - w / 2, y - ft * px, w, ft * px); c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, shade(col, -0.18)], [1, shade(col, 0.1)]]); c.fill(); ink();
    for (let f = 14; f < ft - 8; f += 14) for (let k = 0; k < 4; k++) { c.fillStyle = r() < 0.3 ? '#ffe2a0' : '#4a5a70'; c.fillRect(x - w / 2 + 10 + k * (w - 16) / 4, y - (f + 7) * px, (w - 40) / 4, 6.4 * px); }
  }
  nagaraTemple(MUTE, c, 545, y + 4, 200 * px / 560, { stone: '#d8925a', lit: 0.7 });
  for (let k = 0; k < 13; k++) { const x = 40 + k * 84, h = (34 + r() * 22) * px; c.beginPath(); c.rect(x - 3, y - h * 0.5, 6, h * 0.5); c.fillStyle = '#5a3a26'; c.fill(); c.beginPath(); c.ellipse(x, y - h * 0.68, h * 0.3, h * 0.36, 0, 0, TAU); c.fillStyle = ['#4f8a4a', '#6a9a4a', '#3f7a50'][k % 3]; c.fill(); ink(); }
  for (let k = 0; k < 8; k++) { const x = 330 + k * 62, h = 15 * px; c.beginPath(); c.rect(x - h * 0.7, y - h, h * 1.4, h); c.fillStyle = '#e8cf9a'; c.fill(); ink(); c.beginPath(); c.moveTo(x - h, y - h); c.lineTo(x, y - h * 1.8); c.lineTo(x + h, y - h); c.closePath(); c.fillStyle = '#a84a34'; c.fill(); ink(); }
}
