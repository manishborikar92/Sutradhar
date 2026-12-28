// Heaven and a dog: the king who left everyone behind on the snow will not leave the dog. Heaven is on the right all
// through, the way they walk; the road they came by is on the left, and he looks that way once. Grey while they fall,
// gold when the chariot comes. Shots start on the words that name them; what is done happens at the timeline's events.
import { film, chain } from '../../theatre/film.mjs';
import { lips } from '../../theatre/stage/actor.mjs';
import { at, gold, grey, gate, one, dogAt, dogPose, sideOf, drawLit, car, march, LOOKS, LINE, rigs, seg, walk, track, footprint, pawprint, godRays, haloRings, glowDisc, motes, W, lerp, drift } from './scenes.mjs';

const { plates, plate } = chain();
const says = (S, line, i, j) => lips(Array.from({ length: j - i + 1 }, (_, k) => { const a = S.word(line, i + k); let b = a + 0.4; try { b = S.word(line, i + k + 1); } catch { /* the last word */ } return { start: a, end: Math.min(b, a + 0.55) }; }));
const SUN = [600, 430], LOW = [900, 470]; // between them when both are seen; on his far side when he is alone
const SUNRISE = [50, 560], VEILED = [1010, 380]; // the sun behind the city; the sun behind the snow cloud
const INDRA = { hold: { F: null, B: 'vajra' } };
/** Close on Indra in his car: only as much of it as the frame can hold. */
const inCar = (x, ground, s, keys, o = {}) => (fr, t, S) => car(fr, t, S, x, ground, s, [[S.I, 0, { keys, ...INDRA, ...(typeof o === 'function' ? o(t, S) : o) }]], { glow: 0.35 });

// ---- heaven's chariot, and one condition
plate(0, { place: 'summit', focus: [560, 1090], zoom: 1.06, shot: 'wide', move: 'push', group: true }, gold({ ground: 1400, moon: SUN, peak: 330, shape: 15 }, (fr, t, S) => {
  car(fr, t, S, 830, 1480, 0.62, [[S.I, 0, INDRA]]);
  one(fr, t, S.Y, 235, 1490, 0.62); dogAt(fr, t, S, 120, 1520, 0.62, { sit: 1, up: 14 });
}));
plate(['m1', 6], { place: 'summit', focus: [600, 1010], zoom: 1.5, shot: 'medium', move: 'rise' }, gold({ ground: 1610, moon: [230, 430], peak: 820, shape: 0 }, (fr, t, S, sh) => inCar(640, 1900, 1.05, [[sh.t0, 'stand'], [sh.t0 + 1.3, LOOKS.order]])(fr, t, S)));
plate(['m1', 10], { place: 'summit', focus: [540, 1300], zoom: 1.35, shot: 'full', move: 'push' }, gold({ ground: 1480, moon: SUN, peak: 200, shape: 15 }, (fr, t, S) => dogAt(fr, t, S, 500, 1610, 1.65, { sit: 1, up: 22, pant: 0.6 })));
plate(['m1', 16], { place: 'summit', focus: [500, 1150], zoom: 1.42, shot: 'medium', move: 'drift' }, gold({ ground: 1560, moon: LOW, peak: 720, shape: 15 }, (fr, t, S, sh) => {
  dogAt(fr, t, S, 205, 1690, 1.15, { sit: 1, up: 26 });
  one(fr, t, S.Y, 500, 1660, 1.15, { keys: [[sh.t0, { j: { armB: 10, foreB: -8, armF: -10, foreF: -12, head: -4 }, face: { look: 1 } }], [sh.t0 + 1.2, { j: { armB: 10, foreB: -8, armF: -10, foreF: -12, head: 14, torso: 2 }, face: { look: -0.6, lookY: 1, brow: 'sad' } }, 'inOut']] });
}));

