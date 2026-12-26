// The opening from the side: the whole bridge low across the water.
import { film, chain } from '../../../theatre/film.mjs';
import { water, one, setuSide, SPAN, DECK, BOW, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'works', focus: [540, 1130], zoom: 1.05, shot: 'wide', move: 'pull' }, water({ hour: 'dusk', near: 1500, light: [620, 780] }, (fr, t, S) => { setuSide(fr.ctx, SPAN, 1); one(fr, t, S.R, 560, DECK + 8, 0.72, { ...BOW, seed: 3, keys: [[0, DO.looksOut]] }); }));

export default film({ seed: 20261230, plates, cast: rigs });
