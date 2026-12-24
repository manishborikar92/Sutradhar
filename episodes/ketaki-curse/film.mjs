// The Ketaki's lie: two gods quarrel over who is the lord, a column of fire with no end rises between
// them, and the one who cannot find its top takes a falling flower for his witness. Brahma stands on the
// left, Vishnu on the right and the column between them, all through the film; once it stands, it is the
// only light. Shots start on the words that name them; what is done happens at the timeline's events,
// where the sound happens too.
import { W, H } from '../../theatre/core/frame.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { clamp, inv, lerp, smooth, prng, TAU } from '../../theatre/core/math.mjs';
import { player, put, poseOf, seg, between, drawHeld, PALM } from '../../theatre/actions/common.mjs';
import { shoot, bowTo, offer, menace } from '../../theatre/actions/index.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { puppet } from '../../theatre/stage/puppet.mjs';
import { drawLit } from '../../theatre/stage/light.mjs';
import { lips } from '../../theatre/stage/actor.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { garland } from '../../theatre/stage/plate.mjs';
import { reach } from '../../theatre/rig/reach.mjs';
import { boards } from '../../theatre/sets/common.mjs';
import { underEarth, rubble, clods, highSky, nearClouds } from '../../theatre/sets/pillar.mjs';
import { stoneLinga, chandova, petalFall, bloom, bunting, dew } from '../../theatre/props/worship.mjs';
import { pashupata } from '../../theatre/props/offerings.mjs';
import { haloRings } from '../../theatre/props/atmosphere.mjs';
import { pothi } from '../../theatre/props/celestial.mjs';
import { diya } from '../../theatre/props/lamps.mjs';
import { fireColumn } from '../../theatre/props/column.mjs';
import { glowDisc, gradient } from '../../theatre/props/sky.mjs';
import { rigs, at, one, shore, court, flower, inHand, withFlower, swanAt, boarAt, within, BARE, TURNED, X, G, J, S, BX, VX } from './scenes.mjs';

const { plates, plate } = chain();
const CUT = { kind: 'cut', dur: 0 }, FADE = { kind: 'dissolve', dur: 0.5 };
/** Both of them seen, with the place between them. */
const both = { focus: [540, 1000], zoom: 1.12, shot: 'wide', group: true };
/** A big single shot of one of them; the column stands to the side they face. */
const BIG = [1700, 1.35], RIGHT = { x: 985, w: 250 }, LEFT = { x: 95, w: 250 };
const RAISED = { j: { armF: -138, foreF: -30, handF: 150, armB: 20, foreB: -12, torso: -6, head: -2, thighF: -12, thighB: 11 }, hands: { F: 'fist' }, face: { brow: 'stern' } };
const CLAIM = { j: { armF: 16, foreF: 122, armB: 14, foreB: -10, torso: -5, head: -5, thighB: 7, thighF: -7 }, face: { brow: 'stern' } }; // a hand on his own chest
const SHRINK = { j: { armF: 14, foreF: -100, armB: 30, foreB: -20, torso: -13, head: -12, thighB: 12, thighF: -10, shinB: 10 }, face: { brow: 'sad', open: 1, look: 1, lookY: -0.7 } };
const FALLEN = { j: { thighF: -90, shinF: 96, thighB: 24, shinB: 100, footB: -70, torso: 46, head: 26, armB: -30, foreB: -18, armF: -58, foreF: -10 }, face: { brow: 'sad', open: 0.35, lookY: 0.8 } };
const REFUSE = { j: { armB: 10, foreB: -8, armF: -72, foreF: -58, head: 3, torso: 2, thighB: 5, thighF: -5 }, face: { brow: 'stern', lookY: 0.4 } };
const TENDER = { brow: 'calm', open: 0.75, lookY: 0.7 };

/** Something let go of: it falls from where the hand was, turns, and lies on the ground. */
function dropped(fr, kind, from, ground, u, q, { flip = false, turn = 1.5 } = {}) {
  const fall = Math.sqrt((2 * (ground - from[1])) / (3000 * u)), k = clamp(q / fall), hop = q > fall ? Math.max(0, Math.sin(clamp((q - fall) / 0.22) * Math.PI)) * 16 * u : 0;
  drawHeld(fr.ctx, kind, [from[0], lerp(from[1], ground, k * k) - hop], u, { a: turn * smooth(k), flip });
}

// ------------------------------------------------------------------ today: flowers, and the one left aside
const LINGA = [700, 1600, 600];
const linga = (fr, t, n, o = {}) => at(fr.ctx, LINGA[0], LINGA[1], (d) => stoneLinga(fr, d, LINGA[2], t, { offered: n, ...o }));
plate(0, { place: 'courtyard', focus: [560, 1240], zoom: 1.34, shot: 'full', move: 'push' }, court({}, (fr, t, F) => {
  linga(fr, t, 6 + Math.floor(t * 3) + (t > F.event('flower-laid') ? 1 : 0)); petalFall(fr.ctx, t, { x0: 560, x1: 840, y0: 560, y1: 1500, n: 16 }); F.lays.draw(fr, t);
}));
plate(['hook', 6], { place: 'courtyard', focus: [560, 1230], zoom: 1.75, shot: 'medium', move: 'drift' }, court({}, (fr, t, F) => {
  linga(fr, t, 14);
  const p = player(F.W, 330, 1640, 1.15, { ...BARE, keys: 'kneel' }), a = poseOf(p, t), stop = F.event('hand-stops'), k = seg(t, stop - 0.85, stop) * (1 - 0.6 * seg(t, stop + 0.4, stop + 1.1));
  const pose = reach(F.W, a, 'F', between(F.W.point(a, 'handF', PALM), [560, 1330], k));
  put(fr, p, { ...pose, hands: { F: 'fist' }, face: { brow: t > stop ? 'sad' : 'calm', open: 0.8, lookY: 0.4 } }); inHand(fr, t, F.W, pose, { size: 200, a: 0.35 });
}));
plate(['hook', 9], { place: 'courtyard', focus: [430, 1500], zoom: 2.1, shot: 'close', move: 'pull' }, court({}, (fr, t) => { linga(fr, t, 14); flower(fr, t, 350, 1640, 230, { a: 1.15 }); }));
plate(['hook', 12, -0.2], { place: 'courtyard', focus: [540, 1080], zoom: 1.15, move: 'push' }, court({ lamps: 0.6 }, (fr, t, F) => {
  const c = fr.ctx, k = seg(t, F.word('hook', 12) - 0.1, F.word('hook', 13) + 0.45); glowDisc(fr, c, 540, 1040, 620, '#ffb860', 0.4);
  at(c, 540, 1040, (d) => pothi(fr, d, 720, 'शिव पुराण', t, { glow: 0.9 * k, leaves: 18, open: k, fan: 0.052, pivot: -0.28 }));
}));
plate(['title', 0], { place: 'above', focus: [540, 960], zoom: 1.08, shot: 'establish', move: 'push' }, (fr, t, F, sh) => {
  frame(fr, sh, t); highSky(fr, t, { up: -260 * t, fireX: 540, w: 150 });
  flower(fr, t, 540, 1110 + 26 * Math.sin(t * 1.4), 560, { a: 0.18 * Math.sin(t * 1.1), glow: 0.9 });
}, FADE);

