// केतकी का झूठ: why the Ketaki flower is never offered to Shiva. One narrator and a chain of plates
// that change on the narration's phrases; each plate is a stage picture (painted puppets on their
// stands, cut-outs on threads, a lamp-lit backdrop) with its one gesture, framed by the director.
// Every plate starts on a word of the narration (03_timeline.yaml and the takes' word timings).
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { POSES } from '../../theatre/rig/poses.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { shoot } from '../../theatre/stage/direct.mjs';
import { puppet } from '../../theatre/stage/puppet.mjs';
import { drawFigure } from '../../theatre/stage/actor.mjs';
import { curtains as curtainsFn, pelmet, sideDrapes } from '../../theatre/stage/curtain.mjs';
import { garland } from '../../theatre/stage/plate.mjs';
import { boards } from '../../theatre/sets/common.mjs';
import { cosmos, depths, heights, shrine } from '../../theatre/sets/cosmos.mjs';
import { fireColumn, ketakiFlower } from '../../theatre/props/column.mjs';
import { hang, glowDisc, gradient } from '../../theatre/props/sky.mjs';
import { diya } from '../../theatre/props/lamps.mjs';
import { pothi } from '../../theatre/props/celestial.mjs';
import { bolt } from '../../theatre/props/effects.mjs';
import { nagaraTemple } from '../../theatre/props/temple.mjs';
import { W, H } from '../../theatre/core/frame.mjs';
import { clamp, smooth, lerp, inv } from '../../theatre/core/math.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

const { plates, plate } = chain();

// ------------------------------------------------------------------ the film's own helpers

const FLOOR = 1600;  // the cloud floor of the field of the sky
const COL = 540;     // where the column of fire stands

/** Vishnu as the boar, digging: the boar is Vishnu, and says so to the continuity check. */
function boarAt(fr, S, t, x, y, s, { phase = t * 1.6, pitch = null, flip = false } = {}) {
  const d = CAST.dig(phase);
  const pose = { j: d.j, root: { x, y, scale: s, flip, rot: pitch ?? d.pitch * (flip ? -1 : 1) } };
  drawFigure(fr, S.boar, pose, { halo: 0.5, haloColor: '#a8c0ff', haloRadius: 18, shadow: 0 });
  fr.appear(fr.ctx, 'vishnu', x, y - 20 * s, 140 * s);
}

/** Brahma as the swan, flying: the swan is Brahma, and says so. */
function swanAt(fr, S, t, x, y, s, { phase = t * 1.4, rot = -14, flip = false } = {}) {
  const f = CAST.flap(phase);
  const pose = { j: f.j, root: { x, y: y + f.bob * s, scale: s, flip, rot } };
  drawFigure(fr, S.swan, pose, { halo: 0.5, haloColor: '#fff0c8', haloRadius: 18, shadow: 0 });
  fr.appear(fr.ctx, 'brahma', x, y - 30 * s, 150 * s);
}

/** The Ketaki flower at (x, y), turned by rot, s tall. */
function flowerAt(fr, t, x, y, s, { rot = 0, glow = 0.6, wilt = 0, seed = 3 } = {}) {
  const { ctx } = fr;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ketakiFlower(fr, ctx, s, t, { glow, wilt, seed });
  ctx.restore();
}

/** The canopy's hanging Ketaki flowers, for the shrine. */
const canopyFlowers = (fr, t) => (c, y) => {
  for (const [x, s] of [[400, 120], [540, 150], [680, 120]]) {
    c.save(); c.translate(x, y + s * 0.95 + Math.sin(t * 0.9 + x) * 4); c.rotate(Math.PI);
    ketakiFlower(fr, c, s, t, { glow: 0.4, seed: x });
    c.restore();
  }
};

const ANGRY = { brow: 'stern' };
const VISHNU_RAISE = { j: { ...POSES.stand.j, armF: -150, foreF: -30, armF2: -70, foreF2: -110 }, face: ANGRY };
const WRATH = { j: { ...POSES.stand.j, armF: -158, foreF: -16, head: -6 }, hold: { F: 'sword' }, face: ANGRY };
const POINT_ANGRY = { ...POSES.point, face: ANGRY };

// ------------------------------------------------------------------ the plates
// Each plate starts on a word of the narration: [line id, word index], cut 0.12 s before it.

