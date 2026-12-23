// What is made, offered and given: a clay Shiva shaped by hand, a garland, a god's weapon; and those
// who are thought of rather than met, seen in the light above.
import { clamp, lerp, rgba, shade, prng, drift, TAU } from '../core/math.mjs';
import { INK, paint, topLight, curve, line } from '../rig/paint.mjs';
import { posed } from '../stage/puppet.mjs';
import { glowDisc } from './sky.mjs';
import { flame } from './lamps.mjs';
import { marigolds } from './flora.mjs';

/** A garland carried by its middle: two loops of marigolds hanging from (0, 0). s: its drop. */
export function garlandHeld(c, s, t = 0, opts = {}) {
  const w = s * 0.34, sway = drift(23, t, 0.7) * s * 0.05, half = (k) => Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [k * w * Math.sin(a) + sway * (i / 12), s * (1 - Math.cos(a)) / 2]; });
  for (const k of [-1, 1]) marigolds(c, half(k), s * 0.062, opts);
}

/**
 * A linga shaped from river clay on a flat stone, the marks of the fingers on it (the parthiva linga).
 * s: its height. made: 0 a lump of clay, 1 finished with its three lines of ash. garland: 0..1, laid on it.
 */
export function clayLinga(fr, c, s, t, { made = 1, garland = 0, glow = 0.4, name = true } = {}) {
  const k = clamp(made), h = lerp(0.34, 0.86, k) * s, w = lerp(0.36, 0.235, k) * s, clay = '#a4694a', wet = shade(clay, -0.28);
  if (name) fr.appear(c, 'shiva', 0, -h * 0.6, s * 0.4);
  if (glow > 0) glowDisc(fr, c, 0, -h * 0.55, s * 1.1, '#ffcf80', glow * 0.6);
  c.save();
  curve(c, [[-s * 0.62, s * 0.05], [-s * 0.5, -s * 0.06], [s * 0.48, -s * 0.07], [s * 0.64, s * 0.04], [s * 0.4, s * 0.13], [-s * 0.42, s * 0.13]], true, 0.4); paint(c, '#6d675c', {}, { width: 3, grad: topLight(c, '#6d675c', -s * 0.06, s * 0.13, 0.25) });
  curve(c, [[-s * 0.4, 0], [-s * 0.36, -s * 0.13 * k], [s * 0.36, -s * 0.13 * k], [s * 0.52, -s * 0.07], [s * 0.42, s * 0.03], [0, s * 0.07]], true, 0.35); paint(c, wet, {}, { width: 3 });
  curve(c, [[-w, 0], [-w * 1.02, -h * 0.55], [-w * 0.72, -h * 0.92], [0, -h * 1.04], [w * 0.72, -h * 0.92], [w * 1.02, -h * 0.55], [w, 0], [0, s * 0.03]], true, 0.4);
  const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, wet); g.addColorStop(0.55, clay); g.addColorStop(1, shade(clay, 0.24));
  paint(c, clay, {}, { width: 3.4, grad: g });
  const r = prng(17);
  for (let i = 0; i < 9; i++) { const y = -h * (0.1 + r() * 0.8), x = (r() - 0.6) * w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w * 0.25, y + 5, x + w * 0.5, y - 2); c.strokeStyle = rgba(INK, 0.28); c.lineWidth = 2.4; c.stroke(); }
  const ash = clamp((k - 0.7) / 0.3);
  if (ash > 0) { for (let i = 0; i < 3; i++) line(c, [[-w * 0.6, -h * (0.62 + i * 0.075)], [w * 0.62, -h * (0.63 + i * 0.075)]], `rgba(244,238,222,${ash})`, s * 0.03, {}); c.beginPath(); c.arc(0, -h * 0.7, s * 0.032 * ash, 0, TAU); c.fillStyle = '#c8322a'; c.fill(); }
  if (garland > 0) { c.globalAlpha *= clamp(garland * 2); garlandOn(c, w, h, s); }
  c.restore();
}

function garlandOn(c, w, h, s) {
  marigolds(c, Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [Math.cos(a) * w * 1.16, -h * 0.86 + Math.sin(a) * h * 0.62]; }), s * 0.05);
}

/**
 * The Pashupata, Shiva's own weapon: a great arrow whose head is a trident, burning with a white and
 * gold fire. Drawn along +x from its middle at (0, 0); s: its length. power: how hard it burns.
 */
