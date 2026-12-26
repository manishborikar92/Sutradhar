// The gift of Dadhichi: a medal has a thunderbolt on it, and the thunderbolt was an old man's back. Everyone who wants
// something comes in from the left; the sage sits on the right and does not move until he is asked. Shots start on the
// words that name them; what is done happens at the timeline's events, which the sound shares.
import { film, chain } from '../../theatre/film.mjs';
import { lips } from '../../theatre/stage/actor.mjs';
import { give, bowTo, strike, hurl } from '../../theatre/actions/index.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { at, war, peace, sky, grove, dusk, shop, dark, one, gods, horde, sage, seat, SIT, MALA, onLotus, worlds, vajraAt, drawing, ridge, soldier, chest, grazing, rigs, frame, seg, player, walk, drawHeld, anvil, sparks, bolt, pvcMedal, spine, wrapped, stoneLinga, petalFall, godRays, haloRings, glowDisc, motes, overFeet, heavenWar, poseOf, lerp, inv, smooth, TAU } from './scenes.mjs';

const { plates, plate } = chain();
const says = (S, line, i, j) => lips(Array.from({ length: j - i + 1 }, (_, k) => { const a = S.word(line, i + k); let b = a + 0.4; try { b = S.word(line, i + k + 1); } catch { /* the last word */ } return { start: a, end: Math.min(b, a + 0.55) }; }));
const VAJRA = { hold: { F: null, B: 'vajra' } }, IN_HAND = { hold: { F: 'vajra', B: null } };
const RED = { ground: 1520, light: [600, 620] }, STARS = { ground: 1500, from: [980, 640], light: 0.8 }, MORNING = { ground: 1478 }, BANK = { ground: 1478, sun: [300, 560] };
const DOWN = { j: { head: 22, torso: 7, armF: -8, foreF: -14, armB: 8, foreB: -10 }, face: { open: 0.5, lookY: 0.8, brow: 'sad' } };
const HANDS_OUT = { j: { torso: 9, head: 12, armF: -46, foreF: -40, armB: -40, foreB: -44 }, face: { brow: 'sad', open: 0.8, lookY: 0.2 } };
const CHEER = { j: { armF: -150, foreF: -20, armB: 16, foreB: -40, head: -10, torso: -3 }, face: { brow: 'lift', smile: 0.3 } };

const overBank = (fr, t, y) => overFeet(fr, t, { y, seed: 21, depth: 1 });

// ---- the medal
const medalOn = (k) => dark((fr, t, S) => { const e = S.event('medal-gleams'), g = seg(t, S.event('vajra-lights') - 1.1, S.event('vajra-lights')); at(fr.ctx, 540, 1010, (c) => { c.translate(0, -700); c.rotate(Math.cos(t * 1.5) * 0.035 * Math.exp(-t * 0.25)); c.translate(0, 700); pvcMedal(fr, c, k, { glow: 0.2 + 0.8 * g, shine: t < 2 ? seg(t, 0.15, 1.35) : seg(t, e - 0.5, e + 0.7) }); }); });
plate(0, { place: 'dark', focus: [540, 930], zoom: 1.06, shot: 'wide', move: 'push' }, medalOn(330));
plate(['hook', 4], { place: 'dark', focus: [540, 850], zoom: 2.1, shot: 'close', move: 'rise' }, medalOn(330));
plate(['hook', 10], { place: 'heaven', focus: [520, 1010], zoom: 1.5, shot: 'medium', move: 'push' }, war({ ground: 1580, light: [760, 560], towers: false, feet: 1640 }, (fr, t, S) => {
  bolt(fr, fr.ctx, [900, -40], [760, 980], Math.floor(t * 8), { alpha: Math.max(0, Math.sin(t * 9)), w: 9 });
  one(fr, t, S.I, 500, 1600, 1.12, { ...IN_HAND, aloft: true, keys: [[S.word('hook', 10) - 0.6, 'stand'], [S.word('hook', 12), { j: { armF: -156, foreF: -14, armB: 14, foreB: -26, head: -8 }, face: { brow: 'stern' } }]] });
}));
plate(['hook', 15], { place: 'dark', focus: [540, 900], zoom: 1.35, shot: 'full', move: 'drift' }, dark((fr, t) => vajraAt(fr, t, 540, 900, 2.6, { turn: 0.12 * Math.sin(t) })));
plate(['hook', 18, -0.2], { place: 'dark', focus: [540, 990], zoom: 1.3, shot: 'full', move: 'pull' }, dark((fr, t, S, sh) => {
  const k = 1 - seg(t, sh.t0 - 0.2, S.event('bones-seen') + 0.2), up = seg(t, sh.t0, S.event('bones-seen')); glowDisc(fr, fr.ctx, 540, 900, 640, '#ffe0a8', 0.45 * up);
  one(fr, t, S.R, 560, 1290, 1.2, { flip: true, keys: SIT.still, ...MALA, aloft: true, alpha: 0.35 + 0.65 * up });
  at(fr.ctx, 540, 1440, (c) => { c.rotate(Math.PI * 0); spine(fr, c, 560, { made: k, glow: 0.9 }); });
}, { from: [540, 900], color: '#4a2c1c' }));
plate(['title', 0, -0.1], { place: 'hermitage', focus: [560, 1040], zoom: 1.12, shot: 'wide', move: 'pull' }, grove({ ...MORNING, home: [270, 0.72], trees: [[1040, 80]], sun: [400, 470] }, (fr, t, S) => { godRays(fr, fr.ctx, 400, 470, { angle: 1.7, spread: 1.5, n: 9, len: 1500, alpha: 0.13, t }); sage(fr, t, S, 600, 1520, 1); }));

