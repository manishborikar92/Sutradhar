// Arjuna and that hunter: he fights a mountain hunter over a boar, loses everything he fights with, and
// a garland shows him whom he has been fighting. Arjuna stands on the left, the hunter on the right and
// the moon between them, all through the fight. Shots start on the words that name them; what is done
// happens at the timeline's events, where the sound happens too.
import { W, H } from '../../theatre/core/frame.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { seg, player, put, poseOf } from '../../theatre/actions/common.mjs';
import { shoot, volley, strike, hurl, snatch, grapple, embrace, offer, give, bowTo } from '../../theatre/actions/index.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { posed, puppet } from '../../theatre/stage/puppet.mjs';
import { lips, travel } from '../../theatre/stage/actor.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { garland } from '../../theatre/stage/plate.mjs';
import { walk } from '../../theatre/rig/poses.mjs';
import { reach } from '../../theatre/rig/reach.mjs';
import { cloth, silhouette, frameScreen } from '../../theatre/sets/shadowplay.mjs';
import { nightStage } from '../../theatre/sets/night.mjs';
import { deodar } from '../../theatre/sets/forest.mjs';
import { boards } from '../../theatre/sets/common.mjs';
import { clayLinga, garlandHeld, pashupata, vision, demonSmoke } from '../../theatre/props/offerings.mjs';
import { quiver, arrow } from '../../theatre/props/arms.mjs';
import { shatter } from '../../theatre/props/effects.mjs';
import { godRays, haloRings } from '../../theatre/props/atmosphere.mjs';
import { pothi } from '../../theatre/props/celestial.mjs';
import { diya, flame, pool } from '../../theatre/props/lamps.mjs';
import { glowDisc, gradient, motes } from '../../theatre/props/sky.mjs';
import { marigolds } from '../../theatre/props/flora.mjs';
import { paint, topLight, curve, line } from '../../theatre/rig/paint.mjs';
import { inv, smooth, lerp, prng, TAU } from '../../theatre/core/math.mjs';
import { wood, snow, one, boarAt, wounds, duel, rigs, BARE, TURNED } from './scenes.mjs';

const { plates, plate } = chain();
const G = 1500, FULL = { x: 600, g: 1690, s: 1.3 }; // the two together: their ground; one alone, large
const HIS = [800, 470], THE_HUNTERS = [190, 470], BETWEEN = [540, 470]; // the moon, for each side and for both
const both = { place: 'clearing', focus: [540, 1130], zoom: 1.14, shot: 'wide', group: true };
const near = { place: 'clearing', focus: [540, 1200], zoom: 1.3, shot: 'full', group: true };
const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };
const burst = (fr, t, e, x, y, r, color = '#ffe2a0') => { const k = 1 - Math.min(1, Math.abs(t - e) / 0.55); if (k > 0) { glowDisc(fr, fr.ctx, x, y, r * (0.7 + 0.5 * k), color, k ** 0.7); glowDisc(fr, fr.ctx, x, y, r * 0.55 * k, '#fffbe8', k); } };

// ---- arrow after arrow, at a hunter who does not move
plate(0, { place: 'clearing', on: [360, 1690, 1.35], shot: 'full', move: 'push' }, wood({ ground: 1610, moon: HIS }, (fr, t, S) => S.first.draw(fr, t, { only: 'by' })));
plate(['hook', 7], { place: 'clearing', shot: 'establish', move: 'drift' }, wood({ ground: 1390, moon: [560, 500], cliff: 1010 }, (fr, t, S) => S.both.draw(fr, t), { seed: 14 }));
plate(['hook', 12], { place: 'clearing', on: [600, 1740, 1.5], shot: 'medium', move: 'push' }, wood({ ground: 1650, moon: THE_HUNTERS, cliff: 760 }, (fr, t, S) => S.last.draw(fr, t, { only: 'to' }), { seed: 21, near: { sides: [-1] } }));
plate(['hook', 18], { place: 'clearing', on: [600, 1690, 1.3], shot: 'full', move: 'pull' }, wood({ ground: 1610, moon: THE_HUNTERS, cliff: 780 }, (fr, t, S) => S.end.draw(fr, t, { only: 'to' }), { seed: 33 }));
plate(['title', 0], { ...both, move: 'push' }, wood({ ground: 1420, moon: BETWEEN }, (fr, t, S) => { one(fr, t, S.A, 245, G, 0.8); one(fr, t, S.K, 835, G, 0.8, TURNED); }, { seed: 41 }));

// ---- the war to come, and what he climbs the Himalaya for
plate(['why', 0], { place: 'war', focus: [540, 1000], zoom: 1.06, move: 'panR' }, (fr, t, S, sh) => {
  cloth(fr, t); frame(fr, sh, t);
  silhouette(fr, (c, o) => {
    for (const side of [-1, 1]) for (let row = 1; row >= 0; row--) for (let k = 0; k < 3; k++) {
      const x = 540 + side * (265 + k * 175 + row * 88 - 40 * seg(t, sh.t0, sh.t1)), g = 1490 - row * 40, s = 0.72 - row * 0.14, held = ['mace', 'trishul', 'sword', 'trishul'][(k + row) % 4];
      const up = 0.5 + 0.5 * Math.sin(t * 5 + k * 1.7 + row + side), p = posed(k % 2 ? S.bhima : S.A, [[0, { j: { armF: -120 - 34 * up, foreF: -30, armB: 20, thighF: -14, thighB: 12 }, hands: { F: 'fist' } }]], t, x, g, s, { flip: side > 0, seed: 7 + k + row * 5, hold: { F: held, B: null } });
      (k % 2 ? S.bhima : S.A).draw(c, p, o);
    }
    for (let k = 0; k < 14; k++) { const q = ((t * 0.9 + k * 0.137) % 1), side = k % 2 ? 1 : -1, x = 540 - side * (460 - 920 * q), y = 900 - Math.sin(q * Math.PI) * 260 - (k % 5) * 30, a = Math.atan2(-Math.cos(q * Math.PI) * 260 * Math.PI, 920); at(c, x, y, (d) => { d.scale(side, 1); d.rotate(a); arrow(d, 110, o); }); }
  });
  frameScreen(fr, t);
}, { kind: 'dissolve', dur: 0.5 });
plate(['why', 4], { place: 'peak', focus: [520, 1080], zoom: 1.1, shot: 'wide', move: 'pull' }, snow({ ground: 1430, moon: [900, 330], peak: 420 }, (fr, t, S, sh) => {
  const w = travel(t, [[sh.t0 - 1, 60], [sh.t1 + 0.4, 560]], 170), light = seg(t, S.word('why', 8), S.word('why', 9)); // the weapons he hopes for, in the sky
  if (light > 0) { glowDisc(fr, fr.ctx, 730, 900, 380, '#8fc4ff', 0.4 * light); fr.ctx.save(); fr.ctx.globalAlpha *= light; at(fr.ctx, 730, 900, (c) => { c.rotate(-Math.PI / 2.4); pashupata(fr, c, 470, t, { power: 0.5 * light }); }); fr.ctx.restore(); }
  one(fr, t, S.A, w.x, 1510, 0.86, { keys: [[0, walk(w.phase)]] });
}, 0.35), { kind: 'dissolve', dur: 0.6 });

