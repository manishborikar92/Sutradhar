// The shielding from far off: two dark shapes against the disc, the larger opening over the smaller.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, fly, rigs, seg, lerp } from '../scenes.mjs';
const { plates, plate } = chain();
plate(['shield', 0], { place: 'sky', shot: 'establish', focus: [540, 960], zoom: 1.02, move: 'pull' }, sky({ heat: 0.95, r: 450, sun: [540, 800], bank: 1560 }, (fr, t, F) => {
  const e = F.event('spreads'), k = seg(t, e - 0.5, e + 0.15);
  fly(fr, t, F.Jf, 540, 960, 0.3, { limp: 0.8, nod: 24, dark: 0.8 }); fly(fr, t, F.Sf, 540, lerp(480, 760, k), 0.5, { power: 0.12, limp: 0.6 * (1 - k), dark: 0.8 });
}));
export default film({ seed: 20261211, plates, cast: rigs });