// ---- heaven is taken
plate(['vritra', 0, -0.2], { place: 'heaven', focus: [600, 900], zoom: 1.1, shot: 'wide', move: 'rise' }, war({ ...RED, feet: 1420 }, (fr, t, S, sh) => {
  const k = seg(t, sh.t0 - 0.5, S.event('vritra-rises') + 0.3); bolt(fr, fr.ctx, [260, -40], [380, 900], 7 + Math.floor(t * 7), { alpha: Math.max(0, Math.sin(t * 7)) });
  one(fr, t, S.V, 640, lerp(2400, 1960, k), 1.95, { flip: true, hold: undefined, aloft: true, keys: 'dare' });
}), { kind: 'dissolve', dur: 0.5 });
plate(['vritra', 4, -0.1], { place: 'heaven', focus: [560, 1180], zoom: 1.22, shot: 'wide', move: 'panL', group: true }, war({ ...RED, ground: 1500, light: [20, 600], feet: 1680 }, (fr, t, S, sh) => {
  const x = -95 * (t - sh.t0), step = (i) => ({ ...walk(t * 1.6 + i * 0.27, { stride: 1 }), face: { brow: 'stern' } });
  horde(fr, t, S, [[1, 930, -70], [3, 640, -80], [2, 370, -64]].map(([k, q, d]) => [k, q + x * 0.8, d]), 1500, 0.66, (i) => ({ aloft: true, keys: [[0, step(i)]] }));
  horde(fr, t, S, [[0, 1040, 60], [2, 760, 70], [1, 470, 64]].map(([k, q, d]) => [k, q + x, d]), 1530, 0.84, (i) => ({ aloft: true, keys: [[0, step(i + 3)]] }));
}));
plate(['vritra', 7, -0.1], { place: 'heaven', focus: [540, 1190], zoom: 1.4, shot: 'full', move: 'push', group: true }, war({ ...RED, feet: 1690 }, (fr, t, S) => { S.blow.draw(fr, t); }));
plate(['vritra', 12, -0.15], { place: 'heaven', focus: [520, 1080], zoom: 1.16, shot: 'wide', move: 'pull', group: true }, war({ ...RED, feet: 1720 }, (fr, t, S, sh) => {
  const e = S.event('indra-falls'); one(fr, t, S.V, 800, 1980, 1.6, { flip: true, hold: undefined, aloft: true, keys: 'dare', face: { lookY: 0.8 } }); overBank(fr, t, 1470);
  gods(fr, t, S, [[1, 130, -20], [2, 590, -30, true]], 1560, 0.72, { aloft: true, keys: 'beaten' });
  one(fr, t, S.I, 350, 1610, 0.95, { aloft: true, keys: [[sh.t0, { j: { armB: 30, foreB: -30, armF: -50, foreF: -60, torso: 8, head: 4, thighF: -20, thighB: 16 }, face: { brow: 'stern' } }], [e, 'beaten', 'in']] });
}));

// ---- Brahma knows a way
plate(['brahma', 0, -0.2], { place: 'brahmaloka', focus: [540, 1130], zoom: 1.22, shot: 'wide', move: 'panR', group: true }, sky(STARS, (fr, t, S, sh) => {
  const x = 52 * (t - sh.t0), step = (i) => { const w = walk(t * 0.72 + i * 0.23, { stride: 0.62, limp: 0.5 }); return { ...w, j: { ...w.j, head: 16, torso: 5 }, face: { brow: 'sad', open: 0.6, lookY: 0.7 } }; };
  gods(fr, t, S, [[3, 90, -20], [1, 250, 0], [2, 410, -14]].map(([k, q, d]) => [k, q + x, d]), 1540, 0.72, (i) => ({ aloft: true, keys: [[0, step(i)]] }));
  one(fr, t, S.I, 650 + x, 1575, 0.86, { aloft: true, keys: [[0, step(4)]] });
}));
const court = (fr, t, S, keys, o = {}) => { gods(fr, t, S, [[3, 135, -44], [1, 245, -24]], 1580, 0.62, { aloft: true, keys: 'namaste' }); return one(fr, t, S.I, 370, 1600, 0.72, { aloft: true, keys, ...o }); };
plate(['brahma', 5, -0.2], { place: 'brahmaloka', focus: [560, 1050], zoom: 1.12, shot: 'wide', move: 'push', group: true }, sky({ ...STARS, from: [560, 900] }, (fr, t, S, sh) => { onLotus(fr, t, S, 760, 1430, 0.92); court(fr, t, S, [[sh.t0, DOWN], [sh.t0 + 1, 'namaste']]); }));
plate(['brahma', 9, -0.1], { place: 'brahmaloka', focus: [560, 960], zoom: 1.55, shot: 'medium', move: 'rise' }, sky({ ...STARS, ground: 1600, from: [380, 900] }, (fr, t, S) => onLotus(fr, t, S, 600, 1500, 1.3, { speak: says(S, 'brahma', 11, 14), face: { look: 1 } })));
plate(['brahma', 15, -0.15], { place: 'hermitage', focus: [560, 1290], zoom: 1.7, shot: 'medium', move: 'drift' }, grove({ ...MORNING, home: [230, 0.76], trees: [[1050, 84]], sun: [330, 520] }, (fr, t, S) => sage(fr, t, S, 580, 1520, 1.05)), { kind: 'dissolve', dur: 0.35 });
plate(['brahma', 16, -0.05], { place: 'brahmaloka', focus: [560, 1040], zoom: 1.16, shot: 'wide', move: 'panL', group: true }, sky({ ...STARS, from: [560, 900] }, (fr, t, S) => {
  const e = S.event('brahma-points'); onLotus(fr, t, S, 760, 1430, 0.92, { speak: says(S, 'brahma', 16, 18), keys: [[e - 0.7, 'sit'], [e, { j: { ...SIT.still.j, armF: -78, foreF: -10 }, hands: { F: 'point' } }]] }); court(fr, t, S, 'lookUp');
}));
plate(['bones', 0], { place: 'brahmaloka', focus: [540, 930], zoom: 1.05, shot: 'establish', move: 'pull' }, sky({ ground: 1660, from: [540, 700], light: 1 }, (fr, t, S) => { worlds(fr, t, [[540, 520, 210, 0], [300, 1010, 190, 1], [780, 1010, 190, 2]]); haloRings(fr.ctx, 540, 850, 470, t, { alpha: 0.35 }); }));
plate(['bones', 6, -0.1], { place: 'brahmaloka', focus: [500, 1010], zoom: 1.75, shot: 'close', move: 'push' }, sky({ ...STARS, ground: 1640, from: [900, 700] }, (fr, t, S) => {
  const e = S.event('bones-asked'); one(fr, t, S.I, 480, 1700, 1.3, { aloft: true, keys: [[e - 0.5, { j: { armB: 10, foreB: -8, armF: -10, foreF: -10, head: -8 }, face: { look: 1, lookY: -0.6 } }], [e + 0.2, { j: { armB: 10, foreB: -8, armF: -10, foreF: -10, head: 6 }, face: { look: 0.4, lookY: 0.5, brow: 'sad', open: 1 } }]] });
}));
plate(['bones', 10, -0.1], { place: 'dark', focus: [540, 930], zoom: 1.4, shot: 'full', move: 'drift' }, dark((fr, t, S, sh) => { const e = S.event('weapon-shown'), k = seg(t, sh.t0 + 0.5, e + 0.3); at(fr.ctx, 540, 930, (c) => { c.rotate(-0.5 * k); spine(fr, c, 600, { made: k, glow: 0.8 }); }); if (k > 0.8) for (let i = 0; i < 2; i++) bolt(fr, fr.ctx, [540, 930], [540 + (i ? 330 : -330), 640 + i * 540], Math.floor(t * 9) + i, { alpha: 0.7, w: 6 }); }, { from: [540, 930] }));
plate(['bones', 15, -0.1], { place: 'heaven', focus: [540, 960], zoom: 1.06, shot: 'wide', move: 'push', group: true }, war({ ...RED, feet: 1640 }, (fr, t, S) => {
  one(fr, t, S.V, 760, 1900, 1.75, { flip: true, hold: undefined, aloft: true, keys: 'dare', face: { lookY: 0.8 } }); overBank(fr, t, 1520); one(fr, t, S.I, 220, 1590, 0.6, { aloft: true, keys: [[0, { j: { armB: 12, foreB: -30, armF: -14, foreF: -34, head: -16 }, face: { lookY: -0.8, brow: 'stern' } }]] });
}));

