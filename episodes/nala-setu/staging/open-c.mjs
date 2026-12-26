// The opening on the riddle: a shape against the light.
import { film, chain } from '../../../theatre/film.mjs';
import { away, shape, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'bridge', focus: [580, 1180], zoom: 1.3, shot: 'full', move: 'drift' }, away({}, (fr, t, S) => { shape(fr, t, S.N, 590, 1500, 0.92, [[0, DO.proud]], { seed: 9 }); }));

export default film({ seed: 20261230, plates, cast: rigs });
