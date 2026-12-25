// Sampati's wings: a hungry old bird with burnt wings hears his dead brother's name. The film opens on the
// wings he spread between that brother and the sun and asks what became of them; the mountain, the race, the
// fall and the shield answer it, and when he gives the monkeys what only he can see, they grow back.
// In the sky the sun stands above the brothers; on the ledge Sampati is on the left, by his cave, and the
// monkeys on the right, before the sea. Grey is for giving up; the gold comes with the wings.
import { film, chain } from '../../theatre/film.mjs';
import { inv, smooth, rgba, prng } from '../../theatre/core/math.mjs';
import { POSES } from '../../theatre/rig/poses.mjs';
import { lips } from '../../theatre/stage/actor.mjs';
import { creature, puppet } from '../../theatre/stage/puppet.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { garland } from '../../theatre/stage/plate.mjs';
import { boards } from '../../theatre/sets/common.mjs';
import { blazingSun } from '../../theatre/sets/sunsky.mjs';
import { glowText } from '../../theatre/props/effects.mjs';
import { diya } from '../../theatre/props/lamps.mjs';
import { glowDisc, gradient } from '../../theatre/props/sky.mjs';
import { haloRings } from '../../theatre/props/atmosphere.mjs';
import { rigs, at, one, perch, fly, party, shadeUnder, cliff, sky, isle, grove, space, wood, seg, frame, rushing, embers, solarWind, solarProbe, W, H, G, lerp, drift, TURNED } from './scenes.mjs';

const { plates, plate } = chain();
const CUT = { kind: 'cut', dur: 0 }, FADE = { kind: 'dissolve', dur: 0.5 }, DIP = { kind: 'dip', dur: 0.6 };
const SAD = { brow: 'sad', open: 0.5, lookY: 0.8 };
const DOWN = { j: { head: 17, torso: 7, armF: -8, foreF: -12, armB: 8, foreB: -8, thighB: 3, thighF: -3 }, face: SAD };
const OUT = { j: { armB: 14, foreB: -10, armF: -96, foreF: -10, head: -4, torso: -4, thighB: 6, thighF: -6 }, face: { brow: 'lift' } };
const START = { j: { armB: 34, foreB: -30, armF: -44, foreF: -64, head: -8, torso: -9, thighB: 10, thighF: -12 }, face: { brow: 'lift', open: 1.15 } };
const TELL = { j: { thighF: -122, shinF: 128, thighB: -90, shinB: 160, footB: -60, torso: 6, head: 6, armB: -6, foreB: -40, armF: -62, foreF: -58 }, face: { brow: 'sad', open: 0.75 } };
const LOW = { j: { thighF: -122, shinF: 128, thighB: -90, shinB: 160, footB: -60, torso: 16, head: 26, armB: -6, foreB: -40, armF: -46, foreF: -36 }, face: { brow: 'sad', open: 0.35, lookY: 1 } };
const SITS = { j: { ...POSES.kneelPray.j, torso: 8, head: 17, armF: -26, foreF: -44, armB: -8, foreB: -58 }, hands: { F: 'open', B: 'open' }, face: SAD };
/** The party sitting on the ledge, and Angada among them. */
const SEATS = [[1, 930, -52, 0.76], [2, 840, -34, 0.8], [3, 965, 26, 0.78], [0, 560, -34, 0.78]];
const sitting = (fr, t, F, keys = 'sitTired', a = keys, seats = SEATS) => { party(fr, t, F, seats, keys); one(fr, t, F.A, 720, G + 22, 0.86, { ...TURNED, keys: a }); };

/** One long feather, drifting; burnt: how far the fire has eaten it. */
function plume(fr, x, y, s, a, color, burnt = 0) {
  at(fr.ctx, x, y, (c) => { c.rotate(a); c.scale(s, s); c.beginPath(); c.moveTo(0, -90); c.bezierCurveTo(30, -50, 26, 40, 4, 84); c.lineTo(0, 120); c.lineTo(-4, 84); c.bezierCurveTo(-26, 40, -24, -50, 0, -90); c.closePath(); const g = c.createLinearGradient(0, -90, 0, 100); g.addColorStop(0, burnt ? '#1a1012' : color); g.addColorStop(Math.min(0.95, 0.2 + burnt * 0.6), burnt ? '#3a1a14' : color); g.addColorStop(1, color); c.fillStyle = g; c.fill(); c.strokeStyle = '#1c120e'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.moveTo(0, -80); c.lineTo(0, 118); c.stroke(); });
  if (burnt) glowDisc(fr, fr.ctx, x + Math.sin(a) * 80 * s, y - Math.cos(a) * 80 * s, 60 * s, '#ff8a2a', 0.8);
}
/** Dust thrown up where something heavy comes down. q: seconds since. */
function dustUp(c, x, y, q) {
  if (q < 0 || q > 1.4) return; const r = prng(31), k = q / 1.4;
  for (let i = 0; i < 26; i++) { const a = Math.PI + r() * Math.PI, d = (90 + r() * 330) * (1 - (1 - k) ** 2.4), s = (24 + r() * 50) * (0.5 + k); c.beginPath(); c.arc(x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d * 0.42, s, 0, Math.PI * 2); c.fillStyle = rgba('#c8a07a', 0.42 * (1 - k)); c.fill(); }
}
const fiery = (o = {}) => ({ heat: 1, r: 400, sun: [540, 330], bank: null, ...o });

