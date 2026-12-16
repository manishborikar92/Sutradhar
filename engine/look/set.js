/**
 * The stage and its pieces, painted in the same flat colour and ink line as the puppets.
 * The backdrop works in screen space (it stays far away); grounds and set pieces in world px
 * (UNIT px per metre) at their real sizes, each registered with the size check.
 */
import { lerp, clamp01, prng } from "../core.js";
import { UNIT, m, registerScale } from "../world.js";
import { PAL, css, shape, line, dot, beads, shade, tint, mix, inkW, ink, trace, colour } from "./look.js";

// ----------------------------------------------------------------- the far mountains
function range(seed, n, amp, half) {
  const r = prng(seed), out = [];
  for (let i = 0; i < n; i++) out.push({ x: -500 + (i + 0.5) * (2700 / n) + (r() - 0.5) * 220, h: amp * (0.62 + r() * 0.38), w: half * (0.8 + r() * 0.4),
    j: [0.3 + r() * 0.15, 0.55 + r() * 0.2], skew: (r() - 0.5) * 0.4 });
  return out;
}
const RANGES = [
  { par: 0.04, P: range(11, 3, 900, 640), dark: [58, 50, 52], lit: [104, 86, 74] },
  { par: 0.1, P: range(23, 4, 560, 520), dark: [74, 60, 52], lit: [140, 110, 82] },
];
/** The peaks of each range on the screen for a camera, scaled by the backdrop's `height`. */
function peaksFor(cam, k, height) {
  return RANGES.map((R) => {
    const shift = ((cam.x * k * R.par) % 2700 + 2700) % 2700;
    return R.P.map((q) => { let x = q.x - shift; if (x < -1000) x += 2700; return { ...q, x, h: q.h * height }; });
  });
}
/** The height of the backdrop above the horizon at screen x, in screen px (a sun or moon sets
 *  behind it). o: the blocking's backdrop; sea: whether the ground is the sea. */
export function skyline(cam, k, o = {}, sea = false) {
  const peaks = peaksFor(cam, k, o.height ?? 1), low = (o.ridge ?? !sea) ? 200 : (o.bushes ?? !sea) ? 120 : 0;
  return (sx) => {
    let h = low;
    for (const P of peaks) for (const q of P) { const ax = q.x + q.skew * q.w, w = sx < ax ? ax - (q.x - q.w) : q.x + q.w - ax; h = Math.max(h, 30 + q.h * Math.max(0, 1 - Math.abs(sx - ax) / w)); }
    return h;
  };
}
function mountain(L, at, gy, q, dark, lit, lx) {
  const ax = q.x + q.skew * q.w, top = [ax, gy - q.h];
  const sl = [lerp(ax, q.x - q.w, q.j[0]), gy - q.h * (1 - q.j[0]) - 20], sr = [lerp(ax, q.x + q.w, q.j[1]), gy - q.h * (1 - q.j[1]) + 24];
  const outline = [[q.x - q.w, gy + 4], sl, [sl[0] + 22, sl[1] + 34], top, sr, [sr[0] - 18, sr[1] + 30], [q.x + q.w, gy + 4]].map(([x, y]) => at(x, y));
  shape(L, outline, dark, { smooth: false });
  const toward = lx < ax ? -1 : 1, mid = [ax + toward * q.w * 0.18, gy - q.h * 0.42], low = [ax + toward * q.w * 0.06, gy + 4];
  const face = toward < 0 ? [top, sl, [sl[0] + 22, sl[1] + 34], [q.x - q.w * 0.92, gy + 4], low, mid] : [top, sr, [sr[0] - 18, sr[1] + 30], [q.x + q.w * 0.92, gy + 4], low, mid];
  L.save(); trace(L, outline, false); L.clip(); shape(L, face.map(([x, y]) => at(x, y)), lit, { smooth: false, line: 0.6 });
  // a jagged crease down the shadow side
  const far = toward < 0 ? sr : sl, crease = [top, [lerp(ax, far[0], 0.45) - toward * 10, lerp(top[1], far[1], 0.5) + 40], [lerp(ax, far[0], 0.3) - toward * 30, gy - q.h * 0.3], [lerp(ax, far[0], 0.5), gy + 4]].map(([x, y]) => at(x, y));
  L.beginPath(); crease.forEach(([x, y], i) => (i ? L.lineTo(x, y) : L.moveTo(x, y))); L.lineTo(...at(far[0], gy + 4)); L.lineTo(...at(far[0], far[1])); L.closePath();
  L.fillStyle = css(shade(dark, 0.82)); L.fill();
  L.beginPath(); crease.forEach(([x, y], i) => (i ? L.lineTo(x, y) : L.moveTo(x, y))); ink(L, 0.6);
  L.restore();
  trace(L, outline, false); ink(L);
}
/**
 * The far scenery in screen space: the faceted mountains (each range slower than the camera,
 * the lamp-side face of every peak lit), then a dark low ridge and leafy bushes at the edge of
 * the clearing. o (blocking `backdrop`): { height (1), ridge, bushes (both on, off at sea) }.
 */