// ------------------------------------------------------------------ the quarrel, before the fire
const dark = (draw, o = {}) => shore({ fire: 0, ...o }, draw);
plate(['quarrel', 0], { place: 'shore', ...both, move: 'pull' }, dark((fr, t, F) => {
  const e = F.word('quarrel', 6); one(fr, t, F.B, BX, G, S, { keys: [[e - 0.6, 'stand'], [e + 0.1, 'point'], [e + 1.1, CLAIM]] }); one(fr, t, F.V, VX, G, S, { ...TURNED, keys: [[e - 0.1, 'stand'], [e + 0.6, 'point']] });
}), FADE);
plate(['quarrel', 9], { place: 'shore', on: [470, ...BIG], shot: 'medium', move: 'push', angle: 'low' }, dark((fr, t, F, sh) => one(fr, t, F.B, 470, ...BIG, { keys: [[sh.t0 - 0.2, 'stand'], [sh.t0 + 0.7, CLAIM]], speak: F.says('quarrel', 11, 14) }), { x: 1000, light: [1000, 760] }));
plate(['quarrel', 12, 0.08], { place: 'shore', on: [610, ...BIG], tall: 1.36, shot: 'medium', zoom: 1.6, move: 'rise', angle: 'low' }, dark((fr, t, F, sh) => one(fr, t, F.V, 610, ...BIG, { ...TURNED, keys: [[sh.t0 - 0.2, 'stand'], [sh.t0 + 0.6, CLAIM]], speak: F.says('quarrel', 12, 14) }), { x: 80, light: [80, 760] }));
plate(['battle', 0], { place: 'shore', on: [590, ...BIG], tall: 1.6, zoom: 1.24, shot: 'full', move: 'push' }, dark((fr, t, F) => {
  const e = F.event('mace-raised'); one(fr, t, F.V, 590, ...BIG, { ...TURNED, keys: [[e - 0.55, 'stand'], [e, RAISED]], hold: { F: 'mace', B: null } });
}, { x: 80, light: [80, 760] }));
const FAR = [1330, 0.64];
plate(['battle', 5], { place: 'shore', focus: [540, 1000], zoom: 1.05, shot: 'wide', group: true, move: 'panR' }, dark((fr, t, F) => F.duel.draw(fr, t), { ground: 1245 }));
plate(['battle', 11, -0.1], { place: 'shore', focus: [560, 1110], zoom: 1.7, shot: 'medium', move: 'rise' }, dark((fr, t, F) => {
  F.aims.draw(fr, t, { only: 'by' });
  const a = F.aims.archer(t).held, e = F.event('astra-burns'), k = seg(t, e - 0.05, e + 0.45);
  if (a && k > 0) at(fr.ctx, ...a.tip, (d) => { d.rotate(a.a); pashupata(fr, d, 210 * k, t, { power: k }); });
}, { ground: 1610, x: 1050, light: [1050, 760] }));

