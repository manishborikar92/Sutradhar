// Space close to the sun, and the craft that flies there behind a heat shield (NASA's Parker Solar Probe): a pale
// round shield turned to the sun, and everything it carries kept in the shadow behind it.
import { W, H } from '../core/frame.mjs';
import { prng, clamp, rgba, tint, TAU } from '../core/math.mjs';
import { INK, paint, poly, line } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { stars } from './pillar.mjs';
import { blazingSun } from './sunsky.mjs';

const U = H / 1920;

/** Black sky and stars with the sun at one side. */
export function nearSun(fr, t, { sun = [W * 0.5, -H * 0.06], r = 620 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx;
  lay(fr, 0.05, painted('near sun space', (p) => { p.fillStyle = gradient(p, 0, -PAD, 0, H + PAD, [[0, '#3a1410'], [0.4, '#160c1c'], [1, '#04060f']]); p.fillRect(-PAD, -PAD, LW, LH); stars(p, 420, 88, H); }));
  view(c, fr.cam, 0.16); glowAt(c, ...sun, r * 2.8, '#ff9a3a', 0.5); c.save(); c.translate(...sun); blazingSun(fr, c, r, t, { fierce: 0.8, glow: 0.8 }); c.restore();
  view(c, fr.cam, 1); moonlight(fr, sun, { rim: '#ffe2a0', shade: [16, 12, 30], warm: 0 });
}

/** The solar wind streaming past, parted by a shield w wide at `at`; it never enters the shadow behind. */
export function solarWind(fr, t, { at: [x, y], w = 300, n = 90, seed = 4 } = {}) {
  const c = fr.ctx, r = prng(seed); c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const u = (r() + t * (0.34 + r() * 0.3)) % 1, x0 = -100 + r() * (W + 200), yy = -80 + u * (H + 200), d = x0 - x, near = clamp((yy - y + 260 * U) / (260 * U)), px = Math.abs(d) < w * 0.62 ? x + Math.sign(d || 1) * (Math.abs(d) + (w * 0.66 - Math.abs(d)) * near) : x0, L = (26 + r() * 50) * U; c.beginPath(); c.moveTo(px, yy - L); c.lineTo(px, yy); c.strokeStyle = rgba(i % 3 ? '#ffb050' : '#fff0c0', 0.5 * Math.sin(u * Math.PI)); c.lineWidth = (1.6 + r() * 3) * U; c.stroke(); }
}

/** The probe at the origin, the sun above it; s: its size (about 500 units tall at 1). hot: how the shield glows. cool: a cool light on the instruments. */
export function solarProbe(fr, c, s, t, { hot = 0.5, cool = 0 } = {}) {
  c.save(); c.scale(s, s); const o = {};
  // the shadow that keeps it alive
  const g = c.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, 'rgba(6,10,26,0.75)'); g.addColorStop(1, 'rgba(6,10,26,0)'); poly(c, [[-190, 10], [190, 10], [150, 620], [-150, 620]]); c.fillStyle = g; c.fill();
  for (const m of [-1, 1]) { // the field antennas, swept back, and the small wings of solar cells
    line(c, [[m * 96, 120], [m * 330, 300]], INK, 9, o); line(c, [[m * 96, 120], [m * 330, 300]], '#c8ccd4', 5, o);
    c.save(); c.translate(m * 92, 250); c.rotate(m * -0.42); c.beginPath(); c.rect(m > 0 ? 0 : -140, -28, 140, 56); paint(c, '#24427a', o, { width: 3.4 }); for (let k = 1; k < 6; k++) line(c, [[m * k * 23, -28], [m * k * 23, 28]], '#7fa0d0', 2, o); line(c, [[0, 0], [m * 140, 0]], '#7fa0d0', 2, o); c.restore();
  }
  for (const [a, b] of [[-120, -62], [120, 62], [-40, -20], [40, 20]]) { line(c, [[a, 30], [b, 132]], INK, 10, o); line(c, [[a, 30], [b, 132]], '#aab0bc', 5.5, o); }
  poly(c, [[-84, 128], [84, 128], [98, 156], [98, 330], [78, 356], [-78, 356], [-98, 330], [-98, 156]]); const b = c.createLinearGradient(-98, 0, 98, 0); b.addColorStop(0, '#6a5a3a'); b.addColorStop(0.4, '#d8b04e'); b.addColorStop(1, '#7a6234'); paint(c, '#c89a3e', o, { width: 4, grad: b });
  for (const x of [-34, 34]) line(c, [[x, 130], [x, 354]], rgba(INK, 0.55), 2.6, o); for (const y of [204, 282]) line(c, [[-97, y], [97, y]], rgba(INK, 0.45), 2.4, o);
  c.beginPath(); c.arc(0, 243, 27, 0, TAU); paint(c, tint('#2b3a52', '#6fd0e0', 0.35 + 0.65 * cool), o, { width: 3.4 }); c.beginPath(); c.arc(-8, 235, 8, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill();
  for (const [x, y] of [[-66, 172], [66, 172], [-66, 314], [66, 314]]) { c.beginPath(); c.rect(x - 14, y - 11, 28, 22); paint(c, tint('#3a4456', '#8fdce8', cool), o, { width: 2.4 }); }
  line(c, [[0, 356], [0, 560]], INK, 9, o); line(c, [[0, 356], [0, 560]], '#c8ccd4', 5, o); for (const y of [430, 550]) { c.beginPath(); c.rect(-13, y, 26, 20); paint(c, '#8a93a4', o, { width: 2.6 }); }
  if (cool > 0) glowDisc(fr, c, 0, 243, 190, '#7fd8ec', 0.55 * cool);
  // the shield: a thick pale disc seen a little from below, its sunward face burning
  if (hot > 0) glowDisc(fr, c, 0, -14, 330, '#ff7a1e', 0.75 * hot);
  c.beginPath(); c.ellipse(0, 14, 196, 40, 0, 0, TAU); paint(c, '#3a3c48', o, { width: 4 });
  c.beginPath(); c.moveTo(-196, -16); c.lineTo(-196, 14); c.ellipse(0, 14, 196, 40, 0, Math.PI, 0, true); c.lineTo(196, -16); c.closePath(); paint(c, tint('#d8d4cc', '#ff9a3a', hot * 0.6), o, { width: 4 });
  c.beginPath(); c.ellipse(0, -16, 196, 40, 0, 0, TAU); const f = c.createRadialGradient(0, -16, 10, 0, -16, 196); f.addColorStop(0, tint('#ffffff', '#fff2b0', hot)); f.addColorStop(1, tint('#ece8de', '#ff7a22', hot)); paint(c, '#f4f0e6', o, { width: 4, grad: f });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI; line(c, [[Math.cos(a) * 196, 14 + Math.sin(a) * 40 - 26], [Math.cos(a) * 196, 14 + Math.sin(a) * 40 - 4]], rgba(INK, 0.3), 2, o); }
  c.restore();
}
