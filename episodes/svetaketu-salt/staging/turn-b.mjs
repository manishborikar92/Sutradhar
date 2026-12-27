// The turn, on the two of them, the pot closed.
import { film, chain } from '../../../theatre/film.mjs';
import { dawn, pot, sips, father, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(['taste', 0, -0.2], { place: 'dawn', focus: [540, 990], zoom: 1.36, shot: 'full', move: 'push', group: true }, dawn({}, (fr, t, S) => { father(fr, t, S, [[0, DO.shows]]); pot(fr, t); sips(fr, t, S, DO.salty, 0); }));
export default film({ seed: 20261227, plates, cast: rigs });
