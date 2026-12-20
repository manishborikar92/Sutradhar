// One cast member large on a plain warm stage, for checking faces, hands and cloth up close.
// node theatre/tools/closeup.mjs <id> <pose> <scale> <out.png> [face json]
import fs from 'node:fs';
import { Frame, W, H } from '../core/frame.mjs';
import { Finish } from '../core/post.mjs';
import { humanoid } from '../rig/humanoid.mjs';
import { POSES } from '../rig/poses.mjs';
import * as CAST from '../cast/pandavas.mjs';

const [id = 'yudhishthira', poseName = 'stand', sc = '1.6', out = '/home/user/exp/closeup.png', faceJson] = process.argv.slice(2);
const f = new Frame();
f.begin();
const { ctx } = f;
const g = ctx.createLinearGradient(0, 0, 0, H);
g.addColorStop(0, '#c9a77a'); g.addColorStop(1, '#6d5a44');
ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
const rig = humanoid(CAST[id]);
const P = POSES[poseName] || POSES.stand;
let pose = { ...P, root: { x: W / 2, y: 0, scale: Number(sc), ...(P.root || {}) }, face: faceJson ? JSON.parse(faceJson) : {} };
pose = rig.plant(pose, H - 60);
f.halo((c) => rig.draw(c, pose, { mono: '#fff' }), { color: '#ffcf7a', radius: 26, alpha: 0.4 });
rig.draw(ctx, pose, {});
new Finish(3).apply(f, 0, 0, {});
fs.writeFileSync(out, f.cv.toBuffer('image/png'));
