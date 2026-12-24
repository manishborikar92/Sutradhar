// The turn, out of the fire: we are close when the heart of the fire darkens into someone walking at us, and then we see who.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, rigs, within, seg } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'pillar', focus: [540, 900], zoom: 1.35, move: 'push' }, shore((t, S) => ({ fire: 1, door: seg(t, S.event('column-opens') - 0.1, S.event('column-opens') + 1), w: 280, rx: 380, ry: 760 }), (fr, t, S) => {
  const e = S.event('column-opens'), k = seg(t, e + 0.3, S.event('shiva-comes'));
  if (t > e + 0.3) within(fr, t, S.Sh, 540, 1290 + 230 * k, 0.75 + 0.95 * k, { dark: 1 - seg(t, S.event('shiva-comes') - 0.35, S.event('shiva-comes') + 0.15), keys: 'stand' });
}));
export default film({ seed: 20261221, plates, cast: rigs });
