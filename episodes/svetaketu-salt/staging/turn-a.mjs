// The turn, in the water: each depth lights when it has been tasted.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, inside, POT, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(['taste', 0, -0.2], { place: 'dark', focus: [540, 1000], zoom: 1.2, shot: 'medium', move: 'pull' }, dark((fr, t) => inside(fr, t, { seen: (y) => ((y - POT.brim) / (POT.foot - POT.brim) < (t - 56.8) / 6 ? 0.95 : 0) }), { from: [540, 900], color: '#24405a' }));
export default film({ seed: 20261227, plates, cast: rigs });
