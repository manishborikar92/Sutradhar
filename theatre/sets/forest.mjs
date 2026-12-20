// The banyan in the forest, late in the day: a hanging sun, hazy hills, a great tree with roots
// hanging from its branches, and the dry ground where the brothers drop in the shade.
import { W, H } from '../core/frame.mjs';
import { view } from '../stage/camera.mjs';
import { gradient, hang, sun, cloud, star, motes, glowDisc } from '../props/sky.mjs';
import { Tree, grassTuft, reeds } from '../props/flora.mjs';
import { INK, paint, curve } from '../rig/paint.mjs';
import { prng, rgba } from '../core/math.mjs';

export const FGROUND = 1500;

export class Forest {
  constructor(seed = 21) {
    this.seed = seed;
    this.tree = new Tree({ seed, kind: 'banyan', height: 1160, spread: 1.05, leaves: 420 });
    this.treeX = 360;
    this.fork = [this.treeX, FGROUND - 1160 * 0.47];
    const r = prng(seed);
    this.tufts = Array.from({ length: 22 }, () => ({ x: -400 + r() * 1800, y: FGROUND + 10 + r() * 380, s: 24 + r() * 26 }));
    this.far = Array.from({ length: 6 }, (_, i) => new Tree({ seed: seed + 10 + i, kind: 'peepal', height: 420 + r() * 140, spread: 0.7, leaves: 70 }));
    this.farX = this.far.map((_, i) => -200 + i * 330 + r() * 80);
  }

  draw(fr, t, cam, mood = {}, layers = {}) {
    const { ctx } = fr;
    view(ctx, cam, 0.05);
    ctx.fillStyle = gradient(ctx, 0, -400, 0, 1200, [[0, '#1d2a3e'], [0.5, '#4a5a62'], [0.85, '#b08a58'], [1, '#d9a860']]);
    ctx.fillRect(-800, -800, 2700, 2100);
    view(ctx, cam, 0.2);
    hang(ctx, 860, 360, 620, t, this.seed + 1, (c) => sun(c, 74, {}, t * 0.04), { swing: 1.2 });
    glowDisc(fr, ctx, 860, 360, 260, '#ffc870', 0.7);
    hang(ctx, 240, 520, 560, t, this.seed + 2, (c) => cloud(c, 280, {}, '#c2b392'), { swing: 0.8, speed: 0.2 });
    hang(ctx, 700, 640, 700, t, this.seed + 3, (c) => cloud(c, 200, {}, '#b7a888'), { swing: 0.8, speed: 0.25 });
    for (const [x, y, l] of [[100, 200, 260], [520, 160, 200], [1000, 120, 180]]) hang(ctx, x, y, l, t, this.seed + x, (c) => star(c, 12, {}), { swing: 2 });
    if (layers.sky) layers.sky(fr, 0.2);
    view(ctx, cam, 0.4);
    curve(ctx, [[-700, 1240], [-500, 1060], [-100, 1100], [300, 1020], [700, 1090], [1100, 1030], [1600, 1080], [1900, 1240]], true, 0.4);
    paint(ctx, '#55605a', {}, { width: 2.4 });
    view(ctx, cam, 0.6);
    this.far.forEach((tr, i) => { ctx.save(); ctx.translate(this.farX[i], 1380); ctx.globalAlpha = 0.85; tr.draw(ctx, t, { mono: '#33443a' }); ctx.restore(); });
    curve(ctx, [[-700, 1400], [-200, 1280], [400, 1320], [1000, 1270], [1900, 1400]], true, 0.4);
    paint(ctx, '#3d4a36', {}, { width: 2.4 });
    view(ctx, cam, 1);
    // ground
    ctx.beginPath(); ctx.moveTo(-1200, FGROUND); ctx.bezierCurveTo(0, FGROUND - 20, 800, FGROUND + 10, 2200, FGROUND - 10); ctx.lineTo(2200, 2600); ctx.lineTo(-1200, 2600); ctx.closePath();
    const eg = ctx.createLinearGradient(0, FGROUND, 0, 2400);
    eg.addColorStop(0, '#6a5a38'); eg.addColorStop(0.35, '#3e3422'); eg.addColorStop(1, '#17120b');
    ctx.fillStyle = eg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke();
    for (const g of this.tufts) { ctx.save(); ctx.translate(g.x, g.y); grassTuft(ctx, g.s, t, g.x, {}); ctx.restore(); }
    if (layers.behindTree) layers.behindTree(fr, 1);
    ctx.save(); ctx.translate(this.treeX, FGROUND);
    this.tree.draw(ctx, t, {}, { wind: 1, lit: 0.6 });
    ctx.restore();
    if (layers.mid) layers.mid(fr, 1);
    // dark front fronds
    fr.sx.setTransform(1, 0, 0, 1, 0, 0);
    fr.sx.clearRect(0, 0, fr.scratch.width, fr.scratch.height);
    const z = 1 + (cam.zoom - 1) * 1.35, cx = W / 2 + (cam.x - W / 2) * 1.35, cy = H / 2 + (cam.y - H / 2) * 1.35;
    fr.sx.setTransform(z * 0.5, 0, 0, z * 0.5, (W / 2 - cx * z) * 0.5, (H / 2 - cy * z) * 0.5);
    for (const [x, y, n, w, h] of [[-60, 2060, 24, 320, 460], [1160, 2100, 20, 280, 380]]) {
      fr.sx.save(); fr.sx.translate(x, y); reeds(fr.sx, n, w, h, t, this.seed + x, { mono: '#0f0c07' }); fr.sx.restore();
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'blur(5px)'; ctx.drawImage(fr.scratch, 0, 0, W, H); ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    motes(ctx, fr, t, this.seed + 5, { n: 30, color: '#ffe2a0' });
  }
}

export { rgba };