// ---- across the river
const arriving = (fr, t, S, x, g, s, v = 40, t0 = 0) => { const q = v * (t - t0); gods(fr, t, S, [[3, x - 300 * s, -16], [1, x - 160 * s, 4]].map(([k, a, d]) => [k, a + q, d]), g, s, (i) => ({ keys: [[0, walk(t * 0.9 + i * 0.3, { stride: 0.6 })]] })); one(fr, t, S.I, x + 40 * s + q, g + 14, s * 1.06, { keys: [[0, walk(t * 0.9, { stride: 0.6 })]] }); };
plate(['hermitage', 0, -0.2], { place: 'hermitage', focus: [540, 960], zoom: 1.04, shot: 'establish', move: 'pull' }, grove({ ...MORNING, home: [830, 0.62], trees: [[40, 86]], sun: [660, 470], hang: 0.8 }, (fr, t, S, sh) => { godRays(fr, fr.ctx, 660, 470, { angle: 1.3, spread: 1.5, n: 9, len: 1500, alpha: 0.12, t }); arriving(fr, t, S, 330, 1560, 0.5, 34, sh.t0); }), { kind: 'dissolve', dur: 0.6 });
plate(['hermitage', 5, -0.15], { place: 'hermitage', focus: [600, 1240], zoom: 1.35, shot: 'full', move: 'push', group: true }, grove({ ...MORNING, home: [900, 0.8], trees: [[70, 76]], sun: [530, 470] }, (fr, t, S, sh) => { sage(fr, t, S, 760, 1520, 0.86); const x = lerp(210, 330, seg(t, sh.t0 - 0.6, sh.t1)); one(fr, t, S.I, x, 1590, 0.84, { keys: [[0, walk(x / 120, { stride: 0.6 })]] }); }));
plate(['hermitage', 9, -0.1], { place: 'hermitage', focus: [540, 1120], zoom: 1.24, shot: 'wide', move: 'sink' }, grove({ ...MORNING, home: null, trees: [[150, 92], [930, 104]], sun: [560, 520], hang: 1.25 }, (fr, t, S) => { godRays(fr, fr.ctx, 560, 520, { angle: 1.57, spread: TAU, n: 14, len: 1200, alpha: 0.12, t }); motes(fr.ctx, fr, t, 6, { n: 40 }); for (const [x, y, s, flip, eats] of [[690, 1416, 0.8, true, 1], [450, 1440, 0.95, false, 0]]) grazing(fr, t, S, x, y, s, flip, eats); }));
plate(['hermitage', 13, -0.25], { place: 'hermitage', focus: [560, 1185], zoom: 2.25, shot: 'close', move: 'drift' }, grove({ ...MORNING, home: [180, 0.8], trees: [[1050, 84]], sun: [330, 520] }, (fr, t, S) => sage(fr, t, S, 600, 1520, 1.12)));

// ---- what he is asked
const ASK = { ...MORNING, home: [940, 0.74], trees: [[50, 80]], sun: [560, 480] };
plate(['asked', 0, -0.15], { place: 'hermitage', focus: [540, 1220], zoom: 1.28, shot: 'full', move: 'push', group: true }, grove(ASK, (fr, t, S) => { gods(fr, t, S, [[1, 200, -30]], 1560, 0.72, { keys: 'namaste' }); seat(fr.ctx, 790, 1536, 0.92); S.bow.draw(fr, t); }));
plate(['asked', 5, -0.1], { place: 'hermitage', focus: [520, 1010], zoom: 1.6, shot: 'medium', move: 'rise' }, grove({ ...MORNING, ground: 1600, home: null, trees: [[60, 90]], sun: [780, 470] }, (fr, t, S) => one(fr, t, S.I, 480, 1720, 1.3, { keys: [[0, { ...DOWN, j: { ...DOWN.j, armB: -25, foreB: -114, armF: 25, foreF: 137 } }]], speak: says(S, 'asked', 5, 8) })));
plate(['asked', 9, -0.15], { place: 'hermitage', focus: [470, 1290], zoom: 2.7, shot: 'extreme', move: 'drift' }, grove({ ...MORNING, home: [180, 0.8], trees: [[1050, 84]], sun: [330, 520] }, (fr, t, S) => { const e = S.event('mala-stops'), tick = Math.min(t, e); sage(fr, t, S, 600, 1520, 1.12, { ...SIT.still, j: { ...SIT.still.j, foreB: -72 + 5 * Math.sin(tick * 7) } }, { seed: 3 }); }));
plate(['asked', 11, 0.1], { place: 'hermitage', focus: [560, 1190], zoom: 1.95, shot: 'close', move: 'push' }, grove({ ...MORNING, home: [180, 0.8], trees: [[1050, 84]], sun: [330, 520] }, (fr, t, S, sh) => sage(fr, t, S, 600, 1520, 1.12, [[sh.t0 + 0.1, SIT.still], [sh.t0 + 0.8, SIT.hears]])));
plate(['asked', 13, -0.1], { place: 'hermitage', focus: [540, 1230], zoom: 1.34, shot: 'full', move: 'drift', group: true }, grove(ASK, (fr, t, S, sh) => { sage(fr, t, S, 780, 1530, 0.92, SIT.hears); one(fr, t, S.I, 330, 1590, 0.92, { keys: [[sh.t0 - 0.2, DOWN], [sh.t0 + 0.7, HANDS_OUT]], speak: says(S, 'asked', 13, 16) }); }));
plate(['weight', 0, -0.2], { place: 'hermitage', focus: [545, 1130], zoom: 2.7, shot: 'extreme', move: 'push' }, grove({ ...MORNING, home: [180, 0.8], trees: [[1050, 84]], sun: [330, 520] }, (fr, t, S) => sage(fr, t, S, 600, 1520, 1.12, { ...SIT.hears, j: { ...SIT.hears.j, torso: 1.6 * Math.sin(t * 2.4) } })));
plate(['weight', 5, -0.2], { place: 'hermitage', focus: [560, 1130], zoom: 1.1, shot: 'wide', move: 'pull', group: true }, grove(ASK, (fr, t, S) => { sage(fr, t, S, 790, 1510, 0.66, SIT.hears); gods(fr, t, S, [[3, 110, -70], [2, 250, -80], [1, 180, 20]], 1590, 0.62, { keys: [[0, DOWN]] }); one(fr, t, S.I, 440, 1610, 0.66, { keys: [[0, DOWN]] }); }));