// ---- his penance, until he lives on air
plate(['why', 10], { place: 'peak', focus: [540, 1000], zoom: 1.08, shot: 'wide', move: 'rise' }, snow({ ground: 1450, moon: [930, 300], peak: 380 }, (fr, t, S) => {
  vision(fr, S.Sh, 'bless', t, 690, 1190, 0.85, { flip: true, amt: seg(t, S.word('why', 11), S.word('why', 12)) });
  one(fr, t, S.A, 330, 1530, 0.86, { keys: 'namaste', ...BARE });
}, 0.25));
plate(['why', 15], { place: 'peak', on: [500, 1660, 1.25], shot: 'full', move: 'push' }, snow({ ground: 1580, moon: [850, 430], peak: 700 }, (fr, t, S) => one(fr, t, S.A, 500, 1660, 1.25, { keys: 'tapas', ...BARE }), 0.3));
plate(['penance', 1], { place: 'peak', focus: [540, 900], zoom: 1.05, shot: 'establish', move: 'pull' }, snow({ ground: 1500, moon: [820, 420], peak: 430 }, (fr, t, S) => one(fr, t, S.A, 470, 1580, 0.72, { keys: 'tapas', ...BARE }), 0.6));
plate(['penance', 3], { place: 'peak', on: [470, 1700, 1.35], shot: 'medium', move: 'push' }, snow({ ground: 1640, moon: [860, 430], peak: 160 }, (fr, t, S) => one(fr, t, S.A, 470, 1700, 1.35, { keys: 'namaste', face: { open: 0.1 }, ...BARE }), (t) => 0.6 + 0.35 * seg(t, 20, 21)));

// ---- Mahadeva puts on a hunter's shape, and the goddess walks with him
plate(['guise', 0], { place: 'kailash', focus: [540, 1090], zoom: 1.12, shot: 'wide', move: 'drift' }, snow({ ground: 1430, moon: BETWEEN, peak: 540 }, (fr, t, S) => { one(fr, t, S.P, 745, G, 0.8, { flip: true, seed: 9 }); one(fr, t, S.Sh, 370, G, 0.8, { keys: 'stand' }); }, 0.2), { kind: 'dissolve', dur: 0.6 });
plate(['guise', 3], { place: 'kailash', on: [480, 1690, 1.3], shot: 'full', move: 'push' }, snow({ ground: 1620, moon: [830, 440], peak: 200 }, (fr, t, S) => {
  const e = S.event('hunter-comes');
  one(fr, t, t < e ? S.Sh : S.K, 480, 1690, 1.3, { keys: [[e - 0.9, 'stand'], [e - 0.1, 'bless'], [e + 0.7, 'bless'], [e + 1.4, 'stand']] });
  burst(fr, t, e, 480, 1250, 620);
}, 0.2));
plate(['guise', 5], { place: 'kailash', on: [560, 1700, 1.3], shot: 'medium', move: 'rise' }, snow({ ground: 1640, moon: [860, 400], peak: 760 }, (fr, t, S) => one(fr, t, S.K, 560, 1700, 1.3), 0.2));
plate(['guise', 11], { place: 'kailash', on: [600, 1690, 1.3], shot: 'full', move: 'push' }, snow({ ground: 1620, moon: [230, 430], peak: 900 }, (fr, t, S) => {
  const e = S.event('huntress-comes');
  one(fr, t, t < e ? S.P : S.Ki, 600, 1690, 1.3, { flip: true, seed: 9, keys: [[e - 0.9, 'stand'], [e - 0.1, 'bless'], [e + 0.6, 'bless'], [e + 1.2, 'stand']], ...(t < e ? {} : BARE) });
  burst(fr, t, e, 600, 1250, 620, '#ffe8c0');
}, 0.2));
plate(['guise', 15], { place: 'path', focus: [540, 1130], zoom: 1.12, shot: 'wide', move: 'panL', group: true }, wood({ ground: 1420, moon: [230, 440] }, (fr, t, S, sh) => {
  const w = travel(t, [[sh.t0 - 1, 820], [sh.t1 + 0.6, 470]], 160);
  one(fr, t, S.Ki, w.x + 270, G, 0.8, { flip: true, seed: 9, keys: [[0, { ...walk(w.phase + 0.3, { stride: 0.6 }) }]], ...BARE });
  one(fr, t, S.K, w.x, G, 0.8, { ...TURNED, keys: [[0, walk(w.phase)]] });
}, { seed: 52 }), { kind: 'dissolve', dur: 0.5 });

// ---- the demon in a boar's shape
plate(['boar', 0], { place: 'thicket', focus: [560, 1080], zoom: 1.25, move: 'push' }, wood({ ground: 1500, moon: [180, 380] }, (fr, t, S) => {
  const whole = S.word('boar', 7) - 0.05, amt = seg(t, whole - 2.4, whole - 1.5) * (1 - seg(t, whole, whole + 0.6));
  if (t > whole - 0.15) boarAt(fr, t, S.boar, 600, 1560, 1.3, { phase: 0.1 + 0.04 * Math.sin(t * 5) });
  else if (amt > 0.3) fr.appear(fr.ctx, 'muka', 600, 1270, 90);
  demonSmoke(fr, fr.ctx, 600, 1290, 300, t, { amt, eyes: seg(t, whole - 1.6, whole - 1.2) });
}, { seed: 61 }));
plate(['boar', 9], { place: 'clearing', focus: [540, 1130], zoom: 1.12, shot: 'wide', move: 'panL', group: true }, wood({ ground: 1420, moon: HIS }, (fr, t, S, sh) => {
  one(fr, t, S.A, 230, G, 0.8, { keys: [[sh.t0, 'namaste'], [sh.t0 + 0.5, 'namaste'], [sh.t0 + 0.9, 'stand']], ...(t < sh.t0 + 0.7 ? BARE : {}) });
  boarAt(fr, t, S.boar, 1010 - 330 * inv(sh.t0, sh.t1 + 0.4, t), 1530, 0.95, { phase: t * 2.1 });
}, { seed: 63 }));
plate(['boar', 12], { place: 'clearing', focus: [560, 1260], zoom: 1.35, shot: 'full', move: 'push' }, wood({ ground: 1500, moon: HIS }, (fr, t, S, sh) => boarAt(fr, t, S.boar, 720 - 190 * inv(sh.t0, sh.t1, t), 1620, 1.6, { phase: t * 2.1 }), { seed: 66 }));

