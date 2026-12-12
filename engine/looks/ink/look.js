/**
 * Ink look: a Kalighat pat, brush and wash on handmade paper.
 *
 * Kalighat painters in nineteenth-century Calcutta drew a figure in one confident, swelling
 * brush line, filled it with flat watercolour and shaded each limb with a darker band along its
 * contour, so bodies look full and round with almost no detail. Here every frame is a sheet of
 * paper; the set and the cast are painted onto it (multiplied, so the paper shows through the
 * wash); and because each drawing is redrawn by hand, the line "boils": it shifts a little
 * from one drawing to the next (drawings change on twos, kit.js MOTION).
 *
 *   paper(c, env)                 the sheet, toned by the light (a dusk wash over it)
 *   painted(c, fn, o)             paint with fn(P) into a layer multiplied onto the paper (o.mode: another blend)
 *   setBoil(drawing, amt)         which drawing is on screen: seeds the line's wobble
 *   brush(P, pts, w, o)           one brush line along a path, swelling and tapering
 *   wash(P, pts, rgb, o)          a flat wash with the Kalighat contour shading
 *   writeOn(c, text, x, y, a, o)  words brushed on left to right as a goes 0..1
 *   look                          the finish and the two cuts (bleed, wash)
 */
import { W, H, clamp01, lerp, smoother, prng, mkCanvas, devaDigits } from "../../core.js";
import { registerText } from "../../film.js";

export const INK = [30, 22, 18];
export const PAPER = [240, 230, 204];
export const PAINT = {
  ink: INK,
  paper: PAPER,
  skin: [238, 206, 160],
  sage: [222, 184, 140],
  ochre: [214, 150, 70],
  vermilion: [212, 70, 44],
  indigo: [70, 92, 150],
  leaf: [104, 150, 84],
  paddy: [150, 186, 96],
  water: [126, 170, 190],
  mud: [150, 116, 80],
  ash: [200, 196, 186],
  white: [250, 246, 236],
  lamp: [236, 196, 120],
};
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const shade = (c, k = 0.78) => c.map((v) => v * k);
/** A paint by name ("indigo") or an [r, g, b]. */
export const paint = (v) => (typeof v === "string" && PAINT[v] ? PAINT[v] : v);

