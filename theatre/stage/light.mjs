// The one rule for shadows, and a puppet that belongs to the light it stands in. A place says where its
// light is (`moonlight`); from then on every puppet of that frame casts its own shadow from its own
// feet, towards the viewer and away from the light, always at the same strength.
import { canvas, W, H, LIGHT_SCALE } from '../core/frame.mjs';
import { clamp, rgba } from '../core/math.mjs';
import { unit } from './facts.mjs';

export const STRENGTH = 0.8;

/** Light this frame from a stage point behind the figures (the moon, the sun, a fire). */
export function moonlight(fr, at, { rim = '#ffe2a0', shade = [12, 16, 40], warm = 0.35 } = {}) {
  fr.lit = { at, rim, shade, warm };
  if (fr.facts) fr.facts.light = at.map(Math.round);
}

/** Where a figure's shadow falls: from its feet, away from the light, longer the further aside it is. */
export function castOf(x, ground, light) {
  const d = x - light[0];
  return { from: d < 0 ? 1 : -1, lean: clamp(Math.abs(d) / 900, 0.3, 0.6), strength: STRENGTH, foot: [x, ground] };
}

const SOFT = 0.25; // what is blurred is drawn this small and enlarged: it looks the same and takes a tenth of the time
// Shared by every figure of every frame, so each is reset() whole before it is drawn on: a copy made smaller
// also takes in the pixels just outside the part it copies, and what an earlier frame left there would show.
let F, FX, M, MX, B, BX, D, DX;
function sheets() {
  if (!F) { F = canvas(W, H); FX = F.getContext('2d'); M = canvas(W, H); MX = M.getContext('2d'); B = canvas(W * SOFT, H * SOFT); BX = B.getContext('2d'); D = canvas(W * SOFT, H * SOFT); DX = D.getContext('2d'); }
}

/** A figure in the place's light: its shadow, then itself with a shaded far side and a lit rim. Only a
 * story about the shadow itself gives it another's shape: shadow = { rig, story: 'why' }. One who is
 * `aloft`, in the air, casts none. */