export function hills(L, env, at, groundY, k, o = {}) {
  const { cam, light } = env, dim = light.dim ?? 0, warm = light.warm ?? 0, lx = (light.at ?? [540])[0];
  const fade = (col) => shade(mix(col, [160, 128, 88], warm * 0.3), 1 - dim * 0.4);
  const peaks = peaksFor(cam, k, o.height ?? 1);
  if (o.height !== 0) RANGES.forEach((R, i) => { for (const q of peaks[i]) mountain(L, at, groundY - 30, q, fade(R.dark), fade(R.lit), lx); });
  const sea = env.ground?.kind === "sea";
  if (o.ridge ?? !sea) {
    const shift = ((cam.x * k * 0.2) % 2700 + 2700) % 2700, ridge = [at(-100, groundY + 10)];
    for (let sx = -100; sx <= 1180; sx += 20) { const u = (sx + shift) / 2700 * Math.PI * 2; ridge.push(at(sx, groundY - 110 - 60 * Math.sin(u * 3 + 1) - 30 * Math.sin(u * 7))); }
    ridge.push(at(1180, groundY + 10));
    shape(L, ridge, fade([44, 42, 44]), { smooth: false, line: 0.7 });
  }
  if (o.bushes ?? !sea) bushes(L, at, groundY, cam, k, fade);
}
function bushes(L, at, gy, cam, k, fade) {
  const shift = ((cam.x * k * 0.32) % 2700 + 2700) % 2700, r = prng(5), dark = fade([38, 66, 46]), mid = fade([56, 92, 58]);
  for (let i = 0; i < 26; i++) {
    const x0 = i * 108 + r() * 40, rr = 60 + r() * 70, v = r();
    let x = x0 - shift; if (x < -200) x += 2800; if (x > 1300) continue;
    const c = at(x, gy - rr * 0.15);
    scallop(L, c[0], c[1], rr / k, v < 0.5 ? dark : mid);
  }
}
/** A rounded leafy lobe: a scalloped circle with its ink line and three small leaf sprigs. */
export function scallop(L, x, y, R, fill, o = {}) {
  const n = o.n ?? Math.max(10, Math.min(18, Math.round(R / 14)));
  L.beginPath();
  for (let i = 0; i <= n; i++) {
    const a0 = (i / n) * Math.PI * 2, am = ((i - 0.5) / n) * Math.PI * 2, p0 = [x + Math.cos(a0) * R, y + Math.sin(a0) * R], pm = [x + Math.cos(am) * R * 1.12, y + Math.sin(am) * R * 1.12];
    if (i === 0) L.moveTo(...p0); else L.quadraticCurveTo(...pm, ...p0);
  }
  L.closePath(); L.fillStyle = css(fill); L.fill(); ink(L, 0.8);
  if (o.leaves !== false) { const tl = tint(fill, 0.22); for (const [dx, dy, rot] of [[-0.35, -0.25, -0.5], [0.3, 0.05, 0.4], [-0.05, 0.4, 0]]) leaf(L, x + dx * R, y + dy * R, R * 0.2, rot, tl); }
}
function leaf(L, x, y, s, rot, fill) {
  L.save(); L.translate(x, y); L.rotate(rot); L.fillStyle = css(fill);
  for (const a of [-0.7, 0, 0.7]) { L.save(); L.rotate(a); L.beginPath(); L.ellipse(0, -s * 0.7, s * 0.28, s * 0.7, 0, 0, 7); L.fill(); L.restore(); }
  L.restore();
}

// ----------------------------------------------------------------- grounds
/** Earth: a clearing lit in a pool where the lamp is, grass tufts, a darker band in front.
 *  o: { dye, pond: { x0, x1, deep, dye, lotus } (metres; or a list): a lake lying in the clearing } */
export function earth(L, y, env, o = {}) {
  const [x0, , x1] = env.view, dim = env.light.dim ?? 0, lx = (env.light.at ?? [540])[0], dye = colour(o.dye) ?? PAL.earth;
  const base = shade(dye, 1 - dim * 0.35), lit = shade(mix(dye, [196, 152, 94], 0.85), 1 - dim * 0.4);
  const M = L.getTransform(), cx = (lx - M.e) / (M.a || 1);
  L.fillStyle = css(base); L.fillRect(x0, y, x1 - x0, m(20));
  L.save(); L.translate(cx, y + m(0.4)); L.scale(1, 0.32);
  const g = L.createRadialGradient(0, 0, 0, 0, 0, m(6));
  g.addColorStop(0, css(lit)); g.addColorStop(0.55, css(lit, 0.55)); g.addColorStop(1, css(lit, 0));
  L.fillStyle = g; L.fillRect(x0 - cx, -m(1.3), x1 - x0 + 2 * Math.abs(cx), m(12)); L.restore();
  line(L, [[x0, y], [x1, y]], { w: 0.8, color: shade(base, 0.6) });
  // a lake lying in the clearing (o.pond: { x0, x1 } metres, or a list of them)
  const ponds = [].concat(o.pond ?? []);
  for (const p of ponds) pond(L, m(p.x0), m(p.x1), y, env.t, { ...p, dim });
  const wet = (x) => ponds.some((p) => x > m(p.x0) - m(0.3) && x < m(p.x1) + m(0.3));
  const step = m(0.9), i0 = Math.floor(x0 / step) - 1, i1 = Math.ceil(x1 / step) + 1, grass = shade([60, 92, 56], 1 - dim * 0.4);
  for (let i = i0; i <= i1; i++) {
    const r = prng(9000 + i), gx = i * step + r() * step * 0.6, gy = y + m(0.08 + r() * 0.9), s = m(0.12 + r() * 0.1);
    if (wet(gx)) continue;
    for (const a of [-0.5, -0.15, 0.2, 0.55]) line(L, [[gx, gy], [gx + Math.sin(a) * s, gy - Math.cos(a) * s]], { w: 0.5, color: grass });
  }
  const fy = y + m(1.15), pts = [[x0, fy + m(4)]];
  for (let x = Math.floor(x0 / m(0.5)) * m(0.5); x <= x1 + m(0.5); x += m(0.5)) pts.push([x, fy + Math.sin(x / m(1.7)) * m(0.08)]);
  pts.push([x1 + m(0.5), fy + m(4)]);
  shape(L, pts, shade(base, 0.62), { smooth: false, line: 0.6 });
}
/** The sea: rows of curling waves in teal and slate with cream crests, each row nearer the
 *  eye bigger and faster, rolling the way `flow` says (+1 right, -1 left). o: { dye, flow, swell } */
export function sea(L, y, env, o = {}) {
  const [x0, , x1] = env.view, t = env.t, dim = env.light.dim ?? 0, flow = o.flow ?? -1, dye = colour(o.dye) ?? PAL.sea, swell = o.swell ?? 1;
  L.fillStyle = css(shade(dye, 0.7 * (1 - dim * 0.3))); L.fillRect(x0, y, x1 - x0, m(20));
  for (let row = 0; row < 9; row++) {
    const ry = y + m(0.12 + row * row * 0.06 + row * 0.18), wl = m(1.4 + row * 0.5), amp = m((0.06 + row * 0.03) * swell);
    const ph = (t * (0.25 + row * 0.08) * flow * wl) % wl, col = shade(mix(dye, [90, 140, 150], 0.4 - row * 0.03), (row % 2 ? 0.86 : 1) * (1 - dim * 0.3));
    const top = (x) => ry - amp * (0.5 + 0.5 * Math.sin(((x - ph) / wl) * Math.PI * 2));
    const pts = [[x0, ry + m(3)]];
    for (let x = x0; x <= x1 + wl / 8; x += wl / 16) pts.push([x, top(x)]);
    pts.push([x1 + wl / 8, ry + m(3)]);
    shape(L, pts, col, { smooth: false, line: 0.7 });
    // a cream crest curling over at each wave's top
    const i0 = Math.floor((x0 - ph) / wl) - 1, i1 = Math.ceil((x1 - ph) / wl) + 1;
    for (let i = i0; i <= i1; i++) {
      const cx = ph + i * wl + wl * 0.25, cy = top(cx), r = amp * 1.1 + m(0.05);
      L.beginPath(); L.moveTo(cx - wl * 0.35, top(cx - wl * 0.35)); L.quadraticCurveTo(cx - wl * 0.1, cy - r * 0.2, cx, cy);
      L.arc(cx + r * 0.6 * -flow, cy + r * 0.2, r * 0.6, Math.PI * (flow < 0 ? 1.1 : -0.1), Math.PI * (flow < 0 ? 2.6 : -1.6), flow > 0);
      L.lineCap = "round"; L.lineWidth = inkW(L, 3.4); L.strokeStyle = css(PAL.ink); L.stroke();
      L.lineWidth = inkW(L, 2); L.strokeStyle = css(shade(PAL.foam, 1 - dim * 0.3)); L.stroke();
    }
  }
}

