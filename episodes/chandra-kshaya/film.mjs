// The curse of the moon: he marries twenty-seven sisters and loves one, their father's curse wastes him away,
// and Shiva, who cannot unsay it, turns it into the month we still see. One disc runs through the whole film,
// behind his head or alone in the sky: it is as full as he is well, and it is the light of every place he is
// in. In his house the sisters stand on the left and Rohini on the right; in the hall Daksha is on the left
// of his fire; on the shore he kneels on the left and Shiva comes to him from the sea on the right.
import { W, H } from '../../theatre/core/frame.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { clamp, inv, lerp, smooth, rgba, drift, TAU } from '../../theatre/core/math.mjs';
import { player, put, poseOf, seg, between, PALM } from '../../theatre/actions/common.mjs';
import { give, bowTo, curse } from '../../theatre/actions/index.mjs';
import { puppet } from '../../theatre/stage/puppet.mjs';
import { drawLit } from '../../theatre/stage/light.mjs';
import { lips, travel } from '../../theatre/stage/actor.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { garland } from '../../theatre/stage/plate.mjs';
import { reach } from '../../theatre/rig/reach.mjs';
import { walk } from '../../theatre/rig/poses.mjs';
import { boards } from '../../theatre/sets/common.mjs';
import { riverMouth } from '../../theatre/sets/nightsea.mjs';
import { sprout } from '../../theatre/sets/farmland.mjs';
import { moonDisc, phaseArc, starRound, starLamp, mansionAt, MANSIONS } from '../../theatre/props/moon.mjs';
import { stoneLinga, petalFall } from '../../theatre/props/worship.mjs';
import { clayLinga } from '../../theatre/props/offerings.mjs';
import { haloRings } from '../../theatre/props/atmosphere.mjs';
import { pothi } from '../../theatre/props/celestial.mjs';
import { glowText } from '../../theatre/props/effects.mjs';
import { diya } from '../../theatre/props/lamps.mjs';
import { glowDisc, gradient } from '../../theatre/props/sky.mjs';
import { rigs, at, one, moon, disc, shaded, shore, house, sky, hall, field, frame, litOf, BARE, TURNED, WHOLE, HALF, SLIVER, GONE, G } from './scenes.mjs';

const { plates, plate } = chain();
const CUT = { kind: 'cut', dur: 0 }, FADE = { kind: 'dissolve', dur: 0.5 };
/** Both of them seen, and a big single shot of one. */
const both = { focus: [540, 1130], zoom: 1.2, shot: 'full', group: true }, BIG = [1800, 1.55];
const DOWN = { j: { head: 17, torso: 6, armF: -8, foreF: -12, armB: 8, foreB: -8, thighB: 3, thighF: -3 }, face: { brow: 'sad', open: 0.45, lookY: 0.8 } };
const COUNSEL = { j: { armB: 10, foreB: -8, armF: -46, foreF: -62, head: 3, torso: 3, thighB: 5, thighF: -5 }, face: { brow: 'calm' } };
const AWAY = { j: { armB: 14, foreB: -10, armF: 10, foreF: -10, head: -7, torso: -5, thighB: 5, thighF: -5 }, face: { brow: 'calm', open: 0.6 } };
const SWELL = { j: { armB: 24, foreB: -22, armF: -20, foreF: -58, head: -5, torso: -8, thighB: 11, thighF: -11 }, hands: { F: 'fist' }, face: { brow: 'stern', open: 1 } };
const REFUSE = { j: { armB: 12, foreB: -8, armF: -70, foreF: -62, head: 2, torso: -2, thighB: 6, thighF: -6 }, face: { brow: 'stern', open: 1 } };
const WEAK = { j: { head: 20, torso: 13, armF: -14, foreF: -20, armB: -4, foreB: -14, thighB: 6, thighF: -10, shinF: 10 }, face: { brow: 'sad', open: 0.4, lookY: 0.8 } };
const HANDS = { j: { head: 15, torso: 5, armF: -34, foreF: -66, armB: -22, foreB: -74, thighB: 3, thighF: -3 }, face: { brow: 'sad', open: 0.7, lookY: 1 } };
const OPEN = { j: { armB: 52, foreB: 14, armF: -58, foreF: -18, head: -13, torso: -5, thighB: 5, thighF: -5 }, face: { brow: 'calm', open: 0.75 } };
const WAY = { j: { armB: 10, foreB: -8, armF: -98, foreF: -8, head: -4, torso: 0, thighB: 4, thighF: -4 }, face: { brow: 'calm' } };
const FROM = (x, y = 860) => ({ from: [x, y] });

/** Some of the sisters in ranks between two points; who: which of the twenty-six. */
function ranks(fr, t, F, who, { x0, x1, ground = G, scale = 0.8, rows = 2, keys = 'stand', flip = false, step = 74, small = 0.06 } = {}) {
  const per = Math.ceil(who.length / rows);
  for (let r = rows - 1; r >= 0; r--) who.slice(r * per, (r + 1) * per).forEach((k, i, a) => {
    const x = lerp(x0, x1, a.length > 1 ? (i + (r % 2 ? 0.5 : 0)) / (a.length - 0.5) : 0.5), s = scale * (1 - r * small);
    one(fr, t, F.N[k], x, ground - r * step, s, { flip, seed: 20 + k, keys: typeof keys === 'function' ? keys(k) : keys });
  });
}
const span = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const cow = (fr, t, rig, x, ground, scale, thin, { lie = 0, flip = false } = {}) => {
  const j = { neck: 228 + 40 * thin + drift(4, t, 0.3) * 4, head: -210 - 12 * thin, tail: 8 + drift(6, t, 0.7) * 16, uFL: -52 * lie, lFL: 128 * lie, uFR: -44 * lie, lFR: 122 * lie, uBL: -6 * lie, lBL: 10 * lie, uBR: -6 * lie, lBR: 10 * lie };
  const pose = rig.plant({ j, thin, t, eye: 1 - 0.6 * thin, root: { x, y: 0, scale, flip, rot: 7 * lie * (flip ? -1 : 1) } }, ground); drawLit(fr, rig, pose, { x, ground, scale });
};

