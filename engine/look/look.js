/**
 * The house look, Bommalata: painted, jointed puppets on a lamp-lit night stage. Opaque mineral
 * colour with one ink line round every piece, brass rivets at the joints, rich gold ornament;
 * a charcoal-indigo night with a warm amber glow rising from the horizon behind faceted
 * mountains; backgroundless word-synced Hindi captions.
 *
 * Everything is flat vector in Canvas2D: no textures, no images. Shared drawing helpers
 * (palette, ink line, pieces, beads) live here so the figures, the set and a film's own scene
 * code draw in one hand.
 */
import { W, H, clamp01, lerp, smoother, easeOut, prng, mkCanvas, devaDigits } from "../core.js";
import { registerText } from "../film.js";

/** The palette: mineral and lacquer colours. A blocking may name any of these instead of [r, g, b]. */
export const PAL = {
  night: [20, 23, 34], ink: [44, 35, 30], ivory: [239, 227, 198], cream: [246, 236, 210],
  gold: [224, 172, 64], amber: [230, 168, 69], saffron: [217, 146, 43], turmeric: [226, 170, 60],
  vermilion: [200, 66, 43], lac: [168, 44, 36], maroon: [122, 34, 30], rose: [206, 96, 88], terracotta: [168, 80, 52],
  emerald: [46, 139, 103], leaf: [58, 104, 62], green: [62, 128, 74], teal: [36, 104, 110],
  indigo: [44, 52, 96], blue: [62, 84, 120], slate: [126, 152, 173], sea: [52, 96, 112], foam: [226, 222, 196],
  ochre: [200, 157, 92], umber: [104, 74, 52], earth: [86, 66, 50], ash: [150, 140, 128], soot: [52, 46, 44],
  white: [244, 238, 222], black: [28, 24, 22],
  skin: [218, 160, 74], wheat: [222, 168, 96], dusk: [200, 140, 80], brown: [150, 96, 58], dark: [96, 64, 44],
};
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
export const shade = (c, k = 0.78) => c.map((v) => v * k);
export const tint = (c, k = 0.25) => c.map((v) => lerp(v, 255, k));
/** A colour by name ("vermilion") or an [r, g, b]; anything else passes through. */
export const colour = (v) => (typeof v === "string" && PAL[v] ? PAL[v] : v);

/** The ink line, in screen pixels: thin in a wide shot, a little bolder close up. px scales it. */
export function inkW(c, px = 1) {
  const m = c.getTransform(), k = Math.hypot(m.a, m.b) || 1;
  const target = Math.min(6.2, Math.max(2.0, 2.2 + 1.8 * Math.log2(Math.max(1, k / 0.4)))) * px;
  return target / k;
}
/** The line's colour: a warm umber, softer than black; round a painted piece it takes a little
 *  of the piece's own colour, so the edge reads without cutting. */
export const LINE = [58, 44, 37];
export const lineFor = (fill) => (fill ? mix(LINE, shade(fill, 0.42), 0.42) : LINE);
/** Trace a closed polygon, or a smooth closed curve through points. */
export function trace(c, pts, smooth = true) {
  c.beginPath();
  if (!smooth || pts.length < 3) { pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); return; }
  const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mid(pts[n - 1], pts[0]);
  c.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = mid(p, pts[(i + 1) % n]); c.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
  c.closePath();
}
/** A flat painted piece with its ink line. o: { smooth (true), line (x ink width), noLine } */
export function shape(c, pts, fill, o = {}) {
  trace(c, pts, o.smooth ?? true);
  c.fillStyle = Array.isArray(fill) ? css(fill) : fill; c.fill();
  if (!o.noLine) ink(c, o.line ?? 1, Array.isArray(fill) ? fill : null);
}
/** Stroke the current path in ink. */
export function ink(c, px = 1, fill = null) { c.lineJoin = "round"; c.lineCap = "round"; c.lineWidth = inkW(c, px); c.strokeStyle = css(lineFor(fill), 0.9); c.stroke(); }
/** An open line through points. o: { w (x ink width, 0.7), color, a } */
export function line(c, pts, o = {}) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = inkW(c, o.w ?? 0.7); c.strokeStyle = css(o.color ?? LINE, o.a ?? (o.color ? 1 : 0.9)); c.stroke();
}
export function dot(c, x, y, r, fill, o = {}) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = css(fill, o.a ?? 1); c.fill();
  if (o.line) ink(c, o.line);
}
/** A row of dots along a polyline (gold beads, painted borders). */
export function beads(c, pts, gap, r, fill, o = {}) {
  let carry = gap / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], d = Math.hypot(x1 - x0, y1 - y0);
    for (let s = carry; s < d; s += gap) { const k = s / d; dot(c, lerp(x0, x1, k), lerp(y0, y1, k), r, fill, o); }
    carry = (carry - d) % gap; if (carry < 0) carry += gap;
  }
}
/** A four-point sparkle (stars, the glint of gold). */
export function sparkle(c, x, y, r, fill, a = 1) {
  c.save(); c.translate(x, y); c.beginPath();
  for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.16 : r; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  c.closePath(); c.fillStyle = css(fill, a); c.fill(); c.restore();
}