// ------------------------------------------------------------------ two brothers, and the wings between one and the sun
plate(0, { place: 'sky', shot: 'establish', focus: [540, 960], zoom: 1.05, move: 'push' }, sky((t) => ({ sun: [660, 430], r: 190 + 22 * t, heat: 0.2 + 0.12 * t, bank: 1500, rise: 0.035 * t }), (fr, t, F) => {
  rushing(fr, t, { fall: 0.6, alpha: 0.3 }); fly(fr, t, F.Jf, 330 + 12 * t, 1190 - 26 * t, 0.5, { rate: 1.7, power: 0.9, rot: 10, phase: 0.4 }); fly(fr, t, F.Sf, 650 - 6 * t, 900 - 26 * t, 0.62, { rate: 1.4, power: 0.85, rot: 6 });
}));
plate(['hook', 8], { place: 'sky', shot: 'medium', focus: [540, 960], zoom: 1.08 }, sky(fiery({ r: 300, sun: [620, 330] }), (fr, t, F, sh) => {
  const k = t - sh.t0; rushing(fr, t, { fall: -0.8 }); fly(fr, t, F.Jf, 540 + 10 * Math.sin(t * 5), 940 + 70 * k, 1.1, { limp: 0.8, nod: 22, rot: -9 + 7 * Math.sin(t * 3), face: { open: 0.4, brow: 'sad' } });
}), CUT);
plate(['hook', 11], { place: 'sky', shot: 'full', focus: [540, 960], zoom: 1.04, move: 'push' }, sky(fiery(), (fr, t, F) => shield(fr, t, F, F.event('wings-open'), F.event('wings-open') - 0.55)), CUT);
plate(['hook', 15], { place: 'sky', shot: 'close', focus: [560, 960], zoom: 1.12, move: 'panR' }, sky(fiery({ sun: [620, 260], r: 460 }), (fr, t, F, sh) => {
  const k = seg(t, sh.t0, sh.t1); embers(fr, t, { at: [760, 760], w: 700, h: 200, n: 70, dir: [30, -260] }); fly(fr, t, F.Sf, 330, 1130, 1.65, { power: 0.1, burn: 0.55 * k, face: { brow: 'sad' }, nod: 4 }); embers(fr, t, { at: [760, 900], w: 620, h: 120, n: 40, dir: [20, -300], seed: 9 });
}), CUT);
plate(['title', 0, -0.08], { place: 'sky', shot: 'wide', focus: [540, 960], zoom: 1.03, move: 'pull' }, sky({ heat: 0.95, r: 430, sun: [540, 790], bank: 1580 }, (fr, t, F, sh) => {
  const k = t - sh.t0; fly(fr, t, F.Sf, 540, 800, 0.62, { power: 0.12, dark: 0.72, burn: 0.5 }); plume(fr, 640 + 70 * Math.sin(k * 2.2), 960 + 150 * k, 0.9, 0.7 * Math.sin(k * 2.2 + 0.6), '#a8742e', 0.8); plume(fr, 420 + 50 * Math.sin(k * 2.6 + 2), 1030 + 110 * k, 0.6, 0.8 * Math.sin(k * 2.6), '#a8742e', 0.8);
}), CUT);

/** The shielding: the elder comes down over the younger and opens his wings at e, from edge to edge of the sun. */
function shield(fr, t, F, e, dive) {
  const k = seg(t, e - 0.45, e + 0.12), y = lerp(250, 740, seg(t, dive, e)); rushing(fr, t, { fall: 0.7 }); shadeUnder(fr, 540, y - 30, 430, 760, k);
  fly(fr, t, F.Jf, 540, 1150 + 16 * Math.sin(t * 1.6), 0.62, { limp: 0.8, nod: 24, rot: 4 * Math.sin(t * 1.3), face: { open: 0.3, brow: 'sad' }, dark: 0.32 * k });
  fly(fr, t, F.Sf, 540, y, 0.86, { power: 0.14, rate: 2, limp: 0.6 * (1 - k), face: { brow: 'stern' }, burn: 0.2 * k }); embers(fr, t, { at: [540, y - 60], w: 860, dir: [0, -250], amt: k, n: 60 });
}

// ------------------------------------------------------------------ the monkeys give up
plate(['fast', 0], { place: 'cliff', shot: 'establish', group: true, focus: [540, 960], zoom: 1.05, move: 'push' }, cliff({ cave: 0 }, (fr, t, F) => {
  const e = F.event('heads-fall'), keys = (k) => [[e - 0.5 + (k % 4) * 0.12, 'stand'], [e + 0.5 + (k % 4) * 0.12, DOWN]];
  party(fr, t, F, [[1, 230, -40, 0.78], [2, 395, 0, 0.8], [3, 790, -36, 0.78], [0, 930, 6, 0.8]], keys); one(fr, t, F.A, 590, G + 24, 0.88, { ...TURNED, keys: keys(4) });
}), FADE);
plate(['fast', 8], { place: 'cliff', shot: 'full', group: true, focus: [590, 1130], zoom: 1.14, move: 'panL' }, cliff({ cave: 0 }, (fr, t, F) => {
  const e = F.event('sit-down'), keys = (k) => [[e - 0.6 + (k % 4) * 0.13, DOWN], [e + 0.35 + (k % 4) * 0.13, 'sitTired']]; party(fr, t, F, [[1, 330, -40, 0.78], [2, 450, 4, 0.8], [3, 820, -36, 0.78], [0, 930, 6, 0.8]], keys); one(fr, t, F.A, 640, G + 24, 0.88, { ...TURNED, keys: keys(4) });
}));
plate(['fast', 17], { place: 'cliff', shot: 'medium', focus: [560, 1130], zoom: 1.3, move: 'push' }, cliff({ cave: 0 }, (fr, t, F, sh) => {
  one(fr, t, F.V[1], 905, 1640, 1.36, { ...TURNED, seed: 14, keys: 'sitTired' }); one(fr, t, F.A, 580, 1690, 1.5, { ...TURNED, keys: [[sh.t0 + 0.3, 'sitTired'], [sh.t0 + 1.5, LOW]] });
}));

// ------------------------------------------------------------------ out of the cave
plate(['cave', 0], { place: 'cliff', shot: 'full', focus: [470, 1040], zoom: 1.18, move: 'panR' }, cliff({ cave: 760 }, (fr, t, F) => {
  const e = F.event('drags-out'), k = seg(t, e - 1.5, e + 0.9), step = Math.sin(k * Math.PI * 5) * (k > 0 && k < 1 ? 1 : 0), x = lerp(265, 610, k);
  if (k < 0.6) { const c = fr.ctx, g = seg(t, F.word('cave', 2), F.word('cave', 4)) * (1 - k / 0.6); at(c, x + 74, 948, (d) => { d.beginPath(); d.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); d.fillStyle = rgba('#ffb040', g); d.fill(); }); glowDisc(fr, c, x + 74, 948, 60, '#ff9a30', 0.7 * g); }
  perch(fr, t, F, x, G + 10, 1.12, { lean: 5 * step, nod: 14 + 6 * step, dark: 0.96 * (1 - seg(k, 0.25, 0.85)), face: { brow: 'stern' } });
}));
plate(['cave', 9], { place: 'cliff', shot: 'close', focus: [520, 980], zoom: 1.14, move: 'rise' }, cliff({ cave: 0, sun: [1090, 900] }, (fr, t, F) => {
  const e = F.event('stubs-seen'), k = seg(t, e - 0.8, e) * (1 - 0.75 * seg(t, e + 0.25, e + 0.75)); perch(fr, t, F, 560, 1960, 1.95, { open: 0.75 * k + 0.12, shake: 0.5 * k, nod: 8 + 10 * (1 - k), face: SAD });
}, { lens: [] }), CUT);