// ---- two bows, one boar
plate(['stop', 0], { place: 'clearing', on: [380, 1690, 1.35], shot: 'full', move: 'rise' }, wood({ ground: 1610, moon: HIS }, (fr, t, S) => S.his.draw(fr, t), { seed: 71 }));
plate(['stop', 5], { place: 'clearing', on: [650, 1690, 1.3], shot: 'medium', move: 'push' }, wood({ ground: 1610, moon: THE_HUNTERS }, (fr, t, S) => {
  const e = S.event('hunter-calls');
  one(fr, t, S.K, 650, 1690, 1.3, { ...TURNED, keys: [[e - 0.7, 'stand'], [e - 0.1, 'blessHigh'], [e + 0.7, 'blessHigh']], face: { brow: 'stern', open: 1 }, speak: S.says('stop', 8, 9) });
}, { seed: 73 }));
plate(['stop', 9], { place: 'clearing', on: [700, 1690, 1.35], shot: 'full', move: 'drift' }, wood({ ground: 1610, moon: THE_HUNTERS }, (fr, t, S) => S.theirs.draw(fr, t), { seed: 75 }));
plate(['both', 0], { place: 'clearing', on: [380, 1690, 1.35], shot: 'medium', move: 'push' }, wood({ ground: 1610, moon: HIS }, (fr, t, S) => S.goesOn.draw(fr, t), { seed: 71 }));
plate(['both', 4], { ...both, focus: [540, 1040], zoom: 1.04, move: 'pull' }, wood({ ground: 1300, moon: BETWEEN }, (fr, t, S) => {
  boarAt(fr, t, S.boar, 550, 1390, 0.86, { phase: t * 2.1 });
  S.oneSide.draw(fr, t); S.otherSide.draw(fr, t);
}, { seed: 77 }));
plate(['both', 7], { place: 'clearing', focus: [540, 1240], zoom: 1.4, shot: 'full', move: 'push' }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => {
  const e = S.event('both-hit'), d = seg(t, S.event('boar-falls') - 0.75, S.event('boar-falls'));
  boarAt(fr, t, S.boar, 540, 1590, 1.45, { phase: t < e ? t * 2.1 : e * 2.1, arrows: t >= e ? 2 : 0, down: d });
  S.left.draw(fr, t, { only: 'to' }); S.right.draw(fr, t, { only: 'to' });
  if (t >= e) for (const w of S.wounds) burst(fr, t, e, ...w, 60, '#ffcf8a');
}, { seed: 79 }));

// ---- whose is it?
plate(['claim', 0], { ...both, focus: [540, 1040], move: 'drift' }, wood({ ground: 1300, moon: BETWEEN }, (fr, t, S) => {
  const e = S.event('mine');
  one(fr, t, S.K, 865, 1370, 0.8, TURNED);
  boarAt(fr, t, S.boar, 550, 1400, 0.8, { arrows: 2, down: 1 });
  one(fr, t, S.A, 215, 1370, 0.8, { keys: [[e - 1.6, 'stand'], [e - 0.4, 'point']], face: { brow: 'stern' }, speak: S.says('claim', 2, 5) });
}, { seed: 81 }));
plate(['claim', 6], { place: 'clearing', focus: [600, 1160], zoom: 1.45, shot: 'full', move: 'push', group: true }, wood({ ground: 1520, moon: THE_HUNTERS }, (fr, t, S) => {
  one(fr, t, S.Ki, 810, 1600, 1.12, { flip: true, seed: 9, ...BARE });
  one(fr, t, S.K, 480, 1640, 1.2, { ...TURNED, speak: S.says('claim', 9, 10) });
}, { seed: 83 }));
plate(['claim', 11], { place: 'clearing', on: [600, 1690, 1.3], shot: 'full', move: 'rise' }, wood({ ground: 1610, moon: THE_HUNTERS }, (fr, t, S, sh) => one(fr, t, S.K, 600, 1690, 1.3, { ...TURNED, keys: [[sh.t0, 'stand'], [sh.t0 + 0.8, 'dare']], ...BARE, speak: S.says('claim', 11, 17) }), { seed: 85 }));

// ---- a rain of arrows, and not one wound
plate(['unhurt', 0], { place: 'clearing', on: [360, 1690, 1.35], shot: 'full', move: 'push' }, wood({ ground: 1610, moon: HIS }, (fr, t, S) => S.rain.draw(fr, t, { only: 'by' }), { seed: 87 }));
plate(['unhurt', 7], { place: 'clearing', on: [600, 1690, 1.3], shot: 'full', move: 'drift' }, wood({ ground: 1610, moon: THE_HUNTERS, cliff: 780 }, (fr, t, S) => S.volley.draw(fr, t), { seed: 33 }));
plate(['unhurt', 14], { place: 'clearing', focus: [600, 1185], zoom: 2.75, shot: 'close', move: 'push' }, wood({ ground: 1610, moon: THE_HUNTERS, cliff: 780 }, (fr, t, S) => S.volley.draw(fr, t), { seed: 33, n: 40 }));

