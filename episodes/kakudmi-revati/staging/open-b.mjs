// The opening, in the hall itself.
import { film, chain } from '../../../theatre/film.mjs';
import { hall, brahma, singers, music, king, revati, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'hall', focus: [560, 1080], zoom: 1.02, shot: 'establish', move: 'push', group: true }, hall({}, (fr, t, S) => { brahma(fr, t, S); music(fr, t); singers(fr, t, S); king(fr, t, S); revati(fr, t, S); }));
export default film({ seed: 20261231, plates, cast: rigs });