export function pashupata(fr, c, s, t, { power = 1 } = {}) {
  glowDisc(fr, c, s * 0.2, 0, s * (0.75 + 0.05 * Math.sin(t * 5)), '#bfe4ff', 0.55 * power);
  glowDisc(fr, c, s * 0.4, 0, s * 0.4, '#ffd27a', 0.8 * power);
  c.save();
  for (let k = 0; k < 9; k++) { // the fire runs back along the shaft
    c.save(); c.translate(s * (0.44 - k * 0.095), 0); c.rotate(-Math.PI / 2 - 0.35 * (k % 2 ? 1 : -1) + drift(k + 3, t, 2) * 0.3); flame(c, s * (0.17 - k * 0.011) * (0.7 + 0.3 * power), t, k * 7 + 1, {}, ['#3f8fd8', '#ffc95a', '#fffbe6']); c.restore();
  }
  line(c, [[-s * 0.5, 0], [s * 0.36, 0]], INK, s * 0.05, {}); line(c, [[-s * 0.5, 0], [s * 0.36, 0]], '#e9c15a', s * 0.03, {});
  for (const x of [-0.18, 0, 0.18]) line(c, [[s * x, -s * 0.022], [s * x, s * 0.022]], '#a5321e', s * 0.016, {});
  for (const q of [-1, 1]) {
    c.beginPath(); c.moveTo(-s * 0.5, 0); c.lineTo(-s * 0.55, q * s * 0.075); c.lineTo(-s * 0.38, q * s * 0.065); c.lineTo(-s * 0.32, 0); c.closePath(); paint(c, '#f4ecd2', {}, { width: 2.4 });
    c.beginPath(); c.moveTo(s * 0.33, q * s * 0.01); c.quadraticCurveTo(s * 0.35, q * s * 0.12, s * 0.5, q * s * 0.105); c.quadraticCurveTo(s * 0.41, q * s * 0.075, s * 0.41, q * s * 0.01); c.closePath(); paint(c, '#f6f2e2', {}, { width: 2.6 });
  }
  c.beginPath(); c.moveTo(s * 0.34, -s * 0.026); c.lineTo(s * 0.62, 0); c.lineTo(s * 0.34, s * 0.026); c.closePath(); paint(c, '#fffaf0', {}, { width: 2.6 });
  c.restore();
}

/**
 * Someone thought of, prayed to or remembered, seen in a round of light in the air: they do not stand in
 * the place, so its light and its ground are not theirs. amt: 0 not there, 1 clear. Drawn before the
 * puppets that do stand there.
 */
export function vision(fr, rig, keys, t, x, y, scale, { amt = 1, flip = false, color = '#ffe0a0', id = rig.identity?.id, alpha = 0.95, wash = 0.12, r = 330 } = {}) {
  if (amt <= 0) return;
  const c = fr.ctx, p = posed(rig, keys, t, x, y, scale, { flip }), [hx, hy] = rig.point(p, 'head', [12, -40]), cy = y - 330 * scale;
  glowDisc(fr, c, x, cy, r * 1.9 * scale, color, 0.5 * amt);
  c.save(); c.globalAlpha *= alpha * amt; rig.draw(c, p, {}); c.restore();
  fr.emissive((l) => { l.save(); l.globalCompositeOperation = 'destination-out'; l.globalAlpha *= 0.85 * amt; rig.draw(l, p, { mono: '#000000' }); l.restore(); }); // they stand before the glow
  c.save(); c.globalCompositeOperation = 'screen'; const g = c.createRadialGradient(x, cy, 0, x, cy, r * 1.5 * scale);
  g.addColorStop(0, rgba(color, wash * amt)); g.addColorStop(1, rgba(color, 0)); c.fillStyle = g; c.fillRect(x - r * 2 * scale, cy - r * 2 * scale, r * 4 * scale, r * 4 * scale); c.restore();
  if (amt > 0.35) fr.appear(c, id, hx, hy, 46 * scale);
}

/** A demon's black smoke gathering at a point, two eyes burning in it. amt: 0 gone, 1 whole. */
export function demonSmoke(fr, c, x, y, r, t, { amt = 1, eyes = 1 } = {}) {
  if (amt <= 0) return;
  c.save(); c.translate(x, y);
  for (let k = 0; k < 26; k++) {
    const a = k * 2.4 + t * (0.5 + (k % 3) * 0.2), d = r * (0.15 + ((k * 7) % 26) / 30), q = r * (0.3 + 0.1 * Math.sin(t * 1.7 + k));
    const px = Math.cos(a) * d, py = Math.sin(a) * d * 0.8 - r * 0.12 * (k % 4), g = c.createRadialGradient(px, py, 0, px, py, q);
    g.addColorStop(0, `rgba(${k % 3 ? '14,8,16' : '58,16,20'},${0.75 * amt})`); g.addColorStop(1, 'rgba(14,8,16,0)');
    c.fillStyle = g; c.fillRect(px - q, py - q, q * 2, q * 2);
  }
  if (eyes > 0) for (const s of [-1, 1]) {
    const ex = s * r * 0.2, ey = -r * 0.16;
    glowDisc(fr, c, ex, ey, r * 0.26, '#ff4a1a', 0.9 * eyes * amt);
    c.save(); c.translate(ex, ey); c.rotate(s * 0.35); c.globalAlpha *= amt * eyes; c.beginPath(); c.ellipse(0, 0, r * 0.095, r * 0.042, 0, 0, TAU); c.fillStyle = '#ffe07a'; c.fill();
    c.beginPath(); c.ellipse(-s * r * 0.02, 0, r * 0.02, r * 0.04, 0, 0, TAU); c.fillStyle = '#5a0c04'; c.fill(); c.restore();
  }
  c.restore();
}
