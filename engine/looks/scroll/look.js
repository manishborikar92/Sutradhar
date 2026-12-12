/**
 * Scroll look: a Phad, the long painted cloth of Rajasthan that a bhopa (a singer-priest)
 * unrolls at night and sings from, lifting his lamp to the part of the picture he is telling.
 *
 * A phad is painted on hand-woven cotton stiffened with starch: flat fields of mineral colour
 * (vermilion, yellow ochre, leaf green, a little indigo), every shape closed by a firm black
 * line, faces in profile with one large almond eye, cloth covered in rows of dots, and the
 * whole scroll framed by painted borders. Here the cloth is the surface; the cast and the set
 * are painted on it in flat colour and black line; figures are drawn on threes, held like
 * painted poses; and the bhopa's lamp lights the part being told while the rest of the cloth
 * falls into the dark.
 *
 *   cloth(c, env)                 the woven cotton, its colour keyed by the light
 *   fill(P, pts, rgb, o)          a flat field of colour closed by the black line
 *   outline(P, w)                 stroke the current path with the black line
 *   dots(P, pts, rgb, gap, r)     a row of painted dots along a polyline
 *   lamp(c, env)                  the bhopa's lamp: a warm pool on the part being told
 *   edges(c)                      the scroll's own painted borders, top and bottom of the frame
 *   look                          the finish and the two cuts (unroll, panel)
 */
import { W, H, clamp01, lerp, smoother, prng, mkCanvas, devaDigits } from "../../core.js";
import { registerText } from "../../film.js";
import { keyed } from "../../world.js";

export const COLORS = {
  cloth: [242, 223, 176],
  white: [248, 240, 222],
  black: [20, 16, 16],
  vermilion: [226, 70, 42],
  maroon: [128, 30, 26],
  ochre: [228, 164, 36],
  yellow: [246, 206, 74],
  green: [72, 140, 76],
  leaf: [100, 168, 92],
  indigo: [40, 58, 118],
  sky: [110, 156, 203],
  skin: [236, 164, 112],
  fair: [244, 196, 150],
  agni: [214, 72, 40],
  brown: [124, 70, 38],
  grey: [150, 156, 166],
  dove: [168, 176, 190],
  gold: [232, 180, 50],
  saffron: [238, 128, 40],
  night: [62, 76, 122],
  sea: [44, 84, 150],
  foam: [236, 242, 246],
};
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const shade = (c, k = 0.78) => c.map((v) => v * k);
export const tint = (c, k = 0.3) => c.map((v) => v + (255 - v) * k);
/** A colour by name ("ochre") or an [r, g, b]. */
export const color = (v) => (typeof v === "string" && COLORS[v] ? COLORS[v] : v);
const INK = COLORS.black;

