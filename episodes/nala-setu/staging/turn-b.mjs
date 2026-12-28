// The turn by pointing: the Ocean shows Rama who it is.
import { film, chain } from '../../../theatre/film.mjs';
import { night, ocean, rama, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'night', focus: [540, 1060], zoom: 1.08, shot: 'wide', move: 'pull', group: true }, night({}, (fr, t, S) => { ocean(fr, t, S, DO.gives); rama(fr, t, S, 'stand', { x: 225 }); }));

export default film({ seed: 20261230, plates, cast: rigs });
