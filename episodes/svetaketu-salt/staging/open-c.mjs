// The opening, on the lump alone in the dark.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, at, saltLump, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'dark', focus: [540, 900], zoom: 1.1, shot: 'close', move: 'push' }, dark((fr, t) => at(fr.ctx, 540, 900, (c) => { c.rotate(t * 0.2); saltLump(fr, c, 420, { left: 1 - Math.max(0, t - 2) * 0.5 }); })));
export default film({ seed: 20261227, plates, cast: rigs });
