// The opening from the car: Indra fills the frame, and whoever he speaks to is not seen.
import { film, chain } from '../../../theatre/film.mjs';
import { gold, one, dogAt, sideOf, dogPose, car, rigs, seg, haloRings, glowDisc, godRays, lerp } from '../scenes.mjs';

const { plates, plate } = chain();
const INDRA = { hold: { F: null, B: 'vajra' } };
plate(0, { place: 'summit', focus: [600, 1010], zoom: 1.3, shot: 'medium', move: 'rise' }, gold({ ground: 1610, moon: [230, 430], peak: 820, shape: 0 }, (fr, t, S) => car(fr, t, S, 640, 1900, 1.05, [[S.I, 0, INDRA]])));

export default film({ seed: 20261226, plates, cast: rigs });
