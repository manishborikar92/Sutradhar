// The turn, both of them in it: he strains with all he has and the old monkey only looks on.
import { film, chain } from '../../../theatre/film.mjs';
import { haul } from '../../../theatre/actions/index.mjs';
import { grove, old, onTail, player, BH, G, TAIL, LIE, EMPTY, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'thicket', focus: [540, 1190], zoom: 1.18, shot: 'full', move: 'pull' }, grove({}, (fr, t, S) => { old(fr, t, S, LIE.up, { face: { smile: 0.3 } }); haul({ by: player(S.Bh, BH, G, 1, EMPTY), at: onTail(TAIL, 0.64, { w: 60, edge: 0.5 }), both: true, low: 0.6, start: 78, grip: 79 }).draw(fr, t); }));

export default film({ seed: 20261229, plates, cast: rigs });
