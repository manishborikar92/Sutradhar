// The frame and its layers. The main canvas holds the picture; a quarter-size "light" canvas holds
// everything that glows (flames, gold, halos) and is blurred and added back as bloom.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { FORMAT } from './format.mjs';
import { DryCanvas } from './dry.mjs';
import { TraceCanvas } from './trace.mjs';
import { facts } from '../stage/facts.mjs';

export const [W, H] = FORMAT.size; // the film's format, set by the renderer before this is loaded
export const LIGHT_SCALE = 0.25;

const here = path.dirname(fileURLToPath(import.meta.url));
const FONTS = path.resolve(here, '../fonts');
let fontsReady = false;

export function registerFonts() {
  if (fontsReady) return;
  // every typeface the films use, named by the file's prefix
  const family = (f) => (f.startsWith('noto') ? 'Noto Sans Devanagari' : f.startsWith('tiro') ? 'Tiro Devanagari Hindi' : f.startsWith('rozha') ? 'Rozha One' : 'Poppins');
  for (const f of fs.readdirSync(FONTS).filter((x) => x.endsWith('.woff2'))) GlobalFonts.registerFromPath(path.join(FONTS, f), family(f));
  fontsReady = true;
}

let make = createCanvas;
/** From here on every canvas paints nothing (core/dry.mjs): the film is run for its facts. */
export function runDry() { make = (w, h) => new DryCanvas(w, h); }
/** From here on every canvas only knows what it would hold (core/trace.mjs): the film is run to see what changed. */
export function runTraced() { make = (w, h) => new TraceCanvas(w, h); }

export function canvas(w, h) {
  return make(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

export class Frame {
  constructor() {
    registerFonts();
    this.cv = canvas(W, H);
    this.ctx = this.cv.getContext('2d');
    this.light = canvas(W * LIGHT_SCALE, H * LIGHT_SCALE);
    this.lx = this.light.getContext('2d');
    this.scratch = canvas(W * 0.5, H * 0.5);
    this.sx = this.scratch.getContext('2d');
    this.glowCv = canvas(W * LIGHT_SCALE, H * LIGHT_SCALE);
    this.gx = this.glowCv.getContext('2d');
    this.glowCv2 = canvas(W * LIGHT_SCALE, H * LIGHT_SCALE);
    this.gx2 = this.glowCv2.getContext('2d');
  }

  begin() {
    const { ctx } = this;
    // blank, and every setting (pen, font, dashes) back to its default: nothing of an earlier frame stays
    for (const c of [ctx, this.lx, this.sx, this.gx, this.gx2]) c.reset();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    this.facts = facts(); // what this frame shows (stage/facts.mjs)
    this.lit = null; // the light the place sets (stage/light.mjs)
    this.subjects = []; // who is on screen this frame: puppets (stage/puppet.mjs) and appear()
  }

  /** Run `draw(ctx)` on the main canvas and again, scaled down, on the light canvas. */
  /**
   * Say that a character is on screen though no puppet of theirs is drawn: the moon's face is
   * Chandra, a jyotirlinga is Shiva, a shadow on the cloth is whoever casts it. (x, y, r) is
   * where, in `ctx`'s current transform; with no place the whole frame. The continuity check
   * reads it; a thumbnail frames only puppets and creatures (key): a creature gives `reach`, the points
   * its body comes to.
   */
  appear(ctx, id, x = null, y = null, r = 80, { alpha = 1, reach = null } = {}) {
    if (!this.subjects || alpha < 0.3) return;
    if (x == null) {
      this.subjects.push({ id, box: [0, 0, W, H], headC: [W / 2, H / 2], headR: 0, alpha, key: false });
      return;
    }
    const m = ctx.getTransform();
    const cx = m.a * x + m.c * y + m.e, cy = m.b * x + m.d * y + m.f, rr = r * Math.hypot(m.a, m.b);
    const box = [cx - rr, cy - rr, cx + rr, cy + rr];
    for (const [px, py] of reach ?? []) {
      const u = m.a * px + m.c * py + m.e, v = m.b * px + m.d * py + m.f;
      box[0] = Math.min(box[0], u); box[1] = Math.min(box[1], v); box[2] = Math.max(box[2], u); box[3] = Math.max(box[3], v);
    }
    this.subjects.push({ id, box, headC: [cx, cy], headR: rr, alpha, key: !!reach });
  }

  emissive(draw) {
    const { ctx, lx } = this;
    const m = ctx.getTransform();
    lx.save();
    lx.setTransform(m.a * LIGHT_SCALE, m.b * LIGHT_SCALE, m.c * LIGHT_SCALE, m.d * LIGHT_SCALE, m.e * LIGHT_SCALE, m.f * LIGHT_SCALE);
    lx.globalAlpha = ctx.globalAlpha;
    draw(lx, true);
    lx.restore();
  }

  /**
   * A soft halo behind a figure: draw its silhouette small, blur it there and add it back.
   * `draw(ctx)` must draw the figure with the main canvas's current transform in mind.
   */
  halo(draw, { color = '#ffd27a', radius = 14, alpha = 0.55, op = 'screen' } = {}) {
    const { ctx, gx, glowCv } = this;
    const m = ctx.getTransform();
    gx.setTransform(1, 0, 0, 1, 0, 0);
    gx.clearRect(0, 0, glowCv.width, glowCv.height);
    gx.save();
    gx.setTransform(m.a * LIGHT_SCALE, m.b * LIGHT_SCALE, m.c * LIGHT_SCALE, m.d * LIGHT_SCALE, m.e * LIGHT_SCALE, m.f * LIGHT_SCALE);
    draw(gx);
    gx.restore();
    gx.save();
    gx.globalCompositeOperation = 'source-in';
    gx.fillStyle = color;
    gx.fillRect(0, 0, glowCv.width, glowCv.height);
    gx.restore();
    const { gx2, glowCv2 } = this;
    gx2.setTransform(1, 0, 0, 1, 0, 0);
    gx2.clearRect(0, 0, glowCv2.width, glowCv2.height);
    gx2.filter = `blur(${(radius * LIGHT_SCALE).toFixed(2)}px)`;
    gx2.drawImage(glowCv, 0, 0);
    gx2.filter = 'none';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = op;
    ctx.globalAlpha = alpha;
    ctx.drawImage(glowCv2, 0, 0, W, H);
    ctx.restore();
  }
}
