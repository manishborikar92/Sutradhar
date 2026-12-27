// The turn, over the king's own head.
import { film, chain } from '../../../theatre/film.mjs';
import { hall, brahma, king, revati, suitors, SUITORS, dust, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(['gone', 8, -0.2], { place: 'hall', focus: [310, 1050], zoom: 1.5, shot: 'medium', move: 'drift', group: true }, hall({ lamps: false }, (fr, t, S) => { brahma(fr, t, S, DO.grave); suitors(fr, t, S, (k) => 1 - (t - 54.9 - k * 0.22) / 0.4); SUITORS.forEach(([x, y, k]) => dust(fr.ctx, x, y, (t - 54.9 - k * 0.22) / 1.3, 300, '#ffe0a8', k)); king(fr, t, S, DO.dread); revati(fr, t, S, DO.grieves); }));
export default film({ seed: 20261231, plates, cast: rigs });
