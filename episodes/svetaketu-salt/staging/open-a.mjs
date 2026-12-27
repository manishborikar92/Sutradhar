// The opening, the pot cut open and the lump falling in.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, at, inside, falling, BIG, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'dark', focus: [540, 860], zoom: 1.16, shot: 'medium', move: 'push' }, dark((fr, t) => { const f = falling(fr, t, 1.7, { gone: 3.2 }); inside(fr, t, { inside: f.inside }); at(fr.ctx, BIG[0], BIG[1], (c) => { c.scale(BIG[2], BIG[2]); f.before?.(c); f.drops(c); }); }, { from: [540, 900], color: '#24405a' }));
export default film({ seed: 20261227, plates, cast: rigs });
