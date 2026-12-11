/**
 * Sutradhar Studio VFX library: light, glow, sky, terrain, water, weather,
 * particles and title cards. All drawing is deterministic (seeded) Canvas2D.
 * Each function draws into the context it is given and restores its state.
 */
import { W, H, clamp01, lerp, easeOut, frac, rgba, prng, pathAt, mkCanvas } from "./core.js";

// ---------------------------------------------------------------- light
/** Soft radial glow: col is [r,g,b], a is peak alpha. */
export function glowDot(c, x, y, r, col, a) {
  if (a <= 0.005 || r <= 0.2) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.35, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
/** Vertical gradient from [[offset, css], ...] stops. */
export function vGrad(c, y0, y1, stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}
/** Volumetric god rays fanning from (x, y). Slowly turning, additive. */
export function godRays(c, x, y, t, opts = {}) {
  const n = opts.count ?? 9, len = opts.length ?? 1700, a = opts.alpha ?? 0.18, col = opts.color ?? [255, 226, 170];
  const spread = opts.spread ?? 1.1, dir = opts.angle ?? Math.PI / 2;
  if (a <= 0.005) return;
  const r = prng(opts.seed ?? 77);
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const base = dir + (i / (n - 1) - 0.5) * spread + Math.sin(t * 0.21 + i * 1.7) * 0.03;
    const w = 0.025 + r() * 0.05, aa = a * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * (0.5 + r()) + i)));
    const g = c.createRadialGradient(x, y, 0, x, y, len);
    g.addColorStop(0, rgba(col, aa)); g.addColorStop(0.6, rgba(col, aa * 0.3)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, len, base - w, base + w);
    c.closePath();
    c.fill();
  }
  c.restore();
}
/** Forked lightning bolt from (x0, y0) down to y1. */
export function lightning(c, seed, x0, y0, y1, a) {
  if (a <= 0.01) return;
  const r = prng(seed);
  c.save();
  c.globalCompositeOperation = "lighter";
  const pts = [[x0, y0]];
  let x = x0;
  for (let y = y0; y < y1; y += 40 + r() * 50) { x += (r() - 0.5) * 120; pts.push([x, y]); }
  for (const [w, al] of [[22, 0.12], [9, 0.35], [3, 1]]) {
    c.strokeStyle = `rgba(200,220,255,${(al * a).toFixed(3)})`;
    c.lineWidth = w;
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.stroke();
  }
  c.restore();
}

