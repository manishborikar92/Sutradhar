// The opening on the cities themselves: three of them turning, and nobody there yet.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, turning, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'sky', focus: [540, 820], zoom: 1.04, shot: 'establish', move: 'pull' }, sky({ ground: 1660 }, (fr, t) => turning(fr, t, 0.08 + t * 0.05, { at: [540, 760], rx: 330, ry: 230, s: 0.5 }, { track: 0.6 })));

export default film({ seed: 20261228, plates, cast: rigs });