// ----------------------------------------------------------------- set pieces
/** A tree: a forked brown trunk with ring bands, a crown of scalloped leafy lobes. */
export function tree(L, x, y, o = {}) {
  const h = o.h ?? 8, s = (h * UNIT) / 800, r = prng(o.seed ?? 3), sway = o.sway ?? 0;
  L.save(); L.translate(x, y); L.scale(s, s);
  const bark = colour(o.bark) ?? [104, 74, 52];
  shape(L, [[-40, 0], [-28, -260], [-110, -470], [-78, -480], [-6, -330], [10, -330], [80, -500], [112, -488], [30, -260], [44, 0]], bark, { smooth: false });
  for (const yy of [-60, -76]) line(L, [[-34, yy], [38, yy]], { w: 0.6, color: shade(bark, 0.6) });
  line(L, [[0, -20], [6, -250]], { w: 0.5, color: shade(bark, 0.6) });
  L.rotate(sway);
  const leafy = colour(o.leaf) ?? [58, 104, 62], lobes = [];
  for (let i = 0; i < 8; i++) { const a = -Math.PI * (0.02 + 0.96 * (i / 7)); lobes.push([Math.cos(a) * 230 * (0.8 + r() * 0.3), -560 + Math.sin(a) * 170 * (0.8 + r() * 0.3), 120 + r() * 40]); }
  lobes.push([-90, -690, 150], [90, -680, 150], [0, -760, 150]);
  for (const [lx, ly, lr] of lobes) scallop(L, lx, ly, lr, shade(leafy, 0.72), { leaves: false });
  for (const [lx, ly, lr] of lobes) scallop(L, lx + 8, ly - 14, lr * 0.84, leafy);
  L.restore();
  registerScale(L, o.id ?? "tree", h < 5 ? "sapling" : "tree", [x, y], [x, y - h * UNIT], h);
}
/** A hut on a raised plinth: ochre walls, an arched door, a barred window, two posts and a
 *  golden thatched roof in scalloped rows. h: ground to the ridge; the door is 0.54 of it
 *  (a hut of 3.2 m or more has a door a person walks through upright). */
export function hut(L, x, y, o = {}) {
  const h = o.h ?? 3.6, s = (h * UNIT) / 334, DOOR = 180;
  L.save(); L.translate(x, y); L.scale(s, s);
  const wall = colour(o.wall) ?? [214, 160, 84], thatch = colour(o.thatch) ?? [212, 166, 82];
  shape(L, [[-170, 0], [-170, -26], [170, -26], [170, 0]], [176, 98, 62], { smooth: false });
  shape(L, [[-40, 0], [-40, -12], [40, -12], [40, 0]], shade([176, 98, 62], 0.85), { smooth: false, line: 0.6 });
  shape(L, [[-140, -26], [-140, -200], [140, -200], [140, -26]], wall, { smooth: false });
  L.beginPath(); L.moveTo(-28, -26); L.lineTo(-28, -DOOR + 28); L.arc(0, -DOOR + 28, 28, Math.PI, 0); L.lineTo(28, -26); L.closePath(); L.fillStyle = css([84, 52, 36]); L.fill(); ink(L);
  shape(L, [[60, -140], [104, -140], [104, -96], [60, -96]], [84, 52, 36], { smooth: false, line: 0.8 });
  for (const xx of [71, 82, 93]) line(L, [[xx, -138], [xx, -98]], { w: 0.6, color: wall });
  for (const sx of [-1, 1]) shape(L, [[sx * 150 - 7, -26], [sx * 150 - 7, -206], [sx * 150 + 7, -206], [sx * 150 + 7, -26]], [140, 92, 56], { smooth: false, line: 0.7 });
  shape(L, [[-214, -186], [-150, -262], [0, -334], [150, -262], [214, -186]], thatch, { smooth: false });
  shape(L, [[-150, -262], [0, -334], [150, -262], [120, -258], [0, -314], [-120, -258]], shade(thatch, 0.82), { smooth: false, line: 0.6 });
  for (let row = 0; row < 4; row++) {
    const yy = -204 - row * 28, wd = 190 - row * 40;
    L.beginPath(); for (let xx = -wd; xx < wd; xx += 22) { L.moveTo(xx, yy); L.quadraticCurveTo(xx + 11, yy + 12, xx + 22, yy); }
    L.lineWidth = inkW(L, 0.45); L.strokeStyle = css(shade(thatch, 0.5)); L.stroke();
  }
  shape(L, [[-214, -186], [214, -186], [204, -176], [-204, -176]], shade(thatch, 0.7), { smooth: false, line: 0.7 });
  L.restore();
  const door = (h * DOOR) / 334;
  registerScale(L, o.id ?? "hut", "hut", [x, y], [x, y - h * UNIT], h);
  registerScale(L, (o.id ?? "hut") + ".door", "door", [x, y], [x, y - door * UNIT], door);
}
/** Fire: stacked tongues in vermilion, saffron and amber, an ivory heart, and a glow. */
export function fire(L, x, y, size, t, seed = 1) {
  L.save(); L.translate(x, y); L.scale(size, size);
  L.save(); L.globalCompositeOperation = "screen";
  const g = L.createRadialGradient(0, -60, 0, 0, -60, 260); g.addColorStop(0, css(PAL.amber, 0.45)); g.addColorStop(1, css(PAL.amber, 0));
  L.fillStyle = g; L.beginPath(); L.arc(0, -60, 260, 0, 7); L.fill(); L.restore();
  for (const [col, k] of [[PAL.vermilion, 1], [PAL.saffron, 0.72], [PAL.amber, 0.48], [PAL.cream, 0.26]]) {
    const pts = [[-50 * k, 0]];
    for (let i = 0; i < 5; i++) { const xx = lerp(-46, 46, i / 4) * k, hh = (120 + 46 * Math.sin(t * 8 + i * 1.7 + seed)) * k * (i % 2 ? 0.62 : 1); pts.push([xx - 10 * k, -hh * 0.45], [xx + Math.sin(t * 5 + i) * 6 * k, -hh]); }
    pts.push([50 * k, 0]);
    shape(L, pts, col, { line: 0.7 });
  }
  L.restore();
}
/** The sacrificial altar: a stepped brick vedi with its fire (fire: 0..1+, keyed). */
export function altar(L, x, y, t, o = {}) {
  const w = m(o.w ?? 1) / 2, h = m(o.h ?? 0.5);
  shape(L, [[x - w * 1.25, y], [x - w * 1.25, y - h * 0.4], [x + w * 1.25, y - h * 0.4], [x + w * 1.25, y]], PAL.maroon, { smooth: false });
  shape(L, [[x - w, y - h * 0.4], [x - w, y - h], [x + w, y - h], [x + w, y - h * 0.4]], PAL.vermilion, { smooth: false });
  beads(L, [[x - w * 1.1, y - h * 0.2], [x + w * 1.1, y - h * 0.2]], m(0.09), m(0.018), PAL.cream);
  for (let i = -2; i <= 2; i++) line(L, [[x + i * w * 0.4, y - h * 0.4], [x + i * w * 0.4, y - h]], { w: 0.5, color: PAL.maroon });
  if ((o.fire ?? 1) > 0.02) fire(L, x, y - h, (o.s ?? 2) * 0.95 * (o.fire ?? 1), t, o.seed ?? 2);
}
/** A door into another realm (Yama's door): two gold pillars banded in terracotta under a
 *  cusped gold arch with a beaded rim, the opening dark. The door is 2.3 m. */