// ------------------------------------------------------------------ he sees food
plate(['food', 0], { place: 'cliff', shot: 'wide', group: true, focus: [560, 1080], zoom: 1.12, move: 'panR' }, cliff({ cave: 330 }, (fr, t, F) => {
  const e = F.event('sees-food'), k = seg(t, e - 0.5, e + 0.1); sitting(fr, t, F, LOW, LOW, SEATS.slice(0, 3)); perch(fr, t, F, 290, G, 1.12, { nod: 16 - 26 * k, open: 0.3 * k * (1 - seg(t, e + 0.4, e + 0.9)), face: { brow: k > 0.5 ? 'lift' : 'calm' } });
}));
plate(['food', 6], { place: 'cliff', shot: 'close', focus: [540, 940], zoom: 1.12, move: 'push' }, cliff({ cave: 0, sun: [1090, 880] }, (fr, t, F, sh) => {
  const k = seg(t, F.word('food', 9) - 0.2, F.word('food', 9) + 0.3); perch(fr, t, F, 410, 2030, 2.5, { nod: 5 + 7 * k, beak: 0.45 * k * (0.5 + 0.5 * Math.sin((t - sh.t0) * 7)), face: { brow: 'lift', open: 0.75, look: 0.6 } });
}, { lens: [] }));
plate(['food', 12], { place: 'cliff', shot: 'full', group: true, focus: [560, 1130], zoom: 1.2, move: 'panL' }, cliff({ cave: 330 }, (fr, t, F) => {
  const e = F.event('steps-closer'), k = seg(t, e - 0.3, e + 0.9); sitting(fr, t, F, LOW, LOW, SEATS.slice(0, 3)); perch(fr, t, F, lerp(240, 370, k), G, 1.12, { nod: 14, lean: 5 * Math.sin(k * Math.PI * 4), face: { brow: 'lift', look: 0.6 } });
}));
plate(['food', 15], { place: 'cliff', shot: 'extreme', focus: [600, 900], zoom: 1.2, move: 'push' }, cliff({ cave: 0, sun: [1090, 880] }, (fr, t, F) => {
  const e = F.event('beak-snaps'), k = seg(t, e - 0.5, e - 0.12) * (1 - seg(t, e, e + 0.08)); perch(fr, t, F, 330, 2270, 3, { nod: 8 + 5 * k, beak: k, face: { brow: 'stern', look: 0.7, open: 0.85 } });
}, { lens: [] }));

// ------------------------------------------------------------------ a name
plate(['angada', 0], { place: 'cliff', shot: 'medium', focus: [560, 1090], zoom: 1.28, move: 'pull' }, cliff({ cave: 0 }, (fr, t, F) => {
  const e = F.event('he-says'); one(fr, t, F.V[2], 900, 1640, 1.36, { ...TURNED, seed: 21, keys: LOW }); one(fr, t, F.A, 580, 1690, 1.5, { ...TURNED, keys: [[e - 0.7, LOW], [e + 0.1, TELL]], speak: F.says('angada', 5, 6) });
}));
plate(['angada', 7], { place: 'sky', shot: 'medium', focus: [540, 960], zoom: 1.1, move: 'rise' }, sky({ heat: 0.12, sun: [600, 560], r: 240, bank: 1420 }, (fr, t, F, sh) => {
  haloRings(fr.ctx, 540, 860, 420, t, { alpha: 0.5 }); fly(fr, t, F.Jf, 540, 960 - 20 * (t - sh.t0), 0.95, { rate: 0.8, power: 0.6, face: { brow: 'calm' } });
}), FADE);
plate(['name', 0], { place: 'cliff', shot: 'close', focus: [540, 950], zoom: 1.1, move: 'push' }, cliff({ cave: 0, sun: [1090, 880] }, (fr, t, F) => {
  const e = F.event('shudder'), h = F.word('name', 1), k = seg(t, e - 0.15, e + 0.1) * (1 - 0.5 * seg(t, e + 0.7, e + 1.3)); perch(fr, t, F, 430, 1900, 2.1, { nod: 14 - 18 * seg(t, h, h + 0.4), shake: 1.6 * k, open: 0.12 + 0.35 * k, face: { brow: t > h + 0.2 ? 'lift' : 'calm', open: t > h ? 1.25 : 0.8 }, beak: 0.3 * k });
}, { lens: [] }), CUT);
plate(['name', 9], { place: 'cliff', shot: 'wide', group: true, focus: [560, 1060], zoom: 1.08, move: 'pull' }, cliff({ cave: 330 }, (fr, t, F) => {
  const e = F.event('cries-out'), k = seg(t, e - 0.35, e + 0.1), keys = (i) => [[e - 0.05 + (i % 3) * 0.08, 'sitTired'], [e + 0.6 + (i % 3) * 0.08, START]]; sitting(fr, t, F, keys, keys(0), SEATS.slice(0, 3)); perch(fr, t, F, 330, G, 1.14, { nod: -10 * k, lean: 7 * k, open: 0.85 * k, shake: 0.6, beak: F.cry('name', 9, 17)(t), face: { brow: 'sad', open: 1.2 } });
}));
plate(['name', 18], { place: 'cliff', shot: 'extreme', focus: [560, 900], zoom: 1.16, move: 'push' }, cliff({ cave: 0, sun: [1090, 880] }, (fr, t, F) => perch(fr, t, F, 330, 2100, 2.7, { nod: 6, shake: 0.5, beak: 0.7 * F.cry('name', 18, 21)(t), face: { brow: 'sad', open: 1 } }), { lens: [] }));
plate(['slain', 0], { place: 'cliff', shot: 'medium', group: true, focus: [580, 1080], zoom: 1.2, move: 'drift' }, cliff({ cave: 0 }, (fr, t, F) => {
  const e = F.word('slain', 3); one(fr, t, F.V[1], 905, 1700, 1.3, { ...TURNED, seed: 14, keys: [[e - 0.3, 'stand'], [e + 0.5, DOWN]] }); one(fr, t, F.A, 560, 1740, 1.42, { ...TURNED, keys: [[e - 0.4, 'stand'], [e + 0.4, DOWN]], speak: F.says('slain', 3, 4) });
}));
plate(['slain', 4], { place: 'forest', shot: 'wide', focus: [540, 1130], zoom: 1.2, move: 'push' }, wood({ warm: [540, 1500] }, (fr, t, F, sh) => {
  const k = t - sh.t0; fallen(fr, t, F.J, 450, 1440, { scale: 1.35, wings: 0.45 });
  for (let i = 0; i < 5; i++) plume(fr, 250 + i * 150 + 50 * Math.sin(k * 1.8 + i), 560 + ((i * 190) % 520) + 120 * k, 0.5 + (i % 3) * 0.1, 0.9 * Math.sin(k * 1.8 + i * 1.7), '#5f7c9c');
}), FADE);
plate(['slain', 10], { place: 'cliff', shot: 'medium', focus: [540, 1000], zoom: 1.12, move: 'pull' }, cliff({ cave: 0, sun: [1090, 900] }, (fr, t, F, sh) => {
  const k = seg(t, F.word('slain', 15) - 0.2, F.word('slain', 15) + 0.5), d = seg(t, F.word('slain', 16) - 0.1, sh.t1); perch(fr, t, F, 470, 1640, 1.75, { nod: 10 - 14 * k + 26 * d, face: { brow: 'sad', open: 1 - 0.6 * d } });
}), FADE);

