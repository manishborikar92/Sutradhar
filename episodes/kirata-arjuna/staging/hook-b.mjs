// The hook, from the hunter: arrows out of nowhere break on a man who does not move; who shoots them comes later.
import { film, chain } from '../../../theatre/film.mjs';
import { wood, one, duel, rigs, BARE, TURNED } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'clearing', on: [600, 1690, 1.3], shot: 'full', move: 'push' }, wood({ ground: 1610, moon: [190, 470], cliff: 780 }, (fr, t, S) => S.last.draw(fr, t, { only: 'to' }), { seed: 33 }));
plate(['hook', 7], { place: 'clearing', on: [600, 1690, 1.3], shot: 'close', move: 'drift' }, wood({ ground: 1610, moon: [190, 470], cliff: 780 }, (fr, t, S) => S.last.draw(fr, t, { only: 'to' }), { seed: 33 }));
export default film({ seed: 20261211, plates, cast: () => { const { A, K } = rigs(); return { last: duel(A, K, -1100, 600, 1690, 1.3) }; } });