// ------------------------------------------------------------------ the column
plate(['column', 0], { place: 'shore', focus: [540, 1000], zoom: 1.05, shot: 'wide', group: true, move: 'drift' }, dark((fr, t, F) => {
  const c = fr.ctx, k = seg(t, F.word('column', 3), F.event('column-rises')), r = prng(8);
  c.save(); c.translate(X, 1270); c.scale(1, 0.24); glowDisc(fr, c, 0, 0, 420 * k + 1, '#ff8a3a', 1.1 * k); c.restore();
  for (let i = 0; i < 9; i++) { // the rock cracks from below, and light comes up through it
    const a = (i / 9) * TAU + r(), len = (90 + r() * 170) * k; let x = X, y = 1270; c.beginPath(); c.moveTo(x, y);
    for (let j = 1; j <= 4; j++) { x = X + Math.cos(a) * len * j / 4 + (r() - 0.5) * 26 * k; y = 1270 + Math.sin(a) * len * 0.26 * j / 4 + (r() - 0.5) * 8 * k; c.lineTo(x, y); }
    c.strokeStyle = '#ff9a3a'; c.lineWidth = 9 * k; c.stroke(); c.strokeStyle = '#fff2c0'; c.lineWidth = 4 * k; c.stroke();
  }
  F.duel.draw(fr, t);
}, { ground: 1245 }));
plate(['column', 7, 0.2], { place: 'pillar', focus: [540, 1000], zoom: 1.05, shot: 'establish', group: true, move: 'pull' }, shore((t, F) => ({ fire: seg(t, F.event('column-rises') - 0.25, F.event('column-rises') + 0.2), rise: seg(t, F.event('column-rises') - 0.2, F.event('column-rises') + 0.55), w: 200, foot: 1275, ground: 1245 }), (fr, t, F) => F.duel.draw(fr, t)), { kind: 'flash', dur: 0.4 });
plate(['column', 10], { place: 'below', shot: 'establish', focus: [540, 960], zoom: 1.08, move: 'sink' }, (fr, t, F, sh) => { frame(fr, sh, t); underEarth(fr, t, { down: 1500 * (t - sh.t0), fireX: 540, w: 230, deep: 0.3 }); }, CUT);
plate(['column', 15], { place: 'above', shot: 'establish', focus: [540, 960], zoom: 1.08, move: 'rise' }, (fr, t, F, sh) => { frame(fr, sh, t); highSky(fr, t, { up: 1700 * (t - sh.t0), fireX: 540, w: 230 }); nearClouds(fr, { up: 1700 * (t - sh.t0) }); }, CUT);
const lit = (draw, o = {}) => shore(typeof o === 'function' ? (t, F, sh) => ({ fire: 1, ...o(t, F, sh) }) : { fire: 1, ...o }, draw);
plate(['wonder', 0, -0.05], { place: 'pillar', ...both, focus: [540, 1040], zoom: 1.2, move: 'push' }, lit((fr, t, F) => {
  const e = F.event('weapons-fall') - 0.42, low = { j: { armF: -20, foreF: -26, armB: 12, foreB: -8, head: -10 }, face: { brow: 'lift', open: 1, lookY: -0.5 } }, u = S * 0.9;
  const b = player(F.B, BX, G, S, { hold: { F: t < e ? 'bowstave' : null, B: null }, keys: [[e - 0.7, 'standHold'], [e, low], [e + 0.7, 'lookUp']] }), v = player(F.V, VX, G, S, { ...TURNED, hold: { F: t < e ? 'mace' : null, B: null }, keys: [[e - 0.7, RAISED], [e, low], [e + 0.7, 'lookUp']] });
  put(fr, b, poseOf(b, t)); put(fr, v, poseOf(v, t));
  if (t >= e) { dropped(fr, 'bowstave', F.B.point(poseOf(b, e), 'handF', PALM), G + 34, u, t - e); dropped(fr, 'mace', F.V.point(poseOf(v, e), 'handF', PALM), G + 34, u, t - e, { flip: true }); }
}), CUT);
plate(['wonder', 3], { place: 'pillar', on: [440, ...BIG], shot: 'medium', move: 'rise' }, lit((fr, t, F, sh) => one(fr, t, F.B, 440, ...BIG, { ...BARE, keys: [[sh.t0, 'stand'], [sh.t0 + 0.8, 'lookUp']] }), RIGHT));
plate(['wonder', 6, -0.1], { place: 'pillar', shot: 'establish', move: 'sink' }, lit((fr, t, F) => { one(fr, t, F.B, 330, 1290, 0.42, { ...BARE, keys: 'lookUp' }); one(fr, t, F.V, 750, 1290, 0.42, { ...TURNED, ...BARE, keys: 'lookUp' }); }, { ground: 1220, foot: 1255, w: 150 }));

// ------------------------------------------------------------------ the search
/** Someone turning into a beast: they burn white, and the beast is what is left when the light goes. */
function change(fr, k, x, y, who, beast) {
  const c = fr.ctx; if (k < 0.5) who(1); else beast(); const g = Math.sin(clamp(k) * Math.PI);
  if (g > 0) { glowDisc(fr, c, x, y, 330 * g + 1, '#fff2cc', 1.5 * g); c.save(); c.globalAlpha = g; c.globalCompositeOperation = 'screen'; for (let i = 0; i < 4; i++) glowDisc(fr, c, x, y + (i - 1.5) * 95, 190 * g + 1, '#fff8e0', 1.6); c.restore(); haloRings(c, x, y, 120 + 150 * k, k * 3, { color: '#fff2c8', alpha: g }); }
}
plate(['search', 0], { place: 'pillar', ...both, move: 'pull' }, lit((fr, t, F) => {
  const e = F.event('they-change'), k = clamp((t - e + 0.45) / 0.9);
  change(fr, k, BX, 1150, () => one(fr, t, F.B, BX, G, S, { ...BARE, keys: [[e - 1, 'stand'], [e - 0.4, 'blessHigh']] }), () => swanAt(fr, t, F.swan, BX, 1150 - 90 * k, 0.95));
  change(fr, k, VX, 1150, () => one(fr, t, F.V, VX, G, S, { ...TURNED, ...BARE, keys: [[e - 1, 'stand'], [e - 0.4, 'namaste']] }), () => boarAt(fr, t, F.boar, VX, G, 1.15, { flip: true, still: 0.7 }));
}));
plate(['search', 5, 0.1], { place: 'pillar', focus: [600, 1180], zoom: 1.55, shot: 'full', move: 'push' }, lit((fr, t, F) => {
  const e = F.event('boar-dives'), k = seg(t, e - 0.1, e + 0.75);
  clods(fr, 640, G + 10, t, { dir: 1, amt: 0.9 }); boarAt(fr, t, F.boar, 800 - 90 * k, G + 60 * k, 1.5, { flip: true, rate: 3 });
}));
plate(['search', 8], { place: 'below', focus: [540, 1130], zoom: 1.2, move: 'sink' }, (fr, t, F, sh) => {
  frame(fr, sh, t); underEarth(fr, t, { down: 520 * (t - sh.t0), fireX: 800, w: 210 }); rubble(fr, 1500); clods(fr, 610, 1490, t, { dir: -1 }); boarAt(fr, t, F.boar, 420, 1540, 1.5, { rate: 3 });
}, CUT);
plate(['search', 12], { place: 'pillar', focus: [500, 1050], zoom: 1.2, shot: 'wide', move: 'rise' }, lit((fr, t, F, sh) => {
  const k = inv(F.event('swan-flies') - 0.5, sh.t1 + 0.3, t); swanAt(fr, t, F.swan, 330 + 60 * k, 1160 - 720 * k * k, 1.05, { rate: 1.9, rot: -0.35 * smooth(clamp(k * 2)) });
}, { x: 800 }), CUT);
plate(['search', 16], { place: 'above', focus: [540, 960], zoom: 1.1, move: 'rise' }, (fr, t, F, sh) => {
  const up = 760 * (t - sh.t0); frame(fr, sh, t); highSky(fr, t, { up, fireX: 800, w: 210 }); swanAt(fr, t, F.swan, 390 + 20 * Math.sin(t), 1020, 1.1, { rate: 1.7, rot: -0.4 }); nearClouds(fr, { up });
}, CUT);
plate(['tired', 0], { place: 'below', focus: [540, 1010], zoom: 1.08, shot: 'wide', move: 'pull' }, (fr, t, F, sh) => {
  frame(fr, sh, t); underEarth(fr, t, { down: 3000 + 700 * (t - sh.t0), fireX: 800, w: 200, deep: 0.75 }); rubble(fr, 1230); clods(fr, 550, 1225, t, { dir: -1, amt: 0.6 }); boarAt(fr, t, F.boar, 430, 1260, 0.85, { rate: 2.5 });
}, CUT);
plate(['tired', 4], { place: 'below', focus: [470, 1330], zoom: 1.75, shot: 'full', move: 'push' }, (fr, t, F, sh) => {
  frame(fr, sh, t); underEarth(fr, t, { down: 4600, fireX: 740, w: 190, deep: 0.8 }); rubble(fr, 1500);
  boarAt(fr, t, F.boar, 400, 1500, 1.25, { rate: 1.2, still: 0.55 + 0.45 * seg(t, sh.t0 + 0.2, sh.t0 + 1), rot: 0.05 });
}, CUT);
plate(['tired', 8], { place: 'pillar', focus: [600, 1250], zoom: 1.5, shot: 'full', move: 'drift' }, lit((fr, t, F, sh) => {
  const e = F.event('boar-returns'); one(fr, t, F.V, 720, 1640, 1.15, { ...TURNED, ...BARE, keys: [[e - 0.7, { j: { torso: 20, head: 18, armF: -10, foreF: -14, armB: 6, foreB: -10, thighF: -16, shinF: 14, thighB: 8 }, face: { brow: 'sad', open: 0.4 } }], [e + 0.5, 'beaten']], face: { brow: 'sad' } });
}, { x: 270, w: 200 }), CUT);