// ---- the question: every flower falls on the linga but one
plate(['hook', 0, -0.6], { place: 'shrine', focus: [540, 1150], zoom: 1.05, move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  shrine(fr, t, { canopy: 0, fall: 1 });
});
plate(['hook', 6], { place: 'shrine', focus: [250, 1360], zoom: 1.7, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  shrine(fr, t, { canopy: 0, fall: 1 });
  // one flower set aside on the stone step, away from the linga
  flowerAt(fr, t, 230, 1470, 190, { rot: -0.5, glow: 0.4 });
});
plate(['hook', 10], { place: 'shrine', focus: [540, 1260], zoom: 1.25, move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  shrine(fr, t, { canopy: 0, fall: 0.6, glow: 0.3 });
  const { ctx } = fr;
  ctx.save(); ctx.translate(540, 1560); pothi(fr, ctx, 420, 'शिव पुराण', t, { glow: 0.8, open: 0.4 }); ctx.restore();
});

// ---- the story named: the flower hanging in the dark
plate(['title', 0, -0.25], { place: 'heights', focus: [540, 900], zoom: 1.15, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  heights(fr, t, { height: 2 });
  hang(fr.ctx, 540, 1000, 560, t, 4, (c) => { c.save(); c.translate(0, 300); ketakiFlower(fr, c, 300, t, { glow: 0.8 }); c.restore(); }, { swing: 1.6 });
});

// ---- the quarrel: who is the lord?
plate(['quarrel', 0, -0.3], { place: 'battle', on: [540, FLOOR, 0.95], group: true, shot: 'wide' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t);
  puppet(fr, S.brahma, [[0, 'stand'], [sh.t0 + 1.4, 'point']], t, 300, FLOOR, 0.95, { seed: 21 });
  puppet(fr, S.vishnu, [[0, 'stand'], [sh.t0 + 2.2, 'point']], t, 790, FLOOR, 0.95, { seed: 22, flip: true, haloColor: '#bcd0ff' });
}, { kind: 'dissolve', dur: 0.6 });
plate(['quarrel', 9], { place: 'battle', on: [360, FLOOR, 1.1], shot: 'medium', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t);
  // each strikes his own chest: "I am the lord"
  const me = { j: { ...POSES.stand.j, armF: -30, foreF: -128 }, face: ANGRY };
  puppet(fr, S.brahma, [[0, 'point'], [sh.t0 + 0.3, me]], t, 360, FLOOR, 1.1, { seed: 21 });
  puppet(fr, S.vishnu, [[0, 'point'], [sh.t0 + 1.1, me]], t, 820, FLOOR, 1.1, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});

// ---- the battle: the Pashupata aimed at Vishnu's chest
plate(['battle', 0, -0.3], { place: 'battle', on: [540, FLOOR, 0.95], group: true, shot: 'wide', angle: 'dutch', move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { wrath: 0.6 });
  puppet(fr, S.brahma, [[0, 'stand'], [sh.t0 + 0.8, 'shoot']], t, 290, FLOOR, 0.95, { seed: 21, hold: { F: 'bow' } });
  puppet(fr, S.vishnu, [[0, 'stand'], [sh.t0 + 1.4, VISHNU_RAISE]], t, 800, FLOOR, 0.95, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});
plate(['battle', 9], { place: 'battle', on: [330, FLOOR, 1.15], shot: 'medium', angle: 'dutch' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { wrath: 0.8 });
  const p = puppet(fr, S.brahma, 'shoot', t, 330, FLOOR, 1.15, { seed: 21, hold: { F: 'bow' } });
  puppet(fr, S.vishnu, [[0, VISHNU_RAISE]], t, 860, FLOOR, 1.15, { seed: 22, flip: true, haloColor: '#bcd0ff' });
  // the Pashupata drawn on the string, burning at its point
  const [hx, hy] = S.brahma.point(p, 'handF', [0, 20]);
  const k = smooth(inv(S.event('weapon-raised') - 0.6, S.event('weapon-raised') + 0.2, t));
  bolt(fr, fr.ctx, [hx - 120, hy], [hx + 60 + 80 * k, hy], t, 0.4 + 0.6 * k);
  glowDisc(fr, fr.ctx, hx + 60, hy, 140, '#ff6a2a', 0.6 * k);
});