export function drawLit(fr, rig, pose, { x, ground, scale, shadow = null, aloft = false }) {
  if (shadow && !shadow.story) throw new Error('a shadow of someone else needs its story: { rig, story }');
  const caster = shadow?.rig ?? rig;
  const { ctx: c, lit } = fr, m = c.getTransform(), k = Math.hypot(m.a, m.b), u = unit(rig, pose), { from, lean, strength } = castOf(x, ground, lit.at);
  if (fr.facts && !aloft) fr.facts.shadows.push({ id: rig.identity?.id ?? '', of: caster.identity?.id ?? '', story: shadow?.story ?? null, foot: [Math.round(x), Math.round(ground)], from, lean, strength });
  sheets();
  // only the part of the frame the figure and its shadow can reach is worked on: what is held over the head too
  const px = m.a * x + m.c * ground + m.e, py = m.b * x + m.d * ground + m.f, reach = (rig.reach ?? 460) * u * k; // a rig wider than a person says so
  const x0 = Math.floor(clamp(px - reach, 0, W)), x1 = Math.ceil(clamp(px + reach, 0, W)), y0 = Math.floor(clamp(py - Math.max(940, rig.reach ?? 0) * u * k, 0, H)), y1 = Math.ceil(clamp(py + Math.max(260, aloft ? rig.reach ?? 0 : 0) * u * k, 0, H));
  const box = [x0, y0, x1 - x0, y1 - y0];
  if (box[2] < 2 || box[3] < 2) return;
  const lay = (to, img, ox = 0, oy = 0) => to.drawImage(img, ...box, x0 + ox, y0 + oy, box[2], box[3]);
  // a silhouette drawn small and soft, laid under the figure: its shadow, then the light round its edge
  const soft = (paint, blur, alpha) => {
    BX.reset(); paint(BX); DX.reset(); DX.filter = `blur(${(blur * SOFT).toFixed(2)}px)`; DX.drawImage(B, 0, 0); DX.filter = 'none';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= alpha; c.drawImage(D, 0, 0, W, H); c.restore();
  };
  if (!aloft) soft((b) => { b.setTransform(SOFT, 0, 0, SOFT, 0, 0); b.transform(m.a, m.b, m.c, m.d, m.e, m.f); b.transform(1, 0, lean * from, -0.3, -lean * from * ground, ground * 1.3); caster.draw(b, pose, { mono: '#060805' }); }, 7 * k, strength);
  // the figure, its side away from the light in shade, warm from below
  FX.reset(); FX.setTransform(m); rig.draw(FX, pose, {});
  FX.setTransform(1, 0, 0, 1, 0, 0); FX.globalCompositeOperation = 'source-atop';
  const w = 300 * scale * k, dark = lit.shade.join(',');
  let g = FX.createLinearGradient(px - from * w * 0.5, 0, px + from * w * 0.5, 0);
  g.addColorStop(0, `rgba(${dark},0.6)`); g.addColorStop(0.55, `rgba(${dark},0.12)`); g.addColorStop(1, 'rgba(255,220,150,0.16)');
  FX.fillStyle = g; FX.fillRect(...box);
  g = FX.createLinearGradient(0, py, 0, py - 420 * scale * k);
  g.addColorStop(0, rgba('#ff9a3c', lit.warm)); g.addColorStop(1, 'rgba(255,154,60,0)');
  FX.fillStyle = g; FX.fillRect(...box);
  // the rim: the silhouette less itself moved away from the light
  const o = 6 * scale * k;
  MX.reset(); lay(MX, F); MX.globalCompositeOperation = 'source-in'; MX.fillStyle = lit.rim; MX.fillRect(...box);
  MX.globalCompositeOperation = 'destination-out'; lay(MX, F, -from * o, o * 0.7);
  if (rig.reach) { // wide wings cross the frame's edge, and where the frame cuts them is not an edge of theirs
    const s = Math.ceil(o) + 1;
    if (from > 0 && x1 === W) MX.clearRect(W - s, 0, s, H);
    if (from < 0 && x0 === 0) MX.clearRect(0, 0, s, H);
    if (y0 === 0) MX.clearRect(0, 0, W, s);
  }
  soft((b) => { b.drawImage(F, ...box, x0 * SOFT, y0 * SOFT, box[2] * SOFT, box[3] * SOFT); b.globalCompositeOperation = 'source-in'; b.fillStyle = 'rgb(255,214,140)'; b.fillRect(0, 0, B.width, B.height); }, 17, 0.5);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); lay(c, F);
  c.globalCompositeOperation = 'screen'; c.globalAlpha *= 0.95; lay(c, M); c.restore();
  const l = fr.lx, q = LIGHT_SCALE, small = (img) => l.drawImage(img, ...box, x0 * q, y0 * q, box[2] * q, box[3] * q);
  l.save(); l.setTransform(1, 0, 0, 1, 0, 0);
  l.globalCompositeOperation = 'destination-out'; l.globalAlpha = 0.9; small(F);
  l.globalCompositeOperation = 'source-over'; l.globalAlpha = 0.5; small(M); l.restore();
}

/** A figure just drawn with drawLit, darkened to a flat shape against a light behind it: amount 1 is all
 * dark, 0 the figure as it is. Its outline is the figure's own, with all it wears, so it never changes shape. */
export function drawDark(fr, rig, pose, color, amount = 1) {
  if (amount <= 0) return;
  const { ctx: c } = fr; sheets();
  FX.reset(); FX.setTransform(c.getTransform()); rig.draw(FX, pose, {});
  FX.setTransform(1, 0, 0, 1, 0, 0); FX.globalCompositeOperation = 'source-in'; FX.fillStyle = color; FX.fillRect(0, 0, W, H);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= amount; c.drawImage(F, 0, 0); c.restore();
}
