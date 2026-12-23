/**
 * The channel's thumbnail: one clean frame of the film (no captions) turned into a Hinglish
 * upper-sky hero lockup (a gold eyebrow pill, a heavy Poppins headline, a dark kicker pill, the
 * hero framed below them with a warm rim halo):
 *   composePoster(src, spec, style, subjects) -> { canvas, report }
 *
 * spec: { w?, h? (the film's size), headline, eyebrow?, kicker?, place?: "auto"|"top"|"bottom",
 *         zoom?, focus?: [x, y] } in source film pixels.
 * style: the lockup's tokens (POSTER below).
 * subjects: the figures on screen in that frame (stage/puppet.mjs: boxes, heads, key, alpha).
 */
import { createCanvas } from '@napi-rs/canvas';
import { FORMAT } from '../core/format.mjs';

/** The lockup's look: Poppins 900, white with a gold line, a gold eyebrow pill, a navy kicker. */
export const POSTER = {
  fontFam: 'Poppins',
  weight: 900,
  px: 112,
  lineGap: 20,
  gap: 28,
  eyebrowY: 294,
  fill: [255, 255, 255],
  gold: [252, 206, 84],
  stroke: [12, 10, 14],
  kicker: [246, 246, 252],
  eyebrowFill: [252, 206, 84],
  eyebrowText: [18, 16, 20],
  kickerFill: [12, 16, 30, 0.92],
  kickerBorder: [120, 178, 220],
  haloCol: [255, 198, 92],
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function lum([r, g, b]) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** WCAG contrast ratio between two RGB triples. */
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function sampleBg(c, box, W, H) {
  const ix = Math.max(0, box[0] | 0), iy = Math.max(0, box[1] | 0);
  const iw = Math.max(1, Math.min(W, box[2] | 0) - ix);
  const ih = Math.max(1, Math.min(H, box[3] | 0) - iy);
  const px4 = c.getImageData(ix, iy, iw, ih).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < px4.length; i += 16) {
    r += px4[i]; g += px4[i + 1]; b += px4[i + 2]; n++;
  }
  return n ? [r / n, g / n, b / n] : [16, 20, 32];
}

function measureTracked(c, text, tracking = 0) {
  const chars = [...text];
  let w = 0, maxA = 0, maxD = 0;
  for (let i = 0; i < chars.length; i++) {
    const m = c.measureText(chars[i]);
    w += m.width + (i < chars.length - 1 ? tracking : 0);
    maxA = Math.max(maxA, m.actualBoundingBoxAscent || 0);
    maxD = Math.max(maxD, m.actualBoundingBoxDescent || 0);
  }
  const fullM = c.measureText(text);
  return {
    w,
    ascent: Math.max(maxA, fullM.actualBoundingBoxAscent || 0),
    descent: Math.max(maxD, fullM.actualBoundingBoxDescent || 0),
  };
}

function drawTracked(c, text, xCenter, baselineY, tracking = 0) {
  const m = measureTracked(c, text, tracking);
  let x = xCenter - m.w / 2;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  for (const ch of [...text]) {
    c.fillText(ch, x, baselineY);
    x += c.measureText(ch).width + tracking;
  }
  return m;
}

function layoutPill(c, text, fontFam, weight, basePx, tracking, padX, padY, maxW) {
  let px = basePx;
  c.font = `${weight} ${px}px "${fontFam}"`;
  let m = measureTracked(c, text, tracking);
  if (m.w + padX * 2 > maxW) {
    px = Math.max(20, Math.round(px * ((maxW - padX * 2) / Math.max(1, m.w))));
    c.font = `${weight} ${px}px "${fontFam}"`;
    m = measureTracked(c, text, tracking);
  }
  const capH = m.ascent + m.descent;
  return { text, font: `${weight} ${px}px "${fontFam}"`, tracking, padX, padY, m, pw: Math.round(m.w + padX * 2), ph: Math.round(capH + padY * 2) };
}