// ------------------------------------------------------------------ the race to the sun
plate(['race', 0], { place: 'sky', shot: 'wide', group: true, focus: [540, 960], zoom: 1.07, move: 'rise', time: true }, sky((t, F, sh) => ({ sun: [760, 330], r: 120, heat: 0, bank: 1540, earth: 1240, rise: 0.02 * (t - sh.t0) }), (fr, t, F, sh) => {
  const k = t - sh.t0; fly(fr, t, F.Jf, 330 + 24 * k, 1130 - 30 * k, 0.56, { rate: 1.5, power: 0.8, phase: 0.3, rot: 9, face: { brow: 'lift' } }); fly(fr, t, F.Sf, 640 + 10 * k, 850 - 18 * k, 0.66, { rate: 1.25, power: 0.75, rot: 7, face: { brow: 'lift' } });
}), DIP);
plate(['race', 8], { place: 'sky', shot: 'medium', group: true, focus: [540, 940], zoom: 1.06, move: 'panR' }, sky((t, F, sh) => ({ sun: [720, 330], r: 190, heat: 0.15, bank: 1620, rise: 0.12 * (t - sh.t0) }), (fr, t, F) => {
  const e = F.event('past-him'), k = seg(t, e - 0.7, e + 1.1); rushing(fr, t, { fall: 1, alpha: 0.45, n: 22 }); fly(fr, t, F.Sf, 690, 1010, 0.68, { rate: 1.7, power: 0.9, rot: 6, face: { brow: 'stern' } }); fly(fr, t, F.Jf, lerp(270, 350, k), lerp(1290, 640, k), 0.6, { rate: 2.1, power: 1, phase: 0.4, rot: 12, face: { brow: 'lift' } });
}));
plate(['height', 0], { place: 'sky', shot: 'establish', group: true, focus: [540, 960], zoom: 1.03, move: 'pull' }, sky((t, F, sh) => { const k = seg(t, F.word('height', 2), F.event('sun-fills') + 0.3); return { sun: [560, lerp(420, 480, k)], r: lerp(170, 620, k), heat: 0.15 + 0.8 * k, bank: null, earth: lerp(1500, 1640, seg(t, sh.t0, sh.t1)) }; }, (fr, t, F, sh) => {
  const k = seg(t, sh.t0, sh.t1); rushing(fr, t, { fall: 0.8, alpha: 0.35 }); fly(fr, t, F.Sf, 720, lerp(1250, 1090, k), lerp(0.46, 0.36, k), { rate: 1.6, power: 0.85, rot: 5 }); fly(fr, t, F.Jf, 370, lerp(1180, 910, k), lerp(0.4, 0.3, k), { rate: 1.9, power: 0.9, phase: 0.4, rot: 4 });
}));
plate(['fall', 0], { place: 'sky', shot: 'full', group: true, focus: [540, 960], zoom: 1.08, move: 'drift' }, sky(fiery({ r: 560, sun: [540, 250] }), (fr, t, F) => {
  const e = F.event('dizzy'), k = seg(t, e - 0.4, e + 0.5), s = Math.sin(t * 3.1); rushing(fr, t, { fall: 0.3, alpha: 0.25 }); embers(fr, t, { at: [540, 1000], w: 1000, h: 500, n: 40, dir: [0, -120] });
  fly(fr, t, F.Sf, 640 + 26 * s * k, 840, 0.72, { rate: 1.1, power: 0.6 - 0.35 * k, rot: 11 * s * k, nod: 16 * k * s, face: { open: 1 - 0.5 * k, brow: 'sad' } }); fly(fr, t, F.Jf, 400 - 34 * s * k, 1200, 0.64, { rate: 0.9, power: 0.5 - 0.3 * k, limp: 0.25 * k, rot: -15 * s * k, nod: 20 * k, face: { open: 1 - 0.65 * k, brow: 'sad' } });
}));
plate(['fall', 7], { place: 'sky', shot: 'close', focus: [560, 940], zoom: 1.1, move: 'push' }, sky(fiery({ r: 420, sun: [760, 230] }), (fr, t, F, sh) => {
  const k = seg(t, sh.t0 + 0.3, sh.t1); fly(fr, t, F.Jf, 500, 1250, 1.75, { rate: 0.6, power: 0.3 * (1 - k), limp: 0.5 * k, rot: -10 * k, nod: 28 * k, face: { open: 0.8 - 0.75 * k, brow: 'sad' } }); embers(fr, t, { at: [540, 900], w: 1000, h: 700, n: 34, dir: [10, -160] });
}));
plate(['fall', 12], { place: 'sky', shot: 'wide', group: true, focus: [540, 960], zoom: 1.05, move: 'sink' }, sky(fiery({ r: 330, sun: [600, 260] }), (fr, t, F, sh) => {
  const e = F.event('drops'), k = Math.max(0, inv(e - 0.35, sh.t1 + 0.5, t)) ** 1.7; rushing(fr, t, { fall: -0.9 }); fly(fr, t, F.Sf, 700, 700, 0.56, { power: 0.3, nod: 30, face: { open: 1.2, brow: 'sad' } }); fly(fr, t, F.Jf, 390 - 30 * k, 960 + 640 * k, 0.6 - 0.2 * k, { limp: 0.4 + 0.6 * k, rot: -34 * k, nod: 24, face: { open: 0.1, brow: 'sad' } });
}));

