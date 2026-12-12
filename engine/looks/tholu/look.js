/**
 * Tholu bommalata (Andhra leather shadow theatre) look.
 *
 * Everything is a lit cloth seen from the audience side: an oil lamp behind the screen,
 * translucent dyed leather puppets pressed against the cloth, carved holes that let the
 * light through, and a flame that never sits still. No control rods are drawn (see puppets.js).
 *
 *   screen(c, t, o)              the lit cloth (draw first in every shot)
 *   leather(c, fn, o)            draw dyed leather pieces with fn(L); o.depth 0 = pressed on
 *                                the cloth (sharp), 1 = lifted toward the lamp (big, soft, pale)
 *   piece(L, pts, dye, o)        one leather piece: dyed fill, dark cut edge, perforations
 *   perforate(L, pts, gap, r)    a row of carved holes along a polyline
 *   rosette(L, x, y, r, n)       a carved flower
 *   pressOn(t, t0, dur)          depth for a puppet arriving on the cloth (1 -> 0 with a snap)
 *   plate(c, text, y, a, o)      words carved out of a leather strip, lit from behind
 *   flicker(t)                   the lamp's brightness, 0.86..1
 *   look                         pass to createFilm({ look }) for the finish and cut styles
 */
import { W, H, clamp01, lerp, smoother, easeOut, prng, mkCanvas, frac, devaDigits } from "../../core.js";
import { registerText } from "../../film.js";

export const DYE = {
  lac: [178, 38, 30],
  turmeric: [226, 160, 40],
  leaf: [62, 124, 58],
  indigo: [40, 56, 110],
  soot: [42, 22, 8],
  skin: [232, 178, 116],
  pale: [240, 206, 150],
  teal: [40, 120, 120],
  rose: [210, 90, 80],
  ash: [120, 104, 92],
};
export const LAMP = [255, 222, 160];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** The lamp: slow breathing plus small fast licks. Pure function of t. */
export function flicker(t, amt = 1) {
  const s = Math.sin;
  const v = 0.5 * s(t * 1.3 + 0.4) + 0.3 * s(t * 3.7 + 1.9) + 0.2 * s(t * 9.1 + 0.3) * s(t * 2.3);
  return 1 - amt * (0.07 + 0.07 * v);
}