// ---- he says yes
plate(['agree', 0, -0.15], { place: 'hermitage', focus: [560, 1200], zoom: 1.5, shot: 'full', move: 'rise' }, grove({ ...ASK, sun: [330, 480], home: [250, 0.8], trees: [[1050, 84]] }, (fr, t, S) => { const e = S.event('rises'); seat(fr.ctx, 640, 1540, 0.95); one(fr, t, S.R, lerp(630, 520, seg(t, e - 0.2, e + 0.7)), lerp(1530, 1610, seg(t, e - 0.2, e + 0.7)), 1.05, { flip: true, ...MALA, aloft: t < e + 0.7, keys: [[e - 0.4, SIT.hears], [e + 0.7, 'stand', 'inOut']], face: { look: 1 } }); }));
const together = (fr, t, S, K, o = {}, I = {}) => { seat(fr.ctx, 900, 1530, 0.8); gods(fr, t, S, [[1, 195, -34]], 1580, 0.76, { keys: [[0, DOWN]] }); one(fr, t, S.I, 375, 1610, 0.92, { keys: [[0, HANDS_OUT]], ...I }); return one(fr, t, S.R, 720, 1610, 0.94, { flip: true, ...MALA, keys: K, ...o }); };
plate(['agree', 2, -0.15], { place: 'hermitage', focus: [540, 1240], zoom: 1.3, shot: 'full', move: 'push', group: true }, grove(ASK, (fr, t, S, sh) => together(fr, t, S, [[sh.t0, 'stand'], [sh.t0 + 0.7, 'bless']], { speak: says(S, 'agree', 2, 5) })));
plate(['agree', 6, -0.15], { place: 'hermitage', focus: [540, 1000], zoom: 2, shot: 'close', move: 'rise' }, grove({ ...MORNING, ground: 1600, home: [150, 0.9], trees: [[1050, 90]], sun: [300, 500] }, (fr, t, S) => one(fr, t, S.R, 580, 1690, 1.3, { flip: true, ...MALA, face: { brow: 'calm', smile: 0.25, look: 1 }, speak: says(S, 'agree', 6, 7) })));
plate(['agree', 8, -0.15], { place: 'hermitage', focus: [420, 1080], zoom: 1.55, shot: 'medium', move: 'drift', group: true }, grove({ ...ASK, ground: 1560 }, (fr, t, S, sh) => {
  one(fr, t, S.R, 700, 1700, 1.12, { flip: true, ...MALA, keys: [[sh.t0 + 0.2, 'stand'], [sh.t0 + 1.1, { j: { armB: 10, foreB: -20, armF: -26, foreF: -118, head: 2 }, face: { brow: 'calm' } }]], speak: says(S, 'agree', 8, 13) });
  one(fr, t, S.I, 290, 1710, 1.12, { keys: [[sh.t0, { j: { armB: 8, foreB: -8, armF: -10, foreF: -12, head: -2 }, face: { brow: 'sad', open: 1, look: 1 } }], [sh.t0 + 1.6, DOWN, 'inOut']] });
}));

// ---- the life goes out of him
plate(['renounce', 0, -0.2], { place: 'river', focus: [540, 1130], zoom: 1.16, shot: 'wide', move: 'pull' }, dusk(BANK, (fr, t, S) => {
  at(fr.ctx, 300, 1560, (c) => stoneLinga(fr, c, 330, t, { offered: 9, glow: 0.7 })); gods(fr, t, S, [[1, 905, -120, true], [3, 965, -130, true]], 1500, 0.36, { keys: 'namaste' }); sage(fr, t, S, 700, 1545, 0.92, [[0, { ...SIT.still, j: { ...SIT.still.j, armF: 25, foreF: 137, armB: -25, foreB: -114, head: 6 } }]], { hold: { F: null, B: null } });
}), { kind: 'dip', dur: 0.6 });
plate(['renounce', 4, -0.2], { place: 'river', focus: [545, 1160], zoom: 2.3, shot: 'close', move: 'push' }, dusk(BANK, (fr, t, S, sh) => { glowDisc(fr, fr.ctx, 580, 1180, 420, '#fff0c8', 0.25 + 0.5 * seg(t, sh.t0, sh.t1)); sage(fr, t, S, 600, 1530, 1.12); }));
plate(['renounce', 8, -0.2], { place: 'river', focus: [560, 960], zoom: 1.12, shot: 'wide', move: 'rise' }, dusk(BANK, (fr, t, S) => {
  const c = fr.ctx, e = S.event('life-leaves'), k = seg(t, e, e + 1.3), m = S.event('mala-falls'), f = Math.min(1, Math.max(0, (t - m + 0.35) / 0.35)), y = lerp(1160, 120, k);
  at(c, 300, 1560, (d) => stoneLinga(fr, d, 330, t, { offered: 9, glow: 0.7 })); godRays(fr, c, 680, 1180, { angle: -Math.PI / 2, spread: 0.34, n: 7, len: 1500, color: '#fff2cc', alpha: 0.26 * k, t });
  sage(fr, t, S, 700, 1545, 0.92, [[e + 0.1, SIT.still], [e + 0.9, SIT.gone, 'inOut']], { hold: { F: null, B: t < m - 0.35 ? 'mala' : null } });
  if (t >= m - 0.35) drawHeld(c, 'mala', [590, lerp(1390, 1590, f * f)], 0.9, { a: 0.9 * f });
  if (k > 0) { glowDisc(fr, c, 680, y, 190, '#fffbe8', 1); for (let i = 0; i < 14; i++) { const q = y + i * 34 * k; glowDisc(fr, c, 680 + Math.sin(i * 0.9 + t * 4) * (6 + i * 2), q, 60 - i * 3, '#ffe9b0', 0.6 * (1 - i / 14)); } }
}));

