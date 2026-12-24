// The hook as a month on one sky: night after night the moon is hung in its place on an arc over the sea.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, one, rigs, seg } from '../scenes.mjs';
import { phaseArc } from '../../../theatre/props/moon.mjs';
const { plates, plate } = chain();
plate(0, { place: 'sea', shot: 'establish', focus: [540, 960], zoom: 1.06, move: 'push' }, shore({ disc: false, phase: 0.7, moon: [540, 420] }, (fr, t, F) => {
  phaseArc(fr, fr.ctx, { cx: 540, cy: 980, rx: 400, ry: 620, a0: -Math.PI, a1: 0, n: 9, from: 0.5, to: 1.5, r: 84, shown: 1 + 4 * seg(t, F.word('hook', 2), F.word('hook', 4)) + 4 * seg(t, F.word('hook', 5), F.word('hook', 7)) }); one(fr, t, F.man, 540, 1560, 0.5, { keys: 'lookUp' });
}));
export default film({ seed: 20261226, plates, cast: rigs });