/** The lamp's breath: slow swell and small licks. */
export function flicker(t, amt = 1) {
  const s = Math.sin, v = 0.5 * s(t * 1.3 + 0.4) + 0.3 * s(t * 3.7 + 1.9) + 0.2 * s(t * 9.1 + 0.3) * s(t * 2.3);
  return 1 - amt * (0.04 + 0.04 * v);
}

const GRAIN = (() => {
  if (typeof document === "undefined") return null;
  const cv = mkCanvas(256, 256), g = cv.getContext("2d"), r = prng(9031);
  g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 100 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 14},${0.12 + r() * 0.1})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  return cv;
})();
const STARS = (() => { const r = prng(77), out = []; for (let i = 0; i < 34; i++) out.push([r() * W, 40 + r() * H * 0.42, 1.2 + r() * 2.2, r() * 6.28, r() < 0.3]); return out; })();

/**
 * The sky: charcoal-indigo at the top, a warm amber dome rising from the horizon behind the
 * hills where the lamp is, gold stars. Day (warm) lifts the sky toward a dusky blue and puts
 * the stars out; dim (the lamp going down) darkens it and brings the stars up.
 * o: { lamp: [x] screen px, horizon (screen y), reach, dim, warm }.
 */
export function stageSky(c, t, o = {}) {
  const lx = (o.lamp ?? [540])[0], hy = o.horizon ?? 1250, dim = o.dim ?? 0, warm = o.warm ?? 0, f = flicker(t, 0.6);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const top = mix([18, 21, 32], [40, 52, 82], warm * 0.6), low = mix([34, 38, 50], [86, 82, 84], warm * 0.5);
  const g = c.createLinearGradient(0, 0, 0, Math.max(200, hy));
  g.addColorStop(0, css(shade(top, 1 - dim * 0.3))); g.addColorStop(1, css(shade(low, 1 - dim * 0.35)));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const reach = (o.reach ?? 900) * f, a0 = (0.95 - dim * 0.55) * (0.9 + warm * 0.3);
  const hg = c.createRadialGradient(lx, hy, 0, lx, hy, reach);
  hg.addColorStop(0, css([222, 176, 100], a0)); hg.addColorStop(0.28, css([180, 140, 84], a0 * 0.75)); hg.addColorStop(0.6, css([104, 88, 66], a0 * 0.4)); hg.addColorStop(1, css([60, 56, 60], 0));
  c.fillStyle = hg; c.fillRect(0, 0, W, H);
  const sa = clamp01(0.75 + dim * 0.5 - warm * 0.9);
  if (sa > 0.02) for (const [x, y, r, ph, big] of STARS) {
    const tw = 0.7 + 0.3 * Math.sin(t * 1.3 + ph), fade = clamp01((hy - 260 - y) / 300), a = sa * tw * 0.9 * fade;
    if (a <= 0.01) continue;
    if (big) sparkle(c, x, y, r * 3.6, PAL.gold, a);
    else { c.fillStyle = css(PAL.gold, a); c.beginPath(); c.arc(x, y, r * 0.8, 0, 7); c.fill(); }
  }
  c.restore();
}