// ---- the crown stays, and seven go
plate(['m2', 0], { place: 'gate', focus: [500, 1230], zoom: 1.34, shot: 'full', move: 'pull' }, gate({ ground: 1480, at: 260, sun: SUNRISE }, (fr, t, S, sh) => {
  const c = fr.ctx, w = lerp(520, 850, seg(t, sh.t0 - 0.6, sh.t1 + 1.2));
  one(fr, t, S.Y, w, 1560, 0.95, { keys: [[0, walk(w / 190, { stride: 0.6 })]] });
  // his crown and his shawl on the stone, and nobody under them
  at(c, 300, 1620, (d) => { d.fillStyle = 'rgba(50,20,30,0.4)'; d.beginPath(); d.ellipse(10, 6, 170, 22, 0, 0, 7); d.fill(); for (const [y, q, col] of [[-34, 150, '#a8735a'], [-96, 124, '#b98568'], [-150, 138, '#d3a07c']]) { d.beginPath(); d.roundRect(-q, y, q * 2, y === -96 ? 64 : 54, 8); d.fillStyle = col; d.fill(); d.strokeStyle = '#2b1b10'; d.lineWidth = 3.4; d.stroke(); } d.beginPath(); d.moveTo(-104, -152); d.bezierCurveTo(-90, -184, 80, -184, 108, -152); d.lineTo(96, -108); d.quadraticCurveTo(60, -126, 30, -150); d.closePath(); d.fillStyle = '#a3284e'; d.fill(); d.stroke(); });
  const p = S.K.plant({ j: {}, face: {}, root: { x: 0, y: 0, scale: 1.5 } }, 0), [hx, hy] = S.K.point(p, 'head', [8, -72]);
  at(c, 300 - hx, 1452 - hy, (d) => S.K.draw(d, p, { hide: S.notCrown })); glowDisc(fr, c, 300, 1390, 190, '#ffe2a0', 0.4);
}));
plate(['m2', 4], { place: 'gate', focus: [540, 1160], zoom: 1.1, shot: 'wide', move: 'panR', group: true }, gate({ ground: 1410, sun: SUNRISE }, (fr, t, S, sh) => march(fr, t, S, { x0: 830, ground: 1490, scale: 0.62, from: sh.t0, speed: 34, gap: 138, dog: false })));
plate(['m2', 10], { place: 'gate', focus: [540, 1000], zoom: 1.04, shot: 'establish', move: 'pull' }, gate({ ground: 1390, at: 540, sun: SUNRISE }, (fr, t, S, sh) => march(fr, t, S, { x0: 800, ground: 1500, scale: 0.44, from: sh.t0, speed: 40, gap: 128, dog: false })));
plate(['m2', 15], { place: 'gate', focus: [500, 1330], zoom: 1.5, shot: 'full', move: 'panR' }, gate({ ground: 1500, at: 60, sun: SUNRISE }, (fr, t, S, sh) => {
  const x = lerp(260, 480, seg(t, sh.t0 - 1, sh.t1 + 1)); march(fr, t, S, { who: ['Dr'], x0: x + 330, ground: 1590, scale: 1, from: t, dog: false });
  dogAt(fr, t, S, x - 50, 1640, 1.2, { phase: t * 1.7, up: 12, pant: 0.4 });
}));

// ---- one after another
plate(['m3', 0], { place: 'pass', focus: [540, 960], zoom: 1.04, shot: 'establish', move: 'rise' }, grey({ ground: 1290, moon: VEILED, peak: 480 }, (fr, t, S, sh) => { track(fr.ctx, [-80, 1376], [260, 1366], { s0: 0.5, s1: 0.5, step: 70 }); march(fr, t, S, { x0: 760, ground: 1360, scale: 0.4, from: sh.t0, speed: 44, gap: 122 }); }), { kind: 'dissolve', dur: 0.6 });
plate(['m3', 3], { place: 'pass', focus: [560, 1210], zoom: 1.4, shot: 'full', move: 'push', group: true }, grey({ ground: 1460, moon: VEILED, peak: 160 }, (fr, t, S, sh) => march(fr, t, S, { who: ['Sa', 'Dr'], x0: 740, ground: 1560, scale: 0.86, from: sh.t0, speed: 56, gap: 190, falls: { Dr: S.event('draupadi-falls') } })));
plate(['m3', 7], { place: 'pass', focus: [540, 1370], zoom: 1.45, shot: 'full', angle: 'high', move: 'sink' }, grey({ ground: 1300, moon: VEILED, peak: 700 }, (fr, t, S, sh) => {
  track(fr.ctx, [900, 1370], [1240, 1340], { s0: 0.9, s1: 0.8 });
  one(fr, t, S.Dr, 700, 1540, 1.1, { keys: 'lie', face: { open: 0 } });
}, 0.6));
const ONWARD = { place: 'pass', focus: [540, 1150], zoom: 1.12, shot: 'wide', group: true };
plate(['m3', 11, -0.35], { ...ONWARD, move: 'drift' }, grey({ ground: 1420, moon: VEILED, peak: 860 }, (fr, t, S, sh) => march(fr, t, S, { who: ['Y', 'Bh', 'Ar', 'Na', 'Sa'], x0: 880, ground: 1500, scale: 0.66, from: sh.t0, speed: 52, gap: 142, falls: { Sa: S.event('sahadeva-falls') } })));
plate(['m3', 13, -0.35], { ...ONWARD, move: 'push' }, grey({ ground: 1420, moon: VEILED, peak: 540 }, (fr, t, S, sh) => march(fr, t, S, { who: ['Y', 'Bh', 'Ar', 'Na'], x0: 830, ground: 1500, scale: 0.66, from: sh.t0, speed: 52, gap: 150, falls: { Na: S.event('nakula-falls') } }), 0.55));
plate(['m3', 15, -0.35], { ...ONWARD, move: 'drift' }, grey({ ground: 1420, moon: VEILED, peak: 220 }, (fr, t, S, sh) => march(fr, t, S, { who: ['Y', 'Bh', 'Ar'], x0: 760, ground: 1500, scale: 0.66, from: sh.t0, speed: 52, gap: 165, falls: { Ar: S.event('arjuna-falls') } }), 0.65));

