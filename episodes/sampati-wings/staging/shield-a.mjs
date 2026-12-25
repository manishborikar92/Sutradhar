// The shielding seen whole: the sun over everything, the elder's wings from edge to edge, the younger in their shade.
import { film, chain } from '../../../theatre/film.mjs';
import { sky, fly, shadeUnder, rigs, seg, lerp, embers, rushing } from '../scenes.mjs';
const { plates, plate } = chain();
plate(['shield', 0], { place: 'sky', shot: 'full', focus: [540, 960], zoom: 1.05, move: 'push' }, sky({ heat: 1, r: 400, sun: [540, 330], bank: null }, (fr, t, F) => {
  const e = F.event('spreads'), k = seg(t, e - 0.5, e + 0.15), y = lerp(250, 800, seg(t, F.event('dives') - 0.1, e - 0.1));
  rushing(fr, t, { fall: 0.7 }); shadeUnder(fr, 540, y - 40, 430, 760, k); fly(fr, t, F.Jf, 540, 1190 + 20 * Math.sin(t), 0.62, { limp: 0.8, nod: 24, face: { open: 0.3, brow: 'sad' }, dark: 0.3 * k });
  fly(fr, t, F.Sf, 540, y, 0.86, { power: 0.12, limp: 0.6 * (1 - k), face: { brow: 'stern' }, burn: 0.25 * k }); embers(fr, t, { at: [540, y - 60], w: 820, dir: [0, -240], amt: k });
}));
export default film({ seed: 20261211, plates, cast: rigs });
