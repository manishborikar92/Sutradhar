// The turn close on him: only his face and his hands, and not the one who is not trying.
import { film, chain } from '../../../theatre/film.mjs';
import { haul } from '../../../theatre/actions/index.mjs';
import { grove, laidTail, onTail, player, BH, G, TAIL, EMPTY, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'thicket', focus: [400, 1170], zoom: 2.1, shot: 'close', move: 'push' }, grove({}, (fr, t, S) => { laidTail(fr, t); haul({ by: player(S.Bh, BH, G, 1, EMPTY), at: onTail(TAIL, 0.64, { w: 60, edge: 0.5 }), both: true, low: 0.6, start: 78, grip: 79 }).draw(fr, t); }));

export default film({ seed: 20261229, plates, cast: rigs });
