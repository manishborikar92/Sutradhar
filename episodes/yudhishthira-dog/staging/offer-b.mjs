// The opening from behind the dog: it is large and near, and heaven stands small beyond it.
import { film, chain } from '../../../theatre/film.mjs';
import { gold, one, dogAt, sideOf, dogPose, car, rigs, seg, haloRings, glowDisc, godRays, lerp } from '../scenes.mjs';

const { plates, plate } = chain();
const INDRA = { hold: { F: null, B: 'vajra' } };
plate(0, { place: 'summit', focus: [540, 1100], zoom: 1.06, shot: 'wide', move: 'push', group: true }, gold({ ground: 1330, moon: [600, 430], peak: 330, shape: 15 }, (fr, t, S) => {
  car(fr, t, S, 850, 1390, 0.42, [[S.I, 0, INDRA]]); one(fr, t, S.Y, 560, 1400, 0.42); dogAt(fr, t, S, 300, 1720, 1.9, { sit: 1, up: 12 });
}));

export default film({ seed: 20261226, plates, cast: rigs });
