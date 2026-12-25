// The wings come back before everyone: the grey opens to gold and they rise red over the whole party.
import { film, chain } from '../../../theatre/film.mjs';
import { cliff, perch, party, one, rigs, seg, TURNED, G } from '../scenes.mjs';
const { plates, plate } = chain();
plate(['regrow', 0], { place: 'cliff', shot: 'full', group: true, focus: [540, 1040], zoom: 1.06, move: 'pull' }, cliff((t, F) => ({ cave: 300, gold: seg(t, F.event('feathers') - 0.6, F.event('feathers') + 0.6) }), (fr, t, F) => {
  const e = F.event('feathers'), k = seg(t, e - 0.5, e + 0.7); party(fr, t, F, [[1, 1010, -40], [2, 930, -10]], 'lookUp');
  perch(fr, t, F, 390, G, 1.12, { grow: k, open: seg(t, e - 0.9, e + 0.4), nod: -10 * k, face: { brow: 'lift' } }); one(fr, t, F.A, 800, G + 20, 0.86, { ...TURNED, keys: 'lookUp' });
}));
export default film({ seed: 20261211, plates, cast: rigs });
