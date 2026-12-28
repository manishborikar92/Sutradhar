// Three cities and one arrow. The cities are always on the right and above, turning; Shiva is always on the left, looking
// at them. Everything the gods are is gathered behind one shot, and then nothing moves until the cities stand in one line.
// Shots start on the words that name them; what is done happens at the timeline's events, which the sound shares.
import { film, chain } from '../../theatre/film.mjs';
import { hurl, bowTo } from '../../theatre/actions/index.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { sky, morning, west, stars, war, snow, kashi, dark, at, one, says, gods, brothers, turning, chariot, driver, archer, power, stream, theArrow, plan, sparrow, onRock, SIT, EMPTY, SHIVA_AT, BRAHMA_AT, MAN, rigs, lotusThrone, skyCity, round, threeAsOne, sunWheel, moonWheel, DECK, WHEEL, worlds, pothi, bolt, flame, diya, petalFall, godRays, haloRings, glowDisc, seg, player, walk, drawHeld, PALM, creature, W, H, lerp, clamp, inv, smooth, drift, rgba, TAU, canter, wideSky, car } from './scenes.mjs';

const { plates, plate } = chain();
const TRISHUL = { hold: { F: null, B: 'trishul' } };
const AFRAID = { j: { armB: 16, foreB: -60, armF: -96, foreF: -70, torso: -8, head: -8 }, face: { brow: 'sad', open: 1, lookY: -0.4 } };
const ASHAMED = { j: { head: 20, torso: 7, armF: -8, foreF: -14, armB: 8, foreB: -10 }, face: { open: 0.5, lookY: 0.8, brow: 'sad' } };
const CHEER = { j: { armF: -150, foreF: -20, armB: 16, foreB: -40, head: -10, torso: -3 }, face: { brow: 'lift', smile: 0.3 } };
const PROUD = { j: { armB: 24, foreB: -46, armF: -22, foreF: -70, torso: -5, head: -7 }, face: { brow: 'stern' } };
const ROUND = { at: [560, 700], rx: 330, ry: 230, s: 0.42 };
const PEAK = { ground: 1500 }, SEAT = [360, 1500, 1];

// ---- three cities, one arrow
plate(0, { place: 'sky', focus: [540, 820], zoom: 1.04, shot: 'establish', move: 'pull' }, sky({ ground: 1660 }, (fr, t) => turning(fr, t, 0.08 + t * 0.05, { ...ROUND, at: [540, 760], s: 0.5 }, { track: 0.6 })));
plate(['hook', 4, -0.1], { place: 'sky', focus: [560, 900], zoom: 1.5, shot: 'close', move: 'push' }, sky({ ground: null }, (fr, t, S) => { const e = S.event('arrow-gleams'); theArrow(fr, t, 830, 760, 3.1, -0.42, { fire: 0.6 * seg(t, e - 0.2, e + 0.4), blue: 0.5, glow: 0.7 }); godRays(fr, fr.ctx, 830, 760, { angle: 0, spread: TAU, n: 12, len: 700, alpha: 0.16 * seg(t, e, e + 0.5), t }); }));
plate(['hook', 7, -0.1], { place: 'sky', focus: [500, 980], zoom: 1.24, shot: 'medium', move: 'rise' }, sky({ ground: 1760, bank: 1800 }, (fr, t, S) => { turning(fr, t, 0.3 + t * 0.03, { at: [650, 505], rx: 135, ry: 60, s: 0.19 }); S.aimed.draw(fr, t); }));
plate(['title', 0, -0.1], { place: 'sky', focus: [540, 1100], zoom: 1.04, shot: 'wide', move: 'drift' }, sky({ ground: 1560, bank: 1680 }, (fr, t, S) => { turning(fr, t, 0.55 + t * 0.03, { at: [640, 560], rx: 270, ry: 130, s: 0.34 }, { track: 0.5 }); ride(fr, t, S, 330, 1580, 0.6, { shiva: { keys: 'lookUp' } }); }));

/** The chariot with Shiva and Brahma in it. shiva, brahma: one()'s options; bow: an archer to draw in his place; o: chariot()'s. */
function ride(fr, t, S, x, g, s, { shiva = {}, brahma = {}, bow = null, reins = 1, o = {} } = {}) {
  const u = s * MAN;
  chariot(fr, t, S, x, g, s, { ...o, riders: (y) => {
    if (bow) bow.draw(fr, t); else if (shiva) one(fr, t, S.Sh, x + SHIVA_AT * s, y, u, { aloft: true, ...TRISHUL, ...shiva });
    if (brahma) driver(fr, t, S, x + BRAHMA_AT * s, y + 100 * s, u, { reins, to: [x + 700 * s, g - 330 * s], o: brahma });
  } });
}

// ---- the boon
const COURT = { ground: 1560 };
plate(['boon', 0, -0.2], { place: 'brahmaloka', focus: [560, 1080], zoom: 1.3, shot: 'full', move: 'push', group: true }, stars({ ground: 1640 }, (fr, t, S) => brothers(fr, t, S, [[0, 330, -20], [1, 800, -20], [2, 565, 20]], 1650, 1.1, (i, k) => ({ keys: [[0, k === 2 ? { ...PROUD, j: { ...PROUD.j, armF: -30, foreF: -96 } } : PROUD]] }))), { kind: 'dissolve', dur: 0.45 });
plate(['boon', 6, -0.15], { place: 'brahmaloka', focus: [530, 1060], zoom: 1.1, shot: 'wide', move: 'panL', group: true }, stars(COURT, (fr, t, S) => {
  const e = S.event('boon-given'); lotusThrone(fr, t, S.B, 280, 1420, 0.86, { keys: [[e - 0.6, 'sit'], [e, { j: { thighF: -90, shinF: 158, thighB: -88, shinB: 160, footF: -60, footB: -60, armB: -10, foreB: -40, armF: -58, foreF: -86 } }]] }); power(fr, 455, 1010, 26 * seg(t, e - 0.2, e + 0.3), t);
  brothers(fr, t, S, [[0, 650, -40], [1, 930, -50], [2, 800, 10]], 1600, 0.82, { hold: { F: null, B: null }, keys: 'namaste' });
}));
plate(['boon', 10, -0.15], { place: 'dark', focus: [540, 900], zoom: 1.16, shot: 'full', move: 'push' }, dark((fr, t, S) => { const e = S.event('made-one'); const k = seg(t, e - 1, e + 0.05), a = (i) => (i / 3) * TAU + t * 0.7 * (1 - k) - 0.5; plan(fr, fr.ctx, 540, 860, 500, t * 1.4, { join: k }); at(fr.ctx, 540, 860 + 130 * k, (d) => threeAsOne(fr, d, 0.3, t, { join: k, from: [0, 1, 2].map((i) => [Math.cos(a(i)) * 310, Math.sin(a(i)) * 310 + 40, 0.3, i]) })); }, { from: [540, 900], color: '#1f2450' }), { kind: 'dissolve', dur: 0.35 });
plate(['boon', 18, -0.1], { place: 'dark', focus: [540, 900], zoom: 1.42, shot: 'full', move: 'drift' }, dark((fr, t, S) => {
  const e = S.event('pierced-plan'), k = clamp((t - e + 0.5) / 0.5), x = lerp(-60, 690, smooth(k)); plan(fr, fr.ctx, 540, 900, 500, t * 1.4, { join: 1 }); at(fr.ctx, 540, 1030, (d) => threeAsOne(fr, d, 0.3, t, { join: 1 })); theArrow(fr, t, x, 900 - (x - 540) * 0.36, 2.2, -0.346, { fire: 0.7, glow: 0.8 });
  const q = Math.exp(-Math.max(0, t - e) * 3); if (t > e) for (const r of [150, 250, 350]) { fr.ctx.beginPath(); fr.ctx.arc(540, 900, r + (1 - q) * 120, 0, TAU); fr.ctx.strokeStyle = rgba('#ffe0a0', 0.8 * q); fr.ctx.lineWidth = 6; fr.ctx.stroke(); }
}, { from: [540, 900], color: '#1f2450' }));
plate(['boon', 25, -0.1], { place: 'brahmaloka', focus: [560, 1040], zoom: 1.4, shot: 'medium', move: 'rise', group: true }, stars({ ground: 1700 }, (fr, t, S, sh) => brothers(fr, t, S, [[0, 320, -30], [1, 810, -30], [2, 565, 20]], 1700, 1.1, (i) => ({ keys: [[sh.t0 - 0.1, PROUD], [sh.t0 + 0.5 + i * 0.08, { j: { armB: 30, foreB: -96, armF: -20, foreF: -76, torso: -9, head: -14 }, face: { brow: 'stern', smile: 0.3, mouth: 0.6 } }]] }))));

