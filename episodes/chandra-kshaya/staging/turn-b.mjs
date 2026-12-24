// The turn at arm's length: the linga of sand he has prayed to blazes, and Shiva steps out of it, his own size.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, one, moon, at, rigs, seg, GONE, BARE, TURNED } from '../scenes.mjs';
import { glowDisc } from '../../../theatre/props/sky.mjs';
import { clayLinga } from '../../../theatre/props/offerings.mjs';
const { plates, plate } = chain();
plate(0, { place: 'sea', focus: [540, 1130], zoom: 1.2, shot: 'full', move: 'push' }, shore((t, F) => ({ phase: GONE, disc: false, moon: [760, 900], light: 0.07 + 0.9 * seg(t, F.event('shiva-comes') - 0.3, F.event('shiva-comes') + 0.6) }), (fr, t, F) => {
  const e = F.event('shiva-comes'), k = seg(t, e - 0.4, e + 0.2), s = seg(t, e, e + 0.6), c = fr.ctx;
  glowDisc(fr, c, 720, 1250, 700 * k + 1, '#e4f0ff', 1.1 * k); if (s < 1) at(c, 720, 1570, (d) => clayLinga(fr, d, 210, t, { garland: 1 })); if (s > 0) one(fr, t, F.Sh, 720, 1570, 1.05, { ...TURNED, alpha: s, moon: 0 });
  moon(fr, t, F, 290, 1570, 1, GONE, { ...BARE, keys: 'kneelPray' });
}));
export default film({ seed: 20261226, plates, cast: rigs });