// ------------------------------------------------------------------ the falling flower
plate(['flower', 0], { place: 'above', focus: [540, 960], zoom: 1.06, shot: 'establish', move: 'rise' }, (fr, t, F, sh) => {
  const up = 4000 + 420 * (t - sh.t0); frame(fr, sh, t); highSky(fr, t, { up, fireX: 790, w: 200, high: 0.55 }); swanAt(fr, t, F.swan, 330 + 60 * (t - sh.t0), 1180 - 40 * (t - sh.t0), 0.85, { rate: 1.3, rot: -0.25 });
}, CUT);
plate(['flower', 5], { place: 'above', focus: [540, 960], zoom: 1.12, shot: 'wide', move: 'drift' }, (fr, t, F, sh) => {
  const e = F.event('flower-seen'), up = 5000 + 160 * (t - sh.t0); frame(fr, sh, t); highSky(fr, t, { up, fireX: 800, w: 200, high: 0.55 });
  flower(fr, t, 590 + 24 * Math.sin(t * 2), lerp(60, 900, inv(sh.t0, e + 1.2, t)), 190, { a: 0.5 * Math.sin(t * 1.6), glow: 0.8 }); swanAt(fr, t, F.swan, 350, 1130, 1.05, { rate: 1.4, rot: -0.2 });
});
plate(['flower', 12, -0.1], { place: 'above', focus: [540, 960], zoom: 1.05, shot: 'establish', move: 'push' }, (fr, t, F, sh) => {
  const up = -1500 * (t - sh.t0); frame(fr, sh, t); highSky(fr, t, { up, fireX: 250, w: 230, high: 0.3 }); flower(fr, t, 620 + 40 * Math.sin(t * 1.7), 1010 + 24 * Math.sin(t * 2.3), 330, { a: 0.35 * Math.sin(t * 1.3), glow: 0.8 }); nearClouds(fr, { up, high: 0.3 });
});
plate(['middle', 6, -0.15], { place: 'above', focus: [540, 1010], zoom: 1.3, shot: 'full', move: 'drift' }, (fr, t, F, sh) => {
  frame(fr, sh, t); highSky(fr, t, { up: 6000 + 60 * t, fireX: 900, w: 180, high: 0.5 });
  flower(fr, t, 690, 1060 + 14 * Math.sin(t * 2), 260, { a: -0.25 + 0.12 * Math.sin(t * 3.1), glow: 0.7 + 0.3 * Math.abs(Math.sin(t * 6)) }); swanAt(fr, t, F.swan, 390, 1050, 1.05, { rate: 1.3 });
});
plate(['middle', 10], { place: 'above', focus: [540, 960], zoom: 1.04, shot: 'establish', move: 'pull' }, (fr, t, F, sh) => {
  frame(fr, sh, t); highSky(fr, t, { up: 6800 - 240 * (t - sh.t0), fireX: 540, w: 260, high: 0.35 }); swanAt(fr, t, F.swan, 260, 1190, 0.45, { rate: 1.3 }); flower(fr, t, 390, 1190 + 8 * Math.sin(t * 2), 90, { a: -0.2, glow: 0.6 });
});