export function gate(L, x, y, o = {}) {
  const s = (2.3 * UNIT) / 230, gold = colour(o.dye) ?? [214, 162, 76], terra = PAL.terracotta;
  L.save(); L.translate(x, y); L.scale(s, s);
  shape(L, [[-120, 0], [-120, -250], [120, -250], [120, 0]], terra, { smooth: false });
  const arch = [[-80, 0], [-80, -150], [-92, -170], [-70, -186], [-62, -204], [-36, -210], [-20, -228], [0, -236], [20, -228], [36, -210], [62, -204], [70, -186], [92, -170], [80, -150], [80, 0]];
  shape(L, arch.map(([a, b]) => [a * 1.12, b * 1.02 - 4]), gold);
  shape(L, arch, [20, 22, 34]);
  beads(L, arch.slice(1, -1).map(([a, b]) => [a * 1.24, b * 1.05 - 8]), 9, 2.2, gold);
  for (const sx of [-1, 1]) {
    shape(L, [[sx * 100 - 20, 0], [sx * 100 - 20, -262], [sx * 100 + 20, -262], [sx * 100 + 20, 0]], gold, { smooth: false });
    for (const yy of [-40, -150, -220]) shape(L, [[sx * 100 - 22, yy], [sx * 100 + 22, yy], [sx * 100 + 22, yy + 14], [sx * 100 - 22, yy + 14]], terra, { smooth: false, line: 0.6 });
    beads(L, [[sx * 100, -60], [sx * 100, -140]], 14, 2.8, terra);
    shape(L, [[sx * 100 - 28, -262], [sx * 100 + 28, -262], [sx * 100 + 24, -276], [sx * 100 - 24, -276]], gold, { smooth: false });
  }
  shape(L, [[-140, -276], [140, -276], [140, -294], [-140, -294]], gold, { smooth: false });
  beads(L, [[-130, -285], [130, -285]], 12, 2.6, terra);
  L.restore();
  registerScale(L, o.id ?? "gate", "door", [x, y], [x, y - 2.3 * UNIT], 2.3);
}
/** A zebu cow, walking: ivory body, hump, dewlap, horns, an ear, a tufted tail, four pinned
 *  legs that swing and a painted saddle cloth. 1.3 m at the hump. */
export function cow(L, x, y, t, o = {}) {
  const s = (1.3 * UNIT) / 150, dye = colour(o.dye) ?? [232, 220, 196], ph = t * (o.speed ?? 1.2) * 4 + (o.seed ?? 3);
  L.save(); L.translate(x, y); L.scale(-s, s);
  const leg = (hx, a, d) => { L.save(); L.translate(hx, -66); L.rotate(a); shape(L, [[-10, -6], [10, -6], [8, 40], [6, 60], [-6, 60], [-8, 40]], d, { smooth: false }); shape(L, [[-8, 56], [8, 56], [9, 68], [-9, 68]], [52, 42, 36], { smooth: false, line: 0.6 }); dot(L, 0, 0, 4, tint(d, 0.2), { line: 0.4 }); L.restore(); };
  const back = shade(dye, 0.84);
  leg(-48, 0.28 * Math.sin(ph + Math.PI), back); leg(46, 0.28 * Math.sin(ph), back);
  line(L, [[-78, -100], [-92, -74], [-94, -44]], { w: 0.9 }); shape(L, [[-100, -50], [-88, -50], [-90, -30], [-98, -30]], [52, 42, 36]);
  shape(L, [[-80, -96], [-74, -118], [-40, -124], [20, -124], [56, -116], [76, -90], [66, -62], [30, -54], [-40, -54], [-74, -62]], dye);
  shape(L, [[18, -122], [34, -150], [58, -148], [62, -118]], dye);
  shape(L, [[50, -80], [76, -56], [92, -66], [84, -92]], shade(dye, 0.9));
  shape(L, [[60, -112], [96, -116], [120, -96], [118, -80], [100, -72], [78, -84]], dye);
  shape(L, [[88, -114], [80, -140], [92, -146], [98, -118]], [196, 180, 150], { line: 0.7 });
  shape(L, [[80, -104], [62, -100], [70, -92]], shade(dye, 0.8), { smooth: false, line: 0.6 });
  dot(L, 100, -98, 3.6, PAL.ink); dot(L, 116, -84, 2.4, PAL.ink);
  shape(L, [[-40, -122], [24, -122], [20, -86], [-36, -86]], PAL.terracotta, { smooth: false, line: 0.7 });
  beads(L, [[-36, -92], [20, -92]], 10, 2.6, PAL.gold);
  leg(-30, 0.28 * Math.sin(ph), dye); leg(62, 0.28 * Math.sin(ph + Math.PI), dye);
  L.restore();
  registerScale(L, o.id ?? `cow${o.seed ?? ""}`, "cow", [x, y], [x, y - 1.3 * UNIT], 1.3);
}
/** A golden walled city on the horizon (Lanka): walls with crenels, towers with domes and
 *  pennants. w, h: metres. */