// ------------------------------------------------------------------ every month: the moon goes, and comes back
const month = (F, t) => 0.5 + 0.44 * seg(t, F.event('moon-dims') - 0.55, F.word('hook', 4) + 0.2) + 0.12 * seg(t, F.word('hook', 5) - 0.25, F.event('moon-grows') - 0.1) + 0.44 * seg(t, F.event('moon-grows') - 0.1, F.word('hook', 7) + 0.4);
plate(0, { place: 'sea', shot: 'establish', focus: [540, 960], zoom: 1.06, move: 'push' }, shore((t, F) => ({ moon: [620, 520], r: 280, phase: month(F, t) }), (fr, t, F) => { one(fr, t, F.man, 170, 1565, 0.52, { keys: 'lookUp' }); one(fr, t, F.woman, 285, 1565, 0.49, { keys: 'lookUp', seed: 8 }); }, { dark: 0.6 }));
plate(['hook', 8], { place: 'heaven', on: [520, 1960, 1.9], shot: 'medium', focus: [560, 960], zoom: 1.16, move: 'push' }, sky((t, F) => ({ from: [580, 760], light: litOf(WHOLE + 0.4 * seg(t, F.word('hook', 8), F.word('hook', 9) + 0.5)) }), (fr, t, F) => {
  const k = seg(t, F.word('hook', 8), F.word('hook', 9) + 0.5); moon(fr, t, F, 520, 1960, 1.9, WHOLE + 0.4 * k, { size: 200, face: { brow: k > 0.4 ? 'sad' : 'calm' } });
}, { dark: 0.55 }), CUT);
plate(['hook', 11, -0.2], { place: 'heaven', focus: [540, 980], zoom: 1.12, shot: 'close', move: 'drift' }, sky({ ground: null, light: 0.7, from: [900, 400] }, (fr, t, F) => {
  const c = fr.ctx, a = seg(t, F.word('hook', 12) - 0.15, F.word('hook', 12) + 0.5), b = seg(t, F.word('hook', 14) - 0.15, F.word('hook', 14) + 0.5);
  glowDisc(fr, c, 540, 960, 620, '#ffc870', 0.35);
  at(c, 540, 750, (d) => { d.rotate(-0.03); pothi(fr, d, 640, 'महाभारत', t, { glow: 0.9 * a, leaves: 16, open: a, fan: 0.045, pivot: -0.3 }); }); at(c, 540, 1190, (d) => { d.rotate(0.02); pothi(fr, d, 640, 'शिव पुराण', t, { glow: 0.9 * b, leaves: 16, open: b, fan: 0.045, pivot: -0.3 }); });
}), CUT);
plate(['title', 0, -0.05], { place: 'heaven', focus: [540, 1040], zoom: 1.1, shot: 'wide', move: 'pull' }, sky((t, F) => ({ ...FROM(600), light: 0.5 - 0.35 * seg(t, F.word('title', 2) - 0.1, F.word('title', 2) + 0.5) }), (fr, t, F) => {
  const k = seg(t, F.word('title', 2) - 0.1, F.word('title', 2) + 0.5); moon(fr, t, F, 540, 1590, 1.25, lerp(0.7, SLIVER, k), { size: 230, ill: k * 0.9, keys: [[F.word('title', 1), 'stand'], [F.word('title', 2) + 0.4, DOWN]] });
}), CUT);

// ------------------------------------------------------------------ the wedding
plate(['daughters', 0, -0.1], { place: 'hall', ...both, focus: [540, 1080], zoom: 1.06, move: 'panR' }, hall({}, (fr, t, F) => {
  one(fr, t, F.D, 215, G, 0.96, { keys: [[F.word('daughters', 2), 'stand'], [F.word('daughters', 3) + 0.3, 'bless']] }); ranks(fr, t, F, span(0, 26), { x0: 640, x1: 965, rows: 5, scale: 0.8, step: 88, flip: true }); one(fr, t, F.R, 720, G + 50, 0.82, { ...TURNED });
}), FADE);
const petals = (fr, t) => petalFall(fr.ctx, t, { x0: 60, x1: 1020, y0: 380, y1: 1560, n: 34, size: 17 });
plate(['daughters', 6, -0.1], { place: 'terrace', focus: [540, 1040], zoom: 1.06, shot: 'establish', group: true, move: 'push' }, house({ ...FROM(700) }, (fr, t, F) => {
  const e = F.event('wed'); ranks(fr, t, F, span(0, 26), { x0: 105, x1: 440, rows: 5, scale: 0.76, step: 88, keys: (k) => [[e - 0.3 + (k % 5) * 0.06, 'stand'], [e + 0.35 + (k % 5) * 0.06, 'namaste']] });
  one(fr, t, F.R, 900, G, 0.8, { ...TURNED, keys: [[e - 0.2, 'stand'], [e + 0.4, 'namaste']] }); moon(fr, t, F, 650, G + 20, 0.9, WHOLE, { ...TURNED, ...BARE, keys: [[e - 0.2, 'stand'], [e + 0.5, 'namaste']] }); petals(fr, t);
}));
plate(['daughters', 10, -0.15], { place: 'terrace', on: [500, ...BIG], shot: 'medium', focus: [540, 1000], zoom: 1.24, move: 'drift' }, house({ ...FROM(560, 800) }, (fr, t, F, sh) => { petals(fr, t); moon(fr, t, F, 540, ...BIG, WHOLE, { ...BARE, keys: [[sh.t0 - 0.3, 'namaste'], [sh.t0 + 0.9, 'stand']] }); }));

// ------------------------------------------------------------------ only Rohini
plate(['rohini', 0], { place: 'terrace', ...both, focus: [540, 1080], zoom: 1.1, move: 'panR' }, house({ ...FROM(600) }, (fr, t, F) => {
  const e = F.word('rohini', 4), k = t > e; ranks(fr, t, F, span(0, 8), { x0: 135, x1: 350, rows: 2, scale: 0.84, keys: () => [[e + 0.2, 'stand'], [e + 1.1, DOWN]] });
  one(fr, t, F.R, 925, G, 0.96, { ...TURNED }); moon(fr, t, F, 570, G, 1, WHOLE, { ...BARE, flip: !k, seed: 5, keys: [[e - 0.7, 'stand'], [e - 0.1, { j: { head: 6, armF: -8, foreF: -10, armB: 8, foreB: -8 } }], [e + 0.5, 'stand']] });
}));
plate(['rohini', 8], { place: 'terrace', on: [560, ...BIG], shot: 'close', focus: [560, 1010], zoom: 1.5, move: 'push' }, house({ ...FROM(120, 800) }, (fr, t, F) => {
  const e = F.event('rohini-seen'), p = one(fr, t, F.R, 590, ...BIG, { ...TURNED, keys: [[e - 0.7, { j: { head: 12, torso: 2, armF: -10, foreF: -12, armB: 8, foreB: -8 }, face: { open: 0.4, lookY: 0.6 } }], [e + 0.1, 'stand']], face: { smile: 0.25 } }), [x, y] = F.R.point(p, 'head', [4, -176]), k = seg(t, e - 0.15, e + 0.15) * (1 - 0.6 * seg(t, e + 0.3, e + 1));
  glowDisc(fr, fr.ctx, x, y, 210 * k + 1, '#fff0c0', 1.2 * k); at(fr.ctx, x, y, (c) => { c.globalAlpha = k; starLamp(fr, c, 26 * k + 1, 1, t * 0.5); });
}));
plate(['rohini', 11], { place: 'terrace', ...both, focus: [560, 1130], zoom: 1.24, move: 'pull' }, house({ ...FROM(470) }, (fr, t, F) => {
  const c = fr.ctx; ranks(fr, t, F, [1, 4], { x0: 195, x1: 285, rows: 1, scale: 0.56, ground: 1430, keys: DOWN && [[0, DOWN]] });
  const [a] = F.gift.at(t); disc(fr, F.C, a, WHOLE); F.gift.draw(fr, t); petalFall(c, t, { x0: 420, x1: 980, y0: 420, y1: 1500, n: 10, size: 13 });
}));

