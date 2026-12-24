// The turn, seen whole: the two small on the shore, the fire parting over them, and Shiva immense inside it.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, rigs, one, withFlower, within, seg, TURNED, G, BX, VX } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'pillar', shot: 'establish', move: 'rise' }, shore((t, S) => ({ fire: 1, door: seg(t, S.event('column-opens') - 0.1, S.event('column-opens') + 1), w: 200 }), (fr, t, S) => {
  const e = S.event('column-opens'), k = seg(t, e + 0.6, e + 1.4);
  if (k > 0) within(fr, t, S.Sh, 540, 1300, 1.4, { dark: 1 - seg(t, S.event('shiva-comes') - 0.5, S.event('shiva-comes') + 0.1), keys: 'stand', flip: true });
  withFlower(fr, t, S.B, BX - 25, G, 0.7, { keys: [[e - 0.4, 'stand'], [e + 0.5, 'lookUp']] }); one(fr, t, S.V, VX + 25, G, 0.7, { ...TURNED, keys: [[e - 0.4, 'namaste'], [e + 0.5, 'lookUp']] });
}));
export default film({ seed: 20261221, plates, cast: rigs });
