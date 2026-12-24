// The hook in his face: Chandra himself, near, and the disc behind his head draining and filling.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, moon, rigs, seg } from '../scenes.mjs';
const { plates, plate } = chain();
const phase = (F, t) => 0.5 + 0.44 * seg(t, F.word('hook', 3) - 0.5, F.word('hook', 4) + 0.25) + 0.12 * seg(t, F.word('hook', 5) - 0.25, F.word('hook', 6) - 0.1) + 0.44 * seg(t, F.word('hook', 6) - 0.1, F.word('hook', 7) + 0.4);
const light = (F, t) => 1 - Math.abs(1 - 2 * (phase(F, t) % 1));
plate(0, { place: 'heaven', on: [520, 1960, 1.9], shot: 'medium', focus: [540, 900], zoom: 1.1, move: 'push' }, sky((t, F) => ({ from: [480, 760], light: light(F, t) }), (fr, t, F) => moon(fr, t, F, 520, 1960, 1.9, phase(F, t), { size: 200 }), { dark: 0.6 }));
export default film({ seed: 20261226, plates, cast: rigs });
