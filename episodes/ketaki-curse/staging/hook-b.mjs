// The hook, from the flower's place: it lies on the stones, large and near, and watches every other flower go to him.
import { film, chain } from '../../../theatre/film.mjs';
import { court, rigs, at, flower } from '../scenes.mjs';
import { stoneLinga, petalFall } from '../../../theatre/props/worship.mjs';

const { plates, plate } = chain();
plate(0, { place: 'courtyard', focus: [540, 1160], zoom: 1.15, move: 'sink' }, court({ moon: [800, 380], spire: [300, 0.86] }, (fr, t) => {
  const c = fr.ctx; at(c, 640, 1480, (d) => stoneLinga(fr, d, 520, t, { offered: 4 + Math.floor(t * 4) })); petalFall(c, t, { x0: 470, x1: 820, y0: 380, y1: 1420, n: 34, size: 19 }); flower(fr, t, 250, 1720, 330, { a: 0.95 });
}, { side: -1, lamps: [1] }));
plate(['hook', 6], { place: 'courtyard', focus: [400, 1480], zoom: 2.0, move: 'push' }, court({ moon: [800, 380], spire: [300, 0.86] }, (fr, t) => {
  const c = fr.ctx; at(c, 640, 1480, (d) => stoneLinga(fr, d, 520, t, { offered: 18 })); petalFall(c, t, { x0: 470, x1: 820, y0: 380, y1: 1420, n: 20, size: 19 }); flower(fr, t, 250, 1720, 330, { a: 0.95, wilt: 0.4 });
}, { side: -1, lamps: [1] }));
export default film({ seed: 20261221, plates, cast: rigs });