// ----------------------------------------------------------------- lettering
/** A dark plaque ruled in gold with vermilion diamonds at its ends, the words in cream. */
export function plate(c, text, y, a, o = {}) {
  if (a <= 0.01) return;
  text = devaDigits(text);
  const font = o.font ?? "Tiro Devanagari Hindi";
  let size = o.size ?? 60;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `${o.weight ?? 400} ${size}px "${font}"`;
  let tw = c.measureText(text).width;
  const room = (o.maxWidth ?? 860) - size * 1.5;
  if (tw > room) { size = Math.max(size * 0.8, size * (room / tw)); c.font = `${o.weight ?? 400} ${size}px "${font}"`; tw = c.measureText(text).width; }
  const w = Math.min(o.maxWidth ?? 860, Math.max(o.width ?? 0, tw + size * 1.5)), h = size * 1.6;
  const e = o.held ? 1 : easeOut(clamp01(a * 1.4)), x0 = 540 - w / 2, y0 = y - h / 2 + (1 - e) * 24;
  c.globalAlpha = clamp01(a * 1.6);
  const r = h * 0.22;
  const box = (k) => { c.beginPath(); c.roundRect(x0 - k, y0 - k, w + 2 * k, h + 2 * k, r + k); };
  box(0); c.fillStyle = css(o.bg ?? [24, 20, 30], 0.9); c.fill();
  box(0); c.lineWidth = 4; c.strokeStyle = css(PAL.gold); c.stroke();
  box(-9); c.lineWidth = 1.6; c.strokeStyle = css(PAL.gold, 0.7); c.stroke();
  for (const [x, yy] of [[x0, y0 + h / 2], [x0 + w, y0 + h / 2]]) { c.save(); c.translate(x, yy); c.rotate(Math.PI / 4); c.fillStyle = css(PAL.vermilion); c.fillRect(-9, -9, 18, 18); c.lineWidth = 3; c.strokeStyle = css(PAL.gold); c.strokeRect(-9, -9, 18, 18); c.restore(); }
  c.fillStyle = css(o.color ?? PAL.cream); c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, 540, y0 + h / 2 + size * 0.05);
  c.restore();
  if (a > 0.5) registerText(o.id ?? text, [x0 - 12, y0, x0 + w + 12, y0 + h], text, o.kind ?? "caption");
}
const CAPTION_ACTIVE = [255, 222, 48];
const CAPTION_SPOKEN = [255, 254, 248];
const CAPTION_PENDING = [235, 229, 216];

function stripSpeakerPrefix(raw) {
  const s = String(raw || "").trim();
  const colon = s.indexOf(":");
  if (colon > 0 && colon < 28 && !/[।!?]/.test(s.slice(0, colon))) return s.slice(colon + 1).trim();
  return s;
}

function measureCaptionLine(c, segs, fontFam, baseWeight, px) {
  c.textBaseline = "alphabetic";
  let w = 0, maxA = 0, maxD = 0;
  const widths = segs.map((s) => {
    c.font = `${s.active ? Math.min(900, baseWeight + 100) : baseWeight} ${px}px "${fontFam}"`;
    const m = c.measureText(s.text);
    maxA = Math.max(maxA, m.actualBoundingBoxAscent || 0);
    maxD = Math.max(maxD, m.actualBoundingBoxDescent || 0);
    w += m.width;
    return m.width;
  });
  return { w, widths, ascent: maxA, descent: maxD };
}