// ---- the column of fire rises between them
plate(['column', 0, -0.3], { place: 'column', on: [540, FLOOR, 0.8], group: true, shot: 'wide', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const rise = smooth(inv(sh.t0 + 0.2, S.event('column-rise') + 0.4, t));
  cosmos(fr, t, { fire: rise });
  puppet(fr, S.brahma, [[0, 'shoot'], [sh.t0 + 1.0, 'lookUp']], t, 220, FLOOR, 0.8, { seed: 21, hold: { F: 'bow' } });
  puppet(fr, S.vishnu, [[0, VISHNU_RAISE], [sh.t0 + 1.2, 'lookUp']], t, 870, FLOOR, 0.8, { seed: 22, flip: true, haloColor: '#bcd0ff' });
  fireColumn(fr, fr.ctx, COL, t, { rise, y1: FLOOR + 120 });
}, { kind: 'flash', dur: 0.5 });
plate(['column', 8], { place: 'column', focus: [540, 760], zoom: 1.2, angle: 'low', move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
});
plate(['column', 10], { place: 'column', focus: [540, 360], zoom: 1.35, move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  // no top to be seen: the fire runs on into the dark above the stars
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
});

// ---- the weapons fall still
plate(['wonder', 0, -0.3], { place: 'column', on: [540, FLOOR, 0.9], group: true, shot: 'full', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.brahma, [[0, 'lookUp'], [S.event('weapons-fall'), 'stand']], t, 250, FLOOR, 0.9, { seed: 21 });
  puppet(fr, S.vishnu, [[0, 'lookUp'], [S.event('weapons-fall') + 0.2, 'stand']], t, 830, FLOOR, 0.9, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});
plate(['wonder', 3], { place: 'column', on: [800, FLOOR, 1.2], shot: 'close', move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.brahma, 'lookUp', t, 210, FLOOR, 1.2, { seed: 21 });
  puppet(fr, S.vishnu, 'lookUp', t, 860, FLOOR, 1.2, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});

// ---- the search: the boar goes down, the swan goes up
plate(['search', 0, -0.3], { place: 'column', on: [540, FLOOR, 0.85], group: true, shot: 'wide', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.brahma, [[0, 'stand'], [sh.t0 + 0.8, 'blessHigh']], t, 250, FLOOR, 0.85, { seed: 21 });
  puppet(fr, S.vishnu, [[0, 'stand'], [sh.t0 + 0.6, 'point']], t, 830, FLOOR, 0.85, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});
plate(['search', 5], { place: 'depths', focus: [540, 960], zoom: 1.05, move: 'sink' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const u = inv(sh.t0, sh.t1, t);
  depths(fr, t, { depth: u * 2 });
  fireColumn(fr, fr.ctx, COL, t, { y0: -400, y1: 2400, name: false });
  // the boar plunges head first along the column
  boarAt(fr, S, t, 330, 600 + u * 700, 1.3, { pitch: 70 });
}, { kind: 'dissolve', dur: 0.5 });
plate(['search', 12], { place: 'heights', focus: [540, 960], zoom: 1.05, move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const u = inv(sh.t0, sh.t1, t);
  heights(fr, t, { height: u * 2 });
  fireColumn(fr, fr.ctx, COL, t, { y0: -2400, y1: 2400, name: false });
  swanAt(fr, S, t, 780, 1400 - u * 700, 1.2, { rot: -28 });
}, { kind: 'dissolve', dur: 0.5 });

// ---- deep down, no root: the boar comes back tired
plate(['tired', 0, -0.3], { place: 'depths', focus: [460, 1000], zoom: 1.25, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const u = inv(sh.t0, sh.t1, t);
  depths(fr, t, { depth: 3 + u * 3 });
  fireColumn(fr, fr.ctx, COL, t, { y0: -400, y1: 2400, glow: 0.6 });
  boarAt(fr, S, t, 330, 1050, 1.35, { phase: t * 2.2 });
}, { kind: 'dissolve', dur: 0.5 });
plate(['tired', 8], { place: 'column', on: [800, FLOOR, 1.1], time: true, shot: 'full', angle: 'high' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.vishnu, [[0, 'stand'], [sh.t0 + 0.6, 'sitTired']], t, 800, FLOOR, 1.1, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});