// ---- the quivers that never emptied
plate(['quiver', 0], { place: 'clearing', focus: [540, 1040], zoom: 1.12, shot: 'wide', move: 'rise' }, wood({ ground: 1420, moon: [430, 330] }, (fr, t, S, sh) => {
  const c = fr.ctx, k = seg(t, sh.t0 - 0.1, sh.t0 + 0.7);
  const fire = (n, y, h, a) => { for (let i = 0; i < n; i++) at(c, 560 + i * (400 / (n - 1)), y + 22 * Math.sin(i * 2.1), (d) => { d.globalAlpha *= a * k; flame(d, h + 0.4 * h * Math.sin(i * 1.7 + 1), t, 30 + i, {}, ['#d8431a', '#f58a24', '#ffd25a']); }); };
  fire(9, 1230, 150, 0.9);
  vision(fr, S.G, 'bless', t, 760, 1240, 0.95, { flip: true, amt: k, color: '#ff7a2a', alpha: 1, wash: 0.05 });
  fire(8, 1270, 90, 1);
  one(fr, t, S.A, 290, 1500, 0.95, { keys: 'lookUp', ...BARE });
  for (const [x, i] of [[175, 1], [420, 0]]) at(c, x, 1530, (d) => quiver(d, 230, 9, { color: i ? '#8a2f22' : '#2f5a6a' }));
}, { seed: 91 }));
plate(['quiver', 4], { place: 'clearing', focus: [540, 1290], zoom: 1.45, move: 'push' }, wood({ ground: 1300, moon: HIS }, (fr, t, S, sh) => {
  const c = fr.ctx, left = Math.max(0, Math.ceil(11 * (1 - inv(sh.t0 + 0.2, S.event('quiver-empty') - 0.15, t))));
  at(c, 700, 1440, (d) => quiver(d, 430, Math.floor(left / 2), { color: '#2f5a6a' }));
  at(c, 430, 1480, (d) => quiver(d, 480, left));
  const q = ((t - sh.t0) * 4.2) % 1; // one after another they are pulled out
  if (left > 0) at(c, 430 + 40 * q, 1080 - 700 * q * q, (d) => { d.rotate(Math.PI / 2 + 0.1); arrow(d, 420); });
}, { seed: 93, n: 60 }));
plate(['quiver', 11], { place: 'clearing', focus: [520, 1190], zoom: 1.62, shot: 'full', move: 'pull' }, wood({ ground: 1610, moon: HIS }, (fr, t, S, sh) => {
  const e = S.event('quiver-empty'), p = player(S.A, 420, 1690, 1.3, { ...BARE, hands: { F: 'fist' }, face: { brow: 'lift', look: 1, lookY: 0.7 } });
  const pose = reach(S.A, poseOf(p, t), 'F', [665, 1120]), hand = S.A.point(pose, 'handF', [0, 12]);
  put(fr, p, { ...pose, hands: { ...pose.hands, F: 'fist' } });
  at(fr.ctx, hand[0], hand[1], (c) => { c.rotate(lerp(0.3, 2.75, seg(t, sh.t0, e + 0.15)) + 0.05 * Math.sin(t * 9) * seg(t, e, e + 0.2)); c.translate(0, 150); quiver(c, 260, 0); });
}, { seed: 95 }));

// ---- bow, sword, tree and stone
plate(['gandiva', 0], { place: 'clearing', focus: [500, 1130], zoom: 1.75, shot: 'medium', move: 'push' }, wood({ ground: 1610, moon: HIS }, (fr, t, S, sh) => one(fr, t, S.A, 400, 1690, 1.35, { keys: [[sh.t0, 'stand'], [sh.t0 + 1.2, { j: { armF: -38, foreF: -96, handF: 165, armB: 14, foreB: -10, torso: -4 }, hands: { F: 'fist' }, face: { brow: 'stern' } }]], hold: { F: 'bowstave', B: null }, face: { brow: 'stern' } }), { seed: 97 }));
plate(['gandiva', 4], { ...near, move: 'drift' }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => S.blow.draw(fr, t), { seed: 99 }));
plate(['gandiva', 8], { ...near, zoom: 1.42, move: 'push' }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => S.taken.draw(fr, t), { seed: 101 }));
plate(['sword', 0], { place: 'clearing', on: [400, 1690, 1.3], shot: 'full', move: 'rise' }, wood({ ground: 1610, moon: HIS }, (fr, t, S, sh) => one(fr, t, S.A, 400, 1690, 1.3, { keys: [[sh.t0 - 0.2, 'stand'], [sh.t0 + 0.7, { j: { armF: -150, foreF: -34, handF: 120, armB: 24, foreB: -14, torso: -7, thighF: -14, thighB: 12 }, hands: { F: 'fist' }, face: { brow: 'stern' } }]], hold: { F: 'sword', B: null }, face: { brow: 'stern' } }), { seed: 103 }));
plate(['sword', 2], { ...near, move: 'push' }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => S.blade.draw(fr, t), { seed: 105 }));
plate(['sword', 11], { ...both, move: 'drift' }, wood({ ground: 1420, moon: BETWEEN }, (fr, t, S) => {
  const T = S.event('tree-breaks'), R = S.event('stone-breaks');
  (t < T + 0.02 ? S.tree : S.stone).draw(fr, t);
  shatter(fr.ctx, t - T, S.chest, G + 20, 62, { colors: ['#2f5a3a', '#4a3322', '#3b6a48'], n: 22, seed: 8, long: 2 });
  shatter(fr.ctx, t - R, S.belly, G + 20, 62, { n: 18, seed: 12 });
}, { seed: 107 }));

// ---- hand to hand, until he falls
plate(['fall', 0], { ...near, move: 'push' }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => S.wrestle.draw(fr, t), { seed: 109 }));
plate(['fall', 4], { ...near, focus: [560, 1130], zoom: 1.7, move: 'sink' }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => S.wrestle.draw(fr, t), { seed: 111, n: 70 }));
plate(['fall', 8], { ...both, move: 'pull' }, wood({ ground: 1420, moon: BETWEEN }, (fr, t, S, sh) => {
  const e = S.event('faints');
  fr.lit = { ...fr.lit, warm: lerp(0.35, 0.08, seg(t, e - 0.4, e)) }; // lying down, he is all near the ground's warm light
  one(fr, t, S.K, 800, G, 0.8, { ...TURNED, ...BARE });
  one(fr, t, S.A, 430, G + 10, 0.8, { keys: [[sh.t0, 'beaten'], [e - 0.7, 'beaten', 'in'], [e, 'lie', 'in']], ...BARE, face: { open: 1 - seg(t, e - 0.9, e - 0.4) } });
}, { seed: 113 }));

