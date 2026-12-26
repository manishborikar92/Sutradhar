// The opening on the arrow alone: one point of light, and what it is for comes after.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, theArrow, seg, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'sky', focus: [560, 900], zoom: 1.5, shot: 'close', move: 'push' }, sky({ ground: null }, (fr, t) => theArrow(fr, t, 830, 760, 3.1, -0.42, { fire: 0.6 * seg(t, 1, 2), blue: 0.5, glow: 0.7 })));

export default film({ seed: 20261228, plates, cast: rigs });
