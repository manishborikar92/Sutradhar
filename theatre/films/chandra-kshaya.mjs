// चंद्रमा का श्राप (why the moon wanes and waxes), told the way the reference films tell a story:
// one narrator, and a chain of composed plates that change on each spoken phrase. Each plate is a
// still stage picture (painted puppets on boards, cut-outs hanging on threads, a lamp-lit
// backdrop) with one small gesture and a slow push of the camera. No character speaks.
//
// Every plate is anchored to a word of the narration (episodes/chandra-kshaya/05_timeline.yaml and
// the takes' word timings, exported to episode.json), so picture and voice cannot drift apart.
import { W, H } from '../core/frame.mjs';
import { humanoid } from '../rig/humanoid.mjs';
import { POSES } from '../rig/poses.mjs';
import { drawFigure, perform } from '../stage/actor.mjs';
import { hang, cloud, motes, glowDisc, gradient } from '../props/sky.mjs';
import { flame, pool } from '../props/lamps.mjs';
import { lake } from '../props/water.mjs';
import { haze, godRays, CloudBank } from '../props/atmosphere.mjs';
import { moonPhase, moonGlow, paperStar, pothi, shrineLantern, starfield } from '../props/celestial.mjs';
import { cloth, silhouette, frameScreen } from '../sets/shadowplay.mjs';
import { curtains as curtainsFn, pelmet } from '../stage/curtain.mjs';
import { caption } from '../../engine/look/look.js';
import { captions } from '../../engine/kit/takes.js';
import { INK, paint, dots, poly, curve } from '../rig/paint.mjs';
import { clamp, smooth, ease, lerp, inv, prng, drift, rgba, tint, shade, TAU, envelope } from '../core/math.mjs';
import * as CAST from '../cast/moon.mjs';

// ------------------------------------------------------------------ the stage's furniture

const FLOOR = 1500; // where the boards meet the backdrop in a full-stage plate

function sky(ctx, top, mid, bottom, y1 = H) {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, y1, [[0, top], [0.55, mid], [1, bottom]]);
  ctx.fillRect(-400, -400, W + 800, y1 + 400);
}

/** The side drapes of the proscenium with marigold strings, as the reference stages have. */
function proscenium(ctx, t, { color = '#5e1416', garland = true, width = 74 } = {}) {
  for (const side of [0, 1]) {
    const x0 = side ? W - width : 0;
    ctx.fillStyle = gradient(ctx, x0, 0, x0 + width, 0, side ? [[0, shade(color, -0.2)], [1, color]] : [[0, color], [1, shade(color, -0.2)]]);
    ctx.fillRect(x0 - (side ? 0 : 40), -200, width + 40, H + 400);
    for (let k = 0; k < 4; k++) {
      const x = x0 + width * (0.2 + k * 0.2);
      ctx.strokeStyle = rgba('#000', 0.18); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, -200); ctx.lineTo(x + drift(side * 9 + k, t, 0.2) * 3, H + 200); ctx.stroke();
    }
    ctx.fillStyle = '#d9a63a';
    ctx.fillRect(side ? x0 : x0 + width - 8, -200, 8, H + 400);
    if (garland) {
      const gx = side ? x0 - 18 : x0 + width + 18;
      for (let y = 30; y < H * 0.62; y += 22) {
        ctx.beginPath(); ctx.arc(gx + drift(side * 3 + y, t, 0.3) * 2, y, 10, 0, TAU);
        ctx.fillStyle = (y / 22) % 3 < 1 ? '#e0662a' : '#efa93a';
        ctx.fill(); ctx.strokeStyle = rgba(INK, 0.6); ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
  }
}

/** The boards of the stage floor, lit from the front. */
function boards(ctx, y = FLOOR, { color = '#3a2616' } = {}) {
  ctx.fillStyle = gradient(ctx, 0, y, 0, H, [[0, shade(color, 0.12)], [1, shade(color, -0.45)]]);
  ctx.fillRect(-400, y, W + 800, H - y + 400);
  ctx.strokeStyle = rgba(INK, 0.5); ctx.lineWidth = 2;
  for (let k = 1; k < 7; k++) {
    const yy = y + (H - y) * (k / 7) ** 1.6;
    ctx.beginPath(); ctx.moveTo(-400, yy); ctx.lineTo(W + 400, yy); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-400, y); ctx.lineTo(W + 400, y);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
}

/** The little wooden stand a puppet is fixed to, as the reference puppets stand on theirs. */
function stand(ctx, x, y, w, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.roundRect(-w / 2, -6 * s, w, 22 * s, 5 * s);
  paint(ctx, '#b58a52', {}, { width: 2.4 });
  dots(ctx, [[-w / 2 + 14 * s, 5 * s], [w / 2 - 10 * s, 5 * s]], 26 * s, 2.6 * s, '#5a3a1c', {});
  ctx.restore();
}

/** A puppet on its stand: performance keys, a place on the stage, a size. */
function puppet(fr, rig, keys, t, x, ground, scale, { flip = false, seed = 3, halo = 0.45, haloColor = '#ffcf7a', face = null, board = true, alpha = 1, hold = null } = {}) {
  const k = typeof keys === 'string' ? [[0, keys]] : keys;
  let p = perform(k, t, { seed, face });
  p.root = { ...(p.root || {}), x, y: 0, scale, flip };
  if (hold) p.hold = hold;
  p = rig.plant(p, ground);
  const { ctx } = fr;
  if (board) stand(ctx, x + (flip ? -8 : 8) * scale, ground + 4 * scale, 250 * scale, scale);
  ctx.save();
  ctx.globalAlpha *= alpha;
  drawFigure(fr, rig, p, { halo, haloColor, ground: board ? null : ground, shadow: board ? 0 : 0.4 });
  ctx.restore();
  return p;
}

/** The camera: a slow push from z0 to z1 toward (cx, cy) over the plate, the reference's move. */
function push(fr, sh, t, { cx = W / 2, cy = H / 2, z0 = 1, z1 = 1.07, x1 = null, y1 = null } = {}) {
  const u = smooth(clamp((t - sh.t0) / Math.max(1, sh.t1 - sh.t0 + 0.4)));
  const z = lerp(z0, z1, u);
  const px = lerp(cx, x1 ?? cx, u), py = lerp(cy, y1 ?? cy, u);
  fr.ctx.setTransform(z, 0, 0, z, W / 2 - px * z, H / 2 - py * z);
  return u;
}

function glowText(fr, ctx, text, x, y, size, { color = '#ffd98a', alpha = 1, font = 'Tiro Devanagari Hindi' } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${size}px "${font}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = size * 0.08; ctx.strokeStyle = rgba('#2a1406', 0.9); ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  fr.emissive((c) => { c.save(); c.globalAlpha *= 0.9; c.font = ctx.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, x, y); c.restore(); });
  ctx.restore();
}

// ------------------------------------------------------------------ the places

/** The night: an indigo sky with paper stars and clouds on threads, and the hanging moon. */
function nightStage(fr, t, S, { moon = 0.5, moonX = 720, moonY = 520, moonR = 120, stars = 1, clouds = true, glow = 1, top = '#070b1e', mid = '#16224a', bottom = '#2a2a3a', floor = null, drapes = true } = {}) {
  const { ctx } = fr;
  sky(ctx, top, mid, bottom, floor ?? H);
  starfield(fr, ctx, t, 11, { n: 140, y1: (floor ?? H) * 0.8, alpha: stars });
  if (clouds) {
    hang(ctx, 220, 760, 760, t, 4, (c) => cloud(c, 230, {}, '#3c4466'), { swing: 1.6 });
    hang(ctx, 900, 980, 980, t, 8, (c) => cloud(c, 180, {}, '#353d5e'), { swing: 1.4 });
  }
  if (moon != null) hang(ctx, moonX, moonY, moonY + 60, t, 2, (c) => moonPhase(fr, c, 0, 0, moonR, moon, { glow, face: true }), { swing: 1.2 });
  if (floor != null) boards(ctx, floor, { color: '#2c2236' });
  if (drapes) proscenium(ctx, t, { color: '#3a1020' });
}

/** The palace of the night sky: scalloped arches and pillars, lamps, a starry floor. */
function palace(fr, t, S, { lit = 1, warm = '#e8b04a' } = {}) {
  const { ctx } = fr;
  sky(ctx, '#0a0f2a', '#1a2458', '#2a2340');
  starfield(fr, ctx, t, 5, { n: 90, y1: 700 });
  // the arches: dark indigo cut-outs edged in gold
  const n = 3, aw = W / n;
  for (let i = 0; i < n; i++) {
    const x = i * aw;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 380, aw, 1150);
    ctx.moveTo(x + aw * 0.14, 1530);
    ctx.lineTo(x + aw * 0.14, 820);
    for (let k = 0; k <= 6; k++) {
      const a = Math.PI + (k / 6) * Math.PI;
      const r = aw * 0.36;
      ctx.lineTo(x + aw / 2 + Math.cos(a) * r, 820 + Math.sin(a) * r * 1.2 - (k % 2 ? 0 : 14));
    }
    ctx.lineTo(x + aw * 0.86, 1530);
    ctx.closePath();
    ctx.fillStyle = '#1b1838';
    ctx.fill('evenodd');
    ctx.strokeStyle = rgba(warm, 0.85); ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    // a hanging lamp in each arch
    hang(ctx, x + aw / 2, 640, 300, t, 20 + i, (c) => {
      c.beginPath(); c.moveTo(-18, 0); c.lineTo(18, 0); c.lineTo(10, 26); c.lineTo(-10, 26); c.closePath();
      paint(c, '#a8731c', {}, { width: 2 });
      flame(c, 0.7, t, 30 + i);
    }, { swing: 2 });
    glowDisc(fr, ctx, x + aw / 2, 650, 120, '#ffc86a', 0.35 * lit);
  }
  // the cornice
  ctx.fillStyle = '#26204a'; ctx.fillRect(-40, 330, W + 80, 70);
  dots(ctx, [[0, 365], [W, 365]], 24, 4, rgba(warm, 0.9), {});
  boards(ctx, 1530, { color: '#251d3a' });
  // stars set in the floor
  for (let i = 0; i < 9; i++) paperStar(fr, ctx, 80 + i * 115, 1700 + (i % 2) * 40, 10, 0.5 * lit);
  proscenium(ctx, t, { color: '#3a1020' });
}