// ------------------------------------------------------------------ the wings between his brother and the sun
plate(['shield', 0], { place: 'sky', shot: 'medium', focus: [540, 940], zoom: 1.06, move: 'push' }, sky(fiery({ r: 360, sun: [540, 300] }), (fr, t, F, sh) => {
  const k = seg(t, F.event('dives') - 0.35, sh.t1 + 0.1); rushing(fr, t, { fall: -1.3, n: 30, alpha: 0.6 }); fly(fr, t, F.Sf, 540, lerp(560, 960, k), lerp(0.62, 1.2, k), { power: 0.1, limp: lerp(0.15, 1, seg(t, F.event('dives') - 0.35, F.event('dives') + 0.1)), nod: 24, face: { brow: 'stern' } });
}), CUT);
plate(['shield', 4], { place: 'sky', shot: 'full', focus: [540, 960], zoom: 1.04, move: 'pull' }, sky(fiery(), (fr, t, F, sh) => shield(fr, t, F, F.event('spreads'), sh.t0 - 0.2)));
plate(['shield', 9], { place: 'sky', shot: 'close', focus: [540, 960], zoom: 1.08, move: 'push' }, sky(fiery({ r: 330, sun: [540, 260] }), (fr, t, F, sh) => {
  const k = seg(t, F.word('shield', 13) - 0.7, F.word('shield', 13) + 0.1); shadeUnder(fr, 540, 440, 520, 1500, k); fly(fr, t, F.Sf, 540, lerp(400, 480, k), 0.86, { power: 0.12, rate: 2, limp: 0.35 * (1 - k), burn: 0.3, face: { brow: 'stern' } }); embers(fr, t, { at: [540, 420], w: 860, dir: [0, -220], n: 40 });
  fly(fr, t, F.Jf, 540, 1340, 1.6, { limp: 0.65, nod: 18, rot: 3 * Math.sin(t * 1.7), face: { open: lerp(0.15, 0.75, k), brow: 'sad' }, dark: 0.32 * k }); rushing(fr, t, { fall: 0.5, alpha: 0.3 }); void sh;
}));
plate(['burnt', 0], { place: 'sky', shot: 'close', focus: [540, 960], zoom: 1.08, move: 'panR' }, sky(fiery({ r: 520, sun: [540, 200] }), (fr, t, F, sh) => {
  const e = F.event('scorch'), k = seg(t, sh.t0, e + 0.7), s = Math.sin(t * 41) * 3 * seg(t, e - 0.2, e + 0.1); embers(fr, t, { at: [540, 960], w: 1100, h: 200, n: 90, dir: [0, -420] }); fly(fr, t, F.Sf, 540 + s, 1080, 1.5, { power: 0.16, rate: 2.2, burn: 0.3 + 0.7 * k, nod: -8 * k, beak: 0.9 * seg(t, e - 0.2, e + 0.2), face: { brow: 'sad', open: 1 - 0.6 * k } });
  embers(fr, t, { at: [230, 1000], w: 420, h: 110, n: 46, dir: [-10, -340], seed: 12 }); embers(fr, t, { at: [850, 1000], w: 420, h: 110, n: 46, dir: [10, -340], seed: 15 });
}));
plate(['burnt', 6], { place: 'sky', shot: 'establish', focus: [540, 960], zoom: 1.05, move: 'sink' }, sky((t, F, sh) => ({ heat: 0.55, r: 170, sun: [760, 300], bank: 1560, earth: 1330, rise: -0.05 * (t - sh.t0) }), (fr, t, F, sh) => {
  const k = seg(t, sh.t0 - 0.4, sh.t1 + 0.4); rushing(fr, t, { fall: -0.9 }); fly(fr, t, F.Jf, lerp(640, 250, k), lerp(480, 1290, k), lerp(0.62, 0.26, k), { limp: 0.9, rot: lerp(0, -60, k), nod: 26, face: { open: 0.1 } });
}));
plate(['burnt', 10], { place: 'sky', shot: 'medium', focus: [540, 960], zoom: 1.08, move: 'drift' }, sky((t, F, sh) => ({ heat: 0.4, r: 150, sun: [730, 260], bank: 1700, rise: -0.16 * (t - sh.t0) }), (fr, t, F, sh) => {
  const k = seg(t, sh.t0, sh.t1); rushing(fr, t, { fall: -1.2, n: 24, alpha: 0.5 }); fly(fr, t, F.Sf, 540, lerp(800, 1000, k), 1, { limp: 0.95, burn: 1, rot: lerp(6, 28, k), nod: 26 * k, face: { open: 0.5 - 0.45 * k, brow: 'sad' } }); embers(fr, t, { at: [540, 860], w: 640, h: 160, n: 34, dir: [0, -520] });
}));
/** One of them down on his breast where he fell: neck along the ground, legs behind. up: how far he has raised his head; wings: how far they lie open. */
const fallen = (fr, t, rig, x, y, { up = 0, scale = 1.2, wings = 0.3, ...o } = {}) => creature(fr, rig, { t, open: wings, lift: 0.8 + 0.03 * Math.sin(t * 1.5), bend: 20, j: { neck: 214 - 62 * up + drift(5, t, 0.3) * 2, head: -232 - 6 * up, uB: 52, uF: 40, lB: 20, lF: 26, tail: 0 }, face: { open: 0.06 + 0.75 * up, brow: 'sad' }, ...o }, { x, ground: y, scale, rot: 58 });
plate(['burnt', 14], { place: 'peak', shot: 'wide', focus: [540, 1060], zoom: 1.1, move: 'sink' }, cliff({ cave: 0, gold: 0.35, sun: [1090, 700] }, (fr, t, F) => {
  const e = F.event('strikes-rock'), k = Math.min(1, Math.max(0, inv(e - 1.05, e, t))) ** 1.5, bump = t > e ? 16 * Math.exp(-(t - e) * 6) * Math.abs(Math.sin((t - e) * 13)) : 0; if (t >= e) fallen(fr, t, F.S, 480, G + 20 - bump, { burn: 1 }); else if (k > 0) fly(fr, t, F.Sf, lerp(760, 520, k), lerp(-260, 1290, k), 1.05, { limp: 1, burn: 1, rot: lerp(24, 96, k), nod: 20, face: { open: 0.06 } }); dustUp(fr.ctx, 520, 1470, t - e);
}), FADE);

