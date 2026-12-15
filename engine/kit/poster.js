/**
 * The thumbnail: one clean frame of the film (no captions), cropped and lit for a small
 * screen, with a short headline in the look's title lettering.
 *
 *   composePoster(src, spec, style, subjects) -> { url, report }
 *
 * src: the film's canvas after renderAt(t) with captions off. spec: { w, h, headline,
 * kicker?, place?: "top"|"bottom"|"auto", zoom?, focus?: [x, y] } in film pixels (1080x1920).
 * style: { font: '400 112px "Rozha One"', fill, stroke, kicker }. subjects: what the frame
 * registered with the QA probe (screen boxes and heads).
 *
 * The report is what the thumbnail gate reads (sutradhar/publish/thumbnail.py): the headline
 * box and size, its contrast (the outlined letter against what is behind it), how big the main figure is and
 * whether its face is in the picture and clear of the headline.
 */
const SRC_W = 1080, SRC_H = 1920;
const PANEL = 0.8; // width over height of the film panel on a wide cover
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** WCAG relative luminance and contrast ratio. */
function lum([r, g, b]) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** '400 112px "Rozha One"' -> (px) => '400 {px}px "Rozha One"' */
function fontOf(spec) {
  const m = /^\s*(\d{3}|normal|bold)?\s*\d+(?:\.\d+)?px\s+(.+)$/.exec(spec || "");
  const weight = m && m[1] ? m[1] : "700", family = m ? m[2] : "sans-serif";
  return (px) => `${weight} ${Math.round(px)}px ${family}`;
}

/** Break the headline into at most two lines that each fit `maxW` at `px`. */
function layout(c, text, font, px, maxW) {
  c.font = font(px);
  if (c.measureText(text).width <= maxW) return [text];
  const words = text.split(/\s+/);
  if (words.length < 2) return [text];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
    const w = Math.max(c.measureText(a).width, c.measureText(b).width);
    if (!best || w < best.w) best = { w, lines: [a, b] };
  }
  return best.lines;
}

