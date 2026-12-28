// How alike two characters look, measured the way a viewer tells puppets apart: each figure is
// drawn alone in the same standing pose, then compared as a close-up of the head (face, hair,
// crown, beard) and as the whole figure (build, dress, what it holds), cell by cell in colour and
// shape. 1 means identical pictures, 0 nothing in common.
//
// The cast gate and the library test use likeness() to make sure no two characters can be taken
// for each other; the marks two figures share (canon.mjs) say why a pair is close.
import { createCanvas } from '@napi-rs/canvas';
import { humanoid } from '../rig/humanoid.mjs';
import { POSES } from '../rig/poses.mjs';
import { traits } from './canon.mjs';

const FW = 520, FH = 1180;          // the figure's canvas
const HEAD = 300;                   // the head close-up's side
const FIG_CELL = 20, HEAD_CELL = 12;

// sRGB to CIE Lab, for colour differences that match what the eye sees
function lab(r, g, b) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function grid(ctx, x0, y0, w, h, cell) {
  const img = ctx.getImageData(x0, y0, w, h).data;
  const cols = Math.floor(w / cell), rows = Math.floor(h / cell);
  const out = [];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let y = gy * cell; y < (gy + 1) * cell; y++) {
        for (let x = gx * cell; x < (gx + 1) * cell; x++) {
          const i = (y * w + x) * 4, al = img[i + 3] / 255;
          r += img[i] * al; g += img[i + 1] * al; b += img[i + 2] * al; a += al;
        }
      }
      const n = cell * cell;
      out.push(a > 0 ? { a: a / n, lab: lab(r / a, g / a, b / a) } : { a: 0, lab: [0, 0, 0] });
    }
  }
  return out;
}

/** A figure's picture: the cells of its whole figure and of its head close-up. */
export function portrait(design) {
  const rig = humanoid(design);
  const fig = createCanvas(FW, FH);
  const fc = fig.getContext('2d');
  const pose = rig.plant({ ...POSES.stand, root: { x: FW * 0.58, y: 0, scale: 0.52 } }, FH - 20);
  rig.draw(fc, pose, {});
  // the head close-up: the head alone (with its hair, crown and any other faces), centred, so the
  // shoulders every figure shares do not count
  const hd = createCanvas(HEAD, HEAD);
  const hc = hd.getContext('2d');
  const p1 = rig.plant({ ...POSES.stand, root: { x: 0, y: 0, scale: 0.62 } }, 0);
  const [hx, hy] = rig.point(p1, 'head', [-10, -70]);
  hc.setTransform(1, 0, 0, 1, HEAD * 0.62 - hx, HEAD * 0.5 - hy);
  rig.draw(hc, p1, { hide: new Set(rig.parts.map((q) => q.id).filter((id) => !['head', 'hair', 'crown'].includes(id))) });
  return { figure: grid(fc, 0, 0, FW, FH, FIG_CELL), head: grid(hc, 0, 0, HEAD, HEAD, HEAD_CELL) };
}

function cellDistance(a, b) {
  if (Math.max(a.a, b.a) < 0.05) return 0;
  const cover = Math.abs(a.a - b.a);
  if (Math.min(a.a, b.a) < 0.05) return cover;
  const [l1, a1, b1] = a.lab, [l2, a2, b2] = b.lab;
  return cover + (1 - cover) * Math.min(1, Math.hypot(l1 - l2, a1 - a2, b1 - b2) / 45);
}

/**
 * How much each cell tells figures apart, learned from a set of figures: every figure shares the
 * rig, its skin-coloured limbs and its pose, so those cells say little about who it is; the
 * crown, the hair, the beard, the dress and what a figure holds say much. A cell's weight is how
 * different the figures are there, on average.
 */
function weights(portraits, part) {
  const n = portraits.length, len = portraits[0][part].length;
  const w = new Float64Array(len);
  let pairs = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const A = portraits[i][part], B = portraits[j][part];
      for (let k = 0; k < len; k++) w[k] += cellDistance(A[k], B[k]);
      pairs++;
    }
  }
  for (let k = 0; k < len; k++) w[k] = pairs ? w[k] / pairs : 1;
  return w;
}

function similar(A, B, w) {
  let num = 0, den = 0;
  for (let i = 0; i < A.length; i++) {
    if (Math.max(A[i].a, B[i].a) < 0.05) continue;
    num += w[i] * cellDistance(A[i], B[i]);
    den += w[i];
  }
  return den ? 1 - num / den : 1;
}

/**
 * A measure of likeness learned from a reference set of figures (the whole cast library):
 * measure(a, b) says how alike two designs look, as the head, the whole figure and a score
 * weighted to the head, with the marks they share.
 */
export function measurer(reference) {
  const cache = new Map();
  const P = (d) => { if (!cache.has(d.id)) cache.set(d.id, portrait(d)); return cache.get(d.id); };
  const refs = reference.map(P);
  const w = { head: weights(refs, 'head'), figure: weights(refs, 'figure') };
  return (a, b) => {
    const A = P(a), B = P(b);
    const head = similar(A.head, B.head, w.head), figure = similar(A.figure, B.figure, w.figure);
    const tb = new Set(traits(b));
    return {
      a: a.id, b: b.id,
      head: +head.toFixed(3), figure: +figure.toFixed(3),
      score: +(0.6 * head + 0.4 * figure).toFixed(3),
      shared: traits(a).filter((m) => tb.has(m)),
    };
  };
}

/** Whose design it is: the forms of one person carry their name and then the form's (bhima, bhimaVana, bhimaLast). */
const person = (d) => /^[a-z]+(?=[A-Z]|$)/.exec(d.id)?.[0] ?? d.id;

/** Two designs may look alike only when both are extras of one kin, or forms of one person: nobody is taken for another. */
export function mayResemble(a, b) {
  return person(a) === person(b) || !!(a.crowd && b.crowd && a.kin && a.kin === b.kin);
}

/**
 * Every pair among the designs, measured against the reference set, with whether it passes: a
 * pair that may resemble must still not be the same picture (`same`); every other pair must stay
 * under `limit` overall and under `head` for the head alone (viewers tell characters apart by the
 * head first).
 */
export function compare(designs, { reference = designs, limit, head, same }) {
  const measure = measurer(reference);
  const pairs = [];
  for (let i = 0; i < designs.length; i++) {
    for (let j = i + 1; j < designs.length; j++) {
      const r = measure(designs[i], designs[j]);
      const kin = mayResemble(designs[i], designs[j]);
      const ok = kin ? r.score < same : r.score < limit && r.head < head;
      pairs.push({ ...r, kin, ok });
    }
  }
  return pairs.sort((x, y) => y.score - x.score);
}
