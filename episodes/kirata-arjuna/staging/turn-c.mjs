// The turn seen whole: the kneeling man, the bare clay and the garlanded hunter in one frame, so we see it as he does.
import { film, chain } from '../../../theatre/film.mjs';
import { wood, one, duel, rigs, BARE, TURNED } from '../scenes.mjs';
import { clayLinga } from '../../../theatre/props/offerings.mjs';
import { glowDisc } from '../../../theatre/props/sky.mjs';
import { haloRings } from '../../../theatre/props/atmosphere.mjs';

const { plates, plate } = chain();
plate(0, { place: 'clearing', focus: [540, 1130], zoom: 1.14, shot: 'wide', move: 'push' }, wood({ ground: 1420, moon: [540, 470] }, (fr, t, S) => {
  glowDisc(fr, fr.ctx, 835, 1080, 260, '#ffd27a', 0.5);
  one(fr, t, S.K, 835, 1500, 0.8, { ...TURNED, ...BARE, wreath: 1 });
  fr.ctx.save(); fr.ctx.translate(520, 1530); clayLinga(fr, fr.ctx, 190, t); fr.ctx.restore();
  one(fr, t, S.A, 270, 1500, 0.8, { keys: 'kneel', ...BARE, face: { brow: 'lift', look: 1, lookY: -0.6 } });
}, { seed: 41 }));
export default film({ seed: 20261211, plates, cast: () => rigs() });
