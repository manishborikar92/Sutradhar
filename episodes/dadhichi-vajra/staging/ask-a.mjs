// The asking, on the hand that stops: we know that he has heard before he opens his eyes.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, war, grove, sage, one, gods, seat, SIT, MALA, pvcMedal, spine, bolt, at, seg, chest, ridge, frame, rigs, glowDisc } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'hermitage', focus: [470, 1290], zoom: 2.7, shot: 'extreme', move: 'drift' }, grove({ ground: 1478, home: [180, 0.8], trees: [[1050, 84]], sun: [330, 520] }, (fr, t, S) => sage(fr, t, S, 600, 1520, 1.12, { ...SIT.still, j: { ...SIT.still.j, foreB: -72 + 5 * Math.sin(Math.min(t, 48.6) * 7) } })));

export default film({ seed: 20261227, plates, cast: rigs });