export function fort(L, x, y, o = {}) {
  const w = m(o.w ?? 6), h = m(o.h ?? 3.6), r = prng(o.seed ?? 21), gold = colour(o.dye) ?? [222, 174, 70];
  const wallH = h * 0.4;
  shape(L, [[x - w / 2, y], [x - w / 2, y - wallH], [x + w / 2, y - wallH], [x + w / 2, y]], shade(gold, 0.86), { smooth: false });
  for (let cx = x - w / 2; cx < x + w / 2 - 1; cx += w / 14) shape(L, [[cx, y - wallH], [cx, y - wallH - h * 0.05], [cx + w / 28, y - wallH - h * 0.05], [cx + w / 28, y - wallH]], shade(gold, 0.86), { smooth: false, line: 0.5 });
  const n = 5;
  for (let i = 0; i < n; i++) {
    const tx = x - w / 2 + (i + 0.5) * (w / n), th = h * (0.6 + r() * 0.4) * (i === 2 ? 1.15 : 1), tw = w / n * 0.55;
    shape(L, [[tx - tw / 2, y], [tx - tw / 2, y - th * 0.8], [tx + tw / 2, y - th * 0.8], [tx + tw / 2, y]], gold, { smooth: false });
    L.beginPath(); L.moveTo(tx - tw * 0.55, y - th * 0.8); L.quadraticCurveTo(tx - tw * 0.5, y - th * 1.02, tx, y - th); L.quadraticCurveTo(tx + tw * 0.5, y - th * 1.02, tx + tw * 0.55, y - th * 0.8); L.closePath();
    L.fillStyle = css(tint(gold, 0.15)); L.fill(); ink(L);
    line(L, [[tx, y - th], [tx, y - th - h * 0.12]], { w: 0.7 });
    shape(L, [[tx, y - th - h * 0.12], [tx + h * 0.08, y - th - h * 0.1], [tx, y - th - h * 0.08]], PAL.vermilion, { smooth: false, line: 0.5 });
    L.fillStyle = css(PAL.ink);
    for (let k = 1; k <= 2; k++) L.fillRect(tx - tw * 0.08, y - th * (0.25 + k * 0.2), tw * 0.16, th * 0.08);
  }
  beads(L, [[x - w / 2 + m(0.1), y - wallH * 0.5], [x + w / 2 - m(0.1), y - wallH * 0.5]], m(0.25), m(0.03), PAL.vermilion);
}
/** A palace arch framing the stage (an interior: a court, a hall): gold pillars with
 *  terracotta bands, a cusped arch with a beaded rim, hanging lamps. w, h: metres. */
export function pavilion(L, x, y, t, o = {}) {
  const w = m(o.w ?? 4), h = m(o.h ?? 4.2), gold = colour(o.dye) ?? [214, 162, 76], wall = PAL.terracotta, pw = w * 0.09;
  for (const sx of [-1, 1]) {
    const px = x + sx * (w / 2);
    shape(L, [[px - pw, y], [px - pw, y - h * 0.72], [px + pw, y - h * 0.72], [px + pw, y]], gold, { smooth: false });
    for (const k of [0.08, 0.36, 0.64]) shape(L, [[px - pw * 1.1, y - h * k], [px + pw * 1.1, y - h * k], [px + pw * 1.1, y - h * k - h * 0.04], [px - pw * 1.1, y - h * k - h * 0.04]], wall, { smooth: false, line: 0.6 });
    shape(L, [[px - pw * 1.4, y - h * 0.72], [px + pw * 1.4, y - h * 0.72], [px + pw * 1.1, y - h * 0.78], [px - pw * 1.1, y - h * 0.78]], gold, { smooth: false });
  }
  // the cusped arch between the pillars, and the wall above it
  const a = [], n = 7;
  for (let i = 0; i <= n; i++) { const k = i / n, an = Math.PI * (1 - k), rx = w / 2, ry = h * 0.22; a.push([x + Math.cos(an) * rx, y - h * 0.78 - Math.sin(an) * ry - (i % 2 ? h * 0.03 : 0)]); }
  shape(L, [[x - w / 2 - pw * 1.4, y - h * 0.78], ...a, [x + w / 2 + pw * 1.4, y - h * 0.78], [x + w / 2 + pw * 1.4, y - h * 1.05], [x - w / 2 - pw * 1.4, y - h * 1.05]], wall, { smooth: false });
  line(L, a, { w: 3.2, color: gold }); beads(L, a.map(([px, py]) => [px, py - h * 0.03]), m(0.12), m(0.018), gold);
  shape(L, [[x - w / 2 - pw * 1.6, y - h * 1.05], [x + w / 2 + pw * 1.6, y - h * 1.05], [x + w / 2 + pw * 1.6, y - h * 1.1], [x - w / 2 - pw * 1.6, y - h * 1.1]], gold, { smooth: false });
  if (o.lamps !== false) for (const sx of [-1, 1]) { // hanging lamps on chains
    const lx = x + sx * w * 0.3, ly = y - h * 0.5;
    line(L, [[lx, y - h * 0.86], [lx, ly - m(0.12)]], { w: 0.6, color: gold });
    shape(L, [[lx - m(0.16), ly - m(0.1)], [lx + m(0.16), ly - m(0.1)], [lx + m(0.08), ly + m(0.04)], [lx - m(0.08), ly + m(0.04)]], gold);
    fire(L, lx, ly - m(0.1), 0.18, t, 7 + sx);
  }
}
/** A throne: a gold seat on a stepped dais with a cushion and a carved back. w: metres. */
export function throne(L, x, y, o = {}) {
  const w = m(o.w ?? 1.1), gold = colour(o.dye) ?? [214, 162, 76], seat = m(0.5);
  shape(L, [[x - w * 0.7, y], [x - w * 0.7, y - m(0.12)], [x + w * 0.7, y - m(0.12)], [x + w * 0.7, y]], PAL.terracotta, { smooth: false });
  shape(L, [[x - w / 2, y - m(0.12)], [x - w / 2, y - seat], [x + w / 2, y - seat], [x + w / 2, y - m(0.12)]], gold, { smooth: false });
  shape(L, [[x - w / 2, y - seat], [x - w / 2, y - seat - m(0.1)], [x + w / 2, y - seat - m(0.1)], [x + w / 2, y - seat]], PAL.lac, { line: 0.7 });
  shape(L, [[x - w / 2, y - seat], [x - w / 2, y - m(1.3)], [x - w * 0.3, y - m(1.45)], [x, y - m(1.5)], [x + w * 0.3, y - m(1.45)], [x + w / 2, y - m(1.3)], [x + w / 2, y - seat]], gold);
  beads(L, [[x - w * 0.4, y - m(0.8)], [x - w * 0.4, y - m(1.3)], [x, y - m(1.4)], [x + w * 0.4, y - m(1.3)], [x + w * 0.4, y - m(0.8)]], m(0.1), m(0.02), PAL.vermilion);
}
/** A sun or a moon: a crescent with a soft halo, or a gold disc ringed in saffron. */
export function sky(L, x, y, r, t, o = {}) {
  if (o.moon) {
    L.save(); L.globalCompositeOperation = "screen";
    const g = L.createRadialGradient(x, y, 0, x, y, r * 2.4); g.addColorStop(0, css(PAL.cream, 0.35)); g.addColorStop(1, css(PAL.cream, 0));
    L.fillStyle = g; L.beginPath(); L.arc(x, y, r * 2.4, 0, 7); L.fill(); L.restore();
    L.beginPath(); L.arc(x, y, r, 0, 7); L.arc(x + r * 0.42, y - r * 0.18, r * 0.86, 0, 7, true); L.fillStyle = css(PAL.cream); L.fill();
  } else {
    L.save(); L.globalCompositeOperation = "screen";
    const g = L.createRadialGradient(x, y, 0, x, y, r * 2.6); g.addColorStop(0, css(PAL.amber, 0.45)); g.addColorStop(1, css(PAL.amber, 0));
    L.fillStyle = g; L.beginPath(); L.arc(x, y, r * 2.6, 0, 7); L.fill(); L.restore();
    dot(L, x, y, r, PAL.amber, { line: 0.8 }); dot(L, x, y, r * 0.7, PAL.saffron);
  }
}
/** A symbol for an idea (a lotus of knowledge, a wheel): a gold disc with a vermilion heart. */
export function emblem(L, x, y, r, kind = "lotus") {
  dot(L, x, y, r, PAL.gold, { line: 0.8 });
  if (kind === "lotus") for (let i = 0; i < 8; i++) { L.save(); L.translate(x, y); L.rotate(i * Math.PI / 4); shape(L, [[0, 0], [-r * 0.22, -r * 0.5], [0, -r * 0.86], [r * 0.22, -r * 0.5]], PAL.rose, { line: 0.4 }); L.restore(); }
  dot(L, x, y, r * 0.3, PAL.vermilion, { line: 0.5 });
}

