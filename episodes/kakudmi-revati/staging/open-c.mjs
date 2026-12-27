// The opening, on the hill that changes.
import { film, chain } from '../../../theatre/film.mjs';
import { ages, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'land', focus: [540, 1060], zoom: 1.04, shot: 'establish', move: 'push' }, ages((t) => ({ age: 0.3 + t * 0.9 }), () => {}));
export default film({ seed: 20261231, plates, cast: rigs });
