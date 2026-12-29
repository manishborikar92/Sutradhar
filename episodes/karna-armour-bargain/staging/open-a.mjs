// The opening, the gold first: it fills the picture, then the man it is on.
import { film, chain } from '../../../theatre/film.mjs';
import { terrace, karna, godRays, glowDisc, KX, DO, TAU, rigs } from '../scenes.mjs';

const { plates, plate } = chain();
plate(0, { place: 'terrace', focus: [372, 1000], zoom: 2.75, shot: 'close', move: 'rise' }, terrace({ pillar: null }, (fr, t, S) => { godRays(fr, fr.ctx, KX, 1040, { angle: 0, spread: TAU, n: 18, len: 900, color: '#ffe08a', alpha: 0.16, t }); karna(fr, t, S, DO.unmoved); glowDisc(fr, fr.ctx, KX + 6, 1040, 230, '#ffd870', 0.35); }));
export default film({ seed: 20261229, plates, cast: rigs });
