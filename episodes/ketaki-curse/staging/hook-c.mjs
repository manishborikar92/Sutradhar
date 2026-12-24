// The hook, in the rain of flowers: the Ketaki falls with the others straight at the linga, and at the last moment is carried past.
import { film, chain } from '../../../theatre/film.mjs';
import { court, rigs, at, flower, seg } from '../scenes.mjs';
import { stoneLinga, petalFall } from '../../../theatre/props/worship.mjs';

const { plates, plate } = chain();
plate(0, { place: 'courtyard', shot: 'establish', move: 'sink' }, court({}, (fr, t, S) => {
  const c = fr.ctx, stop = S.word('hook', 8), k = seg(t, stop - 0.35, stop + 1.2), y = 260 + 620 * Math.min(1, t / stop) + 760 * k;
  at(c, 540, 1600, (d) => stoneLinga(fr, d, 640, t, { offered: 4 + Math.floor(t * 3) })); petalFall(c, t, { x0: 330, x1: 750, y0: 200, y1: 1480, n: 34, size: 20 });
  flower(fr, t, 540 + Math.sin(t * 1.2) * 30 - 330 * k, y, 210, { a: 0.3 * Math.sin(t * 1.4) - 1.2 * k });
}));
export default film({ seed: 20261221, plates, cast: rigs });
