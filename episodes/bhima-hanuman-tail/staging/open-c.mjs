// The opening on the tail alone, coming in from one side of the path and going out at the other.
import { film, chain } from '../../../theatre/film.mjs';
import { grove, laidTail, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'grove', focus: [420, 1300], zoom: 1.6, shot: 'close', move: 'panL' }, grove({}, (fr, t) => laidTail(fr, t, undefined, 0.5 + 0.5 * Math.sin(t * 2))));

export default film({ seed: 20261229, plates, cast: rigs });
