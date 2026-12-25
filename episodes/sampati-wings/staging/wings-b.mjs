// The wings come back close by: the black stubs fill the frame and red feathers push out of them.
import { film, chain } from '../../../theatre/film.mjs';
import { cliff, perch, rigs, seg } from '../scenes.mjs';
const { plates, plate } = chain();
plate(['regrow', 0], { place: 'cliff', shot: 'close', focus: [540, 960], zoom: 1.1, move: 'push' }, cliff((t, F) => ({ cave: 0, gold: 0.7 * seg(t, F.event('feathers') - 0.6, F.event('feathers') + 0.6) }), (fr, t, F) => {
  const e = F.event('feathers'); perch(fr, t, F, 600, 2050, 2.1, { grow: seg(t, e - 0.6, e + 0.8), open: 0.6 + 0.4 * seg(t, e - 0.9, e + 0.4), nod: 8, face: { brow: 'lift' } });
}));
export default film({ seed: 20261211, plates, cast: rigs });
