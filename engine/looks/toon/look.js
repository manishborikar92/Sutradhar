/**
 * Toon look: a modern 2D cartoon for wordless comedy. Flat colour, one cel shadow on every
 * shape, a thick dark outline of even weight, big heads with big eyes that act, and the symbols
 * cartoons use instead of words (a "!" over a head, stars round it, a light bulb, sweat drops).
 * Nothing is textured: a silent gag has to read at a glance on a phone.
 *
 *   sky(c, env)                     the backdrop sky: a soft two-colour gradient, keyed by time
 *   shape(P, pts, rgb, o)           a flat shape: fill, a cel shadow on one side, an outline
 *   blob(P, path, rgb, o)           the same for a path you build yourself (path(P) traces it)
 *   line(P, pts, w, o)              a single dark stroke (a crease, a mouth, a brow)
 *   writeOn(c, text, y, a, o)       words popped on in a rounded sign
 *   look                            the finish and the two cuts (iris, pop)
 */
import { W, H, clamp01, lerp, smoother, devaDigits } from "../../core.js";
import { registerText } from "../../film.js";

export const LINE = [38, 28, 34];
export const COL = {
  line: LINE,
  white: [250, 248, 240],
  // skin: light to dark
  skin: [246, 196, 150],
  tan: [222, 160, 110],
  brown: [178, 116, 76],
  deep: [130, 82, 56],
  // cloth
  saffron: [246, 164, 42],
  marigold: [252, 204, 60],
  red: [222, 66, 56],
  rani: [222, 70, 130],
  blue: [64, 120, 214],
  indigo: [54, 62, 130],
  teal: [40, 160, 160],
  green: [90, 170, 86],
  leaf: [94, 176, 80],
  grass: [126, 196, 92],
  olive: [130, 142, 62],
  purple: [134, 84, 170],
  cream: [246, 236, 210],
  grey: [150, 150, 160],
  charcoal: [70, 68, 78],
  gold: [244, 198, 64],
  earth: [222, 178, 118],
  mud: [176, 124, 82],
  stone: [176, 170, 162],
  wood: [168, 110, 62],
  water: [90, 170, 226],
  night: [34, 44, 92],
  // skies
  day: [126, 202, 240],
  dayLow: [210, 238, 250],
  dusk: [250, 150, 110],
  duskLow: [254, 216, 150],
  dark: [26, 32, 72],
  darkLow: [64, 70, 130],
  dawn: [250, 190, 160],
  dawnLow: [254, 236, 200],
};
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const shade = (c, k = 0.8) => c.map((v) => v * k);
export const tint = (c, k = 0.3) => c.map((v) => v + (255 - v) * k);
/** A colour by name ("saffron") or an [r, g, b]. */
export const col = (v) => (typeof v === "string" && COL[v] ? COL[v] : v);

/** The outline's width in world px: one weight for everything, so the picture reads as one hand. */
export let LW = 7;
export const setLine = (w) => { LW = w; };

// ------------------------------------------------------------------ the sky
const SKIES = { day: ["day", "dayLow"], dusk: ["dusk", "duskLow"], night: ["dark", "darkLow"], dawn: ["dawn", "dawnLow"] };
/** The sky's two colours at t. env.params.sky: a name (day, dusk, night, dawn) or [[t, name], ...]. */
export function skyAt(env = {}) {
  const keys = env.params?.sky ?? "day", t = env.t ?? 0;
  const pair = (n) => (SKIES[n] ?? SKIES.day).map((k) => COL[k]);
  if (!Array.isArray(keys)) return pair(keys);
  let cur = pair(keys[0][1]);
  for (let i = 1; i < keys.length; i++) {
    // each key is reached at its time, after a fade of keys[i][2] seconds (default 1.5)
    const [t1, b, d = 1.5] = keys[i], u = smoother((t - (t1 - d)) / d);
    if (u <= 0) break;
    const B = pair(b); cur = cur.map((c, j) => c.map((v, k) => lerp(v, B[j][k], u)));
  }
  return cur;
}
/** night 0..1: how far the sky is toward night (the set uses it to light windows and the moon). */
export function nightOf(env = {}) {
  const [top] = skyAt(env), [d] = SKIES.day.map((k) => COL[k]), [n] = SKIES.night.map((k) => COL[k]);
  return clamp01((d[2] - top[2]) / (d[2] - n[2]));
}