/** Daksha's court: red drapes, a throne on a dais, lamps on stands. */
function court(fr, t, S, { anger = 0 } = {}) {
  const { ctx } = fr;
  sky(ctx, tint('#3a1410', '#5a0a08', anger), tint('#6a2a1a', '#8a1a10', anger), '#2a140c');
  // hanging red drapes in swags
  for (let k = 0; k < 5; k++) {
    const x = k * (W / 4);
    ctx.beginPath(); ctx.moveTo(x - 140, 250); ctx.quadraticCurveTo(x, 420, x + 140, 250);
    ctx.lineTo(x + 140, 200); ctx.lineTo(x - 140, 200); ctx.closePath();
    paint(ctx, '#8f1f22', {}, { width: 3 });
  }
  pelmet(ctx, {}, 60, 150);
  // the dais and the throne
  ctx.beginPath(); ctx.roundRect(260, 1380, 560, 120, 10); paint(ctx, '#6a3a1a', {}, { width: 3 });
  dots(ctx, [[280, 1440], [800, 1440]], 30, 4, '#e2b13a', {});
  ctx.beginPath(); ctx.moveTo(380, 1380); ctx.lineTo(380, 900); ctx.quadraticCurveTo(540, 760, 700, 900); ctx.lineTo(700, 1380); ctx.closePath();
  paint(ctx, '#a8731c', {}, { width: 3.4 });
  ctx.beginPath(); ctx.moveTo(410, 1360); ctx.lineTo(410, 930); ctx.quadraticCurveTo(540, 820, 670, 930); ctx.lineTo(670, 1360); ctx.closePath();
  paint(ctx, '#7d1a1c', {}, { width: 2.4 });
  dots(ctx, [[540, 860], [540, 860]], 10, 9, '#f3d27a', {});
  for (const x of [150, 930]) {
    ctx.beginPath(); ctx.roundRect(x - 10, 1100, 20, 400, 6); paint(ctx, '#a8731c', {}, { width: 2.4 });
    ctx.save(); ctx.translate(x, 1090); flame(ctx, 1.1, t, x); ctx.restore();
    glowDisc(fr, ctx, x, 1060, 160, '#ff9a3a', 0.5);
  }
  boards(ctx, 1500, { color: '#3a1e12' });
  if (anger > 0) glowDisc(fr, ctx, 540, 900, 700, '#ff3a1a', 0.35 * anger);
  proscenium(ctx, t, { color: '#4a0e10' });
}

/** Fields under a fading moon: rows of herbs that wilt from green to straw as `wilt` grows. */
function fields(fr, t, S, { wilt = 0, moon = 0.12, crops = true } = {}) {
  const { ctx } = fr;
  sky(ctx, '#0b0d1a', tint('#1e2a44', '#3a3020', wilt), tint('#3a4a3a', '#5a4a2a', wilt), 1200);
  starfield(fr, ctx, t, 17, { n: 80, y1: 900, alpha: 0.7 });
  hang(ctx, 760, 420, 480, t, 6, (c) => moonPhase(fr, c, 0, 0, 90, moon, { glow: 0.5 }), { swing: 1 });
  // hills as layered cut-outs
  for (const [y, col, amp] of [[1080, '#1f2a28', 60], [1160, '#2a3020', 40]]) {
    ctx.beginPath(); ctx.moveTo(-100, H);
    for (let x = -100; x <= W + 100; x += 60) ctx.lineTo(x, y - Math.sin(x * 0.006 + y) * amp);
    ctx.lineTo(W + 100, H); ctx.closePath();
    paint(ctx, tint(col, '#4a3a22', wilt * 0.7), {}, { width: 2.4 });
  }
  // the earth, cracking as it dries
  ctx.fillStyle = gradient(ctx, 0, 1200, 0, H, [[0, tint('#3a3a22', '#7a5a32', wilt)], [1, tint('#1e1a10', '#3a2614', wilt)]]);
  ctx.fillRect(-200, 1200, W + 400, H);
  if (wilt > 0.3) {
    const r = prng(41);
    ctx.strokeStyle = rgba('#1a0e06', (wilt - 0.3) * 0.9); ctx.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      let x = r() * W, y = 1300 + r() * 600;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 90; y += r() * 40; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
  if (crops) {
    const r = prng(9);
    for (let row = 0; row < 5; row++) {
      const y = 1300 + row * 120, s = 0.6 + row * 0.22;
      for (let i = 0; i < 9; i++) {
        const x = (i + 0.5) * (W / 9) + (r() - 0.5) * 40;
        herb(ctx, x, y, 90 * s, wilt, t, row * 10 + i);
      }
    }
  }
}

/** One herb: a stem and leaves, upright and green, or bent and straw-coloured as `wilt` grows. */
function herb(ctx, x, y, h, wilt, t, seed) {
  const bend = wilt * 1.3 + drift(seed, t, 0.4) * 0.05;
  const col = tint('#4f8a3a', '#a08a4a', clamp(wilt * 1.2));
  ctx.save();
  ctx.translate(x, y);
  const tipX = Math.sin(bend) * h * 0.8, tipY = -Math.cos(bend) * h;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0, -h * 0.6, tipX, tipY);
  ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = 3; ctx.stroke();
  for (let k = 1; k <= 3; k++) {
    const u = k / 4, lx = tipX * u * u, ly = -h * u;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(s * (0.9 - 0.3 * k / 3) + bend * 1.2);
      ctx.beginPath(); ctx.ellipse(0, -h * 0.11, h * 0.05, h * 0.12, 0, 0, TAU);
      paint(ctx, col, {}, { width: 1.6 });
      ctx.restore();
    }
  }
  ctx.restore();
}

/** The western sea at Prabhasa, with the Sarasvati running into it from the left. */
function seaShore(fr, t, S, { moon = 0.5, moonX = 760, moonY = 420, moonR = 100, river = true, temple = 0, linga = 0, dawn = 0, drapes = true } = {}) {
  const { ctx } = fr;
  sky(ctx, tint('#060a1c', '#2a1a3a', dawn), tint('#14214a', '#8a4a3a', dawn), tint('#2a3a5a', '#e0a060', dawn), 1100);
  starfield(fr, ctx, t, 23, { n: 110, y1: 900, alpha: 1 - dawn });
  if (moon != null) hang(ctx, moonX, moonY, moonY + 40, t, 3, (c) => moonPhase(fr, c, 0, 0, moonR, moon, { glow: 1, face: true }), { swing: 1 });
  lake(ctx, fr, -200, W + 200, 1100, H, t, 13, { top: '#1f3e5a', bottom: '#0b1a2a', glint: '#eaf2ff', glintX: moonX });
  if (moon != null) {
    // the moon's path on the water
    for (let k = 0; k < 14; k++) {
      const y = 1120 + k * k * 4.2, w = 30 + k * 14;
      ctx.fillStyle = rgba('#eaf2ff', 0.18 * (1 - k / 14));
      ctx.fillRect(moonX - w / 2 + drift(k, t, 0.4) * 10, y, w, 4);
    }
    glowDisc(fr, ctx, moonX, 1200, 220, '#cfe2ff', 0.25);
  }
  if (river) {
    // the river: a pale band winding down from the left into the sea
    ctx.beginPath();
    ctx.moveTo(-100, 1240); ctx.bezierCurveTo(120, 1240, 220, 1180, 380, 1110);
    ctx.lineTo(470, 1110); ctx.bezierCurveTo(300, 1200, 180, 1320, -100, 1360); ctx.closePath();
    paint(ctx, '#5f8aa0', {}, { width: 2.6 });
    for (let k = 0; k < 6; k++) {
      ctx.beginPath(); ctx.moveTo(-60 + k * 70, 1300 - k * 30); ctx.lineTo(-20 + k * 70, 1295 - k * 30);
      ctx.strokeStyle = rgba('#e8f4ff', 0.5); ctx.lineWidth = 2.4; ctx.stroke();
    }
    // the near bank
    ctx.beginPath(); ctx.moveTo(-100, 1360); ctx.bezierCurveTo(200, 1330, 260, 1420, 0, 1560); ctx.lineTo(-100, 1560); ctx.closePath();
    paint(ctx, '#3a3020', {}, { width: 2.4 });
  }
  if (temple > 0) somnath(fr, ctx, 250, 1110, 0.9, temple, t);
  if (linga > 0) shoreLinga(fr, ctx, 540, 1560, 1.1, linga, t);
  if (drapes) proscenium(ctx, t, { color: '#2a1028' });
}