// ---------------------------------------------------------------- sky and terrain
/** Seeded star pool for starfield(). d = depth 0..1 (parallax and size). */
export function makeStars(seed, count = 520) {
  const r = prng(seed);
  return Array.from({ length: count }, () => ({ x: r() * 1400 - 160, y: r() * 2300 - 190, s: 0.6 + r() * 2.2, ph: r() * 6.28, tw: 0.6 + r() * 2.4, d: 0.2 + r() * 0.8 }));
}
/** Twinkling, parallaxed starfield. ox/oy shift by depth, drift moves stars over time. */
export function starfield(c, stars, t, alpha, ox = 0, oy = 0, drift = 6) {
  if (alpha <= 0.01) return;
  for (const s of stars) {
    const a = alpha * (0.3 + 0.7 * Math.abs(Math.sin(t * s.tw + s.ph)));
    const x = s.x + ox * s.d + t * drift * s.d;
    const y = s.y + oy * s.d;
    if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
    c.fillStyle = `rgba(255,246,228,${a.toFixed(3)})`;
    c.beginPath();
    c.arc(x, y, s.s, 0, Math.PI * 2);
    c.fill();
    if (s.s > 2.3) glowDot(c, x, y, s.s * 5, [190, 205, 255], a * 0.35);
  }
}
/** Mountain ridge silhouette with optional rim line and snow cap. ox scrolls it (parallax). */
export function ridge(c, seed, base, amp, freq, col, edgeCol, ox = 0, snow = 0) {
  const r = prng(seed);
  const p = [r() * 20, r() * 20, r() * 20];
  c.beginPath();
  c.moveTo(-200, H + 50);
  const pts = [];
  for (let x = -200; x <= W + 200; x += 12) {
    const xx = x + ox;
    const h = 0.56 * (1 - Math.abs(Math.sin(xx * freq + p[0]))) + 0.31 * (1 - Math.abs(Math.sin(xx * freq * 2.3 + p[1]))) + 0.13 * Math.sin(xx * freq * 5.8 + p[2]);
    const y = base - amp * h;
    pts.push([x, y]);
    c.lineTo(x, y);
  }
  c.lineTo(W + 200, H + 50);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  if (snow > 0) {
    c.save();
    c.clip();
    c.fillStyle = `rgba(235,240,255,${snow.toFixed(3)})`;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    for (let i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i][0], pts[i][1] + 26 + 18 * Math.sin(i * 1.7));
    c.closePath();
    c.fill();
    c.restore();
  }
  if (edgeCol) {
    c.strokeStyle = edgeCol;
    c.lineWidth = 2;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
}
/** Layered mist band across the frame at y, drifting sideways. */
export function mist(c, y, h, t, a = 0.3, col = [220, 230, 255], seed = 31) {
  if (a <= 0.005) return;
  const r = prng(seed);
  c.save();
  for (let i = 0; i < 7; i++) {
    const x = frac(r() + t * (0.008 + r() * 0.012)) * (W + 900) - 450;
    const yy = y + (r() - 0.5) * h, rw = 380 + r() * 420, rh = h * (0.4 + r() * 0.5);
    const g = c.createRadialGradient(x, yy, 0, x, yy, rw);
    g.addColorStop(0, rgba(col, a * (0.5 + r() * 0.5))); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g;
    c.save(); c.translate(x, yy); c.scale(1, rh / rw); c.translate(-x, -yy);
    c.beginPath(); c.arc(x, yy, rw, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  c.restore();
}

// ---------------------------------------------------------------- particles
/**
 * Seeded particle pool. spawn(r) returns a particle's fixed traits; the draw
 * callback positions it from t alone (no simulation state), so any frame can be
 * drawn on its own. Example: rain, dust, motes, embers, petals, sparks.
 */
export function particles(seed, count, spawn) {
  const r = prng(seed);
  return Array.from({ length: count }, (_, i) => spawn(r, i));
}
/** Slanted rain streaks. pool from particles(seed, n, r => ({x, y, v, l})). */
export function rain(c, pool, t, a = 0.5, slant = 0.18, col = [200, 215, 255]) {
  if (a <= 0.01) return;
  c.save();
  c.strokeStyle = rgba(col, a);
  c.lineWidth = 2;
  c.lineCap = "round";
  c.beginPath();
  for (const p of pool) {
    const y = ((p.y + t * p.v) % (H + 200)) - 100, x = p.x + y * slant;
    c.moveTo(x, y); c.lineTo(x + p.l * slant, y + p.l);
  }
  c.stroke();
  c.restore();
}
/** Floating glowing motes (dust in light, sparks, fireflies). */
export function motes(c, pool, t, a = 0.6, col = [255, 220, 150], rise = 1) {
  if (a <= 0.01) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const p of pool) {
    const y = ((p.y - t * p.v * rise) % H + H) % H;
    const x = p.x + Math.sin(t * 0.7 + p.ph) * 24;
    const tw = 0.5 + 0.5 * Math.sin(t * 2.1 + p.ph * 3);
    glowDot(c, x, y, p.s * 6, col, a * tw * 0.55);
  }
  c.restore();
}

// ---------------------------------------------------------------- water
const WATER_TEX = (() => {
  const cv = mkCanvas(256, 512);
  const g = cv.getContext("2d"); const r = prng(9091);
  g.clearRect(0, 0, 256, 512);
  g.lineCap = "round";
  for (let i = 0; i < 260; i++) {
    const x = r() * 256, y = r() * 512, len = 40 + r() * 200, w = 1 + r() * 6, a = 0.15 + r() * 0.6;
    for (const dy of [0, -512, 512]) {
      const gr = g.createLinearGradient(0, y + dy, 0, y + dy + len);
      gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, `rgba(255,255,255,${a.toFixed(2)})`); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.strokeStyle = gr; g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x + (r() - 0.5) * 6, y + dy + len); g.stroke();
    }
  }
  return cv;
})();
const CAUSTIC_TEX = (() => {
  const cv = mkCanvas(256, 256);
  const g = cv.getContext("2d"); const r = prng(5150);
  g.lineCap = "round"; g.lineJoin = "round";
  for (let i = 0; i < 70; i++) {
    const cx = r() * 256, cy = r() * 256, rad = 10 + r() * 26;
    g.strokeStyle = `rgba(255,255,255,${(0.25 + r() * 0.5).toFixed(2)})`; g.lineWidth = 1 + r() * 2.5;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      g.beginPath();
      for (let k = 0; k <= 7; k++) { const a = (k / 7) * Math.PI * 2, rr = rad * (0.7 + 0.3 * Math.sin(k * 2.3 + i)); const x = cx + ox + Math.cos(a) * rr, y = cy + oy + Math.sin(a) * rr * 0.6; k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
  }
  return cv;
})();
/** Seamless falling-water streak texture (256x512, white on transparent). */
export const waterTexture = () => WATER_TEX;
/** Seamless caustic cell texture (256x256, white on transparent). */
export const causticTexture = () => CAUSTIC_TEX;
/** Tile tex over the box [x0..x1, y0..y1], scrolled by (ox, oy), scaled by sc. */
export function tiled(c, tex, ox, oy, x0, y0, x1, y1, sc = 1) {
  c.save();
  c.translate(x0, y0); c.scale(sc, sc);
  const w = tex.width, h = tex.height;
  const sx = ((ox / sc) % w + w) % w, sy = ((oy / sc) % h + h) % h;
  for (let y = -sy; y < (y1 - y0) / sc; y += h) for (let x = -sx; x < (x1 - x0) / sc; x += w) c.drawImage(tex, x, y);
  c.restore();
}
/**
 * A river or stream following a catmull() path from u0 to u1, half-width wFn(u).
 * Gradient body, additive glow, caustic shimmer, dashed bank foam and flow streaks.
 */
export function waterRibbon(c, path, u0, u1, wFn, t, opts = {}) {
  if (u1 - u0 <= 0.001) return;
  const n = Math.max(8, Math.floor((u1 - u0) * (opts.res ?? 160)));
  const L = [], Rr = [];
  for (let i = 0; i <= n; i++) {
    const u = lerp(u0, u1, i / n);
    const [x, y, a] = pathAt(path, u);
    const w = wFn(u);
    L.push([x + Math.cos(a + Math.PI / 2) * w, y + Math.sin(a + Math.PI / 2) * w]);
    Rr.push([x - Math.cos(a + Math.PI / 2) * w, y - Math.sin(a + Math.PI / 2) * w]);
  }
  c.save();
  if (opts.glow !== false) {
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = `rgba(80,190,255,${(opts.glowA ?? 0.12).toFixed(3)})`;
    c.lineCap = "round"; c.lineJoin = "round";
    c.lineWidth = (opts.glowW ?? 60);
    c.beginPath();
    for (let i = 0; i <= n; i++) { const [x, y] = pathAt(path, lerp(u0, u1, i / n)); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    c.globalCompositeOperation = "source-over";
  }
  c.beginPath();
  L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  for (let i = Rr.length - 1; i >= 0; i--) c.lineTo(Rr[i][0], Rr[i][1]);
  c.closePath();
  const [hx, hy] = pathAt(path, u0), [ex, ey] = pathAt(path, u1);
  const g = c.createLinearGradient(hx, hy, ex, ey);
  g.addColorStop(0, opts.c0 ?? "#BFF3FF");
  g.addColorStop(1, opts.c1 ?? "#2C8FD6");
  c.fillStyle = g;
  c.fill();
  {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of [...L, ...Rr]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    c.save(); c.clip();
    c.globalCompositeOperation = "lighter"; c.globalAlpha = opts.shimmer ?? 0.32;
    tiled(c, CAUSTIC_TEX, -t * 18, -t * 60 * (opts.flow ?? 0.25) * 4, x0, y0, x1, y1, opts.texScale ?? 0.8);
    c.globalAlpha = (opts.shimmer ?? 0.32) * 0.6;
    tiled(c, CAUSTIC_TEX, t * 12 + 90, -t * 40 * (opts.flow ?? 0.25) * 4 + 40, x0, y0, x1, y1, (opts.texScale ?? 0.8) * 1.4);
    c.restore();
    c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round"; c.lineCap = "round";
    for (const side of [L, Rr]) {
      c.strokeStyle = `rgba(230,250,255,${(opts.foamA ?? 0.45).toFixed(2)})`; c.lineWidth = opts.foamW ?? 3;
      c.setLineDash([14, 10, 4, 12]); c.lineDashOffset = -t * 90 * (opts.flow ?? 0.25) * 4;
      c.beginPath(); side.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    }
    c.setLineDash([]); c.restore();
  }
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  const streaks = opts.streaks ?? 26;
  for (let k = 0; k < streaks; k++) {
    const lane = ((k * 0.618) % 1) * 1.6 - 0.8;
    const uu = u0 + frac(k * 0.37 + t * (opts.flow ?? 0.25)) * (u1 - u0);
    const ul = Math.min(u1, uu + (opts.streakLen ?? 0.04));
    c.strokeStyle = `rgba(235,252,255,${(0.35 + 0.3 * Math.sin(k)).toFixed(3)})`;
    c.lineWidth = opts.streakW ?? 3;
    c.beginPath();
    for (let j = 0; j <= 6; j++) {
      const u = lerp(uu, ul, j / 6);
      const [x, y, a] = pathAt(path, u);
      const w = wFn(u) * lane;
      const px = x + Math.cos(a + Math.PI / 2) * w, py = y + Math.sin(a + Math.PI / 2) * w;
      j ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.stroke();
  }
  c.restore();
}

// ---------------------------------------------------------------- title cards
/** Hindi text gets Devanagari digits (२०२६, not 2026) whenever it has Devanagari letters. */
export function devaDigits(text) {
  return /[\u0900-\u097F]/.test(text) ? String(text).replace(/[0-9]/g, (d) => "०१२३४५६७८९"[+d]) : String(text);
}
/**
 * Big Devanagari (or Latin) title with a dark legibility backing, gold gradient
 * fill and glow. a = 0..1 appearance; it rises and settles as it fades in.
 * opts.plate draws a soft dark plate behind it for busy, bright backgrounds.
 */
export function title(c, text, y, a, opts = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  const size = opts.size ?? 120;
  const font = opts.font ?? "Rozha One";
  const rise = (1 - easeOut(a)) * 26;
  const track = opts.scaleIn ? lerp(1.08, 1.0, easeOut(a)) : 1;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.translate(540, y + rise);
  c.scale(track, track);
  c.globalAlpha = a;
  c.font = `${opts.weight ?? 400} ${size}px "${font}"`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (opts.plate) {
    const w = c.measureText(text).width / 2 + size * 0.9;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, w);
    g.addColorStop(0, `rgba(8,4,16,${(0.62 * opts.plate).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(8,4,16,${(0.38 * opts.plate).toFixed(3)})`);
    g.addColorStop(1, "rgba(8,4,16,0)");
    c.fillStyle = g;
    c.save(); c.scale(1, (size * 1.25) / w); c.beginPath(); c.arc(0, 0, w, 0, Math.PI * 2); c.fill(); c.restore();
  }
  c.shadowColor = "rgba(10,4,0,0.85)";
  c.shadowBlur = 30;
  c.fillStyle = "rgba(20,8,2,0.55)";
  c.fillText(text, 0, 6);
  c.shadowColor = opts.glow ?? "rgba(255,190,90,0.85)";
  c.shadowBlur = 34;
  const g = c.createLinearGradient(0, -size * 0.6, 0, size * 0.6);
  g.addColorStop(0, opts.c0 ?? "#FFF4D2");
  g.addColorStop(0.55, opts.c1 ?? "#F6C453");
  g.addColorStop(1, opts.c2 ?? "#C9822E");
  c.fillStyle = g;
  c.fillText(text, 0, 0);
  c.shadowBlur = 0;
  c.lineWidth = 1.2;
  c.strokeStyle = "rgba(60,25,10,0.35)";
  c.strokeText(text, 0, 0);
  c.restore();
}
/** Smaller line under a title, with ornament rules that grow out on either side. */
export function subtitle(c, text, y, a, size = 50, opts = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = a;
  c.font = `400 ${size}px "${opts.font ?? "Tiro Devanagari Hindi"}"`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (opts.plate) {
    // soft dark band so the line reads on bright skies
    const pw = c.measureText(text).width / 2 + 90, ph = size * 0.95;
    const g = c.createLinearGradient(540 - pw, 0, 540 + pw, 0);
    const k = Math.min(1, opts.plate) * 0.6;
    g.addColorStop(0, "rgba(12,10,24,0)");
    g.addColorStop(0.18, `rgba(12,10,24,${k})`);
    g.addColorStop(0.82, `rgba(12,10,24,${k})`);
    g.addColorStop(1, "rgba(12,10,24,0)");
    c.fillStyle = g;
    c.fillRect(540 - pw, y - ph / 2, pw * 2, ph);
  }
  c.shadowColor = "rgba(0,0,0,0.75)";
  c.shadowBlur = 14;
  c.fillStyle = opts.color ?? "#F7EBD3";
  c.fillText(text, 540, y + (1 - easeOut(a)) * 14);
  const w = c.measureText(text).width / 2 + 40;
  c.shadowBlur = 0;
  c.strokeStyle = "rgba(246,196,83,0.7)";
  c.lineWidth = 2;
  const ext = 70 * easeOut(a);
  c.beginPath();
  c.moveTo(540 - w - ext, y); c.lineTo(540 - w, y);
  c.moveTo(540 + w, y); c.lineTo(540 + w + ext, y);
  c.stroke();
  c.restore();
}