// ------------------------------------------------------------------ the twenty-six
plate(['sisters', 0], { place: 'terrace', focus: [540, 1060], zoom: 1.08, shot: 'establish', group: true, move: 'panL' }, house((t, F) => ({ ...FROM(1240), lamps: 1 - 0.85 * seg(t, F.event('lamps-dim') - 0.3, F.event('lamps-dim') + 0.8), light: 1 - 0.65 * seg(t, F.event('lamps-dim') - 0.3, F.event('lamps-dim') + 0.9) }), (fr, t, F) => {
  const e = F.event('lamps-dim'); ranks(fr, t, F, span(0, 26), { x0: 130, x1: 905, rows: 4, scale: 0.76, step: 96, keys: (k) => [[e - 0.3 + (k % 7) * 0.08, 'stand'], [e + 0.6 + (k % 7) * 0.08, DOWN]] });
}));
plate(['sisters', 6], { place: 'hall', ...both, focus: [540, 1110], zoom: 1.14, move: 'panL' }, hall({}, (fr, t, F, sh) => {
  const e = F.event('sisters-come'); [3, 8, 14, 5, 11].forEach((k, i) => { const v = travel(t, [[sh.t0 - 0.6, 1130 + i * 90], [e + 0.1 + i * 0.03, 690 + i * 68]], 150); const w = walk(v.phase, { stride: 0.75 }); one(fr, t, F.N[k], v.x, G + (i % 2 ? -44 : 0), 0.88, { flip: true, seed: 30 + k, keys: [[0, { j: { ...Object.fromEntries(Object.entries(w.j).map(([n, a]) => [n, a * v.moving])), head: 12 }, face: { brow: 'sad', open: 0.6 } }]] }); });
  one(fr, t, F.D, 230, G, 1.05, { keys: [[e - 0.4, 'stand'], [e + 0.3, { ...COUNSEL, face: { brow: 'lift' } }]] });
}));
plate(['complaint', 0], { place: 'hall', focus: [700, 1210], zoom: 1.5, shot: 'full', group: true, move: 'push' }, hall({ fire: 380 }, (fr, t, F) => {
  const e = F.event('sisters-kneel'); [[14, 960, -36], [3, 640, 0], [8, 820, 20]].forEach(([k, x, dy], i) => one(fr, t, F.N[k], x, 1570 + dy, 1.02, { flip: true, seed: 30 + k, keys: [[e - 0.5 + i * 0.1, 'stand'], [e + 0.25 + i * 0.1, 'kneelPray']], face: { brow: 'sad', open: 0.7, lookY: -0.3 }, speak: i === 1 ? F.says('complaint', 2, 6) : null }));
}));
plate(['complaint', 7, -0.1], { place: 'terrace', focus: [600, 1080], zoom: 1.2, shot: 'wide', move: 'pull' }, house({ ...FROM(700), lamps: 1 }, (fr, t, F) => {
  one(fr, t, F.N[3], 280, 1700, 1.2, { seed: 33, keys: [[0, DOWN]] }); one(fr, t, F.R, 900, 1470, 0.78, { ...TURNED, keys: 'stand', face: { smile: 0.25 } }); moon(fr, t, F, 680, 1470, 0.82, WHOLE, { ...BARE, keys: 'stand' });
}), CUT);

// ------------------------------------------------------------------ he is asked once
plate(['warning', 0], { place: 'hall', ...both, move: 'push' }, hall({}, (fr, t, F) => {
  const e = F.event('counsel'); one(fr, t, F.D, 250, G, 1.05, { keys: [[e - 0.6, 'stand'], [e + 0.1, COUNSEL]] }); moon(fr, t, F, 830, G, 1, WHOLE, { ...TURNED, ...BARE, keys: [[e, 'stand'], [e + 0.8, { j: { head: 8, armF: -8, foreF: -12, armB: 8, foreB: -8 }, face: { open: 0.7 } }]] });
}), CUT);
plate(['warning', 5], { place: 'hall', on: [470, ...BIG], shot: 'medium', focus: [520, 1010], zoom: 1.24, move: 'drift' }, hall({ fire: null, from: [1010, 1100] }, (fr, t, F, sh) => one(fr, t, F.D, 470, ...BIG, { keys: [[sh.t0 - 0.2, 'stand'], [sh.t0 + 0.6, COUNSEL]], speak: F.says('warning', 5, 9) })));
plate(['warning', 10, -0.15], { place: 'hall', ...both, focus: [560, 1120], zoom: 1.16, move: 'panR' }, hall({}, (fr, t, F) => {
  const e = F.event('turns-away'), v = travel(t, [[e - 0.05, 800], [e + 1, 945]], 150), w = walk(v.phase, { stride: 0.7 }), gone = t > e - 0.18;
  one(fr, t, F.D, 250, G, 1.05, { keys: [[e, COUNSEL], [e + 0.7, 'stand']], face: { brow: t > e + 0.2 ? 'stern' : 'calm' } });
  moon(fr, t, F, v.x, G, 1, WHOLE, { ...BARE, flip: !gone, seed: 5, keys: [[0, { j: { ...AWAY.j, ...(v.moving > 0.05 ? Object.fromEntries(Object.entries(w.j).map(([n, a]) => [n, a * v.moving])) : {}), head: -6 }, face: AWAY.face }]] });
}));

// ------------------------------------------------------------------ the curse
const rage = (F, t) => seg(t, F.event('rage') - 0.75, F.event('rage') + 0.15);
plate(['curse', 0], { place: 'hall', on: [500, ...BIG], shot: 'medium', focus: [530, 1000], zoom: 1.24, angle: 'low', move: 'push' }, hall((t, F) => ({ fire: null, from: [1010, 1100], anger: rage(F, t) }), (fr, t, F) => { const e = F.event('rage'); one(fr, t, F.D, 480, ...BIG, { keys: [[e - 0.85, 'stand'], [e, SWELL]], face: { brow: 'stern', open: 1 } }); }), CUT);
plate(['curse', 5], { place: 'hall', focus: [540, 1070], zoom: 1.1, shot: 'wide', group: true, move: 'pull' }, hall({ anger: 1, size: 190 }, (fr, t, F) => {
  const e = F.event('curse-strikes'), k = seg(t, e, e + 0.8), [, b] = F.curse.at(t); disc(fr, F.C, b, lerp(WHOLE, 0.6, k), { ill: seg(t, e, e + 0.5) }); F.curse.draw(fr, t);
}));
plate(['curse', 12, -0.12], { place: 'hall', focus: [560, 1000], zoom: 1.26, shot: 'medium', angle: 'dutch', move: 'push' }, hall({ fire: null, from: [80, 1100], anger: 0.8 }, (fr, t, F) => {
  const e = F.event('wasting'), k = seg(t, e - 0.1, e + 0.9); moon(fr, t, F, 580, ...BIG, lerp(0.6, HALF, k), { ...TURNED, ...BARE, size: 170, ill: 1, keys: [[e - 0.3, { j: { torso: -12, head: -10, armF: -30, foreF: -40, armB: 24, foreB: -14 }, face: { brow: 'sad' } }], [e + 0.7, HANDS]], face: { brow: 'sad', open: 1 } });
}));

