// The opening on the bridge itself, running out from under our feet.
import { film, chain } from '../../../theatre/film.mjs';
import { away, one, BOW, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'bridge', focus: [540, 1150], zoom: 1.04, shot: 'establish', move: 'push' }, away({}, (fr, t, S) => { one(fr, t, S.R, 505, 1610, 0.74, { ...BOW, seed: 3, keys: [[0, DO.looksOut]] }); }));

export default film({ seed: 20261230, plates, cast: rigs });
