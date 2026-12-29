// The cutting, kept from us: only the god's face, and the gold light leaving it.
import { film, chain } from '../../../theatre/film.mjs';
import { terrace, indra, glowDisc, DO, IX, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'terrace', focus: [715, 925], zoom: 2.2, shot: 'close', move: 'push' }, terrace({ pillar: null, dim: 1 }, (fr, t, S) => { indra(fr, t, S, [[S.event('cuts') - 0.2, DO.troubled], [S.event('cuts') + 0.6, DO.looksAway]]); glowDisc(fr, fr.ctx, IX - 90, 980, 320, '#ffd070', 0.5 * Math.max(0, 1 - (t - S.event('cuts')) / 3)); }));
export default film({ seed: 20261229, plates, cast: rigs });
