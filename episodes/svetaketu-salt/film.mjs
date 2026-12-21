// The film: a cast from the theatre library and a chain of plates, each starting on a word of the
// narration. Write it from the beats, the script and the bible (docs/PRODUCTION.md, "The film");
// the director (theatre/stage/direct.mjs) chooses every shot's size, angle, move and transition
// from the story's beats unless a plate fixes them.
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { shoot } from '../../theatre/stage/direct.mjs';
import { puppet } from '../../theatre/stage/puppet.mjs';
import { nightStage } from '../../theatre/sets/night.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

const { plates, plate } = chain();

// plate([line id, word index, offset s] or seconds, { place, on: [x, ground, scale] | focus: [x, y], ... }, draw)
plate(0, { place: 'night', focus: [540, 900] }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.5 });
});

export default film({
  seed: 20261211,
  plates,
  cast: () => ({ rig: {} }),
});