/** The temple of Somnath by the sea: a stacked shikhara with its flag, its lamps lit by `lit`. */
function somnath(fr, ctx, x, y, s, lit, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // the plinth and the hall
  ctx.beginPath(); ctx.roundRect(-220, -60, 440, 60, 4); paint(ctx, '#c9b48a', {}, { width: 3 });
  ctx.beginPath(); ctx.roundRect(-180, -230, 200, 170, 4); paint(ctx, '#d8c49a', {}, { width: 3 });
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.roundRect(-170 + k * 50, -200, 22, 140, 4); paint(ctx, '#3a2a1a', {}, { width: 2 }); }
  // the shikhara: tiers narrowing upward
  for (let k = 0; k < 9; k++) {
    const w = 200 - k * 18, yy = -240 - k * 46;
    ctx.beginPath(); ctx.roundRect(40 - w / 2 + 60, yy - 46, w, 50, 10);
    paint(ctx, k % 2 ? '#d8c49a' : '#cbb68c', {}, { width: 2.6 });
    dots(ctx, [[40 - w / 2 + 70, yy - 20], [40 + w / 2 + 50, yy - 20]], 18, 2.6, '#8a6a3a', {});
  }
  // the amalaka, the kalash and the flag
  ctx.beginPath(); ctx.ellipse(100, -660, 46, 18, 0, 0, TAU); paint(ctx, '#cbb68c', {}, { width: 2.6 });
  ctx.beginPath(); ctx.ellipse(100, -692, 18, 20, 0, 0, TAU); paint(ctx, '#e2b13a', {}, { width: 2.4 });
  ctx.beginPath(); ctx.moveTo(100, -712); ctx.lineTo(100, -820); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  const wv = drift(3, t, 0.6) * 10;
  ctx.beginPath(); ctx.moveTo(100, -820); ctx.lineTo(190, -800 + wv); ctx.lineTo(100, -770); ctx.closePath();
  paint(ctx, '#e0662a', {}, { width: 2 });
  ctx.restore();
  // lamps along the plinth
  for (let k = 0; k < 7; k++) {
    const lx = x + (-190 + k * 63) * s, ly = y - 66 * s;
    ctx.save(); ctx.translate(lx, ly); flame(ctx, 0.5 * s * (0.4 + 0.6 * lit), t, k); ctx.restore();
    glowDisc(fr, ctx, lx, ly - 6, 40 * s, '#ffc86a', 0.5 * lit);
  }
  glowDisc(fr, ctx, x + 100 * s, y - 300 * s, 380 * s, '#ffcf8a', 0.2 * lit);
}

/** A linga on its base, on the shore, with lamps; it glows when `glow` grows. */
function shoreLinga(fr, ctx, x, y, s, glow, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath(); ctx.ellipse(0, -10, 150, 34, 0, 0, TAU); paint(ctx, '#2e2e36', {}, { width: 3 });
  ctx.beginPath(); ctx.moveTo(130, -14); ctx.lineTo(210, -6); ctx.lineTo(130, 4); paint(ctx, '#2e2e36', {}, { width: 3 });
  ctx.beginPath(); ctx.roundRect(-58, -190, 116, 180, [58, 58, 4, 4]); paint(ctx, '#3a3a46', {}, { width: 3 });
  for (const yy of [-140, -128, -116]) { ctx.beginPath(); ctx.moveTo(-44, yy); ctx.lineTo(44, yy); ctx.strokeStyle = '#efe8d8'; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, -122, 7, 0, TAU); ctx.fillStyle = '#c8402c'; ctx.fill();
  // a marigold string around it
  const g = [];
  for (let k = 0; k <= 14; k++) { const a = Math.PI * 0.1 + (k / 14) * Math.PI * 0.8; g.push([Math.cos(a) * 70, -40 + Math.sin(a) * 26]); }
  dots(ctx, g, 10, 7, '#efa93a', {});
  ctx.restore();
  for (const dx of [-200, 200]) {
    ctx.save(); ctx.translate(x + dx * s, y - 20 * s); flame(ctx, 0.8 * s, t, dx); ctx.restore();
    glowDisc(fr, ctx, x + dx * s, y - 30 * s, 90 * s, '#ffc86a', 0.6);
  }
  if (glow > 0) {
    glowDisc(fr, ctx, x, y - 120 * s, 320 * s, '#cfe6ff', 0.6 * glow);
    godRays(fr, ctx, x, y - 140 * s, { angle: -Math.PI / 2, spread: 0.5, n: 9, len: 1400, color: '#dfeeff', alpha: 0.14 * glow, t, seed: 5 });
  }
}

