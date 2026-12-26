// The opening in the middle of the myth: Indra and the lightning, the medal to come after.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, war, grove, sage, one, gods, seat, SIT, MALA, pvcMedal, spine, bolt, at, seg, chest, ridge, frame, rigs, glowDisc } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'heaven', focus: [520, 1010], zoom: 1.5, shot: 'medium', move: 'rise' }, war({ ground: 1580, light: [760, 560], towers: false, feet: 1640 }, (fr, t, S) => { bolt(fr, fr.ctx, [900, -40], [760, 980], Math.floor(t * 8), { alpha: 0.8, w: 9 }); one(fr, t, S.I, 500, 1600, 1.12, { hold: { F: 'vajra', B: null }, aloft: true, keys: { j: { armF: -156, foreF: -14, armB: 14, foreB: -26, head: -8 }, face: { brow: 'stern' } } }); }));

export default film({ seed: 20261227, plates, cast: rigs });