// ---- the craftsman of the gods
plate(['smith', 0, -0.2], { place: 'river', focus: [540, 1190], zoom: 1.24, shot: 'wide', move: 'panR', group: true }, dusk({ ...BANK, sun: [50, 560], trees: [[1050, 84]] }, (fr, t, S, sh) => {
  const x = 46 * (t - sh.t0), step = (i) => { const w = walk(t * 0.75 + i * 0.5, { stride: 0.6 }); return { ...w, j: { ...w.j, armF: -58, foreF: -34, armB: -46, foreB: -38, head: 12 }, face: { brow: 'sad', open: 0.55, lookY: 0.8 } }; };
  gods(fr, t, S, [[3, 110 + x, -20]], 1560, 0.78, { keys: [[0, step(3)]] });
  const p = one(fr, t, S.D[1], 330 + x, 1580, 0.82, { keys: [[0, step(0)]], seed: 25 }), h = S.D[1].point(p, 'handF', [0, 12]); at(fr.ctx, h[0] + 26, h[1] - 6, (c) => wrapped(fr, c, 270, { glow: 0.8 }));
  one(fr, t, S.I, 730 + x, 1590, 0.9, { keys: [[0, { ...walk(t * 0.75 + 0.2, { stride: 0.6 }), face: { brow: 'sad', open: 0.6, lookY: 0.7 } }]] });
}));
const FORGE = { ground: 1500, fire: 860 };
plate(['smith', 4, -0.15], { place: 'forge', focus: [540, 1060], zoom: 1.1, shot: 'wide', move: 'push', group: true }, shop(FORGE, (fr, t, S) => { anvil(fr.ctx, 860, 1650, 0.8); one(fr, t, S.I, 80, 1560, 0.76, { keys: [[0, DOWN]] }); S.handOver.draw(fr, t); }));
const BENCH = { x: 640, y: 1640, s: 1.25 }, FACE = [BENCH.x + 10, BENCH.y - 190 * BENCH.s];
const work = (fr, t, S) => {
  const c = fr.ctx, n = ['hammer-1', 'hammer-2', 'hammer-3'].map((e) => S.event(e)), last = n.filter((e) => e <= t).at(-1), done = n.filter((e) => e <= t).length, made = [0, 0.34, 0.66, 1][done], from = [0, 0, 0.34, 0.66][done];
  anvil(c, BENCH.x, BENCH.y, BENCH.s); at(c, FACE[0], FACE[1] - 26, (d) => spine(fr, d, 330, { made: last ? lerp(from, made, seg(t, last, last + 0.25)) : 0, hot: 0.35 + 0.3 * (last ? 1 - seg(t, last, last + 0.8) : 0), glow: 0.8 }));
  S.blows[Math.min(done && t < last + 0.35 ? done - 1 : done, 2)].draw(fr, t); if (last) sparks(fr, t - last, [FACE[0], FACE[1] - 30], { seed: done, size: 1.15 });
};
plate(['smith', 10, -0.15], { place: 'forge', focus: [470, 920], zoom: 1.75, shot: 'medium', move: 'rise' }, shop({ ground: 1580, fire: 920 }, (fr, t, S) => one(fr, t, S.T, 430, 1640, 1.25, { hold: { F: null, B: 'hammer' }, keys: [[0, { j: { armB: 10, foreB: -60, armF: -40, foreF: -50, head: 14, torso: 5 }, face: { lookY: 0.8, brow: 'calm' } }]] })));
plate(['smith', 14, -0.25], { place: 'forge', focus: [600, 1310], zoom: 1.6, shot: 'close', move: 'push' }, shop({ ground: 1560, fire: 960 }, work));
plate(['smith', 18, -0.3], { place: 'forge', focus: [520, 1200], zoom: 1.28, shot: 'full', move: 'drift' }, shop({ ground: 1560, fire: 930, heat: 1 }, work));

// ---- the vajra
plate(['vajra', 0, -0.2], { place: 'forge', focus: [540, 960], zoom: 1.4, shot: 'full', divine: true, move: 'push' }, shop({ ground: 1560, fire: 540, heat: 0.6 }, (fr, t) => vajraAt(fr, t, 540, 930, 2.4, { turn: 0.5 + 0.15 * Math.sin(t * 1.4) })));
plate(['vajra', 3, -0.15], { place: 'forge', focus: [520, 1150], zoom: 1.32, shot: 'full', move: 'drift', group: true }, shop({ ground: 1540, fire: 940 }, (fr, t, S) => { S.gift.draw(fr, t); }));
plate(['vajra', 8, -0.1], { place: 'forge', focus: [540, 960], zoom: 1.85, shot: 'close', move: 'rise' }, shop({ ground: 1600, fire: 960 }, (fr, t, S, sh) => { glowDisc(fr, fr.ctx, 620, 1000, 420, '#bfe4ff', 0.4); one(fr, t, S.I, 500, 1690, 1.3, { ...IN_HAND, keys: [[sh.t0 - 0.1, { j: { armF: -50, foreF: -74, armB: -30, foreB: -80, head: 0 }, face: { open: 0.9, brow: 'lift', smile: 0.2 } }], [sh.t0 + 0.9, { j: { armF: -58, foreF: -92, armB: -44, foreB: -92, head: 16, torso: 6 }, face: { open: 0.15, brow: 'calm', smile: 0.2 } }]] }); }));