// ------------------------------------------------------------------ the paper
const FIBRE = (() => {
  if (typeof document === "undefined") return null;
  const cv = mkCanvas(512, 512), g = cv.getContext("2d"), r = prng(9031);
  g.fillStyle = "#808080"; g.fillRect(0, 0, 512, 512);
  // mottling: the paper took the size unevenly
  for (let i = 0; i < 60; i++) {
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const v = r() < 0.5 ? "70,60,40" : "255,250,235";
    gr.addColorStop(0, `rgba(${v},${0.05 + r() * 0.06})`); gr.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // fibres: short curled hairs pressed into the sheet
  g.lineCap = "round";
  for (let i = 0; i < 700; i++) {
    const x = r() * 512, y = r() * 512, a = r() * 7, l = 4 + r() * 16;
    g.strokeStyle = `rgba(${r() < 0.6 ? "90,70,45" : "255,252,240"},${0.08 + r() * 0.14})`;
    g.lineWidth = 0.6 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 4, y + Math.sin(a) * l * 0.5 + r() * 4, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return cv;
})();

/** The sheet. env.light: { dim 0..1 (a grey-indigo wash laid over the whole sheet), warm 0..1
 *  (the paper's yellowing) }. env.params.paper: the sheet's colour. */
export function paper(c, env = {}) {
  const lt = env.light ?? {}, dim = lt.dim ?? 0, warm = lt.warm ?? 0.5;
  const base = paint(env.params?.paper) ?? PAPER;
  const col = [lerp(base[0], base[0] + 8, warm) * (1 - 0.32 * dim), lerp(base[1], base[1] - 4, warm) * (1 - 0.3 * dim), lerp(base[2] + 6, base[2] - 14, warm) * (1 - 0.18 * dim)];
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = css(col); c.fillRect(0, 0, W, H);
  if (FIBRE) {
    c.globalCompositeOperation = "overlay"; c.globalAlpha = 0.55;
    c.fillStyle = c.createPattern(FIBRE, "repeat"); c.fillRect(0, 0, W, H);
  }
  c.restore();
}

// ------------------------------------------------------------------ the line's boil
let BOIL = { d: 0, amt: 1.6 };
/** The drawing on screen (changes every MOTION.step frames) and how far a line wobbles (px). */
export function setBoil(drawing, amt = 1.6) { BOIL = { d: drawing % 997, amt }; }
/** A point moved by this drawing's wobble: smooth along a line, different each drawing. */
export function boil(p, k = 1) {
  const [x, y] = p, d = BOIL.d, a = BOIL.amt * k;
  return [x + a * Math.sin(x * 0.021 + y * 0.013 + d * 12.9898), y + a * Math.sin(x * 0.017 - y * 0.019 + d * 78.233)];
}

// ------------------------------------------------------------------ paint layers
const POOL = [];
let level = 0;
/**
 * Paint with fn(P) (the caller's transform applied) into a layer, then lay it on the paper.
 * Paint is multiplied, so the sheet shows through every wash. o.alpha: the layer's strength;
 * o.wet 0..1: the paint is still going on (soft and faint), for an entrance.
 */
export function painted(c, fn, o = {}) {
  if (!POOL[level]) POOL[level] = mkCanvas(W, H);
  const cv = POOL[level++];
  try {
    const P = cv.getContext("2d");
    P.setTransform(1, 0, 0, 1, 0, 0); P.globalCompositeOperation = "source-over"; P.globalAlpha = 1; P.filter = "none";
    P.clearRect(0, 0, W, H);
    P.setTransform(c.getTransform());
    fn(P);
    const wet = clamp01(o.wet ?? 0);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = o.mode ?? "multiply";
    c.globalAlpha = (o.alpha ?? 1) * (1 - wet * 0.8);
    c.filter = wet > 0.01 ? `blur(${(wet * 10).toFixed(1)}px)` : "none";
    c.drawImage(cv, 0, 0);
    c.restore();
  } finally { level--; }
}

/** A smooth path through points (Catmull-Rom), sampled n points per span. */
export function spline(pts, n = 6, closed = false) {
  if (pts.length < 3) return pts.slice();
  const out = [], N = pts.length, P = (i) => (closed ? pts[(i + N) % N] : pts[Math.max(0, Math.min(N - 1, i))]);
  const spans = closed ? N : N - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  if (!closed) out.push(pts[N - 1]);
  return out;
}

/**
 * One brush line along pts: it swells from a fine entry to w and thins out again, with the
 * small pressure changes of a hand (seeded by o.seed). o: { rgb, alpha, taper (share of the
 * line spent arriving and leaving, 0.18), boil (wobble scale), smooth (spline it) }.
 */
export function brush(P, pts, w, o = {}) {
  if (pts.length < 2) return;
  const path = (o.smooth ?? true) ? spline(pts, 5) : pts;
  const q = path.map((p) => boil(p, o.boil ?? 1)), n = q.length, taper = o.taper ?? 0.18, s = o.seed ?? 1;
  let total = 0; const acc = [0];
  for (let i = 1; i < n; i++) { total += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); acc.push(total); }
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const u = total ? acc[i] / total : 0;
    const prof = Math.min(1, u / taper, (1 - u) / taper) ** 0.7;
    const press = 0.82 + 0.18 * Math.sin(u * 9 + s * 3.1) * Math.sin(u * 4.3 + s);
    const half = Math.max(0.35, (w / 2) * prof * press);
    const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    left.push([q[i][0] - (dy / l) * half, q[i][1] + (dx / l) * half]);
    right.push([q[i][0] + (dy / l) * half, q[i][1] - (dx / l) * half]);
  }
  P.beginPath();
  left.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y)));
  for (let i = n - 1; i >= 0; i--) P.lineTo(right[i][0], right[i][1]);
  P.closePath();
  P.fillStyle = css(o.rgb ?? INK, o.alpha ?? 0.94);
  P.fill();
}