// ----------------------------------------------------------------- a forest lake and its creatures
/**
 * A lake lying in the clearing in front of the ground line (earth's `pond`): still dark water
 * between banks with rounded ends, slow light ripples, lotus pads and a few reeds at its edges.
 * x0, x1: world px along the ground; y: the ground line; deep: how far it reaches toward the eye.
 */
export function pond(L, x0, x1, y, t, o = {}) {
  const deep = m(o.deep ?? 1.0), dim = o.dim ?? 0, dye = colour(o.dye) ?? PAL.teal, r = Math.min(deep * 0.9, (x1 - x0) / 3);
  const water = shade(mix(dye, [30, 60, 70], 0.35), 1 - dim * 0.35), rim = shade([110, 86, 60], 1 - dim * 0.35);
  const edge = [[x0 + r, y + m(0.04)], [x1 - r, y + m(0.04)], [x1 - r * 0.2, y + deep * 0.35], [x1 - r * 0.5, y + deep * 0.92], [x1 - r * 1.4, y + deep], [x0 + r * 1.4, y + deep], [x0 + r * 0.5, y + deep * 0.92], [x0 + r * 0.2, y + deep * 0.35]];
  shape(L, edge.map(([a, b]) => [a + (a < (x0 + x1) / 2 ? -m(0.12) : m(0.12)), b + m(0.06)]), rim, { line: 0.6 });
  shape(L, edge, water, { line: 0.8 });
  L.save(); trace(L, edge); L.clip();
  // the lamp-lit sky on the water: a lighter band near the far bank, ripples sliding slowly
  const g = L.createLinearGradient(0, y, 0, y + deep);
  g.addColorStop(0, css(tint(water, 0.28), 0.9)); g.addColorStop(0.5, css(water, 0)); L.fillStyle = g; L.fillRect(x0, y, x1 - x0, deep);
  const R = prng(o.seed ?? 41);
  for (let i = 0; i < 18; i++) {
    const rx = x0 + (R() * 1.1 - 0.05) * (x1 - x0), ry = y + deep * (0.12 + R() * 0.8), w = m(0.25 + R() * 0.5);
    const drift = ((t * m(0.06) * (0.6 + R())) % (x1 - x0));
    const px = x0 + ((rx - x0 + drift) % (x1 - x0));
    line(L, [[px - w / 2, ry], [px + w / 2, ry]], { w: 0.5, color: tint(water, 0.4), a: 0.55 + 0.25 * Math.sin(t * 1.3 + i) });
  }
  // lotus pads with a few closed buds
  for (let i = 0; i < (o.lotus ?? 6); i++) {
    const lx = x0 + r + R() * (x1 - x0 - 2 * r), ly = y + deep * (0.3 + R() * 0.55), pr = m(0.14 + R() * 0.08);
    L.save(); L.translate(lx, ly); L.scale(1, 0.42);
    L.beginPath(); L.arc(0, 0, pr, 0.25, Math.PI * 2 - 0.05); L.lineTo(0, 0); L.closePath(); L.fillStyle = css(shade(PAL.green, 1 - dim * 0.35)); L.fill(); ink(L, 0.5);
    L.restore();
    if (R() < 0.45) shape(L, [[lx - m(0.04), ly - m(0.02)], [lx, ly - m(0.18)], [lx + m(0.04), ly - m(0.02)]], shade(PAL.rose, 1 - dim * 0.3), { line: 0.5 });
  }
  L.restore();
  // reeds at both ends of the bank
  for (const [ex, sgn] of [[x0 + r * 0.4, -1], [x1 - r * 0.4, 1]]) {
    for (let k = 0; k < 7; k++) {
      const bx = ex + sgn * m(0.05 * k) - sgn * m(0.15), h = m(0.6 + 0.5 * ((k * 37) % 7) / 7), lean = sgn * (0.06 + 0.04 * Math.sin(t * 0.9 + k));
      line(L, [[bx, y + m(0.1)], [bx + Math.sin(lean) * h, y + m(0.1) - h]], { w: 0.7, color: shade([92, 120, 64], 1 - dim * 0.35) });
      if (k % 3 === 0) shape(L, [[bx + Math.sin(lean) * h - m(0.025), y + m(0.1) - h + m(0.04)], [bx + Math.sin(lean) * h, y + m(0.1) - h - m(0.12)], [bx + Math.sin(lean) * h + m(0.025), y + m(0.1) - h + m(0.04)]], shade([120, 84, 52], 1 - dim * 0.35), { line: 0.4 });
    }
  }
}

