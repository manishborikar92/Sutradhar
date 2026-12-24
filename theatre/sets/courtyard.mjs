// A temple courtyard at night: the moon over a carved spire, a low wall with its row of lamps, worn
// flagstones, and the bilva tree whose leaves are Shiva's own. Painted in layers of depth; the moon lights
// every puppet that stands in it. The linga and the canopy over it are props/worship.mjs.
import { W, H } from '../core/frame.mjs';
import { prng, drift, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient } from '../props/sky.mjs';
import { flame } from '../props/lamps.mjs';
import { glowDisc } from '../props/sky.mjs';
import { nagaraTemple } from '../props/temple.mjs';
import { bilva } from '../props/worship.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW } from '../stage/depth.mjs';
import { moonSky, glowAt } from './forest.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const MUTE = { emissive() {}, appear() {} }; // a painted layer holds no glow and no one's face

function spires(c, y, x, s, lit) {
  c.save(); nagaraTemple(MUTE, c, x, y, s, { t: 2, lit, stone: tint('#7a6a86', '#b8946a', lit * 0.6) }); c.restore();
  c.fillStyle = fall(c, y - 420 * U, y + 20 * U, [[0, 'rgba(120,130,170,0)'], [1, 'rgba(120,130,170,0.42)']]); c.fillRect(-PAD, y - 420 * U, LW, 440 * U);
}

/** The wall round the court, with a niche for a lamp every few feet. */
const NICHE = 176 * U;
function wall(c, y) {
  const top = y - 250 * U;
  c.fillStyle = fall(c, top, y + 60 * U, [[0, '#6a5a6e'], [1, '#33283e']]); c.fillRect(-PAD, top, LW, H + PAD - top);
  c.fillStyle = '#85718a'; c.fillRect(-PAD, top - 26 * U, LW, 30 * U); c.strokeStyle = INK; c.lineWidth = 3.4; c.strokeRect(-PAD, top - 26 * U, LW, 30 * U);
  const r = prng(12);
  for (let row = 0; row < 5; row++) for (let x = -PAD - (row % 2) * 70 * U; x < W + PAD; x += 150 * U) { c.fillStyle = rgba(r() < 0.5 ? '#8a7690' : '#241a30', 0.16); c.fillRect(x + 4, top + (14 + row * 54) * U, 142 * U, 48 * U); c.strokeStyle = rgba(INK, 0.4); c.lineWidth = 2; c.strokeRect(x + 4, top + (14 + row * 54) * U, 142 * U, 48 * U); }
  for (let x = W / 2 - NICHE * 6.5; x < W + PAD; x += NICHE) { c.beginPath(); c.moveTo(x - 30 * U, y - 90 * U); c.lineTo(x - 30 * U, y - 150 * U); c.quadraticCurveTo(x, y - 200 * U, x + 30 * U, y - 150 * U); c.lineTo(x + 30 * U, y - 90 * U); c.closePath(); c.fillStyle = '#1c1220'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); }
}

function flags(c, ground, warm) {
  const top = ground - 90 * U;
  c.fillStyle = fall(c, top, H + 60 * U, [[0, '#6e6072'], [0.35, '#4c4052'], [1, '#1c1522']]); c.fillRect(-PAD, top, LW, H + PAD - top);
  c.save(); c.translate(...warm); c.scale(1, 0.32); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 640 * U, '#ffb45a', 0.62); c.restore();
  const r = prng(77);
  for (let row = 0, y = top; y < H + PAD; row++) { // stones laid in rows that widen towards the eye
    const h = (26 + row * 15) * U, w = (120 + row * 46) * U;
    c.strokeStyle = rgba(INK, 0.6); c.lineWidth = 2 + row * 0.3; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.stroke();
    c.strokeStyle = 'rgba(255,224,180,0.16)'; c.beginPath(); c.moveTo(-PAD, y + 3); c.lineTo(W + PAD, y + 3); c.stroke();
    for (let x = W / 2 - w * Math.ceil((W / 2 + PAD) / w) - (row % 2) * w * 0.5; x < W + PAD; x += w) {
      c.fillStyle = rgba(r() < 0.5 ? '#8a7a86' : '#1a121e', r() * 0.16); c.fillRect(x, y, w, h);
      const dx = (x - W / 2) * 0.03; c.strokeStyle = rgba(INK, 0.5); c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + h); c.stroke();
    }
    y += h;
  }
  for (let i = 0; i < 46 * MANY; i++) { c.save(); c.translate(-PAD + r() * LW, ground + (-40 + r() * 400) * U); c.rotate(r() * 6); bilva(c, (15 + r() * 12) * U, tint('#4f7a46', '#a8b060', r() * 0.5)); c.restore(); }
}