// ------------------------------------------------------------------ a promise
plate(['promise', 0], { place: 'peak', shot: 'full', group: true, focus: [560, 1120], zoom: 1.2, move: 'push' }, cliff({ cave: 0, gold: 0.35, sun: [1090, 700] }, (fr, t, F) => {
  const e = F.event('seer-speaks'); fallen(fr, t, F.S, 350, G + 20, { burn: 1, up: seg(t, e - 0.1, e + 1) }); one(fr, t, F.R, 860, G + 26, 1, { ...TURNED, keys: [[e - 0.4, 'stand'], [e + 0.4, 'bless']], speak: F.says('promise', 6, 12) });
}));
plate(['promise', 13], { place: 'peak', shot: 'medium', focus: [540, 1040], zoom: 1.12, move: 'rise' }, cliff((t, F) => ({ cave: 0, gold: 0.35 + 0.25 * seg(t, F.event('will-return') - 0.6, F.event('will-return') + 0.4), sun: [1090, 760] }), (fr, t, F) => {
  const e = F.event('will-return'), k = seg(t, e - 0.8, e); perch(fr, t, F, 440, 1740, 1.55, { nod: 18 - 26 * k, open: 0.12 + 0.3 * k, face: { brow: 'lift', open: 0.6 + 0.5 * k } }); for (let i = 0; i < 3; i++) { const q = seg(t, e - 0.5 + i * 0.2, e + 0.6 + i * 0.2) * 0.8; fr.ctx.save(); fr.ctx.globalAlpha = q; plume(fr, 790 + i * 70, 640 + i * 90 + 26 * Math.sin(t * 1.4 + i), 0.7, 0.4 * Math.sin(t * 1.2 + i * 2), '#c8381f'); fr.ctx.restore(); }
}, { lens: [] }));

// ------------------------------------------------------------------ a hundred yojanas
plate(['sight', 0], { place: 'cliff', shot: 'wide', focus: [540, 1040], zoom: 1.1, move: 'panR' }, cliff({ cave: 0, gold: 0.12, sun: [1090, 860] }, (fr, t, F) => {
  const e = F.event('looks-out'), k = seg(t, e - 0.9, e); perch(fr, t, F, 370, G, 1.25, { nod: 16 - 24 * k, lean: 4 * k, face: { brow: 'stern', open: 0.8 + 0.3 * k, look: 0.8 * k } });
}), FADE);
plate(['sight', 6], { place: 'cliff', shot: 'extreme', focus: [600, 900], zoom: 1.25, move: 'push' }, cliff({ cave: 0, gold: 0.15, sun: [1090, 860] }, (fr, t, F) => perch(fr, t, F, 310, 2620, 3.6, { nod: 2, face: { brow: 'stern', look: 0.8, open: 1.1 } }), { lens: [] }));
plate(['sight', 10], { place: 'isle', shot: 'establish', focus: [540, 960], zoom: 1.04, move: 'push' }, isle((t, F, sh) => ({ at: [540, 1080], s: 0.24 }), (fr, t, F, sh) => { rushing(fr, t, { fall: 0.25, n: 10, alpha: 0.25 }); void sh; }), CUT);
plate(['lanka', 0], { place: 'cliff', shot: 'full', group: true, focus: [540, 1070], zoom: 1.08, move: 'panR' }, cliff({ cave: 0, gold: 0.15, sun: [1090, 860] }, (fr, t, F) => {
  const e = F.word('lanka', 2); for (const [k, x, dy, s] of [[1, 930, -40, 0.82], [2, 850, 0, 0.84]]) one(fr, t, F.V[k], x, G + dy, s, { seed: 31 + k, keys: [[e - 0.2, 'stand'], [e + 0.6, 'lookUp']] });
  one(fr, t, F.A, 700, G + 24, 0.9, { seed: 6, keys: [[e - 0.3, 'stand'], [e + 0.5, 'lookUp']] }); const k = seg(t, e - 0.5, e + 0.1); perch(fr, t, F, 340, G, 1.16, { nod: -6, open: 0.7 * k, lean: 5 * k, beak: F.cry('lanka', 2, 5)(t), face: { brow: 'stern', look: 0.7 } });
}), CUT);
plate(['lanka', 6], { place: 'isle', shot: 'wide', focus: [540, 900], zoom: 1.08, move: 'push' }, isle({ at: [540, 1200], s: 0.84 }), CUT);
plate(['lanka', 10], { place: 'grove', shot: 'full', focus: [540, 1130], zoom: 1.16, move: 'pull' }, grove({}, (fr, t, F) => { one(fr, t, F.Si, 560, G + 20, 1.12, { seed: 9, keys: SITS, face: SAD }); blossoms(fr, t); }), FADE);
plate(['lanka', 14, -0.25], { place: 'grove', shot: 'close', focus: [560, 1010], zoom: 1.16, move: 'push' }, grove({}, (fr, t, F, sh) => { one(fr, t, F.Si, 520, 2330, 2.3, { seed: 9, keys: [[sh.t0 - 0.2, 'stand'], [sh.t0 + 0.7, DOWN]], face: SAD }); blossoms(fr, t); }));
function blossoms(fr, t) { const c = fr.ctx, r = prng(17); for (let i = 0; i < 18; i++) { const u = (r() + t * (0.07 + r() * 0.05)) % 1, x = 60 + r() * 960 + 40 * Math.sin(t * 1.3 + i), y = 300 + u * 1250; c.save(); c.translate(x, y); c.rotate(t * (0.6 + r()) + i); c.beginPath(); c.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2); c.fillStyle = i % 3 ? '#e8602a' : '#ffc04a'; c.fill(); c.restore(); } }