// ---- high up, a falling flower
plate(['flower', 0, -0.3], { place: 'heights', focus: [700, 1000], zoom: 1.15, move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const u = inv(sh.t0, sh.t1, t);
  heights(fr, t, { height: 2 + u * 2 });
  fireColumn(fr, fr.ctx, COL, t, { y0: -2400, y1: 2400, name: false });
  swanAt(fr, S, t, 790, 1180 - u * 200, 1.15, { rot: -24 });
}, { kind: 'dissolve', dur: 0.5 });
plate(['flower', 5], { place: 'heights', focus: [760, 760], zoom: 1.3, move: 'sink' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const u = inv(sh.t0, sh.t1, t);
  heights(fr, t, { height: 4 + u });
  fireColumn(fr, fr.ctx, COL, t, { y0: -2400, y1: 2400, name: false });
  swanAt(fr, S, t, 790, 1060, 1.0, { rot: -16 });
  // the flower drifts down past him, turning slowly
  flowerAt(fr, t, 760 + Math.sin(t * 1.3) * 30, 260 + u * 420, 170, { rot: 2.6 + Math.sin(t * 0.9) * 0.4, glow: 0.8 });
});

// ---- the flower speaks: it has been falling for years
plate(['middle', 0, -0.3], { place: 'heights', focus: [700, 800], zoom: 1.6, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  heights(fr, t, { height: 5 });
  fireColumn(fr, fr.ctx, COL, t, { y0: -2400, y1: 2400 });
  flowerAt(fr, t, 720 + Math.sin(t * 1.1) * 20, 860 + Math.sin(t * 0.7) * 16, 260, { rot: Math.PI + Math.sin(t * 0.8) * 0.3, glow: 1 });
}, { kind: 'dip', dur: 0.7 });
plate(['middle', 6], { place: 'heights', focus: [740, 900], zoom: 1.25, move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  heights(fr, t, { height: 5 });
  fireColumn(fr, fr.ctx, COL, t, { y0: -2400, y1: 2400 });
  swanAt(fr, S, t, 860, 1120, 1.0, { rot: -6, flip: true, phase: t * 0.6 });
  flowerAt(fr, t, 700, 820 + Math.sin(t * 0.7) * 14, 220, { rot: Math.PI, glow: 0.9 });
});

// ---- the lie
plate(['witness', 0, -0.3], { place: 'heights', on: [540, 1500, 1.0], shot: 'full', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  heights(fr, t, { height: 5 });
  fireColumn(fr, fr.ctx, 220, t, { y0: -2400, y1: 2400, w: 120 });
  const near = smooth(inv(sh.t0, sh.t0 + 1.6, t));
  puppet(fr, S.brahma, [[0, 'stand'], [sh.t0 + 0.8, 'bless']], t, 600, 1500, 1.0, { seed: 21, board: false });
  flowerAt(fr, t, lerp(900, 790, near), lerp(600, 860, near), 200, { rot: Math.PI, glow: 0.8 });
});
plate(['witness', 8], { place: 'column', on: [540, FLOOR, 0.9], group: true, shot: 'wide', move: 'panR' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.brahma, [[0, 'stand'], [sh.t0 + 0.9, 'blessHigh']], t, 250, FLOOR, 0.9, { seed: 21 });
  flowerAt(fr, t, 160, 1060 + Math.sin(t) * 12, 150, { rot: Math.PI, glow: 0.7 });
  puppet(fr, S.vishnu, [[0, 'sitTired'], [sh.t0 + 0.8, 'stand']], t, 830, FLOOR, 0.9, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});
plate(['witness', 15], { place: 'column', focus: [250, 1080], zoom: 1.9, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.brahma, 'blessHigh', t, 330, FLOOR, 0.9, { seed: 21 });
  flowerAt(fr, t, 130, 760 + Math.sin(t) * 12, 160, { rot: Math.PI, glow: 0.9 });
});

// ---- the lie believed
plate(['believed', 0, -0.3], { place: 'column', on: [260, FLOOR, 1.05], shot: 'medium', move: 'panR' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.brahma, 'blessHigh', t, 300, FLOOR, 1.05, { seed: 21 });
  // the flower nods along
  flowerAt(fr, t, 190, 835, 100, { rot: Math.PI + Math.sin((t - sh.t0) * 5) * 0.18 * clamp(t - sh.t0 - 0.8), glow: 0.9 });
});
plate(['believed', 7, -0.3], { place: 'column', on: [540, FLOOR, 0.92], group: true, shot: 'full', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120 });
  puppet(fr, S.brahma, 'bless', t, 260, FLOOR, 0.92, { seed: 21 });
  flowerAt(fr, t, 140, 1100, 140, { rot: Math.PI, glow: 0.7 });
  puppet(fr, S.vishnu, [[0, 'stand'], [S.event('vishnu-bows') - 0.4, 'bow']], t, 820, FLOOR, 0.92, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});