// ------------------------------------------------------------------ the light goes
plate(['wane', 0, -0.05], { place: 'heaven', on: [500, ...BIG], shot: 'medium', focus: [540, 1000], zoom: 1.2, move: 'pull' }, sky((t, F) => ({ ...FROM(560, 800), light: litOf(HALF) }), (fr, t, F, sh) => moon(fr, t, F, 520, ...BIG, HALF, { ...BARE, size: 170, ill: 0.5, keys: [[sh.t0, 'stand'], [sh.t0 + 1, HANDS]] })), FADE);
plate(['wane', 6, -0.12], { place: 'heaven', focus: [540, 960], zoom: 1.06, shot: 'establish', move: 'push' }, sky((t, F) => ({ ...FROM(620), light: 1 - nights(F, t) * 0.92, turn: nights(F, t) * 0.4 + 0.001 }), (fr, t, F) => {
  const k = nights(F, t); phaseArc(fr, fr.ctx, { cx: 540, cy: 1000, rx: 370, ry: 540, a0: -Math.PI * 0.97, a1: -Math.PI * 0.03, n: 7, from: HALF - 0.1, to: GONE, r: 62, shown: 7 * k });
  moon(fr, t, F, 540, G, 0.95, lerp(HALF - 0.08, SLIVER, k), { ...BARE, ill: 0.4, keys: [[F.event('night-1'), 'stand'], [F.event('night-2') + 1, WEAK]] });
}));
function nights(F, t) { return (seg(t, F.event('night-1') - 0.1, F.event('night-1') + 0.35) + seg(t, F.event('night-2') - 0.1, F.event('night-2') + 0.35) + seg(t, F.word('wane', 9) - 0.1, F.word('wane', 9) + 0.6)) / 3; }

// ------------------------------------------------------------------ and the earth with him
plate(['world', 0], { place: 'fields', shot: 'establish', focus: [540, 960], zoom: 1.06, move: 'panR' }, field((t, F) => { const k = seg(t, F.event('withers') - 0.7, F.event('withers') + 1.1); return { wilt: k, phase: lerp(HALF, 0.88, k) }; }, (fr, t, F) => {
  const k = seg(t, F.event('withers') - 0.2, F.event('withers') + 1); one(fr, t, F.man, 220, G, 0.85, { keys: [[F.event('withers') - 0.4, 'stand'], [F.event('withers') + 0.5, 'lookUp']] }); cow(fr, t, F.cow, 700, G + 10, 0.98, 0.2 * k, {});
}), FADE);
plate(['world', 8, -0.2], { place: 'fields', focus: [540, 1300], zoom: 1.35, shot: 'close', move: 'push' }, field({ wilt: 1, phase: 0.88, side: -1, ground: 1540 }, (fr, t, F) => {
  const e = F.event('sprout-falls'); [[250, 0.3, 3], [810, 0.45, 8], [530, 0, 5]].forEach(([x, dt, s], i) => { const k = smooth(inv(e - 0.9 - dt, e + 0.35 - dt * 0.4, t)); at(fr.ctx, x, 1600 + (i === 2 ? 40 : 0), (c) => sprout(c, i === 2 ? 560 : 430, k, t, s)); });
}));
plate(['world', 13, -0.12], { place: 'fields', focus: [540, 1180], zoom: 1.24, shot: 'full', move: 'drift' }, field({ wilt: 1, phase: 0.92 }, (fr, t, F) => {
  const e = F.event('beast-sinks'), k = seg(t, e - 0.5, e + 0.5); cow(fr, t, F.cow, 740, G, 1.4, 0.55 + 0.45 * seg(t, e - 0.9, e + 0.4), { lie: 0.42 * k, flip: true });
  one(fr, t, F.man, 265, G + 10, 1, { keys: [[e - 0.4, DOWN], [e + 0.5, { j: { thighF: -88, shinF: 92, thighB: 20, shinB: 98, footB: -70, torso: 18, head: 16, armB: 6, foreB: -20, armF: -64, foreF: -18 }, face: { brow: 'sad', open: 0.6, lookY: 0.6 } }]] });
}));

// ------------------------------------------------------------------ the gods plead
plate(['gods', 0], { place: 'hall', ...both, focus: [540, 1090], zoom: 1.12, move: 'panL' }, hall({ anger: 0.25 }, (fr, t, F, sh) => {
  const e = F.event('gods-come'); [0, 1, 2, 3].forEach((k, i) => { const v = travel(t, [[sh.t0 - 0.7, 880 + i * 86], [e + 0.15, 690 + i * 84]], 150), w = walk(v.phase, { stride: 0.9 }); one(fr, t, F.V[k], v.x, G + (i % 2 ? -46 : 0), 0.95, { ...BARE, flip: true, seed: 40 + k, keys: [[0, { j: Object.fromEntries(Object.entries(w.j).map(([n, a]) => [n, a * v.moving])), face: { brow: 'sad', open: 1 } }]] }); });
  one(fr, t, F.D, 230, G, 1.05, { keys: 'stand', face: { brow: 'stern' } });
}), CUT);
plate(['gods', 6], { place: 'hall', ...both, focus: [560, 1140], zoom: 1.24, move: 'push' }, hall({ anger: 0.25 }, (fr, t, F) => {
  const e = F.event('gods-bow'); [[1, 900, -50, 0.12], [2, 960, 0, 0.2]].forEach(([k, x, dy, d]) => one(fr, t, F.V[k], x, G + dy, 0.95, { ...BARE, flip: true, seed: 40 + k, keys: [[e - 0.6 + d, 'namaste'], [e + 0.1 + d, 'bow']] })); F.plea.draw(fr, t);
}));
plate(['word', 0], { place: 'hall', on: [480, ...BIG], shot: 'medium', focus: [530, 1000], zoom: 1.28, angle: 'low', move: 'rise' }, hall({ fire: null, from: [1010, 1100], anger: 0.5 }, (fr, t, F) => one(fr, t, F.D, 480, ...BIG, { keys: [[F.word('word', 2) - 0.3, 'stand'], [F.word('word', 3) + 0.1, SWELL]], face: { brow: 'stern', open: 1 }, speak: F.says('word', 3, 6) })));
plate(['word', 6, -0.1], { place: 'hall', ...both, focus: [540, 1100], zoom: 1.12, move: 'pull' }, hall((t, F) => ({ size: 190, anger: 0.5 + 0.5 * seg(t, F.event('word-seals') - 0.1, F.event('word-seals') + 0.2) }), (fr, t, F) => {
  const e = F.event('word-seals'); one(fr, t, F.D, 240, G, 1.05, { keys: [[e - 0.5, SWELL], [e, REFUSE]], face: { brow: 'stern', open: 1 } });
  [0, 1, 2, 3].forEach((k, i) => one(fr, t, F.V[k], 760 + i * 68, G + (i % 2 ? -46 : 0), 0.95, { ...BARE, flip: true, seed: 40 + k, keys: [[e - 0.2 + i * 0.05, 'namaste'], [e + 0.5 + i * 0.05, DOWN]] }));
}));

