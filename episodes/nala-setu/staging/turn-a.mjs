// The turn in the crowd: a light comes down on one of the sleepers.
import { film, chain } from '../../../theatre/film.mjs';
import { night, army, beam, one, DO, G, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'camp', focus: [560, 1220], zoom: 1.06, shot: 'wide', move: 'push', group: true }, night({ light: [600, 420] }, (fr, t, S) => {
  army(fr, t, S, [['b1', 120, -90, 0.7], ['v3', 250, -96, 0.68], ['b2', 925, -90, 0.7], ['v0', 800, -94, 0.68], ['v1', 360, -40, 0.76]], [[0, DO.dozes]]); beam(fr, 640, G + 6, 1);
  one(fr, t, S.N, 640, G - 10, 0.84, { seed: 9, flip: true, keys: [[0, { ...DO.dozes, face: { open: 1, brow: 'lift' } }]] }); army(fr, t, S, [['b0', 210, 30, 0.8], ['v2', 900, 34, 0.8]], [[0, DO.dozes]]);
}));

export default film({ seed: 20261230, plates, cast: rigs });