export function sky(c, env = {}) {
  const [top, low] = skyAt(env), dim = env.light?.dim ?? 0;
  const k = 1 - 0.45 * dim;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, css(top.map((v) => v * k))); g.addColorStop(0.75, css(low.map((v) => v * k)));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.restore();
}

// ------------------------------------------------------------------ shapes
/** A smooth closed path through points (Catmull-Rom). */
export function trace(P, pts, smooth = true) {
  P.beginPath();
  if (!smooth || pts.length < 3) { pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); return; }
  const n = pts.length, Q = (i) => pts[(i + n) % n];
  P.moveTo(...Q(0));
  for (let i = 0; i < n; i++) {
    const p0 = Q(i - 1), p1 = Q(i), p2 = Q(i + 1), p3 = Q(i + 2);
    P.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  P.closePath();
}

/**
 * A flat shape with its cel shadow and outline. o: { smooth (true), line (LW; 0 for none),
 * shadow (0.82: how dark the cel shadow is; 0 for none), dir ([dx, dy]: where the shadow falls,
 * as a share of the shape's size; default down and back), alpha }.
 */
export function shape(P, pts, rgb, o = {}) {
  blob(P, (Q) => trace(Q, pts, o.smooth ?? true), rgb, { ...o, size: o.size ?? extent(pts) });
}
const extent = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); };

/** A shape from a path builder: path(P) traces it. Same o as shape, with o.size its rough size. */
export function blob(P, path, rgb, o = {}) {
  const a = o.alpha ?? 1;
  path(P);
  P.fillStyle = css(col(rgb), a); P.fill();
  const sh = o.shadow ?? 0.82;
  if (sh > 0) {
    // the cel shadow: the same shape, darker, cut by a copy of itself moved toward the light
    const s = o.size ?? 200, d = o.dir ?? [-0.16, -0.12];
    P.save(); path(P); P.clip();
    P.translate(d[0] * s, d[1] * s); path(P);
    P.rect(-1e5, -1e5, 2e5, 2e5);
    P.fillStyle = css(shade(col(rgb), sh), a); P.fill("evenodd");
    P.restore();
  }
  const lw = o.line ?? LW;
  if (lw > 0) { path(P); P.lineJoin = "round"; P.lineWidth = lw; P.strokeStyle = css(o.lineRgb ?? LINE, a); P.stroke(); }
}

/** A stroke along points (smoothed through their midpoints), round ends. */
export function line(P, pts, w = LW, o = {}) {
  if (pts.length < 2) return;
  P.beginPath(); P.moveTo(...pts[0]);
  if (pts.length === 2) P.lineTo(...pts[1]);
  else {
    for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; P.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
    P.lineTo(...pts[pts.length - 1]);
  }
  P.lineCap = "round"; P.lineJoin = "round"; P.lineWidth = w; P.strokeStyle = css(o.rgb ?? LINE, o.alpha ?? 1); P.stroke();
}

/** A disc. o as for blob. */
export function disc(P, x, y, r, rgb, o = {}) {
  blob(P, (Q) => { Q.beginPath(); Q.arc(x, y, r, 0, Math.PI * 2); }, rgb, { size: r * 2, ...o });
}
/** An ellipse. o as for blob. */
export function oval(P, x, y, rx, ry, rgb, o = {}) {
  blob(P, (Q) => { Q.beginPath(); Q.ellipse(x, y, rx, ry, o.rot ?? 0, 0, Math.PI * 2); }, rgb, { size: Math.max(rx, ry) * 2, ...o });
}

