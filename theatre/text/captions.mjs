// Captions in the reference manner: one short phrase at a time in a classical serif, centred, with
// the word being spoken lit up. Narration lights teal; each speaker has a colour of their own.
import { W } from '../core/frame.mjs';
import { inv, clamp, smooth, rgba } from '../core/math.mjs';

export const SPEAKER = {
  narrator: '#9fe3d6',
  yaksha: '#ffb06a',
  yudhishthira: '#ffe2a0',
  dharma: '#fff6d8',
};

const FONT = 'Tiro Devanagari Hindi';

function phraseAt(cues, t) {
  for (const c of cues) {
    if (c.kind === 'title') continue;
    for (const ph of c.phrases || []) {
      if (t >= ph.t0 - 0.08 && t < ph.t1 + 0.12) return { cue: c, ph };
    }
  }
  return null;
}

/** Draw the caption for time t at height y (the centre of its block). */
export function drawCaption(ctx, cues, t, { y = 330, size = 62 } = {}) {
  const hit = phraseAt(cues, t);
  if (!hit) return;
  const { cue, ph } = hit;
  const a = Math.min(smooth(inv(ph.t0 - 0.08, ph.t0 + 0.06, t)), smooth(1 - inv(ph.t1 - 0.02, ph.t1 + 0.12, t)));
  if (a <= 0) return;
  const hi = SPEAKER[cue.who || 'narrator'] || SPEAKER.narrator;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${size}px "${FONT}"`;
  ctx.textBaseline = 'middle';
  const lines = ph.lines && ph.lines.length ? ph.lines : [ph.text];
  const words = ph.words || [];
  // map each word on each line to its timing, in order
  let wi = 0;
  const lineH = size * 1.32;
  const top = y - ((lines.length - 1) * lineH) / 2;
  const rise = (1 - a) * 10;
  lines.forEach((ln, li) => {
    const toks = ln.split(/\s+/).filter(Boolean);
    const space = ctx.measureText(' ').width;
    const widths = toks.map((tk) => ctx.measureText(tk).width);
    const total = widths.reduce((s, w) => s + w, 0) + space * (toks.length - 1);
    let x = W / 2 - total / 2;
    const yy = top + li * lineH + rise;
    toks.forEach((tk, k) => {
      const w = words[wi];
      wi++;
      let lit = 0;
      if (w) {
        const next = words[wi];
        const end = next ? Math.max(w[2], next[1]) : ph.t1;
        lit = Math.min(smooth(inv(w[1] - 0.05, w[1] + 0.04, t)), 1 - smooth(inv(end - 0.03, end + 0.08, t)));
      }
      ctx.globalAlpha = a;
      // soft dark shadow, then a thin outline, then the letters
      ctx.shadowColor = 'rgba(10,6,2,0.85)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(18,10,4,0.55)';
      ctx.strokeText(tk, x, yy);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = lit > 0 ? mixHex('#f6eedc', hi, lit) : '#f6eedc';
      ctx.fillText(tk, x, yy);
      if (lit > 0) {
        ctx.shadowColor = rgba(hi, 0.55 * lit);
        ctx.shadowBlur = 18;
        ctx.fillText(tk, x, yy);
        ctx.shadowBlur = 0;
      }
      x += widths[k] + space;
    });
  });
  ctx.restore();
}

function mixHex(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const m = pa.map((v, i) => Math.round(v + (pb[i] - v) * clamp(k)));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}
