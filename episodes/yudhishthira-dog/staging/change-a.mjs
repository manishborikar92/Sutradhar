// The change beside him: his hand is on the dog, the light comes up under it, and then the hand rests on nothing.
import { film, chain } from '../../../theatre/film.mjs';
import { gold, one, dogAt, sideOf, dogPose, car, rigs, seg, haloRings, glowDisc, godRays, lerp } from '../scenes.mjs';

const { plates, plate } = chain();
const INDRA = { hold: { F: null, B: 'vajra' } };
plate(0, { place: 'summit', focus: [580, 1230], zoom: 1.34, shot: 'full', move: 'pull', group: true }, gold({ ground: 1500, moon: [600, 430], peak: 760, shape: 15 }, (fr, t, S) => {
  const k = seg(t, 90.6, 92.7), c = fr.ctx, d = { sit: 1, up: 30 }, KNEEL = { j: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70, torso: 17, head: 9 - 24 * k, armB: 6, foreB: -26, armF: -60, foreF: -10 }, face: { open: 1, lookY: 0.4 - 0.9 * k, look: 1, brow: 'lift' } };
  glowDisc(fr, c, 630, 1470, 300 + 420 * k, '#ffe6a8', 0.25 + 0.75 * k); one(fr, t, S.Y, 400, 1620, 1.1, { keys: [[0, KNEEL]], touch: sideOf(S, dogPose(S, t, 608, 1646, 1.1, d), [2, -34]) });
  dogAt(fr, t, S, 608, 1646, 1.1, { ...d, alpha: 1 - seg(k, 0.55, 0.95) }); haloRings(c, 640, 1440, 190 + 160 * k, t, { alpha: 0.7 * k }); glowDisc(fr, c, 640, 1440, 260 * k, '#fffbe8', k);
}));

export default film({ seed: 20261226, plates, cast: rigs });