// ---- alone, he makes a Shiva of clay
plate(['clay', 0], { place: 'altar', focus: [430, 1290], zoom: 1.75, shot: 'medium', move: 'push' }, wood({ ground: 1310, moon: [930, 330] }, (fr, t, S) => { fr.lit = { ...fr.lit, warm: 0.08 }; one(fr, t, S.A, 640, 1400, 1.1, { keys: 'lie', ...BARE, face: { open: 0.85 * seg(t, S.word('clay', 0), S.word('clay', 1) + 0.3), lookY: -0.4, brow: 'lift' } }); }, { seed: 115 }), { kind: 'dip', dur: 0.7 });
plate(['clay', 3], { place: 'altar', focus: [540, 1080], zoom: 1.12, shot: 'wide', move: 'rise' }, wood({ ground: 1440, moon: [930, 330] }, (fr, t, S, sh) => {
  vision(fr, S.Sh, 'bless', t, 690, 1190, 0.88, { flip: true, amt: seg(t, sh.t0 + 0.2, sh.t0 + 1) });
  one(fr, t, S.A, 310, 1540, 1, { keys: [[sh.t0, 'beaten'], [sh.t0 + 0.7, 'kneelPray']], ...BARE });
}, { seed: 117 }));
plate(['clay', 8], { place: 'altar', focus: [520, 1330], zoom: 1.5, shot: 'full', move: 'push' }, wood({ ground: 1480, moon: [930, 330] }, (fr, t, S, sh) => {
  const c = fr.ctx, made = inv(sh.t0 - 0.2, S.event('clay-made') + 0.3, t), p = player(S.A, 320, 1590, 1.05, { keys: 'kneelTouch', ...BARE });
  at(c, ...S.altar, (d) => clayLinga(fr, d, 270, t, { made }));
  const top = S.altar[1] - 270 * lerp(0.3, 0.8, made), work = Math.sin(t * 7) * 16;
  put(fr, p, reach(S.A, reach(S.A, poseOf(p, t), 'F', [S.altar[0] - 40, top + 26 + work]), 'B', [S.altar[0] - 66, top + 100 - work]));
}, { seed: 119 }));
plate(['clay', 12], { place: 'altar', focus: [520, 1290], zoom: 1.38, shot: 'full', move: 'drift' }, wood({ ground: 1480, moon: [930, 330] }, (fr, t, S) => {
  const e = S.event('garland-laid');
  at(fr.ctx, ...S.altar, (d) => clayLinga(fr, d, 270, t, { garland: t >= e ? 1 : 0, glow: 0.4 + 0.4 * seg(t, e, e + 0.4) }));
  S.lays.draw(fr, t);
}, { seed: 121 }));

// ---- the same garland
plate(['garland', 0], { place: 'altar', focus: [470, 1270], zoom: 2, shot: 'close', move: 'push' }, wood({ ground: 1480, moon: [930, 330] }, (fr, t, S) => {
  const e = S.word('garland', 2);
  one(fr, t, S.A, 320, 1590, 1.05, { keys: [[e - 0.4, 'beaten'], [e + 0.35, { j: { ...S.kneel, torso: -2, head: -14, armF: -20, foreF: -30, armB: 8, foreB: -18 }, face: { brow: 'lift', open: 1, lookY: -0.6, look: 1 } }]], ...BARE });
}, { seed: 123, n: 50 }));
plate(['garland', 4], { place: 'altar', focus: [600, 1450], zoom: 2, move: 'pull' }, wood({ ground: 1480, moon: [930, 330] }, (fr, t, S, sh) => {
  at(fr.ctx, ...S.altar, (d) => clayLinga(fr, d, 270, t, { glow: 0.25, garland: 1 - seg(t, sh.t0 + 0.05, sh.t0 + 0.55) })); // the clay is bare
  for (let k = 0; k < 7; k++) { const q = inv(sh.t0 + 0.1, sh.t0 + 1.4, t), a = k * 0.9 + t * 1.6; at(fr.ctx, S.altar[0] + Math.sin(a) * 70, S.altar[1] - 180 - q * (150 + k * 26), (d) => { d.globalAlpha *= 1 - q; marigolds(d, [[0, 0], [1, 0]], 10); }); }
}, { seed: 125, n: 0 }));
plate(['garland', 6], (S) => ({ place: 'clearing', focus: [600, 1210], zoom: 1.75, to: [600, S.crown[1] + 150], shot: 'medium', move: 'rise' }), wood({ ground: 1610, moon: THE_HUNTERS }, (fr, t, S) => {
  const e = S.event('garland-seen'), k = seg(t, e - 0.25, e + 0.3);
  haloRings(fr.ctx, S.crown[0], S.crown[1] + 60, 190, t, { alpha: 0.55 * k }); glowDisc(fr, fr.ctx, S.crown[0], S.crown[1] + 20, 340, '#ffd27a', 0.55 * k);
  one(fr, t, S.K, 600, 1690, 1.3, { ...TURNED, ...BARE, wreath: 1 });
}, { seed: 33 }));

// ---- he understands
plate(['feet', 0], { place: 'clearing', on: [400, 1690, 1.35], shot: 'close', move: 'push' }, wood({ ground: 1610, moon: HIS }, (fr, t, S) => one(fr, t, S.A, 400, 1690, 1.35, { ...BARE, face: { open: 1, brow: 'lift', look: 1, mouth: 0.35 * seg(t, S.word('feet', 1), S.word('feet', 1) + 0.3) } }), { seed: 127 }));
plate(['feet', 3], { ...near, move: 'sink' }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => { glowDisc(fr, fr.ctx, 735, 960, 330, '#ffd27a', 0.4); S.falls.draw(fr, t); }, { seed: 129 }));
plate(['feet', 8, 0], { place: 'revealed', on: [600, 1690, 1.3], shot: 'full', divine: true, move: 'rise' }, wood({ ground: 1610, moon: THE_HUNTERS }, (fr, t, S, sh) => {
  const k = 0.75 + 0.25 * Math.sin(t * 1.6);
  godRays(fr, fr.ctx, 600, 1040, { angle: -Math.PI / 2, spread: TAU, n: 16, len: 1300, alpha: 0.13 * k, t });
  haloRings(fr.ctx, 600, 960, 260, t, { alpha: 0.7 }); glowDisc(fr, fr.ctx, 600, 1050, 620, '#ffe2a0', 0.5 * k);
  one(fr, t, S.Sh, 600, 1690, 1.3, { ...TURNED, keys: [[sh.t0, 'stand'], [sh.t0 + 0.9, 'bless']], wreath: 1 });
}, { seed: 33 }));
plate(['feet', 11], { place: 'revealed', focus: [450, 1240], zoom: 1.75, shot: 'medium', move: 'push' }, wood({ ground: 1470, moon: [860, 420] }, (fr, t, S) => one(fr, t, S.A, 420, 1610, 1.15, { keys: 'kneelPray', ...BARE, face: { brow: 'sad', lookY: -0.5, open: 0.9 }, speak: S.says('feet', 9, 14) }), { seed: 131, n: 60 }));

