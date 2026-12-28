// The wait, far off: a small archer under a sky that goes round.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, chariot, archer, turning, SHIVA_AT, DECK, MAN, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'sky', focus: [540, 1130], zoom: 1.05, shot: 'establish', move: 'drift' }, sky((t) => ({ hour: 'night', ground: 1580, bank: 1690, turn: 0.001 + 0.05 * t }), (fr, t, S) => { turning(fr, t, t * 0.4, { at: [640, 700], rx: 280, ry: 130, s: 0.3 }, { track: 0.6 }); const a = archer(S, 300 + SHIVA_AT * 0.62, 1600 - DECK * 0.62, 0.62 * MAN, [880, 640], 80); chariot(fr, t, S, 300, 1600, 0.62, { riders: () => a.draw(fr, t) }); }));

export default film({ seed: 20261228, plates, cast: rigs });