// ------------------------------------------------------------------ the lie
plate(['witness', 0], { place: 'pillar', on: [400, 1690, 1.3], shot: 'full', move: 'push' }, lit((fr, t, F, sh) => {
  const e = F.event('flower-taken'), p = player(F.B, 400, 1690, 1.3, { ...BARE, keys: [[sh.t0, 'stand'], [e - 0.7, 'lookUp']], face: { look: 1 } }), a = poseOf(p, t), k = seg(t, e - 1.1, e) * (1 - 0.35 * seg(t, e + 0.2, e + 0.9));
  const pose = reach(F.B, a, 'F', between(F.B.point(a, 'handF', PALM), [610, 1090], k)); put(fr, p, { ...pose, hands: { F: t < e ? 'open' : 'fist' }, face: { ...pose.face, lookY: -0.3 * (1 - seg(t, e, e + 0.5)), brow: 'lift' } });
  if (t < e) flower(fr, t, 610 + 40 * Math.sin((e - t) * 2), 1090 - 24 - 330 * (e - t), 200, { a: 0.3 * Math.sin((e - t) * 3), glow: 0.7 }); else inHand(fr, t, F.B, pose, { size: 200, a: 0.12 });
}, RIGHT), CUT);
plate(['witness', 8], { place: 'pillar', ...both, move: 'panR' }, lit((fr, t, F, sh) => {
  withFlower(fr, t, F.B, BX, G, S, { hold: { B: null }, keys: [[sh.t0 - 0.2, 'stand'], [sh.t0 + 0.8, 'bless']], speak: F.says('witness', 10, 10) }); one(fr, t, F.V, VX, G, S, { ...TURNED, ...BARE, keys: [[sh.t0 + 0.2, { j: { head: 8, torso: 5, armF: -8, foreF: -10, armB: 6, foreB: -8 }, face: { brow: 'sad', open: 0.7 } }], [sh.t0 + 1.1, 'stand']] });
}));
plate(['witness', 11, -0.1], { place: 'pillar', on: [470, ...BIG], shot: 'medium', zoom: 1.38, move: 'push' }, lit((fr, t, F, sh) => {
  withFlower(fr, t, F.B, 430, ...BIG, { hold: { B: null }, keys: [[sh.t0 - 0.2, 'bless'], [F.word('witness', 12) + 0.1, { j: { armF: -40, foreF: -112, armB: -150, foreB: -8, head: -12, torso: -5 }, face: { brow: 'lift' } }]], face: { smile: 0.35 }, speak: F.says('witness', 11, 14) });
}, RIGHT));
plate(['witness', 15], { place: 'pillar', focus: [540, 1050], zoom: 1.35, shot: 'full', group: true, move: 'panL' }, lit((fr, t, F, sh) => {
  withFlower(fr, t, F.B, 270, G, S, { hold: { B: null }, a: 0.25, keys: [[sh.t0 - 0.2, 'bless'], [sh.t0 + 0.6, { j: { armF: -72, foreF: -20, armB: 12, foreB: -8, torso: 3 }, face: { brow: 'calm' } }]], face: { smile: 0.35 }, speak: F.says('witness', 15, 18) });
  one(fr, t, F.V, 810, G, S, { ...TURNED, ...BARE, face: { brow: 'lift', lookY: 0.2 } });
}));
plate(['believed', 0], { place: 'pillar', focus: [700, 1080], zoom: 2.2, shot: 'close', move: 'push' }, lit((fr, t, F) => {
  const p = player(F.B, 260, 1700, 1.35, { ...BARE, keys: [[0, { j: { armF: -84, foreF: -18, armB: 12, foreB: -8 }, face: { brow: 'calm' } }]] }), pose = poseOf(p, t), nod = (e) => Math.sin(clamp((t - e + 0.16) / 0.34) * Math.PI);
  drawLit(fr, F.B, { ...pose, hands: { F: 'fist' } }, p); inHand(fr, t, F.B, pose, { size: 270, a: 0.12 + 0.62 * nod(F.event('nod-1')) + 0.5 * nod(F.event('nod-2')) });
}, { x: 1010, w: 230 }));
plate(['believed', 7], { place: 'pillar', on: [630, ...BIG], tall: 1.36, zoom: 1.6, shot: 'medium', move: 'rise' }, lit((fr, t, F, sh) => one(fr, t, F.V, 630, ...BIG, { ...TURNED, ...BARE, keys: [[sh.t0, 'stand'], [F.word('believed', 10), { j: { head: 13, torso: 4, armF: -10, foreF: -12, armB: 10, foreB: -8 }, face: { brow: 'sad', open: 0.45 } }]] }), LEFT));
plate(['believed', 12], { place: 'pillar', focus: [540, 1050], zoom: 1.26, shot: 'wide', group: true, move: 'pull' }, lit((fr, t, F) => { F.bows.draw(fr, t); inHand(fr, t, F.B, poseOf(F.liar, t), { size: 170 * S, a: 0.1 }); }));

// ------------------------------------------------------------------ the column opens
plate(['shiva', 0, -0.05], { place: 'pillar', on: [470, ...BIG], shot: 'medium', zoom: 1.38, move: 'push' }, lit((fr, t, F) => {
  const e = F.event('column-opens'); withFlower(fr, t, F.B, 430, ...BIG, { hold: { B: null }, keys: [[e - 0.8, 'bless'], [e - 0.1, { j: { armF: -34, foreF: -96, armB: 16, foreB: -12, head: -16, torso: -7 }, face: { brow: 'lift', open: 1, lookY: -0.8 } }]], wilt: 0.3 * seg(t, e - 0.4, e) });
}, (t, F) => ({ ...RIGHT, door: 0.12 * seg(t, F.word('shiva', 5) - 0.6, F.word('shiva', 6)), doorAt: [985, 700] })));
plate(['shiva', 6, -0.12], { place: 'pillar', shot: 'establish', move: 'rise', amount: 0.7 }, lit((fr, t, F) => {
  const e = F.event('column-opens'), k = F.event('shiva-comes');
  if (t > e + 0.5) within(fr, t, F.Sh, 540, 1300, 1.4, { come: seg(t, e + 0.5, e + 1), dark: 1 - seg(t, k - 0.55, k + 0.1), keys: 'stand', flip: true });
  withFlower(fr, t, F.B, BX - 25, G, 0.7, { hold: { B: null }, keys: [[e - 0.4, 'stand'], [e + 0.6, 'lookUp']], wilt: 0.3 }); one(fr, t, F.V, VX + 25, G, 0.7, { ...TURNED, ...BARE, keys: [[e - 0.4, 'namaste'], [e + 0.6, 'lookUp']] });
}, (t, F) => ({ w: 200, door: seg(t, F.event('column-opens') - 0.1, F.event('column-opens') + 0.9) })));
plate(['shiva', 13], { place: 'pillar', focus: [540, 820], zoom: 1.75, shot: 'medium', angle: 'low', move: 'push' }, lit((fr, t, F) => within(fr, t, F.Sh, 540, 1500, 1.5, { keys: 'stand', flip: true, face: { brow: 'stern' } }), { door: 1, w: 260, rx: 420, ry: 820 }));