/** A curling dark smoke around a point: the wasting sickness. */
function sickness(fr, ctx, x, y, r, amt, t) {
  if (amt <= 0) return;
  ctx.save();
  for (let k = 0; k < 7; k++) {
    const a = t * 0.6 + k * TAU / 7;
    const rr = r * (0.9 + 0.15 * Math.sin(t * 1.3 + k));
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rr * 0.3, y + Math.sin(a) * rr * 0.3, rr * (0.55 + 0.1 * Math.sin(t + k)), a, a + 2.2);
    ctx.strokeStyle = rgba('#1a1420', 0.5 * amt);
    ctx.lineWidth = 14 + 6 * Math.sin(t * 2 + k);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/** The curse: a red-gold bolt from a pointing hand to its mark. */
function bolt(fr, ctx, a, b, t, k) {
  if (k <= 0) return;
  const r = prng(Math.floor(t * 12));
  const pts = [a];
  const n = 9;
  for (let i = 1; i < n; i++) {
    const u = i / n;
    pts.push([lerp(a[0], b[0], u) + (r() - 0.5) * 60, lerp(a[1], b[1], u) + (r() - 0.5) * 60]);
  }
  pts.push(b);
  const m = Math.max(2, Math.round(pts.length * clamp(k)));
  const draw = (c, w, col) => { c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < m; i++) c.lineTo(...pts[i]); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
  draw(ctx, 10, '#ffd27a');
  draw(ctx, 4, '#fff6dc');
  fr.emissive((c) => draw(c, 26, '#ff5a2a'));
}

/** Mantra syllables rising and fading as light. */
function mantra(fr, ctx, x, y, t, t0, { amt = 1 } = {}) {
  const sy = ['ॐ', 'त्र्य', 'म्ब', 'कं', 'य', 'जा', 'म', 'हे'];
  for (let i = 0; i < 10; i++) {
    const age = ((t - t0) * 0.55 + i * 0.37) % 3.2;
    const a = envelope(age, 0, 3.2, 0.5, 1.2) * amt;
    const xx = x + Math.sin(i * 2.3 + t * 0.5) * 120;
    glowText(fr, ctx, sy[i % sy.length], xx, y - age * 160, 54, { color: '#ffe2a0', alpha: a });
  }
}

/** Shiva's matted hair bun and, once it is set there, the crescent; drawn on the head pin. */
function shivaHead(fr, ctx, rig, p, crescent = 0, t = 0) {
  const [hx, hy] = rig.point(p, 'head', [-2, -34]);
  const s = p.root.scale;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(s, s);
  ctx.beginPath(); ctx.ellipse(-6, -14, 38, 44, 0, 0, TAU); paint(ctx, '#2a1f18', {}, { width: 3 });
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(-6, -14, 14 + k * 7, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(-6, 26, 36, 9, 0, 0, TAU); paint(ctx, '#e2b13a', {}, { width: 2 });
  ctx.restore();
  if (crescent > 0) {
    ctx.save();
    ctx.translate(hx + 30 * s, hy - 10 * s);
    ctx.rotate(-0.5);
    ctx.globalAlpha *= clamp(crescent);
    ctx.beginPath();
    ctx.arc(0, 0, 34 * s, Math.PI * 0.6, Math.PI * 1.4, false);
    ctx.arc(-12 * s, 0, 28 * s, Math.PI * 1.35, Math.PI * 0.65, true);
    ctx.closePath();
    paint(ctx, '#f1ead6', {}, { width: 2.4 });
    ctx.restore();
    glowDisc(fr, ctx, hx + 26 * s, hy - 10 * s, 80 * s, '#eaf2ff', 0.7 * crescent);
  }
}

/** Shiva's trident in his back hand. */
function trident(ctx, rig, p) {
  const [x, y] = rig.point(p, 'handB', [0, 20]);
  const s = p.root.scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath(); ctx.roundRect(-5, -420, 10, 620, 4); paint(ctx, '#8a6a3a', {}, { width: 2.4 });
  ctx.beginPath();
  ctx.moveTo(0, -420); ctx.lineTo(0, -520);
  ctx.moveTo(-40, -440); ctx.quadraticCurveTo(-46, -480, -30, -510);
  ctx.moveTo(40, -440); ctx.quadraticCurveTo(46, -480, 30, -510);
  ctx.moveTo(-40, -440); ctx.lineTo(40, -440);
  ctx.strokeStyle = '#c9c4b8'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ the plates
// Each plate starts on a word of the narration: [line id, word index], cut 0.12 s before it.
// k is the plate's own progress (0 .. 1), used for its one gesture.

const PLATES = [];
const plate = (at, draw, tr = null) => PLATES.push({ at, draw, in: tr || { kind: 'cut', dur: 0 } });
const dissolve = (dur = 0.8) => ({ kind: 'dissolve', dur });

// ---- the question: the moon over the sea shrinks and fills
plate(['hook', 0, -0.6], (fr, t, S, sh) => {
  const u = push(fr, sh, t, { cy: 900, z0: 1, z1: 1.08 });
  seaShore(fr, t, S, { moon: 0.5 + 0.45 * smooth(inv(sh.t0 + 0.6, sh.t0 + 3.0, t)), river: false, moonX: 540, moonY: 600, moonR: 140 });
});
plate(['hook', 5], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 640, z0: 1.15, z1: 1.25 });
  seaShore(fr, t, S, { moon: 0.05 + 0.45 * smooth(inv(sh.t0, sh.t0 + 1.2, t)), river: false, moonX: 540, moonY: 600, moonR: 140 });
});
plate(['hook', 8], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 700, z0: 1.0, z1: 1.06 });
  nightStage(fr, t, S, { moon: 0.25, moonX: 540, moonY: 760, moonR: 230, clouds: false });
  glowText(fr, fr.ctx, '?', 540, 1240, 220, { color: '#efc458', alpha: smooth(inv(sh.t0 + 0.2, sh.t0 + 0.8, t)), font: 'Rozha One' });
});
plate(['hook', 10], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 880, z0: 1.0, z1: 1.06 });
  const { ctx } = fr;
  sky(ctx, '#1a120c', '#3a2616', '#1a0e08');
  motes(ctx, fr, t, 7, { n: 30 });
  const op = smooth(inv(sh.t0 + 1.0, sh.t0 + 2.0, t));
  hang(ctx, 540, 650, 650, t, 31, (c) => pothi(fr, c, 620, 'महाभारत', t, { glow: smooth(inv(sh.t0 + 0.8, sh.t0 + 1.6, t)) }), { swing: 1.5 });
  hang(ctx, 540, 1060, 1060, t, 37, (c) => pothi(fr, c, 620, 'शिव पुराण', t, { glow: smooth(inv(sh.t0 + 2.3, sh.t0 + 3.0, t)) }), { swing: 1.5 });
  proscenium(ctx, t, { color: '#4a0e10' });
  void op;
});

// ---- the title on the closed curtain
plate(9.66, (fr, t, S, sh) => {
  const { ctx } = fr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  nightStage(fr, t, S, { moon: 0.5, moonX: 540, moonY: 560, moonR: 110 });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  curtainsFn(fr, ctx, 1, t);
  hang(ctx, 540, 640, 500, t, 3, (c) => moonPhase(fr, c, 0, 0, 120, 0.5, { glow: 1, face: true }), { swing: 1 });
}, { kind: 'curtain', dur: 1.0 });

// ---- Daksha's twenty-seven daughters, wed to the moon
plate(['daughters', 0, -0.3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1050, z0: 1.0, z1: 1.08 });
  court(fr, t, S);
  puppet(fr, S.rig.daksha, [[0, 'bless']], t, 540, 1385, 1.05, { seed: 4 });
}, { kind: 'curtain', dur: 1.0 });
plate(['daughters', 3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1000, z0: 1.0, z1: 1.05 });
  palace(fr, t, S);
  const { ctx } = fr;
  // twenty-seven paper stars light one by one across the arches
  const lit = inv(sh.t0, sh.t0 + 1.6, t) * 27;
  for (let i = 0; i < 27; i++) {
    const row = Math.floor(i / 9), col = i % 9;
    hang(ctx, 90 + col * 112, 480 + row * 120 + (col % 2) * 30, 480 + row * 120, t, 50 + i, (c) => paperStar(fr, c, 0, 0, 22, clamp(lit - i)), { swing: 2 });
  }
  for (let i = 0; i < 5; i++) puppet(fr, S.wives[i], 'namaste', t, 150 + i * 195, 1560, 0.62, { seed: 10 + i, halo: 0.35 });
});
plate(['daughters', 6], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1050, z0: 1.0, z1: 1.06 });
  palace(fr, t, S);
  const { ctx } = fr;
  // a marriage canopy of marigold strings above the moon and his brides
  for (let k = 0; k < 7; k++) {
    const x = 160 + k * 127;
    hang(ctx, x, 760 + Math.sin(k) * 20, 360, t, 70 + k, (c) => { for (let y = -300; y < 0; y += 22) { c.beginPath(); c.arc(0, y, 9, 0, TAU); c.fillStyle = y % 44 ? '#efa93a' : '#e0662a'; c.fill(); } }, { swing: 2, thread: false });
  }
  for (let i = 0; i < 4; i++) puppet(fr, S.wives[i + 1], 'namaste', t, i < 2 ? 120 + i * 150 : 810 + (i - 2) * 150, 1580, 0.6, { seed: 20 + i, flip: i >= 2, halo: 0.3 });
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 0.5, 'bless']], t, 540, 1560, 0.82, { seed: 5, haloColor: '#dfeeff', halo: 0.7 });
});
plate(['daughters', 10], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 760, z0: 1.0, z1: 1.1 });
  nightStage(fr, t, S, { moon: 0.5, moonX: 540, moonY: 560, moonR: 260, clouds: true, floor: 1560 });
  puppet(fr, S.rig.chandra, 'bless', t, 540, 1560, 1.45, { seed: 5, haloColor: '#dfeeff', halo: 0.8 });
});

// ---- the moon loves only Rohini
plate(['rohini', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.05 });
  nightStage(fr, t, S, { moon: null, floor: 1560, clouds: false });
  const { ctx } = fr;
  const pick = smooth(inv(sh.t0 + 1.4, sh.t0 + 2.4, t));
  for (let i = 0; i < 27; i++) {
    const a = Math.PI * (0.08 + 0.84 * i / 26);
    const x = 540 + Math.cos(a) * 430, y = 860 - Math.sin(a) * 520;
    hang(ctx, x, y, y + 40, t, 90 + i, (c) => paperStar(fr, c, 0, 0, i === 17 ? 30 : 20, i === 17 ? 0.6 + 0.4 * pick : 0.75 - 0.45 * pick, { color: i === 17 ? '#f2a7a0' : '#e7b844' }), { swing: 2 });
  }
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 1.2, 'lookUp']], t, 540, 1560, 1.0, { seed: 5, haloColor: '#dfeeff', halo: 0.6 });
});
plate(['rohini', 8], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 820, z0: 1.05, z1: 1.14 });
  palace(fr, t, S, { warm: '#f2a7a0' });
  const { ctx } = fr;
  hang(ctx, 540, 520, 520, t, 107, (c) => paperStar(fr, c, 0, 0, 44, 1, { color: '#f2a7a0' }), { swing: 1.4 });
  puppet(fr, S.rohini, 'namaste', t, 540, 1560, 1.3, { seed: 7, haloColor: '#ffc0b0', halo: 0.75 });
});
plate(['rohini', 11], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.07 });
  nightStage(fr, t, S, { moon: 0.5, moonX: 540, moonY: 470, moonR: 150, floor: 1560 });
  const { ctx } = fr;
  // a swing hung from the sky, the two of them on it, the other stars dim
  const sw = Math.sin((t - sh.t0) * 1.4) * 0.06;
  ctx.save(); ctx.translate(540, 300); ctx.rotate(sw); ctx.translate(-540, -300);
  for (const x of [330, 750]) { ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, 1260); ctx.strokeStyle = '#c9a25a'; ctx.lineWidth = 5; ctx.stroke(); }
  ctx.beginPath(); ctx.roundRect(300, 1250, 480, 30, 8); paint(ctx, '#a8731c', {}, { width: 3 });
  puppet(fr, S.rig.chandra, 'sit', t, 450, 1252, 0.8, { seed: 5, haloColor: '#dfeeff', halo: 0.6, board: false });
  puppet(fr, S.rohini, 'sit', t, 640, 1252, 0.78, { seed: 7, flip: true, haloColor: '#ffc0b0', halo: 0.5, board: false });
  ctx.restore();
});

