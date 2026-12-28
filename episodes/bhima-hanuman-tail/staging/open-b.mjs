// The opening on the puzzle: the tail already in his hands, and an old monkey watching him fail.
import { film, chain } from '../../../theatre/film.mjs';
import { haul } from '../../../theatre/actions/index.mjs';
import { grove, old, onTail, player, BH, G, TAIL, LIE, EMPTY, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'grove', focus: [540, 1190], zoom: 1.2, shot: 'full', move: 'push' }, grove({}, (fr, t, S) => { old(fr, t, S, LIE.up); haul({ by: player(S.Bh, BH, G, 1, EMPTY), at: onTail(TAIL, 0.64, { w: 60, edge: 0.5 }), both: true, low: 0.6, start: -2, grip: -1 }).draw(fr, t); }));

export default film({ seed: 20261229, plates, cast: rigs });
