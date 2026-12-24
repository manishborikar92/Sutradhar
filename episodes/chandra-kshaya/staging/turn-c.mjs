// The turn on his face: eyes shut, his disc all but gone; a light that is not his own comes over him, and he looks.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, one, moon, rigs, seg, GONE, BARE, TURNED } from '../scenes.mjs';
const { plates, plate } = chain();
plate(0, { place: 'sea', on: [430, 1800, 1.6], focus: [540, 1010], zoom: 1.25, shot: 'medium', move: 'push' }, shore((t, F) => ({ phase: GONE, disc: false, moon: [1000, 760], light: 0.07 + 0.9 * seg(t, F.event('shiva-comes') - 0.5, F.event('shiva-comes') + 0.4) }), (fr, t, F) => {
  const e = F.event('shiva-comes'); moon(fr, t, F, 430, 1800, 1.6, GONE, { ...BARE, keys: [[e - 0.1, 'namaste'], [e + 0.5, 'lookUp']], face: { open: seg(t, e - 0.1, e + 0.2) } });
}));
plate(['shiva', 4, -0.4], { place: 'sea', on: [610, 1700, 1.4], shot: 'medium', angle: 'low', move: 'rise' }, shore({ disc: false, moon: [760, 700], light: 1 }, (fr, t, F) => one(fr, t, F.Sh, 610, 1700, 1.4, { ...TURNED, moon: 0 })));
export default film({ seed: 20261226, plates, cast: rigs });
