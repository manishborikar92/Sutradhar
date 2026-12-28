// The sage's backbone as the craftsman works it: a row of pale vertebrae, full of light; under the hammer they
// draw together and close into the prongs of the vajra. Nothing of a body is shown, only what was given.
import { rgba, tint, shade, clamp, TAU } from '../core/math.mjs';
import { curve, paint } from '../rig/paint.mjs';
import { weapon } from '../rig/humanoid.mjs';

/** Along x, L from end to end at the origin. made: 0 the bones, 1 the vajra; hot: how it glows from the fire. */
export function spine(fr, c, L, { made = 0, hot = 0, glow = 0.5 } = {}) {
  const n = 11, bone = tint('#f4ead2', '#ffb45a', hot * 0.75), k = clamp(1 - made * 1.6), v = clamp((made - 0.35) / 0.65);
  if (k > 0.01) { // seen from the side: each bone waisted, a pale disc between it and the next, its spine leaning back
    c.save(); c.globalAlpha *= clamp(k * 2.5);
    const at = (i) => { const u = i / (n - 1) - 0.5; return [u * L * (0.6 + 0.4 * k), Math.sin(u * 6) * L * 0.045 * k, Math.cos(u * 6) * 0.26 * k, L / n * (0.98 - (i / (n - 1)) * 0.3)]; };
    for (let i = 0; i < n; i++) {
      const [x, y, a, s] = at(i); c.save(); c.translate(x, y); c.rotate(a);
      curve(c, [[-s * 0.24, -s * 0.4], [s * 0.1, -s * 1.05], [s * 0.44, -s * 1.5], [s * 0.66, -s * 1.38], [s * 0.42, -s * 0.9], [s * 0.26, -s * 0.38]], true, 0.32); paint(c, shade(bone, -0.1), {}, { width: 2.6 });
      curve(c, [[-s * 0.1, -s * 0.3], [-s * 0.3, -s * 0.78], [-s * 0.02, -s * 0.86], [s * 0.16, -s * 0.34]], true, 0.4); paint(c, shade(bone, -0.03), {}, { width: 2.2 });
      if (i < n - 1) { c.beginPath(); c.roundRect(s * 0.36, -s * 0.36, s * 0.2, s * 0.8, s * 0.09); paint(c, tint('#c9b48e', '#ff9a3c', hot * 0.6), {}, { width: 2 }); }
      curve(c, [[-s * 0.42, -s * 0.44], [0, -s * 0.33], [s * 0.42, -s * 0.44], [s * 0.36, 0.02 * s], [s * 0.42, s * 0.5], [0, s * 0.39], [-s * 0.42, s * 0.5], [-s * 0.36, 0.02 * s]], true, 0.3); paint(c, bone, {}, { width: 2.8 });
      c.beginPath(); c.moveTo(-s * 0.22, s * 0.16); c.quadraticCurveTo(0, s * 0.24, s * 0.22, s * 0.16); c.strokeStyle = rgba('#8a5a30', 0.45); c.lineWidth = 2; c.stroke();
      c.restore();
    }
    c.restore();
  }
  if (v > 0.01) { const s = L / 216; c.save(); c.globalAlpha *= clamp(v * 2); c.rotate(Math.PI / 2); c.scale(s * (0.8 + 0.2 * v), s * (0.9 + 0.1 * v)); weapon(c, 'vajra', {}); if (hot > 0) { c.globalAlpha *= hot * 0.8; c.globalCompositeOperation = 'screen'; weapon(c, 'vajra', { mono: '#ff9a3c' }); } c.restore(); }
  if (glow > 0) fr.emissive((q) => { q.save(); q.scale(1, 0.4); const g = q.createRadialGradient(0, 0, 0, 0, 0, L * 0.8); g.addColorStop(0, rgba(tint('#fff2cc', '#ff9a3c', hot), 0.75 * glow)); g.addColorStop(1, 'rgba(255,220,150,0)'); q.fillStyle = g; q.fillRect(-L, -L, L * 2, L * 2); q.restore(); });
}

/** The gift as the gods carry it: wrapped in white cloth and tied with a garland, light coming through the folds. (0, 0) is where the hands hold it. */
export function wrapped(fr, c, w, { glow = 0.6 } = {}) {
  curve(c, [[-w * 0.5, -w * 0.06], [-w * 0.36, -w * 0.17], [0, -w * 0.2], [w * 0.36, -w * 0.17], [w * 0.5, -w * 0.05], [w * 0.4, w * 0.08], [0, w * 0.12], [-w * 0.4, w * 0.08]], true, 0.4); paint(c, '#f8f1de', {}, { width: 3 });
  for (const u of [-0.32, -0.12, 0.1, 0.3]) { c.beginPath(); c.moveTo(u * w, -w * 0.16); c.quadraticCurveTo(u * w + w * 0.05, -w * 0.04, u * w - w * 0.02, w * 0.08); c.strokeStyle = rgba('#8a6a4a', 0.5); c.lineWidth = 2.4; c.stroke(); }
  for (const u of [-0.24, 0.24]) for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(u * w + Math.sin(k) * w * 0.012, w * (-0.18 + k * 0.058), w * 0.034, 0, TAU); paint(c, k % 2 ? '#f0a02c' : '#e8662a', {}, { width: 1.8 }); }
  if (glow > 0) fr.emissive((q) => { const g = q.createRadialGradient(0, 0, 0, 0, 0, w * 0.75); g.addColorStop(0, rgba('#fff0c8', 0.6 * glow)); g.addColorStop(1, 'rgba(255,240,200,0)'); q.fillStyle = g; q.fillRect(-w, -w, w * 2, w * 2); });
}
