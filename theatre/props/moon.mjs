// The moon as a paper disc that wanes and waxes: by itself in the sky, behind the head of the one whose
// disc it is, a fortnight of it on an arc, and the round of the twenty-seven stars it visits, one a night.
// Phase runs 0 new, 0.5 full, 1 new again; the lit side is the right one while it grows, the left while it wanes.
import { clamp, lerp, rgba, tint, drift, TAU } from '../core/math.mjs';
import { glowDisc } from './sky.mjs';

const PAPER = '#f8dfa6', NIGHT = '#1b2546', EDGE = '#8a6a3a';

/** How much of the disc is lit, 0 new to 1 full. */
export const litOf = (phase) => 1 - Math.abs(1 - 2 * (((phase % 1) + 1) % 1));

/** The outline of the lit part of a disc of radius r about (0, 0). */
function litPath(c, r, phase) {
  const p = ((phase % 1) + 1) % 1, side = p < 0.5 ? 1 : -1, k = Math.cos(litOf(p) * Math.PI);
  c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, side < 0);
  for (let i = 1; i < 32; i++) { const a = Math.PI / 2 - (i / 32) * Math.PI; c.lineTo(side * k * r * Math.cos(a), r * Math.sin(a)); }
  c.closePath();
}

/**
 * The disc about (0, 0). glow: how far its light spreads. beads: the ring of beads round it. ill: 0..1, a red
 * shadow eating it from the edge. id: whose disc it is, so the film's checks know who is on screen. whole: false for the lit part alone, cut out.
 */
export function moonDisc(fr, c, r, phase, { glow = 1, beads = true, ill = 0, id = 'chandra', whole = true } = {}) {
  const lit = litOf(phase);
  if (id) fr.appear(c, id, 0, 0, r, { alpha: c.globalAlpha });
  if (glow > 0 && lit > 0.01) { glowDisc(fr, c, 0, 0, r * (1.5 + 1.5 * lit), '#ffe2a8', 0.36 * glow * lit); const g = c.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 2.6); g.addColorStop(0, rgba('#ffe7b0', 0.34 * glow * lit)); g.addColorStop(1, rgba('#ffe7b0', 0)); c.fillStyle = g; c.fillRect(-r * 2.6, -r * 2.6, r * 5.2, r * 5.2); }
  c.save();
  if (whole) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = NIGHT; c.fill(); c.strokeStyle = rgba('#8fa6d8', 0.55); c.lineWidth = Math.max(1.4, r * 0.016); c.stroke(); }
  if (lit > 0.004) {
    c.save(); litPath(c, r, phase); c.fillStyle = PAPER; c.fill(); c.strokeStyle = EDGE; c.lineWidth = Math.max(1.4, r * 0.02); c.stroke(); c.clip();
    for (const [x, y, q] of [[-0.27, -0.2, 0.23], [0.24, 0.13, 0.31], [-0.13, 0.4, 0.15], [0.4, -0.33, 0.12], [-0.5, 0.18, 0.13]]) { c.beginPath(); c.arc(x * r, y * r, q * r, 0, TAU); c.fillStyle = 'rgba(190,150,90,0.3)'; c.fill(); }
    if (ill > 0) { const g = c.createRadialGradient(0, 0, r * (1 - 0.85 * ill), 0, 0, r * 1.02); g.addColorStop(0, 'rgba(120,20,24,0)'); g.addColorStop(1, `rgba(110,16,26,${0.85 * ill})`); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }
    c.restore();
    fr.emissive((l) => { l.save(); litPath(l, r, phase); l.globalAlpha *= 0.16 * glow * (1 - 0.7 * ill); l.fillStyle = '#fff0cc'; l.fill(); l.restore(); });
  }
  if (beads) for (let k = 0; k < 44; k++) { const a = (k / 44) * TAU; c.beginPath(); c.arc(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, r * 0.028, 0, TAU); c.fillStyle = rgba(tint('#5a6a9a', '#ffe3a0', lit), 0.35 + 0.45 * lit); c.fill(); }
  c.restore();
}

/** Where the disc stands behind the head of one posed so, and its radius. */
export function behindHead(rig, pose, size = 150) {
  return { at: rig.point(pose, 'head', [2, -62]), r: size * (pose.root?.scale ?? 1) };
}

/** A fortnight on an arc: `n` discs from one phase to another, the first `shown` of them there. */
export function phaseArc(fr, c, { cx, cy, rx, ry = rx, a0 = -Math.PI, a1 = 0, n = 7, from = 0.5, to = 1, r = 60, shown = n, bright = null } = {}) {
  for (let k = 0; k < n; k++) {
    const on = clamp(shown - k); if (on <= 0) continue;
    const u = k / (n - 1), a = lerp(a0, a1, u), q = r * (0.6 + 0.4 * on);
    c.save(); c.translate(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); c.globalAlpha *= on; moonDisc(fr, c, q, lerp(from, to, u), { beads: false, glow: bright === k ? 1.2 : 0.7, id: k ? null : 'chandra' }); c.restore();
  }
}

/** A hanging star of cut brass with a light in it: eight points, `lit` 0..1. */
export function starLamp(fr, c, r, lit = 1, spin = 0) {
  if (lit > 0.02) glowDisc(fr, c, 0, 0, r * 3.4, '#ffe2a0', 0.7 * lit);
  c.save(); c.rotate(spin); c.beginPath();
  for (let k = 0; k < 16; k++) { const a = -Math.PI / 2 + (k / 16) * TAU, q = k % 2 ? r * 0.46 : k % 4 ? r * 0.8 : r * 1.15; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  c.closePath(); c.fillStyle = tint('#4a4a72', '#ffdf90', lit); c.fill(); c.strokeStyle = tint('#1c2040', '#7a5220', lit); c.lineWidth = Math.max(1.2, r * 0.1); c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.26, 0, TAU); c.fillStyle = tint('#6a6a92', '#fffbe8', lit); c.fill(); c.restore();
}

export const MANSIONS = 27;
/** Where mansion i of the round stands. */
export const mansionAt = (i, { cx, cy, rx, ry }) => { const a = -Math.PI / 2 + (i / MANSIONS) * TAU; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; };

/** The round of the twenty-seven stars. pos: which mansion the moon is with (27 is once round); those it has
 * been to burn on. show: 0..1, how much of the ring of stars there is. size: a star's radius. */
export function starRound(fr, c, t, { cx, cy, rx, ry, pos = 0, show = 1, size = 24, all = 0 }) {
  c.save(); c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.strokeStyle = rgba('#e8d3a0', 0.28 * show); c.lineWidth = 3; c.setLineDash([4, 14]); c.lineCap = 'round'; c.stroke(); c.setLineDash([]); c.restore();
  for (let i = 0; i < MANSIONS; i++) {
    const [x, y] = mansionAt(i, { cx, cy, rx, ry }), near = clamp(1 - Math.abs(pos - i)), been = pos >= i ? 0.55 : 0.12;
    c.save(); c.translate(x, y); c.globalAlpha *= show; starLamp(fr, c, size * (1 + 0.55 * near), Math.max(near, been, all), drift(i, t, 0.3) * 0.25); c.restore();
  }
}