function drawPillCentered(c, info, xCenter, topY, { fill, textCol, borderCol = null, borderW = 2.4 }) {
  const { text, font, tracking, m, pw, ph } = info;
  const px0 = Math.round(xCenter - pw / 2);
  const pillMidY = topY + ph / 2;
  const baselineY = pillMidY + (m.ascent - m.descent) / 2;

  c.save();
  c.font = font;
  c.textBaseline = "alphabetic";
  c.shadowColor = "rgba(0,0,0,0.45)";
  c.shadowBlur = 14;
  c.shadowOffsetY = 4;
  c.beginPath();
  c.roundRect(px0, topY, pw, ph, ph / 2);
  c.fillStyle = Array.isArray(fill) ? css(fill, fill[3] ?? 1) : fill;
  c.fill();
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;

  if (borderCol) {
    c.lineWidth = borderW;
    c.strokeStyle = Array.isArray(borderCol) ? css(borderCol, borderCol[3] ?? 1) : borderCol;
    c.stroke();
  }
  c.fillStyle = css(textCol);
  drawTracked(c, text, px0 + pw / 2, baselineY, tracking);
  c.restore();
  return [px0, topY, px0 + pw, topY + ph];
}

function splitHeadlineLines(c, text, weight, px, fontFam, maxW) {
  const clean = String(text || "").trim().toUpperCase();
  if (!clean) return [""];
  if (clean.includes("\n")) return clean.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 2);

  const words = clean.split(/\s+/);
  if (words.length <= 1) return [clean];
  c.font = `${weight} ${px}px "${fontFam}"`;
  let best = null, bestDiff = 1e9;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const wa = c.measureText(a).width, wb = c.measureText(b).width;
    const over = Math.max(0, Math.max(wa, wb) - maxW) * 4;
    const score = Math.abs(wa - wb) + over;
    if (score < bestDiff) { bestDiff = score; best = [a, b]; }
  }
  return best || [clean];
}

function measureHeadlineBlock(c, rawText, style, maxW) {
  const fontFam = style.fontFam || "Poppins";
  const weight = style.weight || 900;
  const lineGap = style.lineGap ?? 20;
  let px = style.px ?? 112;
  const lines = splitHeadlineLines(c, rawText, weight, px, fontFam, maxW);
  const measureAll = (size) => {
    c.font = `${weight} ${size}px "${fontFam}"`;
    return lines.map((t) => {
      const m = c.measureText(t);
      return { t, w: m.width, a: m.actualBoundingBoxAscent || size * 0.72, d: m.actualBoundingBoxDescent || size * 0.16 };
    });
  };
  let ms = measureAll(px);
  let widest = Math.max(...ms.map((m) => m.w), 1);
  if (widest > maxW) {
    px = Math.max(64, Math.floor(px * (maxW / widest)));
    ms = measureAll(px);
    widest = Math.max(...ms.map((m) => m.w), 1);
  }
  const h = ms.reduce((acc, m) => acc + m.a + m.d, 0) + lineGap * Math.max(0, ms.length - 1);
  return { lines, ms, px, widest, h, fontFam, weight, lineGap };
}