// ---- the other twenty-six sisters, alone, go weeping to their father
plate(['sisters', 0, -0.3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1100, z0: 1.0, z1: 1.05 });
  nightStage(fr, t, S, { moon: 0.5, moonX: 880, moonY: 360, moonR: 70, floor: 1560, stars: 0.4 });
  const { ctx } = fr;
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 168;
    hang(ctx, x, 760 + (i % 2) * 40, 760, t, 120 + i, (c) => paperStar(fr, c, 0, 0, 18, 0.15), { swing: 1.4 });
    puppet(fr, S.wives[i + 1], [[0, { j: { ...POSES.stand.j, head: 18 }, face: { brow: 'sad', lookY: 1, open: 0.5 } }]], t, x, 1560, 0.6, { seed: 30 + i, halo: 0.15, haloColor: '#9fb0d0' });
  }
});
plate(['sisters', 6], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1100, z0: 1.0, z1: 1.06, x1: 600 });
  court(fr, t, S);
  puppet(fr, S.rig.daksha, 'stand', t, 760, 1385, 0.9, { seed: 4, flip: true });
  for (let i = 0; i < 3; i++) {
    const x = lerp(-120 + i * 150, 120 + i * 150, smooth(inv(sh.t0, sh.t1, t)));
    puppet(fr, S.wives[i + 2], [[0, { j: { ...POSES.stand.j, head: 16, armF: -30, foreF: -120 }, face: { brow: 'sad', open: 0.5 } }]], t, x, 1560, 0.66, { seed: 40 + i, halo: 0.2 });
  }
});

// ---- their complaint, and what it was about
plate(['complaint', 0, -0.3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1000, z0: 1.1, z1: 1.18 });
  court(fr, t, S);
  puppet(fr, S.wives[2], [[0, 'kneel'], [sh.t0 + 0.4, { j: { ...POSES.kneel.j, armF: -100, foreF: -30, head: -8 }, face: { brow: 'sad', open: 0.7 } }]], t, 460, 1560, 1.1, { seed: 41, halo: 0.4 });
});
plate(['complaint', 2], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 940, z0: 1.15, z1: 1.24 });
  court(fr, t, S);
  puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.6, { j: { ...POSES.stand.j, head: 8 }, face: { brow: 'stern' } }]], t, 540, 1385, 1.05, { seed: 4, flip: true });
});
plate(['complaint', 7], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1000, z0: 1.0, z1: 1.05 });
  const { ctx } = fr;
  cloth(fr, t, { floor: 1490 });
  silhouette(fr, (c) => {
    S.rig.chandra.draw(c, S.rig.chandra.plant({ ...POSES.sit, root: { x: 440, y: 0, scale: 0.9 } }, 1300), { mono: '#140d07' });
    S.rohini.draw(c, S.rohini.plant({ ...POSES.sit, root: { x: 660, y: 0, scale: 0.88, flip: true } }, 1300), { mono: '#140d07' });
    c.save(); c.translate(550, 560); c.beginPath(); c.arc(0, 0, 90, 0, TAU); c.fillStyle = '#140d07'; c.fill(); c.restore();
  });
  frameScreen(fr, t, { floor: 1490 });
  void ctx;
});

// ---- the curse
plate(['curse', 0, -0.3], (fr, t, S, sh) => {
  const anger = smooth(inv(sh.t0, sh.t0 + 1.2, t));
  push(fr, sh, t, { cy: 880, z0: 1.12, z1: 1.26 });
  court(fr, t, S, { anger });
  puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.5, { j: { ...POSES.stand.j, armF: -40, foreF: -60, head: -6, torso: -4 }, face: { brow: 'stern', mouth: 0.3 } }]], t, 540, 1385, 1.15, { seed: 4, flip: true, haloColor: '#ff6a3a', halo: 0.5 + 0.4 * anger });
});
plate(['curse', 5], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.06 });
  const { ctx } = fr;
  sky(ctx, '#1a0606', '#4a1010', '#1a0808');
  starfield(fr, ctx, t, 3, { n: 60, alpha: 0.5 });
  boards(ctx, 1560, { color: '#2a1410' });
  const p = puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.4, 'point']], t, 250, 1560, 0.95, { seed: 4, haloColor: '#ff6a3a', halo: 0.7 });
  const strike = 44.9;
  const k = smooth(inv(strike - 0.5, strike, t));
  puppet(fr, S.rig.chandra, [[0, 'stand'], [strike, { j: { ...POSES.stand.j, torso: 14, head: 14, armF: -30, foreF: -110 }, face: { brow: 'sad', open: 0.4 } }]], t, 800, 1560, 0.95, { seed: 5, flip: true, haloColor: '#dfeeff', halo: 0.6 * (1 - 0.6 * k) });
  const hand = S.rig.daksha.point(p, 'handF', [0, 40]);
  bolt(fr, ctx, hand, [790, 980], t, inv(strike - 0.5, strike, t) * (t < strike + 1.0 ? 1 : 0));
  if (t > strike) glowDisc(fr, ctx, 790, 980, 300, '#ff5a2a', 0.6 * (1 - inv(strike, strike + 1.0, t)));
});
plate(['curse', 12], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 820, z0: 1.15, z1: 1.25 });
  nightStage(fr, t, S, { moon: 0.5, moonX: 540, moonY: 560, moonR: 220, floor: 1560, glow: 0.6, stars: 0.5 });
  const p = puppet(fr, S.rig.chandra, [[0, { j: { ...POSES.stand.j, torso: 14, head: 14, armF: -30, foreF: -110 }, face: { brow: 'sad', open: 0.4 } }]], t, 540, 1560, 1.3, { seed: 5, haloColor: '#9fb0d0', halo: 0.4 });
  const [cx, cy] = S.rig.chandra.point(p, 'torso', [0, -60]);
  sickness(fr, fr.ctx, cx, cy, 300, smooth(inv(sh.t0, sh.t0 + 0.8, t)), t);
});

// ---- the light goes, night by night
plate(['wane', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 760, z0: 1.2, z1: 1.3 });
  const dim = smooth(inv(sh.t0, sh.t1, t));
  nightStage(fr, t, S, { moon: 0.5 - 0.15 * dim, moonX: 540, moonY: 560, moonR: 200, floor: 1560, glow: 1 - 0.6 * dim, stars: 0.6 });
  const p = puppet(fr, S.rig.chandra, [[0, { j: { ...POSES.stand.j, head: 18, torso: 8 }, face: { brow: 'sad', lookY: 1, open: 0.5 } }]], t, 540, 1560, 1.35, { seed: 5, haloColor: '#9fb0d0', halo: 0.6 * (1 - dim) });
  const [cx, cy] = S.rig.chandra.point(p, 'torso', [0, -60]);
  sickness(fr, fr.ctx, cx, cy, 320, 0.7, t);
});
plate(['wane', 6], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.04 });
  const { ctx } = fr;
  sky(ctx, '#05070f', '#0e1430', '#1a1a2a');
  starfield(fr, ctx, t, 29, { n: 160, alpha: 0.8 });
  // night after night: five moons on threads, each thinner, lighting in turn
  for (let i = 0; i < 4; i++) {
    const on = smooth(inv(sh.t0 + i * 0.45, sh.t0 + i * 0.45 + 0.5, t));
    hang(ctx, 260 + i * 187, 820 + Math.sin(i * 1.7) * 50, 560, t, 140 + i, (c) => { c.globalAlpha = 0.25 + 0.75 * on; moonPhase(fr, c, 0, 0, 66, 0.5 + 0.12 * i, { glow: 0.6 * on }); }, { swing: 1.6 });
  }
  proscenium(ctx, t, { color: '#3a1020' });
});