// ---- the last fight
const FIELD = { ground: 1590, light: [300, 640], towers: false };
plate(['strike', 0, -0.2], { place: 'heaven', focus: [540, 1000], zoom: 1.04, shot: 'wide', move: 'rise' }, war({ ...FIELD, feet: 1740 }, (fr, t, S) => { bolt(fr, fr.ctx, [980, -40], [860, 700], Math.floor(t * 7), { alpha: Math.max(0, Math.sin(t * 8)) }); one(fr, t, S.V, 720, 1690, 1.72, { flip: true, hold: undefined, aloft: true, keys: 'dare', face: { lookY: 0.7 } }); one(fr, t, S.I, 170, 1660, 0.55, { ...IN_HAND, aloft: true, keys: 'lookUp' }); }), { kind: 'dissolve', dur: 0.4 });
plate(['strike', 3, -0.1], { place: 'heaven', focus: [560, 760], zoom: 1.5, shot: 'close', angle: 'dutch', move: 'push' }, war({ ...FIELD, light: [240, 700], ground: 1900 }, (fr, t, S) => { one(fr, t, S.V, 640, 2200, 2.3, { flip: true, hold: undefined, aloft: true, keys: 'dare', face: { brow: 'stern', lookY: 0.9, open: 1 } }); bolt(fr, fr.ctx, [120, -40], [260, 900], 50 + Math.floor(t * 7), { alpha: Math.max(0, Math.sin(t * 8 + 2)) }); }));
plate(['strike', 8, -0.15], { place: 'heaven', focus: [520, 1010], zoom: 1.45, shot: 'medium', move: 'rise' }, war({ ...FIELD, ground: 1640, light: [860, 560], feet: 1760 }, (fr, t, S, sh) => {
  const p = one(fr, t, S.I, 470, 1700, 1.2, { ...IN_HAND, aloft: true, keys: [[sh.t0 + 0.2, { j: { armF: -40, foreF: -60, armB: 20, foreB: -30, head: -6 }, face: { brow: 'stern' } }], [sh.t0 + 1.3, { j: { armF: -146, foreF: -22, armB: 30, foreB: -50, torso: -9, head: -4, thighF: -14, thighB: 12 }, face: { brow: 'stern', look: 1 } }]] }), h = S.I.point(p, 'handF', [0, 0]);
  glowDisc(fr, fr.ctx, ...h, 210, '#bfe4ff', 0.6); for (let i = 0; i < 3; i++) bolt(fr, fr.ctx, [h[0] + (i - 1) * 260, -30], h, Math.floor(t * 9) * 3 + i, { alpha: 0.75 * seg(t, sh.t0 + 0.6, sh.t0 + 1.2), w: 8 });
}));
plate(['strike', 12, -0.1], { place: 'heaven', focus: [540, 1060], zoom: 1.04, shot: 'wide', move: 'pull', group: true }, war({ ...FIELD, feet: 1710 }, (fr, t, S) => {
  S.throw.draw(fr, t); const w = S.throw.weapon(t); if (w?.flying) { glowDisc(fr, fr.ctx, ...w.p, 260, '#bfe4ff', 1); bolt(fr, fr.ctx, w.p, S.from, Math.floor(t * 12), { w: 9 }); }
}));
plate(['fell', 0, 0], { place: 'heaven', focus: [640, 860], zoom: 1.3, shot: 'medium', move: 'push' }, war({ ...FIELD, feet: 1760 }, (fr, t, S) => {
  const e = S.event('lands'), q = t - e, k = Math.exp(-Math.max(0, q) * 2.4); one(fr, t, S.V, 760, 1640, 1.6, { flip: true, hold: undefined, aloft: true, keys: [[e, 'dare'], [e + 0.3, { j: { armF: -110, foreF: -40, armB: 70, foreB: -40, torso: -16, head: -24, thighF: -10, thighB: 14 }, face: { open: 1, brow: 'lift', mouth: 0.8 } }]] });
  const c = fr.ctx, hit = S.chest; glowDisc(fr, c, ...hit, 900, '#e8f6ff', k); glowDisc(fr, c, ...hit, 300, '#ffffff', Math.min(1, k * 1.6)); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + Math.floor(t * 10); bolt(fr, c, hit, [hit[0] + Math.cos(a) * 620, hit[1] + Math.sin(a) * 620], Math.floor(t * 10) * 9 + i, { alpha: Math.min(1, k * 1.5), w: 8, forks: 2 }); }
}), { kind: 'flash', dur: 0.3 });
plate(['fell', 3, -0.15], { place: 'heaven', focus: [460, 1190], zoom: 1.34, shot: 'full', move: 'sink' }, war({ ...FIELD, feet: 1770 }, (fr, t, S, sh) => {
  const e = S.event('vritra-falls'), u = Math.min(1, Math.max(0, (t - e + 1.5) / 1.5)), k = u ** 2.6, w = seg(t, sh.t0, sh.t0 + 0.9), reel = Math.sin((t - sh.t0) * 5) * 5 * (1 - k), d = Math.max(0, t - e), shake = d > 0 ? Math.sin(d * 46) * 16 * Math.exp(-d * 4) : 0;
  fr.ctx.save(); fr.ctx.translate(0, shake);
  one(fr, t, S.V, lerp(640, 1000, k), lerp(1640, 1440, k), 1.2, { flip: true, aloft: true, keys: [[0, { root: { rot: 6 * (1 - w) - 86 * k }, j: { armF: lerp(lerp(-110, -34, w), -172, k), foreF: lerp(lerp(-40, -96, w), -4, k), armB: lerp(lerp(70, 34, w) + reel, -40, k), foreB: -30, torso: lerp(lerp(-14, 9, w) + reel * 0.5, 8, k), head: lerp(lerp(-22, 12, w), 8, k), thighF: lerp(-14, 6, k), shinF: 10 + 14 * w * (1 - k), thighB: lerp(12, -6, k), shinB: 14 }, face: { open: lerp(1, 0.5, w) * (1 - k), brow: 'sad', mouth: 0.6 * (1 - k) } }]] });
  if (k < 0.5) { const p = [lerp(640, 1000, k) - 16, lerp(1640, 1440, k) - 520]; glowDisc(fr, fr.ctx, ...p, 240, '#cfeaff', 0.75 * (1 - w) + 0.15); for (let i = 0; i < 2; i++) { const a = Math.floor(t * 9) * 2.1 + i * 3; bolt(fr, fr.ctx, p, [p[0] + Math.cos(a) * 190, p[1] + Math.sin(a) * 240], Math.floor(t * 9) + i, { alpha: 0.8 * (1 - 0.6 * w), w: 4, forks: 1 }); } } // the lightning still runs over him
  if (d > 0) for (let i = 0; i < 16; i++) { const a = -Math.PI * (i + 0.5) / 16, q = 120 + 520 * (1 - Math.exp(-d * 2.6)) * (0.7 + 0.3 * Math.sin(i * 5)); at(fr.ctx, 470 + Math.cos(a) * q, 1700 + Math.sin(a) * q * 0.4, (c) => { c.beginPath(); c.arc(0, 0, 60 + 110 * d, 0, TAU); c.fillStyle = `rgba(214,150,130,${0.3 * Math.exp(-d * 1.4)})`; c.fill(); }); }
  fr.ctx.restore();
}));
const GLAD = { ground: 1520, light: [1050, 560] };
const petals = (fr, t) => petalFall(fr.ctx, t, { x0: -40, x1: 1120, y0: 100, y1: 1700, n: 34 });
plate(['fell', 10, -0.2], { place: 'heaven', focus: [540, 1080], zoom: 1.14, shot: 'wide', time: true, move: 'rise', group: true }, peace({ ...GLAD, feet: 1720 }, (fr, t, S) => { gods(fr, t, S, [[0, 180, -40], [2, 400, -50], [3, 680, -50, true], [1, 890, -40, true]], 1580, 0.78, (i) => ({ aloft: true, hold: undefined, keys: [[0, i % 2 ? CHEER : 'blessHigh']], face: { smile: 0.3 } })); petals(fr, t); }));
plate(['fell', 13, -0.15], { place: 'heaven', focus: [540, 1100], zoom: 1.2, shot: 'wide', move: 'push', group: true }, peace({ ...GLAD, feet: 1730 }, (fr, t, S) => {
  const e = S.event('joy'); godRays(fr, fr.ctx, 540, 1000, { angle: -Math.PI / 2, spread: TAU, n: 18, len: 1400, alpha: 0.14, t }); gods(fr, t, S, [[0, 170, -40], [2, 330, -10], [3, 760, -10, true], [1, 910, -40, true]], 1580, 0.76, { aloft: true, keys: [[e, 'namaste'], [e + 0.4, CHEER]], face: { smile: 0.3 } });
  one(fr, t, S.I, 540, 1620, 1, { ...IN_HAND, aloft: true, keys: [[e - 0.5, 'stand'], [e, { j: { armF: -152, foreF: -16, armB: 14, foreB: -28, head: -8 }, face: { brow: 'calm' } }]] }); petals(fr, t);
}));

