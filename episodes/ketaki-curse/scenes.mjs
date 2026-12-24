// What the film's shots and its staging trials share: the places, the cast, and the flower in a hand.
// Brahma stands on the left, Vishnu on the right and the column between them, all through the film.
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { drawLit, drawDark } from '../../theatre/stage/light.mjs';
import { thing } from '../../theatre/stage/facts.mjs';
import { firstNight, pillar, nearRocks } from '../../theatre/sets/pillar.mjs';
import { courtyard, bilvaBranches, nearLamps } from '../../theatre/sets/courtyard.mjs';
import { ketakiFlower, fireDoor } from '../../theatre/props/column.mjs';
import { player, put, poseOf, seg, PALM } from '../../theatre/actions/common.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

export const BARE = { hold: { F: null, B: null } };
export const TURNED = { flip: true, seed: 5 };
export const EMPTY = { hold: { F: null, B: null, F2: null, B2: null } };
/** Where the column stands, where the two stand on either side of it, and where Shiva judges. */
export const X = 540, FOOT = 1290, G = 1365, J = 1430, S = 0.8, BX = 215, VX = 865;

export const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };

/** A shot on the first shore: the dark place, or with the column standing in it (o.fire). door: 0..1, parted. */
export const shore = (o, draw) => (fr, t, F, sh) => {
  const { x = X, foot = FOOT, w = 170, rise = 1, column = true, door = 0, doorAt = [x, 760], rx = 330, ry = 640, glow = 1, ...place } = typeof o === 'function' ? o(t, F, sh) : o;
  frame(fr, sh, t); firstNight(fr, t, { light: [x, 760], ground: 1280, ...place });
  if (place.fire > 0 && column && rise > 0) pillar(fr, t, x, foot, { w, rise, glow: glow * (1 - 0.75 * door) });
  if (door > 0) fireDoor(fr, fr.ctx, ...doorAt, t, { open: door, rx, ry });
  draw(fr, t, F, sh); nearRocks(fr, t, { warm: place.fire > 0.5 ? 1 : 0 });
};
/** A shot in the temple courtyard of today. */
export const court = (o, draw, { side = 1, lamps = [-1, 1], branches = true } = {}) => (fr, t, F, sh) => {
  frame(fr, sh, t); courtyard(fr, t, typeof o === 'function' ? o(t, F, sh) : o); draw(fr, t, F, sh); if (branches) bilvaBranches(fr, t, { side }); if (lamps.length) nearLamps(fr, t, { sides: lamps });
};

/** Someone of the cast on their own: who, where, how big, what they do. */
export const one = (fr, t, rig, x, ground, scale, o = {}) => { const p = player(rig, x, ground, scale, o); return put(fr, p, poseOf(p, t)); };

/** The Ketaki held by its stalk in a hand. pose: the body that holds it; size: the flower's height; a: its lean. */
export function inHand(fr, t, rig, pose, { side = 'F', size = 150, a = 0, wilt = 0, glow = 0.5 } = {}) {
  const [x, y] = rig.point(pose, `hand${side}`, PALM);
  at(fr.ctx, x, y, (c) => { c.rotate(a); c.translate(0, -size * 0.12); ketakiFlower(fr, c, size, t, { glow, wilt }); });
  thing(fr, { id: 'the-flower', kind: 'ketaki', where: 'hand', by: rig.identity.id, tip: [x, y], tail: [x, y] });
}
/** Brahma with the flower in his hand. */
export const withFlower = (fr, t, rig, x, ground, scale, { size = 170 * scale, a = 0.1, wilt = 0, ...o } = {}) => {
  const p = one(fr, t, rig, x, ground, scale, { ...o, hold: { F: null, ...(o.hold || {}) } }); inHand(fr, t, rig, p, { size, a, wilt }); return p;
};

/** The Ketaki by itself at a point, turned by a. */
export const flower = (fr, t, x, y, size, { a = 0, ...o } = {}) => at(fr.ctx, x, y, (c) => { c.rotate(a); ketakiFlower(fr, c, size, t, o); });

/** Brahma's swan and Vishnu's boar, lit like everyone else; they say whose shape it is. */
export function swanAt(fr, t, rig, x, y, scale, { flip = false, rate = 1.5, rot = 0 } = {}) {
  const f = CAST.flap(t * rate), pose = { ...f, t, root: { x, y: y + (f.bob || 0) * scale, scale, flip, rot } };
  drawLit(fr, rig, pose, { x, ground: y + 90 * scale, scale, aloft: true });
  const [hx, hy] = rig.point(pose, 'head', [6, -4]); fr.appear(fr.ctx, 'brahma', hx, hy, 44 * scale);
  return pose;
}
export function boarAt(fr, t, rig, x, ground, scale, { flip = false, rate = 2.2, still = 0, aloft = false, rot = null } = {}) {
  const d = CAST.dig(t * rate), j = Object.fromEntries(Object.entries(d.j).map(([k, v]) => [k, v * (1 - still)]));
  const pose = rig.plant({ j, t, root: { x, y: 0, scale, flip, rot: (rot ?? d.pitch * (1 - still)) * (flip ? -1 : 1) } }, ground);
  drawLit(fr, rig, pose, { x, ground, scale, aloft });
  const [hx, hy] = rig.point(pose, 'head', [36, -8]); fr.appear(fr.ctx, 'vishnu', hx, hy, 56 * scale);
  return pose;
}

/** Shiva seen inside his fire: first a dark shape against the light, then himself. */
export function within(fr, t, rig, x, ground, scale, { dark = 0, come = 1, ...o } = {}) {
  const p = player(rig, x, ground, scale, { aloft: true, ...o }), pose = poseOf(p, t);
  const c = fr.ctx; c.save(); c.globalAlpha *= come; put(fr, p, pose); drawDark(fr, rig, pose, '#2a1430', dark); c.restore();
  return pose;
}

export const rigs = () => ({
  B: humanoid(CAST.brahma), V: humanoid(CAST.vishnu), Sh: humanoid(CAST.shiva), W: humanoid(CAST.villagerWoman), boar: CAST.boar(), swan: CAST.swan(),
});
export { seg, player };