/** Frame the hero cleanly and letter the three-tier Hinglish lockup in the upper sky. */
export function composePoster(src, spec, style, subjects = []) {
  const W = spec.w || FORMAT.size[0], H = spec.h || FORMAT.size[1];
  const SRC_W = src.width, SRC_H = src.height;
  const out = createCanvas(W, H);
  const c = out.getContext("2d", { willReadFrequently: true });

  const allKeys = subjects.filter((s) => s.key && (s.alpha ?? 1) > 0.5 && s.headC);
  // Ignore partial edge silhouettes (< 35% width or face outside source frame) when auto-framing the hero
  const onScreenKeys = allKeys.filter((s) => {
    const bw = Math.max(1, s.box[2] - s.box[0]);
    const visW = Math.max(0, Math.min(SRC_W, s.box[2]) - Math.max(0, s.box[0]));
    const hr = s.headR ?? 40;
    const faceOn = s.headC[0] >= hr && s.headC[0] <= SRC_W - hr && s.headC[1] >= hr && s.headC[1] <= SRC_H - hr;
    return visW / bw >= 0.45 && faceOn;
  });
  const keys = onScreenKeys.length ? onScreenKeys : allKeys;
  const fill = style.fill || [255, 255, 255];
  const gold = style.gold || [252, 206, 84];
  const stroke = style.stroke || [12, 10, 14];
  const gap = style.gap ?? 28;
  const fontFam = style.fontFam || "Poppins";
  const maxTextW = W * 0.74;

  // Measure lockup height up front so upper-sky framing preserves crown & feet cleanly
  const eyebrowText = (spec.eyebrow || "").trim().toUpperCase();
  const kickerText = (spec.kicker || "").trim().toUpperCase();
  const topPill = eyebrowText ? layoutPill(c, eyebrowText, fontFam, 800, 32, 2.8, 44, 16, maxTextW) : null;
  const hl = measureHeadlineBlock(c, spec.headline, style, maxTextW);
  const subPill = kickerText ? layoutPill(c, kickerText, fontFam, 700, 28, 2.0, 42, 15, maxTextW) : null;
  const lockupH = (topPill ? topPill.ph + gap : 0) + hl.h + (subPill ? gap + subPill.ph : 0);

  // Horizontal framing: gentle hero zoom when characters cluster tightly; preserve wide two-shots & vertical headroom
  let zoom = spec.zoom && spec.zoom > 1.001 ? spec.zoom : 1.0;
  if (zoom <= 1.001 && keys.length) {
    const minX = Math.min(...keys.map((s) => s.box[0]));
    const maxX = Math.max(...keys.map((s) => s.box[2]));
    const crownAll = Math.min(...keys.map((s) => Math.min(s.box[1], s.headC[1] - (s.headR ?? 40) * 1.45)));
    const feetAll = Math.max(...keys.map((s) => s.box[3]));
    const span = maxX - minX;
    const availH = H - ((style.eyebrowY ?? 294) + lockupH + 56) - 24;
    const maxVertZoom = feetAll > crownAll ? availH / (feetAll - crownAll) : 1.22;
    if (span < 680) zoom = clamp(Math.min((W * 0.84) / Math.max(520, span + 320), maxVertZoom), 1.0, 1.22);
  }
  const cw = SRC_W / zoom;
  const tallMain = [...keys].sort((a, b) => (b.box[3] - b.box[1]) - (a.box[3] - a.box[1]))[0];
  const focusX = spec.focus
    ? spec.focus[0]
    : keys.length === 1
    ? clamp((keys[0].box[0] + keys[0].box[2]) / 2, cw * 0.35, SRC_W - cw * 0.35)
    : keys.length > 1
    ? (Math.min(...keys.map((s) => s.box[0])) + Math.max(...keys.map((s) => s.box[2]))) / 2
    : SRC_W / 2;
  // Bias cx cleanly away from any excluded partial edge silhouette so its clipped limb doesn't creep in
  let cx = clamp(focusX - cw / 2, 0, Math.max(0, SRC_W - cw));
  for (const edge of allKeys) {
    if (keys.includes(edge)) continue;
    if (edge.box[0] > SRC_W * 0.65 && cx + cw > edge.box[0] + 4) {
      cx = clamp(edge.box[0] - cw - 8, 0, Math.max(0, SRC_W - cw));
    } else if (edge.box[2] < SRC_W * 0.35 && cx < edge.box[2] - 4) {
      cx = clamp(edge.box[2] + 8, 0, Math.max(0, SRC_W - cw));
    }
  }

  // Vertical headroom: extend deep atmospheric sky behind top scrim so tall crowns & feet both fit cleanly
  const place = spec.place === "bottom" ? "bottom" : "top";
  const k = W / cw;
  const visKeys = keys.filter((s) => s.box[2] > cx + 20 && s.box[0] < cx + cw - 20);
  const topEy = place === "top" ? (style.eyebrowY ?? 294) : H - 150 - lockupH;
  const textBot = topEy + lockupH;
  let dstY = 0, cy = 0;

  if (visKeys.length) {
    const crownSrc = Math.min(...visKeys.map((s) => Math.min(s.box[1], s.headC[1] - (s.headR ?? 40) * 1.45)));
    const feetSrc = Math.max(...visKeys.map((s) => s.box[3]));
    if (place === "top") {
      const minShift = textBot + 52 - crownSrc * k;
      const maxShift = H - 24 - feetSrc * k;
      const preferred = crownSrc * k < textBot + 160 ? 220 : 120;
      const shift = minShift <= maxShift ? clamp(preferred, minShift, Math.min(340, maxShift)) : clamp(maxShift, -320, 260);
      if (shift >= 0) {
        dstY = Math.round(clamp(shift, 0, 340));
        cy = 0;
      } else {
        dstY = 0;
        cy = clamp(-shift / k, 0, Math.max(0, SRC_H - H / k));
      }
    } else {
      const focusY = spec.focus ? spec.focus[1] : tallMain ? tallMain.headC[1] : SRC_H * 0.45;
      cy = clamp(focusY - (H / k) * 0.42, 0, Math.max(0, SRC_H - H / k));
    }
  }
  const drawH = H - dstY;
  const ch = drawH / k;
  const map = ([x, y]) => [(x - cx) * k, (y - cy) * k + dstY];

  // A deep sky under everything, then the picture with a little more punch
  const skyFill = c.createLinearGradient(0, 0, 0, Math.max(420, dstY + 260));
  skyFill.addColorStop(0, "rgb(11, 14, 24)");
  skyFill.addColorStop(1, "rgb(16, 20, 32)");
  c.fillStyle = skyFill;
  c.fillRect(0, 0, W, H);

  c.filter = "contrast(1.10) saturate(1.16)";
  c.drawImage(src, cx, cy, cw, ch, 0, dstY, W, drawH);
  if (dstY > 0) { // the sky above goes on: its own top turned over, so no edge shows
    c.save(); c.translate(0, dstY); c.scale(1, -1); c.drawImage(src, cx, cy, cw, dstY / k, 0, 0, W, dstY); c.restore();
  }
  c.filter = "none";

  // Warm rim halo behind main figure for mobile thumbnail pop
  if (tallMain) {
    const heroPt = map([(tallMain.box[0] + tallMain.box[2]) / 2, (tallMain.box[1] + tallMain.box[3]) * 0.52]);
    const haloCol = style.haloCol || [255, 198, 92];
    c.save();
    c.globalCompositeOperation = "screen";
    const g = c.createRadialGradient(heroPt[0], heroPt[1], 12, heroPt[0], heroPt[1], W * 0.48);
    g.addColorStop(0, css(haloCol, 0.24));
    g.addColorStop(0.5, css(haloCol, 0.10));
    g.addColorStop(1, css(haloCol, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.restore();
  }

  // Soft perimeter vignette + subtle bottom leg-grounding shade
  const vg = c.createRadialGradient(W / 2, H * 0.54, W * 0.34, W / 2, H * 0.54, Math.hypot(W, H) * 0.56);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(6,8,14,0.24)");
  c.fillStyle = vg;
  c.fillRect(0, 0, W, H);

  const bg = c.createLinearGradient(0, H - 240, 0, H);
  bg.addColorStop(0, "rgba(8,10,16,0)");
  bg.addColorStop(1, "rgba(8,10,16,0.35)");
  c.fillStyle = bg;
  c.fillRect(0, H - 240, W, 240);

  // Scrim behind the headline zone for crisp WCAG separation
  if (place === "top") {
    const bandH = Math.max(620, textBot + 60);
    const sg = c.createLinearGradient(0, 0, 0, bandH);
    sg.addColorStop(0, "rgba(10,14,26,0.92)");
    sg.addColorStop(0.66, "rgba(10,14,26,0.52)");
    sg.addColorStop(1, "rgba(10,14,26,0)");
    c.fillStyle = sg;
    c.fillRect(0, 0, W, bandH);
  } else {
    const sg = c.createLinearGradient(0, topEy - 80, 0, H);
    sg.addColorStop(0, "rgba(10,14,26,0)");
    sg.addColorStop(0.4, "rgba(10,14,26,0.58)");
    sg.addColorStop(1, "rgba(10,14,26,0.92)");
    c.fillStyle = sg;
    c.fillRect(0, topEy - 80, W, H - (topEy - 80));
  }

  const sampleBox = [W * 0.14, Math.max(0, topEy - 4), W * 0.86, Math.min(H, textBot + 4)];
  const behind = sampleBg(c, sampleBox, W, H);

  // the three-tier lockup: eyebrow pill, headline, kicker pill
  const boxes = [];
  let curY = topEy;
  if (topPill) {
    boxes.push(drawPillCentered(c, topPill, W / 2, curY, {
      fill: style.eyebrowFill || gold,
      textCol: style.eyebrowText || [18, 16, 20],
    }));
    curY = boxes[boxes.length - 1][3] + gap;
  }

  c.save();
  c.font = `${hl.weight} ${hl.px}px "${hl.fontFam}"`;
  c.textBaseline = "alphabetic";
  c.textAlign = "center";
  c.lineJoin = "round";
  c.miterLimit = 2;
  let hlTop = curY, hlBot = curY;
  hl.ms.forEach((m, idx) => {
    const baseY = curY + m.a;
    if (idx === 0) hlTop = curY;
    hlBot = baseY + m.d;
    const lineCol = hl.lines.length === 1 || idx > 0 ? gold : fill;
    c.save();
    c.shadowColor = "rgba(0,0,0,0.72)";
    c.shadowBlur = hl.px * 0.14;
    c.shadowOffsetY = hl.px * 0.05;
    c.lineWidth = hl.px * 0.088;
    c.strokeStyle = css(stroke);
    c.strokeText(m.t, W / 2, baseY);
    c.restore();
    c.fillStyle = css(lineCol);
    c.fillText(m.t, W / 2, baseY);
    curY = hlBot + hl.lineGap;
  });
  c.restore();
  boxes.push([W / 2 - hl.widest / 2, hlTop, W / 2 + hl.widest / 2, hlBot]);

  if (subPill) {
    curY = hlBot + gap;
    boxes.push(drawPillCentered(c, subPill, W / 2, curY, {
      fill: style.kickerFill || [12, 16, 30, 0.92],
      textCol: style.kicker || [246, 246, 252],
      borderCol: style.kickerBorder || [120, 178, 220],
      borderW: 2.4,
    }));
  }

  const box = [
    Math.min(...boxes.map((b) => b[0])),
    Math.min(...boxes.map((b) => b[1])),
    Math.max(...boxes.map((b) => b[2])),
    Math.max(...boxes.map((b) => b[3])),
  ];

  // Subject & crown-clearance telemetry (exclude off-frame edge limbs; include mukut spires via box[1])
  let minCrownGap = 9999;
  const mappedFigs = keys.map((s) => {
    const [x0, y0] = map([s.box[0], s.box[1]]), [x1, y1] = map([s.box[2], s.box[3]]);
    const head = map(s.headC), headR = (s.headR ?? 40) * k;
    return { id: s.id, box: [x0, y0, x1, y1], head, headR };
  });
  const inside = mappedFigs.map((f) => {
    const x0 = clamp(f.box[0], 0, W), x1 = clamp(f.box[2], 0, W), y0 = clamp(f.box[1], 0, H), y1 = clamp(f.box[3], 0, H);
    const faceIn = f.head[0] >= f.headR && f.head[0] <= W - f.headR && f.head[1] >= f.headR && f.head[1] <= H - f.headR;
    const dx = clamp(f.head[0], box[0], box[2]) - f.head[0], dy = clamp(f.head[1], box[1], box[3]) - f.head[1];
    const crownTop = Math.min(f.box[1], f.head[1] - f.headR * 1.45);
    const headBox = [f.head[0] - f.headR * 1.05, crownTop, f.head[0] + f.headR * 1.05, f.head[1] + f.headR];
    const ovX = Math.min(box[2], headBox[2]) - Math.max(box[0], headBox[0]);
    const ovY = Math.min(box[3], headBox[3]) - Math.max(box[1], headBox[1]);
    if (f.box[2] > 0 && f.box[0] < W && faceIn) {
      if (ovX > 0 && ovY > 0) minCrownGap = Math.min(minCrownGap, -Math.round(Math.min(ovX, ovY)));
      else minCrownGap = Math.min(minCrownGap, Math.round(crownTop - box[3]));
    }
    return {
      id: f.id,
      h: +(Math.max(0, y1 - y0) / H).toFixed(4),
      area: +((Math.max(0, x1 - x0) * Math.max(0, y1 - y0)) / (W * H)).toFixed(4),
      face_in: faceIn,
      face_clear: Math.hypot(dx, dy) >= f.headR * 1.05,
      head_r: +(f.headR / H).toFixed(4),
      feet_y: +f.box[3].toFixed(1),
    };
  }).sort((p, q) => (q.face_in - p.face_in) || q.h - p.h);

  const report = {
    w: W, h: H, place,
    lines: hl.lines, eyebrow: eyebrowText, kicker: kickerText,
    px: +hl.px.toFixed(1), px_share: +(hl.px / H).toFixed(4),
    box: box.map((v) => +v.toFixed(1)),
    margin_x: +Math.min(box[0], W - box[2]).toFixed(1),
    fill: gold, stroke, behind: behind.map((v) => +v.toFixed(1)),
    contrast: +Math.min(contrast(gold, stroke), Math.max(contrast(gold, behind), contrast(stroke, behind))).toFixed(2),
    fill_contrast: +contrast(gold, behind).toFixed(2),
    stroke_contrast: +contrast(gold, stroke).toFixed(2),
    figures: inside,
    crop: [cx, cy, cw, ch].map((v) => +v.toFixed(1)),
    dst_y: dstY,
    safe_2_3: box[1] >= 150 && box[3] <= 1770,
    safe_4_5: box[1] >= 285 && box[3] <= 1635,
    face_crown_clear: minCrownGap >= 0,
    crown_gap_px: minCrownGap === 9999 ? 999 : minCrownGap,
  };
  return { canvas: out, report };
}