// ------------------------------------------------------------------ the way to Prabhasa
const DIM = 0.6; // what light there is when it is not his
plate(['brahma', 0], { place: 'heaven', ...both, move: 'push' }, sky({ ...FROM(560), light: DIM }, (fr, t, F) => {
  const e = F.event('way-shown'); moon(fr, t, F, 290, G, 0.98, SLIVER, { ...BARE, ill: 0.3, keys: [[e - 2, WEAK], [e - 0.6, 'namaste']] }); one(fr, t, F.B, 800, G, 1.02, { ...TURNED, keys: [[e - 0.5, 'stand'], [e + 0.2, 'bless']] });
}), FADE);
plate(['brahma', 5, -0.05], { place: 'heaven', on: [600, ...BIG], shot: 'medium', focus: [590, 1010], zoom: 1.2, move: 'drift' }, sky({ ...FROM(90, 900), light: 0.6 }, (fr, t, F) => { const e = F.event('way-shown'); one(fr, t, F.B, 620, ...BIG, { ...TURNED, keys: [[e - 0.5, 'stand'], [e + 0.25, WAY]], speak: F.says('brahma', 9, 10) }); }));
plate(['brahma', 9, -0.05], { place: 'confluence', shot: 'establish', focus: [540, 960], zoom: 1.04, move: 'push' }, (fr, t, F, sh) => { frame(fr, sh, t); riverMouth(fr, t, { run: inv(sh.t0 - 0.2, F.event('waters-meet') + 0.25, t), light: 0.35 }); }, FADE);
plate(['brahma', 17, -0.05], { place: 'heaven', ...both, zoom: 1.18, focus: [540, 1130], move: 'pull' }, sky({ ...FROM(560), light: DIM }, (fr, t, F) => { const [p] = [F.goes.at(t)]; disc(fr, F.C, p, SLIVER, { ill: 0.3 }); F.goes.draw(fr, t); shaded(fr, F.C, p, SLIVER); }), CUT);

// ------------------------------------------------------------------ six months by the sea
const LINGA = [760, 1600, 250];
const sandLinga = (fr, t, made = 1, s = LINGA) => at(fr.ctx, s[0], s[1], (c) => clayLinga(fr, c, s[2], t, { made, garland: made >= 1 ? 1 : 0, glow: 0.5 }));
const night = (o = {}) => ({ disc: false, moon: [700, 560], phase: GONE, light: 0.42, ...o });
plate(['tapas', 0], { place: 'sea', focus: [540, 1080], zoom: 1.12, shot: 'wide', move: 'push' }, shore(night(), (fr, t, F, sh) => {
  const e = F.event('sits'), v = travel(t, [[sh.t0 - 0.5, 90], [e - 0.55, 330]], 150), w = walk(v.phase, { stride: 0.7 }), going = Object.fromEntries(Object.entries(w.j).map(([n, a]) => [n, a * v.moving]));
  sandLinga(fr, t); moon(fr, t, F, v.x, G + 20, 1, SLIVER, { ...BARE, keys: t < e - 0.5 ? [[0, { j: { ...going, head: 8 }, face: { brow: 'sad', open: 0.7 } }]] : [[e - 0.5, { j: { head: 8 }, face: { brow: 'sad', open: 0.7 } }], [e + 0.35, 'kneelPray']] });
}, { dark: 0.2 }), FADE);
plate(['tapas', 6, -0.1], { place: 'sea', shot: 'establish', focus: [540, 960], zoom: 1.05, move: 'rise' }, shore((t, F, sh) => night({ turn: 0.02 + 0.75 * smooth(inv(sh.t0 - 0.2, sh.t1 + 0.4, t)), light: 0.4 + 0.12 * Math.sin((t - sh.t0) * TAU * 1.4) }), (fr, t, F) => {
  sandLinga(fr, t, 1, [650, 1580, 130]); moon(fr, t, F, 430, 1580, 0.62, lerp(SLIVER, GONE, seg(t, F.word('tapas', 6), F.word('tapas', 10))), { ...BARE, keys: 'tapas' });
}, { dark: 0.2 }));
plate(['tapas', 11, -0.1], { place: 'sea', on: [430, ...BIG], focus: [540, 1010], zoom: 1.22, shot: 'medium', move: 'push' }, shore(night({ moon: [1000, 760], light: 0.45 }), (fr, t, F, sh) => {
  const e = F.event('mantra'), c = fr.ctx; for (let k = 0; k < 2; k++) { const q = inv(sh.t0 + 0.1 + k * 0.7, sh.t0 + 3.4 + k * 0.7, t); glowText(fr, c, ['ॐ त्र्यम्बकं यजामहे', 'सुगन्धिं पुष्टिवर्धनम्'][k], 540, 500 - 40 * q + k * 92, 62, { alpha: seg(t, sh.t0 + 0.1 + k * 0.7, e + 0.2 + k * 0.6) * 0.95 }); }
  moon(fr, t, F, 430, ...BIG, GONE, { ...BARE, size: 160, most: 0.4, keys: 'namaste', face: { open: 0 }, speak: F.says('tapas', 11, 15) });
}, { dark: 0.2 }));