// ---- the world withers with him
plate(['world', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1100, z0: 1.0, z1: 1.06 });
  fields(fr, t, S, { wilt: 0.1 + 0.6 * smooth(inv(sh.t0, sh.t1, t)), moon: 0.85 });
  proscenium(fr.ctx, t, { color: '#3a1a10' });
});
plate(['world', 8], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1450, z0: 1.6, z1: 1.75 });
  fields(fr, t, S, { wilt: 0.6 + 0.4 * smooth(inv(sh.t0, sh.t1, t)), moon: 0.9 });
});
plate(['world', 13], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1150, z0: 1.0, z1: 1.06 });
  fields(fr, t, S, { wilt: 1, moon: 0.93, crops: true });
  puppet(fr, S.villager, 'sitTired', t, 380, 1640, 0.85, { seed: 60, halo: 0.2 });
  puppet(fr, S.villager2, [[0, { j: { ...POSES.stand.j, head: 18, torso: 10 }, face: { brow: 'sad', lookY: 1, open: 0.5 } }]], t, 700, 1640, 0.82, { seed: 61, flip: true, halo: 0.2 });
  proscenium(fr.ctx, t, { color: '#3a1a10' });
});

// ---- the gods plead; Daksha's word cannot be undone
plate(['gods', 0, -0.3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1000, z0: 1.0, z1: 1.05 });
  cloth(fr, t, { floor: 1490 });
  const u = smooth(inv(sh.t0, sh.t1 + 0.6, t));
  silhouette(fr, (c) => {
    for (let i = 0; i < 4; i++) {
      const rig = S.devas[i];
      rig.draw(c, rig.plant({ ...POSES.stand, root: { x: lerp(-200, 300, u) + i * 120, y: 0, scale: 0.62 } }, 1380), { mono: '#140d07' });
    }
    S.rig.daksha.draw(c, S.rig.daksha.plant({ ...POSES.stand, root: { x: 880, y: 0, scale: 0.72, flip: true } }, 1380), { mono: '#140d07' });
  });
  frameScreen(fr, t, { floor: 1490 });
});
plate(['gods', 6], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1050, z0: 1.0, z1: 1.06 });
  court(fr, t, S);
  puppet(fr, S.rig.daksha, 'stand', t, 800, 1385, 0.88, { seed: 4, flip: true });
  for (let i = 0; i < 3; i++) puppet(fr, S.devas[i], 'namaste', t, 160 + i * 170, 1560, 0.68, { seed: 70 + i, halo: 0.35 });
});
plate(['word', 0, -0.3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.15, z1: 1.24 });
  court(fr, t, S, { anger: 0.3 });
  puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.4, { j: { ...POSES.stand.j, armF: -150, foreF: -30, head: -4 }, face: { brow: 'stern' } }]], t, 540, 1385, 1.15, { seed: 4, flip: true, haloColor: '#ff7a4a', halo: 0.6 });
});
plate(['word', 3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.06 });
  const { ctx } = fr;
  sky(ctx, '#1a0606', '#3a1010', '#120606');
  motes(ctx, fr, t, 5, { n: 30, color: '#ff9a6a' });
  // the word, a seal of fire that does not break
  const a = smooth(inv(sh.t0, sh.t0 + 0.6, t));
  ctx.save(); ctx.translate(540, 900);
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, 160 + k * 40, 0, TAU); ctx.strokeStyle = rgba('#ff7a3a', 0.5 * a / (k + 1)); ctx.lineWidth = 6; ctx.stroke(); }
  ctx.restore();
  glowDisc(fr, ctx, 540, 900, 380, '#ff5a2a', 0.5 * a);
  glowText(fr, ctx, 'वचन', 540, 900, 170, { color: '#ffcf7a', alpha: a });
  proscenium(ctx, t, { color: '#4a0e10' });
});

// ---- Brahma shows the way to Prabhasa
plate(['brahma', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.06 });
  const { ctx } = fr;
  sky(ctx, '#1a120c', '#3a2616', '#1a0e08');
  motes(ctx, fr, t, 9, { n: 30 });
  hang(ctx, 540, 900, 900, t, 37, (c) => pothi(fr, c, 760, 'शिव पुराण', t, { glow: 1, open: smooth(inv(sh.t0, sh.t1, t)) }), { swing: 1.2 });
  proscenium(ctx, t, { color: '#4a0e10' });
});
plate(['brahma', 5], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1000, z0: 1.05, z1: 1.12 });
  const { ctx } = fr;
  sky(ctx, '#2a1a3a', '#6a3a3a', '#2a1a1a');
  starfield(fr, ctx, t, 41, { n: 60, alpha: 0.6 });
  // a lotus under the creator
  ctx.save(); ctx.translate(540, 1560);
  for (let k = -3; k <= 3; k++) { ctx.save(); ctx.rotate(k * 0.32); ctx.beginPath(); ctx.ellipse(0, -60, 50, 110, 0, 0, TAU); paint(ctx, k % 2 ? '#f2a7a0' : '#e88a8a', {}, { width: 2.4 }); ctx.restore(); }
  ctx.restore();
  glowDisc(fr, ctx, 540, 1100, 520, '#ffd9a0', 0.35);
  puppet(fr, S.rig.brahma, [[0, 'stand'], [sh.t0 + 0.5, 'point']], t, 540, 1540, 1.15, { seed: 8, board: false, haloColor: '#ffd27a', halo: 0.7 });
  proscenium(ctx, t, { color: '#4a0e10' });
});
plate(['brahma', 9], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.08, x1: 470 });
  const { ctx } = fr;
  // a painted map: the coast of the west, the Sarasvati, and a lantern at Prabhasa
  sky(ctx, '#3a2a18', '#5a4426', '#2a1e10');
  ctx.beginPath(); ctx.moveTo(1200, -100); ctx.bezierCurveTo(820, 300, 900, 700, 640, 980); ctx.bezierCurveTo(520, 1100, 380, 1180, 300, 1380); ctx.bezierCurveTo(240, 1560, 420, 1760, 380, 2100); ctx.lineTo(-200, 2100); ctx.lineTo(-200, -100); ctx.closePath();
  ctx.fillStyle = rgba('#1e2a3a', 0.85); ctx.fill(); ctx.strokeStyle = rgba('#e8d3a0', 0.6); ctx.lineWidth = 3; ctx.stroke();
  ctx.font = '42px "Tiro Devanagari Hindi"'; ctx.fillStyle = rgba('#e8d3a0', 0.5); ctx.textAlign = 'center';
  ctx.fillText('पश्चिमी सागर', 220, 700);
  ctx.beginPath(); ctx.moveTo(1100, 400); ctx.bezierCurveTo(900, 700, 760, 900, 560, 1220);
  ctx.strokeStyle = rgba('#9fd7ff', 0.8); ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = rgba('#cfe6ff', 0.7); ctx.fillText('सरस्वती', 900, 640);
  const on = smooth(inv(sh.t0 + 0.3, sh.t0 + 1.0, t));
  hang(ctx, 520, 1200, 700, t, 141, (c) => shrineLantern(fr, c, 1.1, t, 1, on), { swing: 1.8 });
  glowText(fr, ctx, 'प्रभास', 520, 1400, 64, { alpha: on });
  proscenium(ctx, t, { color: '#4a0e10' });
});
plate(['brahma', 11], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1050, z0: 1.0, z1: 1.06 });
  seaShore(fr, t, S, { moon: 0.92, moonX: 820, moonY: 380, moonR: 80 });
}, dissolve(0.6));
plate(['brahma', 17], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1300, z0: 1.05, z1: 1.12 });
  seaShore(fr, t, S, { moon: 0.93, moonX: 820, moonY: 380, moonR: 80, river: false, linga: 0.2 });
});

// ---- the penance by the sea, months passing
plate(['tapas', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1150, z0: 1.0, z1: 1.06 });
  seaShore(fr, t, S, { moon: 0.94, moonX: 820, moonY: 380, moonR: 70, river: false, linga: 0.2 });
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 0.8, 'sit', 'inOut']], t, 300, 1640, 0.9, { seed: 5, haloColor: '#9fb0d0', halo: 0.3 });
}, dissolve(0.6));
plate(['tapas', 6], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.04 });
  const { ctx } = fr;
  // the sky turning: sun and moon trade places on their threads, again and again
  const spin = (t - sh.t0) * 2.2;
  sky(ctx, '#080c1e', '#1a2448', '#2a3050', 1100);
  starfield(fr, ctx, t, 19, { n: 160, y1: 1000 });
  ctx.save(); ctx.translate(540, 1100); ctx.rotate(spin * 0.25);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    ctx.save(); ctx.translate(Math.cos(a) * 520, Math.sin(a) * 520);
    if (i % 2) moonPhase(fr, ctx, 0, 0, 56, 0.93 + i * 0.008, { glow: 0.6 }); else { ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); paint(ctx, '#e8b53e', {}, { width: 3 }); glowDisc(fr, ctx, 0, 0, 120, '#ffcf6a', 0.4); }
    ctx.restore();
  }
  ctx.restore();
  lake(ctx, fr, -200, W + 200, 1100, H, t, 13, { top: '#1f3e5a', bottom: '#0b1a2a' });
  puppet(fr, S.rig.chandra, 'sit', t, 540, 1560, 0.8, { seed: 5, haloColor: '#9fb0d0', halo: 0.35, board: false });
  proscenium(ctx, t, { color: '#2a1028' });
});
plate(['tapas', 11], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.25, z1: 1.36 });
  seaShore(fr, t, S, { moon: 0.95, moonX: 820, moonY: 380, moonR: 70, river: false });
  puppet(fr, S.rig.chandra, [[0, { j: { ...POSES.sit.j, armB: -25, foreB: -114, armF: 25, foreF: 137, head: 6 }, face: { open: 0.05 } }]], t, 540, 1500, 1.15, { seed: 5, haloColor: '#dfeeff', halo: 0.5, board: false });
  mantra(fr, fr.ctx, 540, 700, t, sh.t0);
});