// ---- a builder's drawing stands up
const YARD = { from: [560, 1240], color: '#4a3418' };
plate(['cities', 0, -0.15], { place: 'dark', focus: [540, 1170], zoom: 1.18, shot: 'full', move: 'push' }, dark((fr, t, S) => {
  const e = S.event('plan-lit'); plan(fr, fr.ctx, 700, 1460, 420, t, { flat: 0.3, k: seg(t, e - 0.5, e + 0.5) }); glowDisc(fr, fr.ctx, 700, 1430, 500, '#ffce6a', 0.4 * seg(t, e, e + 0.6));
  one(fr, t, S.M, 330, 1590, 1.06, { hold: undefined, aloft: true, keys: [[0, { j: { armB: 12, foreB: -30, armF: -62, foreF: -10, torso: 9, head: 16 }, hands: { F: 'point' }, face: { lookY: 0.9, brow: 'calm' } }]] });
}, YARD), { kind: 'dissolve', dur: 0.4 });
plate(['cities', 3, -0.15], { place: 'dark', focus: [540, 1050], zoom: 1.08, shot: 'wide', move: 'pull' }, dark((fr, t, S) => {
  const e = S.event('cities-rise'), c = fr.ctx; plan(fr, c, 690, 1540, 480, t * 0.3, { flat: 0.3 });
  [[2, 810, 1290, 0.44], [1, 440, 960, 0.4], [0, 800, 790, 0.44]].forEach(([k, x, y, s], i) => { const q = seg(t, e - 0.9 + i * 0.16, e + 0.35 + i * 0.16); if (q > 0) { c.save(); c.globalAlpha *= Math.min(1, q * 2); at(c, x, lerp(1560, y, q), (d) => skyCity(fr, d, k, s * (0.3 + 0.7 * q), t)); c.restore(); } });
  one(fr, t, S.M, 220, 1620, 0.78, { hold: undefined, aloft: true, keys: [[0, 'stand'], [e - 0.7, { j: { armB: 12, foreB: -30, armF: -146, foreF: -16, torso: -4, head: -16 }, face: { lookY: -1, brow: 'lift' } }]] });
}, YARD));
const grand = (k, s, y) => (fr, t, S) => { const c = fr.ctx; godRays(fr, c, 540, y - 200, { angle: -Math.PI / 2, spread: TAU, n: 16, len: 1300, color: ['#ffe2a0', '#dfeeff', '#ff9a5a'][k], alpha: 0.13, t }); at(c, 540, y, (d) => skyCity(fr, d, k, s, t, { glow: 0.9, bob: 0 })); one(fr, t, S.T[k], 540, y - 160 * s, 0.4, { hold: undefined, aloft: true, seed: 50 + k, flip: true, keys: [[0, PROUD]] }); };
plate(['cities', 6, -0.12], { place: 'sky', focus: [540, 950], zoom: 1.12, shot: 'wide', move: 'rise' }, sky({ hour: 'dawn', ground: 1500, bank: 1690 }, grand(0, 0.92, 1130)));
plate(['cities', 10, -0.12], { place: 'sky', focus: [540, 900], zoom: 1.22, shot: 'wide', move: 'drift' }, sky({ hour: 'night', ground: 1540, bank: 1690 }, grand(1, 0.92, 1130)));
plate(['cities', 14, -0.12], { place: 'sky', focus: [540, 980], zoom: 1.1, shot: 'wide', move: 'push' }, sky({ hour: 'dusk', ground: null, earth: 1290 }, grand(2, 0.94, 1180)));

// ---- heaven is emptied
const FIELD = { ground: 1540 };
plate(['havoc', 0, -0.15], { place: 'heaven', focus: [560, 1090], zoom: 1.2, shot: 'wide', move: 'panL', group: true }, war({ ...FIELD, feet: 1720 }, (fr, t, S, sh) => {
  const x = -70 * (t - sh.t0), step = (i) => ({ ...walk(t * 1.3 + i * 0.27, { stride: 1 }), face: { brow: 'stern' } }); brothers(fr, t, S, [[0, 430 + x, -30], [1, 900 + x, -30], [2, 670 + x, 20]], 1620, 1, (i) => ({ keys: [[0, step(i)]] }));
}));
plate(['havoc', 4, -0.12], { place: 'heaven', focus: [520, 1160], zoom: 1.24, shot: 'wide', move: 'drift', group: true }, war({ ...FIELD, feet: 1720 }, (fr, t, S, sh) => {
  const x = -190 * (t - sh.t0); brothers(fr, t, S, [[2, 950 + x * 0.3, -40]], 1560, 0.9, { keys: [[0, { ...walk(t * 1.4, { stride: 1 }), face: { brow: 'stern' } }]] });
  gods(fr, t, S, [[1, 330, -30], [3, 540, 0], [0, 730, -20]].map(([k, q, d]) => [k, q + x, d]), 1610, 0.84, (i) => ({ aloft: true, keys: [[0, { ...walk(t * 2 + i * 0.3, { stride: 1.25 }), face: { brow: 'sad', open: 1 } }]] }));
}));
plate(['havoc', 7, -0.25], { place: 'heaven', focus: [540, 1000], zoom: 1.08, shot: 'wide', move: 'push' }, war({ ...FIELD, feet: 1720, towers: false }, (fr, t, S) => { at(fr.ctx, 800, 860, (d) => skyCity(fr, d, 2, 0.6, t, { glow: 0.8 })); S.throw.draw(fr, t); const w = S.throw.weapon(t); if (w?.flying) glowDisc(fr, fr.ctx, ...w.p, 200, '#bfe4ff', 0.9); }));
plate(['havoc', 9, -0.02], { place: 'heaven', focus: [560, 900], zoom: 1.46, shot: 'close', move: 'pull' }, war({ ground: null, towers: false }, (fr, t, S) => {
  const e = S.event('vajra-breaks'), q = Math.max(0, t - e), c = fr.ctx, k = Math.exp(-q * 2.6), hit = [560, 860]; at(c, 700 + Math.sin(q * 50) * 10 * k, 1010, (d) => skyCity(fr, d, 2, 1.5, t, { glow: 0.6, bob: 0 }));
  glowDisc(fr, c, ...hit, 640, '#dff2ff', k); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + Math.floor(t * 10); bolt(fr, c, hit, [hit[0] + Math.cos(a) * 460, hit[1] + Math.sin(a) * 460], Math.floor(t * 10) * 9 + i, { alpha: Math.max(0, k * 1.2 - 0.2), w: 8 }); }
  for (const m of [-1, 1]) at(c, hit[0] - (90 + m * 60) * q * 1.3, hit[1] - 120 * q + 620 * q * q, (d) => { d.rotate(-3 * q + m); d.save(); d.beginPath(); d.rect(-130, m > 0 ? 0 : -170, 260, 170); d.clip(); d.scale(1.7, 1.7); drawHeld(d, 'vajra', [0, 0], 1); d.restore(); });
}), { kind: 'flash', dur: 0.2 });