// ---- the column opens: Shiva
plate(['shiva', 0, -0.3], { place: 'judgement', on: [540, FLOOR, 0.8], group: true, shot: 'wide', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  const open = smooth(inv(S.event('column-opens') - 0.3, S.event('column-opens') + 0.8, t));
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open });
  puppet(fr, S.brahma, [[0, 'bless'], [S.event('column-opens'), 'lookUp']], t, 210, FLOOR, 0.8, { seed: 21 });
  puppet(fr, S.vishnu, [[0, 'bow'], [S.event('column-opens') + 0.2, 'lookUp']], t, 880, FLOOR, 0.8, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});
plate(['shiva', 7, -0.2], { place: 'judgement', on: [540, 1240, 0.95], divine: true, shot: 'full', angle: 'low' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  const come = smooth(inv(sh.t0, S.event('shiva-appears') + 0.3, t));
  puppet(fr, S.shiva, [[0, 'stand'], [S.event('shiva-appears'), 'blessHigh']], t, 540, 1240 + (1 - come) * 60, 0.95, { seed: 31, haloColor: '#dff0ff', halo: 0.9, board: false, alpha: 0.2 + 0.8 * come });
}, { kind: 'flash', dur: 0.5 });
plate(['shiva', 13], { place: 'judgement', on: [540, 1240, 1.15], shot: 'medium', angle: 'low', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.shiva, 'blessHigh', t, 540, 1240, 1.15, { seed: 31, haloColor: '#dff0ff', halo: 0.9, board: false });
});

// ---- Shiva's wrath: the sword over Brahma
plate(['wrath', 0, -0.3], { place: 'judgement', on: [540, 1240, 1.3], shot: 'close', angle: 'dutch', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1, wrath: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.shiva, [[0, 'blessHigh'], [S.event('wrath-flare') - 0.3, POINT_ANGRY]], t, 540, 1240, 1.3, { seed: 31, haloColor: '#ff9a6a', halo: 0.9, board: false });
});
plate(['wrath', 7, -0.3], { place: 'judgement', on: [540, FLOOR, 0.9], group: true, shot: 'wide', angle: 'dutch' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1, wrath: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.shiva, [[0, 'point'], [S.event('sword-raised') - 0.3, WRATH]], t, 640, FLOOR - 120, 1.0, { seed: 31, haloColor: '#ff9a6a', halo: 0.9, board: false });
  const shake = Math.sin(t * 40) * 4 * smooth(inv(S.event('sword-raised'), S.event('sword-raised') + 0.4, t));
  puppet(fr, S.brahma, [[0, 'lookUp'], [S.event('sword-raised') + 0.2, 'kneel']], t, 260 + shake, FLOOR, 0.9, { seed: 21 });
});
plate(['wrath', 12], { place: 'judgement', on: [320, FLOOR, 1.15], shot: 'medium', angle: 'high', move: 'sink' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1, wrath: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.shiva, [[0, WRATH]], t, 760, FLOOR - 140, 1.15, { seed: 31, haloColor: '#ff9a6a', halo: 0.8, board: false });
  const shake = Math.sin(t * 40) * 3;
  puppet(fr, S.brahma, [[0, 'kneel'], [S.event('brahma-falls') - 0.2, 'kneelGrief']], t, 300 + shake, FLOOR, 1.15, { seed: 21 });
});

// ---- Vishnu pleads
plate(['plead', 0, -0.3], { place: 'judgement', on: [540, FLOOR, 0.9], tall: 1.5, group: true, shot: 'full', move: 'panR' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1, wrath: 0.5 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.brahma, 'kneelGrief', t, 190, FLOOR, 0.9, { seed: 21 });
  puppet(fr, S.shiva, [[0, WRATH]], t, 560, FLOOR - 120, 1.0, { seed: 31, haloColor: '#ff9a6a', halo: 0.8, board: false });
  puppet(fr, S.vishnu, [[0, 'stand'], [S.event('vishnu-kneels') - 0.3, 'kneelTouch']], t, 860, FLOOR, 0.9, { seed: 22, flip: true, haloColor: '#bcd0ff' });
});
plate(['plead', 8], { place: 'judgement', focus: [600, 1260], zoom: 1.35, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1, wrath: 0.4 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.brahma, 'kneelGrief', t, 230, FLOOR, 1.0, { seed: 21 });
  puppet(fr, S.vishnu, 'kneelGrief', t, 820, FLOOR, 1.2, { seed: 22, flip: true, haloColor: '#bcd0ff' });
  // tears on the god's cheek
  const k = (t * 0.8) % 1;
  glowDisc(fr, fr.ctx, 790, 1080 + k * 60, 10, '#dff0ff', 0.8 * (1 - k));
});

