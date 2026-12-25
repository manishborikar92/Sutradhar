// The shielding from below, beside the younger brother: his face in the glare, and then a shade comes over it.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, fly, shadeUnder, rigs, seg, lerp, rushing } from '../scenes.mjs';
const { plates, plate } = chain();
plate(['shield', 0], { place: 'sky', shot: 'close', focus: [540, 960], zoom: 1.1, move: 'push' }, sky({ heat: 1, r: 330, sun: [540, 300], bank: null }, (fr, t, F) => {
  const e = F.event('spreads'), k = seg(t, e - 0.5, e + 0.15);
  fly(fr, t, F.Sf, 540, lerp(200, 470, k), 0.8, { power: 0.12, limp: 0.6 * (1 - k), face: { brow: 'stern' } }); shadeUnder(fr, 540, 440, 520, 1300, k);
  fly(fr, t, F.Jf, 540, 1330, 1.7, { limp: 0.7, nod: 20, face: { open: lerp(0.25, 0.7, k), brow: 'sad' }, dark: 0.34 * k }); rushing(fr, t, { fall: 0.7 });
}));
export default film({ seed: 20261211, plates, cast: rigs });
