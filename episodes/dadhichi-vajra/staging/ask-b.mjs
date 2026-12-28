// The asking from the side: the one who asks and the one who is asked, on one line.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, war, grove, sage, one, gods, seat, SIT, MALA, pvcMedal, spine, bolt, at, seg, chest, ridge, frame, rigs, glowDisc } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'hermitage', focus: [540, 1220], zoom: 1.28, shot: 'full', move: 'push', group: true }, grove({ ground: 1478, home: [940, 0.74], trees: [[50, 80]], sun: [560, 480] }, (fr, t, S) => { sage(fr, t, S, 790, 1530, 0.92); one(fr, t, S.I, 360, 1590, 0.92, { keys: 'bow' }); }));

export default film({ seed: 20261227, plates, cast: rigs });
