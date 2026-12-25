// What the film's shots and its staging trials share: the places, the cast, and the two brothers on foot and on
// the wing. One light runs through it: in the memory the sun is above them, on the mountain it stands low over
// the sea on the right. Sampati comes out of the cave on the left; the monkeys sit on the right, before the sea.
import { W, H } from '../../theatre/core/frame.mjs';
import { drift, lerp, clamp } from '../../theatre/core/math.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { drawDark } from '../../theatre/stage/light.mjs';
import { creature } from '../../theatre/stage/puppet.mjs';
import { player, put, poseOf, seg } from '../../theatre/actions/common.mjs';
import { seaCliff, nearCliff } from '../../theatre/sets/seacliff.mjs';
import { sunSky, rushing, embers } from '../../theatre/sets/sunsky.mjs';
import { lankaIsle, ashokaGrove } from '../../theatre/sets/lanka.mjs';
import { nearSun, solarWind, solarProbe } from '../../theatre/sets/nearsun.mjs';
import { forest, canopy } from '../../theatre/sets/forest.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

/** Where they stand on the ledge. */
export const G = 1450;
export const TURNED = { flip: true, seed: 5 };
export const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };
const opt = (o, t, F, sh) => (typeof o === 'function' ? o(t, F, sh) : o);

/** A shot on the ledge over the sea. The light stands at the right edge, so it falls on everyone from one side. */
export const cliff = (o, draw, { lens = [-1, 1] } = {}) => (fr, t, F, sh) => { frame(fr, sh, t); seaCliff(fr, t, { ground: G, sun: [1090, 880], ...opt(o, t, F, sh) }); draw(fr, t, F, sh); if (lens.length) nearCliff(fr, t, { sides: lens }); };
/** A shot in the sky under the sun. */
export const sky = (o, draw) => (fr, t, F, sh) => { frame(fr, sh, t); sunSky(fr, t, opt(o, t, F, sh)); draw(fr, t, F, sh); };
export const isle = (o, draw = () => {}) => (fr, t, F, sh) => { frame(fr, sh, t); lankaIsle(fr, t, opt(o, t, F, sh)); draw(fr, t, F, sh); };
export const grove = (o, draw) => (fr, t, F, sh) => { frame(fr, sh, t); ashokaGrove(fr, t, { ground: G, ...opt(o, t, F, sh) }); draw(fr, t, F, sh); };
export const space = (o, draw) => (fr, t, F, sh) => { frame(fr, sh, t); nearSun(fr, t, opt(o, t, F, sh)); draw(fr, t, F, sh); };
export const wood = (o, draw) => (fr, t, F, sh) => { frame(fr, sh, t); forest(fr, t, { ground: G, ...opt(o, t, F, sh) }); draw(fr, t, F, sh); canopy(fr, t); };

/** Someone of the cast on their own: who, where, how big, what they do (a pose of its own may be given for `keys`). */
export const one = (fr, t, rig, x, ground, scale, o = {}) => { const k = o.keys, p = player(rig, x, ground, scale, k?.j ? { ...o, keys: [[0, k]] } : o); return put(fr, p, poseOf(p, t)); };

/** Sampati on his feet: breathing, his head looking about a little. nod: the head let down (+) or raised (-), in degrees. */
export function perch(fr, t, F, x, ground, scale, { burn = 1, grow = 0, open = 0, nod = 0, lean = 0, shake = 0, flip = false, face = {}, beak = 0, dark = 0, ...o } = {}) {
  const s = Math.sin(t * 47) * 2.4 * shake, b = drift(7, t, 0.32) * 3;
  const j = { neck: 200 + nod * 0.55 + b * 0.5 + s, head: -200 + nod * 0.45 + b * 0.6 - s * 1.6, body: lean };
  const q = creature(fr, F.S, { t, j, burn, grow, open, beak, lift: 1 + 0.02 * Math.sin(t * 1.7), bend: 6 * Math.sin(t * 1.3), face: { ...face, open: (face.open ?? 1) * blinkAt(t) } }, { x: x + s * 0.8 * scale, ground, scale, flip, ...o });
  if (dark > 0) drawDark(fr, F.S, q, '#07070d', dark);
  return q;
}
const blinkAt = (t) => { const q = ((t + 0.7) % 3.7 + 3.7) % 3.7; return q < 0.13 ? 0.1 : 1; };

/** One of the brothers on the wing. rate: beats a second, power: how hard he rows; limp: how far his wings trail up as he falls. */
export function fly(fr, t, rig, x, y, scale, { rate = 1.1, power = 0.6, phase = 0, rot = 0, limp = 0, nod = 0, burn = 0, grow = 0, face = {}, beak = 0, dark = 0, shadeOf = '#3a0f16', flip = false } = {}) {
  const s = Math.sin((t * rate + phase) * Math.PI * 2), up = lerp(-26 * s * power - 8, -58 + 7 * Math.sin(t * 7 + phase), limp), bend = lerp(14 - 20 * s * power, -34, limp);
  const pose = { t, j: { wingR: up, wingL: -up, neck: 184 + 3 * s + nod, head: -184 + nod * 0.6 + drift(9, t, 0.4) * 4 }, lift: lerp(1 - 0.3 * power * Math.max(0, Math.cos((t * rate + phase) * Math.PI * 2)), 0.72, limp), bend, burn, grow, beak, face: { ...face, open: (face.open ?? 1) * blinkAt(t + phase * 3) } };
  const q = creature(fr, rig, pose, { x, ground: y + 16 * s * power * scale, scale, rot, flip, aloft: true });
  if (dark > 0) drawDark(fr, rig, q, shadeOf, dark);
  return q;
}

/** The shade under spread wings: a soft wedge that keeps the light off whoever is below. */
export function shadeUnder(fr, x, y, w, len, k) {
  if (k <= 0) return; const c = fr.ctx, g = c.createLinearGradient(0, y, 0, y + len);
  g.addColorStop(0, `rgba(52,8,14,${0.72 * k})`); g.addColorStop(0.7, `rgba(52,8,14,${0.42 * k})`); g.addColorStop(1, 'rgba(52,8,14,0)');
  c.save(); c.filter = 'blur(26px)'; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + 60, x + w, y); c.lineTo(x + w * 1.2, y + len); c.lineTo(x - w * 1.2, y + len); c.closePath(); c.fillStyle = g; c.fill(); c.restore();
}

/** The party of monkeys: [which, x, dy, scale, keys?] each, all turned to the bird. */
export function party(fr, t, F, list, keys, o = {}) {
  for (const [k, x, dy = 0, s = 0.8] of list) one(fr, t, F.V[k % 4], x, G + dy, s, { flip: true, seed: 11 + k * 3, keys: typeof keys === 'function' ? keys(k) : keys, ...o });
}

export const rigs = () => ({ S: CAST.sampatiStands(), Sf: CAST.sampatiFlies(), J: CAST.jatayuStands(), Jf: CAST.jatayuFlies(), A: humanoid(CAST.angada), Si: humanoid(CAST.sita), R: humanoid(CAST.nishakara), V: [0, 1, 2, 3].map((k) => humanoid(CAST.vanara(k))) });
export { seg, frame, player, put, poseOf, rushing, embers, solarWind, solarProbe, W, H, lerp, clamp, drift };
