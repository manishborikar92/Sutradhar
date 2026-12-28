// The change from far off: a light on the snow, small under the mountain, and two where there was one.
import { film, chain } from '../../../theatre/film.mjs';
import { gold, one, dogAt, sideOf, dogPose, car, rigs, seg, haloRings, glowDisc, godRays, lerp } from '../scenes.mjs';

const { plates, plate } = chain();
const INDRA = { hold: { F: null, B: 'vajra' } };
plate(0, { place: 'summit', focus: [540, 1000], zoom: 1.04, shot: 'establish', move: 'push', group: true }, gold({ ground: 1400, moon: [600, 430], peak: 420, shape: 15 }, (fr, t, S) => {
  const k = seg(t, 90.6, 92.7), c = fr.ctx; one(fr, t, S.Y, 400, 1480, 0.42, { keys: 'kneelTouch' }); dogAt(fr, t, S, 500, 1490, 0.42, { sit: 1, alpha: 1 - seg(k, 0.4, 0.8) });
  godRays(fr, c, 640, 1330, { angle: -Math.PI / 2, spread: 6.28, n: 16, len: 1100, alpha: 0.15 * k, t }); glowDisc(fr, c, 640, 1360, 420, '#ffe6a8', k); one(fr, t, S.Dh, 660, 1480, 0.42, { flip: true, alpha: seg(k, 0.5, 1), hold: { F: null, B: 'staff' } });
}));

export default film({ seed: 20261226, plates, cast: rigs });
