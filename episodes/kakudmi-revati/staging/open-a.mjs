// The opening, on the rim of heaven.
import { film, chain } from '../../../theatre/film.mjs';
import { edge, one, seated, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'edge', focus: [540, 1090], zoom: 1.02, shot: 'establish', move: 'pull' }, edge((t) => ({ days: 0.35 + t * 0.7 }), (fr, t, S) => { one(fr, t, S.K, 420, 1196, 0.72, { vast: true, keys: [[0, seated()]] }); one(fr, t, S.R, 640, 1200, 0.68, { vast: true, keys: [[0, seated()]] }); }));
export default film({ seed: 20261231, plates, cast: rigs });
