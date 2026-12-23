// The hook, from the archer: his arrows leave the frame, and then we see what they do not do.
import { film, chain } from '../../../theatre/film.mjs';
import { wood, one, duel, rigs, BARE, TURNED } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'clearing', on: [360, 1690, 1.35], shot: 'full', move: 'push' }, wood({ ground: 1610, moon: [800, 470] }, (fr, t, S) => S.first.draw(fr, t, { only: 'by' })));
plate(['hook', 7], { place: 'clearing', shot: 'establish', move: 'drift' }, wood({ ground: 1390, moon: [560, 500], cliff: 1010 }, (fr, t, S) => S.both.draw(fr, t), { seed: 14 }));
plate(['hook', 12], { place: 'clearing', on: [600, 1740, 1.5], shot: 'medium', move: 'push' }, wood({ ground: 1650, moon: [190, 470], cliff: 760 }, (fr, t, S) => S.last.draw(fr, t, { only: 'to' }), { seed: 21, near: { sides: [-1] } }));
export default film({ seed: 20261211, plates, cast: () => { const { A, K } = rigs(); return { first: duel(A, K, 360, 2060, 1690, 1.35), both: duel(A, K, 135, 925, 1470, 0.66), last: duel(A, K, -1300, 600, 1740, 1.5) }; } });
