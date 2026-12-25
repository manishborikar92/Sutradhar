// A ledge of the Vindhya high over the southern sea, with a cave in the rock wall behind it. A heavy grey evening
// that can break open into gold: the light comes low over the water, from the right.
import { W, H } from '../core/frame.mjs';
import { prng, drift, clamp, rgba, shade, tint, TAU } from '../core/math.mjs';
import { INK } from '../rig/paint.mjs';
import { gradient, glowDisc } from '../props/sky.mjs';
import { rock, godRays } from '../props/atmosphere.mjs';
import { moonlight } from '../stage/light.mjs';
import { view } from '../stage/camera.mjs';
import { painted, lay, PAD, LW, LH } from '../stage/depth.mjs';
import { glowAt } from './forest.mjs';
import { clouds } from './pillar.mjs';

const U = H / 1920, MANY = LW / (1720 * U);
const fall = (c, y0, y1, stops) => gradient(c, 0, y0, 0, y1, stops);
const SKY = { grey: [[0, '#1c2436'], [0.4, '#3d4a62'], [0.76, '#8a8088'], [1, '#d0a886']], gold: [[0, '#2c5a86'], [0.4, '#7a9cae'], [0.74, '#f0c078'], [1, '#fff0c0']] };
const SEA = { grey: [[0, '#a08a86'], [0.12, '#56687c'], [0.55, '#2c4258'], [1, '#182434']], gold: [[0, '#ffe2a0'], [0.12, '#7fa8a4'], [0.55, '#2f7484'], [1, '#164050']] };

/** Open water to the horizon at y, in cut-paper swells. */
export function dayWater(c, y, stops, crest = '#f4e6c8', seed = 52) {
  c.fillStyle = fall(c, y, y + 620 * U, stops); c.fillRect(-PAD, y, LW, H + PAD - y);
  c.strokeStyle = rgba(crest, 0.6); c.lineWidth = 2.6; c.beginPath(); c.moveTo(-PAD, y); c.lineTo(W + PAD, y); c.stroke();
  const r = prng(seed);
  for (let i = 0; i < 190 * MANY; i++) {
    const q = r() ** 1.3, yy = y + (9 + q * 560) * U, w = (24 + q * 130) * (0.6 + r()) * U, x = -PAD + r() * LW, h = (3 + q * 15) * U;
    c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x - w * 0.3, yy - h * 1.6, x, yy - h * 0.2); c.quadraticCurveTo(x + w * 0.4, yy - h * 1.2, x + w, yy); c.quadraticCurveTo(x, yy + h * 0.7, x - w, yy); c.fillStyle = i % 3 ? rgba(crest, 0.09 + 0.08 * (1 - q)) : 'rgba(10,24,40,0.3)'; c.fill();
    if (i % 3) { c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x - w * 0.3, yy - h * 1.6, x, yy - h * 0.2); c.strokeStyle = rgba(crest, 0.42); c.lineWidth = 1.3 + q * 2; c.stroke(); }
  }
}

/** Beds of sandstone inside the current clip: long uneven strata that dip a little, cracked here and there, each lit along its top. */
function strata(c, x0, x1, y0, y1, seed, lit) {
  const r = prng(seed), wave = (x, k) => (Math.sin(x / (150 * U) + k * 1.7) * 15 + Math.sin(x / (61 * U) + k * 2.9) * 7 + (x - x0) * 0.09 / U) * U;
  let y = y0;
  for (let k = 0; y < y1; k++) {
    const h = (44 + r() * 100) * U, edge = (d) => { for (let x = x0; x <= x1 + 24 * U; x += 24 * U) c.lineTo(x, y + d + wave(x, k)); };
    c.beginPath(); edge(0); c.lineTo(x1, y + h + 90 * U); c.lineTo(x0, y + h + 90 * U); c.closePath(); c.fillStyle = rgba(k % 2 ? '#1a1020' : '#ffe2b0', 0.07 + r() * 0.07); c.fill();
    c.beginPath(); edge(5 * U); c.strokeStyle = rgba(lit, 0.34); c.lineWidth = 4 * U; c.stroke(); c.beginPath(); edge(0); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2.8 * U; c.stroke();
    for (let q = 0; q < 3; q++) { const x = x0 + r() * (x1 - x0), yy = y + wave(x, k), d = h * (0.4 + r() * 0.6); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + (r() - 0.5) * 30 * U, yy + d * 0.5); c.lineTo(x + (r() - 0.5) * 44 * U, yy + d); c.strokeStyle = rgba(INK, 0.42); c.lineWidth = 2.6 * U; c.stroke(); }
    y += h;
  }
}

