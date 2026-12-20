#!/usr/bin/env node
// A model sheet of characters from the cast library: each figure standing full length on a plain
// stage, and a close-up of each head beneath, finished in the house grade. Check a new or changed
// character here before casting it.
//
//   node theatre/tools/castsheet.mjs shiva,chandra,daksha out.png
//   node theatre/tools/castsheet.mjs "nakshatra(3)" out.png      a cast entry that takes an argument
import fs from 'node:fs';
import { Frame, W, H } from '../core/frame.mjs';
import { Finish } from '../core/post.mjs';
import { humanoid } from '../rig/humanoid.mjs';
import { POSES } from '../rig/poses.mjs';
import * as CAST from '../cast/index.mjs';

const [list, out] = process.argv.slice(2);
if (!list || !out) {
  console.error('usage: node theatre/tools/castsheet.mjs <name,name,...> <out.png>');
  process.exit(2);
}
const identity = (name) => {
  const m = name.match(/^(\w+)\((\d+)\)$/);
  const v = CAST[m ? m[1] : name];
  if (v === undefined) throw new Error(`no character ${name} in theatre/cast`);
  return typeof v === 'function' ? v(m ? Number(m[2]) : 0) : v;
};
// only figures the humanoid rig draws (animals and props draw themselves, and are left off the sheet)
const isFigure = (v) => v && typeof v === 'object' && !Array.isArray(v) && ('face' in v || 'hair' in v || 'body' in v);
const names = list.split(',').filter((n) => {
  const ok = isFigure(identity(n));
  if (!ok) console.error(`left off the sheet (not a humanoid figure): ${n}`);
  return ok;
});
if (!names.length) { console.error('no humanoid figures to draw'); process.exit(3); }
const f = new Frame();
f.begin();
const { ctx } = f;
const g = ctx.createLinearGradient(0, 0, 0, H);
g.addColorStop(0, '#1b2840'); g.addColorStop(0.6, '#3c4a52'); g.addColorStop(1, '#2a2418');
ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
const col = W / names.length, scale = Math.min(0.8, 1.6 / names.length + 0.2);
names.forEach((name, i) => {
  const rig = humanoid(identity(name));
  const x = col * (i + 0.5);
  // full length
  let pose = rig.plant({ ...POSES.stand, root: { x, y: 0, scale } }, 1100);
  f.halo((c) => rig.draw(c, pose, { mono: '#fff' }), { color: '#ffcf7a', radius: 22, alpha: 0.45 });
  rig.draw(ctx, pose, {});
  // the head, close
  pose = rig.plant({ ...POSES.stand, root: { x: 0, y: 0, scale: 1 } }, 0);
  const [hx, hy] = rig.point(pose, 'head', [10, -40]);
  const z = Math.max(1.1, Math.min(2.4, (col * 0.9) / 180));
  ctx.save();
  ctx.beginPath(); ctx.rect(col * i + 6, 1200, col - 12, 640); ctx.clip();
  ctx.setTransform(z, 0, 0, z, x - hx * z, 1430 - hy * z);
  rig.draw(ctx, pose, {});
  ctx.restore();
  ctx.font = `${Math.round(Math.min(28, col / 6))}px "Poppins"`; ctx.fillStyle = '#f4e6c8'; ctx.textAlign = 'center';
  ctx.fillText(name, x, 1880);
});
new Finish(3).apply(f, 0, 0, {});
fs.writeFileSync(out, f.cv.toBuffer('image/png'));
console.log(out);