// ------------------------------------------------------------------ the judgement
const judged = (draw, o = {}) => lit(draw, typeof o === 'function' ? o : { w: 210, ...o });
plate(['wrath', 0], { place: 'judgement', on: [610, ...BIG], shot: 'medium', angle: 'dutch', move: 'push' }, judged((fr, t, F) => {
  const e = F.event('wrath-flares'); one(fr, t, F.Sh, 610, ...BIG, { ...TURNED, keys: [[e - 0.5, 'stand'], [e + 0.3, 'dare']], face: { brow: 'stern', open: 1 } });
}, (t, F) => ({ ...LEFT, anger: seg(t, F.event('wrath-flares') - 0.1, F.event('wrath-flares') + 0.3) })), CUT);
const ANGER = { fire: 1, w: 210, anger: 1 };
plate(['wrath', 7], { place: 'judgement', focus: [500, 1130], zoom: 1.3, shot: 'full', group: true, move: 'pull' }, judged((fr, t, F) => { F.sword.draw(fr, t); if (t < F.lets) inHand(fr, t, F.B, poseOf(F.judged, t), { size: 160, wilt: 0.4 }); }, () => ANGER));
plate(['wrath', 12], { place: 'judgement', focus: [420, 1230], zoom: 1.7, shot: 'medium', move: 'sink' }, judged((fr, t, F) => {
  const shake = Math.sin(t * 47) * 2.2; at(fr.ctx, shake, 0, () => F.sword.draw(fr, t, { only: 'to' }));
  if (t < F.lets) inHand(fr, t, F.B, poseOf(F.judged, t), { size: 160, wilt: 0.4 }); else { const from = F.B.point(poseOf(F.judged, F.lets), 'handF', PALM), k = clamp((t - F.lets) / 0.5); flower(fr, t, from[0] + 60 * k, lerp(from[1], J + 40, k * k), 160, { a: 1.4 * k, wilt: 0.5 }); }
}, () => ({ ...ANGER, x: 700 })));
plate(['plead', 0], { place: 'judgement', focus: [600, 1160], zoom: 1.32, shot: 'full', group: true, move: 'drift' }, judged((fr, t, F) => F.pleads.draw(fr, t), (t, F) => ({ w: 210, x: 300, anger: 1 - 0.5 * seg(t, F.event('vishnu-kneels'), F.event('vishnu-kneels') + 1) })));
plate(['plead', 8], { place: 'judgement', on: [600, ...BIG], focus: [590, 1330], zoom: 1.55, shot: 'full', move: 'push' }, judged((fr, t, F) => {
  const p = one(fr, t, F.V, 600, ...BIG, { ...TURNED, ...BARE, keys: 'kneelPray', face: { brow: 'sad', open: 0.45, lookY: -0.6 }, speak: F.says('plead', 14, 15) }), [x, y] = F.V.point(p, 'head', [28, -26]);
  dew(fr.ctx, x, y, 11, t, { fall: 120 });
}, () => ({ ...LEFT, anger: 0.5 })));
plate(['spare', 0], { place: 'judgement', focus: [500, 1160], zoom: 1.3, shot: 'full', group: true, move: 'pull' }, judged((fr, t, F) => {
  const e = F.event('forgiven'); one(fr, t, F.B, 235, J, 1, { ...BARE, keys: [[e - 1, FALLEN], [e + 0.5, 'kneelPray']] }); one(fr, t, F.Sh, 670, J, 1, { ...TURNED, keys: [[e - 0.9, 'stand'], [e, 'bless']], face: { lookY: 0.5 } });
}, (t, F) => ({ w: 210, x: 460, anger: 0.5 * (1 - seg(t, F.event('forgiven') - 0.8, F.event('forgiven') + 0.3)) })));
plate(['spare', 7], { place: 'judgement', focus: [480, 1120], zoom: 1.62, shot: 'medium', group: true, move: 'push' }, judged((fr, t, F) => {
  one(fr, t, F.B, 235, J, 1, { ...BARE, keys: 'kneelPray', face: { lookY: -0.4 } }); one(fr, t, F.Sh, 670, J, 1, { ...TURNED, keys: [[F.word('spare', 8), 'bless'], [F.word('spare', 9) + 0.2, 'stand']], face: { brow: 'stern', lookY: 0.4 }, speak: F.says('spare', 9, 11) });
}, { x: 460 }));
/** Brahma's temple, which will never be: the feast's flags across an empty court. */
const flags = (fr, t, k) => { for (const [x0, y0, x1, y1, n, s] of [[-40, 860, 620, 800, 9, 3], [460, 780, 1140, 900, 9, 4], [-40, 1010, 1140, 990, 15, 5]]) bunting(fr.ctx, [x0, y0], [x1, y1], t, { n, seed: s, drop: k, ground: 1500 }); };
plate(['spare', 11, 0.1], { place: 'temple', focus: [560, 1010], zoom: 1.12, shot: 'establish', move: 'push' }, court((t, F) => ({ spire: [600, 1.1], lamps: 1 - seg(t, F.event('lamps-out') - 0.35, F.event('lamps-out') + 0.75) }), (fr, t, F) => flags(fr, t, Math.max(0, t - F.event('flags-fall') + 0.25)), { lamps: [], branches: false }), FADE);

