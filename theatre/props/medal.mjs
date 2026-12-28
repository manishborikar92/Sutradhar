// The Param Vir Chakra: a round of dark bronze on a plain purple ribbon, with four vajras in relief round its raised
// centre. The State Emblem that stands at that centre is protected, and is not copied: a lotus holds its place.
import { rgba, shade, TAU } from '../core/math.mjs';
import { INK, paint, curve } from '../rig/paint.mjs';
import { weapon } from '../rig/humanoid.mjs';

const BRONZE = '#96622f';
const lit = (c, r, col, k = 0.3) => { const g = c.createRadialGradient(-r * 0.36, -r * 0.42, r * 0.08, 0, 0, r * 1.05); g.addColorStop(0, shade(col, k)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, -k * 1.15)); return g; };

/** One vajra in relief: its shadow, its body and the light along it. */
function relief(c, s, glow) {
  c.save(); c.scale(s, s);
  for (const [dx, dy, col] of [[4, 6, '#4a2c16'], [-2.5, -3.5, '#f3cd8c'], [0, 0, '#c78f50']]) { c.save(); c.translate(dx, dy); weapon(c, 'vajra', { mono: col }); c.restore(); }
  for (const e of [-1, 1]) { c.beginPath(); c.moveTo(0, e * 30); c.lineTo(0, e * 98); c.strokeStyle = '#7a4a24'; c.lineWidth = 3; c.stroke(); }
  if (glow > 0) { c.globalAlpha *= glow; c.globalCompositeOperation = 'screen'; weapon(c, 'vajra', { mono: '#ffca70' }); }
  c.restore();
}

/** The medal, r across from its middle at the origin. glow: 0..1, the light in its vajras; shine: 0..1, where a gleam stands on its way over it. */
export function pvcMedal(fr, c, r, { glow = 0, shine = null, ribbon = 1 } = {}) {
  if (ribbon) { // the plain purple ribbon, and the bar it hangs by
    const w = r * 0.62, y1 = -r * 1.16, y0 = y1 - r * 1.9 * ribbon; const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, '#3c1848'); g.addColorStop(0.3, '#7a3a8c'); g.addColorStop(0.55, '#5e2a70'); g.addColorStop(1, '#331340');
    c.beginPath(); c.rect(-w, y0, w * 2, y1 - y0); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = r * 0.016; c.stroke();
    for (let k = 1; k < 26; k++) { const y = y0 + (y1 - y0) * k / 26; c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.strokeStyle = 'rgba(20,6,30,0.2)'; c.lineWidth = r * 0.008; c.stroke(); }
    c.beginPath(); c.roundRect(-w * 1.1, y1 - r * 0.05, w * 2.2, r * 0.13, r * 0.05); paint(c, BRONZE, {}, { width: r * 0.018 });
    c.beginPath(); c.roundRect(-r * 0.09, y1 + r * 0.06, r * 0.18, r * 0.16, r * 0.04); paint(c, shade(BRONZE, -0.1), {}, { width: r * 0.018 });
  }
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = lit(c, r, BRONZE); c.fill(); c.strokeStyle = INK; c.lineWidth = r * 0.022; c.stroke();
  for (const [q, col, w] of [[0.95, '#5e3a1c', 0.02], [0.925, '#e8bd7c', 0.012]]) { c.beginPath(); c.arc(0, 0, r * q, 0, TAU); c.strokeStyle = col; c.lineWidth = r * w; c.stroke(); }
  for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; c.beginPath(); c.arc(Math.cos(a) * r * 0.885, Math.sin(a) * r * 0.885, r * 0.011, 0, TAU); c.fillStyle = rgba('#f0cc90', 0.7); c.fill(); }
  for (let k = 0; k < 4; k++) { c.save(); c.rotate(k * TAU / 4); c.translate(0, -r * 0.6); c.rotate(TAU / 4); relief(c, r * 0.00262, glow); c.restore(); }
  c.beginPath(); c.arc(0, 0, r * 0.3, 0, TAU); c.fillStyle = lit(c, r * 0.3, shade(BRONZE, 0.1), 0.34); c.fill(); c.strokeStyle = '#4e2e16'; c.lineWidth = r * 0.018; c.stroke();
  for (let k = 0; k < 8; k++) { c.save(); c.rotate(k * TAU / 8); curve(c, [[0, -r * 0.05], [-r * 0.055, -r * 0.14], [0, -r * 0.235], [r * 0.055, -r * 0.14]]); c.fillStyle = shade(BRONZE, k % 2 ? 0.22 : 0.05); c.fill(); c.strokeStyle = '#4e2e16'; c.lineWidth = r * 0.01; c.stroke(); c.restore(); }
  c.beginPath(); c.arc(0, 0, r * 0.06, 0, TAU); c.fillStyle = '#e2b26c'; c.fill(); c.stroke();
  if (shine != null) { c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); c.rotate(-0.5); const x = (shine * 3 - 1.5) * r, g = c.createLinearGradient(x - r * 0.3, 0, x + r * 0.3, 0); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(0.5, 'rgba(255,240,200,0.5)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2); c.restore(); }
  if (glow > 0) fr.emissive((q) => { for (let k = 0; k < 4; k++) { const a = k * TAU / 4, x = Math.cos(a) * r * 0.6, y = Math.sin(a) * r * 0.6, g = q.createRadialGradient(x, y, 0, x, y, r * 0.42); g.addColorStop(0, rgba('#ffc868', 0.55 * glow)); g.addColorStop(1, 'rgba(255,200,104,0)'); q.fillStyle = g; q.fillRect(x - r * 0.42, y - r * 0.42, r * 0.84, r * 0.84); } });
}