// ------------------------------------------------------------------ the wings come back
const dawn = (F, t) => 0.15 + 0.85 * seg(t, F.event('feathers') - 0.7, F.event('feathers') + 0.7);
plate(['regrow', 0], { place: 'cliff', shot: 'medium', group: true, focus: [560, 1010], zoom: 1.12, move: 'drift' }, cliff((t, F) => ({ cave: 0, gold: 0.15 + 0.2 * seg(t, F.event('monkeys-rise'), F.event('monkeys-rise') + 1.2), sun: [1090, 860] }), (fr, t, F) => {
  const e = F.event('monkeys-rise'), keys = (d) => [[e - 0.5 + d, 'sitTired'], [e + 0.4 + d, 'lookUp']]; one(fr, t, F.V[1], 930, 1700, 1.3, { ...TURNED, seed: 8, keys: keys(0.25) }); one(fr, t, F.V[2], 470, 1690, 1.32, { ...TURNED, seed: 15, keys: keys(0.12) }); one(fr, t, F.A, 710, 1750, 1.42, { ...TURNED, keys: keys(0) });
  const k = seg(t, e - 0.2, e + 1); glowDisc(fr, fr.ctx, 60, 900, 620, '#ff6a30', 0.5 * k); void F;
}), FADE);
plate(['regrow', 9], { place: 'cliff', shot: 'close', focus: [560, 960], zoom: 1.1, move: 'pull' }, cliff((t, F) => ({ cave: 0, gold: dawn(F, t), sun: [1090, 860] }), (fr, t, F) => {
  const e = F.event('feathers'), k = seg(t, e - 0.55, e + 0.75); glowDisc(fr, fr.ctx, 420, 760, 620, '#ff7a3a', 0.4 * Math.sin(Math.PI * k)); perch(fr, t, F, 640, 2010, 2, { grow: k, open: 0.5 + 0.5 * seg(t, e - 0.8, e + 0.5), nod: 10 - 16 * k, shake: 0.5 * Math.sin(Math.PI * k), face: { brow: 'lift', open: 1.1 } });
}, { lens: [] }));
plate(['pledge', 0], { place: 'cliff', shot: 'full', group: true, focus: [540, 1040], zoom: 1.06, move: 'panL' }, cliff({ cave: 260, gold: 1 }, (fr, t, F) => {
  const flap = 0.5 + 0.5 * Math.sin((t - 113) * 4.4), keys = [[F.word('pledge', 2), 'lookUp'], [F.word('pledge', 3) + 0.4, 'namaste']]; party(fr, t, F, [[1, 1010, -40, 0.84], [2, 900, 0, 0.84]], keys); one(fr, t, F.A, 755, G + 24, 0.9, { ...TURNED, keys }); perch(fr, t, F, 390, G, 1.12, { grow: 1, open: 0.86 + 0.14 * flap, nod: 2, beak: F.cry('pledge', 2, 5)(t), face: { brow: 'lift' } });
}), CUT);
plate(['pledge', 6], { place: 'cliff', shot: 'establish', group: true, focus: [540, 960], zoom: 1.04, move: 'rise' }, cliff({ cave: 0, gold: 1 }, (fr, t, F, sh) => {
  const e = F.event('takes-off'), k = seg(t, e - 0.5, sh.t1 + 0.1); // he goes up over the sea, behind them, so no wing crosses a face
  fly(fr, t, F.Sf, lerp(330, 560, k), lerp(900, 520, k), lerp(0.86, 0.7, k), { rate: 1.5, power: 0.95, burn: 1, grow: 1, rot: 6, face: { brow: 'lift' } });
  party(fr, t, F, [[1, 320, -40, 0.78], [2, 450, 0, 0.8], [3, 900, -20, 0.78]], [[e - 0.3, 'namaste'], [e + 0.5, 'blessHigh']]); one(fr, t, F.A, 680, G + 24, 0.88, { ...TURNED, keys: [[e - 0.3, 'namaste'], [e + 0.5, 'blessHigh']] });
}));