// ---- Bhima
plate(['m4', 0], { place: 'height', focus: [540, 1190], zoom: 1.32, shot: 'full', move: 'push', group: true }, grey({ ground: 1460, moon: VEILED, peak: 380, shape: 9 }, (fr, t, S, sh) => {
  const e = S.event('bhima-falls'), x = 330 + 50 * Math.min(t, e - 0.4) - 50 * sh.t0, step = walk(x / 170, { stride: 0.7, limp: 0.8 }), k = Math.min(t, e + 1.1), yx = 660 + 60 * (k - sh.t0);
  one(fr, t, S.Y, yx, 1540, 0.88, { keys: t < e + 1.1 ? [[0, walk(yx / 170, { stride: 0.7 })]] : 'stand' });
  one(fr, t, S.Bh, x, 1560, 0.88, { keys: t < e - 0.4 ? [[0, step]] : [[e - 0.4, step], [e, 'beaten', 'in']], face: { brow: 'sad' } });
  dogAt(fr, t, S, x - 250, 1590, 0.88, { phase: t < e ? t * 1.3 : null, up: 10 });
}, 0.6));
plate(['m4', 5], { place: 'height', focus: [500, 1290], zoom: 1.45, shot: 'medium', move: 'rise' }, grey({ ground: 1560, moon: VEILED, peak: 780, shape: 9 }, (fr, t, S, sh) => one(fr, t, S.Bh, 330, 1680, 1.2, { keys: [[sh.t0, 'beaten'], [S.word('m4', 6) + 0.25, { j: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70, torso: 12, head: -14, armB: 10, foreB: -20, armF: -88, foreF: -8 }, face: { brow: 'sad', lookY: -0.4, look: 1 } }]], speak: says(S, 'm4', 6, 9) }), 0.6));

// ---- he answers without turning round
plate(['m5', 0], { place: 'height', focus: [560, 1080], zoom: 1.5, shot: 'medium', move: 'drift' }, grey({ ground: 1580, moon: VEILED, peak: 900, shape: 9 }, (fr, t, S) => one(fr, t, S.Y, 520, 1680, 1.25, { keys: [[S.word('m5', 2), 'stand'], [S.word('m5', 6), { j: { armB: 10, foreB: -8, armF: -8, foreF: -10, head: 9, torso: 1 }, face: { brow: 'sad', open: 0.55 } }, 'inOut']], face: { look: 1 }, speak: says(S, 'm5', 2, 7) }), 0.6));
plate(['m5', 6], { place: 'height', focus: [560, 1235], zoom: 1.3, shot: 'full', move: 'pull' }, grey({ ground: 1330, moon: VEILED, peak: 420, shape: 9 }, (fr, t, S) => {
  const e = S.event('hand-sinks'), go = S.event('walks-on'), x = 700 + 62 * Math.max(0, t - go), k = seg(t, e - 0.5, e + 0.15);
  track(fr.ctx, [560, 1420], [x, 1404], { s0: 0.8, s1: 0.75 });
  one(fr, t, S.Y, x, 1400, 0.66, { keys: t < go ? 'stand' : [[0, walk(x / 130, { stride: 0.75 })]] });
  // Bhima lies in the front of the picture; his hand, still held out, comes down on the snow
  one(fr, t, S.Bh, 210, 1800, 1.35, { flip: true, keys: [[0, { root: { rot: 90 }, j: { thighF: 6, shinF: 8, thighB: -4, shinB: 6, armB: -8, foreB: -4, head: -4, armF: lerp(-128, -172, k), foreF: lerp(-34, -6, k), handF: 0 }, face: { open: 0.4 * (1 - k) } }]] });
}, 0.7));
plate(['m6', 0], { place: 'height', focus: [560, 1000], zoom: 1.05, shot: 'establish', move: 'rise' }, grey({ ground: 1290, moon: VEILED, peak: 420, shape: 9 }, (fr, t, S, sh) => {
  const x = 590 + 40 * (t - sh.t0); track(fr.ctx, [-60, 1520], [x, 1380], { s0: 0.9, s1: 0.5, bend: 20 });
  one(fr, t, S.Y, x, 1376, 0.42, { keys: [[0, walk(x / 90, { stride: 0.75 })]] });
  dogAt(fr, t, S, x - 170, 1390, 0.42, { phase: x / 90, up: 6 });
}, 0.7));
plate(['m6', 6], { place: 'height', focus: [520, 1400], zoom: 1.7, shot: 'close', move: 'panR' }, grey({ ground: 1380, moon: VEILED, peak: 700, shape: 9 }, (fr, t, S, sh) => {
  const x = lerp(330, 600, seg(t, sh.t0 - 0.8, sh.t1 + 0.8)); track(fr.ctx, [80, 1600], [1100, 1560], { s0: 1.5, s1: 1.4, step: 128 });
  dogAt(fr, t, S, x, 1610, 1.45, { phase: t * 1.25, up: 16 });
}, 0.4));