// ------------------------------------------------------------------ words
/**
 * Words popped on in a rounded sign: it scales up with a little overshoot as a goes 0..0.3,
 * holds, and fades with a. o: { size, font, id, kind, rgb, bg }.
 */
export function writeOn(c, text, y, a, o = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  const font = o.font ?? "Sura", weight = o.weight ?? 700;
  let size = o.size ?? 64;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `${weight} ${size}px "${font}"`;
  let tw = c.measureText(text).width;
  if (tw > 860) { size *= 860 / tw; c.font = `${weight} ${size}px "${font}"`; tw = c.measureText(text).width; }
  const pop = a < 0.3 ? 1 + 0.18 * Math.sin(Math.PI * a / 0.3) - 0.18 * (1 - a / 0.3) : 1;
  const w = tw + size * 1.2, h = size * 1.6;
  c.translate(540, y); c.scale(pop, pop); c.globalAlpha = clamp01(a * 3);
  if (o.sign !== false) {
    c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h / 2);
    c.fillStyle = css(o.bg ?? COL.cream); c.fill(); c.lineWidth = 8; c.strokeStyle = css(LINE); c.stroke();
  }
  c.fillStyle = css(o.rgb ?? LINE); c.textAlign = "center"; c.textBaseline = "middle";
  if (o.sign === false) { c.lineWidth = size * 0.16; c.strokeStyle = css(LINE); c.lineJoin = "round"; c.strokeText(text, 0, size * 0.05); }
  c.fillText(text, 0, size * 0.05);
  c.restore();
  if (a > 0.5) registerText(o.id ?? text, [540 - w / 2, y - h / 2, 540 + w / 2, y + h / 2], text, o.kind ?? "caption");
}

/** A timeline text: a title big and outlined in the sky, anything else in a sign low down. */
export function caption(c, x, a) {
  if (x.kind === "title") writeOn(c, x.text, 420, a, { id: x.id, kind: "title", size: 132, font: "Yatra One", weight: 400, sign: false, rgb: COL.marigold });
  else writeOn(c, x.text, 1600, a, { id: x.id, kind: x.kind });
}
/** A name card for the model sheet. */
export function plate(c, text, y, a, o = {}) { writeOn(c, text, y, a, { size: o.size ?? 48, id: o.id, kind: o.kind ?? "label" }); }

// ------------------------------------------------------------------ cuts and finish
/** The cartoon iris: the old picture closes to a circle on the action, black, then opens on the new one. */
function irisCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  const R = Math.hypot(W, H) * 0.6, half = k < 0.5, e = half ? 1 - smoother(k * 2) : smoother((k - 0.5) * 2);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = css(LINE); ctx.fillRect(0, 0, W, H); ctx.restore();
  const b = blend.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  (half ? drawPrev : drawCur)(b);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath(); ctx.arc(540, 900, Math.max(0.5, R * e), 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(blend, 0, 0);
  ctx.restore();
}
/** A pop: the new picture bursts out of the middle in a star, over the old one. */
function popCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  drawPrev(ctx);
  const b = blend.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  drawCur(b);
  const e = smoother(k), R = Math.hypot(W, H) * 0.75 * e;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + k, r = i % 2 ? R * 0.8 : R; i ? ctx.lineTo(540 + Math.cos(a) * r, 900 + Math.sin(a) * r) : ctx.moveTo(540 + Math.cos(a) * r, 900 + Math.sin(a) * r); }
  ctx.closePath(); ctx.clip(); ctx.drawImage(blend, 0, 0);
  ctx.restore();
}

export const look = {
  name: "toon",
  grade: { hi: [255, 250, 236], lo: [30, 24, 46], bloom: 0, hiA: 0.04, loA: 0.1 },
  transitions: { iris: irisCut, pop: popCut },
  finish(ctx, t, info) {
    info.gradePass(info.grade);
    info.tone({ contrast: 1.02, saturate: 1.06 });
    info.vignette(0.18, [20, 16, 40]);
  },
};
export default look;