// ------------------------------------------------------------------ Shiva
const come = (F, t) => seg(t, F.event('shiva-comes') - 0.25, F.event('shiva-comes') + 0.6);
plate(['shiva', 0, -0.55], { place: 'sea', on: [430, ...BIG], focus: [500, 960], zoom: 1.45, shot: 'close', move: 'drift' }, shore((t, F) => night({ moon: [1000, 760], light: 0.35 + 0.6 * seg(t, F.word('shiva', 0) - 0.2, F.word('shiva', 1) + 0.1) }), (fr, t, F) => {
  const e = F.word('shiva', 0); moon(fr, t, F, 430, ...BIG, GONE, { ...BARE, size: 160, most: 0.5 - 0.4 * seg(t, e - 0.2, e + 0.6), keys: [[e - 0.1, 'namaste'], [e + 0.6, { j: { armB: -25, foreB: -114, armF: 25, foreF: 137, head: -14, torso: -4 }, face: { brow: 'lift', lookY: -0.7 } }]], face: { open: seg(t, e, e + 0.35) } });
}));
plate(['shiva', 1, -0.05], { place: 'sea', shot: 'establish', focus: [540, 960], zoom: 1.05, divine: true, move: 'rise' }, shore((t, F) => night({ light: 0.3 + 0.66 * come(F, t) }), (fr, t, F) => {
  const k = come(F, t), c = fr.ctx; glowDisc(fr, c, 680, 640, 900 * k + 1, '#cfe4ff', 0.6 * k); haloRings(c, 670, 560, 330 + 70 * k, t, { alpha: 0.6 * k, color: '#fff0c8' });
  if (k > 0) one(fr, t, F.Sh, 660, 1340, 1.5, { ...TURNED, aloft: true, alpha: k, moon: 0 }); sandLinga(fr, t, 1, [430, 1590, 110]); moon(fr, t, F, 210, 1580, 0.64, GONE, { ...BARE, most: 0.25, keys: 'kneelPray', face: { open: 1, lookY: -0.8 } });
}));
/** The two on the sand: his palm is laid on the dark disc. touch: 0..1, how far the hand has gone to it. */
function healing(fr, t, F, phase, ill, touch, { rise = 0 } = {}) {
  const a = player(F.C, 330, G + 20, 1, { ...BARE, keys: 'kneelPray', face: { open: 0.9, lookY: -0.5 } }), pose = poseOf(a, t), b = { at: F.C.point(pose, 'head', [2, -62]), r: 150 };
  const s = player(F.Sh, 745, G + 10, 1.08, { ...TURNED, moon: 0, face: { lookY: 0.5 } }), p = poseOf(s, t), rim = [b.at[0] + b.r * 1.02, b.at[1] - 46];
  disc(fr, F.C, pose, phase, { ill }); put(fr, a, pose); shaded(fr, F.C, pose, phase, 0.3); put(fr, s, { ...reach(F.Sh, p, 'F', between(F.Sh.point(p, 'handF', PALM), rim, touch)), hands: { F: 'open' } });
  return { rim, c: b.at, r: b.r };
}
plate(['shiva', 4, -0.1], { place: 'sea', ...both, focus: [540, 1140], zoom: 1.26, move: 'drift' }, shore(night({ moon: [900, 700], light: 0.8 }), (fr, t, F, sh) => {
  const e = F.event('curse-holds'), k = seg(t, e - 0.75, e), h = healing(fr, t, F, GONE, 0, k), c = fr.ctx, flare = seg(t, e - 0.05, e + 0.1) * (1 - 0.45 * seg(t, e + 0.2, e + 1));
  c.beginPath(); c.arc(...h.c, h.r * 1.03, 0, TAU); c.strokeStyle = rgba('#e0321e', 0.35 + 0.65 * flare); c.lineWidth = 8 + 12 * flare; c.stroke(); glowDisc(fr, c, ...h.c, h.r * 1.7, '#ff4a2a', 0.5 * flare + 0.12); // the word is there, and holds
}), CUT);
plate(['shiva', 11, -0.1], { place: 'sea', ...both, focus: [545, 1100], zoom: 1.34, move: 'push' }, shore(night({ moon: [900, 700], light: 0.9 }), (fr, t, F) => {
  const e = F.event('curse-turns'), k = seg(t, e - 0.15, e + 0.75), h = healing(fr, t, F, lerp(1.0, 1.22, k), 0, 1), c = fr.ctx, a0 = -0.4, sweep = TAU * k;
  c.lineWidth = 11; c.beginPath(); c.arc(...h.c, h.r * 1.03, a0 + sweep, a0 + TAU); c.strokeStyle = 'rgba(224,50,30,0.75)'; if (k < 1) c.stroke(); if (k > 0) { c.beginPath(); c.arc(...h.c, h.r * 1.03, a0, a0 + sweep); c.strokeStyle = '#ffe2a0'; c.stroke(); } // red goes to gold, all the way round
  const q = [h.c[0] + Math.cos(a0 + sweep) * h.r * 1.03, h.c[1] + Math.sin(a0 + sweep) * h.r * 1.03]; if (k > 0 && k < 1) glowDisc(fr, c, ...q, 130, '#fff0c0', 1.2); glowDisc(fr, c, ...h.c, h.r * 2.2, '#ffe8b0', 0.45 * k);
}));

// ------------------------------------------------------------------ a fortnight, and a fortnight
const FORT = { cx: 540, cy: 980, rx: 365, ry: 500, r: 58, n: 8 };
const fortnight = (from, to, ev, line) => sky((t, F) => ({ ...FROM(600), light: lerp(litOf(from), litOf(to), seg(t, F.event(ev) - 0.9, F.event(ev) + 0.7)) * 0.75 + 0.25 }), (fr, t, F, sh) => {
  const k = seg(t, sh.t0 + 0.1, F.event(ev) + 0.75), grows = to > from && to > 1; phaseArc(fr, fr.ctx, { ...FORT, from, to, shown: 8 * k, bright: grows ? 7 : 0 });
  moon(fr, t, F, 540, G, 1, lerp(from, to, k), { ...BARE, most: 0.4, keys: grows ? [[sh.t0, 'stand'], [F.event(ev) + 0.4, OPEN]] : [[sh.t0, 'stand'], [F.event(ev) + 0.5, { j: { head: 9, armF: -8, foreF: -12, armB: 8, foreB: -8 }, face: { brow: 'calm', open: 0.6 } }]] });
});
plate(['boon', 0, -0.1], { place: 'heaven', shot: 'establish', focus: [540, 980], zoom: 1.08, move: 'panR' }, fortnight(0.5, 1, 'wanes'), FADE);
plate(['boon', 4, -0.1], { place: 'heaven', shot: 'establish', focus: [540, 980], zoom: 1.08, move: 'panL' }, fortnight(1, 1.5, 'waxes'), CUT);
plate(['boon', 9, -0.1], { place: 'fields', shot: 'establish', focus: [540, 960], zoom: 1.06, move: 'pull' }, field((t, F, sh) => { const k = inv(sh.t0 - 0.2, sh.t1 + 0.2, t); return { wilt: 1 - seg(t, sh.t0, sh.t0 + 1.1), phase: 1.1 + 0.9 * k }; }, (fr, t, F, sh) => { one(fr, t, F.man, 220, G, 0.85, { keys: 'lookUp' }); cow(fr, t, F.cow, 690, G + 10, 1, 1 - seg(t, sh.t0, sh.t0 + 1.2)); }), FADE);

// ------------------------------------------------------------------ Somnath
plate(['somnath', 0, -0.05], { place: 'sea', ...both, focus: [560, 1120], zoom: 1.2, move: 'push' }, shore({ disc: false, moon: [900, 640], phase: WHOLE, light: 0.85 }, (fr, t, F) => {
  const e = F.event('stays'), k = seg(t, e - 0.75, e + 0.1), c = fr.ctx; moon(fr, t, F, 300, G + 20, 1, 0.38, { ...BARE, most: 0.2, keys: 'kneelPray' });
  if (k > 0) { c.save(); c.globalAlpha = k; at(c, 720, 1610, (d) => stoneLinga(fr, d, 560, t, { offered: 9, name: k > 0.5 })); c.restore(); } if (k < 1) one(fr, t, F.Sh, 740, G + 10, 1.08, { ...TURNED, moon: 0, alpha: 1 - k, keys: 'bless' }); glowDisc(fr, c, 730, 1220, 620, '#e8f2ff', 1.3 * Math.sin(k * Math.PI));
}), FADE);
plate(['somnath', 6, -0.05], { place: 'temple', shot: 'establish', focus: [540, 940], zoom: 1.05, move: 'rise' }, shore((t, F, sh) => ({ temple: 0.15 + 0.85 * seg(t, sh.t0, F.word('somnath', 9) + 0.2), moon: [235, 400], r: 120, phase: 0.42, spire: [610, 0.92] }), (fr, t, F) => {
  fr.appear(fr.ctx, 'shiva', 640, 760, 260); one(fr, t, F.woman, 300, 1610, 0.5, { keys: 'namaste' }); one(fr, t, F.man, 215, 1610, 0.53, { keys: 'namaste', seed: 9 }); for (let k = 0; k < 6; k++) diya(fr, fr.ctx, 440 + k * 92, 1640 + (k % 2) * 26, 24, t, 60 + k);
}), FADE);
plate(['somnath', 11, -0.1], { place: 'heaven', shot: 'establish', focus: [540, 960], zoom: 1.05, move: 'push' }, sky({ ground: null, light: 0.6, from: [540, 900] }, (fr, t, F, sh) => {
  const c = fr.ctx, e = F.event('first-lamp'), n = seg(t, sh.t0, F.word('somnath', 12) + 0.4) * 11, k = seg(t, e - 0.35, e + 0.3);
  for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + ((i + 1) / 12) * TAU, on = clamp(n - i); if (on <= 0) continue; c.save(); c.globalAlpha = on * (1 - 0.35 * k); at(c, 540 + Math.cos(a) * 380, 900 + Math.sin(a) * 500, (d) => stoneLinga(fr, d, 176, t, { leaves: 0, name: false, glow: 0.6 * on })); c.restore(); }
  at(c, 540, lerp(480, 1080, k), (d) => stoneLinga(fr, d, lerp(176, 430, k), t, { leaves: k > 0.5 ? 3 : 0, offered: Math.round(12 * k), glow: 0.6 })); // the first of the twelve comes forward
}), FADE);