// ------------------------------------------------------------------ and truly: a shield, near the sun
plate(['truly', 0], { place: 'sky', shot: 'wide', focus: [540, 960], zoom: 1.06, move: 'rise' }, sky((t, F, sh) => ({ heat: 0.05, sun: [700, 420], r: 150, bank: 1480, rise: 0.05 * (t - sh.t0) }), (fr, t, F, sh) => fly(fr, t, F.Sf, 470, 1010 - 30 * (t - sh.t0), 0.8, { rate: 1, power: 0.7, burn: 1, grow: 1, nod: -14, rot: 4, face: { brow: 'lift', open: 1.2, lookY: -0.6 } })), FADE);
plate(['truly', 3], { place: 'space', shot: 'establish', focus: [540, 960], zoom: 1.04, move: 'push' }, space({}, (fr, t, F, sh) => {
  const k = seg(t, sh.t0 - 0.5, F.word('truly', 9)); solarWind(fr, t, { at: [540, lerp(1500, 1010, k)], w: 200 }); at(fr.ctx, lerp(300, 540, k), lerp(1560, 1010, k), (c) => { c.rotate(lerp(0.5, 0.05, k)); solarProbe(fr, c, lerp(0.4, 0.66, k), t, { hot: 0.3 + 0.3 * k }); });
}), FADE);
plate(['truly', 11], { place: 'space', shot: 'wide', focus: [540, 960], zoom: 1.08, move: 'pull' }, space({ sun: [540, -60], r: 700 }, (fr, t, F) => {
  const k = seg(t, F.event('shield-meets') - 0.3, F.event('shield-meets') + 0.8); solarWind(fr, t, { at: [540, 880], w: 360, n: 130 }); at(fr.ctx, 540, 880 + 10 * Math.sin(t), (c) => { c.rotate(0.03 * Math.sin(t * 0.8)); solarProbe(fr, c, 0.98, t, { hot: 0.5 + 0.3 * k, cool: 0.2 * k }); });
}));
plate(['heat', 0], { place: 'space', shot: 'close', focus: [540, 900], zoom: 1.12, move: 'push' }, space({ sun: [540, -260], r: 780 }, (fr, t, F) => {
  const k = seg(t, F.word('heat', 1) - 0.15, F.word('heat', 1) + 0.35), g = seg(t, F.word('heat', 1), F.event('glows') + 0.3); solarWind(fr, t, { at: [540, 1010], w: 640, n: 150 }); at(fr.ctx, 540, 1010, (c) => solarProbe(fr, c, 1.75, t, { hot: 0.6 + 0.4 * g })); glowText(fr, fr.ctx, '1300°C+', 540, 790, 120, { alpha: k, color: '#fff0c0' });
}), CUT);
plate(['heat', 8], { place: 'space', shot: 'medium', focus: [540, 960], zoom: 1.1, move: 'sink' }, space({ sun: [540, -420], r: 780 }, (fr, t, F) => {
  const k = seg(t, F.word('heat', 12) - 0.4, F.word('heat', 12) + 0.4), n = seg(t, F.word('heat', 14) - 0.15, F.word('heat', 14) + 0.35); solarWind(fr, t, { at: [540, 520], w: 640, n: 130 }); at(fr.ctx, 540, 520, (c) => solarProbe(fr, c, 1.7, t, { hot: 0.9, cool: k })); glowText(fr, fr.ctx, '30°C', 800, 1190, 110, { alpha: n, color: '#bdf0ff' });
}));

// ------------------------------------------------------------------ what comes back
plate(['moral', 0], { place: 'cliff', shot: 'full', group: true, focus: [540, 1000], zoom: 1.05, move: 'push' }, cliff({ cave: 0, gold: 1, sun: [1090, 760] }, (fr, t, F) => {
  const e = F.event('last-spread'), k = seg(t, e - 0.8, e + 0.1); fly(fr, t, F.Sf, 540, 850, 0.9, { power: 0.12, rate: 1.4, limp: 0.55 * (1 - k), burn: 1, grow: 1, face: { brow: 'calm' } }); party(fr, t, F, [[1, 250, -30, 0.7], [2, 395, 6, 0.72], [3, 830, -20, 0.7]], 'lookUp'); one(fr, t, F.A, 640, G + 30, 0.78, { ...TURNED, keys: 'lookUp' });
}), FADE);
plate(['moral', 8], { place: 'sky', shot: 'wide', focus: [540, 960], zoom: 1.06, move: 'pull' }, sky((t, F, sh) => ({ heat: 0.12, sun: [540, 640], r: 260, bank: 1440, rise: 0.03 * (t - sh.t0) }), (fr, t, F, sh) => { haloRings(fr.ctx, 540, 640, 330, t, { alpha: 0.4 }); fly(fr, t, F.Sf, 540, 1010 - 40 * (t - sh.t0), 0.9, { rate: 0.9, power: 0.75, burn: 1, grow: 1, face: { brow: 'calm' } }); }), FADE);

// ------------------------------------------------------------------ the curtain call
function curtainCall(fr, t, F, sh, close) {
  const c = fr.ctx; frame(fr, sh, t);
  c.fillStyle = gradient(c, 0, 0, 0, H, [[0, '#2a5a80'], [0.4, '#7a94a0'], [0.62, '#e8b878'], [1, '#4a2418']]); c.fillRect(-200, -200, W + 400, H + 400); at(c, 540, 610, (d) => blazingSun(fr, d, 170, t, { fierce: 0.2, glow: 0.7 }));
  garland(c, t, { y: 150, sag: 50, swags: 4, seed: 9 }); boards(c, 1090, { color: '#4a2a14' }); fr.lit = null; for (let k = 0; k < 9; k++) diya(fr, c, 70 + k * 117, 1520, 34, t, 90 + k);
  fr.lit = { at: [540, 610], rim: '#ffe6b0', shade: [30, 20, 40], warm: 0.2 };
  creature(fr, F.S, { t, burn: 1, grow: 1, open: 0, j: { neck: 202 + 3 * Math.sin(t * 1.4), head: -200 }, face: {} }, { x: 420, ground: 1090, scale: 0.74 }); creature(fr, F.J, { t, j: { neck: 200 + 3 * Math.sin(t * 1.2 + 1), head: -200 }, face: {} }, { x: 690, ground: 1090, scale: 0.64, flip: true });
  [[F.V[1], 130, false], [F.A, 240, false], [F.Si, 850, true], [F.R, 965, true]].forEach(([rig, x, flip], i) => puppet(fr, rig, 'namaste', t, x, 1090, 0.58, { seed: 80 + i, flip, hold: { F: null, B: null } }));
  c.setTransform(1, 0, 0, 1, 0, 0); sideDrapes(fr, c, t, { open: 0.86 }); pelmet(c, { mono: null }); if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', zoom: 1.02, move: 'pull', amount: 0.3 }, (fr, t, F, sh) => curtainCall(fr, t, F, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', zoom: 1.08, move: 'push', amount: 0.3 }, (fr, t, F, sh) => curtainCall(fr, t, F, sh, smooth(inv(F.event('curtain-moves'), F.event('curtain-moves') + 1.7, t))));

// ------------------------------------------------------------------ the film
export default film({
  seed: 20261211,
  plates,
  cast: (F) => {
    /** A mouth that says words i to j of a line; a beak that does. */
    const says = (line, i, j, o) => lips(Array.from({ length: j - i + 1 }, (_, k) => { const a = F.word(line, i + k); let b = a + 0.4; try { b = F.word(line, i + k + 1); } catch { /* the last word */ } return { start: a, end: Math.min(b, a + 0.6) }; }), o);
    return { ...rigs(), says, cry: (line, i, j) => says(line, i, j, { rate: 5, amt: 0.7 }) };
  },
});
