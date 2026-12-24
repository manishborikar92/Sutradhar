// The turn, in the liar's face: Brahma is smiling at his flower when the light on him changes; then we see what he sees, from below.
import { film, chain } from '../../../theatre/film.mjs';
import { shore, rigs, withFlower, within, seg } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'pillar', on: [420, 1720, 1.5], shot: 'medium', move: 'push' }, shore((t, S) => ({ fire: 1, x: 960, w: 260, light: [960, 760], door: 0.4 * seg(t, S.event('column-opens') - 0.1, S.event('column-opens') + 1), doorAt: [980, 700] }), (fr, t, S) => {
  const e = S.event('column-opens'); withFlower(fr, t, S.B, 420, 1720, 1.5, { keys: [[e - 0.2, 'bless'], [e + 0.6, 'lookUp']], wilt: 0.5 * seg(t, e, e + 1) });
}));
plate(['shiva', 11], { place: 'pillar', on: [560, 1560, 1.5], shot: 'full', angle: 'low', move: 'rise' }, shore({ fire: 1, door: 1, w: 260, rx: 400, ry: 780 }, (fr, t, S) => within(fr, t, S.Sh, 560, 1500, 1.5, { keys: 'stand', flip: true })));
export default film({ seed: 20261221, plates, cast: rigs });
