// The opening, in the yard: he drops it in and we see only the pot.
import { film, chain } from '../../../theatre/film.mjs';
import { night, son, pot, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'night', focus: [500, 1040], zoom: 1.4, shot: 'full', move: 'push' }, night({}, (fr, t, S) => { son(fr, t, S, [[0, DO.drops]]); pot(fr, t); }));
export default film({ seed: 20261227, plates, cast: rigs });
