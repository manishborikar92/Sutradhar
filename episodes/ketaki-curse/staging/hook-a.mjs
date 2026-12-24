// The hook, from the hands: a woman lays flower after flower, lifts a Ketaki, and her hand stops.
import { film, chain } from '../../../theatre/film.mjs';
import { court, rigs, at, flower, BARE } from '../scenes.mjs';
import { stoneLinga, bloom, petalFall } from '../../../theatre/props/worship.mjs';
import { offer } from '../../../theatre/actions/index.mjs';
import { player, put, poseOf, seg, between, PALM } from '../../../theatre/actions/common.mjs';
import { reach } from '../../../theatre/rig/reach.mjs';
import { inHand } from '../scenes.mjs';

const { plates, plate } = chain();
const who = (R, o) => player(R.W, 330, 1640, 1.15, { ...BARE, keys: 'kneel', ...o });
plate(0, { place: 'courtyard', focus: [560, 1180], zoom: 1.3, move: 'push' }, court({}, (fr, t, S) => {
  const c = fr.ctx; at(c, 700, 1600, (d) => stoneLinga(fr, d, 600, t, { offered: 6 + Math.floor(t * 3) }));
  petalFall(c, t, { x0: 560, x1: 840, y0: 560, y1: 1500, n: 16 }); S.lays.draw(fr, t);
}));
plate(['hook', 6], { place: 'courtyard', focus: [560, 1230], zoom: 1.75, move: 'push' }, court({}, (fr, t, S) => {
  const c = fr.ctx; at(c, 700, 1600, (d) => stoneLinga(fr, d, 600, t, { offered: 14 }));
  const p = who(S), a = poseOf(p, t), palm = S.W.point(a, 'handF', PALM), stop = S.word('hook', 8), k = seg(t, stop - 0.9, stop - 0.05) * (1 - 0.55 * seg(t, stop + 0.25, stop + 0.9));
  const pose = reach(S.W, a, 'F', between(palm, [560, 1330], k)); put(fr, p, { ...pose, hands: { F: 'fist' }, face: { brow: 'sad', open: 0.8 } }); inHand(fr, t, S.W, pose, { size: 200, a: 0.35 });
}));
plate(['hook', 9], { place: 'courtyard', focus: [420, 1430], zoom: 2.2, move: 'pull' }, court({}, (fr, t) => { const c = fr.ctx; at(c, 760, 1560, (d) => stoneLinga(fr, d, 560, t, { offered: 14 })); flower(fr, t, 330, 1650, 230, { a: 1.15 }); }));
export default film({ seed: 20261221, plates, cast: () => { const R = rigs(); return { ...R, lays: offer({ by: player(R.W, 330, 1640, 1.15, { ...BARE, keys: 'kneel' }), at: [585, 1500], what: 'marigold', draw: (c, p, u) => at(c, p[0], p[1], (d) => bloom(d, 30 * u, 0)), start: 0.35, lay: 1.45, end: 2.2 }) }; } });