/**
 * A sarus crane standing in the shallows: ash-grey body, long dark legs, a bare red head and a
 * long bill. h: metres to the crown (about 1.2); face: 1 right, -1 left; call: 0..1, how far the
 * bill opens (a call); peck: 0..1 the neck dipped to the water.
 */
export function crane(L, x, y, t, o = {}) {
  const h = o.h ?? 1.2, s = (h * UNIT) / 240, face = o.face ?? -1, call = clamp01(o.call ?? 0), peck = clamp01(o.peck ?? 0), sd = o.seed ?? 1;
  const dim = o.dim ?? 0, grey = shade([168, 172, 178], 1 - dim * 0.3), dark = shade([96, 98, 104], 1 - dim * 0.3), bob = Math.sin(t * 1.1 + sd) * 2;
  L.save(); L.translate(x, y); L.scale(face * s, s);
  for (const [hx, fx] of [[-10, -16], [8, 12]]) { line(L, [[hx, -112], [hx + 4, -58], [fx, 0]], { w: 1.1, color: dark }); line(L, [[fx, 0], [fx + 14, 2]], { w: 0.8, color: dark }); }
  shape(L, [[-82, -128 + bob], [-46, -168 + bob], [10, -176 + bob], [52, -158 + bob], [50, -130 + bob], [18, -110 + bob], [-40, -108 + bob]], grey);
  shape(L, [[-82, -128 + bob], [-110, -118 + bob], [-96, -134 + bob], [-60, -146 + bob]], dark, { line: 0.6 });
  shape(L, [[-40, -150 + bob], [10, -160 + bob], [30, -140 + bob], [-20, -128 + bob]], shade(grey, 0.86), { line: 0.5 });
  // neck and head: upright, or dipped toward the water
  const hx = lerp(56, 96, peck), hy = lerp(-232, -120, peck) + bob, nk = [[44, -150 + bob], [lerp(52, 80, peck), lerp(-196, -142, peck) + bob], [hx, hy]];
  line(L, nk, { w: 3.6, color: PAL.ink }); line(L, nk, { w: 2.6, color: grey });
  dot(L, hx, hy, 12, grey, { line: 0.6 });
  dot(L, hx + 2, hy - 2, 9, shade(PAL.vermilion, 1 - dim * 0.3));
  dot(L, hx + 5, hy - 3, 2.2, PAL.ink);
  const ang = lerp(0.05, 1.0, peck), op = call * 0.28;
  L.save(); L.translate(hx + 10, hy); L.rotate(ang);
  shape(L, [[0, -3], [54, -1 - op * 30], [54, 1 - op * 30], [0, 2]], [196, 180, 140], { smooth: false, line: 0.5 });
  shape(L, [[0, 2], [52, 3 + op * 30], [52, 5 + op * 30], [0, 6]], [180, 164, 126], { smooth: false, line: 0.5 });
  L.restore();
  L.restore();
  registerScale(L, o.id ?? `crane${sd}`, "bird", [x, y], [x, y - h * UNIT], h);
}

/**
 * A chital stag, spotted gold over a pale belly, with branching antlers; running (a bounding
 * gallop) or standing. sticks: the forest Brahmin's fire-sticks and churning staff caught in
 * its antlers. h: metres at the shoulder (0.9); face: 1 runs right, -1 left; run: 0 standing,
 * 1 full gallop; phase: the stride (seconds).
 */
export function deer(L, x, y, t, o = {}) {
  const h = o.h ?? 0.9, s = (h * UNIT) / 120, face = o.face ?? 1, run = clamp01(o.run ?? 1), dim = o.dim ?? 0;
  const coat = shade([196, 128, 58], 1 - dim * 0.3), belly = shade([238, 220, 186], 1 - dim * 0.3), hoofc = [52, 42, 36];
  const ph = (o.phase ?? t) * 2 * Math.PI * 2.4, lift = run * Math.max(0, Math.sin(ph)) * 18, pitch = run * 0.08 * Math.sin(ph + 0.6);
  L.save(); L.translate(x, y - lift * s); L.scale(face * s, s); L.rotate(pitch);
  const leg = (hx, hy, a, d) => { L.save(); L.translate(hx, hy); L.rotate(a); shape(L, [[-7, -4], [7, -4], [5, 40], [3, 64], [-3, 64], [-5, 40]], d, { smooth: false, line: 0.7 }); shape(L, [[-4, 60], [4, 60], [5, 68], [-5, 68]], hoofc, { smooth: false, line: 0.5 }); L.restore(); };
  const swing = (k) => run * 0.75 * Math.sin(ph + k);
  leg(-40, -64, swing(Math.PI) - run * 0.2, shade(coat, 0.84)); leg(38, -62, swing(0) + run * 0.25, shade(coat, 0.84));
  shape(L, [[-60, -96], [-30, -112], [30, -112], [58, -100], [62, -76], [36, -62], [-40, -62], [-62, -74]], coat);
  shape(L, [[-40, -64], [36, -64], [26, -58], [-32, -58]], belly, { line: 0.5 });
  const R = prng(o.seed ?? 7);
  for (let i = 0; i < 16; i++) dot(L, -50 + R() * 96, -104 + R() * 32, 3.2, belly, { a: 0.9 });
  shape(L, [[-60, -96], [-72, -104], [-70, -90]], belly, { line: 0.5 });
  shape(L, [[48, -104], [62, -142], [76, -150], [88, -146], [70, -108], [60, -92]], coat);
  shape(L, [[70, -150], [104, -136], [110, -126], [96, -122], [72, -130]], coat);
  dot(L, 84, -142, 3, PAL.ink); dot(L, 108, -128, 2.4, PAL.ink);
  shape(L, [[70, -152], [62, -168], [74, -160]], shade(coat, 0.8), { line: 0.5 });
  const ant = [[[76, -152], [78, -196], [92, -226]], [[78, -184], [66, -200]], [[84, -210], [102, -218]]];
  for (const a of ant) { line(L, a, { w: 1.6, color: PAL.ink }); line(L, a, { w: 0.9, color: [226, 206, 166] }); }
  if (o.sticks) {
    const sway = 0.12 * Math.sin(ph * 0.5);
    L.save(); L.translate(84, -206); L.rotate(-0.35 + sway);
    shape(L, [[-48, -4], [54, -8], [54, -1], [-48, 3]], [150, 104, 60], { smooth: false, line: 0.6 }); // the lower fire-stick
    shape(L, [[-40, 10], [44, 4], [44, 11], [-40, 17]], [170, 122, 72], { smooth: false, line: 0.6 }); // the upper
    L.rotate(1.1); shape(L, [[-60, -2], [40, -3], [40, 3], [-60, 2]], [128, 86, 50], { smooth: false, line: 0.5 }); // the churning staff
    line(L, [[-20, -1], [-14, 18], [-4, -2]], { w: 0.5, color: [220, 200, 150] }); // its cord
    L.restore();
  }
  leg(-30, -62, swing(Math.PI + 0.5) - run * 0.15, coat); leg(46, -60, swing(0.5) + run * 0.2, coat);
  shape(L, [[-60, -94], [-68, -110], [-62, -112], [-56, -98]], coat, { line: 0.5 });
  L.restore();
  registerScale(L, o.id ?? "deer", "deer", [x, y], [x, y - h * UNIT], h);
}