// ---- the king of the gods
plate(['m7', 0], { place: 'summit', focus: [520, 960], zoom: 1.06, shot: 'wide', divine: true, move: 'rise' }, gold({ ground: 1420, moon: SUN, peak: 300, shape: 15 }, (fr, t, S, sh) => {
  const k = seg(t, sh.t0 - 0.2, S.event('chariot-lands')); godRays(fr, fr.ctx, ...SUN, { angle: Math.PI * 0.62, spread: 1.3, n: 9, len: 1700, alpha: 0.16, t });
  car(fr, t, S, lerp(1060, 830, k), 1490, 0.55, [[S.I, 0, INDRA]], { run: 1 - 0.4 * k, lift: 470 * (1 - k) + 50, tilt: 0.12 * (1 - k), glow: 0.8 });
  one(fr, t, S.Y, 250, 1500, 0.62, { keys: 'lookUp' }); dogAt(fr, t, S, 105, 1530, 0.62, { up: 26 });
}));
plate(['m7', 4], { place: 'summit', focus: [600, 1010], zoom: 1.36, shot: 'medium', move: 'push' }, gold({ ground: 1610, moon: [260, 420], peak: 820, shape: 0 }, inCar(620, 1890, 1.02, 'stand')));
plate(['m7', 9], { place: 'summit', focus: [560, 1130], zoom: 1.2, shot: 'wide', move: 'panL', group: true }, gold({ ground: 1430, moon: SUN, peak: 420, shape: 15 }, (fr, t, S, sh) => {
  const e = S.word('m7', 10); car(fr, t, S, 850, 1510, 0.7, [[S.I, 0, { ...INDRA, keys: [[e - 0.3, 'stand'], [e + 0.4, LOOKS.invite]], speak: says(S, 'm7', 10, 14) }]]);
  one(fr, t, S.Y, 200, 1520, 0.7, { face: { look: 1, lookY: -0.4 } });
}));

// ---- the dog comes too
plate(['m8', 0], { place: 'summit', focus: [470, 1190], zoom: 1.3, shot: 'full', move: 'push', group: true }, gold({ ground: 1520, moon: LOW, peak: 780, shape: 15 }, (fr, t, S) => {
  const e = S.event('points-to-dog'); dogAt(fr, t, S, 700, 1660, 1.05, { flip: true, up: 18 });
  one(fr, t, S.Y, 400, 1630, 1.02, { keys: [[e - 0.6, 'stand'], [e, LOOKS.toDog]], speak: says(S, 'm8', 2, 10) });
}));
plate(['m8', 6], { place: 'summit', focus: [540, 1180], zoom: 1.55, shot: 'close', move: 'drift' }, gold({ ground: 1480, moon: [250, 420], peak: 860, shape: 15 }, (fr, t, S) => dogAt(fr, t, S, 470, 1650, 2.1, { up: 30, pant: 0.35 })));

