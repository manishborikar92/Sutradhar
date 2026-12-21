// The test suite's film: a king walks with his guard to a sage and is blessed.
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { shoot } from '../../theatre/stage/direct.mjs';
import { puppet } from '../../theatre/stage/puppet.mjs';
import { fields } from '../../theatre/sets/fields.mjs';
import { nightStage } from '../../theatre/sets/night.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

const { plates, plate } = chain();

plate(0, { place: 'forest', on: [540, 1500, 0.8] }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  fields(fr, t, { moon: 0.5 });
  puppet(fr, S.king, 'stand', t, 360, 1500, 0.7, { seed: 1 });
  puppet(fr, S.sage, 'stand', t, 760, 1500, 0.7, { seed: 3, flip: true });
});
plate(3, { place: 'forest', on: [440, 1500, 0.9], group: true }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  fields(fr, t, { moon: 0.5 });
  puppet(fr, S.king, 'stand', t, 440, 1500, 0.9, { seed: 1 });
  puppet(fr, S.guard, 'stand', t, 260, 1500, 0.85, { seed: 2 });
  puppet(fr, S.sage, 'stand', t, 820, 1500, 0.7, { seed: 3, flip: true });
});
plate(9, { place: 'hut', on: [540, 1560, 1.0] }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.6, floor: 1560, drapes: false });
  puppet(fr, S.king, 'stand', t, 380, 1560, 1.0, { seed: 1 });
  puppet(fr, S.sage, 'stand', t, 700, 1560, 1.0, { seed: 3, flip: true });
}, { kind: 'cut', dur: 0 });
plate(12.75, { place: 'hut', on: [600, 1560, 1.2], shot: 'close' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.6, floor: 1560, drapes: false });
  puppet(fr, S.king, 'stand', t, 400, 1560, 1.1, { seed: 1 });
  puppet(fr, S.sage, 'stand', t, 720, 1560, 1.1, { seed: 3, flip: true });
});
plate(17, { place: 'forest', on: [540, 1500, 0.8], group: true }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  fields(fr, t, { moon: 0.5 });
  puppet(fr, S.king, 'stand', t, 400, 1500, 0.8, { seed: 1 });
  puppet(fr, S.guard, 'stand', t, 240, 1500, 0.8, { seed: 2 });
  puppet(fr, S.sage, 'stand', t, 720, 1500, 0.8, { seed: 3, flip: true });
});

export default film({
  seed: 20261211,
  plates,
  cast: () => ({
    king: humanoid({ ...CAST.yudhishthira, id: 'king' }),
    guard: humanoid({ ...CAST.bhima, id: 'guard' }),
    sage: humanoid({ ...CAST.daksha, id: 'sage' }),
  }),
});