/** Trace a closed outline through pts (smooth unless o.smooth is false), with the boil. */
export function outline(P, pts, smooth = true) {
  const path = (smooth ? spline(pts, 5, true) : pts).map((p) => boil(p, 0.8));
  P.beginPath(); path.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath();
  return path;
}

/**
 * A flat wash of colour inside pts, shaded the Kalighat way: a darker band hugging the contour
 * (o.band, its width in local px, 0 for none), then the brush line round it (o.line, its width;
 * 0 for none). o: { smooth, open (draw the line only along these index ranges [[i0, i1]]) }.
 */
export function wash(P, pts, rgb, o = {}) {
  const path = outline(P, pts, o.smooth ?? true);
  P.fillStyle = css(rgb, o.alpha ?? 1);
  P.fill();
  const band = o.band ?? 14;
  if (band > 0) {
    P.save(); P.clip();
    P.lineJoin = "round";
    for (const [k, a] of [[2, 0.1], [1.3, 0.12], [0.7, 0.16]]) {
      P.lineWidth = band * k; P.strokeStyle = css(shade(rgb, 0.62), a); P.stroke();
    }
    P.restore();
  }
  const lw = o.line ?? 5;
  if (lw > 0) {
    P.lineJoin = "round"; P.lineWidth = lw; P.strokeStyle = css(INK, 0.9);
    P.beginPath(); path.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath(); P.stroke();
  }
}

/** Dry-brush ticks along a line (grass, seedlings, thatch): n strokes from base points up. */
export function ticks(P, from, to, n, h, o = {}) {
  const r = prng(o.seed ?? 5);
  for (let i = 0; i < n; i++) {
    const k = (i + r() * 0.6) / n, x = lerp(from[0], to[0], k), y = lerp(from[1], to[1], k), lean = (r() - 0.5) * (o.lean ?? 0.6) + (o.sway ?? 0);
    const hh = h * (0.6 + r() * 0.5);
    brush(P, [[x, y], [x + lean * hh * 0.4, y - hh * 0.55], [x + lean * hh, y - hh]], o.w ?? 5, { rgb: o.rgb ?? INK, alpha: o.alpha ?? 0.85, seed: i + (o.seed ?? 5), taper: 0.4 });
  }
}

// ------------------------------------------------------------------ words
/**
 * Words brushed onto the sheet. A caption sits on a torn strip of fresh paper (so it reads over
 * any painting) and is written left to right as a goes 0..0.6, then holds; it fades out with a.
 * o: { size, font, weight, kind, id, strip (false for none), rgb }.
 */
export function writeOn(c, text, y, a, o = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  const font = o.font ?? "Kalam", weight = o.weight ?? 700;
  let size = o.size ?? 66;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `${weight} ${size}px "${font}"`;
  let tw = c.measureText(text).width;
  const room = 860;
  if (tw > room) { size = Math.max(size * 0.8, size * room / tw); c.font = `${weight} ${size}px "${font}"`; tw = c.measureText(text).width; }
  const h = size * 1.6, w = Math.min(940, tw + size * 1.2), x0 = 540 - w / 2, y0 = y - h / 2;
  const fadeOut = o.fading ? a : 1;
  if (o.strip !== false) {
    // a torn strip: its long edges wander like hand-torn paper
    const r = prng(o.seed ?? Math.round(y)), top = [], bot = [];
    for (let i = 0; i <= 16; i++) { const x = x0 - 10 + (w + 20) * i / 16; top.push([x, y0 + (r() - 0.5) * 7]); bot.push([x, y0 + h + (r() - 0.5) * 7]); }
    c.globalAlpha = clamp01(a * 2.2) * 0.97;
    c.beginPath(); top.forEach(([x, yy], i) => (i ? c.lineTo(x, yy) : c.moveTo(x, yy))); for (let i = bot.length - 1; i >= 0; i--) c.lineTo(...bot[i]); c.closePath();
    c.fillStyle = css(o.stripRgb ?? [246, 238, 216]); c.fill();
    c.strokeStyle = css(INK, 0.18); c.lineWidth = 2; c.stroke();
  }
  // written left to right: the brush has reached `k` of the way along the line
  const k = clamp01(a / 0.6), xr = 540 - tw / 2 + (tw + size * 0.4) * k;
  c.beginPath(); c.rect(0, 0, xr, H); c.clip();
  c.globalAlpha = clamp01(a * 1.5);
  c.fillStyle = css(o.rgb ?? INK, 0.95); c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, 540, y + size * 0.05);
  c.restore();
  if (a > 0.5) registerText(o.id ?? text, [x0, y0, x0 + w, y0 + h], text, o.kind ?? "caption");
}

