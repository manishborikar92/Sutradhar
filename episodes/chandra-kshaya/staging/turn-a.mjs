// The turn, seen whole: the moon small and dark at the water's edge, and Shiva standing over the sea, immense.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, one, moon, rigs, seg, GONE, BARE, TURNED } from '../scenes.mjs';
import { glowDisc } from '../../../theatre/props/sky.mjs';
import { haloRings } from '../../../theatre/props/atmosphere.mjs';
const { plates, plate } = chain();
const come = (F, t) => seg(t, F.event('shiva-comes') - 0.25, F.event('shiva-comes') + 0.7);
plate(0, { place: 'sea', shot: 'establish', focus: [540, 960], zoom: 1.05, move: 'rise' }, shore((t, F) => ({ phase: GONE, disc: false, moon: [700, 560], light: 0.07 + 0.9 * come(F, t) }), (fr, t, F) => {
  const k = come(F, t), c = fr.ctx;
  if (k > 0) { glowDisc(fr, c, 660, 640, 900 * k, '#cfe4ff', 0.8 * k); haloRings(c, 660, 520, 330 + 60 * k, t, { alpha: 0.55 * k, color: '#fff0c8' }); one(fr, t, F.Sh, 640, 1330, 1.5, { ...TURNED, aloft: true, alpha: k, moon: 0 }); }
  moon(fr, t, F, 210, 1560, 0.62, GONE, { ...BARE, keys: 'kneelPray' });
}));
export default film({ seed: 20261226, plates, cast: rigs });