// ---- who can do it
plate(['plea', 0, -0.2], { place: 'brahmaloka', focus: [530, 1080], zoom: 1.12, shot: 'wide', move: 'panR', group: true }, stars(COURT, (fr, t, S) => { lotusThrone(fr, t, S.B, 280, 1420, 0.86, { speak: says(S, 'plea', 0, 1) }); gods(fr, t, S, [[1, 650, -50], [3, 800, -30]], 1590, 0.8, { aloft: true, keys: 'namaste' }); one(fr, t, S.I, 920, 1620, 0.84, { flip: true, aloft: true, keys: [[0, ASHAMED]] }); }), { kind: 'dissolve', dur: 0.4 });
plate(['plea', 2, -0.15], { place: 'brahmaloka', focus: [470, 960], zoom: 1.6, shot: 'medium', move: 'push' }, stars({ ground: 1620 }, (fr, t, S) => { const e = S.event('shown-one'); lotusThrone(fr, t, S.B, 390, 1500, 1.24, { speak: says(S, 'plea', 2, 6), keys: [[e - 0.5, 'sit'], [e, { j: { thighF: -90, shinF: 158, thighB: -88, shinB: 160, armB: -10, foreB: -40, armF: -60, foreF: -96 }, hands: { F: 'point' } }]] }); }));
plate(['plea', 7, -0.15], { place: 'kailas', focus: [500, 1040], zoom: 1.06, shot: 'establish', move: 'pull' }, snow({ ...PEAK, moon: [860, 330] }, (fr, t, S) => onRock(fr, t, S, 470, 1500, 0.9, SIT.still, TRISHUL)), { kind: 'dissolve', dur: 0.5 });
plate(['plea', 12, -0.15], { place: 'kailas', focus: [560, 1180], zoom: 1.24, shot: 'full', move: 'drift', group: true }, snow(PEAK, (fr, t, S) => { gods(fr, t, S, [[3, 985, -50]], 1590, 0.8, { keys: 'namaste' }); onRock(fr, t, S, 280, 1500, 0.92, SIT.still, TRISHUL); S.bow.draw(fr, t); }));

// ---- half of his strength
plate(['offer', 0, -0.15], { place: 'kailas', focus: [420, 1010], zoom: 1.85, shot: 'close', move: 'push' }, snow({ ...PEAK, ground: 1560 }, (fr, t, S, sh) => onRock(fr, t, S, 400, 1580, 1.24, [[sh.t0 + 0.2, SIT.still], [sh.t0 + 0.9, SIT.hears]], TRISHUL)));
plate(['offer', 2, -0.15], { place: 'kailas', focus: [540, 1140], zoom: 1.3, shot: 'full', move: 'rise' }, snow(PEAK, (fr, t, S) => {
  const e = S.event('held-out'), p = onRock(fr, t, S, 310, 1500, 1, [[e - 0.6, SIT.hears], [e, SIT.gives]], { ...TRISHUL, speak: says(S, 'offer', 2, 5) }), h = S.Sh.point(p, 'handF', PALM); power(fr, h[0] + 26, h[1] - 86, 62 * seg(t, e - 0.2, e + 0.5), t, '#9fd8ff');
  one(fr, t, S.I, 860, 1590, 0.96, { flip: true, keys: 'namaste' });
}));
plate(['offer', 6, -0.12], { place: 'kailas', focus: [600, 1160], zoom: 1.4, shot: 'full', move: 'push', group: true }, snow(PEAK, (fr, t, S, sh) => {
  const k = seg(t, sh.t0 + 0.2, sh.t1); gods(fr, t, S, [[1, 915, -50]], 1590, 0.84, { keys: [[0, AFRAID]] });
  const p = one(fr, t, S.I, 640, 1610, 1, { keys: [[sh.t0, { j: { armF: -84, foreF: -10, armB: -70, foreB: -16, torso: -4, head: -4 }, face: { open: 1 } }], [sh.t1, { j: { armF: -50, foreF: -8, armB: -40, foreB: -14, torso: 20, head: 10, thighF: -34, shinF: 52, thighB: -8, shinB: 40 }, face: { brow: 'sad', open: 1 } }]], flip: true }), h = S.I.point(p, 'handF', PALM); power(fr, h[0] - 20, h[1] - 66 + Math.sin(t * 38) * 4 * k, 74, t, '#9fd8ff');
}));
plate(['offer', 8, -0.12], { place: 'kailas', focus: [560, 1080], zoom: 1.52, shot: 'medium', move: 'drift', group: true }, snow({ ...PEAK, ground: 1600 }, (fr, t, S) => { glowDisc(fr, fr.ctx, 80, 1200, 700, '#9fd8ff', 0.6); gods(fr, t, S, [[0, 400, -20], [3, 850, -20], [1, 620, 20]], 1690, 1.12, (i) => ({ keys: [[0, { ...AFRAID, j: { ...AFRAID.j, armF: -96 - i * 9, foreF: -70 + i * 10 } }]], speak: says(S, 'offer', 8, 10) })); }));
plate(['offer', 11, -0.15], { place: 'kailas', focus: [540, 1160], zoom: 1.27, shot: 'full', move: 'sink', group: true }, snow(PEAK, (fr, t, S) => {
  const e = S.event('too-heavy'), k = seg(t, e - 0.1, e + 0.5); onRock(fr, t, S, 300, 1500, 0.94, SIT.gives, TRISHUL); gods(fr, t, S, [[1, 955, -50]], 1590, 0.84, { keys: [[0, ASHAMED]] });
  one(fr, t, S.I, 740, 1610, 0.92, { flip: true, keys: [[e - 0.7, { j: { armF: -50, foreF: -8, armB: -40, foreB: -14, torso: 20, head: 10, thighF: -34, shinF: 52, thighB: -8, shinB: 40 }, face: { brow: 'sad' } }], [e, 'beaten', 'in']] }); power(fr, lerp(620, 486, k), lerp(1390, 1080, k), 60, t, '#9fd8ff');
}));

