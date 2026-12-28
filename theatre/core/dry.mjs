// A canvas that paints nothing. A film drawn on it runs exactly the code its picture runs, so what it
// says of every frame (stage/facts.mjs) is what the picture shows, at a small part of the cost. Only
// what drawing code reads back is kept: the transform and the opacity, through save and restore.
import { createCanvas } from '@napi-rs/canvas';

export const real = createCanvas(1, 1).getContext('2d');
export const names = new Set();
for (let o = real; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const n of Object.getOwnPropertyNames(o)) names.add(n);
const nothing = () => {};
const paintbox = () => ({ addColorStop: nothing, setTransform: nothing });

export class DryContext {
  constructor(canvas) { this.canvas = canvas; this.reset(); }

  reset() { this.m = [1, 0, 0, 1, 0, 0]; this.globalAlpha = 1; this.kept = []; }

  save() { this.kept.push([this.m, this.globalAlpha]); }

  restore() { if (this.kept.length) [this.m, this.globalAlpha] = this.kept.pop(); }

  getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }

  setTransform(a, b, c, d, e, f) { this.m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; }

  resetTransform() { this.m = [1, 0, 0, 1, 0, 0]; }

  transform(a, b, c, d, e, f) {
    const m = this.m;
    this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]];
  }

  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }

  scale(x, y = x) { this.transform(x, 0, 0, y, 0, 0); }

  rotate(r) { const c = Math.cos(r), s = Math.sin(r); this.transform(c, s, -s, c, 0, 0); }

  measureText(s) { const w = String(s).length * 20; return { width: w, actualBoundingBoxAscent: 20, actualBoundingBoxDescent: 6, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w }; }
}
for (const n of ['createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern']) DryContext.prototype[n] = paintbox;
for (const n of names) if (typeof real[n] === 'function' && !(n in DryContext.prototype)) DryContext.prototype[n] = nothing;

export class DryCanvas {
  constructor(w, h) { this.width = w; this.height = h; this.ctx = new DryContext(this); }

  getContext() { return this.ctx; }
}