function grass(c, x, y, s, r, col) { for (let k = 0; k < 7; k++) { const a = (r() - 0.5) * 1.5, L = s * (0.6 + r() * 0.6); c.beginPath(); c.moveTo(x - 4 * U + k * 1.6 * U, y); c.quadraticCurveTo(x + Math.sin(a) * L * 0.4, y - L * 0.7, x + Math.sin(a) * L, y - Math.cos(a) * L); c.strokeStyle = shade(col, (r() - 0.5) * 0.3); c.lineWidth = 3.4 * U; c.lineCap = 'round'; c.stroke(); } }

/** The rock wall at the left with the cave's mouth in it. */
function wall(c, ground, edge) {
  const base = ground + 30 * U, r = prng(14), top = -PAD - 60 * U, side = [];
  for (let i = 0; i <= 18; i++) side.push([edge + (Math.sin(i * 1.9) * 22 + Math.sin(i * 0.8 + 1) * 38 + (i % 3 ? 0 : 26) - Math.max(0, 9 - i) * 26 + (i > 16 ? 30 : 0)) * U, top + (base - top) * (i / 18)]); // it leans back as it climbs, out of the frame
  const shape = () => { c.beginPath(); c.moveTo(-PAD, base + 60 * U); c.lineTo(-PAD, top); for (const [x, y] of side) c.lineTo(x, y); c.lineTo(edge + 20 * U, base + 60 * U); c.closePath(); };
  shape(); c.fillStyle = c.createLinearGradient(-PAD, 0, edge, 0); c.fillStyle.addColorStop(0, '#33262e'); c.fillStyle.addColorStop(0.62, '#6e4c42'); c.fillStyle.addColorStop(1, '#b07e58'); c.fill(); c.save(); shape(); c.clip(); strata(c, -PAD, edge + 90 * U, top - 60 * U, base + 60 * U, 31, '#ffd8a0'); c.restore(); shape(); c.strokeStyle = INK; c.lineWidth = 4.4; c.stroke();
  for (let k = 0; k < 9; k++) { const [x, y] = side[4 + (k * 3) % 13]; grass(c, x - r() * 90 * U, y - 4 * U, (46 + r() * 34) * U, r, '#5a6a3c'); }
  // the cave: a dark mouth, its lip lit
  const cx = edge * 0.42, w = edge * 0.4, h = 740 * U, mouth = (d) => { c.beginPath(); c.moveTo(cx - w - d, base + 40 * U); c.bezierCurveTo(cx - w * 1.12 - d, base - h * 0.5, cx - w * 0.72, base - h - d, cx + w * 0.06, base - h * 1.02 - d); c.bezierCurveTo(cx + w * 0.8 + d, base - h * 0.96 - d, cx + w * 1.08 + d, base - h * 0.44, cx + w + d, base + 40 * U); c.closePath(); };
  mouth(16 * U); c.fillStyle = '#3c2a30'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  mouth(0); c.fillStyle = fall(c, base - h, base, [[0, '#06060c'], [0.7, '#0d0b14'], [1, '#2a1c20']]); c.fill();
  c.save(); mouth(0); c.clip(); for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(cx - w * 0.2, base, h * (0.3 + k * 0.11), Math.PI, TAU); c.strokeStyle = rgba('#7a5a52', 0.14); c.lineWidth = 6 * U; c.stroke(); } c.restore();
}

