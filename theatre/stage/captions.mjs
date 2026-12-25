// The channel's in-video captions: backgroundless Hindi word-sync. Each spoken phrase shows
// while its words are heard, in Noto Sans Devanagari over a dark ink stroke and soft shadow,
// centred inside the safe area (bottom at the format's captions.bottom_y). The word being spoken is
// yellow and a weight heavier; words still to come are a warm grey. The text comes from the
// timeline's texts with their phrases and word timings (sutradhar/captions.py rich_cues).
import { W } from '../core/frame.mjs';
import { FORMAT } from '../core/format.mjs';

const ACTIVE = [255, 222, 48];
const SPOKEN = [255, 254, 248];
const PENDING = [235, 229, 216];
const INK = [44, 35, 30];
const FONT = 'Noto Sans Devanagari';
const WEIGHT = 700;
const { max_line_width: MAX_LINE_W, bottom_y: BOTTOM } = FORMAT.captions;
const SMALLEST = 46; // px: a caption is never set smaller
const LINE_GAP = 15;

const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const win = (t, a, b, fi, fo) => Math.min(ramp(t, a, a + fi), 1 - ramp(t, b - fo, b));

/** Western digits to Devanagari ones in a Hindi line. */
export function devaDigits(text) {
  return /[ऀ-ॿ]/.test(text) ? String(text).replace(/[0-9]/g, (d) => '०१२३४५६७८९'[+d]) : String(text);
}

function lines(x) {
  if (Array.isArray(x.lines) && x.lines.length) return x.lines.map((ln) => devaDigits(String(ln).trim())).filter(Boolean);
  let out = devaDigits(String(x.text || '').trim()).split('\n').map((s) => s.trim()).filter(Boolean);
  if (out.length === 1 && out[0].length > 22 && out[0].includes(' ')) {
    // one long line: break it where the two halves come out most even
    const ws = out[0].split(/\s+/);
    let best = out, diff = 1e9;
    for (let i = 1; i < ws.length; i++) {
      const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' ');
      if (Math.abs(a.length - b.length) < diff) { diff = Math.abs(a.length - b.length); best = [a, b]; }
    }
    out = best;
  }
  return out;
}

function measure(c, segs, px) {
  c.textBaseline = 'alphabetic';
  let w = 0, asc = 0, desc = 0;
  const widths = segs.map((s) => {
    c.font = `${s.active ? WEIGHT + 100 : WEIGHT} ${px}px "${FONT}"`;
    const m = c.measureText(s.text);
    asc = Math.max(asc, m.actualBoundingBoxAscent || 0);
    desc = Math.max(desc, m.actualBoundingBoxDescent || 0);
    w += m.width;
    return m.width;
  });
  return { w, widths, asc, desc };
}

/** A row that does not fit on one line even at the smallest size a caption is set in. */
function tooWide(c, row) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const { w } = measure(c, [{ text: row, active: false }], SMALLEST); c.restore();
  return w > MAX_LINE_W;
}

/** The row in two, at the comma nearest its middle, or at the word nearest it. */
function halves(row) {
  const toks = row.split(/\s+/), mid = row.length / 2;
  let best = null, cost = Infinity;
  for (let i = 1; i < toks.length; i++) {
    const left = toks.slice(0, i).join(' '), d = Math.abs(left.length - mid) - (/[,।?!]$/.test(left) ? row.length / 4 : 0);
    if (d < cost) { cost = d; best = [left, toks.slice(i).join(' ')]; }
  }
  return best || [row];
}

/** Draw one caption ({ text | lines, words: [[word, t0, t1], ...] }) at opacity a, at time t. */
export function caption(c, x, a, t = null) {
  if (a <= 0.01) return null;
  let rows = lines(x);
  if (!rows.length) return null;
  if (rows.length === 1 && tooWide(c, rows[0])) rows = halves(rows[0]);
  const meta = Array.isArray(x.words) ? x.words : [];
  let wi = 0;
  const segRows = rows.map((row) => {
    const toks = row.split(/\s+/);
    return toks.map((tok, k) => {
      const wm = meta[wi++];
      let col = SPOKEN, active = false;
      if (wm && t !== null) {
        if (t >= wm[1] - 0.04 && t <= wm[2] + 0.06) { col = ACTIVE; active = true; } else if (t < wm[1] - 0.04) col = PENDING;
      }
      return { text: tok + (k < toks.length - 1 ? ' ' : ''), col, active };
    });
  });
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = clamp01(a);
  let px = 54;
  let ms = segRows.map((r) => measure(c, r, px));
  let maxW = Math.max(...ms.map((m) => m.w));
  if (maxW > MAX_LINE_W) {
    px = Math.max(SMALLEST, Math.round(54 * (MAX_LINE_W / maxW)));
    ms = segRows.map((r) => measure(c, r, px));
    maxW = Math.max(...ms.map((m) => m.w));
  }
  c.font = `${WEIGHT} ${px}px "${FONT}"`;
  const ref = c.measureText('कीमृदु');
  const A = Math.max(ref.actualBoundingBoxAscent || px * 0.72, ...ms.map((m) => m.asc));
  const D = Math.max(ref.actualBoundingBoxDescent || px * 0.24, ...ms.map((m) => m.desc));
  const rowH = A + D;
  const top = BOTTOM - (rowH * segRows.length + LINE_GAP * (segRows.length - 1));
  const draws = [];
  ms.forEach((m, li) => {
    const y = top + li * (rowH + LINE_GAP) + A;
    let cx = W / 2 - m.w / 2;
    segRows[li].forEach((s, si) => { draws.push({ ...s, x: cx, y }); cx += m.widths[si]; });
  });
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.miterLimit = 2;
  for (const d of draws) {
    c.font = `${d.active ? WEIGHT + 100 : WEIGHT} ${px}px "${FONT}"`;
    c.save();
    c.shadowColor = 'rgba(6, 6, 10, 0.90)'; c.shadowBlur = 18; c.shadowOffsetY = 4;
    c.lineWidth = 13.5; c.strokeStyle = css(INK, 0.96); c.strokeText(d.text, d.x, d.y);
    c.restore();
  }
  for (const d of draws) {
    c.font = `${d.active ? WEIGHT + 100 : WEIGHT} ${px}px "${FONT}"`;
    c.lineWidth = 9.6; c.strokeStyle = css(INK, 1); c.strokeText(d.text, d.x, d.y);
    c.fillStyle = css(d.col); c.fillText(d.text, d.x, d.y);
  }
  c.restore();
  return [Math.round(W / 2 - maxW / 2 - 8), Math.round(top - 8), Math.round(W / 2 + maxW / 2 + 8), BOTTOM + 8];
}

/** Draw every timeline text that is up at t. A spoken line with phrases shows each phrase while
 * its words are heard. Returns the boxes drawn (for the checks that keep figures clear of them). */
export function captions(c, t, texts) {
  const boxes = [];
  for (const x of texts) {
    if (t < x.t0 - 0.05 || t > x.t1 + 0.05) continue;
    const a = win(t, x.t0, x.t1, 0.14, 0.16);
    if (!x.phrases) { const b = caption(c, x, a, t); if (b) boxes.push(b); continue; }
    const i = x.phrases.findIndex((p, k) => (Array.isArray(p) ? t < p[2] : t < p.t1) || k === x.phrases.length - 1);
    const p = x.phrases[i];
    const one = Array.isArray(p) ? { ...x, text: p[0], phrases: undefined } : { ...x, text: p.text, lines: p.lines, words: p.words, phrases: undefined };
    const b = caption(c, one, a, t);
    if (b) boxes.push(b);
  }
  return boxes;
}
