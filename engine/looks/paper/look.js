/**
 * Paper look: Sanjhi, the cut-paper art of Mathura and Vrindavan, staged as a paper theatre.
 *
 * Sanjhi artists cut pictures out of paper with scissors so fine the paper turns to lace: rows
 * of tiny diamonds, rosettes, leaf veins and borders, laid over a sheet of another colour so
 * the colour shows through the holes. Here every piece of the picture is a sheet of coloured
 * paper cut with scissors (straight little cuts, never a brush curve), lit from the front and
 * held a few millimetres above the piece behind it, so it throws a soft shadow (a multiplane
 * paper theatre). Characters are jointed with brass split pins; pieces flutter a little in the
 * wind, and stop when the wind stops.
 *
 *   sheet(c, env)                the backing sheet, its colour keyed by the light
 *   piece(c, fn, o)              cut one piece: draw it with fn(P), punch its holes, lay it down
 *                                with its shadow (o.lift: how far it stands off the sheet, px)
 *   cut(P, pts, rgb, o)          a shape cut with scissors: straight snips round the outline
 *   punch(P, fn)                 cut holes in the piece being drawn: fn(P) fills the holes
 *   diamonds(P, a, b, n, s)      a row of diamond holes along a line
 *   rosette(P, x, y, r, petals)  a flower of holes
 *   pin(P, p, r)                 a brass split pin through a joint
 *   look                         the finish and the two cuts (fold, slide)
 */
import { W, H, clamp01, lerp, smoother, prng, mkCanvas, devaDigits } from "../../core.js";
import { registerText } from "../../film.js";

export const PAPERS = {
  cream: [244, 232, 204],
  white: [250, 246, 236],
  black: [34, 26, 30],
  saffron: [238, 140, 40],
  marigold: [246, 184, 46],
  vermilion: [212, 58, 40],
  rani: [214, 52, 110],
  peacock: [24, 120, 140],
  indigo: [44, 52, 112],
  sky: [120, 176, 214],
  dawn: [246, 200, 150],
  leaf: [72, 140, 70],
  moss: [110, 128, 60],
  stone: [150, 136, 124],
  rock: [112, 96, 92],
  skin: [226, 170, 120],
  fur: [196, 128, 64],
  gold: [222, 172, 60],
};
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const shade = (c, k = 0.78) => c.map((v) => v * k);
export const tint = (c, k = 0.3) => c.map((v) => v + (255 - v) * k);
/** A paper by name ("rani") or an [r, g, b]. */
export const paper = (v) => (typeof v === "string" && PAPERS[v] ? PAPERS[v] : v);

// ------------------------------------------------------------------ the paper's grain
const GRAIN = (() => {
  if (typeof document === "undefined") return null;
  const cv = mkCanvas(384, 384), g = cv.getContext("2d"), r = prng(4417);
  g.fillStyle = "#808080"; g.fillRect(0, 0, 384, 384);
  // the laid lines of handmade paper, and a little blotching
  for (let y = 0; y < 384; y += 6) { g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.03})`; g.fillRect(0, y, 384, 2); }
  for (let i = 0; i < 40; i++) {
    const x = r() * 384, y = r() * 384, rad = 20 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${r() < 0.5 ? "60,50,40" : "255,250,240"},${0.05 + r() * 0.05})`); gr.addColorStop(1, "rgba(128,128,128,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 260; i++) {
    const x = r() * 384, y = r() * 384, a = r() * 7, l = 3 + r() * 9;
    g.strokeStyle = `rgba(${r() < 0.5 ? "70,60,50" : "255,255,250"},${0.08 + r() * 0.1})`; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return cv;
})();