// ---- the smile, and the arms that take him in
plate(['courage', 0], { place: 'revealed', on: [600, 1690, 1.3], shot: 'close', move: 'drift' }, wood({ ground: 1610, moon: THE_HUNTERS }, (fr, t, S) => {
  glowDisc(fr, fr.ctx, 600, 950, 420, '#ffe2a0', 0.4);
  one(fr, t, S.Sh, 600, 1690, 1.3, { ...TURNED, wreath: 1, face: { smile: 0.45 * seg(t, S.word('courage', 1) - 0.1, S.word('courage', 1) + 0.5), open: 0.85 } });
}, { seed: 33 }));
plate(['courage', 2], { place: 'revealed', focus: [540, 1190], zoom: 1.45, shot: 'full', move: 'push', group: true }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => { glowDisc(fr, fr.ctx, 560, 1100, 520, '#ffe2a0', 0.4); S.hug.draw(fr, t); }, { seed: 133 }));
plate(['courage', 5], { place: 'revealed', focus: [540, 1130], zoom: 1.1, shot: 'wide', move: 'pull', group: true }, wood({ ground: 1420, moon: [400, 440] }, (fr, t, S) => {
  glowDisc(fr, fr.ctx, 640, 1140, 520, '#ffe2a0', 0.35);
  one(fr, t, S.P, 870, G, 0.8, { flip: true, seed: 9 });
  one(fr, t, S.Sh, 610, G, 0.8, { ...TURNED, wreath: 1, keys: 'bless', speak: S.says('courage', 7, 13) });
  one(fr, t, S.A, 215, G, 0.8, { keys: 'namaste', ...BARE });
}, { seed: 135 }));
plate(['courage', 9], { place: 'revealed', on: [420, 1690, 1.35], shot: 'medium', move: 'rise' }, wood({ ground: 1610, moon: HIS }, (fr, t, S) => {
  glowDisc(fr, fr.ctx, 420, 1100, 460, '#ffd890', 0.3); motes(fr.ctx, fr, t, 12, { n: 26 });
  one(fr, t, S.A, 420, 1690, 1.35, { ...BARE, keys: 'lookUp' });
}, { seed: 137 }));

// ---- the Pashupata, and a warning
plate(['pashupat', 0], { place: 'revealed', focus: [540, 1130], zoom: 1.28, shot: 'full', move: 'push', group: true }, wood({ ground: 1470, moon: BETWEEN }, (fr, t, S) => { S.fr = fr; S.now = t; S.gift.draw(fr, t); }, { seed: 139 }));
plate(['pashupat', 5], { place: 'revealed', focus: [560, 1180], zoom: 1.7, shot: 'medium', move: 'drift' }, wood({ ground: 1570, moon: HIS }, (fr, t, S) => {
  const p = player(S.A, 400, 1660, 1.2, { ...BARE, face: { lookY: -0.3, look: 1 } }), grip = [625, 1200];
  put(fr, p, reach(S.A, reach(S.A, poseOf(p, t), 'F', grip), 'B', [grip[0] - 20, grip[1] + 70]));
  at(fr.ctx, ...grip, (c) => { c.rotate(-Math.PI / 2); c.translate(40, 0); pashupata(fr, c, 560, t); });
}, { seed: 141 }));
plate(['pashupat', 7], { place: 'revealed', on: [610, 1690, 1.3], shot: 'medium', move: 'push' }, wood({ ground: 1610, moon: THE_HUNTERS }, (fr, t, S, sh) => {
  glowDisc(fr, fr.ctx, 610, 1000, 480, '#ffe2a0', 0.35);
  one(fr, t, S.Sh, 610, 1690, 1.3, { ...TURNED, wreath: 1, keys: [[sh.t0, 'stand'], [sh.t0 + 0.6, { j: { armF: -42, foreF: -116, armB: 10, foreB: -10, head: 3 }, hands: { F: 'point' }, face: { brow: 'stern' } }]], speak: S.says('pashupat', 7, 13) });
}, { seed: 33 }));

// ---- a poet wrote it down
plate(['truly', 0], { place: 'war', focus: [540, 1010], zoom: 1.1, move: 'panL' }, (fr, t, S, sh) => {
  cloth(fr, t); frame(fr, sh, t);
  silhouette(fr, (c, o) => {
    S.told.shadows(c, t, o);
  }, { who: ['arjuna', 'kirata'] });
  frameScreen(fr, t);
}, { kind: 'dissolve', dur: 0.6 });
const study = (draw) => (fr, t, S, sh) => {
  const c = fr.ctx;
  frame(fr, sh, t); nightStage(fr, t, { floor: 1500, moon: 0.75, moonX: 800, moonY: 420, moonR: 90, drapes: false });
  for (const [x, y, s] of [[180, 1560, 1.3], [900, 1570, 1.4]]) { pool(c, x, y, 300 * s, 70 * s); diya(fr, c, x, y, 52 * s, t, x); }
  draw(fr, t, S, sh, c);
};
plate(['truly', 6], { place: 'study', focus: [520, 1230], zoom: 1.3, shot: 'full', move: 'push' }, study((fr, t, S, sh, c) => {
  for (let k = 0; k < 4; k++) at(c, 800 + (k % 2) * 12, 1530 - k * 44, (d) => pothi(fr, d, 210, '', t, { glow: 0 }));
  const p = player(S.V, 440, 1560, 1.25, { keys: 'sit', hold: { F: 'stylus', B: null }, face: { lookY: 0.9, look: 0.8 } }), y = 1395;
  const pose = { ...poseOf(p, t) }; pose.j = { ...pose.j, torso: 10, head: 14 };
  const write = [590 + 60 * ((t * 0.55) % 1), y - 8 - 6 * Math.abs(Math.sin(t * 13))], done = reach(S.V, reach(S.V, pose, 'F', write), 'B', [520, y + 14]);
  put(fr, p, { ...done, hands: { F: 'fist', B: 'open' } });
  at(c, 620, y + 22, (d) => { d.rotate(-0.06); pothi(fr, d, 270, '', t, { glow: 0, leaves: 2 }); for (let k = 0; k < 3; k++) { d.fillStyle = '#6a3a18'; for (let i = 0; i < 11; i++) d.fillRect(-112 + i * 20, -20 + k * 15, 13, 3); } });
}), { kind: 'dissolve', dur: 0.5 });
plate(['truly', 13], { place: 'study', focus: [540, 1010], zoom: 1.12, move: 'pull' }, study((fr, t, S, sh, c) => {
  const e = S.event('poem'), open = seg(t, S.word('truly', 13) + 0.5, S.word('truly', 14) + 0.7);
  glowDisc(fr, c, 540, 960, 620, '#ffb860', 0.28 * seg(t, e - 0.3, e + 0.5));
  at(c, 540, 960, (d) => pothi(fr, d, 700, 'किरातार्जुनीयम्', t, { glow: 0.9 * seg(t, e, e + 0.5), leaves: 18, open, fan: 0.052, pivot: -0.28 }));
}));

