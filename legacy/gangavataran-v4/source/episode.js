/**
 * Sutradhar visual-only episode: गंगावतरण (Gangavataran, the descent of Ganga).
 * Deterministic Canvas2D + GSAP seek runtime. No narration; story told in pictures,
 * sparse Hindi title cards, project BGM + SFX mixed separately.
 */
import { drawShiva, drawBhagiratha, blendPose } from "./characters2.js";
import { CANVAS_HEIGHT as H, CANVAS_WIDTH as W, clamp, clamp01, mountDeterministicRuntime } from "./runtime/seek_runtime.js";
import { drawSunOrAura, drawPine } from "./runtime/canvas_primitives.js";

export const DURATION = 48.0;
const HORIZON = 1142;

const canvas = document.getElementById("world-canvas");
const ctx = canvas.getContext("2d");
const blend = document.createElement("canvas");
blend.width = W;
blend.height = H;

// ---------------------------------------------------------------- utilities
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
const smoother = (t) => { const c = clamp01(t); return c * c * c * (c * (c * 6 - 15) + 10); };
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = (t) => Math.pow(clamp01(t), 3);
const easeInOut = (t) => { const c = clamp01(t); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
// gesture track: keys are [start, end, pose]; the body moves into each pose over its window
function poseTrack(keys, lt) {
  let i = 0;
  while (i + 1 < keys.length && lt >= keys[i + 1][0]) i++;
  const [a, b, pose] = keys[i];
  const prev = i > 0 ? keys[i - 1][2] : pose;
  return blendPose(prev, pose, b > a ? ramp(lt, a, b) : 1);
}
// current pose plus where it was a moment ago (for motion smears)
const acting = (keys, lt) => ({ poseObj: poseTrack(keys, lt), prevPose: poseTrack(keys, lt - 0.05) });
const win = (t, a, b, fi, fo) => Math.min(ramp(t, a, a + fi), 1 - ramp(t, b - fo, b));
const frac = (v) => v - Math.floor(v);
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp01(t));
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp01(a).toFixed(3)})`;

function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// smooth deterministic noise for camera shake
const shakeN = (t, s) => Math.sin(t * 37.1 + s) * 0.5 + Math.sin(t * 23.7 + s * 2.1) * 0.3 + Math.sin(t * 61.3 + s * 3.7) * 0.2;

function glowDot(c, x, y, r, col, a) {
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

function vGrad(c, y0, y1, stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g;
}

function catmull(pts, samples = 12) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < samples; s++) {
      const t = s / samples, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  // arc-length table
  let L = 0;
  const lens = [0];
  for (let i = 1; i < out.length; i++) { L += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]); lens.push(L); }
  return { pts: out, lens, L };
}
function pathAt(path, u) {
  const target = clamp01(u) * path.L;
  let lo = 0, hi = path.lens.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.lens[m] < target) lo = m; else hi = m; }
  const seg = Math.max(1e-6, path.lens[hi] - path.lens[lo]);
  const k = (target - path.lens[lo]) / seg;
  const a = path.pts[lo], b = path.pts[hi];
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
}

// ---------------------------------------------------------------- characters
const SHIVA = {
  rig_role: "shiva",
  palette: { skin: "#DCE6F4", skinDark: "#94A8C8", dhotiA: "#D97A28", dhotiB: "#7C3914", sash: "#233C70", trim: "#F6C453", hair: "#201522", lip: "#7D4450", iris: "#26334D" },
  proportions: { upperW: 16.5, elbowW: 12.0, wristW: 8.2, defaultScale: 0.9 },
  features: { headgear: "jatamukuta_chandrama", tilak: "tripundra_trinetra", adornment: "rudraksha_serpent", garment: "tiger_dhoti", beard: false, tigerSeatDefault: false },
};
const BHAG = {
  rig_role: "king",
  palette: { skin: "#C98B62", skinDark: "#995737", dhotiA: "#C58D45", dhotiB: "#6E4429", sash: "#326A58", trim: "#EEC878", hair: "#261914", lip: "#74362D", iris: "#36231A" },
  proportions: { upperW: 16, elbowW: 12, wristW: 8, defaultScale: 0.87 },
  features: { headgear: "sage_jataknot", tilak: "chandan_bindu", adornment: "rudraksha_mala", garment: "sage_dhoti", beard: true, tigerSeatDefault: false },
};

// ---------------------------------------------------------------- pools
const R0 = prng(20261211);
const STARS = Array.from({ length: 520 }, () => ({ x: R0() * 1400 - 160, y: R0() * 2300 - 190, s: 0.6 + R0() * 2.2, ph: R0() * 6.28, tw: 0.6 + R0() * 2.4, d: 0.2 + R0() * 0.8 }));
const RIVER_P = Array.from({ length: 1100 }, () => {
  const g = (R0() + R0() + R0() - 1.5) / 1.5; // ~gaussian -1..1
  return { u: R0(), off: g, sp: 0.035 + R0() * 0.05, s: 0.8 + R0() * 2.6, hue: R0(), ph: R0() * 6.28 };
});
const DUST = Array.from({ length: 160 }, () => ({ x: R0() * W, y: 900 + R0() * 1000, v: 60 + R0() * 160, s: 1 + R0() * 3, ph: R0() * 6.28, a: 0.15 + R0() * 0.4 }));
const RAIN = Array.from({ length: 260 }, () => ({ x: R0() * 1300 - 110, y: R0() * H, v: 1500 + R0() * 1100, l: 30 + R0() * 60 }));
const SPRAY = Array.from({ length: 380 }, () => {
  const a = -Math.PI / 2 + (R0() - 0.5) * Math.PI * 1.7;
  const v = 300 + R0() * 1100;
  return { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.85, s: 1.5 + R0() * 5, life: 0.8 + R0() * 1.6, d: R0() * 0.25 };
});
const SOULS = Array.from({ length: 64 }, () => ({ mound: (R0() * 3) | 0, ox: (R0() - 0.5) * 220, t0: R0() * 2.6, v: 160 + R0() * 170, sw: 30 + R0() * 70, ph: R0() * 6.28, s: 5 + R0() * 9 }));
const MOTES = Array.from({ length: 120 }, () => ({ x: R0() * W, y: R0() * H, v: 10 + R0() * 26, ph: R0() * 6.28, s: 1 + R0() * 2.5 }));

// cracked earth texture (perspective), built once
const CRACKS = (() => {
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H - HORIZON;
  const g = cv.getContext("2d");
  const r = prng(77);
  g.lineCap = "round";
  for (let i = 0; i < 520; i++) {
    const z = Math.pow(r(), 1.7); // 0 near horizon
    const y = z * cv.height;
    const scale = 0.15 + z * 1.4;
    let x = r() * W;
    let yy = y;
    const segs = 3 + ((r() * 4) | 0);
    g.strokeStyle = `rgba(40,20,12,${(0.25 + 0.5 * z).toFixed(3)})`;
    g.lineWidth = 0.6 + 2.6 * z;
    g.beginPath();
    g.moveTo(x, yy);
    for (let s = 0; s < segs; s++) {
      x += (r() - 0.5) * 120 * scale;
      yy += (r() - 0.35) * 26 * scale;
      g.lineTo(x, yy);
    }
    g.stroke();
  }
  return cv;
})();

// ---------------------------------------------------------------- titles
function title(c, text, y, a, opts = {}) {
  if (a <= 0.01) return;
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
  // dark backing for legibility on bright skies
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
function subtitle(c, text, y, a, size = 50) {
  if (a <= 0.01) return;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = a;
  c.font = `400 ${size}px "Tiro Devanagari Hindi"`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.shadowColor = "rgba(0,0,0,0.75)";
  c.shadowBlur = 14;
  c.fillStyle = "#F7EBD3";
  c.fillText(text, 540, y + (1 - easeOut(a)) * 14);
  // ornament lines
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

// ---------------------------------------------------------------- shared scenery
function starfield(c, t, alpha, ox = 0, oy = 0, drift = 6) {
  if (alpha <= 0.01) return;
  for (const s of STARS) {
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

function ridge(c, seed, base, amp, freq, col, edgeCol, ox = 0, snow = 0) {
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

function deadTree(c, x, y, s, col) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.strokeStyle = col;
  c.lineCap = "round";
  const branch = (len, ang, w, depth) => {
    if (depth === 0 || len < 8) return;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -len);
    c.stroke();
    c.save();
    c.translate(0, -len);
    c.save(); c.rotate(ang); branch(len * 0.68, ang * 0.92, w * 0.62, depth - 1); c.restore();
    c.save(); c.rotate(-ang * 0.8); branch(len * 0.6, ang * 1.05, w * 0.6, depth - 1); c.restore();
    c.restore();
  };
  c.rotate(0.06);
  branch(150, 0.55, 18, 6);
  c.restore();
}

function ashMound(c, x, y, w, h, glow, t) {
  c.save();
  const g = c.createRadialGradient(x, y - h * 0.4, 10, x, y, w * 0.7);
  const base = mix([92, 86, 88], [255, 196, 96], glow);
  g.addColorStop(0, rgba(mix(base, [255, 240, 200], glow * 0.6)));
  g.addColorStop(1, rgba(mix([48, 42, 46], [150, 90, 40], glow)));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.bezierCurveTo(x - w * 0.3, y - h * 1.05, x + w * 0.25, y - h * 1.1, x + w / 2, y);
  c.closePath();
  c.fill();
  // speckles
  const r = prng((x * 13) | 0);
  for (let i = 0; i < 40; i++) {
    const px = x + (r() - 0.5) * w * 0.8;
    const py = y - r() * h * 0.8;
    c.fillStyle = `rgba(${glow > 0.3 ? "255,230,160" : "30,26,30"},${(0.25 + r() * 0.3).toFixed(2)})`;
    c.fillRect(px, py, 2, 2);
  }
  if (glow > 0.02) glowDot(c, x, y - h * 0.4, w * 0.9, [255, 200, 110], glow * 0.55);
  // smoke wisps (cold ash) before glow
  const smokeA = 0.22 * (1 - glow);
  if (smokeA > 0.01) {
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      const sx = x + (k - 1) * w * 0.22;
      c.moveTo(sx, y - h * 0.9);
      for (let j = 1; j <= 10; j++) {
        c.lineTo(sx + Math.sin(t * 0.9 + j * 0.7 + k * 2) * 14 * j * 0.4, y - h * 0.9 - j * 22);
      }
      c.strokeStyle = `rgba(150,140,150,${smokeA.toFixed(3)})`;
      c.lineWidth = 6;
      c.stroke();
    }
  }
  c.restore();
}

// Kailash peak used in S4/S5
function kailash(c, cx, baseY, s, snowLight) {
  c.save();
  c.translate(cx, baseY);
  c.scale(s, s);
  // dark face
  c.beginPath();
  c.moveTo(-620, 0); c.lineTo(-250, -470); c.lineTo(-90, -620); c.lineTo(0, -700); c.lineTo(110, -610); c.lineTo(260, -480); c.lineTo(640, 0);
  c.closePath();
  c.fillStyle = vGrad(c, -700, 0, [[0, "#3A4A72"], [1, "#141A33"]]);
  c.fill();
  // lit facet
  c.beginPath();
  c.moveTo(0, -700); c.lineTo(110, -610); c.lineTo(260, -480); c.lineTo(640, 0); c.lineTo(120, 0); c.lineTo(40, -360);
  c.closePath();
  c.fillStyle = vGrad(c, -700, 0, [[0, rgba(mix([120, 140, 190], [255, 220, 170], snowLight * 0.5))], [1, "#1C2444"]]);
  c.fill();
  // snow caps
  c.beginPath();
  c.moveTo(-170, -545); c.lineTo(-90, -620); c.lineTo(0, -700); c.lineTo(110, -610); c.lineTo(190, -540);
  c.lineTo(130, -520); c.lineTo(80, -560); c.lineTo(30, -500); c.lineTo(-20, -560); c.lineTo(-80, -510); c.lineTo(-120, -540);
  c.closePath();
  c.fillStyle = rgba(mix([200, 210, 240], [255, 246, 230], snowLight));
  c.fill();
  // terrace bands
  c.strokeStyle = "rgba(220,230,255,0.18)";
  c.lineWidth = 3;
  for (let i = 1; i < 6; i++) {
    c.beginPath();
    c.moveTo(-90 - i * 70, -620 + i * 100);
    c.quadraticCurveTo(0, -600 + i * 112, 110 + i * 75, -610 + i * 98);
    c.stroke();
  }
  c.restore();
}

// flowing luminous water ribbon along a path (u from 0..u1)
// ---------------------------------------------------------------- water textures (made once, seeded)
// vertical rushing-water streaks for falling water
const WATER_TEX = (() => {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 512;
  const g = cv.getContext("2d"); const r = prng(9091);
  g.fillStyle = "rgba(0,0,0,0)"; g.clearRect(0, 0, 256, 512);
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
// soft caustic cells for rivers and pools
const CAUSTIC_TEX = (() => {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 256;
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
function tiled(c, tex, ox, oy, x0, y0, x1, y1, sc = 1) {
  c.save();
  c.translate(x0, y0); c.scale(sc, sc);
  const w = tex.width, h = tex.height;
  const sx = ((ox / sc) % w + w) % w, sy = ((oy / sc) % h + h) % h;
  for (let y = -sy; y < (y1 - y0) / sc; y += h) for (let x = -sx; x < (x1 - x0) / sc; x += w) c.drawImage(tex, x, y);
  c.restore();
}
function waterRibbon(c, path, u0, u1, wFn, t, opts = {}) {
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
  // drifting caustic shimmer clipped to the water, and a foam line along both banks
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
  // moving flow streaks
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

// ---------------------------------------------------------------- S1 cosmos 0..5
const COSMIC = catmull([[-60, -260], [320, 300], [720, 700], [520, 1120], [260, 1500], [640, 1900], [900, 2300]], 16);
function shotCosmos(c, lt, t) {
  c.fillStyle = vGrad(c, 0, H, [[0, "#03040F"], [0.5, "#0B0B2A"], [1, "#160C2C"]]);
  c.fillRect(0, 0, W, H);
  const z = lerp(1.0, 1.14, easeInOut(lt / 5)) + easeIn(ramp(lt, 4.2, 5)) * 0.35;
  c.save();
  c.translate(540, 960);
  c.rotate(-0.04 + lt * 0.012);
  c.scale(z, z);
  c.translate(-540, -960);
  starfield(c, t, 0.9, 0, -lt * 18, 0);
  // nebula body
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round"; c.lineJoin = "round";
  const neb = [[340, "rgba(70,50,160,0.10)"], [200, "rgba(120,90,220,0.12)"], [110, "rgba(120,200,255,0.12)"], [40, "rgba(210,240,255,0.16)"]];
  const pulse = 0.85 + 0.15 * Math.sin(t * 1.3) + easeIn(ramp(lt, 3.8, 5)) * 0.6;
  for (const [w, col] of neb) {
    c.strokeStyle = col;
    c.lineWidth = w * pulse;
    c.beginPath();
    COSMIC.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  // dark dust lane
  c.globalCompositeOperation = "source-over";
  c.strokeStyle = "rgba(10,6,24,0.35)";
  c.lineWidth = 26;
  c.beginPath();
  COSMIC.pts.forEach(([x, y], i) => (i ? c.lineTo(x + 30 * Math.sin(i * 0.2), y) : c.moveTo(x, y)));
  c.stroke();
  // flowing particles along the heavenly river
  c.globalCompositeOperation = "lighter";
  const speedUp = 1 + easeIn(ramp(lt, 3.6, 5)) * 5;
  for (const p of RIVER_P) {
    const u = frac(p.u + lt * p.sp * speedUp);
    const [x, y, a] = pathAt(COSMIC, u);
    const off = p.off * 170 * (0.6 + 0.4 * Math.sin(u * 9 + p.ph));
    const px = x + Math.cos(a + Math.PI / 2) * off;
    const py = y + Math.sin(a + Math.PI / 2) * off;
    const col = p.hue < 0.55 ? [150, 220, 255] : p.hue < 0.85 ? [215, 190, 255] : [255, 236, 190];
    const tw = 0.55 + 0.45 * Math.sin(t * 3 + p.ph);
    c.fillStyle = rgba(col, 0.75 * tw);
    c.beginPath();
    c.arc(px, py, p.s * 0.8, 0, Math.PI * 2);
    c.fill();
    if (p.s > 2.6) glowDot(c, px, py, p.s * 6, col, 0.25 * tw);
  }
  c.globalCompositeOperation = "source-over";
  c.restore();
  // titles
  title(c, "आकाशगंगा", 760, win(lt, 0.9, 4.5, 0.8, 0.6), { size: 150, scaleIn: true });
  subtitle(c, "स्वर्ग में बहती एक नदी", 900, win(lt, 1.6, 4.5, 0.8, 0.6));
}

// ---------------------------------------------------------------- S2 tapasya 5..12.5
function skyByElevation(el) {
  // el: -1 (midnight) .. 1 (noon)
  const night = [[7, 10, 28], [20, 26, 58], [42, 36, 69]];
  const dusk = [[43, 27, 58], [138, 59, 59], [224, 122, 58]];
  const day = [[196, 120, 60], [232, 164, 84], [246, 206, 140]];
  let a;
  if (el < 0) a = night.map((n, i) => mix(dusk[i], n, ramp(el, 0, -0.35)));
  else a = dusk.map((d, i) => mix(d, day[i], ramp(el, 0.05, 0.55)));
  return a;
}
function shotTapasya(c, lt, t) {
  // time-lapse: sun angle
  const hold = 2.2;
  const cyc = lt < hold ? 0.02 : 0.02 + easeInOut(ramp(lt, hold, 6.8)) * 2.0;
  const ang = Math.PI + cyc * Math.PI * 2; // rises left
  const el = -Math.sin(ang); // starts ~0 at dusk
  const sky = skyByElevation(Math.sin(cyc * Math.PI * 2 + 0.06));
  const storm = smooth(ramp(lt, 6.4, 7.5));
  const top = mix(sky[0], [18, 16, 30], storm), mid = mix(sky[1], [44, 38, 56], storm), bot = mix(sky[2], [80, 66, 70], storm);
  const zoom = lerp(1.16, 1.0, easeOut(lt / 3)) + lt * 0.004;
  c.save();
  c.translate(540, 1300);
  c.scale(zoom, zoom);
  c.translate(-540, -1300);
  c.fillStyle = vGrad(c, -100, HORIZON + 40, [[0, rgba(top)], [0.6, rgba(mid)], [1, rgba(bot)]]);
  c.fillRect(-200, -200, W + 400, HORIZON + 260);
  const nightA = clamp01(-Math.sin(cyc * Math.PI * 2 + 0.06) * 2.2) * (1 - storm);
  starfield(c, t, nightA, 0, 0, 30);
  // sun & moon on arc
  const sx = 540 + Math.cos(ang) * 620, sy = HORIZON + 40 + Math.sin(ang) * 760;
  c.save();
  c.beginPath(); c.rect(-200, -200, W + 400, HORIZON + 200); c.clip();
  if (sy < HORIZON + 80) drawSunOrAura(c, sx, sy, 300, 1 - storm, 0.03, 14, t, [255, 244, 210], [255, 190, 90], [240, 120, 60]);
  const mx = 540 - Math.cos(ang) * 620, my = HORIZON + 40 - Math.sin(ang) * 760;
  if (my < HORIZON + 40) {
    glowDot(c, mx, my, 140, [200, 210, 255], 0.35 * (1 - storm));
    c.fillStyle = rgba([235, 238, 255], 1 - storm);
    c.beginPath(); c.arc(mx, my, 38, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  // storm clouds rolling in
  if (storm > 0.01) {
    const r = prng(5);
    for (let i = 0; i < 26; i++) {
      const cx = ((r() * 1600 + lt * (40 + r() * 60)) % 1700) - 300;
      const cy = 80 + r() * 700;
      const rr = 140 + r() * 220;
      glowDot(c, cx, cy, rr, [26, 22, 36], 0.75 * storm);
    }
  }
  // distant ridges
  ridge(c, 31, HORIZON - 30, 230, 0.0042, rgba(mix(mix(sky[1], [90, 60, 60], 0.5), [40, 34, 44], storm), 0.9), null, 0);
  ridge(c, 37, HORIZON + 10, 120, 0.0071, rgba(mix(mix(sky[2], [70, 40, 30], 0.55), [36, 30, 36], storm)), "rgba(255,220,180,0.12)", 0);
  // ground
  const gTop = mix(mix([168, 112, 64], [60, 44, 52], nightA), [54, 44, 46], storm);
  c.fillStyle = vGrad(c, HORIZON, H, [[0, rgba(gTop)], [1, rgba(mix(gTop, [30, 18, 14], 0.6))]]);
  c.fillRect(-200, HORIZON, W + 400, H - HORIZON + 200);
  c.drawImage(CRACKS, 0, HORIZON);
  // heat shimmer band
  c.fillStyle = `rgba(255,200,140,${(0.08 * (1 - nightA) * (1 - storm)).toFixed(3)})`;
  c.fillRect(-200, HORIZON - 6, W + 400, 30);
  // dead tree, mounds
  deadTree(c, 930, 1330, 1.25, rgba(mix([40, 24, 18], [20, 16, 22], nightA)));
  ashMound(c, 170, 1380, 300, 120, 0, t);
  ashMound(c, 330, 1290, 210, 80, 0, t);
  ashMound(c, 760, 1300, 180, 70, 0, t);
  // long sun shadow for Bhagiratha
  const shLen = (1 - Math.abs(el)) * 340 + 60;
  const shDir = Math.cos(ang) > 0 ? -1 : 1;
  c.save();
  c.translate(540, 1620);
  c.transform(1, 0, shDir * 1.6, 0.25, 0, 0);
  c.fillStyle = `rgba(20,10,10,${(0.35 * (1 - nightA) * (1 - storm)).toFixed(3)})`;
  c.beginPath(); c.ellipse(0, -shLen, 60, shLen, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  // effort tremor in the raised hands as the penance grows hard
  const trem = smooth(ramp(lt, 5.6, 7.0)) * 2.4;
  const tr = [Math.sin(t * 31) * trem, Math.sin(t * 27 + 1) * trem];
  drawBhagiratha(c, { x: 540, y: 1620, scale: 1.02, t, ...acting([[0, 0, "rest"], [0.5, 1.5, "namaskar"], [2.3, 3.6, "urdhva"]], lt), handOff: { L: tr, R: tr }, expr: "meditate", expr2: "strain", exprK: smooth(ramp(lt, 6.0, 7.2)), headTilt: -0.03 });
  // rim light from sun
  glowDot(c, 540, 1180, 320, [255, 200, 120], 0.12 * (1 - nightA) * (1 - storm));
  // dust drift
  for (const d of DUST) {
    const x = ((d.x + lt * d.v * (1 + storm * 2)) % (W + 100)) - 50;
    const y = d.y + Math.sin(t * 1.3 + d.ph) * 12;
    c.fillStyle = `rgba(230,190,140,${(d.a * (0.4 + storm)).toFixed(3)})`;
    c.fillRect(x, y, d.s * (1 + storm * 6), d.s * 0.7);
  }
  c.restore();
  // lightning at end
  const flash = Math.max(win(lt, 6.9, 7.15, 0.03, 0.2), win(lt, 7.3, 7.5, 0.02, 0.15) * 0.8);
  if (flash > 0) { c.fillStyle = `rgba(230,236,255,${(flash * 0.6).toFixed(3)})`; c.fillRect(0, 0, W, H); }
  title(c, "भगीरथ की तपस्या", 470, win(lt, 0.6, 4.2, 0.7, 0.6), { size: 112, scaleIn: true });
  subtitle(c, "पूर्वजों की मुक्ति के लिए", 590, win(lt, 1.2, 4.2, 0.7, 0.6));
  // time-lapse year counter feel: subtle flicker during cycles
  const tl = win(lt, hold, 6.8, 0.4, 0.4);
  if (tl > 0) { c.fillStyle = `rgba(0,0,0,${(0.05 * tl * Math.abs(Math.sin(lt * 21))).toFixed(3)})`; c.fillRect(0, 0, W, H); }
}

// ---------------------------------------------------------------- S3 storm 12.5..17.5
function lightning(c, seed, x0, y0, y1, a) {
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
function torrentColumn(c, cx, yTop, yBot, wTop, wBot, t, alpha = 1) {
  if (yBot - yTop < 4 || alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  // outer glow
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  for (const [k, al] of [[4.2, 0.018], [3.5, 0.022], [2.9, 0.028], [2.4, 0.034], [1.9, 0.04], [1.5, 0.05]]) {
    c.strokeStyle = `rgba(90,190,255,${al})`;
    c.lineWidth = wBot * k;
    c.beginPath(); c.moveTo(cx, yTop + wBot * 0.5); c.lineTo(cx, yBot - wBot * 0.5); c.stroke();
  }
  c.globalCompositeOperation = "source-over";
  // body
  c.beginPath();
  const n = 30;
  for (let i = 0; i <= n; i++) {
    const k = i / n, y = lerp(yTop, yBot, k), w = lerp(wTop, wBot, Math.pow(k, 0.8));
    const wob = Math.sin(y * 0.012 - t * 9) * 10 * k;
    i ? c.lineTo(cx - w + wob, y) : c.moveTo(cx - w + wob, y);
  }
  for (let i = n; i >= 0; i--) {
    const k = i / n, y = lerp(yTop, yBot, k), w = lerp(wTop, wBot, Math.pow(k, 0.8));
    const wob = Math.sin(y * 0.011 - t * 8 + 2) * 10 * k;
    c.lineTo(cx + w + wob, y);
  }
  c.closePath();
  const g = c.createLinearGradient(cx - wBot, 0, cx + wBot, 0);
  g.addColorStop(0, "#1C6FB8"); g.addColorStop(0.35, "#7AD4FF"); g.addColorStop(0.5, "#E6FAFF"); g.addColorStop(0.65, "#7AD4FF"); g.addColorStop(1, "#1C6FB8");
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  // rushing streaks
  c.globalCompositeOperation = "lighter";
  const r = prng(404);
  for (let i = 0; i < 70; i++) {
    const lane = r() * 2 - 1;
    const len = 80 + r() * 220;
    const sp = 1600 + r() * 1400;
    const y = yTop + ((r() * 3000 + t * sp) % (yBot - yTop + len)) - len;
    const k = clamp01((y - yTop) / (yBot - yTop));
    const w = lerp(wTop, wBot, k);
    c.strokeStyle = `rgba(255,255,255,${(0.25 + r() * 0.45).toFixed(3)})`;
    c.lineWidth = 2 + r() * 5;
    c.beginPath(); c.moveTo(cx + lane * w * 0.9, y); c.lineTo(cx + lane * w * 0.95, y + len); c.stroke();
  }
  // layered rushing texture at two speeds and scales for depth
  c.globalAlpha = 0.55 * alpha;
  tiled(c, WATER_TEX, 0, -t * 1900, cx - wBot - 20, yTop, cx + wBot + 20, yBot, 1.2);
  c.globalAlpha = 0.35 * alpha;
  tiled(c, WATER_TEX, 77, -t * 1300, cx - wBot - 20, yTop, cx + wBot + 20, yBot, 2.1);
  // bright core
  const cg = c.createLinearGradient(cx - wBot * 0.35, 0, cx + wBot * 0.35, 0);
  cg.addColorStop(0, "rgba(255,255,255,0)"); cg.addColorStop(0.5, "rgba(255,255,255,0.35)"); cg.addColorStop(1, "rgba(255,255,255,0)");
  c.globalAlpha = alpha; c.fillStyle = cg; c.fillRect(cx - wBot * 0.35, yTop, wBot * 0.7, yBot - yTop);
  c.restore();
  // churning foam along both edges
  c.globalCompositeOperation = "lighter";
  const rf = prng(717);
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1, sp = 1200 + rf() * 900, ph = rf() * 4000;
    const y = yTop + ((ph + t * sp) % (yBot - yTop));
    const k = clamp01((y - yTop) / (yBot - yTop)), w = lerp(wTop, wBot, Math.pow(k, 0.8));
    const wob = Math.sin(y * 0.012 - t * 9 + (side > 0 ? 2 : 0)) * 10 * k;
    glowDot(c, cx + side * (w - 4) + wob + side * rf() * 8, y, 6 + rf() * 16 * (0.4 + k), [225, 248, 255], 0.35 + rf() * 0.3);
  }
  // droplets flung off the edges
  for (let i = 0; i < 60; i++) {
    const side = rf() < 0.5 ? -1 : 1, life = 0.5 + rf() * 0.6, t0 = rf() * life, y0 = lerp(yTop, yBot, 0.15 + rf() * 0.8);
    const tt = (t + t0) % life, k = clamp01((y0 - yTop) / (yBot - yTop)), w = lerp(wTop, wBot, Math.pow(k, 0.8));
    const x = cx + side * (w + tt * (80 + rf() * 160)), y = y0 + tt * 300 + 600 * tt * tt;
    glowDot(c, x, y, 3 + rf() * 4, [220, 245, 255], 0.7 * (1 - tt / life));
  }
  c.globalCompositeOperation = "source-over";
  c.restore();
}
function shotStorm(c, lt, t) {
  const shake = smooth(ramp(lt, 1.0, 5)) * 22;
  c.save();
  c.translate(shakeN(t, 1) * shake, shakeN(t, 7) * shake);
  c.translate(540, 960);
  const z = lerp(1.0, 1.18, easeIn(lt / 5));
  c.scale(z, z);
  c.translate(-540, -960);
  c.fillStyle = vGrad(c, 0, H, [[0, "#07081A"], [0.6, "#1A1C38"], [1, "#2E2A3E"]]);
  c.fillRect(-100, -100, W + 200, H + 200);
  // vortex
  const vx = 540, vy = 430;
  const coreGlow = smooth(ramp(lt, 0.5, 2.6));
  const r = prng(99);
  for (let i = 0; i < 150; i++) {
    const arm = i % 4;
    const rad = 60 + Math.pow(r(), 0.7) * 900;
    const a0 = arm * (Math.PI / 2) + rad * 0.006 + r() * 0.6;
    const a = a0 + lt * (0.9 + 260 / rad);
    const x = vx + Math.cos(a) * rad, y = vy + Math.sin(a) * rad * 0.42;
    const rr = 60 + r() * 140;
    const shade = mix([20, 22, 40], [120, 140, 200], clamp01(1 - rad / 500) * coreGlow);
    glowDot(c, x, y, rr, shade, 0.7);
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  for (let arm = 0; arm < 5; arm++) {
    for (const [lw, al] of [[46, 0.06], [16, 0.14], [4, 0.35]]) {
      c.beginPath();
      for (let k = 0; k <= 40; k++) {
        const s = k / 40, rad = 30 + s * 720;
        const a = arm * (Math.PI * 2 / 5) + s * 4.2 - lt * 1.6;
        const x = vx + Math.cos(a) * rad, y = vy + Math.sin(a) * rad * 0.4;
        k ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.strokeStyle = `rgba(170,210,255,${(al * coreGlow).toFixed(3)})`;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  c.restore();
  glowDot(c, vx, vy, 420, [140, 200, 255], 0.5 * coreGlow);
  glowDot(c, vx, vy, 140, [235, 250, 255], 0.9 * coreGlow);
  // lightning
  lightning(c, 3, 300, 250, 1100, win(lt, 0.5, 0.75, 0.02, 0.2));
  lightning(c, 8, 820, 300, 1250, win(lt, 2.1, 2.35, 0.02, 0.2));
  lightning(c, 12, 460, 380, 1400, win(lt, 3.4, 3.62, 0.02, 0.2));
  // torrent emerges
  const tp = smooth(ramp(lt, 1.9, 3.3));
  torrentColumn(c, vx, vy, lerp(vy, 2300, tp), 40, lerp(60, 260, tp), t);
  const hit = smooth(ramp(lt, 3.0, 3.4));
  if (hit > 0) { for (let i = 0; i < 6; i++) glowDot(c, vx + Math.sin(t * 2 + i * 1.3) * 220, 1690 - i * 30, 260, [190, 225, 255], 0.22 * hit); }
  // ground and Bhagiratha (low angle)
  c.fillStyle = vGrad(c, 1640, H, [[0, "#2B2230"], [1, "#130E14"]]);
  c.beginPath(); c.moveTo(-100, 1700); c.quadraticCurveTo(540, 1630, W + 100, 1700); c.lineTo(W + 100, H + 100); c.lineTo(-100, H + 100); c.fill();
  drawBhagiratha(c, { x: 300, y: 1830, scale: 0.66, t, ...acting([[0, 0, "urdhva"], [0.9, 1.5, "startle"], [2.3, 3.1, "awe"]], lt), expr: "fear", expr2: "awe", exprK: ramp(lt, 1.8, 2.6), gaze: [0.5, -1], headTilt: 0.1, turn: 0.4 });
  // rain
  c.strokeStyle = "rgba(190,210,255,0.35)";
  c.lineWidth = 2;
  c.beginPath();
  for (const d of RAIN) {
    const y = (d.y + t * d.v) % (H + 100) - 50;
    const x = d.x + y * 0.12;
    c.moveTo(x, y); c.lineTo(x + d.l * 0.12, y + d.l);
  }
  c.stroke();
  c.restore();
  const fl = Math.max(win(lt, 0.5, 0.75, 0.02, 0.2), win(lt, 2.1, 2.35, 0.02, 0.2), win(lt, 3.4, 3.62, 0.02, 0.2));
  if (fl > 0) { c.fillStyle = `rgba(220,230,255,${(fl * 0.45).toFixed(3)})`; c.fillRect(0, 0, W, H); }
  title(c, "स्वर्ग से उतरा वेग", 1080, win(lt, 2.8, 4.9, 0.5, 0.4), { size: 96, glow: "rgba(120,200,255,0.9)", c0: "#FFFFFF", c1: "#BFEFFF", c2: "#5BB8F0" });
}

// ---------------------------------------------------------------- S4 Shiva 17.5..28
const HAIR_SEED = prng(1234);
const HAIR = Array.from({ length: 16 }, (_, i) => ({ a0: (i / 16) * Math.PI * 2 + HAIR_SEED() * 0.3, len: 0.7 + HAIR_SEED() * 0.5, w: 7 + HAIR_SEED() * 9, water: i % 2 === 0 }));
function jataVortex(c, hx, hy, scale, lt, t, power) {
  // power 0..1 swirl strength
  if (power <= 0.01) return;
  c.save();
  c.translate(hx, hy);
  c.scale(scale, scale);
  const spin = lt * 2.4;
  // dark matted locks spiralling outward
  for (const h of HAIR) {
    c.beginPath();
    for (let k = 0; k <= 24; k++) {
      const s = k / 24;
      const rad = 40 + s * 260 * h.len * power;
      const a = h.a0 + spin + s * 2.6;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad * 0.42 - s * 90;
      k ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.strokeStyle = "#1A1220";
    c.lineWidth = h.w;
    c.lineCap = "round";
    c.stroke();
  }
  // luminous water threads tracing the locks
  c.globalCompositeOperation = "lighter";
  for (const h of HAIR) {
    if (!h.water) continue;
    for (const [lw, al] of [[18, 0.12], [7, 0.4], [2.5, 0.95]]) {
      c.beginPath();
      for (let k = 0; k <= 24; k++) {
        const s = k / 24;
        const rad = 40 + s * 260 * h.len * power;
        const a = h.a0 + spin + s * 2.6 + 0.08;
        const x = Math.cos(a) * rad, y = Math.sin(a) * rad * 0.42 - s * 90;
        k ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.strokeStyle = `rgba(150,225,255,${(al * power).toFixed(3)})`;
      c.lineWidth = lw;
      c.stroke();
    }
    // droplets flung from tips
    for (let d = 0; d < 6; d++) {
      const s = frac(t * 0.7 + d / 6 + h.a0);
      const a = h.a0 + spin + 2.6;
      const rad = (40 + 260 * h.len * power) + s * 140;
      glowDot(c, Math.cos(a + s * 0.4) * rad, Math.sin(a + s * 0.4) * rad * 0.42 - 90 + s * s * 160, 9, [190, 240, 255], (1 - s) * 0.7 * power);
    }
  }
  glowDot(c, 0, -10, 150, [160, 230, 255], 0.45 * power);
  c.restore();
}
function shotShiva(c, lt, t) {
  const IMPACT = 1.8; // 19.3 global
  const shake = (Math.exp(-Math.max(0, lt - IMPACT) * 3) * (lt > IMPACT ? 1 : 0)) * 38 + (lt < IMPACT ? smooth(ramp(lt, 0, IMPACT)) * 8 : 0);
  // camera push toward the head
  const push = easeInOut(ramp(lt, 2.4, 8.6));
  const SX = 540, SY = 1500, S = 0.95;
  const headX = SX, headY = SY - 630 * S, crownY = SY - 790 * S;
  const z = lerp(1.0, 1.45, push);
  const fy = lerp(960, headY + 40, push);
  c.save();
  c.translate(shakeN(t, 3) * shake, shakeN(t, 11) * shake);
  c.translate(540, 960);
  c.scale(z, z);
  c.translate(-540, -fy);
  // night sky
  c.fillStyle = vGrad(c, -400, H, [[0, "#04061A"], [0.55, "#121A3E"], [1, "#2A2A52"]]);
  c.fillRect(-300, -600, W + 600, H + 900);
  starfield(c, t, 0.8, 0, 0, 2);
  // crescent moon (Chandra) in sky
  const moonA = 0.9;
  glowDot(c, 830, 380, 160, [200, 215, 255], 0.3 * moonA);
  c.fillStyle = "#F2F4FF";
  c.beginPath(); c.arc(830, 380, 46, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#0A0F2C";
  c.beginPath(); c.arc(850, 368, 42, 0, Math.PI * 2); c.fill();
  // background range
  ridge(c, 51, 1460, 320, 0.0036, "#1A2142", "rgba(200,215,255,0.15)", 0, 0.5);
  ridge(c, 57, 1560, 200, 0.0062, "#141A36", "rgba(200,215,255,0.1)", 0, 0.35);
  // Kailash under Shiva
  const impactGlow = Math.exp(-Math.max(0, lt - IMPACT) * 1.2) * (lt > IMPACT ? 1 : 0);
  kailash(c, SX, SY + 520, 1.05, 0.25 + impactGlow * 0.6);
  // summit plateau
  c.fillStyle = "#DDE4FA";
  c.beginPath(); c.ellipse(SX, SY + 6, 150, 26, 0, 0, Math.PI * 2); c.fill();
  // incoming torrent (from above, ends at head)
  const fallP = Math.pow(ramp(lt, 0.15, IMPACT), 1.7);
  const thin = 1 - smooth(ramp(lt, 4.8, 7.2));
  const tTop = -700;
  const tBot = lt < IMPACT ? lerp(-40, crownY, fallP) : crownY;
  torrentColumn(c, headX, tTop, tBot, lerp(90, 30, 1 - thin) * thin + 4, (lt < IMPACT ? 150 : 120) * thin + 6, t, thin > 0.02 ? 1 : 0);
  if (lt < IMPACT && tBot > -20) {
    glowDot(c, headX, tBot, 210, [210, 240, 255], 0.75);
    glowDot(c, headX, tBot, 90, [255, 255, 255], 0.9);
    const fr = prng(55);
    for (let i = 0; i < 26; i++) { const a = fr() * Math.PI * 2, q = frac(t * 2.2 + fr()); glowDot(c, headX + Math.cos(a) * (120 + q * 90), tBot - 30 + Math.sin(a) * 50 - q * 60, 8, [225, 248, 255], (1 - q) * 0.8); }
  }
  // heavenly light pouring from above before impact
  const pre = win(lt, 0, IMPACT + 0.3, 0.3, 0.3);
  if (pre > 0) { glowDot(c, headX, -60, 700, [150, 205, 255], 0.35 * pre); glowDot(c, headX, crownY, 240, [170, 220, 255], 0.25 * pre * smooth(ramp(lt, 0.6, IMPACT))); }
  // Shiva
  let sp, sp2, spk, se, se2, sek;
  if (lt < IMPACT) { sp = "rest"; sp2 = "brace"; spk = ramp(lt, 0.4, 1.3); se = "determined"; se2 = "fierce"; sek = ramp(lt, 0.6, 1.5); }
  else if (lt < 6.4) { sp = "brace"; sp2 = "brace"; spk = 0; se = "strain"; se2 = "resolve"; sek = ramp(lt, IMPACT + 0.4, 5.6); }
  else { sp = "brace"; sp2 = "abhaya"; spk = ramp(lt, 6.4, 7.6); se = "resolve"; se2 = "compassion"; sek = ramp(lt, 6.4, 7.2); }
  const thirdEye = lt > IMPACT ? Math.exp(-(lt - IMPACT) * 1.6) : smooth(ramp(lt, 1.2, IMPACT)) * 0.5;
  // arms take the weight: tension before impact, give and spring back on impact, then a slow push up
  let hoY = 0, hoX = 0;
  if (lt < IMPACT) hoY = Math.sin(t * 38) * 1.6 * smooth(ramp(lt, 1.0, IMPACT));
  else if (lt < 6.4) { const k = lt - IMPACT; hoY = 52 * Math.exp(-k * 3.0) * Math.cos(k * 8.5) - 14 * smooth(ramp(lt, 3.0, 5.2)) + Math.sin(t * 24) * 1.4 * Math.exp(-k * 0.6); hoX = 10 * Math.exp(-k * 3.0); }
  const shOff = { L: [hoX, hoY], R: [-hoX, hoY] };
  drawShiva(c, { x: SX, y: SY, scale: S, t, ...acting([[0, 0, "rest"], [0.05, 0.4, "fists"], [0.45, 1.3, "brace"], [6.4, 7.6, "abhaya"]], lt), handOff: shOff, expr: se, expr2: se2, exprK: sek, gaze: lt < IMPACT ? [0, -1] : [0, 0], headTilt: lt < IMPACT ? -0.05 : 0, thirdEye, gangaJet: smooth(ramp(lt, 7.6, 9.0)), windHair: lt > IMPACT && lt < 6 ? 1.5 : 0 });
  // aura behind/around Shiva after impact
  glowDot(c, headX, headY, 520, [120, 190, 255], 0.22 * impactGlow + 0.08);
  // jata vortex absorbing Ganga
  const power = smooth(ramp(lt, IMPACT - 0.05, IMPACT + 0.6)) * (1 - smooth(ramp(lt, 5.4, 7.6)));
  jataVortex(c, headX, crownY - 30, 0.95, lt, t, power);
  // impact burst: shockwave rings + spray
  if (lt > IMPACT) {
    const k = lt - IMPACT;
    for (let i = 0; i < 3; i++) {
      const kk = k - i * 0.12;
      if (kk <= 0 || kk > 1.4) continue;
      c.strokeStyle = `rgba(210,240,255,${(0.7 * (1 - kk / 1.4)).toFixed(3)})`;
      c.lineWidth = 12 * (1 - kk / 1.4) + 1;
      c.beginPath(); c.ellipse(headX, crownY, 80 + kk * 900, (80 + kk * 900) * 0.38, 0, 0, Math.PI * 2); c.stroke();
    }
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const p of SPRAY) {
      const tt = k - p.d;
      if (tt <= 0 || tt > p.life) continue;
      const x = headX + p.vx * tt;
      const y = crownY + p.vy * tt + 900 * tt * tt;
      glowDot(c, x, y, p.s * 3, [200, 240, 255], 0.8 * (1 - tt / p.life));
    }
    c.restore();
  }
  // mist
  const mistA = 0.25 * smooth(ramp(lt, IMPACT, IMPACT + 1)) * (1 - smooth(ramp(lt, 7, 10)));
  if (mistA > 0.01) for (let i = 0; i < 9; i++) glowDot(c, headX + Math.sin(t * 0.6 + i) * 260, headY + 80 + i * 40, 240, [200, 225, 255], mistA);
  c.restore();
  // impact flash
  const fl = lt > IMPACT ? Math.exp(-(lt - IMPACT) * 7) : 0;
  if (fl > 0.01) { c.fillStyle = `rgba(235,248,255,${(fl * 0.9).toFixed(3)})`; c.fillRect(0, 0, W, H); }
  title(c, "महादेव की जटा", 330, win(lt, 7.0, 10.0, 0.7, 0.5), { size: 116, scaleIn: true });
  subtitle(c, "जहाँ वेग शांत हो गया", 450, win(lt, 7.5, 10.0, 0.7, 0.5));
}

// ---------------------------------------------------------------- S5 descent 28..38
const DESC_H = 3500;
const DESC_PATH = catmull([[540, 250], [600, 420], [470, 640], [650, 900], [400, 1200], [650, 1520], [430, 1850], [620, 2200], [470, 2550], [580, 2900], [540, 3600]], 14);
const PINES = (() => { const r = prng(808); return Array.from({ length: 70 }, () => ({ x: r() * W, y: 1500 + r() * 1050, h: 70 + r() * 110 })).sort((a, b) => a.y - b.y); })();
const FLOWERS = (() => {
  const r = prng(909);
  const out = [];
  for (let i = 0; i < 110; i++) {
    const u = 0.62 + r() * 0.38;
    const side = r() < 0.5 ? -1 : 1;
    out.push({ u, side, off: 70 + r() * 260, col: r() < 0.5 ? [255, 120, 160] : r() < 0.5 ? [255, 196, 70] : [255, 245, 230], s: 6 + r() * 8 });
  }
  return out;
})();
function headU(lt) { return lerp(0.02, 1.0, easeInOut(ramp(lt, 0.3, 8.6))); }
function shotDescent(c, lt, t) {
  const hu = headU(lt);
  const [, hy] = pathAt(DESC_PATH, hu);
  const camY = clamp(hy - 900, 0, DESC_H - H);
  const dawn = smooth(ramp(lt, 4, 10));
  c.save();
  c.translate(0, -camY);
  // sky (only visible near top)
  c.fillStyle = vGrad(c, 0, 1300, [[0, rgba(mix([10, 14, 40], [60, 70, 130], dawn))], [1, rgba(mix([40, 44, 90], [250, 170, 120], dawn))]]);
  c.fillRect(0, -100, W, 1500);
  starfield(c, t, 0.6 * (1 - dawn), 0, 0, 2);
  // mountain face
  c.fillStyle = vGrad(c, 150, 2600, [[0, "#C9D3EE"], [0.18, "#5C6890"], [0.5, "#3B3E5A"], [1, "#4B3A34"]]);
  c.beginPath();
  c.moveTo(-50, 1100); c.lineTo(250, 520); c.lineTo(540, 160); c.lineTo(830, 520); c.lineTo(W + 50, 1100); c.lineTo(W + 50, 2700); c.lineTo(-50, 2700);
  c.closePath();
  c.fill();
  // rock strata
  c.strokeStyle = "rgba(20,20,40,0.25)";
  c.lineWidth = 4;
  for (let i = 0; i < 26; i++) {
    const y = 420 + i * 85;
    c.beginPath();
    c.moveTo(-50, y + 40);
    for (let x = -50; x <= W + 50; x += 60) c.lineTo(x, y + Math.sin(x * 0.011 + i) * 22);
    c.stroke();
  }
  // snow upper
  c.fillStyle = "rgba(240,244,255,0.85)";
  c.beginPath();
  c.moveTo(380, 360); c.lineTo(540, 160); c.lineTo(700, 360); c.lineTo(640, 400); c.lineTo(590, 350); c.lineTo(540, 420); c.lineTo(480, 350); c.lineTo(430, 395);
  c.closePath(); c.fill();
  // tiny Shiva at the summit, glowing (the source)
  glowDot(c, 540, 175, 160, [160, 220, 255], 0.55);
  drawShiva(c, { x: 540, y: 250, scale: 0.19, t, pose: "abhaya", expr: "compassion", shadow: false, gangaJet: 1 });
  // plains at the foot
  c.fillStyle = vGrad(c, 2600, DESC_H, [[0, "#6E4A30"], [1, "#4A2E1C"]]);
  c.fillRect(-50, 2600, W + 100, DESC_H - 2600 + 100);
  c.save(); c.globalAlpha = 0.8; c.drawImage(CRACKS, 0, 2700, W, 900); c.restore();
  // greening spreading from the river (only where water has passed)
  c.save();
  c.globalCompositeOperation = "source-over";
  for (let u = 0.35; u < hu; u += 0.012) {
    const [x, y] = pathAt(DESC_PATH, u);
    const passT = lerp(0.3, 8.6, u); // approx time of arrival
    const since = Math.max(0, lt - (0.3 + 8.3 * u));
    const rad = easeOut(since / 2.2) * (y > 2550 ? 360 : 170);
    if (rad < 2) continue;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, "rgba(70,150,70,0.55)");
    g.addColorStop(0.7, "rgba(90,160,70,0.25)");
    g.addColorStop(1, "rgba(90,160,70,0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
    void passT;
  }
  c.restore();
  // pines (grow taller/greener after water passes nearby)
  for (const p of PINES) {
    const near = Math.abs(p.x - pathAt(DESC_PATH, clamp01((p.y - 250) / 3350))[0]) < 380;
    const arrival = 0.3 + 8.3 * clamp01((p.y - 250) / 3350);
    const g = near ? smooth((lt - arrival) / 1.5) : 0;
    const col = rgba(mix([40, 46, 50], [34, 92, 58], g));
    drawPine(c, p.x, p.y, p.h * (0.75 + 0.25 * g), t, col);
  }
  // the river
  const wFn = (u) => lerp(5, 70, Math.pow(u, 1.2));
  waterRibbon(c, DESC_PATH, 0, hu, wFn, t, { flow: 0.35, streaks: 34, streakLen: 0.025, glowW: 90, glowA: 0.15 });
  // waterfall foam at turns
  for (let k = 1; k < 10; k++) {
    const u = k / 10;
    if (u > hu) break;
    const [x, y] = pathAt(DESC_PATH, u);
    glowDot(c, x, y, 50, [230, 250, 255], 0.35 + 0.15 * Math.sin(t * 6 + k));
  }
  // river head foam & spray
  const [hx, hy2] = pathAt(DESC_PATH, hu);
  glowDot(c, hx, hy2, 110, [220, 248, 255], 0.75);
  const sr = prng(17);
  for (let i = 0; i < 40; i++) {
    const a = sr() * Math.PI * 2, s = frac(t * 1.6 + sr());
    glowDot(c, hx + Math.cos(a) * s * 90, hy2 + Math.sin(a) * s * 50 - s * 20, 6, [230, 250, 255], (1 - s) * 0.8);
  }
  // flowers bloom along banks in the plains
  for (const f of FLOWERS) {
    if (f.u > hu) continue;
    const [x, y, a] = pathAt(DESC_PATH, f.u);
    const since = lt - (0.3 + 8.3 * f.u) - 0.4;
    const b = easeOut(since / 0.8);
    if (b <= 0) continue;
    const px = x + Math.cos(a + Math.PI / 2) * f.off * f.side, py = y + Math.sin(a + Math.PI / 2) * f.off * f.side;
    c.save();
    c.translate(px, py);
    c.scale(b, b);
    c.fillStyle = "#3E7A3A";
    c.fillRect(-1.5, 0, 3, f.s * 2.2);
    c.fillStyle = rgba(f.col);
    for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(Math.cos(k * 1.256) * f.s * 0.6, Math.sin(k * 1.256) * f.s * 0.6, f.s * 0.55, f.s * 0.32, k * 1.256, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = "#FFE27A"; c.beginPath(); c.arc(0, 0, f.s * 0.3, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  c.restore();
  // birds in dawn sky (screen space)
  if (lt > 4) {
    c.save();
    c.strokeStyle = "rgba(40,30,50,0.7)"; c.lineWidth = 4; c.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const k = lt - 4 - i * 0.12;
      const bx = -120 + k * 230 + i * 40, by = 420 + Math.abs(i - 3) * 34 + Math.sin(t * 1.3 + i) * 12;
      const f = Math.sin(t * 9 + i) * 13;
      c.beginPath(); c.moveTo(bx - 22, by + f * 0.45); c.quadraticCurveTo(bx - 9, by - 11 - f, bx, by); c.quadraticCurveTo(bx + 9, by - 11 - f, bx + 22, by + f * 0.45); c.stroke();
    }
    c.restore();
  }
  // warm dawn wash
  c.fillStyle = `rgba(255,170,90,${(0.1 * dawn).toFixed(3)})`;
  c.fillRect(0, 0, W, H);
  title(c, "धरती की ओर", 470, win(lt, 1.0, 4.4, 0.7, 0.6), { size: 112, scaleIn: true });
}

// ---------------------------------------------------------------- S6 moksha 38..48
const MOKSHA_PATH = catmull([[560, HORIZON + 4], [600, 1200], [500, 1290], [640, 1420], [420, 1580], [560, 1760], [520, 2050]], 16);
const MOUNDS = [[230, 1500, 260, 110], [820, 1470, 240, 100], [380, 1330, 170, 66]];
function shotMoksha(c, lt, t) {
  const sunUp = easeOut(ramp(lt, 0, 7));
  const z = lerp(1.08, 1.0, easeOut(lt / 6));
  c.save();
  c.translate(540, 1200);
  c.scale(z, z);
  c.translate(-540, -1200);
  c.fillStyle = vGrad(c, -100, HORIZON + 20, [[0, rgba(mix([30, 34, 80], [70, 110, 190], sunUp))], [0.65, rgba(mix([150, 80, 110], [250, 170, 120], sunUp))], [1, rgba(mix([240, 140, 90], [255, 214, 150], sunUp))]]);
  c.fillRect(-200, -200, W + 400, HORIZON + 260);
  // rising sun behind distant Kailash
  drawSunOrAura(c, 540, lerp(HORIZON + 40, HORIZON - 160, sunUp), 520, 0.9, 0.05 * sunUp, 18, t, [255, 248, 220], [255, 200, 110], [250, 140, 80]);
  kailash(c, 560, HORIZON + 10, 0.42, 0.8);
  ridge(c, 61, HORIZON + 14, 110, 0.006, "rgba(110,90,120,0.9)", "rgba(255,230,200,0.2)");
  // land: green fertile plain
  c.fillStyle = vGrad(c, HORIZON, H, [[0, "#6E8E52"], [0.5, "#4E7A3E"], [1, "#2E4C26"]]);
  c.fillRect(-200, HORIZON, W + 400, H - HORIZON + 200);
  // fields texture
  c.strokeStyle = "rgba(30,60,20,0.25)"; c.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const y = HORIZON + Math.pow(i / 18, 1.8) * 780;
    c.beginPath(); c.moveTo(-200, y); c.lineTo(W + 200, y); c.stroke();
  }
  // river toward camera
  const wFn = (u) => lerp(4, 150, Math.pow(u, 1.5));
  waterRibbon(c, MOKSHA_PATH, 0, 1, wFn, t, { flow: 0.28, streaks: 40, streakLen: 0.03, glowW: 120, glowA: 0.12, c0: "#E9FCFF", c1: "#3A9BDC", streakW: 4 });
  // lotuses on river
  const lr = prng(33);
  for (let i = 0; i < 9; i++) {
    const u = 0.35 + lr() * 0.6;
    const [x, y, a] = pathAt(MOKSHA_PATH, u);
    const off = (lr() - 0.5) * wFn(u) * 1.2;
    const px = x + Math.cos(a + Math.PI / 2) * off, py = y + Math.sin(a + Math.PI / 2) * off;
    const s = (6 + u * 18) * easeOut(ramp(lt, 0.5 + i * 0.25, 1.5 + i * 0.25));
    if (s < 0.5) continue;
    c.fillStyle = "#3F8A4A"; c.beginPath(); c.ellipse(px, py + s * 0.4, s * 1.8, s * 0.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#F7A6C4";
    for (let k = -2; k <= 2; k++) { c.beginPath(); c.ellipse(px + k * s * 0.38, py - s * 0.2, s * 0.35, s * 0.9, k * 0.35, 0, Math.PI * 2); c.fill(); }
  }
  // ash mounds glow as Ganga touches them
  MOUNDS.forEach(([x, y, w, h], i) => {
    const g = smooth(ramp(lt, 0.8 + i * 0.35, 2.2 + i * 0.35));
    const fade = 1 - smooth(ramp(lt, 5.5, 8));
    // water lapping toward mound
    c.save();
    c.globalAlpha = smooth(ramp(lt, 0.2 + i * 0.3, 1.2 + i * 0.3)) * 0.8;
    const [rx, ry] = pathAt(MOKSHA_PATH, (y - HORIZON) / 900);
    c.strokeStyle = "rgba(140,210,255,0.8)"; c.lineWidth = 14; c.lineCap = "round";
    c.beginPath(); c.moveTo(rx, ry); c.quadraticCurveTo((rx + x) / 2, y + 30, x, y - 10); c.stroke();
    c.restore();
    c.save(); c.globalAlpha = fade; ashMound(c, x, y, w, h, g, t); c.restore();
  });
  // souls ascending
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const s of SOULS) {
    const [mx, my, mw, mh] = MOUNDS[s.mound];
    const start = 2.0 + s.mound * 0.35 + s.t0;
    const k = lt - start;
    if (k <= 0) continue;
    const y = my - mh * 0.5 - k * s.v - k * k * 18;
    const x = mx + s.ox * (1 - Math.exp(-k)) + Math.sin(k * 2.2 + s.ph) * s.sw;
    if (y < -60) continue;
    const a = clamp01(k / 0.5) * clamp01((y + 60) / 400);
    glowDot(c, x, y, s.s * 3.6, [255, 214, 120], 0.38 * a * (1 - 0.6 * win(y, 380, 800, 120, 120)));
    c.fillStyle = rgba([255, 248, 220], a);
    c.beginPath(); c.arc(x, y, s.s * 0.6, 0, Math.PI * 2); c.fill();
    // trail
    c.strokeStyle = `rgba(255,210,120,${(0.22 * a).toFixed(3)})`;
    c.lineWidth = s.s * 0.6;
    c.beginPath(); c.moveTo(x, y);
    c.lineTo(mx + s.ox * (1 - Math.exp(-(k - 0.25))) + Math.sin((k - 0.25) * 2.2 + s.ph) * s.sw, y + s.v * 0.25 + 10);
    c.stroke();
  }
  c.restore();
  // Bhagiratha, bowing then joyful
  const bpose = lt < 6.2 ? "namaskar" : "bless";
  // joyful arms: a gentle lift and sway once they open
  const jo = smooth(ramp(lt, 6.8, 7.6));
  const jw = [Math.sin(t * 2.4) * 7 * jo, (Math.sin(t * 3.1) * 6 - 10) * jo];
  const jw2 = [Math.sin(t * 2.4 + 1.3) * 7 * jo, (Math.sin(t * 3.1 + 1.1) * 6 - 10) * jo];
  drawBhagiratha(c, { x: 760, y: 1700, scale: 0.9, t, ...acting([[0, 0, "namaskar"], [3.4, 4.3, "heart"], [5.9, 6.8, "open"]], lt), handOff: { L: jw, R: jw2 }, expr: "meditate", expr2: lt < 4 ? "compassion" : "joy", exprK: lt < 4 ? ramp(lt, 1.4, 2.2) : 1, gaze: lt > 2 ? [-0.6, -0.9] : [0, 0], headTilt: lt > 2 ? -0.06 : 0, dir: -1 });
  glowDot(c, 760, 1350, 300, [255, 210, 130], 0.12 + 0.1 * sunUp);
  // floating motes
  for (const m of MOTES) {
    const y = ((m.y - t * m.v) % H + H) % H;
    const x = m.x + Math.sin(t * 0.7 + m.ph) * 20;
    glowDot(c, x, y, m.s * 4, [255, 230, 170], 0.25);
  }
  c.restore();
  title(c, "गंगावतरण", 560, win(lt, 3.6, 10.5, 1.0, 1.4), { size: 170, scaleIn: true });
  subtitle(c, "जब स्वर्ग धरती पर उतरा", 710, win(lt, 4.6, 10.5, 0.9, 1.4), 54);
}

// ---------------------------------------------------------------- timeline
const SHOTS = [
  { s0: 0.0, s1: 5.0, fn: shotCosmos },
  { s0: 5.0, s1: 12.5, fn: shotTapasya },
  { s0: 12.5, s1: 17.5, fn: shotStorm },
  { s0: 17.5, s1: 28.0, fn: shotShiva },
  { s0: 28.0, s1: 38.0, fn: shotDescent },
  { s0: 38.0, s1: 48.0, fn: shotMoksha },
];
// transitions: [time, kind, dur]
const XF = { 1: ["flash", 0.5], 2: ["cut", 0], 3: ["flash", 0.4], 4: ["dissolve", 1.2], 5: ["dissolve", 1.4] };

const GRAIN = (() => {
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 128;
  const g = cv.getContext("2d"); const img = g.createImageData(128, 128); const r = prng(8817);
  for (let i = 0; i < img.data.length; i += 4) { const v = (r() * 255) | 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); return cv;
})();

// ---------------------------------------------------------------- post: grade, bloom, zoom-blur
const mkCanvas = (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; };
const BLOOM_A = mkCanvas(270, 480), BLOOM_B = mkCanvas(270, 480), SNAP = mkCanvas(W, H);
// per shot: highlight tint (top), shadow tint (bottom), bloom strength
const GRADE = [
  [[150, 110, 255], [0, 40, 90], 0.55],
  [[255, 168, 92], [80, 34, 70], 0.45],
  [[110, 160, 255], [8, 18, 64], 0.6],
  [[150, 200, 255], [34, 22, 90], 0.6],
  [[170, 210, 255], [30, 60, 100], 0.5],
  [[255, 205, 140], [30, 86, 90], 0.38],
];
function bloomPass(strength) {
  const a = BLOOM_A.getContext("2d");
  a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = "source-over"; a.globalAlpha = 1;
  a.filter = "brightness(0.92) contrast(2.6) saturate(1.25)";
  a.drawImage(canvas, 0, 0, 270, 480);
  a.filter = "none";
  const b = BLOOM_B.getContext("2d");
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over";
  b.clearRect(0, 0, 270, 480);
  b.filter = "blur(4px)"; b.drawImage(BLOOM_A, 0, 0);
  b.filter = "blur(14px)"; b.globalAlpha = 0.8; b.drawImage(BLOOM_A, 0, 0);
  b.filter = "none"; b.globalAlpha = 1;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = strength;
  ctx.drawImage(BLOOM_B, 0, 0, W, H);
  ctx.restore();
}
function gradePass(g) {
  const [hi, lo] = g;
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, `rgba(${hi[0]},${hi[1]},${hi[2]},0.38)`);
  gr.addColorStop(0.55, "rgba(128,128,128,0)");
  gr.addColorStop(1, `rgba(${lo[0]},${lo[1]},${lo[2]},0.5)`);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
// radial zoom blur: stacked, slightly enlarged copies of the frame
function zoomBlur(amount) {
  if (amount < 0.02) return;
  const s = SNAP.getContext("2d");
  s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = "copy"; s.drawImage(canvas, 0, 0); s.globalCompositeOperation = "source-over";
  ctx.save();
  for (let i = 1; i <= 6; i++) {
    const z = 1 + amount * 0.035 * i;
    ctx.globalAlpha = 0.22 * amount;
    ctx.setTransform(z, 0, 0, z, 540 * (1 - z), 960 * (1 - z));
    ctx.drawImage(SNAP, 0, 0);
  }
  ctx.restore();
}

function drawShot(c, i, t) {
  const sh = SHOTS[i];
  c.save();
  sh.fn(c, Math.max(0, t - sh.s0), t);
  c.restore();
}

export function renderAt(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  let idx = SHOTS.findIndex((s) => t >= s.s0 && t < s.s1);
  if (idx < 0) idx = SHOTS.length - 1;
  drawShot(ctx, idx, t);
  // dissolve from previous shot at the start of this shot
  const xf = XF[idx];
  const lt = t - SHOTS[idx].s0;
  if (xf && xf[0] === "dissolve" && lt < xf[1]) {
    const b = blend.getContext("2d");
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, W, H);
    drawShot(b, idx - 1, t);
    ctx.save();
    ctx.globalAlpha = 1 - smooth(lt / xf[1]);
    ctx.drawImage(blend, 0, 0);
    ctx.restore();
  }
  // flash transitions centred on the cut
  for (const [k, v] of Object.entries(XF)) {
    if (v[0] !== "flash") continue;
    const cut = SHOTS[k].s0;
    const d = Math.abs(t - cut);
    if (d < v[1]) {
      ctx.fillStyle = `rgba(255,250,240,${(Math.pow(1 - d / v[1], 2) * 0.95).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
  // post: zoom blur around flash cuts, colour grade, bloom
  for (const [k, v] of Object.entries(XF)) {
    if (v[0] !== "flash") continue;
    const d = Math.abs(t - SHOTS[k].s0);
    if (d < v[1] * 0.9) zoomBlur(Math.pow(1 - d / (v[1] * 0.9), 1.5));
  }
  const G = GRADE[idx];
  gradePass(G);
  bloomPass(G[2]);
  // post: vignette, grain, fade in/out
  const vg = ctx.createRadialGradient(540, 960, 520, 540, 960, 1180);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(4,4,12,0.55)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  const step = Math.floor(t * 6);
  ctx.save();
  ctx.globalAlpha = 0.03;
  ctx.translate(-((step * 37) % 128), -((step * 53) % 128));
  ctx.fillStyle = ctx.createPattern(GRAIN, "repeat");
  ctx.fillRect(0, 0, W + 256, H + 256);
  ctx.restore();
  const fade = Math.max(1 - ramp(t, 0, 0.6), ramp(t, DURATION - 1.5, DURATION - 0.1));
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade.toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
}

mountDeterministicRuntime({ compositionId: "main", duration: DURATION, renderWorld: renderAt });
if (document.fonts) {
  Promise.all(['400 120px "Rozha One"', '400 50px "Tiro Devanagari Hindi"'].map((f) => document.fonts.load(f, "गंगा"))).then(() => window.renderWorld && window.renderWorld(0));
}
