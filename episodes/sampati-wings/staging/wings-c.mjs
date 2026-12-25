// The wings come back in the monkeys' faces: we see them look up as a red light and a great shape rise before them.
import { film, chain } from '../../../theatre/film.mjs';
import { cliff, perch, one, rigs, seg, TURNED } from '../scenes.mjs';
const { plates, plate } = chain();
plate(['regrow', 0], { place: 'cliff', shot: 'medium', group: true, focus: [540, 960], zoom: 1.08, move: 'push' }, cliff((t, F) => ({ cave: 0, gold: seg(t, F.event('feathers') - 0.6, F.event('feathers') + 0.6) }), (fr, t, F) => {
  const e = F.event('feathers'), keys = [[e - 0.7, 'sitTired'], [e + 0.1, 'lookUp']];
  one(fr, t, F.V[1], 950, 1720, 1.35, { ...TURNED, seed: 8, keys }); one(fr, t, F.V[2], 480, 1700, 1.35, { ...TURNED, seed: 15, keys }); one(fr, t, F.A, 720, 1760, 1.45, { ...TURNED, keys });
  perch(fr, t, F, 60, 1900, 1.7, { grow: seg(t, e - 0.5, e + 0.7), open: seg(t, e - 0.9, e + 0.4), nod: -8 });
}));
export default film({ seed: 20261211, plates, cast: rigs });
