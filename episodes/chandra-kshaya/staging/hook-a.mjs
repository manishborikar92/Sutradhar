// The hook over the sea: the moon goes out over the water and the whole shore goes with it, then both come back.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, one, rigs, seg, TURNED } from '../scenes.mjs';
const { plates, plate } = chain();
const phase = (F, t) => 0.5 + 0.44 * seg(t, F.word('hook', 3) - 0.5, F.word('hook', 4) + 0.25) + 0.12 * seg(t, F.word('hook', 5) - 0.25, F.word('hook', 6) - 0.1) + 0.44 * seg(t, F.word('hook', 6) - 0.1, F.word('hook', 7) + 0.4);
plate(0, { place: 'sea', shot: 'establish', focus: [540, 960], zoom: 1.06, move: 'push' }, shore((t, F) => ({ moon: [600, 520], r: 290, phase: phase(F, t) }), (fr, t, F) => { one(fr, t, F.man, 170, 1560, 0.5, { keys: 'lookUp' }); one(fr, t, F.woman, 275, 1560, 0.47, { keys: 'lookUp', seed: 8 }); }, { dark: 0.62 }));
export default film({ seed: 20261226, plates, cast: rigs });
