// The theatre's red curtains and pelmet: they close over one scene and open on the next.
import { W, H } from '../core/frame.mjs';
import { INK, dots, paint } from '../rig/paint.mjs';
import { drift } from '../core/math.mjs';

const FOLD = 64; // one fold of the velvet, in px: fixed, so the cloth never stretches or re-pleats
const PANEL = W / 2 + 40; // each panel is wider than half the stage, so the two overlap when shut

/**
 * One curtain panel: a rigid run of velvet folds of fixed width. It slides as one piece (the
 * references' curtains travel; they never stretch), its folds shaded like round pleats, a gold
 * fringe along the hem and a soft sway at the bottom. `x` is its left edge; `side` -1 left, 1 right.
 */
function panel(ctx, x, side, t, seed) {
  ctx.save();
  ctx.translate(x, 0);
  const sway = drift(seed, t, 0.35) * 5;
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(PANEL, -20); ctx.lineTo(PANEL + sway, H + 20); ctx.lineTo(sway, H + 20); ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, PANEL, 0);
  const n = Math.ceil(PANEL / FOLD);
  for (let k = 0; k <= n * 4; k++) {
    const u = k / (n * 4);
    const c = Math.cos(u * n * Math.PI * 2);
    const v = 0.5 + 0.5 * c; // 1 on a fold's crest, 0 in its trough
    g.addColorStop(Math.min(1, u), `rgb(${Math.round(96 + 78 * v)},${Math.round(14 + 26 * v)},${Math.round(18 + 22 * v)})`);
  }
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  // the hem: gold braid and a fringe
  ctx.fillStyle = '#e1b14a'; ctx.fillRect(sway * 0.9, H - 96, PANEL, 14);
  ctx.fillStyle = '#c8922e';
  for (let fx = 6; fx < PANEL; fx += 14) ctx.fillRect(fx + sway, H - 82, 5, 26);
  // the leading edge: a darker gathered band and a gold cord
  const lead = side < 0 ? PANEL - 14 : 0;
  ctx.fillStyle = 'rgba(20,4,6,0.55)'; ctx.fillRect(lead, -20, 14, H + 40);
  ctx.fillStyle = '#d9a63a'; ctx.fillRect(side < 0 ? PANEL - 4 : 0, -20, 4, H + 40);
  ctx.restore();
}

/**
 * Curtains closed by `k` (0 fully open and out of frame, 1 shut), with the pelmet once they move.
 * The panels slide in from both sides at the same pace and meet at the middle.
 */
export function curtains(fr, ctx, k, t, { title = null, pelmetAlpha = null } = {}) {
  const travel = PANEL + 8;
  const xl = -PANEL - 8 + travel * k; // left panel's left edge
  const xr = W + 8 - travel * k; // right panel's left edge
  if (k > 0.001) {
    panel(ctx, xl, -1, t, 3);
    panel(ctx, xr, 1, t, 7);
  }
  const pa = pelmetAlpha ?? Math.min(1, k * 4);
  if (pa > 0) { ctx.save(); ctx.globalAlpha *= pa; pelmet(ctx, { mono: null }); ctx.restore(); }
  // the cloth hides the lamps behind it
  if (fr?.lx) {
    const L = fr.light.width / W;
    const cl = Math.max(0, xl + PANEL), cr = Math.min(W, xr);
    fr.lx.save(); fr.lx.setTransform(1, 0, 0, 1, 0, 0); fr.lx.globalCompositeOperation = 'destination-out';
    fr.lx.fillRect(0, 0, cl * L, H * L); fr.lx.fillRect(cr * L, 0, (W - cr) * L, H * L);
    if (pa > 0) fr.lx.fillRect(0, 0, W * L, 200 * L);
    fr.lx.restore();
  }
  if (title && k > 0.98) {
    ctx.save();
    ctx.globalAlpha = title.alpha ?? 1;
    ctx.font = '120px "Rozha One"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 8; ctx.strokeStyle = '#3a0c0c'; ctx.strokeText(title.text, W / 2, H * 0.45);
    ctx.fillStyle = '#efc458'; ctx.fillText(title.text, W / 2, H * 0.45);
    dots(ctx, [[W * 0.22, H * 0.45 + 90], [W * 0.78, H * 0.45 + 90]], 26, 5, '#efc458', {});
    ctx.restore();
  }
}

/** The side drapes of a stage seen whole (the curtain call): each panel gathered to its side. */
export function sideDrapes(fr, ctx, t, { open = 0.78 } = {}) {
  const travel = PANEL + 8;
  panel(ctx, -PANEL - 8 + travel * (1 - open), -1, t, 3);
  panel(ctx, W + 8 - travel * (1 - open), 1, t, 7);
}

export function pelmet(ctx, opts = {}, y = 0, h = 150) {
  ctx.fillStyle = '#7d1a1c';
  ctx.fillRect(0, y, W, h);
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath();
  const n = 9;
  ctx.moveTo(0, y + h);
  for (let k = 0; k < n; k++) {
    const x = (k + 0.5) * (W / n);
    ctx.quadraticCurveTo(x, y + h + 46, (k + 1) * (W / n), y + h);
  }
  ctx.lineTo(W, y); ctx.lineTo(0, y); ctx.closePath();
  ctx.fillStyle = '#8f1f22'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e1b14a';
  ctx.fillRect(0, y + h - 30, W, 10);
  dots(ctx, [[10, y + h - 50], [W, y + h - 50]], 30, 4, '#f3d27a', opts);
  dots(ctx, [[25, y + h + 10], [W, y + h + 10]], 60, 5, '#f3d27a', opts);
}