// ---- no place for a dog
plate(['m9', 0], { place: 'summit', focus: [600, 1080], zoom: 2, shot: 'close', move: 'push' }, gold({ ground: 1610, moon: [230, 430], peak: 820, shape: 0 }, inCar(640, 1900, 1.08, 'stand', (t, S) => ({ face: { brow: 'stern' }, speak: says(S, 'm9', 2, 10) }))));
plate(['m9', 6], { place: 'summit', focus: [540, 1060], zoom: 1.06, shot: 'wide', move: 'pull', group: true }, gold({ ground: 1310, moon: SUN, peak: 330, shape: 15 }, (fr, t, S) => {
  const e = S.event('no-place'); car(fr, t, S, 850, 1390, 0.62, [[S.I, 0, { ...INDRA, keys: [[e - 0.5, 'stand'], [e, LOOKS.order]] }]]);
  one(fr, t, S.Y, 200, 1400, 0.62); dogAt(fr, t, S, 350, 1425, 0.62, { up: 16 });
}));
plate(['m9', 11], { place: 'summit', focus: [540, 1330], zoom: 1.4, shot: 'full', move: 'sink' }, gold({ ground: 1480, moon: SUN, peak: 160, shape: 15 }, (fr, t, S) => dogAt(fr, t, S, 520, 1610, 1.6, { sit: seg(t, S.event('dog-sits') - 0.1, S.event('dog-sits') + 0.6), up: 14 - 22 * seg(t, S.event('dog-sits') + 0.4, S.event('dog-sits') + 1.2) })));

// ---- then I do not want it
plate(['m10', 0], { place: 'summit', focus: [500, 1070], zoom: 1.5, shot: 'medium', move: 'push' }, gold({ ground: 1580, moon: LOW, peak: 300, shape: 15 }, (fr, t, S) => one(fr, t, S.Y, 470, 1680, 1.25, { keys: [[S.word('m10', 2) - 0.4, 'stand'], [S.word('m10', 4), LOOKS.no]], face: { look: 0.9 }, speak: says(S, 'm10', 2, 5) })));
/** The king on one knee behind the dog, which sits in front of him, and his arm laid over it. */
const kneelAt = (fr, t, S, x, dx, g, s, k, o = {}, d = {}) => {
  const dog = { sit: 1, up: 24, breath: 0.5 + 0.5 * Math.sin(t * 3.1), ...d }, side = sideOf(S, dogPose(S, t, x + dx, g + 26, s, dog), [2, -30 - 5 * dog.breath]);
  const pose = one(fr, t, S.Y, x, g, s, { keys: [[0, { j: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70, torso: 17, head: 9, armB: 6, foreB: -26, armF: -60, foreF: -10 }, face: { open: 0.75, lookY: 0.7, look: 0.8, brow: 'calm' } }]], touch: [...side, k], ...o });
  dogAt(fr, t, S, x + dx, g + 26, s, dog);
  if (k > 0.3) drawLit(fr, S.arm, pose, { x, ground: g, scale: s, aloft: true });
};
plate(['m10', 6], { place: 'summit', focus: [560, 1290], zoom: 1.42, shot: 'full', move: 'drift', group: true }, gold({ ground: 1500, moon: LOW, peak: 620, shape: 15 }, (fr, t, S, sh) => kneelAt(fr, t, S, 400, 208, 1620, 1.12, seg(t, sh.t0 - 0.2, sh.t0 + 0.7), { speak: says(S, 'm10', 6, 9) })));
plate(['m10', 10], { place: 'summit', focus: [560, 1120], zoom: 1.16, shot: 'wide', move: 'pull', group: true }, gold({ ground: 1430, moon: SUN, peak: 420, shape: 15 }, (fr, t, S) => {
  const e = S.word('m10', 13); car(fr, t, S, 900, 1510, 0.7, [[S.I, 0, INDRA]]);
  one(fr, t, S.Y, 230, 1520, 0.7, { keys: [[e - 0.5, 'stand'], [e, { ...LOOKS.no, j: { ...LOOKS.no.j, armF: -70, foreF: -82 } }]], speak: says(S, 'm10', 10, 14) }); dogAt(fr, t, S, 385, 1550, 0.7, { sit: 1, up: 20, flip: true });
}));