// ------------------------------------------------------------------ the woven cloth
const WEAVE = (() => {
  if (typeof document === "undefined") return null;
  const cv = mkCanvas(256, 256), g = cv.getContext("2d"), r = prng(9127);
  g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
  // warp and weft: hand-spun thread, a little thicker here and there
  for (let y = 0; y < 256; y += 3) { g.fillStyle = `rgba(${r() < 0.5 ? "255,250,240" : "60,46,30"},${0.05 + r() * 0.06})`; g.fillRect(0, y, 256, 1 + (r() < 0.1 ? 1 : 0)); }
  for (let x = 0; x < 256; x += 3) { g.fillStyle = `rgba(${r() < 0.5 ? "255,250,240" : "60,46,30"},${0.04 + r() * 0.05})`; g.fillRect(x, 0, 1 + (r() < 0.1 ? 1 : 0), 256); }
  // slubs in the thread and the starch's faint blotches
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(70,50,30,${0.06 + r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 4 + r() * 10, 1.5); }
  for (let i = 0; i < 14; i++) {
    const x = r() * 256, y = r() * 256, rad = 20 + r() * 50, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${r() < 0.6 ? "90,60,30" : "255,250,235"},${0.04 + r() * 0.04})`); gr.addColorStop(1, "rgba(128,128,128,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return cv;
})();
const weave = (c, a) => { if (!WEAVE) return; c.save(); c.globalCompositeOperation = "overlay"; c.globalAlpha = a; c.fillStyle = c.createPattern(WEAVE, "repeat"); c.fillRect(-1e5, -1e5, 2e5, 2e5); c.restore(); };

/** The cloth. env.params.cloth: a colour or [[t, colour], ...]; env.light.dim darkens it. */
export function cloth(c, env = {}) {
  const lt = env.light ?? {}, dim = lt.dim ?? 0, warm = lt.warm ?? 0.5;
  const keys = env.params?.cloth ?? "cloth", t = env.t ?? 0;
  let col = color(Array.isArray(keys) && Array.isArray(keys[0]) ? keys[0][1] : keys);
  if (Array.isArray(keys) && Array.isArray(keys[0])) {
    for (let i = 1; i < keys.length; i++) {
      const [t0, a] = keys[i - 1], [t1, b] = keys[i];
      if (t >= t0) { const u = smoother((t - t0) / Math.max(1e-6, t1 - t0)), A = color(a), B = color(b); col = A.map((v, k) => lerp(v, B[k], u)); }
    }
  }
  col = col.map((v, k) => v * (1 - dim * 0.45) + (k === 0 ? 8 : k === 2 ? -10 : 0) * warm);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = css(col); c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = "overlay"; c.globalAlpha = 0.55;
  if (WEAVE) { c.fillStyle = c.createPattern(WEAVE, "repeat"); c.fillRect(0, 0, W, H); }
  c.restore();
}

// ------------------------------------------------------------------ paint
/** The painter's black line round the current path; w in world px (scaled with the picture). */
export function outline(P, w = 6) {
  P.lineJoin = "round"; P.lineCap = "round"; P.lineWidth = w; P.strokeStyle = css(INK); P.stroke();
}
/** A closed field of flat colour, smoothed through its points unless o.sharp, and lined. */
export function fill(P, pts, rgb, o = {}) {
  P.beginPath();
  if (o.sharp) pts.forEach(([x, y], i) => (i ? P.lineTo(x, y) : P.moveTo(x, y)));
  else {
    const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = mid(pts[n - 1], pts[0]);
    P.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const q = mid(pts[i], pts[(i + 1) % n]); P.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]); }
  }
  P.closePath();
  P.fillStyle = css(color(rgb), o.alpha ?? 1); P.fill();
  if (o.line !== 0) outline(P, o.line ?? 6);
}
/** A row of painted dots along a polyline (gap: px between dots, r: radius). */
export function dots(P, pts, rgb, gap = 18, r = 3) {
  P.fillStyle = css(color(rgb));
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.floor(len / gap));
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; P.beginPath(); P.arc(lerp(a[0], b[0], u), lerp(a[1], b[1], u), r, 0, 7); P.fill(); }
  }
}
/** A painted flower: petals round a centre, the motif phad painters strew over every border. */
export function flower(P, x, y, r, rgb = "vermilion", core = "yellow", petals = 6) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    P.beginPath(); P.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.42, r * 0.26, a, 0, 7);
    P.fillStyle = css(color(rgb)); P.fill(); outline(P, Math.max(1.5, r * 0.12));
  }
  P.beginPath(); P.arc(x, y, r * 0.28, 0, 7); P.fillStyle = css(color(core)); P.fill(); outline(P, Math.max(1.5, r * 0.1));
}

// ------------------------------------------------------------------ the bhopa's lamp
/**
 * The lamp over the part of the picture being told: a warm pool, the cloth outside it falling
 * into the dark, the flame never quite still. env.params.lamp: [[t, x, y], ...] in world metres
 * (eased between keys) or absent for the middle of the frame; env.params.dark: how dark the
 * unlit cloth goes (0..1, keyed).
 */
export function lamp(c, env) {
  const t = env.t ?? 0, cam = env.cam, keys = env.params?.lamp, dark = keyed(env.params?.dark, t, 0.5);
  if (dark <= 0.01) return;
  let sx = 540, sy = 900;
  if (keys && cam) {
    let p = keys[0].slice(1);
    for (let i = 1; i < keys.length; i++) {
      const [t0, ...a] = keys[i - 1], [t1, ...b] = keys[i];
      if (t >= t0) { const u = smoother((t - t0) / Math.max(1e-6, t1 - t0)); p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; }
    }
    sx = 540 + (p[0] * 400 - cam.x) * cam.zoom; sy = 960 + (-p[1] * 400 - cam.y) * cam.zoom;
  }
  const flick = 1 + 0.03 * Math.sin(t * 41) + 0.02 * Math.sin(t * 67 + 1.3);
  const r0 = 230 * flick, r1 = 820 * flick;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const g = c.createRadialGradient(sx, sy, r0, sx, sy, r1);
  g.addColorStop(0, "rgba(40,16,4,0)"); g.addColorStop(0.5, `rgba(40,16,4,${0.4 * dark})`); g.addColorStop(1, `rgba(24,10,4,${0.78 * dark})`);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const w = c.createRadialGradient(sx, sy, 0, sx, sy, r0 * 1.4);
  w.addColorStop(0, `rgba(255,190,90,${0.10 * dark * flick})`); w.addColorStop(1, "rgba(255,190,90,0)");
  c.globalCompositeOperation = "screen"; c.fillStyle = w; c.fillRect(0, 0, W, H);
  c.restore();
}

/** The scroll's painted borders along the top and bottom of the frame: a red band of
 *  yellow lozenges between black rules, the way a phad is edged. */
export function edges(c) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  for (const [y0, y1] of [[0, 96], [H - 96, H]]) {
    c.fillStyle = css(COLORS.vermilion); c.fillRect(0, y0, W, y1 - y0);
    c.fillStyle = css(INK); c.fillRect(0, y0 === 0 ? y1 - 10 : y0, W, 10); c.fillRect(0, y0 === 0 ? y1 - 26 : y0 + 20, W, 4);
    const cy = y0 === 0 ? 40 : H - 40;
    for (let x = 20; x < W; x += 60) {
      c.beginPath(); c.moveTo(x, cy - 20); c.lineTo(x + 16, cy); c.lineTo(x, cy + 20); c.lineTo(x - 16, cy); c.closePath();
      c.fillStyle = css(COLORS.yellow); c.fill(); c.lineWidth = 3; c.strokeStyle = css(INK); c.stroke();
      c.fillStyle = css(COLORS.green); c.beginPath(); c.arc(x + 30, cy, 5, 0, 7); c.fill();
    }
  }
  weave(c, 0.4);
  c.restore();
}

// ------------------------------------------------------------------ words
/** A painted cartouche: cream ground in a red frame with yellow corners, black letters. */
function cartouche(c, text, y, a, o = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  let size = o.size ?? 62;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `700 ${size}px "Sura"`;
  let tw = c.measureText(text).width;
  if (tw > 840) { size *= 840 / tw; c.font = `700 ${size}px "Sura"`; tw = c.measureText(text).width; }
  const h = size * 1.75, w = Math.min(990, tw + size * 1.5), x0 = 540 - w / 2, y0 = y - h / 2;
  // painted on: it opens from the middle outward, as a brush would fill it
  const open = o.held ? 1 : smoother(clamp01(a / 0.4));
  c.beginPath(); c.rect(540 - (w / 2 + 20) * open, y0 - 20, (w + 40) * open, h + 40); c.clip();
  c.fillStyle = css(COLORS.vermilion); c.fillRect(x0 - 12, y0 - 12, w + 24, h + 24);
  c.fillStyle = css(COLORS.white); c.fillRect(x0, y0, w, h);
  c.lineWidth = 4; c.strokeStyle = css(INK); c.strokeRect(x0 - 12, y0 - 12, w + 24, h + 24); c.strokeRect(x0, y0, w, h);
  for (const [cx, cy] of [[x0 - 6, y0 - 6], [x0 + w + 6, y0 - 6], [x0 - 6, y0 + h + 6], [x0 + w + 6, y0 + h + 6]]) {
    c.beginPath(); c.arc(cx, cy, 11, 0, 7); c.fillStyle = css(COLORS.yellow); c.fill(); c.lineWidth = 3; c.stroke();
  }
  if (WEAVE) { c.globalCompositeOperation = "multiply"; c.globalAlpha = 0.25; c.fillStyle = c.createPattern(WEAVE, "repeat"); c.fillRect(x0 - 12, y0 - 12, w + 24, h + 24); c.globalCompositeOperation = "source-over"; }
  c.globalAlpha = clamp01(a * 1.6);
  c.fillStyle = css(o.rgb ?? INK); c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, 540, y + size * 0.05);
  c.restore();
  if (a > 0.5) registerText(o.id ?? text, [x0 - 18, y0 - 18, x0 + w + 18, y0 + h + 18], text, o.kind ?? "caption");
}

/** The title: big vermilion letters on a yellow panel under a scalloped arch. */
function titleCard(c, text, a, id) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const y = 500, open = smoother(clamp01(a / 0.5));
  // a long title shrinks to fit between the safe margins (48 px a side, the panel adding 150)
  c.font = `700 140px "Sura"`;
  const fit = Math.min(1, (1080 - 2 * 48 - 150) / c.measureText(text).width);
  c.font = `700 ${Math.floor(140 * fit)}px "Sura"`;
  const tw = c.measureText(text).width, w = tw + 150, h = 250;
  c.beginPath(); c.rect(540 - (w / 2 + 30) * open, y - h / 2 - 80, (w + 60) * open, h + 120); c.clip();
  c.beginPath(); c.moveTo(540 - w / 2, y + h / 2); c.lineTo(540 - w / 2, y - h / 4);
  const n = 9;
  for (let i = 0; i < n; i++) { const x = 540 - w / 2 + (w * (i + 0.5)) / n; c.quadraticCurveTo(x, y - h / 2 - (i === 4 ? 56 : 18), 540 - w / 2 + (w * (i + 1)) / n, y - h / 4); }
  c.lineTo(540 + w / 2, y + h / 2); c.closePath();
  c.fillStyle = css(COLORS.yellow); c.fill(); c.lineWidth = 6; c.strokeStyle = css(INK); c.stroke();
  c.fillStyle = css(COLORS.vermilion); c.fillRect(540 - w / 2 + 14, y + h / 2 - 30, w - 28, 14);
  c.globalAlpha = clamp01(a * 1.5);
  c.fillStyle = css(COLORS.vermilion); c.textAlign = "center"; c.textBaseline = "middle";
  c.lineWidth = 8; c.strokeStyle = css(INK); c.strokeText(text, 540, y + 10); c.fillText(text, 540, y + 10);
  c.restore();
  if (a > 0.5) registerText(id ?? text, [540 - w / 2, y - h / 2 - 56, 540 + w / 2, y + h / 2], text, "title");
}

/** A timeline text: the title on its arch, anything else in a cartouche low down. */
export function caption(c, x, a) {
  if (x.kind === "title") titleCard(c, x.text, a, x.id);
  else cartouche(c, x.text, 1600, a, { id: x.id, kind: x.kind, held: x.held });
}
export function plate(c, text, y, a, o = {}) { cartouche(c, text, y, a, { size: o.size ?? 48, id: o.id, kind: o.kind ?? "label" }); }

// ------------------------------------------------------------------ cuts and finish
/** The cloth is rolled up: the old picture winds up onto a wooden rod from the bottom, the
 *  rod's shadow over the new picture lying beneath. */
function unrollCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  drawCur(ctx);
  const b = blend.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  drawPrev(b);
  const y = (1 - smoother(k)) * (H + 60) - 30;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (y > 0) ctx.drawImage(blend, 0, 0, W, y, 0, 0, W, y);
  // the rolled cloth and its rod
  const r = 34, g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, "rgb(120,74,40)"); g.addColorStop(0.45, "rgb(214,170,110)"); g.addColorStop(1, "rgb(86,50,26)");
  ctx.shadowColor = "rgba(20,10,4,0.5)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 18;
  ctx.fillStyle = g; ctx.fillRect(0, y - r, W, r * 2);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = css(COLORS.vermilion); ctx.fillRect(0, y - r, W, 8); ctx.fillRect(0, y + r - 8, W, 8);
  ctx.restore();
}
/** The scroll is drawn along to the next panel: both pictures slide left together, a painted
 *  border between them, the way the bhopa moves his audience from one panel to the next. */
function panelCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  const b = blend.getContext("2d"), s = smoother(k), bw = 70, x = -s * (W + bw);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H); drawPrev(b);
  ctx.drawImage(blend, x, 0);
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H); drawCur(b);
  ctx.drawImage(blend, x + W + bw, 0);
  // the border between panels: red with a running chain of flowers
  ctx.translate(x + W, 0);
  ctx.fillStyle = css(COLORS.vermilion); ctx.fillRect(0, 0, bw, H);
  ctx.fillStyle = css(INK); ctx.fillRect(0, 0, 6, H); ctx.fillRect(bw - 6, 0, 6, H);
  for (let yy = 40; yy < H; yy += 80) flower(ctx, bw / 2, yy, 22, "yellow", "green", 6);
  ctx.restore();
}

export const look = {
  name: "scroll",
  grade: { hi: [255, 236, 200], lo: [40, 20, 10], bloom: 0, hiA: 0.05, loA: 0.1 },
  transitions: { unroll: unrollCut, panel: panelCut },
  finish(ctx, t, info) {
    info.gradePass(info.grade);
    info.tone({ contrast: 1.05, saturate: 1.08 });
  },
};
export default look;