function ledge(c, ground) {
  const top = ground - 96 * U, r = prng(73), pts = [];
  for (let x = -PAD; x <= W + PAD; x += 60 * U) pts.push([x, top + (Math.sin(x / (170 * U)) * 9 + (r() - 0.5) * 12) * U]);
  const shape = () => { c.beginPath(); c.moveTo(-PAD, H + PAD); for (const p of pts) c.lineTo(...p); c.lineTo(W + PAD, H + PAD); c.closePath(); };
  shape(); c.fillStyle = fall(c, top, H + 80 * U, [[0, '#c09468'], [0.16, '#96694e'], [0.5, '#5e4240'], [1, '#221a26']]); c.fill(); c.strokeStyle = INK; c.lineWidth = 4.2; c.stroke();
  c.save(); shape(); c.clip();
  for (let i = 0; i < 74 * MANY; i++) { // worn slabs, broader towards us
    const q = r(), y = ground + (-70 + q ** 0.9 * 560) * U, s = (0.45 + q * 1.2) * U, x = -PAD + r() * LW, w = (80 + r() * 170) * s, h = (15 + r() * 24) * s;
    c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * 0.7, y - h); c.lineTo(x + w * 0.5, y - h * (0.8 + r() * 0.5)); c.lineTo(x + w, y - h * 0.2); c.lineTo(x + w * 0.6, y + h * 0.5); c.lineTo(x - w * 0.6, y + h * 0.6); c.closePath(); c.fillStyle = rgba(tint('#a87a58', '#3a2a30', q), 0.7); c.fill(); c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 2.2 * s + 1; c.stroke();
    c.beginPath(); c.moveTo(x - w * 0.7, y - h); c.lineTo(x + w * 0.5, y - h); c.strokeStyle = rgba('#ffe0a8', 0.45 * (1 - q * 0.6)); c.lineWidth = 2.6; c.stroke();
  }
  c.restore();
  for (let i = 0; i < 18 * MANY; i++) { const q = r(), y = ground + (-30 + q * 420) * U; c.save(); c.translate(-PAD + r() * LW, y); rock(c, (24 + r() * 60) * U * (0.7 + q), (14 + r() * 26) * U * (0.7 + q), i, '#7a5a4c'); c.restore(); }
  for (let i = 0; i < 26 * MANY; i++) { const q = r(); grass(c, -PAD + r() * LW, ground + (-84 + q * 420) * U, (28 + q * 40) * U, r, '#6a7440'); }
}

/**
 * The ledge. ground: where one stands. cave: how far the rock wall comes in from the left (0 none). gold: 0 the grey
 * evening .. 1 the sky open. sun: where the light stands over the sea.
 */
