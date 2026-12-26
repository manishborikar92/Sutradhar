// A canvas that paints nothing and knows what it would hold: every drawing call, with the pen, the place
// and the shape it draws with, is folded into the canvas's `mark`. Two frames with one mark are one
// picture, whatever code drew them, so the renderer redraws only the frames whose mark is new.
import { DryContext, real, names } from './dry.mjs';

const f64 = new Float64Array(1), bits = new Int32Array(f64.buffer);
let a = 0, b = 0; // the mark being folded, as two 32-bit halves

function int(n) {
  a = Math.imul(a ^ n, 0x9e3779b1); a ^= a >>> 15;
  b = Math.imul(b + n | 0, 0x85ebca6b) ^ (b >>> 13); b = b + a | 0;
}

function fold(v) {
  if (typeof v === 'number') { f64[0] = v; int(bits[0]); int(bits[1]); }
  else if (typeof v === 'string') { int(v.length); for (let i = 0; i < v.length; i++) int(v.charCodeAt(i)); }
  else if (typeof v === 'boolean') int(v ? 3 : 5);
  else if (v == null) int(7);
  else if (v.mark) { int(v.mark[0]); int(v.mark[1]); } // a canvas, a gradient, a pattern, a path
  else if (Array.isArray(v)) { int(v.length); v.forEach(fold); }
  else if (v.data instanceof Uint8ClampedArray) { // the pixels of an ImageData
    const px = new Int32Array(v.data.buffer, v.data.byteOffset, v.data.length >> 2);
    int(v.width); int(v.height); for (let i = 0; i < px.length; i++) int(px[i]);
  } else if ('a' in v) for (const k of 'abcdef') fold(v[k]);
  else throw new Error(`the trace does not know what a ${v.constructor?.name} looks like`);
}

/** `mark`, with these folded in. */
function mix(mark, ...values) {
  [a, b] = mark;
  values.forEach(fold);
  return [a, b];
}

/** Paint made by a context: a gradient or a pattern. */
class Paint {
  constructor(...of) { this.mark = mix([1, 2], ...of); }

  addColorStop(...stop) { this.mark = mix(this.mark, ...stop); }

  setTransform(m) { this.mark = mix(this.mark, 'at', m); }
}

const OPEN = [5, 6]; // no path yet, nothing clipped away
const settings = [...names].filter((n) => n !== 'canvas' && typeof real[n] !== 'function');
const DEFAULT = { ...Object.fromEntries(settings.map((n) => [n, real[n]])), lineDash: '' };
const PATH = ['moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'closePath'];
const DRAW = ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage', 'putImageData'];
const KEPT = ['save', 'restore', 'reset', 'getTransform', 'setTransform', 'resetTransform', 'transform', 'translate', 'scale', 'rotate'];

class TraceContext extends DryContext {
  reset() {
    this.pen = {}; // every setting that is not the default
    this.penMark = null; // of the plain settings, worked out again only when one changes
    super.reset();
    this.blank();
    this.path = this.clipped = OPEN;
  }

  blank() { this.canvas.mark = mix([3, 4], this.canvas.width, this.canvas.height); }

  save() { this.kept.push([this.m, this.pen, this.clipped]); this.pen = { ...this.pen }; }

  restore() { if (this.kept.length) { [this.m, this.pen, this.clipped] = this.kept.pop(); this.penMark = null; } }

  set(name, value) {
    if (value === DEFAULT[name]) delete this.pen[name]; // put back to its default is the same as never touched
    else this.pen[name] = value;
    this.penMark = null;
  }

  /** What the next stroke would look like, its shape aside: folded in by drawn(). */
  style() {
    if (!this.penMark) {
      [a, b] = [7, 8];
      for (const n in this.pen) if (typeof this.pen[n] !== 'object') { fold(n); fold(this.pen[n]); }
      this.penMark = [a, b];
    }
    return this.penMark;
  }

  beginPath() { this.path = OPEN; }

  clip(...rule) { this.clipped = mix(this.clipped, { mark: this.path }, ...rule); }

  setLineDash(d) { this.set('lineDash', d.join(' ')); }

  createImageData(w, h) { return real.createImageData(w, h); }

  measureText(s) { real.save(); real.font = this.font; const m = real.measureText(s); real.restore(); return m; }

  clearRect(x, y, w, h) {
    const all = this.clipped === OPEN && this.m.every((v, i) => v === (i % 3 ? 0 : 1)) && x <= 0 && y <= 0 && x + w >= this.canvas.width && y + h >= this.canvas.height;
    if (all) this.blank(); // nothing of what was drawn before is left
    else this.drawn('clearRect', [this.m], x, y, w, h);
  }

  drawn(what, at, ...args) {
    const { fillStyle, strokeStyle } = this.pen, pen = this.style();
    [a, b] = this.canvas.mark;
    fold(what); at.forEach(fold); int(pen[0]); int(pen[1]); int(this.clipped[0]); int(this.clipped[1]);
    if (typeof fillStyle === 'object') { int(1); fold(fillStyle); }
    if (typeof strokeStyle === 'object') { int(2); fold(strokeStyle); }
    args.forEach(fold);
    this.canvas.mark = [a, b];
  }
}
settings.push('lineDash');
for (const n of settings) {
  Object.defineProperty(TraceContext.prototype, n, { get() { return this.pen[n] ?? DEFAULT[n]; }, set(v) { this.set(n, v); } });
}
for (const n of PATH) TraceContext.prototype[n] = function shape(...args) { this.path = mix(this.path, n, this.m, ...args); };
for (const n of DRAW) {
  TraceContext.prototype[n] = function draw(...args) {
    this.drawn(n, n === 'fill' || n === 'stroke' ? [{ mark: this.path }, this.m] : [this.m], ...args);
  };
}
for (const n of ['createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern']) TraceContext.prototype[n] = (...args) => new Paint(n, ...args);
// whatever else the canvas can do, a film that starts to use it must be traced too
const known = new Set([...PATH, ...DRAW, ...KEPT, ...Object.getOwnPropertyNames(TraceContext.prototype)]);
for (const n of names) if (!known.has(n) && n !== 'canvas') TraceContext.prototype[n] = () => { throw new Error(`theatre/core/trace.mjs does not follow ${n}() yet`); };

export class TraceCanvas {
  constructor(w, h) { this.width = w; this.height = h; this.ctx = new TraceContext(this); }

  getContext() { return this.ctx; }
}
