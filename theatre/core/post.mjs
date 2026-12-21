// The finish every frame gets: bloom from the light layer, a warm grade, paper and grain, and the
// heavy lamp-lit vignette of a night stage.
import { canvas, W, H, LIGHT_SCALE } from './frame.mjs';
import { prng, noise1 } from './math.mjs';

function valueNoiseTile(size, seed, octaves, falloff = 0.5) {
  const cv = canvas(size, size);
  const cx = cv.getContext('2d');
  const img = cx.createImageData(size, size);
  const r = prng(seed);
  const grids = [];
  for (let o = 0; o < octaves; o++) {
    const n = 4 << o;
    const g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = r();
    grids.push([n, g]);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0, amp = 1, tot = 0;
      for (const [n, g] of grids) {
        const fx = (x / size) * n, fy = (y / size) * n;
        const ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = fx - ix, ty = fy - iy;
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const at = (a, b) => g[((b % n) * n) + (a % n)];
        const a = at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx;
        const b = at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx;
        v += (a * (1 - sy) + b * sy) * amp;
        tot += amp;
        amp *= falloff;
      }
      v /= tot;
      const i = (y * size + x) * 4;
      const c = Math.round(v * 255);
      img.data[i] = c; img.data[i + 1] = c; img.data[i + 2] = c; img.data[i + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  return cv;
}

/** Paper: soft mottling plus fine fibres, as an overlay tile. */
export function makePaper(seed = 11) {
  const size = 512;
  const base = valueNoiseTile(size, seed, 5, 0.55);
  const cx = base.getContext('2d');
  const r = prng(seed + 1);
  cx.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI, l = 4 + r() * 18;
    cx.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
    cx.lineWidth = 0.6 + r() * 0.8;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 4, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 4, x + Math.cos(a) * l, y + Math.sin(a) * l);
    cx.stroke();
  }
  return base;
}

export function makeStains(seed = 23) {
  return valueNoiseTile(256, seed, 3, 0.6);
}

export function makeGrain(seed = 5, n = 6) {
  const tiles = [];
  for (let k = 0; k < n; k++) {
    const size = 256;
    const cv = canvas(size, size);
    const cx = cv.getContext('2d');
    const img = cx.createImageData(size, size);
    const r = prng(seed * 97 + k);
    for (let i = 0; i < size * size; i++) {
      const v = 128 + ((r() + r() + r()) / 3 - 0.5) * 255 * 0.9;
      img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    tiles.push(cv);
  }
  return tiles;
}

export class Finish {
  constructor(seed = 1) {
    this.paper = makePaper(seed + 11);
    this.stains = makeStains(seed + 23);
    this.grain = makeGrain(seed + 5);
    this.bloomCv = canvas(W * LIGHT_SCALE, H * LIGHT_SCALE);
    this.bx = this.bloomCv.getContext('2d');
  }

  /**
   * opts: bloom (0..1), vignette (0..1), focus [x, y] (0..1 of frame, where the lamp pool sits),
   * warmth (0..1), fade (0..1 to black), flash (0..1 to warm white).
   */
  apply(frame, t, fi, opts = {}) {
    const { ctx } = frame;
    const o = { bloom: 0.75, vignette: 0.85, focus: [0.5, 0.48], warmth: 0.5, fade: 0, flash: 0, paper: 1, coarse: 0, flicker: 0, lift: 0, ...opts };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.filter = 'none';

    // bloom: the glowing things, blurred twice at quarter size and added back
    const { bx, bloomCv } = this;
    bx.setTransform(1, 0, 0, 1, 0, 0);
    bx.clearRect(0, 0, bloomCv.width, bloomCv.height);
    bx.filter = 'blur(5px)';
    bx.drawImage(frame.light, 0, 0);
    bx.filter = 'blur(14px)';
    bx.globalCompositeOperation = 'lighter';
    bx.drawImage(frame.light, 0, 0);
    bx.globalCompositeOperation = 'source-over';
    bx.filter = 'none';
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = o.bloom;
    ctx.drawImage(bloomCv, 0, 0, W, H);

    // warm grade: a soft-light ochre wash, then slightly lifted, brownish blacks
    ctx.globalAlpha = 0.28 * o.warmth;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = '#c7964f';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgb(20,15,9)';
    ctx.fillRect(0, 0, W, H);

    // the lamp pool and the vignette
    const [fx, fy] = o.focus;
    const g = ctx.createRadialGradient(fx * W, fy * H, H * 0.16, W * 0.5, H * 0.5, H * 0.72);
    g.addColorStop(0, 'rgba(12,7,3,0)');
    g.addColorStop(0.55, `rgba(12,7,3,${0.35 * o.vignette})`);
    g.addColorStop(1, `rgba(8,5,2,${0.92 * o.vignette})`);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const lg = ctx.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, `rgba(8,5,2,${0.35 * o.vignette})`);
    lg.addColorStop(0.18, 'rgba(8,5,2,0)');
    lg.addColorStop(0.8, 'rgba(8,5,2,0)');
    lg.addColorStop(1, `rgba(8,5,2,${0.55 * o.vignette})`);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);

    // lift: a warm haze screened over the frame raises the blacks, the references' hazy look
    if (o.lift > 0) {
      ctx.globalAlpha = o.lift;
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = '#4a3624';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // paper: big soft stains multiplied, fine fibres overlaid; the sheet itself never moves
    if (o.paper > 0) {
      ctx.globalAlpha = 0.12 * o.paper;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(this.stains, 0, 0, W, H);
      ctx.globalAlpha = 0.30 * o.paper;
      ctx.globalCompositeOperation = 'overlay';
      const pat = ctx.createPattern(this.paper, 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }

    // film grain, a new tile and offset each frame
    const tile = this.grain[fi % this.grain.length];
    const ox = Math.floor((noise1(3, fi * 0.71) * 0.5 + 0.5) * 256);
    const oy = Math.floor((noise1(9, fi * 0.53) * 0.5 + 0.5) * 256);
    ctx.globalAlpha = 0.16;
    ctx.globalCompositeOperation = 'overlay';
    ctx.translate(-ox, -oy);
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, W + 256, H + 256);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // coarse grain: the same noise three times larger, so the frame boils softly the way the
    // references' printed, filmed-paper look does (fine grain alone vanishes on a phone screen)
    if (o.coarse > 0) {
      const t2 = this.grain[(fi + 3) % this.grain.length];
      ctx.globalAlpha = 0.11 * o.coarse;
      ctx.globalCompositeOperation = 'overlay';
      ctx.imageSmoothingEnabled = true;
      ctx.setTransform(3, 0, 0, 3, -oy, -ox);
      ctx.fillStyle = ctx.createPattern(t2, 'repeat');
      ctx.fillRect(0, 0, W / 3 + 256, H / 3 + 256);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    // the lamps breathe: a slow, slight flicker of the whole exposure
    if (o.flicker > 0) {
      const f = noise1(17, fi * 0.21) * 0.5 + noise1(29, fi * 0.9) * 0.2;
      ctx.globalAlpha = Math.abs(f) * 0.06 * o.flicker;
      ctx.globalCompositeOperation = f > 0 ? 'screen' : 'multiply';
      ctx.fillStyle = f > 0 ? '#ffd9a0' : '#5a4030';
      ctx.fillRect(0, 0, W, H);
    }

    if (o.flash > 0) {
      ctx.globalAlpha = o.flash;
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(0, 0, W, H);
    }
    if (o.fade > 0) {
      ctx.globalAlpha = o.fade;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#050302';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }
}
