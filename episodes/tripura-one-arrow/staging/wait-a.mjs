// The wait, close: the string at his cheek, and a small bird that takes the arrow for a branch.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, chariot, archer, sparrow, lerp, SHIVA_AT, DECK, MAN, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'sky', focus: [490, 850], zoom: 1.7, shot: 'close', move: 'push' }, sky({ hour: 'dawn', ground: 1700, bank: 1780 }, (fr, t, S) => { const a = archer(S, ...[470 + SHIVA_AT * 1.12, 1810 - DECK * 1.12, 1.12 * MAN], [1500, 200], 80), p = a.archer(t).held; chariot(fr, t, S, 470, 1810, 1.12, { horses: 0, riders: () => a.draw(fr, t) }); sparrow(fr.ctx, lerp(p.tail[0], p.tip[0], 0.66), lerp(p.tail[1], p.tip[1], 0.66) - 5, 1.15, t, { flip: true }); }));

export default film({ seed: 20261228, plates, cast: rigs });