// ------------------------------------------------------------------ the flower
plate(['ban', 0], { place: 'judgement', focus: [500, 1190], zoom: 1.4, shot: 'full', move: 'push' }, judged((fr, t, F, sh) => {
  one(fr, t, F.Sh, 700, J, 1, { ...TURNED, keys: [[sh.t0 + 0.2, 'stand'], [sh.t0 + 0.9, { j: { armF: -52, foreF: -6, armB: 12, foreB: -8, head: 10, torso: 3 }, face: { brow: 'stern', lookY: 0.9 } }]], face: { lookY: 0.8 } }); flower(fr, t, 250, 1462, 170, { a: 0.9, wilt: 0.4 });
}, { x: 460 }), CUT);
plate(['ban', 4], { place: 'judgement', focus: [420, 1500], zoom: 2.0, shot: 'close', move: 'drift' }, judged((fr, t) => flower(fr, t, 370, 1640, 290, { a: 0.75 + 0.05 * Math.sin(t * 9), wilt: 0.5 }), { x: 820 }));
plate(['ban', 8], { place: 'judgement', on: [620, ...BIG], shot: 'medium', angle: 'low', move: 'rise' }, judged((fr, t, F) => { const e = F.event('barred'); one(fr, t, F.Sh, 620, ...BIG, { ...TURNED, keys: [[e - 0.7, 'stand'], [e, REFUSE]], face: { brow: 'stern', lookY: 0.5 }, speak: F.says('ban', 8, 15) }); }, LEFT));
plate(['plea', 0], { place: 'judgement', focus: [430, 1510], zoom: 2.2, shot: 'close', move: 'push' }, judged((fr, t, F, sh) => {
  const k = seg(t, sh.t0, sh.t0 + 1); flower(fr, t, 400, 1650, 290, { a: 0.35 + 0.05 * Math.sin(t * 7), wilt: 0.5 + 0.3 * k }); for (const [x, y, q] of [[330, 1500, 0], [452, 1470, 0.5], [530, 1530, 0.25]]) dew(fr.ctx, x, y, 13, t + q * 1.4, { fall: 130 });
}, { x: 820 }));
plate(['plea', 4], { place: 'judgement', focus: [540, 1010], zoom: 1.08, shot: 'establish', move: 'sink' }, judged((fr, t, F) => {
  one(fr, t, F.Sh, 690, 1310, 1.25, { ...TURNED, keys: [[0, { j: { head: 14, torso: 3, armF: -10, foreF: -12, armB: 10, foreB: -8 } }]], face: { brow: 'calm', lookY: 0.9 } }); flower(fr, t, 250, 1325, 105, { a: 0.3, wilt: 0.7 });
}, { x: 420, ground: 1230, foot: 1240 }));
plate(['canopy', 0], { place: 'judgement', on: [620, ...BIG], shot: 'close', angle: null, move: 'push' }, judged((fr, t, F, sh) => one(fr, t, F.Sh, 620, ...BIG, { ...TURNED, keys: [[sh.t0 + 0.3, 'stand'], [sh.t0 + 1.2, 'bless']], face: TENDER, speak: F.says('canopy', 2, 4) }), LEFT));
plate(['canopy', 5], { place: 'judgement', focus: [500, 1370], zoom: 1.5, shot: 'full', move: 'rise' }, judged((fr, t, F, sh) => {
  const p = player(F.Sh, 680, 1610, 1.1, { ...TURNED, keys: 'kneelTouch', face: TENDER }), a = poseOf(p, t), k = seg(t, sh.t0 + 0.1, sh.t0 + 1.1), palm = [430, 1500 - 60 * k]; put(fr, p, { ...reach(F.Sh, a, 'F', palm), hands: { F: 'open' }, face: { ...TENDER, mouth: F.says('canopy', 5, 8)(t) } });
  at(fr.ctx, 360, 1590 - 150 * k, (c) => glowDisc(fr, c, 0, -60, 200, '#fff0c0', 0.6 * k)); flower(fr, t, 360, 1600 - 150 * k, 170, { a: 0.3 * (1 - k), wilt: 0.7 * (1 - k), glow: 0.3 + 0.6 * k });
}, { x: 170 }));
const CLOTH = [540, 640, 780];
plate(['canopy', 9], { place: 'courtyard', focus: [540, 1000], zoom: 1.08, shot: 'establish', move: 'rise' }, court({}, (fr, t, F) => {
  const c = fr.ctx, a = F.event('flower-rises') - 0.55, e = F.event('canopy-hung'), k = seg(t, a, e), mid = [CLOTH[0], CLOTH[1] + 128];
  at(c, 540, 1640, (d) => stoneLinga(fr, d, 480, t, { offered: 14 })); at(c, CLOTH[0], CLOTH[1], (d) => chandova(fr, d, CLOTH[2], t, { last: t >= e ? 1 : 0 }));
  if (t < e) flower(fr, t, lerp(210, mid[0], k) - 60 * Math.sin(k * Math.PI), lerp(1560, mid[1], k), 130, { a: Math.PI * k, glow: 0.8 }); else glowDisc(fr, c, mid[0], mid[1] + 40, 260, '#fff0c0', 0.8 * (1 - seg(t, e + 0.1, e + 1.2)));
}), FADE);