/**
 * A volley of arrows shot up into the sky from a bow (Arjuna's rain of arrows): each arrow
 * leaves the bow at its time and climbs fast and straight, shrinking into the dark.
 * from: [x, y] world px of the bow; times: when each arrow leaves; angle (radians from up,
 * + toward the right); speed m/s.
 */
export function volley(L, from, t, o = {}) {
  const times = o.times ?? [], speed = m(o.speed ?? 34), life = o.life ?? 0.9, R = prng(o.seed ?? 13);
  for (const t0 of times) {
    const spread = (R() - 0.5) * 0.32, a = (o.angle ?? 0.35) + spread, age = t - t0;
    if (age < 0 || age > life) continue;
    const d = speed * age, dir = [Math.sin(a), -Math.cos(a)], tip = [from[0] + dir[0] * d, from[1] + dir[1] * d], len = m(0.75);
    const tail = [tip[0] - dir[0] * len, tip[1] - dir[1] * len], fade = 1 - clamp01((age - life * 0.6) / (life * 0.4));
    line(L, [tail, tip], { w: 1.6, color: PAL.ink, a: fade });
    line(L, [tail, tip], { w: 0.8, color: [214, 186, 132], a: fade });
    const n = [-dir[1], dir[0]];
    for (const sg of [-1, 1]) shape(L, [[tail[0], tail[1]], [tail[0] + dir[0] * m(0.12) + sg * n[0] * m(0.05), tail[1] + dir[1] * m(0.12) + sg * n[1] * m(0.05)], [tail[0] + dir[0] * m(0.16), tail[1] + dir[1] * m(0.16)]], PAL.vermilion, { smooth: false, line: 0.4 });
    shape(L, [[tip[0] + n[0] * m(0.03), tip[1] + n[1] * m(0.03)], [tip[0] + dir[0] * m(0.08), tip[1] + dir[1] * m(0.08)], [tip[0] - n[0] * m(0.03), tip[1] - n[1] * m(0.03)]], [200, 200, 206], { smooth: false, line: 0.4 });
  }
}

// ----------------------------------------------------------------- props a hand holds
/** A hero's longbow held upright in the front hand: a recurved bamboo stave in gold bands, its
 *  string pulled back toward the chest by `draw` (0..1). For a figure's `prop`. */
export function bowProp(draw = 0) {
  return (L, j) => {
    const hand = j.armF.end, H = j.B.headR * 3.4, top = [hand[0] + 10, hand[1] - H], bot = [hand[0] + 10, hand[1] + H];
    const stave = [bot, [hand[0] + 60, hand[1] + H * 0.5], [hand[0] + 34, hand[1]], [hand[0] + 60, hand[1] - H * 0.5], top];
    L.save(); L.beginPath(); stave.forEach(([a, b], i) => (i ? L.lineTo(a, b) : L.moveTo(a, b)));
    L.lineCap = "round"; L.lineJoin = "round"; L.lineWidth = inkW(L, 3.4); L.strokeStyle = css(PAL.ink); L.stroke();
    L.lineWidth = inkW(L, 2.2); L.strokeStyle = css([150, 96, 50]); L.stroke(); L.restore();
    for (const k of [0.2, 0.5, 0.8]) dot(L, ...lerpP(stave[1], stave[3], k), 5, PAL.gold);
    const nock = [hand[0] + 10 - draw * j.B.headR * 2.2, hand[1]];
    line(L, [top, nock, bot], { w: 0.5, color: [236, 226, 200] });
  };
}
/** A gada, the warrior's mace, held in the front hand and resting on the shoulder: a long
 *  gold-bound haft and a ribbed iron head. For a figure's `prop`. */
export function maceProp() {
  return (L, j) => {
    const hand = j.armF.end, up = [j.sh[0] - j.B.headR * 0.6, j.sh[1] - j.B.headR * 2.2];
    line(L, [hand, up], { w: 3, color: PAL.ink }); line(L, [hand, up], { w: 2, color: [150, 106, 60] });
    dot(L, up[0], up[1], j.B.headR * 0.62, [96, 92, 98], { line: 1 });
    for (const a of [0, 1.05, 2.1]) { L.save(); L.translate(up[0], up[1]); L.rotate(a); line(L, [[-j.B.headR * 0.6, 0], [j.B.headR * 0.6, 0]], { w: 0.6, color: PAL.gold }); L.restore(); }
    dot(L, up[0], up[1] - j.B.headR * 0.62, j.B.headR * 0.14, PAL.gold, { line: 0.5 });
  };
}
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