/**
 * The courtyard. ground: where the floor lies (stand the puppets a little below it). moon: where the light
 * comes from. warm: where the lamps before the linga warm the floor. spire: the temple's place and size
 * [x, scale]. lamps: 0..1, how many of the wall's lamps still burn (they go out from the middle outward).
 */
export function courtyard(fr, t, { ground = H * 0.76, moon = [W * 0.24, H * 0.2], warm = [W / 2, ground + 40 * U], spire = [W * 0.72, 0.86], lamps = 1 } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, y = ground - 90 * U, on = lamps > 0.02;
  lay(fr, 0.06, painted(`forest sky ${moon}`, (p) => moonSky(p, moon)));
  fr.emissive((l) => { view(l, fr.cam, 0.06); const m = l.getTransform(); l.setTransform(m.a / 4, m.b / 4, m.c / 4, m.d / 4, m.e / 4, m.f / 4); glowAt(l, ...moon, 400 * U, '#ffe0a0', 0.5); });
  const temple = (lit) => painted(`court spires ${y} ${spire} ${lit}`, (p) => spires(p, y - 150 * U, spire[0], spire[1] * U, lit));
  lay(fr, 0.3, temple(0));
  if (on) { c.save(); c.globalAlpha = Math.min(1, lamps * 1.4); lay(fr, 0.3, temple(1)); c.restore(); }
  lay(fr, 0.66, painted(`court wall ${y}`, (p) => wall(p, y)));
  view(c, fr.cam, 0.66);
  for (let k = 0; k < 14; k++) {
    const x = W / 2 + (k - 6.5) * NICHE, near = Math.abs(k - 6.5) / 6.5, lit = Math.max(0, Math.min(1, (lamps * 1.25 - (1 - near)) * 5));
    if (lit <= 0) continue;
    c.save(); c.translate(x, y - 96 * U); c.globalAlpha *= lit; flame(c, 26 * U, t, 300 + k); c.restore(); glowDisc(fr, c, x, y - 116 * U, 96 * U, '#ffb45a', 0.8 * lit);
  }
  view(c, fr.cam, 1);
  lay(fr, 1, painted(`court floor ${ground} ${warm}`, (p) => flags(p, ground, warm)));
  moonlight(fr, moon, { warm: 0.4 });
}

/** Branches of the bilva tree across the top of the picture, moving. Drawn after the puppets. */
export function bilvaBranches(fr, t, { seed = 6, n = 74, side = 1, depth = 1.14 } = {}) {
  const c = fr.ctx, r = prng(seed);
  view(c, fr.cam, depth);
  const X = (u) => (side > 0 ? W - u * W : u * W);
  c.strokeStyle = '#2a1c1c'; c.lineCap = 'round';
  for (const [x0, y0, x1, y1, w] of [[-0.12, 40, 0.5, 190, 30], [0.1, 90, 0.26, 330, 16], [0.3, 140, 0.72, 120, 14]]) { c.lineWidth = w * U; c.beginPath(); c.moveTo(X(x0), y0 * U); c.quadraticCurveTo(X((x0 + x1) / 2), (y0 - 30) * U, X(x1), y1 * U); c.stroke(); }
  for (let i = 0; i < n; i++) {
    const u = -0.1 + r() * 0.95, d = r();
    c.save(); c.translate(X(u), (-50 + r() * (170 + 260 * Math.max(0, 0.55 - u))) * U); c.rotate((r() - 0.5) * 1.2 + drift(seed + i, t, 0.5) * 0.18);
    bilva(c, (46 + r() * 26) * U, tint(shade('#38643c', d * 0.3 - 0.2), '#f2e0a0', d * d * 0.35)); c.restore();
  }
  view(c, fr.cam, 1);
}

/** The lamp-lit foreground: brass lamps at the lens, out of focus. Drawn last. */
export function nearLamps(fr, t, { sides = [-1, 1] } = {}) {
  const c = fr.ctx;
  view(c, fr.cam, 1.3);
  for (const s of sides) {
    const x = s < 0 ? 40 * U : W - 40 * U, y = H - 40 * U;
    c.save(); c.translate(x, y); c.beginPath(); c.ellipse(0, 30 * U, 120 * U, 60 * U, 0, 0, TAU); c.fillStyle = '#2c1a16'; c.fill(); c.translate(0, -16 * U); flame(c, 64 * U, t, 500 + s); c.restore();
    glowDisc(fr, c, x, y - 60 * U, 240 * U, '#ffb04a', 0.75);
  }
  view(c, fr.cam, 1);
}
