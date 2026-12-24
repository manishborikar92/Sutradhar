// What the film's shots and its staging trials share: the places, the cast, and the moon with his own disc
// behind his head. It is one disc all through: as full as he is well, and the light of every place he is in.
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { drawDark } from '../../theatre/stage/light.mjs';
import { nightSea, nearDunes, moonDark } from '../../theatre/sets/nightsea.mjs';
import { starTerrace, openSky, lensClouds } from '../../theatre/sets/starterrace.mjs';
import { sacrificeHall } from '../../theatre/sets/sacrificehall.mjs';
import { farmland } from '../../theatre/sets/farmland.mjs';
import { moonDisc, behindHead, litOf } from '../../theatre/props/moon.mjs';
import { player, put, poseOf, seg } from '../../theatre/actions/common.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

export const BARE = { hold: { F: null, B: null } };
export const TURNED = { flip: true, seed: 5 };
/** The phases of his illness: whole, bitten, a sliver, all but gone. */
export const WHOLE = 0.5, HALF = 0.76, SLIVER = 0.93, GONE = 0.965;
/** Where they stand on the shore: he on the left at the water's edge, whoever comes to him on the right. */
export const G = 1540;

export const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };
const opt = (o, t, F, sh) => (typeof o === 'function' ? o(t, F, sh) : o);

/** A shot on the shore at Prabhasa. dark: how far the night goes black as the moon fails. */
export const shore = (o, draw, { dark = 0.34, dunes = [-1, 1] } = {}) => (fr, t, F, sh) => {
  const p = { ground: 1450, ...opt(o, t, F, sh) }, light = p.light ?? litOf(p.phase ?? 0.5);
  frame(fr, sh, t); nightSea(fr, t, p); draw(fr, t, F, sh); if (dunes.length) nearDunes(fr, t, { sides: dunes }); moonDark(fr, light, dark);
};
/** A shot on the terrace of the moon's house. */
export const house = (o, draw, { dark = 0.4 } = {}) => (fr, t, F, sh) => { const p = { ground: 1450, ...opt(o, t, F, sh) }; frame(fr, sh, t); starTerrace(fr, t, p); draw(fr, t, F, sh); moonDark(fr, p.light ?? 1, dark); };
/** A shot in the open sky. */
export const sky = (o, draw, { dark = 0.28, lens = true } = {}) => (fr, t, F, sh) => { const p = { ground: 1450, ...opt(o, t, F, sh) }; frame(fr, sh, t); openSky(fr, t, p); draw(fr, t, F, sh); if (lens && p.ground != null) lensClouds(fr, t); moonDark(fr, p.light ?? 1, dark); };
/** A shot in Daksha's hall. */
export const hall = (o, draw) => (fr, t, F, sh) => { frame(fr, sh, t); sacrificeHall(fr, t, { ground: 1450, ...opt(o, t, F, sh) }); draw(fr, t, F, sh); };
/** A shot in the fields. */
export const field = (o, draw, { dark = 0.3 } = {}) => (fr, t, F, sh) => { const p = { ground: 1450, ...opt(o, t, F, sh) }; frame(fr, sh, t); farmland(fr, t, p); draw(fr, t, F, sh); moonDark(fr, litOf(p.phase ?? 0.5), dark); };

/** Someone of the cast on their own: who, where, how big, what they do. */
export const one = (fr, t, rig, x, ground, scale, o = {}) => { const p = player(rig, x, ground, scale, o); return put(fr, p, poseOf(p, t)); };

/** His disc behind the head of a pose. */
export function disc(fr, rig, pose, phase, { size = 150, ...o } = {}) {
  const b = behindHead(rig, pose, size); at(fr.ctx, ...b.at, (c) => moonDisc(fr, c, b.r, phase, { glow: 0.75, ...o }));
}
/** The dark he goes into himself, as his light goes. */
export const shaded = (fr, rig, pose, phase, most = 0.34) => drawDark(fr, rig, pose, '#141b3c', most * (1 - litOf(phase)) ** 1.4);
/** Chandra with his disc. phase: how much of it he has left. */
export function moon(fr, t, F, x, ground, scale, phase, { size, ill = 0, most, ...o } = {}) {
  const p = player(F.C, x, ground, scale, o), pose = poseOf(p, t);
  disc(fr, F.C, pose, phase, { ill, ...(size ? { size } : {}) }); put(fr, p, pose); shaded(fr, F.C, pose, phase, most); return pose;
}

export const rigs = () => ({ C: humanoid(CAST.chandra), R: humanoid(CAST.rohini), D: humanoid(CAST.daksha), B: humanoid(CAST.brahma), Sh: humanoid(CAST.shiva), N: Array.from({ length: 26 }, (_, k) => humanoid(CAST.nakshatra(k))), V: [0, 1, 2, 3].map((k) => humanoid(CAST.deva(k))), man: humanoid(CAST.villager), woman: humanoid(CAST.villagerWoman), cow: CAST.cow() });
export { seg, player, frame, litOf };