// ---- beaten, and standing again
plate(['moral', 0], { place: 'clearing', focus: [470, 1220], zoom: 1.4, shot: 'full', move: 'push' }, wood({ ground: 1470, moon: HIS }, (fr, t, S) => {
  const r = prng(44);
  for (let k = 0; k < 9; k++) at(fr.ctx, 200 + r() * 700, 1590 + r() * 110, (d) => { d.rotate(r() * TAU); arrow(d, 120); });
  one(fr, t, S.A, 430, 1590, 1.05, { keys: 'beaten', hold: { F: 'hilt', B: null } });
}, { seed: 143 }), { kind: 'dissolve', dur: 0.6 });
plate(['moral', 6], { place: 'clearing', on: [440, 1690, 1.3], shot: 'full', move: 'rise' }, wood({ ground: 1610, moon: HIS }, (fr, t, S, sh) => {
  const e = S.event('stands-again');
  glowDisc(fr, fr.ctx, 440, 1150, 480, '#ffd890', 0.3 * seg(t, e, e + 0.8));
  one(fr, t, S.A, 440, 1690, 1.3, { keys: [[sh.t0, 'beaten'], [e - 0.1, 'beaten'], [e + 0.75, { j: { armF: -14, foreF: -20, armB: 14, foreB: -14, head: -6, torso: -3, thighF: -5, thighB: 5 }, hands: { F: 'fist', B: 'fist' }, face: { brow: 'calm', lookY: -0.3 } }, 'inOut']], ...BARE });
}, { seed: 145 }));
plate(['moral', 10], { place: 'clearing', on: [600, 1740, 1.5], shot: 'medium', move: 'push' }, wood({ ground: 1650, moon: THE_HUNTERS, cliff: 760 }, (fr, t, S) => one(fr, t, S.K, 600, 1740, 1.5, { ...TURNED, ...BARE }), { seed: 21, near: { sides: [-1] } }));
plate(['moral', 12], { place: 'revealed', on: [600, 1740, 1.5], shot: 'medium', move: 'drift' }, wood({ ground: 1650, moon: THE_HUNTERS, cliff: 760 }, (fr, t, S) => {
  glowDisc(fr, fr.ctx, 600, 960, 460, '#ffe2a0', 0.4);
  one(fr, t, S.Sh, 600, 1740, 1.5, { ...TURNED, wreath: 1, hold: { F: null, B: null } });
}, { seed: 21, near: { sides: [-1] } }), { kind: 'dissolve', dur: 0.7 });

// ---- the curtain call
function curtainCall(fr, t, S, sh, close) {
  const { ctx } = fr;
  frame(fr, sh, t);
  ctx.fillStyle = gradient(ctx, 0, 0, 0, H, [[0, '#0d1830'], [0.45, '#2f6a68'], [0.8, '#1d4a42'], [1, '#0c1a18']]); ctx.fillRect(-200, -200, W + 400, H + 400);
  for (let k = 0; k < 6; k++) deodar(ctx, 60 + k * 195, 1100 + (k % 2) * 20, 520 + (k % 3) * 70, '#245a50', '#4a8a78', 300 + k);
  glowDisc(fr, ctx, 540, 860, 520, '#ffcf80', 0.45);
  garland(ctx, t, { y: 150, sag: 50, swags: 4, seed: 9 });
  boards(ctx, 1090, { color: '#4a2a14' });
  for (let k = 0; k < 9; k++) diya(fr, ctx, 70 + k * 117, 1520, 34, t, 90 + k);
  [[S.A, 200, false, {}], [S.Sh, 540, false, { wreath: 1 }], [S.P, 880, true, {}]].forEach(([rig, x, flip, o], i) => puppet(fr, rig, i === 1 ? 'bless' : 'namaste', t, x, 1090, 0.66, { seed: 80 + i, halo: 0.3, flip, ...(i === 1 ? {} : BARE), ...o }));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  sideDrapes(fr, ctx, t, { open: 0.86 });
  pelmet(ctx, { mono: null });
  if (close > 0) curtains(fr, ctx, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', zoom: 1.02, move: 'pull', amount: 0.3 }, (fr, t, S, sh) => curtainCall(fr, t, S, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', zoom: 1.08, move: 'push', amount: 0.3 }, (fr, t, S, sh) => curtainCall(fr, t, S, sh, smooth(inv(S.event('curtain-moves'), S.event('curtain-moves') + 1.7, t))));

