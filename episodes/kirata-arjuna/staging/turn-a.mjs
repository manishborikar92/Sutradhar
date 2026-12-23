// The turn in three looks: his eyes, the clay with nothing on it, the garland on the hunter's head.
import { film, chain } from '../../../theatre/film.mjs';
import { wood, one, duel, rigs, BARE, TURNED } from '../scenes.mjs';
import { clayLinga } from '../../../theatre/props/offerings.mjs';
import { glowDisc } from '../../../theatre/props/sky.mjs';
import { haloRings } from '../../../theatre/props/atmosphere.mjs';

const { plates, plate } = chain(), moon = [930, 330];
plate(0, { place: 'altar', focus: [470, 1270], zoom: 2, shot: 'close', move: 'push' }, wood({ ground: 1480, moon }, (fr, t, S) => one(fr, t, S.A, 320, 1590, 1.05, { keys: 'kneel', ...BARE, face: { brow: 'lift', look: 1, lookY: -0.6 } }), { seed: 123, n: 50 }));
plate(['garland', 4], { place: 'altar', focus: [600, 1450], zoom: 2, move: 'pull' }, wood({ ground: 1480, moon }, (fr, t) => { fr.ctx.save(); fr.ctx.translate(625, 1610); clayLinga(fr, fr.ctx, 270, t); fr.ctx.restore(); }, { seed: 125, n: 0 }));
plate(['garland', 6], { place: 'clearing', focus: [600, 1150], zoom: 1.75, shot: 'medium', move: 'rise' }, wood({ ground: 1610, moon: [190, 470] }, (fr, t, S) => {
  haloRings(fr.ctx, 600, 930, 190, t, { alpha: 0.55 }); glowDisc(fr, fr.ctx, 600, 890, 340, '#ffd27a', 0.55);
  one(fr, t, S.K, 600, 1690, 1.3, { ...TURNED, ...BARE, wreath: 1 });
}, { seed: 33 }));
export default film({ seed: 20261211, plates, cast: () => rigs() });