// ---- the question we all have
plate(['m11', 0], { place: 'summit', focus: [560, 1130], zoom: 1.75, shot: 'medium', move: 'drift' }, gold({ ground: 1610, moon: [230, 430], peak: 820, shape: 0 }, (fr, t, S, sh) => inCar(640, 1900, 1.08, [[sh.t0, 'stand'], [sh.t0 + 1.1, LOOKS.asks]], { speak: says(S, 'm11', 4, 12) })(fr, t, S)));
plate(['m11', 4], { place: 'pass', focus: [540, 1180], zoom: 1.12, shot: 'wide', angle: 'high', move: 'panL' }, grey({ ground: 1250, moon: VEILED, peak: 520 }, (fr, t, S) => {
  track(fr.ctx, [-40, 1720], [1120, 1290], { s0: 1.2, s1: 0.5 });
  for (const [w, x, g, s] of [['Bh', 840, 1350, 0.48], ['Ar', 610, 1425, 0.56], ['Na', 400, 1505, 0.64], ['Sa', 640, 1735, 0.82]]) one(fr, t, S[w], x, g, s, { keys: 'lie', face: { open: 0 } });
}, 0.8));
plate(['m11', 8], { place: 'pass', focus: [520, 1380], zoom: 1.5, shot: 'full', angle: 'high', move: 'push' }, grey({ ground: 1300, moon: VEILED, peak: 700 }, (fr, t, S) => one(fr, t, S.Dr, 690, 1540, 1.1, { keys: 'lie', face: { open: 0 } }), 0.85));
plate(['m11', 13], { place: 'summit', focus: [540, 1080], zoom: 1.12, shot: 'wide', move: 'push', group: true }, gold({ ground: 1410, moon: SUN, peak: 330, shape: 15 }, (fr, t, S) => {
  car(fr, t, S, 860, 1490, 0.66, [[S.I, 0, { ...INDRA, keys: [[0, LOOKS.asks]], speak: says(S, 'm11', 13, 18) }]]);
  one(fr, t, S.Y, 215, 1500, 0.66); dogAt(fr, t, S, 360, 1530, 0.66, { sit: 1, up: 20, flip: true });
}));
// for the first time he looks back
plate(['m11', 'hold', 0.02], { place: 'summit', focus: [560, 1080], zoom: 1.24, shot: 'full', move: 'pull' }, gold({ ground: 1380, moon: LOW, peak: 240, shape: 15 }, (fr, t, S, sh) => {
  const e = S.event('looks-back'); track(fr.ctx, [-60, 1440], [660, 1600], { s0: 0.35, s1: 1.2 }); track(fr.ctx, [-60, 1452], [560, 1650], { kind: 'paw', s0: 0.35, s1: 1.3, step: 60 });
  one(fr, t, S.Y, 690, 1610, 1.02, { flip: t > e, keys: t > e ? [[e, { j: { armB: 10, foreB: -8, armF: -10, foreF: -10, head: 16 }, face: { brow: 'sad' } }], [e + 0.6, { j: { armB: 8, foreB: -8, armF: -8, foreF: -10, head: -2 }, face: { brow: 'sad', look: 1 } }]] : [[sh.t0, 'stand'], [e, { j: { armB: 10, foreB: -8, armF: -10, foreF: -12, head: 16 }, face: { brow: 'sad' } }]] });
}, 0.2));

// ---- they were dead; this one is alive
plate(['m12', 0], { place: 'summit', focus: [580, 1010], zoom: 1.75, shot: 'close', move: 'push' }, gold({ ground: 1600, moon: LOW, peak: 160, shape: 15 }, (fr, t, S) => one(fr, t, S.Y, 600, 1690, 1.3, { flip: true, face: { brow: 'sad', open: 0.75, look: 1 }, speak: says(S, 'm12', 2, 5) })));
plate(['m12', 6], { place: 'pass', focus: [540, 1330], zoom: 1.3, shot: 'full', angle: 'high', move: 'sink' }, grey({ ground: 1260, moon: VEILED, peak: 380 }, (fr, t, S, sh) => {
  const k = seg(t, sh.t0, sh.t1 + 0.6); // the snow fills the prints that stop
  for (const [a, b] of [[[-40, 1620], [420, 1480]], [[-40, 1500], [640, 1400]], [[60, 1740], [760, 1590]]]) track(fr.ctx, a, b, { s0: 1.25, s1: 0.95, cover: k, bend: 12 });
}, 0.8));
plate(['m12', 12], { place: 'gate', focus: [540, 1170], zoom: 1.14, shot: 'wide', move: 'panR', group: true }, gate({ ground: 1420, at: 700, sun: SUNRISE }, (fr, t, S, sh) => { march(fr, t, S, { x0: 860, ground: 1500, scale: 0.62, from: sh.t0, speed: 36, gap: 134 }); glowDisc(fr, fr.ctx, 540, 1150, 700, '#ffe2a0', 0.25); motes(fr.ctx, fr, t, 5, { n: 24 }); }), { kind: 'dissolve', dur: 0.4 });
plate(['m12', 16], { place: 'summit', focus: [500, 1040], zoom: 1.62, shot: 'medium', move: 'drift' }, gold({ ground: 1580, moon: LOW, peak: 620, shape: 15 }, (fr, t, S) => one(fr, t, S.Y, 470, 1680, 1.28, { face: { look: 1, brow: 'calm' }, speak: says(S, 'm12', 16, 20) })));
const BREATH = (t) => 0.5 - 0.5 * Math.cos(t * 2.6);
plate(['m13', 0, -0.4], { place: 'summit', focus: [540, 1290], zoom: 1.7, shot: 'close', move: 'push' }, gold({ ground: 1500, moon: LOW, peak: 760, shape: 15 }, (fr, t, S, sh) => kneelAt(fr, t, S, 400, 208, 1620, 1.18, seg(t, sh.t0 - 0.1, S.event('hand-on-side')), { speak: says(S, 'm13', 0, 4) }, { breath: BREATH(t), up: 30 })));
plate(['m13', 'hold', 0.1], { place: 'summit', focus: [640, 1530], zoom: 2.9, shot: 'extreme', move: 'drift' }, gold({ ground: 1500, moon: LOW, peak: 760, shape: 15 }, (fr, t, S) => kneelAt(fr, t, S, 400, 208, 1620, 1.18, 1, {}, { breath: BREATH(t), up: 30 })));

