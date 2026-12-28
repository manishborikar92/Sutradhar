// The turn, as lamps going back into the dark.
import { film, chain } from '../../../theatre/film.mjs';
import { dark, diya, one, shape, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(['gone', 15, -0.2], { place: 'dark', focus: [540, 1010], zoom: 1.05, shot: 'wide', move: 'pull' }, dark((fr, t, S) => { [[0.5, 1090, 57.4], [0.72, 1290, 56.7]].forEach(([s, y, e], r) => { for (let q = 0; q < 4; q++) { const x = 540 + (q - 1.5) * 262 * (0.3 + 0.7 * s), lit = t < e; if (lit && r) one(fr, t, S.P[q], x, y - 40, 0.62, { vast: true, seed: 60 + q }); else if (lit) shape(fr, t, S.P[q], x, y - 20, 0.43, 'stand', { seed: 70 + q }, 0.75, '#6a4a44'); diya(fr, fr.ctx, x, y, 78 * s, t, 10 * r + q, { lit: lit ? 1 : 0 }); } }); }));
export default film({ seed: 20261231, plates, cast: rigs });
