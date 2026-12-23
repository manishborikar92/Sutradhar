// The turn in one look: from the bare clay the eye climbs the hunter, foot to head, and there the garland is.
import { film, chain } from '../../../theatre/film.mjs';
import { wood, one, duel, rigs, BARE, TURNED } from '../scenes.mjs';
import { clayLinga } from '../../../theatre/props/offerings.mjs';
import { glowDisc } from '../../../theatre/props/sky.mjs';
import { haloRings } from '../../../theatre/props/atmosphere.mjs';

const { plates, plate } = chain();
plate(0, { place: 'altar' }, () => {}); // the climb starts with its words
plate(['garland', 0], { place: 'clearing', focus: [520, 1430], to: [600, 960], zoom: 1.9, shot: 'medium', move: 'drift' }, wood({ ground: 1500, moon: [190, 420] }, (fr, t, S) => {
  haloRings(fr.ctx, 640, 840, 190, t, { alpha: 0.55 }); glowDisc(fr, fr.ctx, 640, 800, 340, '#ffd27a', 0.5);
  one(fr, t, S.K, 640, 1600, 1.3, { ...TURNED, ...BARE, wreath: 1 });
  fr.ctx.save(); fr.ctx.translate(400, 1650); clayLinga(fr, fr.ctx, 270, t); fr.ctx.restore();
}, { seed: 33, n: 40 }));
plate(['feet', 0], { place: 'altar' }, () => {});
export default film({ seed: 20261211, plates, cast: () => rigs() });