// ---- who the dog was
const change = (S, t) => seg(t, S.event('dog-changes') - 0.3, S.event('dharma-stands') - 0.15);
plate(['m14', 0], { place: 'summit', focus: [580, 1230], zoom: 1.34, shot: 'full', move: 'pull', group: true }, gold({ ground: 1500, moon: SUN, peak: 760, shape: 15 }, (fr, t, S) => {
  const k = change(S, t), c = fr.ctx; glowDisc(fr, c, 630, 1470, 300 + 420 * k, '#ffe6a8', 0.25 + 0.75 * k);
  kneelAt(fr, t, S, 400, 208, 1620, 1.1, 1, { face: { brow: 'lift', open: 1, lookY: 0.4 - 0.9 * k, look: 1 } }, { up: 30, alpha: 1 - seg(k, 0.55, 0.95) });
  if (k > 0) { haloRings(c, 640, 1440, 190 + 160 * k, t, { alpha: 0.7 * k }); glowDisc(fr, c, 640, 1440, 260 * k, '#fffbe8', k); }
}));
plate(['m14', 5], { place: 'summit', focus: [570, 1130], zoom: 1.24, shot: 'full', move: 'rise', group: true }, gold({ ground: 1500, moon: SUN, peak: 760, shape: 15 }, (fr, t, S) => {
  const e = S.event('dharma-stands'), k = seg(t, e - 0.45, e + 0.25), c = fr.ctx;
  godRays(fr, c, 740, 1120, { angle: -Math.PI / 2, spread: 6.28, n: 16, len: 1200, alpha: 0.14 * k, t }); glowDisc(fr, c, 740, 1180, 560, '#ffe2a0', 0.9 - 0.35 * k);
  one(fr, t, S.Dh, 750, 1620, 1.02, { flip: true, alpha: k, hold: { F: null, B: 'staff' } });
  glowDisc(fr, c, 740, 1300, 430 * (1.2 - k), '#fffbe8', 1 - k);
  one(fr, t, S.Y, 300, 1620, 1.02, { keys: [[e - 0.2, { j: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70, torso: 4, head: -10, armB: 6, foreB: -26, armF: -62, foreF: -12 }, face: { open: 1, lookY: -0.5, look: 1, brow: 'lift' } }], [e + 0.7, { j: { thighF: -88, shinF: 90, thighB: 18, shinB: 98, footB: -70, torso: -2, head: -18, armB: 6, foreB: -30, armF: -44, foreF: -36 }, face: { open: 1, lookY: -0.8, look: 1, brow: 'lift' } }]] });
}));
plate(['m14', 10], { place: 'summit', on: [600, 1690, 1.3], shot: 'full', divine: true, move: 'push' }, gold({ ground: 1610, moon: [230, 430], peak: 820, shape: 0 }, (fr, t, S, sh) => {
  const c = fr.ctx; godRays(fr, c, 600, 1040, { angle: -Math.PI / 2, spread: 6.28, n: 16, len: 1300, alpha: 0.13, t }); haloRings(c, 600, 960, 270, t, { alpha: 0.7 }); glowDisc(fr, c, 600, 1050, 620, '#ffe2a0', 0.45);
  one(fr, t, S.Dh, 600, 1690, 1.3, { flip: true, hold: { F: null, B: 'staff' }, keys: [[sh.t0 + 0.3, 'stand'], [sh.t0 + 1.2, 'bless']] });
}));
plate(['m14', 13], { place: 'summit', focus: [540, 1170], zoom: 1.22, shot: 'full', move: 'drift', group: true }, gold({ ground: 1480, moon: SUN, peak: 420, shape: 15 }, (fr, t, S, sh) => {
  const e = S.event('father'); glowDisc(fr, fr.ctx, 700, 1080, 520, '#ffe2a0', 0.4);
  one(fr, t, S.Dh, 800, 1590, 0.96, { flip: true, hold: { F: null, B: 'staff' }, keys: 'bless', face: { smile: 0.3 * seg(t, e, e + 0.6), lookY: 0.2 } });
  one(fr, t, S.Y, 270, 1590, 0.96, { keys: [[sh.t0, 'stand'], [e + 0.1, 'namaste'], [e + 1, 'bow']], face: { brow: 'sad' } });
}));