export function composePoster(src, spec, style, subjects = []) {
  const W = spec.w, H = spec.h, aspect = W / H;
  const out = document.createElement("canvas");
  out.width = W; out.height = H;
  const c = out.getContext("2d", { willReadFrequently: true });

  // what the picture is about: the key figures that are solid in this frame
  const keys = subjects.filter((s) => s.key && (s.alpha ?? 1) > 0.5 && s.headC);
  const focus = spec.focus ?? (keys.length
    ? [keys.reduce((a, s) => a + s.headC[0], 0) / keys.length, keys.reduce((a, s) => a + s.headC[1], 0) / keys.length]
    : [SRC_W / 2, SRC_H / 2]);

  // crop: the widest window of this aspect, tightened by zoom, kept on the frame. A wide
  // cover cut from a tall film would only show a strip through the figures' middles, so
  // there the frame stands as a tall panel in the middle, the same picture blurred and
  // darkened behind it out to the edges.
  const zoom = Math.max(1, spec.zoom ?? 1);
  const panel = aspect > 1 ? PANEL : aspect;
  let cw = SRC_W / zoom, ch = cw / panel;
  if (ch > SRC_H / zoom) { ch = SRC_H / zoom; cw = ch * panel; }
  const cx = clamp(focus[0] - cw / 2, 0, SRC_W - cw), cy = clamp(focus[1] - ch * 0.45, 0, SRC_H - ch);
  const k = H / ch, ox = (W - cw * k) / 2, map = ([x, y]) => [ox + (x - cx) * k, (y - cy) * k];

  // a little more punch than the film: thumbnails are seen small and next to bright ones
  if (ox > 0) {
    c.filter = "blur(18px) brightness(0.55) saturate(1.1)";
    const bw = cw, bh = bw / aspect, by = clamp(cy + ch / 2 - bh / 2, 0, SRC_H - bh);
    c.drawImage(src, cx, by, bw, bh, -40, -40, W + 80, H + 80);
  }
  c.filter = "contrast(1.08) saturate(1.15)";
  c.drawImage(src, cx, cy, cw, ch, ox, 0, cw * k, H);
  c.filter = "none";
  if (ox > 0) {
    c.save(); c.shadowColor = "rgba(0,0,0,0.6)"; c.shadowBlur = 24; c.strokeStyle = "rgba(0,0,0,0.5)"; c.lineWidth = 2;
    c.strokeRect(ox, -2, cw * k, H + 4); c.restore();
  }
  const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.38)");
  c.fillStyle = vg; c.fillRect(0, 0, W, H);

  // the figures in thumbnail pixels
  const figs = keys.map((s) => {
    const [x0, y0] = map([s.box[0], s.box[1]]), [x1, y1] = map([s.box[2], s.box[3]]);
    return { id: s.id, box: [x0, y0, x1, y1], head: map(s.headC), headR: (s.headR ?? 40) * k };
  });

  // the headline: as big as fits, top or bottom, wherever it covers less of the faces
  const font = fontOf(style.font), portrait = H > W;
  const maxPx = H * (portrait ? 0.105 : 0.2), minPx = H * (portrait ? 0.07 : 0.13), maxW = W * 0.9;
  const text = (spec.headline || "").trim();
  let px = maxPx, lines = layout(c, text, font, px, maxW);
  c.font = font(px);
  let widest = Math.max(...lines.map((l) => c.measureText(l).width), 1);
  if (widest > maxW) { px = Math.max(minPx, px * (maxW / widest)); lines = layout(c, text, font, px, maxW); c.font = font(px); widest = Math.max(...lines.map((l) => c.measureText(l).width), 1); }
  if (widest > maxW) { px *= maxW / widest; c.font = font(px); widest = Math.max(...lines.map((l) => c.measureText(l).width), 1); }
  const lh = px * 1.22, kick = (spec.kicker || "").trim(), kpx = px * 0.42;
  const blockH = lines.length * lh + (kick ? kpx * 1.5 : 0), pad = H * 0.045;
  const boxAt = (place) => {
    const y0 = place === "top" ? pad : H - pad - blockH;
    return [W / 2 - widest / 2 - px * 0.12, y0, W / 2 + widest / 2 + px * 0.12, y0 + blockH];
  };
  const covers = (b) => figs.reduce((a, f) => {
    const dx = clamp(f.head[0], b[0], b[2]) - f.head[0], dy = clamp(f.head[1], b[1], b[3]) - f.head[1];
    return a + (Math.hypot(dx, dy) < f.headR * 1.15 ? 1 : 0);
  }, 0);
  let place = spec.place && spec.place !== "auto" ? spec.place : (covers(boxAt("top")) <= covers(boxAt("bottom")) ? "top" : "bottom");
  const box = boxAt(place);

  // a soft dark band behind the letters, so they read on any picture
  const bandH = blockH + pad * 1.2 + H * 0.16, by = place === "top" ? 0 : H - bandH;
  const band = c.createLinearGradient(0, by, 0, by + bandH);
  // dark under the letters, fading out past them into the picture
  const inner = (pad * 1.2 + blockH) / bandH;
  const stops = [[0, 0.8], [inner, 0.66], [1, 0]];
  for (const [o, a] of stops) band.addColorStop(place === "top" ? o : 1 - o, `rgba(10,6,4,${a})`);
  c.fillStyle = band; c.fillRect(0, by, W, bandH);
  // what is behind the letters now: the mean colour under the headline box
  const ix = Math.max(0, box[0] | 0), iy = Math.max(0, box[1] | 0);
  const iw = Math.max(1, Math.min(W, box[2] | 0) - ix), ih = Math.max(1, Math.min(H, box[3] | 0) - iy);
  const px4 = c.getImageData(ix, iy, iw, ih).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < px4.length; i += 16) { r += px4[i]; g += px4[i + 1]; b += px4[i + 2]; n++; }
  const behind = [r / n, g / n, b / n];

  const fill = style.fill ?? [255, 212, 58], stroke = style.stroke ?? [22, 12, 8], kcol = style.kicker ?? [250, 244, 230];
  c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.miterLimit = 2;
  let y = box[1] + lh / 2;
  if (kick && place === "bottom") { drawKicker(box[1] + kpx * 0.75); y += kpx * 1.5; }
  for (const line of lines) {
    c.font = font(px);
    c.save();
    c.shadowColor = "rgba(0,0,0,0.55)"; c.shadowBlur = px * 0.18; c.shadowOffsetY = px * 0.06;
    c.lineWidth = px * 0.16; c.strokeStyle = css(stroke); c.strokeText(line, W / 2, y);
    c.restore();
    c.fillStyle = css(fill); c.fillText(line, W / 2, y);
    y += lh;
  }
  if (kick && place === "top") drawKicker(y - lh / 2 + kpx * 0.9);
  function drawKicker(yy) {
    c.font = font(kpx); c.lineWidth = kpx * 0.14; c.strokeStyle = css(stroke);
    c.strokeText(kick, W / 2, yy); c.fillStyle = css(kcol); c.fillText(kick, W / 2, yy);
  }

  // the main figure: the tallest key figure whose face is in the picture (a body cut off at
  // the neck is not what a thumbnail is about); on a wide cover, the picture is the panel
  const L = ox, R = W - ox;
  const inside = figs.map((f) => {
    const x0 = clamp(f.box[0], L, R), x1 = clamp(f.box[2], L, R), y0 = clamp(f.box[1], 0, H), y1 = clamp(f.box[3], 0, H);
    const faceIn = f.head[0] >= L && f.head[0] <= R && f.head[1] - f.headR >= 0 && f.head[1] + f.headR <= H;
    const dx = clamp(f.head[0], box[0], box[2]) - f.head[0], dy = clamp(f.head[1], box[1], box[3]) - f.head[1];
    return { id: f.id, h: Math.max(0, y1 - y0) / H, area: (Math.max(0, x1 - x0) * Math.max(0, y1 - y0)) / (W * H),
      face_in: faceIn, face_clear: Math.hypot(dx, dy) >= f.headR * 1.05, head_r: f.headR / H };
  }).sort((p, q) => (q.face_in - p.face_in) || q.h - p.h);

  const report = {
    w: W, h: H, place, lines, px: +px.toFixed(1), px_share: +(px / H).toFixed(4),
    box: box.map((v) => +v.toFixed(1)), fill, stroke, behind: behind.map((v) => +v.toFixed(1)),
    // an outlined letter stands apart by whichever of its two colours differs from the picture,
    // and only as well as the fill differs from its own outline
    contrast: +Math.min(contrast(fill, stroke), Math.max(contrast(fill, behind), contrast(stroke, behind))).toFixed(2),
    fill_contrast: +contrast(fill, behind).toFixed(2), stroke_contrast: +contrast(fill, stroke).toFixed(2),
    figures: inside, crop: [cx, cy, cw, ch].map((v) => +v.toFixed(1)),
  };
  return { url: out.toDataURL("image/png"), report };
}