// ---- Shiva appears and changes the curse
plate(['shiva', 0, -0.9], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1100, z0: 1.0, z1: 1.04 });
  const rise = smooth(inv(95.0, 95.6, t));
  seaShore(fr, t, S, { moon: 0.95, moonX: 820, moonY: 380, moonR: 70, river: false, linga: 0.3 + rise });
  if (rise > 0) {
    const p = puppet(fr, S.rig.shiva, 'blessHigh', t, 540, 1420, 1.05, { seed: 9, haloColor: '#cfe6ff', halo: 0.9, board: false, alpha: rise });
    fr.ctx.save(); fr.ctx.globalAlpha = rise; shivaHead(fr, fr.ctx, S.rig.shiva, p, 0, t); fr.ctx.restore();
  }
});
plate(['shiva', 4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 820, z0: 1.2, z1: 1.3 });
  seaShore(fr, t, S, { moon: null, river: false });
  glowDisc(fr, fr.ctx, 540, 820, 600, '#cfe6ff', 0.35);
  const p = puppet(fr, S.rig.shiva, 'bless', t, 540, 1500, 1.25, { seed: 9, haloColor: '#cfe6ff', halo: 0.9, board: false });
  shivaHead(fr, fr.ctx, S.rig.shiva, p, 0, t);
  trident(fr.ctx, S.rig.shiva, p);
}, { kind: 'flash', dur: 0.5 });
plate(['shiva', 11], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.05 });
  nightStage(fr, t, S, { moon: null, floor: 1560, clouds: false });
  const { ctx } = fr;
  const turn = smooth(inv(sh.t0 + 0.6, sh.t0 + 2.0, t));
  const p = puppet(fr, S.rig.shiva, 'bless', t, 300, 1560, 0.9, { seed: 9, haloColor: '#cfe6ff', halo: 0.8 });
  shivaHead(fr, ctx, S.rig.shiva, p, 0, t);
  const cp = puppet(fr, S.rig.chandra, 'namaste', t, 780, 1560, 0.9, { seed: 5, flip: true, haloColor: '#dfeeff', halo: 0.3 + 0.5 * turn });
  const [cx, cy] = S.rig.chandra.point(cp, 'torso', [0, -60]);
  sickness(fr, ctx, cx, cy, 300, 1 - turn, t);
  if (turn > 0) { glowDisc(fr, ctx, cx, cy, 340, '#eaf2ff', 0.5 * turn); }
});

// ---- the boon: one fortnight waning, one waxing
plate(['boon', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.04 });
  const { ctx } = fr;
  sky(ctx, '#05070f', '#0e1430', '#1a1a2a');
  starfield(fr, ctx, t, 31, { n: 150 });
  const done = inv(sh.t0, sh.t0 + 4.4, t) * 30;
  for (let i = 0; i < 30; i++) {
    const a = -Math.PI / 2 + (i / 30) * TAU;
    const x = 540 + Math.cos(a) * 380, y = 960 + Math.sin(a) * 380;
    const on = clamp(done - i);
    ctx.save(); ctx.globalAlpha = 0.25 + 0.75 * on;
    moonPhase(fr, ctx, x, y, 30, 0.5 + i / 30, { glow: on * 0.6, ring: false });
    ctx.restore();
  }
  const big = 0.5 + clamp(done / 30);
  moonPhase(fr, ctx, 540, 960, 150, big, { glow: 1, face: true });
  proscenium(ctx, t, { color: '#2a1028' });
});
plate(['boon', 9], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.06 });
  seaShore(fr, t, S, { moon: (0.5 + (t - sh.t0) * 0.35) % 1, river: false, moonX: 540, moonY: 600, moonR: 140 });
});

// ---- Somnath
plate(['somnath', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1200, z0: 1.05, z1: 1.12 });
  const fade = smooth(inv(sh.t0 + 0.4, sh.t0 + 1.8, t));
  seaShore(fr, t, S, { moon: 0.5, moonX: 820, moonY: 380, moonR: 80, river: false, linga: 0.4 + 0.6 * fade });
  if (fade < 1) {
    const p = puppet(fr, S.rig.shiva, 'bless', t, 540, 1420, 1.0, { seed: 9, haloColor: '#cfe6ff', halo: 0.8 * (1 - fade), board: false, alpha: 1 - fade });
    fr.ctx.save(); fr.ctx.globalAlpha = 1 - fade; shivaHead(fr, fr.ctx, S.rig.shiva, p, 0, t); fr.ctx.restore();
  }
}, dissolve(0.7));
plate(['somnath', 6], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.07, x1: 430 });
  seaShore(fr, t, S, { moon: 0.5, moonX: 800, moonY: 380, moonR: 90, river: false, temple: smooth(inv(sh.t0, sh.t0 + 1.4, t)) });
});
plate(['somnath', 11], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.04 });
  const { ctx } = fr;
  sky(ctx, '#1a120c', '#3a2616', '#1a0e08');
  motes(ctx, fr, t, 21, { n: 40 });
  for (let i = 0; i < 12; i++) {
    const row = Math.floor(i / 4), col = i % 4;
    const x = 180 + col * 240, y = 520 + row * 430;
    hang(ctx, x, y, y, t, 200 + i, (c) => shrineLantern(fr, c, i === 0 ? 1.15 : 0.85, t, i, i === 0 ? smooth(inv(sh.t0 + 0.6, sh.t0 + 1.2, t)) : 0.12), { swing: 1.6 });
  }
  proscenium(ctx, t, { color: '#4a0e10' });
});

// ---- the light returns; Prabhasa named
plate(['prabhasa', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 820, z0: 1.15, z1: 1.25 });
  const back = smooth(inv(sh.t0, sh.t0 + 2.0, t));
  seaShore(fr, t, S, { moon: 0.5, moonX: 540, moonY: 420, moonR: 120 + 40 * back, river: false });
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 0.6, 'blessHigh']], t, 540, 1600, 1.3, { seed: 5, haloColor: '#eaf2ff', halo: 0.4 + 0.6 * back, board: false });
});
plate(['prabhasa', 6], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.05 });
  seaShore(fr, t, S, { moon: 0.5, moonX: 540, moonY: 420, moonR: 140, river: true, temple: 1 });
  glowText(fr, fr.ctx, 'प्रभास', 540, 860, 150, { alpha: smooth(inv(sh.t0 + 1.6, sh.t0 + 2.6, t)) });
});

// ---- the crescent on Shiva's head, as tradition tells
plate(['crescent', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1000, z0: 1.0, z1: 1.05 });
  cloth(fr, t, { floor: 1490 });
  silhouette(fr, (c) => {
    const p = S.rig.shiva.plant({ ...POSES.bless, root: { x: 540, y: 0, scale: 0.95 } }, 1380);
    S.rig.shiva.draw(c, p, { mono: '#140d07' });
    shivaHead({ emissive() {}, ctx: c }, c, S.rig.shiva, p, 0, t);
  });
  frameScreen(fr, t, { floor: 1490 });
}, dissolve(0.5));
plate(['crescent', 4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 1120, z0: 1.3, z1: 1.42 });
  nightStage(fr, t, S, { moon: null, floor: 1560, clouds: false });
  const p = puppet(fr, S.rig.shiva, 'bless', t, 540, 1560, 1.3, { seed: 9, haloColor: '#cfe6ff', halo: 0.8 });
  const set = smooth(inv(sh.t0 + 0.4, sh.t0 + 2.4, t));
  // the moon comes down on its thread and becomes the crescent in his hair
  const [hx, hy] = S.rig.shiva.point(p, 'head', [-2, -34]);
  if (set < 1) hang(fr.ctx, lerp(hx + 140, hx + 34, set), lerp(hy - 420, hy - 14, set), lerp(300, 620, set), t, 2, (c) => { c.globalAlpha = 1 - set * set; moonPhase(fr, c, 0, 0, lerp(80, 36, set), 0.12, { glow: 0.8 }); }, { swing: 0.6 });
  shivaHead(fr, fr.ctx, S.rig.shiva, p, smooth(inv(0.6, 1, set)), t);
});

