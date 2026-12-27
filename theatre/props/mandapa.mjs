// A wedding canopy: four posts of plantain, a roof of leaves, marigolds in swags.
import { paint, topLight } from '../rig/paint.mjs';
import { drift, TAU } from '../core/math.mjs';
import { marigolds } from './flora.mjs';

const post = (c, x, y, h, w) => {
  c.beginPath(); c.moveTo(x - w * 0.6, y); c.lineTo(x - w * 0.42, y - h); c.lineTo(x + w * 0.42, y - h); c.lineTo(x + w * 0.6, y); c.closePath(); paint(c, '#a8b86a', {}, { width: 4, grad: topLight(c, '#a8b86a', y - h, y, 0.2) });
  for (let k = 1; k < 7; k++) { c.beginPath(); c.moveTo(x - w * 0.55, y - h * k / 7); c.quadraticCurveTo(x, y - h * k / 7 + 9, x + w * 0.55, y - h * k / 7 - 4); c.strokeStyle = 'rgba(60,50,20,0.4)'; c.lineWidth = 3; c.stroke(); }
};
const leaf = (c, L, a) => { c.save(); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-L * 0.24, -L * 0.5, 0, -L); c.quadraticCurveTo(L * 0.24, -L * 0.5, 0, 0); paint(c, '#4f9a4c', {}, { width: 3.4 }); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -L * 0.94); c.strokeStyle = '#d8e08a'; c.lineWidth = 4; c.stroke(); c.restore(); };

/** What stands behind the pair (`front` false) or before them (true). x: its middle, y: the ground, w: between the near posts, h: to the roof. */
export function mandapa(c, x, y, w, h, t, front = false) {
  const q = front ? 1 : 0.8, Y = front ? y + 40 : y - 60, hw = w / 2 * q;
  for (const m of [-1, 1]) { post(c, x + m * hw, Y, h * (front ? 1.03 : 0.94), 46 * q); c.save(); c.translate(x + m * hw, Y - h * (front ? 1.03 : 0.94)); for (const a of [-1.15, -0.55, 0.05, 0.6, 1.15]) leaf(c, 190 * q, a + drift(3 + a * 5, t, 0.5) * 0.05); c.restore(); }
  if (!front) { c.beginPath(); c.moveTo(x - hw - 60, y - h + 10); c.quadraticCurveTo(x, y - h - 190, x + hw + 60, y - h + 10); c.quadraticCurveTo(x, y - h - 90, x - hw - 60, y - h + 10); paint(c, '#d8402c', {}, { width: 4.4 }); c.beginPath(); c.arc(x, y - h - 106, 22, 0, TAU); paint(c, '#f0c65a', {}, { width: 3.6 }); return; }
  for (let k = 0; k < 4; k++) { const x0 = x - hw + k * hw / 2, pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push([x0 + u * hw / 2, y - h + 20 + Math.sin(u * Math.PI) * (84 + 8 * Math.sin(t * 0.9 + k))]); } marigolds(c, pts, 13); }
  for (const m of [-1, -0.5, 0, 0.5, 1]) marigolds(c, Array.from({ length: 7 }, (_, i) => [x + m * hw + Math.sin(t * 0.8 + m * 3) * i * 1.4, y - h + 20 + i * 26]), 11);
}
