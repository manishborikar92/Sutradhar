// The hook, from the side: both small under the moon in one unbroken shot, arrow after arrow between them.
import { film, chain } from '../../../theatre/film.mjs';
import { wood, one, duel, rigs, BARE, TURNED } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'clearing', shot: 'establish', move: 'push' }, wood({ ground: 1390, moon: [560, 500], cliff: 1010 }, (fr, t, S) => S.both.draw(fr, t), { seed: 14 }));
export default film({ seed: 20261211, plates, cast: () => { const { A, K } = rigs(); return { both: duel(A, K, 135, 925, 1470, 0.66) }; } });