// ---- Brahma spared, but left without temples
plate(['spare', 0, -0.3], { place: 'judgement', on: [540, FLOOR, 0.95], tall: 1.5, group: true, shot: 'full', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.shiva, [[0, WRATH], [sh.t0 + 0.4, 'bless']], t, 600, FLOOR - 120, 1.0, { seed: 31, haloColor: '#dff0ff', halo: 0.9, board: false });
  puppet(fr, S.brahma, [[0, 'kneelGrief'], [sh.t0 + 1.0, 'kneel']], t, 230, FLOOR, 0.95, { seed: 21 });
});
plate(['spare', 9], { place: 'judgement', on: [480, FLOOR, 1.05], shot: 'full', angle: 'high', move: 'sink' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 0.6 });
  const { ctx } = fr;
  // the temples he will never have: paper towers fading into the dark behind him
  const gone = smooth(inv(S.event('no-temple') - 0.4, S.event('no-temple') + 1.0, t));
  ctx.save(); ctx.globalAlpha = 1 - gone;
  for (const [x, s] of [[200, 0.42], [840, 0.42], [520, 0.55]]) nagaraTemple(fr, ctx, x, FLOOR - 40, s, { t, lit: 0.4 * (1 - gone) });
  ctx.restore();
  puppet(fr, S.brahma, 'kneel', t, 480, FLOOR, 1.05, { seed: 21 });
});

// ---- the flower barred
plate(['ban', 0, -0.3], { place: 'judgement', on: [620, FLOOR - 120, 1.05], shot: 'full', move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1, wrath: 0.6 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.shiva, [[0, 'bless'], [sh.t0 + 0.9, POINT_ANGRY]], t, 700, FLOOR - 120, 1.05, { seed: 31, flip: true, haloColor: '#ff9a6a', halo: 0.8, board: false });
  flowerAt(fr, t, 240, 1060 + Math.sin(t) * 10, 190, { rot: Math.PI, glow: 0.6 });
});
plate(['ban', 8], { place: 'judgement', focus: [300, 1000], zoom: 1.5, move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1, wrath: 0.6 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  // pushed away: the flower drifts back from the light and pales
  const u = smooth(inv(sh.t0, S.event('flower-barred') + 0.3, t));
  flowerAt(fr, t, lerp(300, 170, u), lerp(1000, 1080, u), lerp(200, 160, u), { rot: Math.PI - 0.4 * u, glow: 0.6 - 0.4 * u, wilt: u });
});

// ---- the flower's plea
plate(['plea', 0, -0.3], { place: 'judgement', focus: [420, 980], zoom: 1.8, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 0.8 });
  fireColumn(fr, fr.ctx, 860, t, { y1: FLOOR + 120, open: 1, w: 120 });
  flowerAt(fr, t, 420, 1000 + Math.sin(t * 0.8) * 10, 230, { rot: Math.PI - 0.3, glow: 0.4, wilt: 1 });
  // dew falling from its tips, like tears
  for (let k = 0; k < 3; k++) {
    const u = ((t * 0.7 + k / 3) % 1);
    glowDisc(fr, fr.ctx, 380 + k * 40, 1010 + u * 260, 9, '#dff0ff', 0.9 * (1 - u));
  }
});