// ------------------------------------------------------------------ the film
export default film({
  seed: 20261211,
  plates,
  cast: (S) => {
    const R = rigs(), { A, K, Sh } = R, E = S.event, big = [1690, 1.35];
    /** A mouth that says words i to j of a line. */
    const says = (line, i, j) => lips(Array.from({ length: j - i + 1 }, (_, k) => { const a = S.word(line, i + k); let b = a + 0.4; try { b = S.word(line, i + k + 1); } catch { /* the last word */ } return { start: a, end: Math.min(b, a + 0.55) }; }));
    // the fight: where each stands when they are within reach
    const his = (o = {}) => player(A, 335, 1560, 1, o), theirs = (o = {}) => player(K, 725, 1560, 1, { ...TURNED, ...BARE, ...o });
    const loose = E('both-loose'), headTop = K.point(poseOf(theirs(), E('sword-breaks')), 'head', [26, -96]);
    const far = (x, o = {}) => player(x < 540 ? A : K, x, G, 0.8, x < 540 ? o : { ...TURNED, ...o });
    const altar = [625, 1610];
    const trunk = (c, p, u, a) => at(c, p[0], p[1], (d) => { d.rotate(a); d.translate(0, 210 * u); deodar(d, 0, 0, 430 * u, '#1f5548', '#5a9a80', 77); d.fillStyle = '#4a3322'; d.fillRect(-9 * u, -40 * u, 18 * u, 70 * u); });
    const boulder = (c, p, u, a) => at(c, p[0], p[1], (d) => { d.rotate(a); d.scale(0.66, 0.66); curve(d, [[-70, -14], [-44, -58], [14, -66], [62, -34], [70, 20], [30, 60], [-34, 56], [-68, 28]].map(([x, y]) => [x * u, y * u]), true, 0.2); paint(d, '#7d786a', {}, { width: 3.4, grad: topLight(d, '#7d786a', -66 * u, 60 * u, 0.3) }); for (const [x, y, z, w] of [[-30, -30, 8, -8], [8, -8, 30, 24], [-40, 20, -8, 34]]) line(d, [[x * u, y * u], [z * u, w * u]], 'rgba(40,34,28,0.6)', 3, {}); });
    const wound = wounds(R.boar, 540, 1590, 1.45, { phase: E('both-hit') * 2.1 });
    const T = E('tree-breaks'), Q = E('stone-breaks'), belly = K.point(poseOf(far(870, BARE), Q), 'torso', [38, -72]);
    return {
      ...R, says, altar, belly, wounds: wound, kneel: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70 },
      first: duel(A, K, 360, 360 + 1700, ...big), both: duel(A, K, 135, 925, 1470, 0.66), last: duel(A, K, 600 - 1900, 600, 1740, 1.5), end: duel(A, K, 600 - 1700, 600, 1690, 1.3),
      his: shoot({ by: player(A, 380, ...big), mark: [2200, 1420], releases: [loose], drawn: E('bow-drawn') - 0.6 }),
      goesOn: shoot({ by: player(A, 380, ...big), mark: [2200, 1420], releases: [loose], drawn: S.word('both', 0) - 0.3 }),
      theirs: shoot({ by: player(K, 700, ...big, TURNED), mark: [-1100, 1420], releases: [loose], drawn: S.word('stop', 12) - 0.35 }),
      oneSide: shoot({ by: { ...far(160), ground: 1370 }, mark: [450, 1280], releases: [loose], drawn: loose - 1.5 }), otherSide: shoot({ by: { ...far(920), ground: 1370 }, mark: [650, 1280], releases: [loose], drawn: loose - 1.45 }),
      left: shoot({ by: player(A, -900, ...big), mark: wound[0], releases: [loose], drawn: loose - 3 }), right: shoot({ by: player(K, 1980, ...big, TURNED), mark: wound[1], releases: [loose], drawn: loose - 3 }),
      rain: shoot({ by: player(A, 360, ...big), to: player(K, 2060, ...big, { ...TURNED, ...BARE }), releases: ['rain-1', 'rain-2', 'rain-3'].map((e) => E(e)), after: 'break' }),
      volley: volley({ by: 'arjuna', to: player(K, 600, 1690, 1.3, { ...TURNED, ...BARE }), start: S.word('unhurt', 7) - 0.3, end: 60.5 }),
      blow: strike({ by: his(BARE), to: theirs(), weapon: 'bowstave', start: E('bow-blow') - 0.85, hit: E('bow-blow'), end: E('bow-blow') + 0.9 }),
      taken: snatch({ by: theirs(), to: his(BARE), what: 'bow', start: E('bow-snatched') - 1.15, grip: E('bow-snatched') - 0.32, end: E('bow-snatched') + 0.55 }),
      blade: strike({ by: his(BARE), to: theirs(), mark: headTop, weapon: 'sword', start: E('sword-breaks') - 1.25, hit: E('sword-breaks'), end: E('sword-breaks') + 1.1, breaks: true }),
      tree: hurl({ by: far(200, BARE), to: far(870, BARE), what: 'tree', draw: trunk, spin: 0.35, start: T - 1.15, release: T - 0.36, air: 0.36, end: T + 0.02 }),
      stone: hurl({ by: far(200, BARE), to: far(870, BARE), mark: belly, what: 'stone', draw: boulder, spin: 0.8, start: T + 0.02, release: Q - 0.32, air: 0.32 }),
      told: shoot({ by: player(A, 215, 1490, 0.86), to: player(K, 870, 1490, 0.86, { ...TURNED, ...BARE }), releases: [0.1, 0.95, 1.8].map((k) => S.word('truly', 0) + k), after: 'break' }),
      wrestle: grapple({ by: player(K, 690, 1560, 1, { ...TURNED, ...BARE }), to: player(A, 395, 1560, 1, BARE), start: E('grapple') - 0.3, press: E('crushed') - 0.35 }),
      lays: offer({ by: player(A, 320, 1590, 1.05, { keys: 'kneelTouch', ...BARE }), at: [altar[0] - 26, altar[1] - 205], what: 'garland', draw: (c, p, u) => at(c, p[0], p[1], (d) => garlandHeld(d, 170 * u, 0)), start: E('garland-laid') - 0.75, lay: E('garland-laid'), end: E('garland-laid') + 0.7, both: true }),
      falls: bowTo({ by: player(A, 425, 1560, 1, BARE), to: theirs({ wreath: 1 }), how: 'feet', start: E('at-his-feet') - 0.85, down: E('at-his-feet') }),
      hug: embrace({ by: player(Sh, 650, 1560, 1, { ...TURNED, wreath: 1 }), to: player(A, 300, 1560, 1, BARE), start: E('embrace') - 0.9, close: E('embrace') }),
      gift: give({ by: player(Sh, 720, 1560, 0.95, { ...TURNED, wreath: 1 }), to: player(A, 380, 1560, 0.95, BARE), what: 'pashupata', start: E('astra-comes') - 0.5, meet: E('astra-given'), end: E('astra-given') + 1,
        draw: (c, p, u) => at(c, p[0], p[1], (d) => { const k = seg(S.now, E('astra-comes') - 0.15, E('astra-comes') + 0.3); if (k > 0) { d.globalAlpha *= k; d.rotate(-Math.PI / 2); pashupata(S.fr, d, 330 * u, S.now, { power: k }); } }) }),
      chest: K.point(poseOf(far(870, BARE), T), 'torso', [36, -106]),
      crown: K.point(poseOf(player(K, 600, 1690, 1.3, { ...TURNED, ...BARE }), 96), 'head', [0, -90]),
    };
  },
});
