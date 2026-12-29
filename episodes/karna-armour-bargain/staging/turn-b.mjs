// The cutting, as the god sees it: the two of them, wide, and he cannot watch.
import { film, chain } from '../../../theatre/film.mjs';
import { terrace, cutting, indra, goldFlakes, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'terrace', focus: [545, 1000], zoom: 1.2, shot: 'full', move: 'push', group: true }, terrace({ dim: 1 }, (fr, t, S) => { indra(fr, t, S, [[S.event('cuts') - 0.2, DO.troubled], [S.event('cuts') + 0.6, DO.looksAway]]); const q = cutting(fr, t, S, DO.unmoved, { dart: true }); goldFlakes(fr, fr.ctx, q.edge, t - S.event('begins'), { n: 26, w: 54, until: S.event('last-plate') - S.event('begins') }); }));
export default film({ seed: 20261229, plates, cast: rigs });