// ---- the canopy: not on him, but above him
plate(['canopy', 0, -0.3], { place: 'judgement', on: [600, FLOOR - 120, 1.05], shot: 'full', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cosmos(fr, t, { fire: 1 });
  fireColumn(fr, fr.ctx, COL, t, { y1: FLOOR + 120, open: 1 });
  puppet(fr, S.shiva, [[0, 'stand'], [sh.t0 + 0.6, 'bless']], t, 620, FLOOR - 120, 1.05, { seed: 31, flip: true, haloColor: '#dff0ff', halo: 0.9, board: false });
  flowerAt(fr, t, 230, 1040 + Math.sin(t) * 10, 180, { rot: Math.PI - 0.2, glow: 0.6, wilt: 0.5 });
});
plate(['canopy', 9], { place: 'shrine', focus: [540, 900], zoom: 1.25, move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const up = smooth(inv(sh.t0, S.event('canopy-chime') + 0.4, t));
  shrine(fr, t, { canopy: 1, fall: 0, glow: 0.4, hang: (c, y) => { c.save(); c.translate(0, (1 - up) * -300); canopyFlowers(fr, t)(c, y); c.restore(); } });
}, { kind: 'dissolve', dur: 0.7 });

// ---- and truly: every flower but the Ketaki
plate(['truly', 0, -0.3], { place: 'shrine', focus: [540, 1100], zoom: 1.02, move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  shrine(fr, t, { canopy: 1, fall: 1, hang: canopyFlowers(fr, t) });
});
plate(['truly', 7], { place: 'shrine', focus: [540, 1400], zoom: 1.6, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  shrine(fr, t, { canopy: 1, fall: 1, hang: canopyFlowers(fr, t) });
});
plate(['truly', 12], { place: 'shrine', focus: [540, 760], zoom: 1.7, move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  shrine(fr, t, { canopy: 1, fall: 0.5, hang: canopyFlowers(fr, t) });
});

// ---- a lie flies high, but never reaches the top
plate(['moral', 0, -0.3], { place: 'heights', focus: [540, 900], zoom: 1.1, move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const u = inv(sh.t0, sh.t1, t);
  heights(fr, t, { height: 4 + u * 2 });
  fireColumn(fr, fr.ctx, COL, t, { y0: -2400, y1: 2400 });
  swanAt(fr, S, t, 760, 1300 - u * 300, 0.9, { rot: -26 });
}, { kind: 'dissolve', dur: 0.6 });

// ---- the curtain call
function curtainCall(fr, t, S, sh, close) {
  const { ctx } = fr;
  shoot(fr, sh, t);
  ctx.fillStyle = gradient(ctx, 0, 0, 0, H, [[0, '#2a0e0a'], [0.45, '#c8783a'], [0.8, '#a8602e'], [1, '#2a1208']]);
  ctx.fillRect(-200, -200, W + 400, H + 400);
  fireColumn(fr, ctx, 540, t, { y0: -400, y1: 1100, w: 90, glow: 0.5, name: false });
  garland(ctx, t, { y: 150, sag: 50, swags: 4, seed: 9 });
  hang(ctx, 540, 470, 300, t, 6, (c) => { c.save(); c.rotate(Math.PI); ketakiFlower(fr, c, 130, t, { glow: 0.5 }); c.restore(); }, { swing: 1.4 });
  boards(ctx, 1090, { color: '#4a2a14' });
  for (let k = 0; k < 9; k++) diya(fr, ctx, 70 + k * 117, 1520, 0.9, t, 90 + k);
  const row = [[S.brahma, 200, false], [S.shiva, 540, false], [S.vishnu, 880, true]];
  row.forEach(([rig, x, flip], i) => puppet(fr, rig, 'bless', t, x, 1090, 0.66, { seed: 80 + i, halo: 0.3, flip }));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  sideDrapes(fr, ctx, t, { open: 0.86 });
  pelmet(ctx, { mono: null });
  if (close > 0) curtainsFn(fr, ctx, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.5], { place: 'stage', zoom: 1.02, move: 'pull', amount: 0.3 }, (fr, t, S, sh) => {
  curtainCall(fr, t, S, sh, 0);
}, { kind: 'dip', dur: 0.7 });
plate(['curtain', 8], { place: 'stage', zoom: 1.08, move: 'push', amount: 0.3 }, (fr, t, S, sh) => {
  curtainCall(fr, t, S, sh, smooth(inv(sh.t1 - 1.8, sh.t1 - 0.2, t)));
});

// ------------------------------------------------------------------ the film

export default film({
  seed: 20261221,
  plates,
  cast: () => ({
    brahma: humanoid(CAST.brahma),
    vishnu: humanoid(CAST.vishnu),
    shiva: humanoid(CAST.shiva),
    boar: CAST.boar(),
    swan: CAST.swan(),
  }),
});