/** A timeline text: the title in Rozha One high on the screen; everything else is backgroundless word-sync. */
export function caption(c, x, a, t = null) {
  if (x.kind === "title") {
    plate(c, x.text, 420, a, { id: x.id, size: 112, font: "Rozha One", kind: "title", color: PAL.amber });
    return;
  }
  if (a <= 0.01) return;

  const fontFam = "Noto Sans Devanagari";
  const baseWeight = 700;
  const maxLineW = 760;
  const yBottom = 1506;
  const lineGap = 15;
  const alignCenterX = W / 2;

  let rawLines;
  if (Array.isArray(x.lines) && x.lines.length) {
    rawLines = x.lines.map((ln) => devaDigits(String(ln).trim())).filter(Boolean);
  } else {
    const clean = devaDigits(stripSpeakerPrefix(x.text));
    rawLines = clean.split("\n").map((s) => s.trim()).filter(Boolean);
    if (rawLines.length === 1 && rawLines[0].length > 22 && rawLines[0].includes(" ")) {
      const ws = rawLines[0].split(/\s+/);
      let best = [rawLines[0]], bestDiff = 1e9;
      for (let i = 1; i < ws.length; i++) {
        const l0 = ws.slice(0, i).join(" "), l1 = ws.slice(i).join(" ");
        const d = Math.abs(l0.length - l1.length);
        if (d < bestDiff) { bestDiff = d; best = [l0, l1]; }
      }
      rawLines = best;
    }
  }
  if (!rawLines.length) return;

  const wordsMeta = Array.isArray(x.words) ? x.words : [];
  let wi = 0;
  const segsLines = rawLines.map((line) => {
    const segs = [];
    const tokens = line.split(/\s+/);
    tokens.forEach((tok, ti) => {
      const wm = wordsMeta[wi++];
      let col = CAPTION_SPOKEN;
      let active = false;
      if (wm && t !== null) {
        const [, w0, w1] = wm;
        if (t >= w0 - 0.04 && t <= w1 + 0.06) {
          col = CAPTION_ACTIVE;
          active = true;
        } else if (t < w0 - 0.04) {
          col = CAPTION_PENDING;
        }
      }
      segs.push({ text: tok + (ti < tokens.length - 1 ? " " : ""), col, active });
    });
    return segs;
  });

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = clamp01(a);

  let usePx = 54;
  let metrics = segsLines.map((ls) => measureCaptionLine(c, ls, fontFam, baseWeight, usePx));
  let maxW = Math.max(...metrics.map((m) => m.w));
  if (maxW > maxLineW) {
    usePx = Math.max(46, Math.round(54 * (maxLineW / maxW)));
    metrics = segsLines.map((ls) => measureCaptionLine(c, ls, fontFam, baseWeight, usePx));
    maxW = Math.max(...metrics.map((m) => m.w));
  }

  c.font = `${baseWeight} ${usePx}px "${fontFam}"`;
  const refM = c.measureText("कीमृदु");
  const fixedA = Math.max(refM.actualBoundingBoxAscent || usePx * 0.72, ...metrics.map((m) => m.ascent));
  const fixedD = Math.max(refM.actualBoundingBoxDescent || usePx * 0.24, ...metrics.map((m) => m.descent));
  const rowH = fixedA + fixedD;
  const totalInkH = rowH * segsLines.length + lineGap * (segsLines.length - 1);
  const topInkY = yBottom - totalInkH;

  const draws = [];
  metrics.forEach((m, li) => {
    const baseY = topInkY + li * (rowH + lineGap) + fixedA;
    let curX = alignCenterX - m.w / 2;
    segsLines[li].forEach((s, si) => {
      draws.push({ text: s.text, col: s.col, active: s.active, x: curX, y: baseY });
      curX += m.widths[si];
    });
  });

  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  c.miterLimit = 2;

  for (const d of draws) {
    c.font = `${d.active ? Math.min(900, baseWeight + 100) : baseWeight} ${usePx}px "${fontFam}"`;
    c.save();
    c.shadowColor = "rgba(6, 6, 10, 0.90)";
    c.shadowBlur = 18;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 4;
    c.lineWidth = 13.5;
    c.strokeStyle = css(PAL.ink, 0.96);
    c.strokeText(d.text, d.x, d.y);
    c.restore();
  }
  for (const d of draws) {
    c.font = `${d.active ? Math.min(900, baseWeight + 100) : baseWeight} ${usePx}px "${fontFam}"`;
    c.lineWidth = 9.6;
    c.strokeStyle = css(PAL.ink, 1);
    c.strokeText(d.text, d.x, d.y);
    c.fillStyle = css(d.col);
    c.fillText(d.text, d.x, d.y);
  }
  c.restore();

  const box = [
    Math.round(alignCenterX - maxW / 2 - 8),
    Math.round(topInkY - 8),
    Math.round(alignCenterX + maxW / 2 + 8),
    Math.round(yBottom + 8),
  ];
  if (a > 0.5) registerText(x.id ?? rawLines.join(" "), box, x.text ?? rawLines.join(" "), x.kind ?? "caption");
}

// ----------------------------------------------------------------- cuts and finish
/** The lamp is cupped: down through dark and up on the new scene. */
function lampCut(ctx, k, drawPrev, drawCur) {
  if (k < 0.5) drawPrev(ctx); else drawCur(ctx);
  const d = 1 - Math.abs(k - 0.5) * 2;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = css([12, 10, 16], smoother(d)); ctx.fillRect(0, 0, W, H); ctx.restore();
}
/** A painted curtain sweeps across the stage with the new scene behind it. */
function curtainCut(ctx, k, drawPrev, drawCur, t, { blend }) {
  drawPrev(ctx);
  const b = blend.getContext("2d"); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, H); drawCur(b);
  const e = smoother(k), x = W * (1 - e);
  ctx.save(); ctx.beginPath(); ctx.rect(x, 0, W - x + 1, H); ctx.clip(); ctx.drawImage(blend, 0, 0); ctx.restore();
  ctx.save(); ctx.fillStyle = css(PAL.maroon); ctx.fillRect(x - 70, 0, 70, H);
  ctx.fillStyle = css(PAL.gold); ctx.fillRect(x - 70, 0, 8, H); ctx.fillRect(x - 8, 0, 8, H);
  for (let y = 30; y < H; y += 60) { ctx.beginPath(); ctx.arc(x - 35, y, 8, 0, 7); ctx.fill(); }
  ctx.restore();
}

export const look = {
  name: "bommalata",
  grade: { hi: [255, 220, 160], lo: [16, 18, 30], bloom: 0.14, hiA: 0.08, loA: 0.22 },
  transitions: { lamp: lampCut, curtain: curtainCut },
  finish(ctx, t, info) {
    info.gradePass(info.grade);
    info.bloom(info.grade.bloom);
    info.tone({ contrast: 0.99, saturate: 0.82 });
    info.vignette(0.42, [10, 10, 18]);
    info.grain(0.016);
    if (GRAIN) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = 0.1; ctx.fillStyle = ctx.createPattern(GRAIN, "repeat"); ctx.fillRect(0, 0, W, H); ctx.restore(); }
  },
};
export default look;
