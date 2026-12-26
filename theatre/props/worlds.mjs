// The three worlds, hung on threads like the moons and lamps of the theatre: heaven, the earth and the deep.
import { drift, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from './sky.mjs';

const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };

/** list: [[x, y, radius, which], ...], which 0 heaven, 1 the earth, 2 the deep: heaven's towers, the green earth and its river, the blue deep. */
export function worlds(fr, t, list) {
  const c = fr.ctx;
  list.forEach(([x, y, r, k], i) => {
    const sway = drift(i + 4, t, 0.3) * 10; c.beginPath(); c.moveTo(x, -80); c.lineTo(x + sway, y - r); c.strokeStyle = 'rgba(240,220,170,0.5)'; c.lineWidth = 3; c.stroke();
    glowDisc(fr, c, x + sway, y, r * 1.8, ['#ffd98a', '#c8f0a0', '#7fb8ff'][k], 0.4);
    at(c, x + sway, y, (d) => {
      d.beginPath(); d.arc(0, 0, r, 0, TAU); d.save(); d.clip(); d.fillStyle = gradient(d, 0, -r, 0, r, [[[0, '#f6d890'], [1, '#c8743c']], [[0, '#a8d8d8'], [1, '#d8e8b0']], [[0, '#22386e'], [1, '#0c1434']]][k]); d.fillRect(-r, -r, 2 * r, 2 * r); d.lineWidth = 3; d.strokeStyle = INK;
      if (k === 0) for (const [px, h] of [[-0.55, 0.7], [0, 1.15], [0.55, 0.7]]) { d.beginPath(); d.rect(px * r - r * 0.16, r * (0.75 - h), r * 0.32, r * h); d.fillStyle = '#e8b04a'; d.fill(); d.stroke(); d.beginPath(); d.moveTo(px * r - r * 0.2, r * (0.75 - h)); d.quadraticCurveTo(px * r, r * (0.35 - h), px * r + r * 0.2, r * (0.75 - h)); d.closePath(); d.fillStyle = '#c8502c'; d.fill(); d.stroke(); }
      if (k === 1) { for (const [px, w, h, col] of [[-0.4, 0.8, 0.7, '#7fa48a'], [0.45, 0.9, 0.9, '#5f8a6a']]) { d.beginPath(); d.moveTo((px - w) * r, r * 0.3); d.lineTo(px * r, r * (0.3 - h)); d.lineTo((px + w) * r, r * 0.3); d.closePath(); d.fillStyle = col; d.fill(); d.stroke(); } d.fillStyle = '#5a8a44'; d.fillRect(-r, r * 0.24, 2 * r, r); d.beginPath(); d.moveTo(r * 0.1, r * 0.24); d.quadraticCurveTo(-r * 0.4, r * 0.5, r * 0.2, r); d.lineTo(r * 0.6, r); d.quadraticCurveTo(0, r * 0.5, r * 0.24, r * 0.24); d.closePath(); d.fillStyle = '#7fc0d0'; d.fill(); d.stroke(); }
      if (k === 2) for (let w = 0; w < 6; w++) { d.beginPath(); for (let a = -10; a <= 10; a++) d.lineTo(a * r / 10, (-0.55 + w * 0.27) * r + Math.sin(a * 0.9 + w * 2 + t) * r * 0.06); d.strokeStyle = w % 2 ? '#3f7fc4' : '#7fc0e0'; d.lineWidth = 5; d.stroke(); }
      if (k !== 1) { const q = d.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r); q.addColorStop(0, 'rgba(255,255,255,0.14)'); q.addColorStop(1, 'rgba(0,0,0,0.25)'); d.fillStyle = q; d.fillRect(-r, -r, 2 * r, 2 * r); }
      d.restore(); d.beginPath(); d.arc(0, 0, r, 0, TAU); d.strokeStyle = '#d9ab4a'; d.lineWidth = 9; d.stroke(); d.strokeStyle = INK; d.lineWidth = 2.6; d.beginPath(); d.arc(0, 0, r + 6, 0, TAU); d.stroke();
    });
  });
}