export function seaCliff(fr, t, { ground = H * 0.77, cave = W * 0.42, gold = 0, sun = [W * 0.8, ground - 560 * U] } = {}) {
  fr.cam ??= { x: W / 2, y: H / 2, zoom: 1 };
  const c = fr.ctx, y = ground - 400 * U, k = clamp(gold);
  const both = (depth, name, draw, dx = 0) => { if (k < 1) lay(fr, depth, painted(`${name} grey`, (p) => draw(p, 'grey')), dx); if (k > 0) { c.save(); c.globalAlpha = k; lay(fr, depth, painted(`${name} gold`, (p) => draw(p, 'gold')), dx); c.restore(); } };
  // sky, cloud and water are one far picture, so the two lights take four layers, not eight
  both(0.1, `cliff sky ${y}`, (p, m) => {
    p.fillStyle = fall(p, -PAD, y, SKY[m]); p.fillRect(-PAD, -PAD, LW, LH);
    const r = prng(5); for (let i = 0; i < 16; i++) { const cy = 180 * U + r() * (y - 480 * U), cx = -PAD + r() * LW, w = (190 + r() * 330) * U; p.beginPath(); for (let q = 0; q < 7; q++) { const e = 1 - Math.abs(q - 3) / 4.4, ex = cx + (q - 3) * w * 0.24; p.moveTo(ex, cy); p.ellipse(ex, cy - 16 * e * U, w * 0.2, (10 + 40 * e * (0.6 + r() * 0.5)) * U, 0, Math.PI, TAU); p.lineTo(ex - w * 0.2, cy - 16 * e * U); } p.moveTo(cx - w, cy - 6 * U); p.quadraticCurveTo(cx, cy + 26 * U, cx + w, cy - 6 * U); p.quadraticCurveTo(cx, cy - 34 * U, cx - w, cy - 6 * U); p.fillStyle = m === 'gold' ? 'rgba(255,240,204,0.5)' : 'rgba(106,116,136,0.42)'; p.fill('nonzero'); }
    clouds(p, { y: y + 20 * U, r0: 74 * U, color: m === 'gold' ? '#d8b088' : '#5e6678', light: m === 'gold' ? '#fff4d8' : '#c8c0c0', n: 26, seed: 8, deep: 60 });
  }, drift(4, t, 0.05) * 24);
  view(c, fr.cam, 0.1); glowAt(c, ...sun, 760 * U, '#ffdf9a', 0.3 + 0.5 * k); glowDisc(fr, c, ...sun, 230 * U, '#ffe8b0', 0.35 + 0.6 * k);
  if (k > 0.02) godRays(fr, c, ...sun, { angle: Math.PI * 0.78, spread: 1.7, n: 9, len: 1900 * U, alpha: 0.2 * k, t });
  both(0.3, `cliff water ${y}`, (p, m) => dayWater(p, y, SEA[m]));
  view(c, fr.cam, 0.3);
  for (let i = 0; i < 22; i++) { const q = i / 21, yy = y + (8 + q * q * 330) * U, w = (20 + q * 130) * U * (0.6 + 0.4 * Math.sin(t * 1.8 + i * 2.1)), x = sun[0] + drift(90 + i, t, 0.7) * (10 + q * 46) * U, a = (0.34 + 0.4 * k) * (1 - 0.6 * q); c.beginPath(); c.moveTo(x - w, yy); c.quadraticCurveTo(x, yy - (3 + q * 7) * U, x + w, yy); c.quadraticCurveTo(x, yy + (3 + q * 7) * U, x - w, yy); c.fillStyle = rgba('#fff0c4', a); c.fill(); }
  if (cave > 0) lay(fr, 0.9, painted(`cliff wall ${ground} ${cave}`, (p) => wall(p, ground - 60 * U, cave)));
  lay(fr, 1, painted(`cliff ledge ${ground}`, (p) => ledge(p, ground)));
  if (k > 0.02) { c.save(); c.translate(sun[0], ground + 60 * U); c.scale(1, 0.26); c.globalCompositeOperation = 'screen'; glowAt(c, 0, 0, 900 * U, '#ffd890', 0.4 * k); c.restore(); }
  moonlight(fr, sun, { rim: tint('#d8b890', '#ffeeb8', k), shade: [18, 18, 40].map((v) => Math.round(v * (1 - 0.3 * k))), warm: 0.12 + 0.16 * k });
}

/** Rock and dry grass at the lens, out of focus. Drawn last. */
export function nearCliff(fr, t, { sides = [-1, 1] } = {}) {
  lay(fr, 1.4, painted(`cliff lens ${sides}`, (c) => { const r = prng(29); for (const s of sides) { c.save(); c.translate(s < 0 ? -60 * U : W + 60 * U, H + 70 * U); rock(c, 560 * U, 250 * U, 7 + s, '#1c1620'); c.restore(); for (let k = 0; k < 9; k++) grass(c, (s < 0 ? 0 : W) - s * r() * 210 * U, H + 10 * U, (190 + r() * 180) * U, r, '#181a18'); } }, 6), drift(71, t, 0.25) * 14);
}
