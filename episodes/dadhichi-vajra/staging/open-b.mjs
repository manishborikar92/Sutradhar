// The opening on the chest that wears it: a uniform first, the medal in its place.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, war, grove, sage, one, gods, seat, SIT, MALA, pvcMedal, spine, bolt, at, seg, chest, ridge, frame, rigs, glowDisc } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'today', focus: [640, 1000], zoom: 1.35, shot: 'medium', move: 'push' }, (fr, t, S, sh) => { frame(fr, sh, t); ridge(fr, t, 1100); chest(fr, t, { gleam: seg(t, 1, 2.2), glow: 0.2 + 0.8 * seg(t, 1.5, 3) }); });

export default film({ seed: 20261227, plates, cast: rigs });