// ---- but who paid for it
plate(['truly', 0, -0.2], { place: 'heaven', focus: [520, 990], zoom: 1.75, shot: 'close', move: 'drift' }, peace({ ...GLAD, ground: 1620, light: [860, 560], towers: false, feet: 1780 }, (fr, t, S, sh) => one(fr, t, S.I, 480, 1700, 1.28, { ...IN_HAND, aloft: true, keys: [[sh.t0, { j: { armF: -46, foreF: -78, armB: 10, foreB: -12, head: 2 }, face: { brow: 'calm' } }], [sh.t0 + 0.8, { j: { armF: -46, foreF: -80, armB: 10, foreB: -12, head: 18, torso: 4 }, face: { brow: 'sad', open: 0.6, lookY: 0.9 } }]] })));
plate(['truly', 3, -0.2], { place: 'hermitage', focus: [560, 1160], zoom: 1.25, shot: 'full', move: 'push' }, grove({ ...MORNING, home: [250, 0.8], trees: [[1050, 84]], sun: [420, 480] }, (fr, t, S, sh) => {
  const e = S.event('remembered'), k = seg(t, sh.t0, e) * (1 - seg(t, e + 0.6, e + 1.5)); godRays(fr, fr.ctx, 420, 480, { angle: 1.1, spread: 0.8, n: 6, len: 1500, alpha: 0.16, t }); seat(fr.ctx, 620, 1530, 1);
  glowDisc(fr, fr.ctx, 610, 1280, 460, '#ffe6b0', 0.7 * k); one(fr, t, S.R, 610, 1522, 1.02, { flip: true, ...MALA, aloft: true, keys: SIT.still, alpha: 0.75 * k }); // for a moment he is on it again
  drawHeld(fr.ctx, 'mala', [560, 1530], 0.95, { a: 1.25 });
}), { kind: 'dissolve', dur: 0.6 });
plate(['truly', 10, -0.15], { place: 'today', focus: [560, 1150], zoom: 1.2, shot: 'full', move: 'push' }, (fr, t, S, sh) => { frame(fr, sh, t); drawing(fr, t, S, { k: 0.12 + 0.88 * inv(sh.t0, S.word('truly', 17), t) }); }, { kind: 'dissolve', dur: 0.5 });
plate(['truly', 17, -0.15], { place: 'today', focus: [540, 800], zoom: 1.25, shot: 'full', move: 'rise' }, (fr, t, S, sh) => { frame(fr, sh, t); drawing(fr, t, S, { who: seg(t, sh.t0 - 0.2, sh.t0 + 0.8) }); });
plate(['medal', 0, -0.15], { place: 'today', focus: [540, 1070], zoom: 1.1, shot: 'wide', move: 'panR', group: true }, (fr, t, S, sh) => { frame(fr, sh, t); ridge(fr, t); const e = S.event('salute'); [[250, 1560, 0.86], [540, 1590, 0.96], [840, 1566, 0.88]].forEach(([x, y, s], i) => soldier(fr, x, y, s, seg(t, e - 0.5 + i * 0.05, e + 0.1 + i * 0.05), t, i)); }, { kind: 'dissolve', dur: 0.5 });
plate(['medal', 8, -0.15], { place: 'today', focus: [640, 1000], zoom: 1.35, shot: 'medium', move: 'push' }, (fr, t, S, sh) => { frame(fr, sh, t); ridge(fr, t, 1100); const e = S.event('medal-shines'); chest(fr, t, { gleam: seg(t, e - 0.4, e + 0.7), glow: 0.25 + 0.75 * seg(t, e - 0.8, e) }); });