// ---- half of everyone's
plate(['give', 0, -0.15], { place: 'kailas', focus: [450, 1010], zoom: 1.66, shot: 'medium', move: 'push' }, snow({ ...PEAK, ground: 1560 }, (fr, t, S, sh) => onRock(fr, t, S, 400, 1580, 1.24, [[sh.t0 + 0.3, SIT.hears], [sh.t0 + 1.2, SIT.gives]], { ...TRISHUL, face: { smile: 0.24 }, speak: says(S, 'give', 2, 8) })));
const circle = [[1, 620, -110], [3, 800, -130], [0, 950, -60], [2, 720, 10]];
plate(['name', 0, -0.2], { place: 'kailas', focus: [540, 1080], zoom: 1.12, shot: 'wide', divine: true, move: 'pull', group: true }, snow(PEAK, (fr, t, S, sh) => {
  const e = S.event('light-leaves'), k = clamp((t - sh.t0) / (sh.t1 - sh.t0 + 0.3)); glowDisc(fr, fr.ctx, 260, 1100, 640, '#ffe0a0', 0.6 * seg(t, e, sh.t1)); onRock(fr, t, S, 270, 1470, 0.86, SIT.gives, TRISHUL); gods(fr, t, S, circle, 1600, 0.72, { keys: 'namaste' }); one(fr, t, S.I, 900, 1650, 0.76, { flip: true, keys: 'namaste' });
  [...circle.map(([, x, d]) => [x, 1600 + d - 270]), [900, 1360]].forEach((a, i) => { power(fr, a[0], a[1], 17, t + i, '#ffd98a', 1 - k * 0.5); stream(fr, a, [276, 1200], t, clamp(k * 1.15 - i * 0.04), { n: 12, bend: -200 - i * 36, r: 12 }); });
}));
plate(['name', 6, -0.15], { place: 'dark', focus: [540, 900], zoom: 1.34, shot: 'full', move: 'drift' }, dark((fr, t, S) => { const e = S.event('book-opens'); glowDisc(fr, fr.ctx, 540, 900, 620, '#ffce80', 0.5); at(fr.ctx, 540, 900, (c) => { c.rotate(-0.06 + 0.02 * Math.sin(t)); pothi(fr, c, 700, 'महाभारत', t, { open: seg(t, e - 0.2, e + 0.7), leaves: 7, fan: 0.07 }); }); }, { from: [540, 900], color: '#5a3018' }));
plate(['name', 9, -0.15], { place: 'kailas', focus: [500, 1060], zoom: 1.34, shot: 'full', angle: 'low', move: 'rise' }, snow({ ...PEAK, fall: 30 }, (fr, t, S, sh) => {
  const e = S.event('named'), k = 0.45 + 0.55 * seg(t, e - 0.4, e + 0.2), c = fr.ctx; godRays(fr, c, 500, 1040, { angle: -Math.PI / 2, spread: TAU, n: 22, len: 1500, color: '#ffe6b0', alpha: 0.2 * k, t }); haloRings(c, 500, 1040, 420 + 40 * k, t, { alpha: 0.7 * k }); glowDisc(fr, c, 500, 1040, 900, '#ffe0a0', 0.45 * k);
  one(fr, t, S.Sh, 490, 1600, 1.16, { ...TRISHUL, keys: [[sh.t0, 'stand'], [e - 0.6, 'stand'], [e, 'bless']], face: { brow: 'calm' } });
}));

// ---- the world becomes a chariot
plate(['earth', 0, -0.2], { place: 'world', focus: [540, 1000], zoom: 1.06, shot: 'establish', move: 'push' }, morning({ ground: null, earth: 1080 }, (fr, t, S) => { const c = fr.ctx; one(fr, t, S.Sh, 210, 1000, 0.64, { ...TRISHUL, aloft: true, keys: [[0, { j: { armB: 10, foreB: -8, armF: -40, foreF: -10, head: 14 }, face: { lookY: 0.9 } }]] }); gods(fr, t, S, [[1, 720, 10]], 1000, 0.58, { aloft: true, keys: 'lookUp', face: { lookY: 0.9 } }); one(fr, t, S.I, 890, 990, 0.6, { flip: true, aloft: true, keys: [[0, { j: { armB: 10, foreB: -8, armF: -10, foreF: -12, head: 14 }, face: { lookY: 0.9 } }]] }); }), { kind: 'dissolve', dur: 0.4 });
plate(['earth', 4, -0.15], { place: 'world', focus: [540, 1130], zoom: 1.5, shot: 'medium', move: 'rise' }, morning({ ground: null, earth: 860 }, (fr, t, S) => { const e = S.event('earth-stirs'), k = seg(t, e - 0.2, e + 1.1), c = fr.ctx; at(c, 540 + Math.sin(t * 40) * 5 * (1 - k), lerp(1720, 1390, k), (d) => { d.scale(1.35, 1.35); car(fr, d, t, { sun: 0, moon: 0, banner: 0 }); }); }));
plate(['earth', 6, -0.15], { place: 'world', focus: [540, 1060], zoom: 1.12, shot: 'full', move: 'pull' }, morning({ ground: 1520, bank: 1700 }, (fr, t, S) => { const e = S.event('earth-is-car'), k = seg(t, e - 0.8, e); glowDisc(fr, fr.ctx, 540, 1300, 700, '#fff0c0', 0.6 * (1 - Math.abs(2 * k - 1))); at(fr.ctx, 560, lerp(1430, 1500, k), (d) => { d.scale(1.12, 1.12); car(fr, d, t, { sun: 0, moon: 0, banner: k }); }); }));
plate(['parts', 0, -0.15], { place: 'world', focus: [540, 1040], zoom: 1.08, shot: 'wide', move: 'sink' }, morning({ ground: 1520, bank: 1690 }, (fr, t, S, sh) => {
  const e = S.event('wheels-on'), k = clamp((t - sh.t0) / (e - sh.t0)), q = k * k, c = fr.ctx, base = [560, 1500]; at(c, ...base, (d) => car(fr, d, t, { sun: 0, moon: 0 }));
  for (const [draw, x0, y0, wx, r0] of [[sunWheel, 230, 330, WHEEL.sun, 1.25], [moonWheel, 850, 430, WHEEL.moon, 1.25]]) at(c, lerp(x0, base[0] + wx, q), lerp(y0, base[1] - WHEEL.r, q), (d) => draw(fr, d, WHEEL.r * lerp(r0, 1, q), t, t * 1.6));
}));
plate(['parts', 5, -0.2], { place: 'world', focus: [540, 1190], zoom: 1.14, shot: 'wide', move: 'panL' }, morning({ ground: 1520, bank: 1700 }, (fr, t, S) => {
  const e = S.event('horses-come'), k = seg(t, e - 0.45, e + 0.1), c = fr.ctx; S.H.forEach((rig, i) => { const x = 300 + i * 160, y = 1500 - (3 - i) * 26; if (k < 1) at(c, x + 30, lerp(900 - (i % 2) * 110, 1290, k), (d) => { d.globalAlpha *= 1 - k; glowDisc(fr, d, 0, 0, 170, '#ffe2a0', 0.7); d.rotate((i - 1.5) * 0.07 + 0.05 * Math.sin(t * 1.4 + i)); pothi(fr, d, 210, ['ऋग्', 'यजुर्', 'साम', 'अथर्व'][i], t, { open: 0.5 }); }); if (k > 0) creature(fr, rig, { t, j: canter(t * 1.1 + i * 0.2, 0.8) }, { x, ground: y, scale: 1.02, alpha: k }); });
}));
plate(['parts', 8, -0.12], { place: 'dark', focus: [540, 960], zoom: 1.12, shot: 'full', move: 'push' }, dark((fr, t, S) => {
  const e = S.event('vishnu-enters'), k = seg(t, e - 0.3, e + 0.45); theArrow(fr, t, 880, 560, 3, -0.5, { blue: k, glow: 0.7 }); one(fr, t, S.V, 330, 1640, 1, { hold: undefined, aloft: true, keys: 'stand', alpha: 1 - 0.35 * k, face: { smile: 0.15 } }); stream(fr, [380, 1330], [600, 720], t, clamp((t - e + 0.7) / 1.4), { color: '#6aa8ff', n: 16, bend: -60 });
}, { from: [600, 860], color: '#1c2c54' }));
plate(['parts', 13, -0.12], { place: 'dark', focus: [600, 940], zoom: 1.3, shot: 'full', move: 'drift' }, dark((fr, t, S) => {
  const e = S.event('agni-enters'), k = seg(t, e - 0.25, e + 0.3); theArrow(fr, t, 600, 720, 3, -0.5, { blue: 1, fire: k * 1.3, glow: 0.7 }); one(fr, t, S.A, 790, 1640, 1, { flip: true, aloft: true, keys: [[0, 'blessHigh']], alpha: 1 - 0.3 * k }); stream(fr, [700, 1180], [610, 740], t, clamp((t - e + 0.5) / 0.9), { color: '#ff9a3a', n: 14, bend: 30 });
}, { from: [600, 860], color: '#54241c' }));

