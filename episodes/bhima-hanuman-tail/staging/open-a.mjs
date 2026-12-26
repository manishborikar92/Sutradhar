// The opening on his strength: a rope, one man at one end of it, elephants at the other, and the elephants losing.
import { film, chain } from '../../../theatre/film.mjs';
import { haul } from '../../../theatre/actions/index.mjs';
import { field, rope, creature, player, PALM, EMPTY, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'field', focus: [540, 1130], zoom: 1.06, shot: 'wide', move: 'pull' }, field({}, (fr, t, S) => {
  const tug = haul({ by: player(S.Bh, 250, 1520, 1, EMPTY), at: [420, 1230], both: true, low: 0.15, start: -2, grip: -1.4 }), h = S.Bh.point(tug.at(t), 'handF', PALM), j = { uFL: -26, lFL: 30, uFR: -34, lFR: 24, uBL: 26, lBL: -16, uBR: 34, lBR: -20, head: -8 };
  creature(fr, S.E[1], { t, j, curl: 0.9 }, { x: 1010, ground: 1420, scale: 0.86 }); rope(fr.ctx, h, [780, 1290], t); creature(fr, S.E[0], { t, j, curl: 1 }, { x: 860, ground: 1510, scale: 1 }); tug.draw(fr, t);
}));

export default film({ seed: 20261229, plates, cast: rigs });