// cloth weave and stains, made once
const WEAVE = (() => {
  if (typeof document === "undefined") return null;
  const cv = mkCanvas(256, 256), g = cv.getContext("2d"), r = prng(4401);
  g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) { g.fillStyle = `rgba(60,40,20,${0.06 + r() * 0.06})`; g.fillRect(0, y, 256, 1); }
  for (let x = 0; x < 256; x += 3) { g.fillStyle = `rgba(255,240,210,${0.04 + r() * 0.05})`; g.fillRect(x, 0, 1, 256); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(50,30,10,${r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  return cv;
})();
const STAINS = (() => {
  if (typeof document === "undefined") return null;
  const cv = mkCanvas(540, 960), g = cv.getContext("2d"), r = prng(812);
  for (let i = 0; i < 26; i++) {
    const x = r() * 540, y = r() * 960, rad = 30 + r() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(90,50,15,${0.05 + r() * 0.07})`); gr.addColorStop(1, "rgba(90,50,15,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  return cv;
})();

/**
 * The lit cloth. o: { lamp:[x,y] screen point of the flame, warm 0..1 (dawn gold vs
 * night amber), dim 0..1 (lamp turned down), reach (radius of the hot spot) }.
 */
export function screen(c, t, o = {}) {
  const [lx, ly] = o.lamp ?? [540, 820], f = flicker(t) * (1 - (o.dim ?? 0) * 0.9), warm = o.warm ?? 0;
  const reach = (o.reach ?? 1250) * (0.97 + 0.03 * f);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const hot = [lerp(255, 255, warm), lerp(226, 236, warm), lerp(168, 196, warm)].map((v) => v * f);
  const mid = [lerp(214, 236, warm), lerp(140, 176, warm), lerp(70, 96, warm)].map((v) => v * f);
  const edge = [lerp(92, 130, warm), lerp(44, 70, warm), lerp(16, 30, warm)].map((v) => v * f);
  const g = c.createRadialGradient(lx, ly, 0, lx, ly, reach);
  g.addColorStop(0, css(hot)); g.addColorStop(0.45, css(mid)); g.addColorStop(1, css(edge));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // a second, lower lamp keeps the lower cloth lit (captions are carved there)
  const [mx, my] = o.lamp2 ?? [540, 1640], g2 = c.createRadialGradient(mx, my, 0, mx, my, 620);
  g2.addColorStop(0, css(mid, 0.75 * (1 - (o.dim ?? 0)))); g2.addColorStop(1, css(mid, 0));
  c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.55;
  c.fillStyle = g2; c.fillRect(0, 1000, W, H - 1000);
  c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
  if (WEAVE) {
    c.globalCompositeOperation = "overlay"; c.globalAlpha = 0.5;
    c.fillStyle = c.createPattern(WEAVE, "repeat"); c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "multiply"; c.globalAlpha = 1;
    c.drawImage(STAINS, 0, 0, W, H);
  }
  // the wooden stage board under the cloth
  if (o.frame !== false) {
    c.globalCompositeOperation = "source-over";
    const fb = c.createLinearGradient(0, 1752, 0, H);
    fb.addColorStop(0, css([46, 22, 8].map((v) => v * f))); fb.addColorStop(1, css([16, 8, 3]));
    c.fillStyle = fb; c.fillRect(0, 1752, W, H - 1752);
    c.fillStyle = css([120, 70, 26].map((v) => v * f)); c.fillRect(0, 1752, W, 6);
  }
  c.restore();
}

// leather layers: offscreen canvases reused every frame
const POOL = [];
function layerCanvas(i) {
  if (!POOL[i]) POOL[i] = mkCanvas(W, H);
  return POOL[i];
}
let depthLevel = 0;
const DYE_RICH = "saturate(1.22) contrast(1.06)";
// silhouettes kept this frame (o.keepAs), so a figure passing upstage of another can be hidden
// behind it (o.behind) sharp, instead of being lifted soft toward the lamp; cleared every finish
const KEPT = new Map(), KEEP_POOL = new Map();

/**
 * Draw leather. fn(L) draws with the caller's current transform already applied.
 * o.depth: 0 pressed on the cloth .. 1 lifted to the lamp. o.lamp: the flame point the
 * lifted shadow grows away from. o.alpha: overall strength. o.keepAs: keep this figure's
 * silhouette for the frame under a name; o.behind: name(s) of kept figures this one passes
 * behind (it is cut away where they cover it, and stays sharp).
 */
export function leather(c, fn, o = {}) {
  const depth = clamp01(o.depth ?? 0), cv = layerCanvas(depthLevel++);
  try {
    const L = cv.getContext("2d");
    L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = "source-over"; L.globalAlpha = 1; L.filter = "none";
    L.clearRect(0, 0, W, H);
    L.setTransform(c.getTransform());
    fn(L);
    const [lx, ly] = o.lamp ?? [540, 820];
    const s = 1 + depth * (o.grow ?? 0.55);
    // passing behind: cut away whatever the kept figures cover (their holes still show through)
    for (const id of [].concat(o.behind ?? [])) {
      const m = KEPT.get(id);
      if (!m) continue;
      L.save();
      L.setTransform(1 / s, 0, 0, 1 / s, -lx * (1 - s) / s, -ly * (1 - s) / s);
      L.globalCompositeOperation = "destination-out"; L.filter = "none"; L.globalAlpha = 1;
      L.drawImage(m, 0, 0);
      L.restore();
    }
    if (o.keepAs) {
      if (!KEEP_POOL.has(o.keepAs)) KEEP_POOL.set(o.keepAs, mkCanvas(W, H));
      const k = KEEP_POOL.get(o.keepAs), K = k.getContext("2d");
      K.setTransform(1, 0, 0, 1, 0, 0); K.clearRect(0, 0, W, H);
      K.setTransform(s, 0, 0, s, lx * (1 - s), ly * (1 - s));
      K.drawImage(cv, 0, 0);
      KEPT.set(o.keepAs, k);
    }
    c.save();
    c.setTransform(s, 0, 0, s, lx * (1 - s), ly * (1 - s));
    c.globalCompositeOperation = "multiply";
    c.globalAlpha = (o.alpha ?? 1) * (1 - depth * 0.55);
    // dyed leather lit from behind glows like stained glass: the dyes are drawn a little richer
    // than flat paint so the figures read as solid colour on the cloth, not a pale tint
    c.filter = depth > 0.01 ? `blur(${(depth * 26).toFixed(1)}px)` : (o.soft ? `blur(${o.soft}px) ${DYE_RICH}` : DYE_RICH);
    c.drawImage(cv, 0, 0);
    c.restore();
  } finally { depthLevel--; }
}

/** Depth for a puppet pressed onto the cloth at t0: lifted and soft, then a quick snap on. */
export function pressOn(t, t0, dur = 0.5) {
  if (t >= t0) return 0;
  const k = clamp01((t0 - t) / dur);
  return k * k * (3 - 2 * k);
}
/** Depth for a puppet lifted off the cloth from t0. */
export function liftOff(t, t0, dur = 0.5) { return t <= t0 ? 0 : smoother((t - t0) / dur); }

/** Trace a closed polygon or a smooth closed curve through points. */
export function tracePath(L, pts, smooth = true) {
  L.beginPath();
  if (!smooth || pts.length < 3) { pts.forEach(([x, y], i) => (i ? L.lineTo(x, y) : L.moveTo(x, y))); L.closePath(); return; }
  const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  L.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], m = mid(p, pts[(i + 1) % n]); L.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
  L.closePath();
}

/**
 * One leather piece. dye: [r,g,b]. o: { edge (cut-edge width), holes: [[pts, gap, r]],
 * rosettes: [[x,y,r,n]], smooth, shade (darker stain toward one side) }.
 */
export function piece(L, pts, dye, o = {}) {
  L.save();
  tracePath(L, pts, o.smooth ?? true);
  L.fillStyle = css(dye);
  L.fill();
  if (o.shade) { L.fillStyle = css(DYE.soot, o.shade); L.fill(); }
  L.lineJoin = "round";
  L.lineWidth = o.edge ?? 7;
  L.strokeStyle = css(DYE.soot, 0.92);
  L.stroke();
  L.restore();
  if (o.holes) for (const h of o.holes) perforate(L, ...h);
  if (o.rosettes) for (const r of o.rosettes) rosette(L, ...r);
}

/** Carved holes along a polyline (light shows through). */
export function perforate(L, pts, gap = 22, r = 4.5) {
  L.save();
  L.globalCompositeOperation = "destination-out";
  L.fillStyle = "#000";
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const d = Math.hypot(x1 - x0, y1 - y0);
    for (let s = carry; s < d; s += gap) { const k = s / d; L.beginPath(); L.arc(lerp(x0, x1, k), lerp(y0, y1, k), r, 0, 7); L.fill(); }
    carry = (carry - d) % gap; if (carry < 0) carry += gap;
  }
  L.restore();
}
/** A carved flower: n petals of light around a dark centre. */
export function rosette(L, x, y, r, n = 8) {
  L.save();
  L.globalCompositeOperation = "destination-out";
  L.fillStyle = "#000";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    L.beginPath(); L.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.36, r * 0.16, a, 0, 7); L.fill();
  }
  L.restore();
}
/** Carve any shape out of the leather (eyes, slits, crescents). */
export function carve(L, drawPath) {
  L.save(); L.globalCompositeOperation = "destination-out"; L.fillStyle = "#000"; drawPath(L); L.fill(); L.restore();
}

/**
 * Words carved out of a leather strip: the strip is dark, the letters are holes the
 * lamp shines through. o: { size, font, id, kind, width (strip width), dye }.
 * Registers the text box for the probe so safe-zone checks see it.
 */
export function plate(c, text, y, a, o = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  const font = o.font ?? "Tiro Devanagari Hindi";
  let size = o.size ?? 64;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `${o.weight ?? 400} ${size}px "${font}"`;
  let tw = c.measureText(text).width;
  // a long line is cut a little smaller rather than running off the plate (never below 80%)
  const room = (o.maxWidth ?? 820) - size * 1.4;
  if (tw > room) {
    size = Math.max(size * 0.8, size * (room / tw));
    c.font = `${o.weight ?? 400} ${size}px "${font}"`;
    tw = c.measureText(text).width;
  }
  const w = Math.min(o.maxWidth ?? 820, Math.max(o.width ?? 0, tw + size * 1.4)), h = size * 1.55;
  const x0 = 540 - w / 2, y0 = y - h / 2;
  const drop = (1 - easeOut(a)) * 40;
  const depth = (1 - clamp01(a * 1.6)) * 0.8;
  const notch = h * 0.28;
  const pts = [[x0 + notch, y0], [x0 + w - notch, y0], [x0 + w, y0 + h / 2], [x0 + w - notch, y0 + h], [x0 + notch, y0 + h], [x0, y0 + h / 2]];
  // a small lamp is held right behind every word plate, so letters stay lit even where a
  // hide's shadow would fall under them (readability first: the plate hides what is behind)
  if (o.backlight !== false) {
    c.save(); c.translate(0, drop);
    c.globalAlpha = clamp01(a * 1.4);
    c.fillStyle = css(o.light ?? [250, 206, 140]);
    tracePath(c, pts, false); c.fill();
    c.restore();
  }
  leather(c, (L) => {
    L.setTransform(1, 0, 0, 1, 0, drop);
    piece(L, pts, o.dye ?? [70, 36, 14], { smooth: false, edge: 5, holes: [[[...pts.slice(0, 3)], 18, 3], [[...pts.slice(3, 6)], 18, 3]] });
    L.save();
    L.globalCompositeOperation = "destination-out";
    L.font = c.font; L.textAlign = "center"; L.textBaseline = "middle";
    L.fillText(text, 540, y + size * 0.04);
    L.restore();
  }, { depth, lamp: [540, y] });
  c.restore();
  if (a > 0.5) registerText(o.id ?? text, [x0, y0, x0 + w, y0 + h], text, o.kind ?? "caption");
}

/** A carved title: bigger letters cut straight into a broad ornamented hide. */
export function titlePlate(c, text, y, a, o = {}) {
  plate(c, text, y, a, { size: 112, font: "Rozha One", kind: "title", dye: [96, 30, 18], ...o });
}

// ----------------------------------------------------------------- finish and cuts
function lampCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  // the puppeteer cups the lamp: the old scene sinks into ember dark, the new one rises
  if (k < 0.5) drawPrev(ctx); else drawCur(ctx);
  const d = 1 - Math.abs(k - 0.5) * 2; // 0 at the ends, 1 in the middle
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = css([255 - 225 * d, 236 - 222 * d, 210 - 206 * d]);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
function clothCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  // the new scene is pressed on from the side like a fresh panel sliding behind the cloth
  drawPrev(ctx);
  const b = blend.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H);
  drawCur(b);
  const e = smoother(k);
  ctx.save();
  ctx.beginPath(); ctx.rect(W * (1 - e), 0, W * e + 1, H); ctx.clip();
  ctx.drawImage(blend, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  const x = W * (1 - e), g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(120,70,30,1)"); g.addColorStop(1, "rgba(255,255,255,1)");
  ctx.fillStyle = g; ctx.fillRect(x - 40, 0, 80, H);
  ctx.restore();
}

export const look = {
  name: "tholu",
  grade: { hi: [255, 200, 130], lo: [70, 24, 8], bloom: 0.3, hiA: 0.22, loA: 0.42 },
  transitions: { lamp: lampCut, cloth: clothCut },
  finish(ctx, t, info) {
    KEPT.clear();
    info.gradePass(info.grade);
    info.bloom(info.grade.bloom);
    info.tone({ contrast: 1.16, saturate: 1.04 }); // a full range: deep cut edges, bright lit cloth
    info.vignette(0.62, [36, 12, 2]);
    info.grain(0.026);
  },
};
export default look;

/** A timeline text on the cloth: a title high in the frame, any other text on a plate low
 *  down (above the caption band's bottom). x: { id, text, kind }; a: its alpha. */
export function caption(c, x, a) {
  if (x.kind === "title") titlePlate(c, x.text, 420, a, { id: x.id });
  else plate(c, x.text, 1600, a, { id: x.id, kind: x.kind });
}