// ---- who will hold the reins
plate(['driver', 0, -0.2], { place: 'world', focus: [420, 1010], zoom: 1.62, shot: 'medium', move: 'push' }, morning({ ground: 1700, bank: 1760 }, (fr, t, S) => chariot(fr, t, S, 540, 1780, 1.2, { horses: 0, riders: (y, s) => one(fr, t, S.Sh, 540 + SHIVA_AT * s, y, s * MAN, { ...TRISHUL, aloft: true, keys: 'stand', face: { smile: 0.4, look: 1 } }) })));
plate(['driver', 2, -0.15], { place: 'world', focus: [540, 1240], zoom: 1.1, shot: 'wide', move: 'pull', group: true }, morning({ ground: 1520, bank: 1690 }, (fr, t, S, sh) => {
  ride(fr, t, S, 300, 1540, 0.62, { shiva: { keys: [[sh.t0 + 0.2, 'stand'], [sh.t0 + 0.9, { j: { armB: 10, foreB: -10, armF: -66, foreF: -14, head: 0 }, hands: { F: 'open' } }]], speak: says(S, 'driver', 2, 4), face: { smile: 0.25 } }, brahma: null });
}));
plate(['driver', 5, -0.12], { place: 'world', focus: [580, 1000], zoom: 1.5, shot: 'medium', move: 'rise' }, morning({ ground: 1640, bank: 1740 }, (fr, t, S, sh) => {
  const k = seg(t, sh.t0, S.word('driver', 7)); chariot(fr, t, S, 520, 1700, 1.12, { horses: 0, riders: (y, s) => { one(fr, t, S.Sh, 520 + SHIVA_AT * s, y, s * MAN, { ...TRISHUL, aloft: true, face: { smile: 0.3 } }); driver(fr, t, S, 520 + BRAHMA_AT * s + 260 * (1 - k), y + 100 * s - 90 * Math.sin(k * Math.PI), s * MAN); } });
}));
plate(['driver', 9, -0.2], { place: 'world', focus: [540, 1250], zoom: 1.12, shot: 'wide', move: 'drift', group: true }, morning({ ground: 1520, bank: 1690 }, (fr, t, S) => ride(fr, t, S, 300, 1540, 0.62, { shiva: { face: { smile: 0.3 } }, reins: seg(t, S.event('reins-taken') - 0.3, S.event('reins-taken') + 0.2), o: { run: 0.3 } })));

// ---- it sinks, and is lifted
const sunk = (t, S) => seg(t, S.event('wheels-sink') - 0.5, S.event('wheels-sink') + 1.3);
plate(['sink', 0, -0.15], { place: 'sky', focus: [540, 1230], zoom: 1.1, shot: 'wide', move: 'sink', group: true }, sky({ ground: 1520, bank: 1660 }, (fr, t, S) => {
  ride(fr, t, S, 300, 1540 + 3 * Math.sin(t * 34), 0.62, { shiva: { face: { brow: 'stern' } }, o: { tilt: -0.02 * seg(t, 78.2, 79.2) } }); gods(fr, t, S, [[1, 790, -560]], 1540, 0.54, { aloft: true, keys: [[0, AFRAID]] }); one(fr, t, S.I, 930, 1040, 0.56, { flip: true, aloft: true, keys: [[0, AFRAID]] });
}));
plate(['sink', 4, -0.12], { place: 'sky', focus: [480, 1360], zoom: 1.5, shot: 'close', move: 'push' }, sky({ ground: 1560, bank: 1660 }, (fr, t, S) => { const k = sunk(t, S); at(fr.ctx, 500, 1560 + 190 * k + Math.sin(t * 40) * 4, (d) => { d.rotate(-0.09 * k); d.scale(1.2, 1.2); car(fr, d, t, { turn: 0.4 * k, banner: 0 }); }); }));
plate(['sink', 7, -0.12], { place: 'sky', focus: [560, 1000], zoom: 1.24, shot: 'full', move: 'rise' }, sky({ ground: 1620, bank: 1740 }, (fr, t, S) => {
  const e = S.event('comes-out'), k = seg(t, e - 0.5, e + 0.3); theArrow(fr, t, 1000, 540, 3, -0.4, { blue: 1 - k, fire: 0.8, glow: 0.6 }); stream(fr, [740, 650], [430, 1190], t, clamp((t - e + 0.9) / 1.3), { color: '#6aa8ff', bend: 60 }); glowDisc(fr, fr.ctx, 420, 1240, 460, '#6aa8ff', 0.7 * (1 - Math.abs(2 * k - 1))); one(fr, t, S.V, 410, 1640, 1.1, { hold: undefined, aloft: true, alpha: 0.4 + 0.6 * k, face: { brow: 'calm' } });
}));
plate(['sink', 13, -0.12], { place: 'sky', focus: [560, 1220], zoom: 1.18, shot: 'full', move: 'drift' }, sky({ ground: 1560, bank: 1740 }, (fr, t, S) => { const q = Math.max(0, t - S.event('bull-stands')); glowDisc(fr, fr.ctx, 480, 1240, 720, '#6aa8ff', 0.5); creature(fr, S.Bull, { t, j: { neck: 228 + 14 * Math.exp(-q * 2), head: -204 + 5 * Math.sin(t * 2), tail: 8 + 14 * Math.sin(t * 3), uFR: -34 * Math.exp(-q * 3) } }, { x: 450, ground: 1580, scale: 1.72 }); }), { kind: 'flash', dur: 0.2 });
plate(['sink', 15, -0.2], { place: 'sky', focus: [530, 1280], zoom: 1.12, shot: 'wide', move: 'rise', group: true }, sky({ ground: 1560, bank: 1740 }, (fr, t, S) => {
  const e = S.event('lifted'), k = seg(t, e - 0.45, e + 0.25), g = lerp(1590, 1376, k); glowDisc(fr, fr.ctx, 440, 1500, 460, '#6aa8ff', 0.5); creature(fr, S.Bull, { t, j: { neck: 236, head: -196, uFL: -6 * (1 - k), uBR: 12 * (1 - k) } }, { x: 400, ground: 1690 + 30 * (1 - k), scale: 1.3 }); ride(fr, t, S, 440, g, 0.7, { shiva: { face: { brow: 'calm' } }, reins: 0, o: { tilt: -0.07 * (1 - k), horses: 0 } });
}));

