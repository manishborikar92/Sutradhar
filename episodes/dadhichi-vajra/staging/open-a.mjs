// The opening on the medal alone: a dark cloth, a lamp, and the four thunderbolts taking light.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, war, grove, sage, one, gods, seat, SIT, MALA, pvcMedal, spine, bolt, at, seg, chest, ridge, frame, rigs, glowDisc } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'dark', focus: [540, 930], zoom: 1.06, shot: 'wide', move: 'push' }, dark((fr, t) => at(fr.ctx, 540, 1010, (c) => pvcMedal(fr, c, 330, { glow: 0.2 + 0.8 * seg(t, 1.5, 3), shine: seg(t, 1, 2.2) }))));

export default film({ seed: 20261227, plates, cast: rigs });