// ---- on that same chariot
plate(['m15', 0], { place: 'ascent', focus: [560, 1110], zoom: 1.1, shot: 'wide', move: 'panR', group: true }, gold({ ground: 1420, moon: LOW, peak: 760, shape: 22 }, (fr, t, S, sh) => {
  const x = lerp(250, 400, seg(t, sh.t0, sh.t1)); glowDisc(fr, fr.ctx, 130, 1230, 330, '#ffe2a0', 0.4); one(fr, t, S.Dh, 120, 1500, 0.64, { hold: { F: null, B: 'staff' }, keys: 'bless' });
  car(fr, t, S, 690, 1480, 0.66, [[S.I, 40, INDRA]], { flip: false, glow: 0.6 });
  one(fr, t, S.Y, x, 1510, 0.66, { keys: [[0, walk(x / 130, { stride: 0.7 })]], face: { lookY: -0.3 } });
}), { kind: 'cut', dur: 0 });
plate(['m15', 5, -0.3], { place: 'ascent', focus: [560, 1000], zoom: 1.32, shot: 'medium', move: 'push' }, gold({ ground: 1560, moon: LOW, peak: 260, shape: 22 }, (fr, t, S) => {
  const e = S.event('mounts'); car(fr, t, S, 480, 1880, 1, [[S.I, 78, INDRA], [S.Y, -72, { keys: [[e + 0.1, 'stand'], [e + 0.7, 'namaste']], face: { lookY: -0.2 } }]], { flip: false, glow: 0.4 });
}));
plate(['m15', 6, -0.3], { place: 'ascent', focus: [560, 840], zoom: 1.05, shot: 'establish', move: 'rise' }, gold({ ground: 1560, moon: [1000, 420], peak: 280, shape: 22 }, (fr, t, S, sh) => {
  const k = seg(t, sh.t0 - 0.6, sh.t1 + 0.7); godRays(fr, fr.ctx, 1000, 420, { angle: Math.PI * 0.62, spread: 6.28, n: 18, len: 1700, alpha: 0.15, t });
  car(fr, t, S, lerp(330, 560, k), 1560, lerp(0.62, 0.46, k), [[S.I, 78, INDRA], [S.Y, -72, { face: { lookY: -0.4, brow: 'calm' } }]], { flip: false, run: 1, lift: lerp(130, 760, k), tilt: -0.2, glow: 0.8 });
}));

// ---- two lines of prints, side by side
const EMPTY = { ground: 1300, moon: SUN, peak: 420 }, END = [600, 1410];
const prints = (fr) => { track(fr.ctx, [130, 1900], [END[0] - 50, END[1]], { s0: 2.5, s1: 1.3, step: 100 }); track(fr.ctx, [330, 1920], [END[0] + 60, END[1] + 14], { kind: 'paw', s0: 3, s1: 1.7, step: 58 }); };
plate(['m16', 0], { place: 'summit', focus: [520, 1300], zoom: 1.24, shot: 'wide', move: 'panR' }, gold(EMPTY, (fr) => prints(fr), 0.1), { kind: 'dissolve', dur: 0.8 });
plate(['m16', 7], { place: 'summit', focus: [610, 1340], zoom: 1.5, shot: 'full', move: 'push' }, gold(EMPTY, (fr, t, S) => {
  const e = S.event('that-was-dharma'), k = seg(t, e - 1.2, e - 0.3), q = 1 - seg(t, e + 1, e + 2.3); prints(fr);
  glowDisc(fr, fr.ctx, END[0] + 40, END[1] - 110, 330, '#ffe6a8', 0.75 * k * (0.35 + 0.65 * q));
  dogAt(fr, t, S, END[0] + 40, END[1] + 30, 1, { sit: 1, up: 22, alpha: 0.62 * k * q }); // for a moment it is there again, all light
  motes(fr.ctx, fr, t, 9, { n: 30 });
}, 0.06));

export default film({
  seed: 20261226,
  plates,
  cast: () => {
    const R = rigs(), over = new Set(R.Y.parts.map((p) => p.id).filter((id) => !['armF', 'foreF', 'handF'].includes(id))); // his near arm alone, to lie over the dog
    const arm = Object.assign(Object.create(R.Y), { draw: (c, p, o) => R.Y.draw(c, p, { ...o, hide: over }) });
    return { ...R, arm, notCrown: new Set(R.K.parts.map((p) => p.id).filter((id) => id !== 'crown')) };
  },
});