// ---- the wait
plate(['wait', 0, -0.2], { place: 'sky', focus: [470, 960], zoom: 1.3, shot: 'medium', move: 'push' }, sky({ hour: 'night', ground: 1700, bank: 1780 }, (fr, t, S) => chariot(fr, t, S, 470, 1810, 1.12, { horses: 0, riders: () => S.draws.draw(fr, t) })), { kind: 'dissolve', dur: 0.4 });
plate(['wait', 4, 0.05], { place: 'sky', focus: [400, 850], zoom: 2.2, shot: 'close', move: 'drift' }, sky({ hour: 'night', ground: 1700, bank: 1780 }, (fr, t, S) => chariot(fr, t, S, 470, 1810, 1.12, { horses: 0, riders: () => S.draws.draw(fr, t) })));
plate(['wait', 7, -0.2], { place: 'sky', focus: [540, 780], zoom: 1.12, shot: 'wide', move: 'pull' }, sky({ hour: 'night', ground: 1660 }, (fr, t) => turning(fr, t, 0.05 + (t - 88) * 0.09, { at: [540, 740], rx: 330, ry: 300, s: 0.44 }, { track: 1 })));
const YEARS = (t, S) => { const a = S.word('wait', 11); return smooth(clamp((t - a) / 2.6)); };
plate(['wait', 11, -0.35], { place: 'sky', focus: [540, 1130], zoom: 1.05, shot: 'establish', time: true, move: 'drift' }, sky((t, S) => ({ hour: 'night', ground: 1580, bank: 1690, turn: 0.001 + 0.5 * YEARS(t, S) }), (fr, t, S) => {
  const k = YEARS(t, S), c = fr.ctx; for (let i = 0; i < 3; i++) { const u = (k * 3 + i / 3) % 1, x = lerp(1200, -120, u); glowDisc(fr, c, x, 700 - Math.sin(u * Math.PI) * 420, 170, i % 2 ? '#ffd890' : '#dfe8ff', 0.7 * Math.min(1, 6 * k * (1 - k))); }
  turning(fr, t, 0.2 + 2.4 * k, { at: [640, 700], rx: 280, ry: 130, s: 0.3 }, { track: 0.6 }); ride(fr, t, S, 300, 1600, 0.62, { bow: S.far });
}));
const PERCH = [0.5, 0.66];
plate(['wait', 14, -0.1], { place: 'sky', focus: [490, 850], zoom: 1.7, shot: 'close', move: 'push' }, sky({ hour: 'dawn', ground: 1700, bank: 1780 }, (fr, t, S) => {
  chariot(fr, t, S, 470, 1810, 1.12, { horses: 0, riders: () => S.draws.draw(fr, t) }); const A = S.draws.archer(t).held, e = S.event('bird-lands'), k = seg(t, e - 0.7, e), p = perch(A); sparrow(fr.ctx, lerp(p[0] + 420, p[0], k), lerp(p[1] - 380, p[1], k), 1.15, t, { fly: k < 1 ? 1 : 0, flip: true });
}));
const perch = (A) => { const k = PERCH[1]; return [lerp(A.tail[0], A.tip[0], k), lerp(A.tail[1], A.tip[1], k) - 5]; };

// ---- they stand in one line
plate(['meet', 0, -0.2], { place: 'sky', focus: [560, 830], zoom: 1.45, shot: 'medium', move: 'rise' }, sky({ hour: 'dawn', ground: 1700, bank: 1780 }, (fr, t, S) => {
  chariot(fr, t, S, 470, 1810, 1.12, { horses: 0, riders: () => S.draws.draw(fr, t) }); const A = S.draws.archer(t).held, e = S.event('bird-goes'), k = Math.max(0, t - e + 0.1), p = perch(A); sparrow(fr.ctx, p[0] + 300 * k + 260 * k * k, p[1] - 420 * k - 200 * k * k, 1.15, t, { fly: k > 0 ? 1 : 0, flip: k <= 0 });
}));
const joining = (t, S) => seg(t, S.event('they-meet') - 0.9, S.event('they-meet') + 0.05);
plate(['meet', 4, -0.15], { place: 'sky', focus: [540, 800], zoom: 1.06, shot: 'wide', move: 'push' }, sky({ hour: 'dusk', ground: 1700 }, (fr, t, S, sh) => {
  const c = fr.ctx, k = joining(t, S), q = Math.max(0, t - S.event('they-meet')), o = [540, 1080], a = 0.1 + 0.35 * (t - sh.t0) ** 1.5; if (q > 0) godRays(fr, c, 540, 800, { angle: 0, spread: TAU, n: 20, len: 1500, alpha: 0.3 * Math.exp(-q * 1.2), t }); at(c, o[0] + 8 * Math.sin(q * 50) * Math.exp(-q * 5) * (q > 0), o[1], (d) => threeAsOne(fr, d, 0.82, t, { join: k, from: round(a, { at: [0, -320], rx: 300 * (1 - 0.4 * k), ry: 250, s: 0.42 }), lords: (i, m) => one(fr, t, S.T[i], [0, -400, -392][i] * m, [-170, -236, -226][i] * m, 0.42, { hold: undefined, aloft: true, flip: true, seed: 60 + i, keys: [[S.event('they-meet') - 0.3, PROUD], [S.event('they-meet') + 0.2, AFRAID]] }) })); if (q > 0) glowDisc(fr, c, 540, 860, 1000, '#fff0c8', 0.8 * Math.exp(-q * 3));
}));

// ---- the arrow
plate(['shot', 0, -0.25], { place: 'sky', focus: [540, 1130], zoom: 1.05, shot: 'wide', move: 'drift' }, sky({ ground: 1580, bank: 1690 }, (fr, t, S) => { at(fr.ctx, 830, 700, (d) => threeAsOne(fr, d, 0.36, t, { join: 1 })); ride(fr, t, S, 300, 1600, 0.62, { bow: S.fires }); const a = S.fires.arrows(t)[0]; if (a?.state === 'air') { glowDisc(fr, fr.ctx, ...a.tip, 240, '#ffb060', 1); glowDisc(fr, fr.ctx, ...a.tip, 90, '#ffffff', 1); } }));
plate(['shot', 2, -0.12], { place: 'sky', focus: [540, 860], zoom: 1.2, shot: 'full', move: 'push' }, sky({ hour: 'fire', ground: null }, (fr, t, S) => {
  const e = S.event('pierced'), q = Math.max(0, t - e), c = fr.ctx, u = clamp((t - e + 0.16) / 0.3), A = [-60, 1560], B = [1160, 300], hit = [540, 940]; at(c, 540 + 14 * Math.sin(q * 50) * Math.exp(-q * 4), 1160, (d) => threeAsOne(fr, d, 0.86, t, { join: 1, burn: seg(t, e, e + 0.9) })); const tip = [lerp(A[0], B[0], u), lerp(A[1], B[1], u)];
  c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = Math.exp(-q * 2.2); for (const [w, col] of [[34, '#ff8a3a'], [14, '#fff4d0']]) { c.beginPath(); c.moveTo(...A); c.lineTo(...tip); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); } c.restore(); if (u > 0 && u < 1) theArrow(fr, t, ...tip, 2.2, Math.atan2(B[1] - A[1], B[0] - A[0]), { blue: 1, fire: 1.4 }); glowDisc(fr, c, ...hit, 900, '#fff0d0', Math.exp(-q * 3) * (q > 0));
}), { kind: 'flash', dur: 0.2 });
plate(['shot', 4, -0.05], { place: 'sky', focus: [560, 1060], zoom: 1.36, shot: 'medium', move: 'rise', group: true }, sky({ hour: 'fire', ground: 1690 }, (fr, t, S) => { brothers(fr, t, S, [[0, 320, -30], [1, 810, -30], [2, 565, 20]], 1720, 1.1, (i) => ({ keys: [[0, { ...AFRAID, j: { ...AFRAID.j, armF: -110 - i * 8 } }]] })); for (let i = 0; i < 9; i++) at(fr.ctx, 60 + i * 120, 1790, (c) => flame(c, 190 + 60 * Math.sin(i * 2), t, 60 + i, {}, ['#d8481a', '#ff8a2a', '#ffd86a'])); glowDisc(fr, fr.ctx, 540, 1700, 900, '#ff7a2a', 0.5); }));
plate(['shot', 6, -0.25], { place: 'sea', focus: [540, 960], zoom: 1.04, shot: 'wide', move: 'sink' }, west({}, (fr, t, S, sh) => {
  const e = S.event('in-the-sea'), u = clamp((t - sh.t0) / (e - sh.t0)), k = u ** 1.7, q = Math.max(0, t - e), c = fr.ctx, y = lerp(480, 1300, k) + 260 * q; c.save(); c.beginPath(); c.rect(-300, -300, W + 600, 1260 + 300); c.clip(); at(c, lerp(780, 520, k), y, (d) => threeAsOne(fr, d, 0.56, t, { join: 1 - 0.15 * k, from: [[-260, -300, 0.34, 0], [260, -160, 0.4, 1], [0, 0, 0.5, 2]], burn: 1, tilt: -0.75 * k })); c.restore();
  if (q > 0) for (let i = 0; i < 22; i++) { const a = -Math.PI * (i + 0.5) / 22, v = 620 + 240 * Math.sin(i * 5), x = 500 + Math.cos(a) * v * q, yy = 1290 + Math.sin(a) * v * 1.5 * q + 1100 * q * q; if (yy < 1330) { c.beginPath(); c.ellipse(x, yy, 26, 40, a + 1.57, 0, TAU); c.fillStyle = 'rgba(255,226,180,0.8)'; c.fill(); } } if (q > 0) for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(500 + (i - 4) * 90 * (0.6 + q), 1240 - 200 * q * (1 + 0.4 * Math.sin(i * 3)), 80 + 130 * q, 0, TAU); c.fillStyle = rgba('#fff0dc', 0.42 * Math.exp(-q * 1.2)); c.fill(); }
}), { kind: 'dissolve', dur: 0.25 });

