// The opening, far off: a small man in the middle of a great noon.
import { film, chain } from '../../../theatre/film.mjs';
import { terrace, karna, goldInShadow, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'terrace', focus: [540, 960], zoom: 1.04, shot: 'establish', move: 'push' }, terrace({}, (fr, t, S) => { goldInShadow(fr); karna(fr, t, S, DO.prays); }));
export default film({ seed: 20261229, plates, cast: rigs });
