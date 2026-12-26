// The opening on the archer, the cities small and far beyond the arrow's point.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, turning, archer, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'sky', focus: [500, 980], zoom: 1.24, shot: 'medium', move: 'rise' }, sky({ ground: 1760, bank: 1800 }, (fr, t, S) => { turning(fr, t, 0.3 + t * 0.03, { at: [720, 440], rx: 150, ry: 60, s: 0.19 }); archer(S, 330, 1760, 1.3, [1010, 560], -2).draw(fr, t); }));

export default film({ seed: 20261228, plates, cast: rigs });