// ------------------------------------------------------------------ Prabhasa: where the light came back
plate(['prabhasa', 0], { place: 'sea', on: [520, G + 40, 1.2], focus: [540, 1040], zoom: 1.12, shot: 'full', move: 'pull' }, shore((t, F) => { const k = seg(t, F.word('prabhasa', 4) - 0.3, F.event('light-back') + 0.5); return { disc: false, moon: [580, 700], phase: lerp(1.08, 1.5, k), light: 0.25 + 0.75 * k }; }, (fr, t, F) => {
  const e = F.event('light-back'), k = seg(t, F.word('prabhasa', 4) - 0.3, e + 0.5); moon(fr, t, F, 540, G + 40, 1.2, lerp(1.08, 1.5, k), { ...BARE, most: 0.4, size: 170, keys: [[e - 1.2, 'stand'], [e + 0.2, OPEN]] });
}), FADE);
plate(['prabhasa', 7, -0.1], { place: 'confluence', shot: 'establish', focus: [540, 960], zoom: 1.04, move: 'pull' }, (fr, t, F, sh) => {
  const e = F.word('prabhasa', 13), k = seg(t, sh.t0, e + 0.2), c = fr.ctx; frame(fr, sh, t); riverMouth(fr, t, { light: 0.4 + 0.6 * k }); c.save(); c.globalCompositeOperation = 'screen'; for (let i = 0; i < 3; i++) { const q = ((t * 0.32 + i / 3) % 1), g = c.createRadialGradient(560, 1280, 0, 560, 1280, 200 + q * 900); g.addColorStop(0, 'rgba(255,232,170,0)'); g.addColorStop(0.8, `rgba(255,232,170,${0.3 * k * (1 - q)})`); g.addColorStop(1, 'rgba(255,232,170,0)'); c.fillStyle = g; c.fillRect(-300, -300, W + 600, H + 600); } c.restore(); glowDisc(fr, c, 560, 1290, 560, '#ffecb4', 0.8 * k);
  at(c, 590, 1350, (d) => moonDisc(fr, d, 74, WHOLE, { glow: 0.9 * k })); // seen from there, he is the light on the water
}, FADE);

// ------------------------------------------------------------------ the crescent
const HAIR = [26, -148];
plate(['crescent', 0, -0.05], { place: 'sea', ...both, focus: [540, 1080], zoom: 1.14, move: 'panR' }, shore({ disc: false, moon: [900, 640], light: 0.9 }, (fr, t, F, sh) => {
  const e = F.word('crescent', 4), p = moon(fr, t, F, 300, G, 1, WHOLE, { ...BARE, keys: 'namaste' }), k = seg(t, e - 0.35, e + 0.7), c = fr.ctx; one(fr, t, F.Sh, 760, G, 1.08, { ...TURNED, moon: 0, keys: [[e - 0.8, 'stand'], [e, COUNSEL]], face: { lookY: -0.2 * k } });
  const [x, y] = F.C.point(p, 'head', [2, -62]); if (k > 0) at(c, lerp(x, 540, k), lerp(y, 640, k) - 90 * Math.sin(k * Math.PI), (d) => { d.rotate(0.3 * k); glowDisc(fr, d, 0, 0, 150, '#fff2cc', 0.6); moonDisc(fr, d, lerp(150, 60, k), 0.88, { beads: false, id: null, whole: false, glow: 0.5 }); });
}), CUT);
plate(['crescent', 7, -0.15], { place: 'sea', on: [600, ...BIG], shot: 'close', focus: [580, 960], zoom: 1.4, move: 'push' }, shore({ disc: false, moon: [960, 640], light: 1 }, (fr, t, F, sh) => {
  const e = F.event('crescent-set'), set = t >= e, p = one(fr, t, F.Sh, 600, ...BIG, { ...TURNED, moon: set ? 1 : 0, face: { open: 0.8 } }), [x, y] = F.Sh.point(p, 'crown', HAIR), k = smooth(inv(sh.t0 - 0.1, e, t)), c = fr.ctx, u = 1.55;
  if (!set) at(c, lerp(130, x, k), lerp(420, y, k) - 60 * Math.sin(k * Math.PI), (d) => { glowDisc(fr, d, 0, 0, 150, '#fff2cc', 0.6); moonDisc(fr, d, lerp(64, 20 * u, k), 0.88, { beads: false, id: null, whole: false, glow: 0.5 }); });
  const g = set ? 1 - 0.55 * seg(t, e, e + 0.9) : 0; if (g) { glowDisc(fr, c, x, y, 260, '#fff4d0', 0.7 * g); haloRings(c, x, y, 60 + 150 * seg(t, e, e + 0.9), t, { alpha: 0.7 * (1 - seg(t, e, e + 1)), color: '#fff0c8', rings: 2 }); }
}));

