// Every action of the library once, by moonlight: what the action check is tried on
// (tests/test_action.py plants mistakes in what this film says of itself).
import { humanoid } from '../../../theatre/rig/humanoid.mjs';
import { film, chain } from '../../../theatre/film.mjs';
import { shoot as frame } from '../../../theatre/stage/direct.mjs';
import { moonlight } from '../../../theatre/stage/light.mjs';
import { nightStage } from '../../../theatre/sets/night.mjs';
import { player, shoot, give, strike, hurl, bowTo, volley, snatch, grapple, embrace, offer, menace, curse, haul } from '../../../theatre/actions/index.mjs';
import { put, poseOf } from '../../../theatre/actions/common.mjs';
import * as CAST from '../../../theatre/cast/index.mjs';

const { plates, plate } = chain();
const MOON = [800, 420], G = 1500;
const night = (fr, t, sh, moon = MOON) => {
  frame(fr, sh, t);
  nightStage(fr, t, { moon: 1, moonX: moon[0], moonY: moon[1], floor: G - 60, drapes: false });
  moonlight(fr, moon);
};
const RELEASES = [0.6, 1.45, 2.3, 3.4, 4.25];

plate(0, { place: 'field', shot: 'establish', move: 'drift' }, (fr, t, S, sh) => { night(fr, t, sh); S.duel.draw(fr, t); });
plate(3, { place: 'field', on: [620, 1700, 1.3], shot: 'full' }, (fr, t, S, sh) => { night(fr, t, sh, [170, 420]); S.near.draw(fr, t, { only: 'to' }); });
plate(5, { place: 'hall', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.gift.draw(fr, t); });
plate(8, { place: 'arena', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.blow.draw(fr, t); });
plate(10.5, { place: 'cliff', shot: 'establish', move: 'drift' }, (fr, t, S, sh) => { night(fr, t, sh); S.throwing.draw(fr, t); });
plate(13, { place: 'ashram', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.feet.draw(fr, t); });
plate(18, { place: 'field', shot: 'establish', move: 'pull' }, (fr, t, S, sh) => { night(fr, t, sh); S.waits.draw(fr, t); });
plate(20.5, { place: 'field', on: [620, 1700, 1.3], shot: 'full' }, (fr, t, S, sh) => { night(fr, t, sh, [170, 420]); S.rain.draw(fr, t); });
plate(23, { place: 'arena', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.breaks.draw(fr, t); });
plate(25.5, { place: 'arena', on: [540, G, 0.95], shot: 'full', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.takes.draw(fr, t); });
plate(28, { place: 'arena', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.wrestle.draw(fr, t); });
plate(30, { place: 'hall', on: [540, G, 0.95], shot: 'full', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.hug.draw(fr, t); });
plate(32, { place: 'ashram', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.laid.draw(fr, t); });
plate(34, { place: 'arena', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.threat.draw(fr, t); });
plate(36.5, { place: 'field', shot: 'establish' }, (fr, t, S, sh) => { night(fr, t, sh); const p = player(S.sage, 540, 1100, 0.8, { aloft: true }); put(fr, p, poseOf(p, t)); });
plate(38, { place: 'hall', on: [540, G, 0.95], shot: 'wide', group: true }, (fr, t, S, sh) => { night(fr, t, sh); S.cursed.draw(fr, t); });
plate(40.5, { place: 'field', on: [540, G, 0.95], shot: 'wide' }, (fr, t, S, sh) => { night(fr, t, sh); S.pulls.draw(fr, t); });

export default film({
  seed: 20261223,
  plates,
  cast: () => {
    const [arjuna, bhima, sage] = [CAST.arjuna, CAST.bhima, CAST.daksha].map(humanoid);
    const bare = { hold: { F: null, B: null } };
    return {
      arjuna, bhima, sage,
      duel: shoot({ by: player(arjuna, 200, G, 0.6), to: player(bhima, 880, G, 0.6, { flip: true, seed: 5, ...bare }), releases: RELEASES, after: 'break' }),
      near: shoot({ by: player(arjuna, -860, 1700, 1.3), to: player(bhima, 620, 1700, 1.3, { flip: true, seed: 5, ...bare }), releases: RELEASES, after: 'break' }),
      gift: give({ by: player(sage, 365, G, 0.95), to: player(arjuna, 715, G, 0.95, { flip: true, seed: 5, ...bare }), what: 'lotus', start: 5.4, meet: 6.4, end: 7.6 }),
      blow: strike({ by: player(bhima, 740, G, 0.95, { flip: true }), to: player(arjuna, 330, G, 0.95, { seed: 5, ...bare }), weapon: 'mace', start: 8.4, hit: 9.2, end: 10.3 }),
      throwing: hurl({ by: player(arjuna, 210, G, 0.6, bare), to: player(bhima, 880, G, 0.6, { flip: true, seed: 5, ...bare }), what: 'chakra', spin: 3, start: 10.9, release: 11.7 }),
      feet: bowTo({ by: player(arjuna, 755, G, 0.95, { flip: true, ...bare }), to: player(sage, 405, G, 0.95, { seed: 5 }), how: 'feet', start: 13.4, down: 14.5, up: 16, end: 17 }),
      waits: shoot({ by: player(arjuna, 200, G, 0.6), to: player(bhima, 880, G, 0.6, { flip: true, seed: 5, ...bare }), releases: [19.9], drawn: 18.3, after: 'break' }),
      rain: volley({ by: 'arjuna', to: player(bhima, 620, 1700, 1.3, { flip: true, seed: 5, ...bare }), start: 20.6, end: 22.6 }),
      breaks: strike({ by: player(arjuna, 330, G, 0.95, bare), to: player(bhima, 690, G, 0.95, { flip: true, seed: 5, ...bare }), weapon: 'sword', start: 23.2, hit: 24.1, end: 25.2, breaks: true }),
      takes: snatch({ by: player(bhima, 735, G, 0.95, { flip: true, ...bare }), to: player(arjuna, 345, G, 0.95, { seed: 5, ...bare }), what: 'bow', start: 25.8, grip: 26.6, end: 27.6 }),
      wrestle: grapple({ by: player(bhima, 680, G, 0.95, { flip: true, ...bare }), to: player(arjuna, 400, G, 0.95, { seed: 5, ...bare }), start: 28, press: 29.2 }),
      hug: embrace({ by: player(sage, 420, G, 0.95, bare), to: player(arjuna, 730, G, 0.95, { flip: true, seed: 5, ...bare }), start: 30.2, close: 31 }),
      laid: offer({ by: player(arjuna, 400, G, 0.95, { ...bare, keys: 'kneel' }), at: [610, 1290], what: 'garland', draw: () => {}, start: 32.2, lay: 33, end: 33.8 }),
      threat: menace({ by: player(bhima, 740, G, 0.95, { flip: true, ...bare }), to: player(arjuna, 330, G, 0.95, { seed: 5, ...bare }), weapon: 'sword', start: 34.2, up: 34.9, lower: 35.6, end: 36.2 }),
      cursed: curse({ by: player(sage, 250, G, 0.95), to: player(arjuna, 830, G, 0.95, { flip: true, seed: 5, ...bare }), start: 38.3, strike: 39.2, end: 40.3 }),
      pulls: haul({ by: player(bhima, 420, G, 0.95, bare), at: [650, 1440], both: true, low: 1, start: 40.7, grip: 41.3, end: 42 }),
    };
  },
});
