// The opening from the side: the old man, the dog behind him and heaven's chariot, all on one line of snow.
import { film, chain } from '../../../theatre/film.mjs';
import { gold, one, dogAt, sideOf, dogPose, car, rigs, seg, haloRings, glowDisc, godRays, lerp } from '../scenes.mjs';

const { plates, plate } = chain();
const INDRA = { hold: { F: null, B: 'vajra' } };
plate(0, { place: 'summit', focus: [560, 1090], zoom: 1.06, shot: 'wide', move: 'push', group: true }, gold({ ground: 1400, moon: [600, 430], peak: 330, shape: 15 }, (fr, t, S) => {
  car(fr, t, S, 830, 1480, 0.62, [[S.I, 0, INDRA]]); one(fr, t, S.Y, 235, 1490, 0.62); dogAt(fr, t, S, 120, 1520, 0.62, { sit: 1, up: 14 });
}));

export default film({ seed: 20261226, plates, cast: rigs });