// ------------------------------------------------------------------ and truly: twenty-seven stars
const ROUND = { cx: 540, cy: 830, rx: 420, ry: 500 };
const inside = (i, r = 0.76) => { const [x, y] = mansionAt(i, ROUND); return [lerp(ROUND.cx, x, r), lerp(ROUND.cy, y, r)]; };
const stars = (o, draw) => sky({ ground: null, light: 0.8, from: [540, 900], ...o }, draw);
plate(['truly', 0], { place: 'heaven', shot: 'establish', focus: [540, 930], zoom: 1.05, move: 'push' }, stars({}, (fr, t, F, sh) => {
  const pos = 27 * smooth(inv(F.word('truly', 3) - 0.3, F.word('truly', 14) + 0.2, t)), c = fr.ctx; starRound(fr, c, t, { ...ROUND, pos, show: seg(t, sh.t0, sh.t0 + 0.9), size: 25 }); at(c, ...inside(pos), (d) => moonDisc(fr, d, 62, 0.5 + pos / 27, { beads: false, glow: 0.9 }));
  at(c, ROUND.cx, ROUND.cy, (d) => { d.beginPath(); d.arc(0, 0, 118, 0, TAU); d.fillStyle = '#27506e'; d.fill(); d.strokeStyle = '#1a1420'; d.lineWidth = 5; d.stroke(); d.save(); d.clip(); for (const [x, y, w, h] of [[-46, -34, 60, 44], [40, 24, 56, 50], [-16, 72, 66, 30], [58, -66, 40, 26]]) { d.beginPath(); d.ellipse(x, y, w, h, 0.4, 0, TAU); d.fillStyle = '#5a7a4a'; d.fill(); d.strokeStyle = 'rgba(20,16,30,0.6)'; d.lineWidth = 3; d.stroke(); } d.restore(); }); // the earth he goes round
}), FADE);
plate(['truly', 16, -0.1], { place: 'heaven', shot: 'close', focus: [540, 440], zoom: 1.9, move: 'panR' }, stars({}, (fr, t, F) => {
  const pos = seg(t, F.word('truly', 17) - 0.1, F.word('truly', 17) + 0.35) + seg(t, F.word('truly', 19) - 0.05, F.event('new-star') + 0.1) - 1, c = fr.ctx; starRound(fr, c, t, { ...ROUND, pos: pos + 0.001, size: 40 }); at(c, ...inside(pos, 0.8), (d) => moonDisc(fr, d, 62, 0.4 + 0.03 * pos, { beads: false, glow: 0.8 }));
}), CUT);
plate(['truly', 21, -0.1], { place: 'heaven', shot: 'establish', focus: [540, 960], zoom: 1.04, move: 'pull' }, stars({}, (fr, t, F) => {
  const c = fr.ctx, e = F.event('wives-ring'), k = seg(t, F.word('truly', 23) - 0.35, e + 0.1); starRound(fr, c, t, { ...ROUND, pos: 27, all: 1, show: 1 - 0.8 * k, size: 26 });
  at(c, ROUND.cx, ROUND.cy, (d) => moonDisc(fr, d, 180, WHOLE, { glow: 0.7 })); if (k > 0) for (let i = 0; i < MANSIONS; i++) { const [x, y] = mansionAt(i, ROUND), q = clamp(k * 2 - (i / MANSIONS)); if (q <= 0) continue; one(fr, t, i === 3 ? F.R : F.N[i > 3 ? i - 1 : i], x, y + 95, 0.27, { aloft: true, alpha: q, flip: x > 540, seed: 60 + i }); }
}), CUT);

// ------------------------------------------------------------------ tonight
plate(['ask', 0], { place: 'sea', shot: 'wide', focus: [540, 1010], zoom: 1.12, move: 'push' }, shore({ moon: [640, 560], r: 210, phase: 0.3 }, (fr, t, F) => { one(fr, t, F.man, 250, 1590, 0.86, { keys: [[F.word('ask', 2), 'stand'], [F.word('ask', 3) + 0.2, 'lookUp']] }); one(fr, t, F.woman, 470, 1590, 0.82, { keys: [[F.word('ask', 2) + 0.1, 'stand'], [F.word('ask', 3) + 0.3, 'lookUp']], seed: 8 }); }), FADE);
plate(['ask', 8, -0.15], { place: 'heaven', shot: 'close', focus: [540, 900], zoom: 1.1, move: 'drift' }, sky({ ground: null, light: 0.6, from: [540, 860] }, (fr, t, F) => {
  const k = seg(t, F.word('ask', 12) - 0.1, F.word('ask', 13) + 0.15); at(fr.ctx, 540, 850, (d) => moonDisc(fr, d, 300, lerp(0.7, 1.3, k), { glow: 0.8 })); // the left half lit, then the right
}));

// ------------------------------------------------------------------ the curtain call
function curtainCall(fr, t, F, sh, close) {
  const c = fr.ctx; frame(fr, sh, t);
  c.fillStyle = gradient(c, 0, 0, 0, H, [[0, '#0a1030'], [0.45, '#25306c'], [0.8, '#3a2a56'], [1, '#160e20']]); c.fillRect(-200, -200, W + 400, H + 400);
  at(c, 540, 600, (d) => moonDisc(fr, d, 170, WHOLE, { glow: 0.6 })); [[190, 480], [330, 640], [750, 640], [890, 480], [250, 760], [830, 760]].forEach(([x, y], k) => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y - 26); c.strokeStyle = 'rgba(20,14,24,0.8)'; c.lineWidth = 3; c.stroke(); at(c, x, y, (d) => starLamp(fr, d, 26, 1, drift(k, t, 0.4) * 0.2)); });
  garland(c, t, { y: 150, sag: 50, swags: 4, seed: 9 }); boards(c, 1090, { color: '#4a2a14' });
  for (let k = 0; k < 9; k++) diya(fr, c, 70 + k * 117, 1520, 34, t, 90 + k);
  [[F.D, 160, false], [F.C, 370, false], [F.Sh, 560, false], [F.R, 750, true], [F.B, 940, true]].forEach(([rig, x, flip], i) => puppet(fr, rig, i === 2 ? 'bless' : 'namaste', t, x, 1090, 0.58, { seed: 80 + i, halo: 0.3, flip, ...(i === 2 ? {} : BARE) }));
  c.setTransform(1, 0, 0, 1, 0, 0); sideDrapes(fr, c, t, { open: 0.86 }); pelmet(c, { mono: null }); if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', zoom: 1.02, move: 'pull', amount: 0.3 }, (fr, t, F, sh) => curtainCall(fr, t, F, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', zoom: 1.08, move: 'push', amount: 0.3 }, (fr, t, F, sh) => curtainCall(fr, t, F, sh, smooth(inv(F.event('curtain-moves'), F.event('curtain-moves') + 1.7, t))));

// ------------------------------------------------------------------ the film
export default film({
  seed: 20261226,
  plates,
  cast: (F) => {
    const R = rigs(), { C, D, B, V, R: Ro } = R, E = F.event;
    /** A mouth that says words i to j of a line. */
    const says = (line, i, j) => lips(Array.from({ length: j - i + 1 }, (_, k) => { const a = F.word(line, i + k); let b = a + 0.4; try { b = F.word(line, i + k + 1); } catch { /* the last word */ } return { start: a, end: Math.min(b, a + 0.55) }; }));
    const g = E('lotus-given'), c = E('curse-strikes'), b = E('gods-bow'), r = E('refuge');
    return {
      ...R, says,
      gift: give({ by: player(C, 450, G, 1, { ...BARE }), to: player(Ro, 830, G, 0.96, { ...TURNED, ...BARE, face: { smile: 0.25 } }), what: 'lotus', start: g - 0.7, meet: g + 0.1, end: g + 1.1 }),
      curse: curse({ by: player(D, 230, G, 1.02, { keys: [[0, SWELL]], face: { brow: 'stern', open: 1 } }), to: player(C, 850, G, 0.98, { ...TURNED, ...BARE }), start: c - 1.05, strike: c }),
      plea: bowTo({ by: player(V[0], 800, G, 0.95, { ...BARE, flip: true, seed: 40, keys: 'namaste' }), to: player(D, 250, G, 1.05, { keys: 'stand', face: { brow: 'stern' } }), how: 'palms', start: b - 0.6, down: b + 0.1 }),
      goes: bowTo({ by: player(C, 250, G, 0.98, { ...BARE, keys: 'namaste' }), to: player(B, 850, G, 1.02, { ...TURNED, keys: 'bless' }), how: 'palms', start: r - 0.55, down: r + 0.1 }),
    };
  },
});
