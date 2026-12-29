// The opening, already over: the gold on a stranger's palm, and whose shadow the stranger has.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, shape, beggar, at, breastplate, PALM, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'dark', focus: [560, 960], zoom: 1.34, shot: 'full', angle: 'low', move: 'rise' }, dark((fr, t, S) => {
  shape(fr, t, S.I, 590, 1690, 1.75, DO.god, { flip: true, seed: 12, hold: { F: null, B: 'vajra' }, board: false }, 1, '#0c0610');
  const p = beggar(fr, t, S, DO.begs, { x: 700, y: 1500, s: 1.12, board: false, plant: 60 }), h = S.B.point(p, 'handF', PALM); at(fr.ctx, h[0], h[1] - 118, (d) => breastplate(fr, d, 1.36, t, { glow: 0.7, rings: true }));
}, { from: [500, 1000], color: '#6a3c22' }));
export default film({ seed: 20261229, plates, cast: rigs });