// ---- he puts out his own fire
const cooled = (t, S) => seg(t, S.event('fire-put-out') - 0.5, S.event('fire-put-out') + 0.6);
const blaze = (fr, t, x, y, r, k) => { const c = fr.ctx; if (k <= 0) return; glowDisc(fr, c, x, y - r * 0.3, r * 1.9, '#ff6a2a', 0.6 * k); for (let i = 0; i < 26; i++) { const a = -Math.PI * (i + 0.5) / 26 * 1.24 + 0.38; at(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 1.1, (d) => { d.globalAlpha *= Math.min(1, k * 1.4); d.rotate(a + Math.PI / 2); flame(d, r * (0.36 + 0.12 * Math.sin(i * 2.3)) * k, t, 100 + i, {}, ['#c8381a', '#ff7a2a', '#ffd060']); }); } };
plate(['quench', 0, -0.15], { place: 'sea', focus: [470, 1000], zoom: 1.5, shot: 'medium', move: 'push' }, west({ sea: 1420, ground: 1680, light: [1010, 1160] }, (fr, t, S) => { blaze(fr, t, 460, 1190, 420, 1); one(fr, t, S.Sh, 460, 1760, 1.3, { ...TRISHUL, aloft: true, keys: [[0, { j: { armB: 14, foreB: -14, armF: -20, foreF: -40, head: 2, torso: -2 }, hands: { F: 'fist' }, face: { brow: 'stern', open: 1 } }]] }); }));
plate(['quench', 5, -0.2], { place: 'sea', focus: [540, 1080], zoom: 1.14, shot: 'full', move: 'pull' }, west((t, S) => ({ hour: 'night', sea: 1380, ground: 1590, light: [1010, 900] }), (fr, t, S) => {
  const k = cooled(t, S), e = S.event('fire-put-out'), c = fr.ctx; c.save(); c.globalAlpha = 1 - k; c.fillStyle = 'rgba(190,60,20,0.42)'; c.fillRect(-300, -300, W + 600, H + 600); c.restore(); blaze(fr, t, 480, 1190, 380, 1 - k); glowDisc(fr, c, 480, 1160, 620, '#9fd8ff', 0.45 * k);
  one(fr, t, S.Sh, 480, 1640, 1.06, { ...TRISHUL, aloft: true, keys: [[e - 0.7, { j: { armB: 14, foreB: -14, armF: -20, foreF: -40 }, hands: { F: 'fist' }, face: { brow: 'stern' } }], [e, { j: { armB: 10, foreB: -10, armF: -30, foreF: -70, head: 7 }, hands: { F: 'open' }, face: { open: 0.15, brow: 'calm' } }]] });
}), { kind: 'dissolve', dur: 0.3 });
plate(['quench', 8, -0.15], { place: 'brahmaloka', focus: [540, 900], zoom: 1.05, shot: 'establish', move: 'pull' }, stars({ ground: 1660, from: [540, 700], light: 1 }, (fr, t) => { worlds(fr, t, [[540, 520, 210, 0], [300, 1010, 190, 1], [780, 1010, 190, 2]]); haloRings(fr.ctx, 540, 850, 470, t, { alpha: 0.35 }); }), { kind: 'dissolve', dur: 0.4 });

// ---- the night of the lamps
plate(['truly', 0, -0.2], { place: 'kashi', focus: [470, 640], zoom: 1.3, shot: 'wide', move: 'drift' }, kashi({ moon: [500, 250], r: 110, lit: 0.12, afloat: 0 }, () => {}), { kind: 'dip', dur: 0.5 });
const moonStory = (fr, t, k, x, y, r) => { const c = fr.ctx; c.save(); c.beginPath(); c.arc(x, y, r * 0.97, 0, TAU); c.clip(); c.globalAlpha *= 0.62 * k; c.filter = 'none'; for (const [dx, dy, s, i] of [[0.12, 0.34, 0.4, 2], [0.18, -0.02, 0.32, 1], [0.24, -0.34, 0.25, 0]]) at(c, x + dx * r * 1.3, y + dy * r, (d) => skyCity(fr, d, i, s * r / 420, t, { glow: 0, bob: 0 })); c.restore(); };
plate(['truly', 6, -0.2], { place: 'kashi', focus: [540, 1150], zoom: 1.2, shot: 'full', move: 'push' }, kashi((t, S) => ({ water: 1040, step: 1560, moon: [500, 230], r: 100, lit: 0.2 + 0.25 * seg(t, S.word('truly', 6), S.word('truly', 11)), afloat: 0.4 }), (fr, t, S) => {
  const e = S.event('lamp-set-down'), k = seg(t, e - 0.6, e), go = Math.max(0, t - e); const p = one(fr, t, S.W, 400, 1600, 0.98, { keys: [[e - 1.1, { j: { thighF: -86, shinF: 88, thighB: 18, shinB: 96, footB: -70, torso: 8, armB: -46, foreB: -40, armF: -46, foreF: -44, head: 8 }, face: { lookY: 0.7 } }], [e, { j: { thighF: -86, shinF: 88, thighB: 18, shinB: 96, footB: -70, torso: 34, armB: -40, foreB: -10, armF: -66, foreF: -6, head: 10 }, face: { lookY: 1, smile: 0.25 } }]] }), h = S.W.point(p, 'handF', PALM); const at0 = go > 0 ? [h[0] + 60 + 60 * go, Math.min(h[1] + 24, 1500)] : [h[0] + 22, h[1] - 14]; fr.ctx.beginPath(); fr.ctx.ellipse(at0[0], at0[1] + 10, 48, 13, 0, 0, TAU); fr.ctx.fillStyle = '#3f6a34'; fr.ctx.fill(); diya(fr, fr.ctx, at0[0], at0[1], 27, t, 411);
}));
plate(['truly', 12, -0.25], { place: 'dark', focus: [540, 900], zoom: 1.2, shot: 'full', move: 'drift' }, dark((fr, t, S, sh) => {
  const c = fr.ctx, k = seg(t, S.word('truly', 13) - 0.2, S.word('truly', 14) + 0.3), a = S.word('truly', 17), u = seg(t, a - 0.5, a + 0.3); glowDisc(fr, c, 540, 880, 900, '#ffe8b8', 0.5); c.beginPath(); c.arc(540, 880, 430, 0, TAU); c.fillStyle = '#f6ecd0'; c.fill(); c.strokeStyle = '#d8c090'; c.lineWidth = 8; c.stroke(); for (const [x, y, r] of [[-190, -150, 90], [140, 210, 70], [-90, 240, 50], [250, -210, 56]]) { c.beginPath(); c.arc(540 + x, 880 + y, r, 0, TAU); c.fillStyle = 'rgba(190,150,90,0.22)'; c.fill(); }
  moonStory(fr, t, k, 540, 880, 430); c.save(); c.beginPath(); c.arc(540, 880, 424, 0, TAU); c.clip(); one(fr, t, S.Sh, 330, 1290, 0.86, { ...EMPTY, hold: { F: null, B: 'bow' }, aloft: true, keys: 'lookUp', alpha: Math.min(1, k * 1.4) }); if (u > 0) theArrow(fr, t, lerp(400, 720, u), lerp(1010, 790, u), 1.1, -0.6, { fire: 0.9, glow: 0.3 }); c.restore();
}, { from: [540, 880], color: '#1c2450' }), { kind: 'dissolve', dur: 0.4 });
plate(['truly', 18, -0.2], { place: 'kashi', focus: [560, 1040], zoom: 1.95, shot: 'close', move: 'panR' }, kashi((t, S) => ({ water: 1120, moon: [500, 210], r: 100, lit: 0.45 + 0.2 * seg(t, S.word('truly', 20), S.word('truly', 24)), afloat: 0.7 }), () => {}), { kind: 'dissolve', dur: 0.4 });
plate(['truly', 24, -0.25], { place: 'kashi', focus: [540, 860], zoom: 1.02, shot: 'establish', move: 'pull' }, kashi((t, S) => ({ water: 1090, moon: [500, 200], r: 100, lit: 0.5 + 0.5 * seg(t, S.event('lamps-lit') - 1.1, S.event('lamps-lit') + 0.1), afloat: 1 }), () => {}));

