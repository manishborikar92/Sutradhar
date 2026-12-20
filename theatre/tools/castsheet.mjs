// Draw every cast member in a few poses on a plain stage, finished, for a quick look.
import fs from 'node:fs';
import { Frame, W, H } from '../core/frame.mjs';
import { Finish } from '../core/post.mjs';
import { humanoid } from '../rig/humanoid.mjs';
import { POSES } from '../rig/poses.mjs';
import * as CAST from '../cast/pandavas.mjs';

const f = new Frame();
const fin = new Finish(3);
f.begin();
const { ctx } = f;
const g = ctx.createLinearGradient(0, 0, 0, H);
g.addColorStop(0, '#1b2840'); g.addColorStop(0.6, '#3c4a52'); g.addColorStop(1, '#2a2418');
ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
const ids = ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva', 'dharma'];
const poses = process.argv[2] ? process.argv[2].split(',') : ['stand', 'standHold', 'namaste', 'point', 'stand', 'onLeg'];
ids.forEach((name, i) => {
  const rig = humanoid(CAST[name]);
  const col = i % 3, row = Math.floor(i / 3);
  const P = POSES[poses[i]] || POSES.stand;
  let pose = { ...P, root: { x: 190 + col * 350, y: 0, scale: 0.62, ...(P.root || {}) } };
  if (name === 'bhima') pose.hold = { F: 'mace' };
  if (name === 'arjuna') pose.hold = { B: 'bow' };
  pose = rig.plant(pose, 860 + row * 640);
  f.halo((c) => rig.draw(c, pose, { mono: '#fff' }), { color: '#ffcf7a', radius: 26, alpha: 0.5 });
  rig.draw(ctx, pose, {});
});
fin.apply(f, 0, 0, {});
fs.writeFileSync(process.argv[3] || '/home/user/exp/cast.png', f.cv.toBuffer('image/png'));
console.log('ok');