/** The backing sheet. env.params.sky: [[t, paper], ...] or a paper; env.light.dim darkens it. */
export function sheet(c, env = {}) {
  const lt = env.light ?? {}, dim = lt.dim ?? 0, warm = lt.warm ?? 0.4;
  const keys = env.params?.sky ?? "dawn", t = env.t ?? 0;
  let col = paper(Array.isArray(keys) && Array.isArray(keys[0]) ? keys[0][1] : keys);
  if (Array.isArray(keys) && Array.isArray(keys[0])) {
    for (let i = 1; i < keys.length; i++) {
      const [t0, a] = keys[i - 1], [t1, b] = keys[i];
      if (t >= t0) { const u = smoother((t - t0) / Math.max(1e-6, t1 - t0)), A = paper(a), B = paper(b); col = A.map((v, k) => lerp(v, B[k], u)); }
    }
  }
  col = col.map((v, k) => v * (1 - dim * (k === 2 ? 0.25 : 0.4)) + (k === 0 ? 10 : k === 2 ? -8 : 0) * warm);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  // a little lighter at the top, where the lamp over the theatre falls
  const gr = c.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, css(tint(col, 0.12))); gr.addColorStop(1, css(shade(col, 0.9)));
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  if (GRAIN) { c.globalCompositeOperation = "overlay"; c.globalAlpha = 0.5; c.fillStyle = c.createPattern(GRAIN, "repeat"); c.fillRect(0, 0, W, H); }
  c.restore();
}

// ------------------------------------------------------------------ pieces
const POOL = [];
let level = 0;
/**
 * One cut piece. fn(P) draws it (the caller's transform applied); punch() inside fn cuts holes.
 * The piece is laid on c with the paper's grain and a soft shadow below and to the right, as
 * long as o.lift (px off the sheet, 0 flat) says. o.alpha fades it; o.wet is unused here.
 */
export function piece(c, fn, o = {}) {
  if (!POOL[level]) POOL[level] = mkCanvas(W, H);
  const cv = POOL[level++];
  try {
    const P = cv.getContext("2d");
    P.setTransform(1, 0, 0, 1, 0, 0); P.globalCompositeOperation = "source-over"; P.globalAlpha = 1; P.filter = "none";
    P.shadowColor = "transparent"; P.clearRect(0, 0, W, H);
    P.setTransform(c.getTransform());
    fn(P);
    P.setTransform(1, 0, 0, 1, 0, 0);
    if (GRAIN) { P.globalCompositeOperation = "source-atop"; P.globalAlpha = 0.35; P.fillStyle = P.createPattern(GRAIN, "repeat"); P.fillRect(0, 0, W, H); }
    P.globalCompositeOperation = "source-over"; P.globalAlpha = 1;
    const lift = o.lift ?? 8, k = Math.hypot(c.getTransform().a, c.getTransform().b);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = o.alpha ?? 1;
    if (lift > 0) {
      c.shadowColor = `rgba(40,22,16,${o.shadow ?? 0.34})`;
      c.shadowBlur = (4 + lift * 0.9) * Math.min(1.6, Math.max(0.5, k));
      c.shadowOffsetX = lift * 0.45 * Math.min(1.6, Math.max(0.5, k));
      c.shadowOffsetY = lift * 0.8 * Math.min(1.6, Math.max(0.5, k));
    }
    c.drawImage(cv, 0, 0);
    c.restore();
  } finally { level--; }
}

/** Holes in the piece being drawn: fn(P) fills where the paper is cut away. */
export function punch(P, fn) {
  P.save(); P.globalCompositeOperation = "destination-out"; P.fillStyle = "#000"; fn(P); P.restore();
}

/**
 * A shape cut with scissors: each span of the outline is a few straight snips, the blade
 * wandering a hair off the line (seeded, so a piece is cut the same way in every frame).
 * o: { seed, snips (per span, 3), jag (px off the line, 1.2), edge (a lighter cut edge, true) }.
 */
export function cut(P, pts, rgb, o = {}) {
  const r = prng(o.seed ?? 3), snips = o.snips ?? 3, jag = o.jag ?? 1.2, out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    for (let k = 0; k < snips; k++) {
      const u = k / snips;
      out.push([lerp(a[0], b[0], u) + (r() - 0.5) * jag * 2, lerp(a[1], b[1], u) + (r() - 0.5) * jag * 2]);
    }
  }
  P.beginPath(); out.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y))); P.closePath();
  P.fillStyle = css(rgb, o.alpha ?? 1); P.fill();
  if (o.edge !== false) { P.lineJoin = "miter"; P.lineWidth = o.edgeW ?? 2; P.strokeStyle = css(tint(rgb, 0.35), 0.7); P.stroke(); }
  return out;
}

/** Points round an ellipse (n of them), for cutting circles with scissors. */
export const ring = (cx, cy, rx, ry = rx, n = 18, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });

/** A row of n diamond holes of size s along a..b (call inside punch). */
export function diamonds(P, a, b, n, s) {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u);
    P.beginPath(); P.moveTo(x, y - s); P.lineTo(x + s * 0.6, y); P.lineTo(x, y + s); P.lineTo(x - s * 0.6, y); P.closePath(); P.fill();
  }
}
/** A rosette of petal-shaped holes round a round hole (call inside punch). */
export function rosette(P, x, y, r, petals = 8) {
  P.beginPath(); P.arc(x, y, r * 0.22, 0, 7); P.fill();
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2, cx = x + Math.cos(a) * r * 0.62, cy = y + Math.sin(a) * r * 0.62;
    P.save(); P.translate(cx, cy); P.rotate(a);
    P.beginPath(); P.moveTo(-r * 0.3, 0); P.lineTo(0, -r * 0.13); P.lineTo(r * 0.36, 0); P.lineTo(0, r * 0.13); P.closePath(); P.fill();
    P.restore();
  }
}
/** A brass split pin through a joint. */
export function pin(P, p, r = 7) {
  P.fillStyle = css([120, 84, 30]); P.beginPath(); P.arc(p[0], p[1], r, 0, 7); P.fill();
  P.fillStyle = css([236, 196, 96]); P.beginPath(); P.arc(p[0] - r * 0.25, p[1] - r * 0.25, r * 0.62, 0, 7); P.fill();
}

// ------------------------------------------------------------------ words
/**
 * Words on a cut-paper banner. The banner slides in from the left, with its shadow, and its
 * long edges are pinked (cut in a zigzag with pinking shears). o: { size, font, kind, id, rgb,
 * band (banner paper), y }.
 */
export function banner(c, text, y, a, o = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  let size = o.size ?? 64;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `400 ${size}px "${o.font ?? "Yatra One"}"`;
  let tw = c.measureText(text).width;
  if (tw > 860) { size *= 860 / tw; c.font = `400 ${size}px "${o.font ?? "Yatra One"}"`; tw = c.measureText(text).width; }
  const h = size * 1.7, w = Math.min(980, tw + size * 1.4), slide = (1 - smoother(clamp01(a / 0.45))) * -(w + 120);
  const x0 = 540 - w / 2 + slide, y0 = y - h / 2, zig = 9;
  c.translate(slide, 0);
  c.beginPath();
  const xl = 540 - w / 2, xr = 540 + w / 2;
  c.moveTo(xl, y0);
  for (let x = xl; x < xr; x += zig * 2) { c.lineTo(x + zig, y0 - zig * 0.7); c.lineTo(x + zig * 2, y0); }
  c.lineTo(xr + 18, y0 + h / 2); c.lineTo(xr, y0 + h);
  for (let x = xr; x > xl; x -= zig * 2) { c.lineTo(x - zig, y0 + h + zig * 0.7); c.lineTo(x - zig * 2, y0 + h); }
  c.lineTo(xl - 18, y0 + h / 2); c.closePath();
  c.shadowColor = "rgba(40,22,16,0.35)"; c.shadowBlur = 10; c.shadowOffsetX = 5; c.shadowOffsetY = 8;
  c.fillStyle = css(o.band ?? PAPERS.cream); c.fill();
  c.shadowColor = "transparent";
  // a second, narrower strip of colour under the words: Sanjhi lays one paper on another
  c.fillStyle = css(o.under ?? PAPERS.marigold, 0.9);
  c.fillRect(xl + 14, y0 + h - 16, w - 28, 6);
  c.fillRect(xl + 14, y0 + 10, w - 28, 6);
  c.globalAlpha = clamp01(a * 1.6);
  c.fillStyle = css(o.rgb ?? PAPERS.black); c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, 540, y + size * 0.06);
  c.restore();
  if (a > 0.5) registerText(o.id ?? text, [x0 - 18, y0 - zig, x0 + w + 18, y0 + h + zig], text, o.kind ?? "caption");
}