// ---- not of force
plate(['moral', 0, -0.2], { place: 'heaven', focus: [540, 900], zoom: 1.3, shot: 'full', move: 'push' }, war({ ...FIELD, light: [540, 860] }, (fr, t) => vajraAt(fr, t, 540, 900, 2.9, { turn: 0.35 })), { kind: 'dissolve', dur: 0.5 });
plate(['moral', 3, -0.2], { place: 'dark', focus: [540, 930], zoom: 1.4, shot: 'full', move: 'pull' }, dark((fr, t, S) => { const e = S.event('not-force'), k = 1 - seg(t, e - 0.35, e + 0.45); at(fr.ctx, 540, 930, (c) => { c.rotate(-0.5 * k); spine(fr, c, 600, { made: k, glow: 0.9 }); }); }, { from: [540, 930], color: '#4a2c1c' }));
plate(['moral', 6, -0.2], { place: 'hermitage', focus: [560, 1150], zoom: 1.3, shot: 'full', move: 'push' }, grove({ ...MORNING, home: [250, 0.8], trees: [[1050, 84]], sun: [400, 520] }, (fr, t, S, sh) => { const c = fr.ctx, k = seg(t, sh.t0, sh.t0 + 0.9); godRays(fr, c, 600, 1180, { angle: -Math.PI / 2, spread: TAU, n: 16, len: 1300, alpha: 0.14 * k, t }); haloRings(c, 600, 1160, 290, t, { alpha: 0.7 * k }); glowDisc(fr, c, 600, 1200, 560, '#ffe6b0', 0.5 * k); sage(fr, t, S, 610, 1530, 1.05, [[sh.t0 + 0.2, SIT.still], [sh.t0 + 1, { ...SIT.speaks, face: { open: 0.9, brow: 'calm', smile: 0.2 } }]]); }), { kind: 'dissolve', dur: 0.45 });

// ---- the curtain call
function call(fr, t, S, sh, close) {
  frame(fr, sh, t); const c = fr.ctx; S.stage(fr, t);
  one(fr, t, S.V, 740, 1470, 0.86, { flip: true, aloft: true, keys: 'namaste' }); one(fr, t, S.B, 340, 1450, 0.74, { hold: undefined, aloft: true });
  [[S.I, 215, false], [S.T, 865, true]].forEach(([rig, x, flip], i) => one(fr, t, rig, x, 1590, 0.84, { flip, aloft: true, seed: 80 + i, keys: 'namaste' }));
  one(fr, t, S.R, 540, 1620, 0.94, { flip: true, aloft: true, keys: 'namaste', face: { smile: 0.2 } });
  c.setTransform(1, 0, 0, 1, 0, 0); sideDrapes(fr, c, t, { open: 0.86 }); pelmet(c, { mono: null }); if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', focus: [540, 1080], zoom: 1.04, shot: 'wide', move: 'pull', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', focus: [540, 1080], zoom: 1.08, shot: 'wide', move: 'push', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, smooth(inv(S.event('curtain-moves'), S.event('curtain-moves') + 1.7, t))));

export default film({
  seed: 20261227,
  plates,
  cast: (S) => {
    const R = rigs(), E = S.event, EMPTY = { hold: { F: null, B: null } }, blow = E('blow'), took = E('vajra-taken'), given = E('given-over'), loose = E('hurled');
    const far = { aloft: true }, giant = player(R.V, 800, 1660, 1.6, { flip: true, ...far, keys: 'dare', face: { lookY: 0.7 } }), king = player(R.I, 185, 1640, 0.56, { ...far, ...EMPTY });
    const smith = (o = {}) => player(R.T, 330, 1660, 1.15, { ...EMPTY, keys: [[0, { j: { torso: 8, head: 14, armB: -34, foreB: -40, armF: -20, foreF: -60 }, face: { lookY: 0.9, brow: 'stern' } }]], ...o });
    const hits = ['hammer-1', 'hammer-2', 'hammer-3'].map((e) => E(e)), thrown = hurl({ by: king, to: giant, what: 'vajra', spin: 2, start: loose - 0.75, release: loose, air: E('lands') - loose });
    return {
      ...R,
      blow: strike({ by: player(R.A[0], 760, 1600, 1.02, { flip: true, ...far, hold: { F: 'sword', B: null }, keys: [[0, { j: { armB: 20, foreB: -40, armF: -40, foreF: -40, torso: 4 }, face: { brow: 'stern' } }]] }), to: player(R.D[1], 400, 1600, 0.98, { ...far, ...EMPTY, keys: [[blow - 0.6, { j: { armB: 10, foreB: -40, armF: -120, foreF: -40, torso: -5, head: -4 }, face: { brow: 'lift', open: 1 } }], [blow, { j: { armB: 24, foreB: -40, armF: -100, foreF: -50, torso: -12, head: -10 }, face: { brow: 'sad' } }], [blow + 0.6, 'beaten', 'in']] }), weapon: 'sword', start: blow - 1, hit: blow, end: blow + 1.1 }),
      bow: bowTo({ by: player(R.I, 360, 1590, 0.92, EMPTY), to: player(R.R, 790, 1530, 0.92, { flip: true, ...MALA, aloft: true, keys: [[0, SIT.still]] }), how: 'palms', start: S.word('asked', 1), down: E('bows') + 0.25 }),
      handOver: give({ by: player(R.D[1], 300, 1600, 0.84, { ...EMPTY, keys: [[0, DOWN]] }), to: player(R.T, 640, 1600, 0.88, { flip: true, ...EMPTY }), what: 'bones', draw: (c, p) => at(c, p[0], p[1], (d) => wrapped({ emissive: () => {} }, d, 220, { glow: 0 })), start: given - 0.9, meet: given, end: given + 1 }),
      blows: hits.map((h, i) => strike({ by: smith(), mark: [FACE[0] - 10, FACE[1] - 34], weapon: 'hammer', start: Math.max(i ? hits[i - 1] + 0.3 : h - 1, h - 1), hit: h, end: h + 0.5 })),
      gift: give({ by: player(R.T, 720, 1610, 0.98, { flip: true, ...EMPTY }), to: player(R.I, 360, 1610, 0.94, { ...EMPTY, face: { smile: 0.2 } }), what: 'vajra', start: took - 0.8, meet: took, end: took + 1.2 }),
      throw: thrown, from: thrown.weapon(loose - 0.001).p, chest: R.V.point(poseOf(giant, E('lands')), 'torso', [32, -110]),
      stage: (fr, t) => heavenWar(fr, t, { mood: 'peace', ground: 1500, light: [540, 620] }),
    };
  },
});