// ------------------------------------------------------------------ and to this day
plate(['truly', 0], { place: 'courtyard', focus: [560, 1240], zoom: 1.36, shot: 'full', move: 'push' }, court({}, (fr, t, F) => { linga(fr, t, 14 + (t > F.event('garland-today') ? 1 : 0)); F.today.draw(fr, t); }), FADE);
plate(['truly', 7], { place: 'courtyard', focus: [690, 1370], zoom: 1.9, shot: 'close', move: 'drift' }, court({}, (fr, t) => { linga(fr, t, 21); petalFall(fr.ctx, t, { x0: 520, x1: 880, y0: 800, y1: 1500, n: 12 }); }));
plate(['truly', 12], { place: 'courtyard', focus: [540, 780], zoom: 1.9, shot: 'close', move: 'rise' }, court({}, (fr, t) => at(fr.ctx, CLOTH[0], CLOTH[1], (d) => chandova(fr, d, CLOTH[2], t, { size: 0.19 })), { lamps: [] }));
plate(['truly', 15], { place: 'courtyard', focus: [540, 1040], zoom: 1.1, shot: 'wide', move: 'pull' }, court({}, (fr, t) => {
  at(fr.ctx, 540, 1640, (d) => stoneLinga(fr, d, 480, t, { offered: 21 })); at(fr.ctx, CLOTH[0], CLOTH[1], (d) => chandova(fr, d, CLOTH[2], t));
}));
plate(['moral', 0], { place: 'above', focus: [540, 960], zoom: 1.08, shot: 'wide', move: 'rise' }, (fr, t, F, sh) => {
  const e = F.event('swan-fails'), q = Math.max(0, t - e), up = 7000 + 900 * (Math.min(t, e) - sh.t0) - 500 * q; frame(fr, sh, t); highSky(fr, t, { up, fireX: 800, w: 210, high: 0.3 });
  swanAt(fr, t, F.swan, 370, 1000 + 240 * q * q, 1.15, { rate: t < e ? 2.1 : 0.9, rot: lerp(-0.45, 0.3, seg(t, e - 0.1, e + 0.7)) }); nearClouds(fr, { up, high: 0.3 });
}, FADE);
plate(['moral', 5, -0.1], { place: 'above', focus: [540, 960], zoom: 1.04, shot: 'establish', move: 'push' }, (fr, t, F, sh) => {
  frame(fr, sh, t); highSky(fr, t, { up: 9000 + 520 * (t - sh.t0), fireX: 540, w: 300, high: 0.75 }); swanAt(fr, t, F.swan, 270, 1110 + 50 * (t - sh.t0), 0.36, { rate: 1.6, rot: 0.1 });
});

// ------------------------------------------------------------------ the curtain call
function curtainCall(fr, t, F, sh, close) {
  const c = fr.ctx;
  frame(fr, sh, t);
  c.fillStyle = gradient(c, 0, 0, 0, H, [[0, '#101030'], [0.45, '#3a2f68'], [0.8, '#4a2436'], [1, '#180e1c']]); c.fillRect(-200, -200, W + 400, H + 400);
  fireColumn(fr, c, 540, t, { w: 130, glow: 0.6, foot: 1080 });
  garland(c, t, { y: 150, sag: 50, swags: 4, seed: 9 });
  at(c, 540, 400, (d) => chandova(fr, d, 460, t, { flowers: 3, size: 0.2, cords: 500 }));
  boards(c, 1090, { color: '#4a2a14' });
  for (let k = 0; k < 9; k++) diya(fr, c, 70 + k * 117, 1520, 34, t, 90 + k);
  [[F.B, 200, false], [F.Sh, 540, false], [F.V, 880, true]].forEach(([rig, x, flip], i) => puppet(fr, rig, i === 1 ? 'bless' : 'namaste', t, x, 1090, 0.66, { seed: 80 + i, halo: 0.3, flip, ...(i === 1 ? {} : BARE) }));
  c.setTransform(1, 0, 0, 1, 0, 0);
  sideDrapes(fr, c, t, { open: 0.86 });
  pelmet(c, { mono: null });
  if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', zoom: 1.02, move: 'pull', amount: 0.3 }, (fr, t, F, sh) => curtainCall(fr, t, F, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', zoom: 1.08, move: 'push', amount: 0.3 }, (fr, t, F, sh) => curtainCall(fr, t, F, sh, smooth(inv(F.event('curtain-moves'), F.event('curtain-moves') + 1.7, t))));

// ------------------------------------------------------------------ the film
export default film({
  seed: 20261224,
  plates,
  cast: (F) => {
    const R = rigs(), { B, V, Sh, W: woman } = R, E = F.event;
    /** A mouth that says words i to j of a line. */
    const says = (line, i, j) => lips(Array.from({ length: j - i + 1 }, (_, k) => { const a = F.word(line, i + k); let b = a + 0.4; try { b = F.word(line, i + k + 1); } catch { /* the last word */ } return { start: a, end: Math.min(b, a + 0.55) }; }));
    const marigold = (c, p, u) => at(c, p[0], p[1], (d) => bloom(d, 30 * u, 0)), lays = (e, from) => offer({ by: player(woman, 330, 1640, 1.15, { ...BARE, keys: 'kneelTouch', face: { brow: 'calm', open: 0.7, lookY: 0.6 } }), at: [590, 1478], what: 'marigold', draw: marigold, start: e - from, lay: e, end: e + 0.75 });
    const armed = (x, ground, scale, o) => player(V, x, ground, scale, { ...TURNED, hold: { F: 'mace', B: null }, keys: [[0, RAISED]], ...o });
    const rises = E('column-rises'), fall = E('brahma-falls');
    const liar = player(B, 270, G, S, { ...BARE, keys: 'bless', face: { smile: 0.3 } });
    const accused = player(B, 270, J, 1, { ...BARE, keys: [[fall - 2.6, SHRINK], [fall - 0.75, SHRINK], [fall, FALLEN]] });
    return {
      ...R, says, liar, judged: accused, lets: fall - 0.5,
      lays: lays(E('flower-laid'), 0.95), today: lays(E('garland-today'), 1.1),
      duel: shoot({ by: player(B, 168, ...FAR), to: armed(908, ...FAR, { keys: [[rises - 0.1, RAISED], [rises + 0.6, { ...RAISED, face: { brow: 'lift', open: 1 } }]] }), releases: [400], drawn: F.word('battle', 5) + 0.1 }),
      aims: shoot({ by: player(B, 330, 1690, 1.3), mark: [2200, 1400], releases: [400], drawn: F.word('battle', 5) + 0.1 }),
      bows: bowTo({ by: player(V, 800, G, S, { ...TURNED, ...BARE }), to: liar, how: 'palms', start: E('vishnu-bows') - 0.6, down: E('vishnu-bows') + 0.1 }),
      sword: menace({ by: player(Sh, 750, J, 1, { ...TURNED }), to: accused, weapon: 'sword', start: E('sword-raised') - 0.65, up: E('sword-raised') }),
      pleads: bowTo({ by: player(V, 840, J, 1, { ...TURNED, ...BARE }), to: player(Sh, 455, J, 1, { keys: 'stand', face: { lookY: 0.6 } }), how: 'feet', start: E('vishnu-kneels') - 0.95, down: E('vishnu-kneels'), headLast: 60 }),
    };
  },
});