/** The title: big letters cut from vermilion paper, standing proud of a cusped cream arch. */
function titleCard(c, text, a, id) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const rise = (1 - smoother(clamp01(a / 0.5))) * 60, y = 500 + rise;
  c.globalAlpha = clamp01(a * 1.5);
  c.font = `400 150px "Yatra One"`;
  const tw = c.measureText(text).width, w = tw + 160, h = 260;
  // the arch: a row of cusps over a rectangle, the shape of a temple niche
  c.beginPath(); c.moveTo(540 - w / 2, y + h / 2); c.lineTo(540 - w / 2, y - h / 4);
  const n = 7;
  for (let i = 0; i < n; i++) { const x = 540 - w / 2 + (w * (i + 0.5)) / n; c.quadraticCurveTo(x, y - h / 2 - (i === 3 ? 60 : 22), 540 - w / 2 + (w * (i + 1)) / n, y - h / 4); }
  c.lineTo(540 + w / 2, y + h / 2); c.closePath();
  c.shadowColor = "rgba(40,22,16,0.35)"; c.shadowBlur = 14; c.shadowOffsetX = 6; c.shadowOffsetY = 10;
  c.fillStyle = css(PAPERS.cream); c.fill();
  c.fillStyle = css(PAPERS.vermilion); c.textAlign = "center"; c.textBaseline = "middle";
  c.shadowBlur = 6; c.shadowOffsetX = 3; c.shadowOffsetY = 5;
  c.fillText(text, 540, y + 22);
  c.restore();
  if (a > 0.5) registerText(id ?? text, [540 - w / 2, y - h / 2 - 60, 540 + w / 2, y + h / 2], text, "title");
}

/** A timeline text: the title on its arch, anything else on a banner low down. */
export function caption(c, x, a) {
  if (x.kind === "title") titleCard(c, x.text, a, x.id);
  else banner(c, x.text, 1600, a, { id: x.id, kind: x.kind });
}
export function plate(c, text, y, a, o = {}) { banner(c, text, y, a, { size: o.size ?? 50, id: o.id, kind: o.kind ?? "label" }); }

// ------------------------------------------------------------------ cuts and finish
/** The old picture is folded away like a card: its right half folds back from the middle,
 *  then its left half, each darkening as it turns edge-on; the new picture lies beneath. */
function foldCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  drawCur(ctx);
  const b = blend.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  drawPrev(b);
  const r = Math.cos(smoother(clamp01(k * 2)) * Math.PI / 2), l = Math.cos(smoother(clamp01(k * 2 - 1)) * Math.PI / 2);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = "rgba(40,22,16,0.4)"; ctx.shadowBlur = 24;
  if (l > 0.01) {
    ctx.save(); ctx.shadowOffsetX = 10; ctx.scale(l, 1);
    ctx.drawImage(blend, 0, 0, W / 2, H, 0, 0, W / 2, H);
    ctx.restore();
    ctx.fillStyle = `rgba(30,20,20,${0.4 * (1 - l)})`; ctx.fillRect(0, 0, (W / 2) * l, H);
  }
  if (r > 0.01) {
    ctx.save(); ctx.shadowOffsetX = -10; ctx.translate(W, 0); ctx.scale(r, 1);
    ctx.drawImage(blend, W / 2, 0, W / 2, H, -W / 2, 0, W / 2, H);
    ctx.restore();
    ctx.fillStyle = `rgba(30,20,20,${0.4 * (1 - r)})`; ctx.fillRect(W - (W / 2) * r, 0, (W / 2) * r, H);
  }
  ctx.restore();
}
/** A new sheet slides in over the old from the right, throwing its shadow onto it. */
function slideCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  drawPrev(ctx);
  const b = blend.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  drawCur(b);
  const x = (1 - smoother(k)) * W;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = "rgba(40,22,16,0.45)"; ctx.shadowBlur = 30; ctx.shadowOffsetX = -14;
  ctx.drawImage(blend, x, 0);
  ctx.restore();
}

export const look = {
  name: "paper",
  grade: { hi: [255, 240, 214], lo: [44, 30, 46], bloom: 0, hiA: 0.06, loA: 0.12 },
  transitions: { fold: foldCut, slide: slideCut },
  finish(ctx, t, info) {
    info.gradePass(info.grade);
    info.tone({ contrast: 1.04, saturate: 1.06 });
    info.vignette(0.22, [60, 36, 30]);
  },
};
export default look;