// ---- and truly: twenty-seven nights, twenty-seven stars
plate(['truly', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.04 });
  const { ctx } = fr;
  sky(ctx, '#03050d', '#0a1028', '#141a30');
  starfield(fr, ctx, t, 47, { n: 260 });
  moonPhase(fr, ctx, 540, 900, 110, 0.5, { glow: 1, face: true, ring: false });
}, dissolve(0.6));
plate(['truly', 3], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.03 });
  starWheel(fr, t, sh, { travel: inv(sh.t0, 138.5, t) });
});
plate(['truly', 16], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.05, z1: 1.1 });
  starWheel(fr, t, sh, { travel: inv(sh.t0, sh.t1, t) * 0.25, step: true });
});
plate(['truly', 21], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 960, z0: 1.0, z1: 1.05 });
  starWheel(fr, t, sh, { travel: 0, wives: smooth(inv(sh.t0 + 0.6, sh.t0 + 2.2, t)), S });
});

// ---- look at tonight's moon
plate(['ask', 0, -0.4], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.05 });
  const { ctx } = fr;
  sky(ctx, '#05070f', '#141c3a', '#2a2a3a', 1300);
  starfield(fr, ctx, t, 53, { n: 140, y1: 1100 });
  moonPhase(fr, ctx, 700, 500, 110, 0.32, { glow: 1, face: true });
  // a town's rooftops, a family on a terrace looking up
  ctx.fillStyle = '#0d0f1a';
  ctx.beginPath(); ctx.moveTo(-100, H);
  for (const [x, y] of [[-100, 1300], [120, 1300], [120, 1220], [300, 1220], [300, 1340], [460, 1340], [460, 1180], [520, 1140], [580, 1180], [580, 1360], [800, 1360], [800, 1260], [1180, 1260]]) ctx.lineTo(x, y);
  ctx.lineTo(1180, H); ctx.closePath(); ctx.fill();
  for (const [x, y] of [[200, 1260], [370, 1380], [690, 1400], [960, 1300]]) { ctx.fillStyle = '#ffcf6a'; ctx.fillRect(x, y, 22, 30); glowDisc(fr, ctx, x + 11, y + 15, 50, '#ffcf6a', 0.4); }
  puppet(fr, S.villager, 'lookUp', t, 640, 1360, 0.42, { seed: 60, board: false, halo: 0.2, flip: false });
  puppet(fr, S.wives[4], 'lookUp', t, 720, 1360, 0.38, { seed: 62, board: false, halo: 0.2 });
});
plate(['ask', 8], (fr, t, S, sh) => {
  push(fr, sh, t, { cy: 900, z0: 1.0, z1: 1.08 });
  const { ctx } = fr;
  sky(ctx, '#05070f', '#141c3a', '#1a1a2a');
  starfield(fr, ctx, t, 59, { n: 160 });
  const u = t - sh.t0;
  moonPhase(fr, ctx, 540, 900, 260, u < 1.4 ? 0.7 : 0.3, { glow: 1, face: true });
  glowText(fr, ctx, u < 1.4 ? '↓' : '↑', 540, 1300, 120, { color: '#efc458', alpha: 0.8, font: 'Poppins' });
});

// ---- the curtain
plate(['curtain', 0, -0.5], (fr, t, S, sh) => {
  const { ctx } = fr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  seaShore(fr, t, S, { moon: 0.5, moonX: 760, moonY: 420, moonR: 110, river: false, temple: 1 });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const close = smooth(inv(sh.t0 + 2.6, sh.t0 + 4.6, t));
  curtainsFn(fr, ctx, close, t, { title: close > 0.98 ? { text: 'सूत्रधार' } : null });
}, dissolve(0.8));

/** The ring of twenty-seven nakshatras and the moon walking round it. */
function starWheel(fr, t, sh, { travel = 0, step = false, wives = 0, S = null } = {}) {
  const { ctx } = fr;
  sky(ctx, '#03050d', '#0a1028', '#141a30');
  starfield(fr, ctx, t, 47, { n: 200, alpha: 0.6 });
  const R = 400, cx = 540, cy = 960;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.strokeStyle = rgba('#e8d3a0', 0.25); ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.stroke(); ctx.setLineDash([]);
  let pos = travel * 27;
  if (step) pos = Math.floor(pos * 4) + smooth((pos * 4) % 1);
  for (let i = 0; i < 27; i++) {
    const a = -Math.PI / 2 + (i / 27) * TAU;
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    const near = clamp(1 - Math.abs(((pos - i) % 27 + 27) % 27) * 0.9);
    if (wives > 0 && S) {
      ctx.save(); ctx.globalAlpha = wives;
      const rig = i === 3 ? S.rohini : S.wives[i % S.wives.length];
      rig.draw(ctx, rig.plant({ ...POSES.namaste, root: { x, y: 0, scale: 0.16, flip: Math.cos(a) > 0 } }, y + 40), {});
      ctx.restore();
      ctx.save(); ctx.globalAlpha = 1 - wives; paperStar(fr, ctx, x, y, 14, 0.6); ctx.restore();
    } else paperStar(fr, ctx, x, y, 14 + 8 * near, 0.4 + 0.6 * near);
  }
  const ma = -Math.PI / 2 + (pos / 27) * TAU;
  moonPhase(fr, ctx, cx + Math.cos(ma) * (R - 70), cy + Math.sin(ma) * (R - 70), 40, (0.5 + pos / 27) % 1, { glow: 1, ring: false });
  if (wives === 0) glowText(fr, ctx, String(Math.min(27, Math.max(1, Math.round(pos)))), cx, cy, 160, { color: '#efc458', alpha: 0.85, font: 'Rozha One' });
  else moonPhase(fr, ctx, cx, cy, 130, 0.5, { glow: 1, face: true });
  proscenium(ctx, t, { color: '#2a1028' });
}

// ------------------------------------------------------------------ the film

const FILM = {
  fps: 30,
  duration: 158.0,
  seed: 20261220,
  shots: [],
  setup(data) {
    const cues = data?.cues || [];
    const words = {};
    for (const c of cues) words[c.id] = c.phrases.flatMap((p) => p.words);
    const at = (a) => {
      if (typeof a === 'number') return a;
      const [line, w, dt = -0.12] = a;
      const ws = words[line];
      if (!ws || !ws[w]) throw new Error(`no word ${w} in line ${line}`);
      return ws[w][1] + dt;
    };
    const shots = PLATES.map((p) => ({ t0: Math.max(0, at(p.at)), in: p.in, draw: p.draw }));
    shots[0].t0 = 0;
    shots.forEach((s, i) => { s.t1 = i + 1 < shots.length ? shots[i + 1].t0 : FILM.duration; });
    for (const s of shots) { const d = s.draw; s.draw = (fr, t, S) => d(fr, t, S, s); }
    FILM.shots = shots;
    const texts = (data?.timeline?.texts || []).filter((x) => x.kind !== 'title').map((tx) => ({ ...tx, ...(cues.find((q) => q.id === tx.id) || {}) }));
    const rig = { chandra: humanoid(CAST.chandra), daksha: humanoid(CAST.daksha), brahma: humanoid(CAST.brahma), shiva: humanoid(CAST.shiva) };
    return {
      rig,
      rohini: humanoid(CAST.wife(0, { rohini: true })),
      wives: Array.from({ length: 9 }, (_, k) => humanoid(CAST.wife(k + 1))),
      devas: Array.from({ length: 4 }, (_, k) => humanoid(CAST.deva(k))),
      villager: humanoid({ id: 'villager', skin: '#b98a5a', hair: { color: '#1d1611' }, face: { moustache: 1 }, garment: { color: '#c9b48a', border: '#8a6a3a', pleat: '#8a6a3a' } }),
      villager2: humanoid({ id: 'villager2', female: true, skin: '#c99868', hair: { color: '#1d1611', length: 200 }, face: { noseRing: true }, garment: { color: '#8a5a3a', border: '#c9a25a', pleat: '#c9a25a' } }),
      texts,
    };
  },
  finish() {
    return { focus: [0.5, 0.5], bloom: 0.85, vignette: 1.05, warmth: 0.6 };
  },
  overlay(fr, t, S) {
    fr.ctx.setTransform(1, 0, 0, 1, 0, 0);
    captions(fr.ctx, t, S.texts, caption);
    // the title: on the closed curtain, in the house title face
    const ti = 10.16;
    if (t > ti - 0.2 && t < ti + 2.6) {
      const a = envelope(t, ti - 0.2, ti + 2.6, 0.35, 0.4);
      const { ctx } = fr;
      ctx.save(); ctx.globalAlpha = a;
      ctx.font = '132px "Rozha One"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 10; ctx.strokeStyle = '#3a0c0c'; ctx.strokeText('चंद्रमा का श्राप', W / 2, H * 0.62);
      ctx.fillStyle = '#efc458'; ctx.fillText('चंद्रमा का श्राप', W / 2, H * 0.62);
      ctx.restore();
    }
  },
};

export default FILM;
