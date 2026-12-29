// The cutting, on him: his own hand, the torn edge, and a face that does not change.
import { film, chain } from '../../../theatre/film.mjs';
import { terrace, cutting, goldFlakes, DO, rigs } from '../scenes.mjs';

const { plates, plate } = chain(), away = (fr, t, S, keys) => { const q = cutting(fr, t, S, keys, { dart: true }); goldFlakes(fr, fr.ctx, q.edge, t - S.event('begins'), { n: 26, w: 54, until: S.event('last-plate') - S.event('begins') }); };
plate(0, { place: 'terrace', focus: [345, 1035], zoom: 3.1, shot: 'extreme', move: 'sink' }, terrace({ pillar: null, dim: 1 }, (fr, t, S) => away(fr, t, S, DO.looksHand)));
plate(['m13', 12, -0.2], { place: 'terrace', focus: [372, 895], zoom: 2.9, shot: 'close', move: 'push' }, terrace({ pillar: null, dim: 1 }, (fr, t, S) => away(fr, t, S, DO.unmoved)));
export default film({ seed: 20261229, plates, cast: rigs });