/** A timeline text: the title large and unframed in the sky, anything else on a strip low down. */
export function caption(c, x, a) {
  if (x.kind === "title") writeOn(c, x.text, 430, a, { id: x.id, kind: "title", size: 120, font: "Amita", weight: 700, strip: false, rgb: PAINT.vermilion });
  else writeOn(c, x.text, 1590, a, { id: x.id, kind: x.kind });
}
/** A name card for the model sheet and the like. */
export function plate(c, text, y, a, o = {}) { writeOn(c, text, y, a, { size: o.size ?? 52, id: o.id, kind: o.kind ?? "label" }); }

// ------------------------------------------------------------------ cuts and finish
/** An irregular blot of radius r at (x, y), its rim wandering (seed). */
function blot(g, x, y, r, seed) {
  const pts = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, wob = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 7 + seed * 2.3) + 0.04 * Math.sin(a * 13 + seed * 5.1);
    pts.push([x + Math.cos(a) * r * wob, y + Math.sin(a) * r * wob]);
  }
  g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath();
}
/** A drop of ink lands and spreads over the old picture; the new one opens out of its centre. */
function bleedCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  const R = 1250;
  if (k < 0.5) {
    drawPrev(ctx);
    const e = smoother(k * 2);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "multiply";
    blot(ctx, 540, 900, R * e, 3); ctx.fillStyle = css([60, 52, 58]); ctx.fill();
    ctx.restore();
  } else {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = css([60, 52, 58]); ctx.fillRect(0, 0, W, H); ctx.restore();
    const b = blend.getContext("2d");
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
    drawCur(b);
    const e = smoother((k - 0.5) * 2);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    blot(ctx, 540, 900, R * e, 9); ctx.clip();
    ctx.drawImage(blend, 0, 0);
    ctx.restore();
  }
}
/** A wet wash is drawn down the sheet; under its rim the new picture appears. */
function washCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  drawPrev(ctx);
  const b = blend.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  drawCur(b);
  const e = smoother(k), y = -120 + (H + 240) * e;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0);
  for (let x = W; x >= 0; x -= 30) ctx.lineTo(x, y + 26 * Math.sin(x * 0.012 + k * 6) + 12 * Math.sin(x * 0.041));
  ctx.closePath(); ctx.clip();
  ctx.drawImage(blend, 0, 0);
  ctx.restore();
  // the wet rim: a darker line of pooled pigment along the wash's edge
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "multiply";
  ctx.strokeStyle = css([120, 140, 160], 0.5); ctx.lineWidth = 14;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 30) { const yy = y + 26 * Math.sin(x * 0.012 + k * 6) + 12 * Math.sin(x * 0.041); x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
  ctx.stroke(); ctx.restore();
}

export const look = {
  name: "ink",
  grade: { hi: [255, 236, 200], lo: [40, 34, 50], bloom: 0, hiA: 0.08, loA: 0.18 },
  transitions: { bleed: bleedCut, wash: washCut },
  finish(ctx, t, info) {
    info.gradePass(info.grade);
    info.tone({ contrast: 1.05, saturate: 0.96 });
    info.vignette(0.32, [70, 54, 36]);
    info.grain(0.018);
  },
};
export default look;