// ---- one moment, and what stood behind it
plate(['moral', 0, -0.2], { place: 'sky', focus: [540, 900], zoom: 1.1, shot: 'full', move: 'push' }, sky({ hour: 'dusk', ground: null }, (fr, t, S) => { const e = S.event('flies-again'), u = clamp((t - e + 0.35) / 1), x = lerp(330, 1500, u * u), y = 1010 - (x - 330) * 0.4; if (u > 0) { const c = fr.ctx; c.save(); c.globalCompositeOperation = 'screen'; c.beginPath(); c.moveTo(330, 1010); c.lineTo(x, y); c.strokeStyle = rgba('#ffd890', 0.7 * (1 - u)); c.lineWidth = 16; c.stroke(); c.restore(); } theArrow(fr, t, x + 280, y - 112, 2.6, -0.38, { blue: 0.8, fire: 1, glow: 0.7 }); }), { kind: 'dissolve', dur: 0.5 });
plate(['moral', 6, -0.2], { place: 'world', focus: [540, 1210], zoom: 1.08, shot: 'wide', move: 'pull', group: true }, morning({ ground: 1520, bank: 1690 }, (fr, t, S) => {
  const c = fr.ctx; godRays(fr, c, 320, 1150, { angle: -Math.PI / 2, spread: TAU, n: 18, len: 1400, alpha: 0.16, t }); gods(fr, t, S, [[0, 720, -560], [1, 850, -500], [3, 980, -570]], 1540, 0.46, { aloft: true, keys: 'namaste' }); one(fr, t, S.A, 600, 900, 0.46, { flip: true, aloft: true, keys: 'namaste' }); one(fr, t, S.I, 780, 860, 0.48, { flip: true, aloft: true, keys: 'namaste' }); ride(fr, t, S, 300, 1540, 0.62, { shiva: { face: { smile: 0.2 } } });
}), { kind: 'dissolve', dur: 0.4 });
plate(['moral', 12, -0.2], { place: 'sky', focus: [430, 880], zoom: 1.7, shot: 'close', move: 'drift' }, sky({ hour: 'night', ground: 1700, bank: 1780, turn: 0.2 }, (fr, t, S) => { chariot(fr, t, S, 470, 1810, 1.12, { horses: 0, riders: () => S.holds.draw(fr, t) }); const p = perch(S.holds.archer(t).held); sparrow(fr.ctx, ...p, 1.15, t, { flip: true }); }), { kind: 'dissolve', dur: 0.4 });

function call(fr, t, S, sh, close) {
  frame(fr, sh, t); const c = fr.ctx; S.stage(fr, t); at(c, 540, 700, (d) => threeAsOne(fr, d, 0.42, t, { join: 1 }));
  one(fr, t, S.V, 760, 1480, 0.84, { hold: undefined, flip: true, aloft: true }); one(fr, t, S.B, 320, 1480, 0.8, { hold: undefined, aloft: true });
  one(fr, t, S.I, 200, 1600, 0.82, { aloft: true, keys: 'namaste', seed: 80 }); one(fr, t, S.M, 880, 1600, 0.82, { aloft: true, flip: true, keys: 'namaste', seed: 81 });
  one(fr, t, S.Sh, 540, 1630, 0.94, { aloft: true, keys: 'namaste', face: { smile: 0.2 } });
  c.setTransform(1, 0, 0, 1, 0, 0); sideDrapes(fr, c, t, { open: 0.86 }); pelmet(c, { mono: null }); if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', focus: [540, 1080], zoom: 1.04, shot: 'wide', move: 'pull', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', focus: [540, 1080], zoom: 1.08, shot: 'wide', move: 'push', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, smooth(inv(S.event('curtain-moves'), S.event('curtain-moves') + 1.7, t))));

export default film({
  seed: 20261228,
  plates,
  cast: (S) => {
    const R = rigs(), E = S.event, broke = E('vajra-breaks'), drawn = E('bow-drawn') - 0.65, arrive = E('at-his-feet');
    const near = [470 + SHIVA_AT * 1.12, 1810 - DECK * 1.12, 1.12 * MAN], far = [300 + SHIVA_AT * 0.62, 1600 - DECK * 0.62, 0.62 * MAN];
    return {
      ...R,
      aimed: archer(R, 330, 1760, 1.3, [1010, 560], -2), draws: archer(R, ...near, [1500, 200], drawn), holds: archer(R, ...near, [1500, 200], drawn),
      far: archer(R, ...far, [880, 640], drawn), fires: archer(R, ...far, [830, 560], drawn, E('loosed')),
      throw: hurl({ by: player(R.I, 230, 1640, 0.86, { aloft: true, ...EMPTY }), mark: [740, 860], what: 'vajra', spin: 2, start: broke - 1, release: broke - 0.36, air: 0.34 }),
      bow: bowTo({ by: player(R.I, 790, 1610, 0.88, { flip: true, ...EMPTY }), to: player(R.Sh, 280, 1500, 0.92, { aloft: true, keys: [[0, SIT.still]] }), how: 'palms', start: arrive - 0.9, down: arrive }),
      stage: (fr, t) => wideSky(fr, t, { hour: 'dawn', ground: 1500, light: [1010, 900] }),
    };
  },
});
