// चंद्रमा का श्राप: why the moon wanes and waxes. One narrator and a chain of plates that change
// on the narration's phrases; each plate is a stage picture (painted puppets on their stands,
// cut-outs hanging on threads, a lamp-lit backdrop) with its gesture, framed by the director.
// Every plate starts on a word of the narration (03_timeline.yaml and the takes' word timings).
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { POSES } from '../../theatre/rig/poses.mjs';
import { film, chain } from '../../theatre/film.mjs';
import { shoot } from '../../theatre/stage/direct.mjs';
import { puppet, posed } from '../../theatre/stage/puppet.mjs';
import { curtains as curtainsFn, pelmet, sideDrapes } from '../../theatre/stage/curtain.mjs';
import { garland } from '../../theatre/stage/plate.mjs';
import { sky, dress, boards } from '../../theatre/sets/common.mjs';
import { nightStage } from '../../theatre/sets/night.mjs';
import { palace, court } from '../../theatre/sets/palace.mjs';
import { fields } from '../../theatre/sets/fields.mjs';
import { seaShore } from '../../theatre/sets/shore.mjs';
import { nakshatraWheel } from '../../theatre/sets/nakshatra.mjs';
import { cloth, silhouette, frameScreen } from '../../theatre/sets/shadowplay.mjs';
import { hang, motes, glowDisc, gradient } from '../../theatre/props/sky.mjs';
import { diya } from '../../theatre/props/lamps.mjs';
import { lake } from '../../theatre/props/water.mjs';
import { moonPhase, paperStar, shrineLantern, starfield } from '../../theatre/props/celestial.mjs';
import { glowText, sickness, bolt, mantra, mandala, crescentGlow, trident } from '../../theatre/props/effects.mjs';
import { paint } from '../../theatre/rig/paint.mjs';
import { W, H } from '../../theatre/core/frame.mjs';
import { clamp, smooth, lerp, inv, prng, rgba, TAU } from '../../theatre/core/math.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

const { plates, plate } = chain();

// ------------------------------------------------------------------ the plates
// Each plate starts on a word of the narration: [line id, word index], cut 0.12 s before it.
// k is the plate's own progress (0 .. 1), used for its one gesture.

const WORD_KEYS = [[0, { j: { ...POSES.stand.j, armF: -150, foreF: -30, head: -4 }, face: { brow: 'stern' } }]];

// ---- the question: the moon over the sea shrinks and fills
plate(['hook', 0, -0.6], { place: 'sea', focus: [540, 760], zoom: 1.08, move: 'pull' }, (fr, t, S, sh) => {
  const u = shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.5 + 0.45 * smooth(inv(sh.t0 + 0.6, sh.t0 + 3.0, t)), river: false, moonX: 540, moonY: 600, moonR: 140 });
});
plate(['hook', 5], { place: 'sea', focus: [540, 640], zoom: 1.45, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.05 + 0.45 * smooth(inv(sh.t0, sh.t0 + 1.2, t)), river: false, moonX: 540, moonY: 600, moonR: 140 });
});
plate(['hook', 8], { place: 'night', focus: [540, 780], zoom: 1.2 }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.25, moonX: 540, moonY: 760, moonR: 230, clouds: true });
});
plate(['hook', 10], { place: 'screen', focus: [545, 980], zoom: 1.1, move: 'panR' }, (fr, t, S, sh) => {
  // the tale as the old texts keep it, shown first on the shadow screen: a father's raised hand,
  // the moon before him, and the moon hanging between them
  shoot(fr, sh, t);
  cloth(fr, t, { floor: 1490 });
  const u = smooth(inv(sh.t0 + 0.3, sh.t0 + 1.6, t));
  silhouette(fr, (c) => {
    S.rig.daksha.draw(c, S.rig.daksha.plant({ j: { ...POSES.stand.j, armF: -40 - 90 * u, foreF: -40 }, root: { x: 300, y: 0, scale: 1.0 } }, 1420), { mono: '#140d07' });
    S.rig.chandra.draw(c, S.rig.chandra.plant({ ...POSES.stand, root: { x: 790, y: 0, scale: 1.0, flip: true } }, 1420), { mono: '#140d07' });
    c.save(); c.translate(545, 560 + Math.sin(t * 0.8) * 6); c.beginPath(); c.arc(0, 0, 70, 0, TAU); c.arc(26, -10, 62, 0, TAU, true); c.fillStyle = '#140d07'; c.fill('evenodd'); c.restore();
  }, { who: ['daksha', 'chandra'] });
  frameScreen(fr, t, { floor: 1490 });
});

// ---- the story named: the moon himself, shining, the moon hanging behind him
plate(['title', 0, -0.25], { place: 'night', on: [470, 1560, 1.5], shot: 'full', angle: 'low' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.5, moonX: 600, moonY: 520, moonR: 230, clouds: true, floor: 1560 });
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 0.4, 'bless']], t, 470, 1560, 1.5, { seed: 5, haloColor: '#dfeeff', halo: 0.8 });
});

// ---- Daksha's twenty-seven daughters, wed to the moon
plate(['daughters', 0, -0.3], { place: 'court', on: [540, 1385, 1.05] }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  court(fr, t);
  puppet(fr, S.rig.daksha, [[0, 'bless']], t, 540, 1385, 1.05, { seed: 4 });
}, { kind: 'doors', dur: 0.9 });
plate(['daughters', 3], { place: 'palace', on: [540, 1640, 0.86], group: true, shot: 'wide' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  palace(fr, t);
  const { ctx } = fr;
  // twenty-seven paper stars light one by one across the arches
  const lit = inv(sh.t0, sh.t0 + 1.6, t) * 27;
  for (let i = 0; i < 27; i++) {
    const row = Math.floor(i / 9), col = i % 9;
    hang(ctx, 90 + col * 112, 480 + row * 120 + (col % 2) * 30, 480 + row * 120, t, 50 + i, (c) => paperStar(fr, c, 0, 0, 22, clamp(lit - i)), { swing: 2 });
  }
  for (let i = 0; i < 5; i++) puppet(fr, S.wives[i], 'namaste', t, 130 + i * 205, 1640, 0.86, { seed: 10 + i, halo: 0.35, flip: i > 2 });
});
plate(['daughters', 6], { place: 'palace', on: [540, 1620, 1.08], shot: 'full' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  palace(fr, t);
  const { ctx } = fr;
  // a marriage canopy of marigold strings above the moon and his brides
  for (let k = 0; k < 7; k++) {
    const x = 160 + k * 127;
    hang(ctx, x, 760 + Math.sin(k) * 20, 360, t, 70 + k, (c) => { for (let y = -300; y < 0; y += 22) { c.beginPath(); c.arc(0, y, 9, 0, TAU); c.fillStyle = y % 44 ? '#efa93a' : '#e0662a'; c.fill(); } }, { swing: 2, thread: false });
  }
  for (let i = 0; i < 4; i++) puppet(fr, S.wives[i + 1], 'namaste', t, i < 2 ? 110 + i * 170 : 800 + (i - 2) * 170, 1640, 0.8, { seed: 20 + i, flip: i >= 2, halo: 0.3 });
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 0.5, 'bless']], t, 540, 1620, 1.08, { seed: 5, haloColor: '#dfeeff', halo: 0.7 });
});
plate(['daughters', 10], { place: 'night', on: [540, 1560, 1.45] }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.5, moonX: 540, moonY: 560, moonR: 260, clouds: true, floor: 1560 });
  puppet(fr, S.rig.chandra, 'bless', t, 540, 1560, 1.45, { seed: 5, haloColor: '#dfeeff', halo: 0.8 });
});

// ---- the moon loves only Rohini
plate(['rohini', 0, -0.4], { place: 'night', on: [540, 1560, 1.0], shot: 'wide', move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: null, floor: 1560, clouds: false });
  const { ctx } = fr;
  const pick = smooth(inv(sh.t0 + 1.4, sh.t0 + 2.4, t));
  for (let i = 0; i < 27; i++) {
    const a = Math.PI * (0.08 + 0.84 * i / 26);
    const x = 540 + Math.cos(a) * 430, y = 860 - Math.sin(a) * 520;
    hang(ctx, x, y, y + 40, t, 90 + i, (c) => paperStar(fr, c, 0, 0, i === 17 ? 30 : 20, i === 17 ? 0.6 + 0.4 * pick : 0.75 - 0.45 * pick, { color: i === 17 ? '#f2a7a0' : '#e7b844' }), { swing: 2 });
  }
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 1.2, 'lookUp']], t, 540, 1560, 1.0, { seed: 5, haloColor: '#dfeeff', halo: 0.6 });
});
plate(['rohini', 8], { place: 'palace', on: [540, 1560, 1.3], shot: 'full', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  palace(fr, t, { warm: '#f2a7a0' });
  const { ctx } = fr;
  hang(ctx, 540, 520, 520, t, 107, (c) => paperStar(fr, c, 0, 0, 44, 1, { color: '#f2a7a0' }), { swing: 1.4 });
  puppet(fr, S.rohini, 'namaste', t, 540, 1560, 1.3, { seed: 7, haloColor: '#ffc0b0', halo: 0.75 });
});
plate(['rohini', 11], { place: 'swing', on: [545, 1290, 0.95], shot: 'full' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.5, moonX: 540, moonY: 470, moonR: 150, floor: 1560 });
  const { ctx } = fr;
  // a swing hung from the sky, the two of them on it, the other stars dim
  const sw = Math.sin((t - sh.t0) * 1.4) * 0.06;
  ctx.save(); ctx.translate(540, 300); ctx.rotate(sw); ctx.translate(-540, -300);
  for (const x of [330, 750]) { ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, 1260); ctx.strokeStyle = '#c9a25a'; ctx.lineWidth = 5; ctx.stroke(); }
  ctx.beginPath(); ctx.roundRect(300, 1250, 480, 30, 8); paint(ctx, '#a8731c', {}, { width: 3 });
  puppet(fr, S.rig.chandra, 'sit', t, 450, 1252, 0.8, { seed: 5, haloColor: '#dfeeff', halo: 0.6, board: false });
  puppet(fr, S.rohini, 'sit', t, 640, 1252, 0.78, { seed: 7, flip: true, haloColor: '#ffc0b0', halo: 0.5, board: false });
  ctx.restore();
});

// ---- the other twenty-six sisters, alone, go weeping to their father
plate(['sisters', 0, -0.3], { place: 'night', on: [540, 1660, 0.84], group: true, shot: 'wide', angle: 'high' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.5, moonX: 880, moonY: 600, moonR: 70, floor: 1660, stars: 0.4 });
  const { ctx } = fr;
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 210;
    hang(ctx, x, 860 + (i % 2) * 40, 760, t, 120 + i, (c) => paperStar(fr, c, 0, 0, 18, 0.15), { swing: 1.4 });
    puppet(fr, S.wives[i + 1], [[0, { j: { ...POSES.stand.j, head: 18 }, face: { brow: 'sad', lookY: 1, open: 0.5 } }]], t, x, 1660, 0.84, { seed: 30 + i, halo: 0.15, haloColor: '#9fb0d0' });
  }
});
plate(['sisters', 6], { place: 'court', on: [470, 1520, 0.9], group: true, shot: 'wide', move: 'panR' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  court(fr, t);
  puppet(fr, S.rig.daksha, 'stand', t, 790, 1385, 1.0, { seed: 4, flip: true });
  for (let i = 0; i < 3; i++) {
    const x = lerp(-160 + i * 175, 110 + i * 175, smooth(inv(sh.t0, sh.t1, t)));
    puppet(fr, S.wives[i + 2], [[0, { j: { ...POSES.stand.j, head: 16, armF: -30, foreF: -120 }, face: { brow: 'sad', open: 0.5 } }]], t, x, 1600, 0.86, { seed: 40 + i, halo: 0.2 });
  }
});

// ---- their complaint, and what it was about
plate(['complaint', 0, -0.3], { place: 'court', on: [470, 1560, 0.8], shot: 'medium', move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  court(fr, t);
  puppet(fr, S.wives[2], [[0, 'kneel'], [sh.t0 + 0.4, { j: { ...POSES.kneel.j, armF: -100, foreF: -30, head: -8 }, face: { brow: 'sad', open: 0.7 } }]], t, 460, 1560, 1.1, { seed: 41, halo: 0.4 });
});
plate(['complaint', 2], { place: 'court', on: [540, 1385, 1.05], shot: 'close', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  court(fr, t);
  puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.6, { j: { ...POSES.stand.j, head: 8 }, face: { brow: 'stern' } }]], t, 540, 1385, 1.05, { seed: 4, flip: true });
});
plate(['complaint', 7], { place: 'screen', focus: [550, 1000], zoom: 1.12 }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  cloth(fr, t, { floor: 1490 });
  silhouette(fr, (c) => {
    S.rig.chandra.draw(c, S.rig.chandra.plant({ ...POSES.sit, root: { x: 440, y: 0, scale: 0.9 } }, 1300), { mono: '#140d07' });
    S.rohini.draw(c, S.rohini.plant({ ...POSES.sit, root: { x: 660, y: 0, scale: 0.88, flip: true } }, 1300), { mono: '#140d07' });
    c.save(); c.translate(550, 560); c.beginPath(); c.arc(0, 0, 90, 0, TAU); c.fillStyle = '#140d07'; c.fill(); c.restore();
  }, { who: ['chandra', 'rohini'] });
  frameScreen(fr, t, { floor: 1490 });
  void ctx;
});

// ---- the curse
plate(['curse', 0, -0.3], { place: 'court', on: [540, 1385, 1.15], shot: 'medium' }, (fr, t, S, sh) => {
  const anger = smooth(inv(sh.t0, sh.t0 + 1.2, t));
  shoot(fr, sh, t);
  court(fr, t, { anger });
  puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.5, { j: { ...POSES.stand.j, armF: -40, foreF: -60, head: -6, torso: -4 }, face: { brow: 'stern', mouth: 0.3 } }]], t, 540, 1385, 1.15, { seed: 4, flip: true, haloColor: '#ff6a3a', halo: 0.5 + 0.4 * anger });
});
plate(['curse', 5], { place: 'wrath', on: [525, 1560, 0.95], group: true, shot: 'wide', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#1a0606', '#4a1010', '#1a0808');
  starfield(fr, ctx, t, 3, { n: 60, alpha: 0.5 });
  boards(ctx, 1560, { color: '#2a1410' });
  const p = puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.4, 'point']], t, 250, 1560, 0.95, { seed: 4, haloColor: '#ff6a3a', halo: 0.7 });
  const strike = S.event('curse-strike', sh.t0 + 1.5);
  const k = smooth(inv(strike - 0.5, strike, t));
  puppet(fr, S.rig.chandra, [[0, 'stand'], [strike, { j: { ...POSES.stand.j, torso: 14, head: 14, armF: -30, foreF: -110 }, face: { brow: 'sad', open: 0.4 } }]], t, 800, 1560, 0.95, { seed: 5, flip: true, haloColor: '#dfeeff', halo: 0.6 * (1 - 0.6 * k) });
  const hand = S.rig.daksha.point(p, 'handF', [0, 40]);
  bolt(fr, ctx, hand, [790, 980], t, inv(strike - 0.5, strike, t) * (t < strike + 1.0 ? 1 : 0));
  if (t > strike) glowDisc(fr, ctx, 790, 980, 300, '#ff5a2a', 0.6 * (1 - inv(strike, strike + 1.0, t)));
});
plate(['curse', 12], { place: 'night', on: [540, 1560, 1.3], shot: 'medium' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: 0.5, moonX: 540, moonY: 560, moonR: 220, floor: 1560, glow: 0.6, stars: 0.5 });
  const p = puppet(fr, S.rig.chandra, [[0, { j: { ...POSES.stand.j, torso: 14, head: 14, armF: -30, foreF: -110 }, face: { brow: 'sad', open: 0.4 } }]], t, 540, 1560, 1.3, { seed: 5, haloColor: '#9fb0d0', halo: 0.4 });
  const [cx, cy] = S.rig.chandra.point(p, 'torso', [0, -60]);
  sickness(fr, fr.ctx, cx, cy, 300, smooth(inv(sh.t0, sh.t0 + 0.8, t)), t);
});

// ---- the light goes, night by night
plate(['wane', 0, -0.4], { place: 'night', on: [540, 1560, 1.35], shot: 'full', angle: 'high', move: 'sink' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const dim = smooth(inv(sh.t0, sh.t1, t));
  nightStage(fr, t, { moon: 0.5 - 0.15 * dim, moonX: 540, moonY: 560, moonR: 200, floor: 1560, glow: 1 - 0.6 * dim, stars: 0.6 });
  const p = puppet(fr, S.rig.chandra, [[0, { j: { ...POSES.stand.j, head: 18, torso: 8 }, face: { brow: 'sad', lookY: 1, open: 0.5 } }]], t, 540, 1560, 1.35, { seed: 5, haloColor: '#9fb0d0', halo: 0.6 * (1 - dim) });
  const [cx, cy] = S.rig.chandra.point(p, 'torso', [0, -60]);
  sickness(fr, fr.ctx, cx, cy, 320, 0.7, t);
});
plate(['wane', 6], { place: 'nights', time: true, move: 'panR' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#05070f', '#0e1430', '#1a1a2a');
  starfield(fr, ctx, t, 29, { n: 160, alpha: 0.8 });
  // night after night: five moons on threads, each thinner, lighting in turn
  for (let i = 0; i < 4; i++) {
    const on = smooth(inv(sh.t0 + i * 0.45, sh.t0 + i * 0.45 + 0.5, t));
    hang(ctx, 260 + i * 187, 820 + Math.sin(i * 1.7) * 50, 560, t, 140 + i, (c) => { c.globalAlpha = 0.25 + 0.75 * on; moonPhase(fr, c, 0, 0, 66, 0.5 + 0.12 * i, { glow: 0.6 * on }); }, { swing: 1.6 });
  }
  dress(fr, t, { color: '#3a1020' });
});

// ---- the world withers with him
plate(['world', 0, -0.4], { place: 'fields' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  fields(fr, t, { wilt: 0.1 + 0.6 * smooth(inv(sh.t0, sh.t1, t)), moon: 0.85 });
  dress(fr, t, { color: '#3a1a10' });
});
plate(['world', 8], { place: 'fields', focus: [540, 1450], zoom: 1.75, move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  fields(fr, t, { wilt: 0.6 + 0.4 * smooth(inv(sh.t0, sh.t1, t)), moon: 0.9 });
});
plate(['world', 13], { place: 'fields', on: [540, 1640, 0.85], group: true, shot: 'wide' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  fields(fr, t, { wilt: 1, moon: 0.93, crops: true });
  puppet(fr, S.villager, 'sitTired', t, 380, 1640, 0.85, { seed: 60, halo: 0.2 });
  puppet(fr, S.villager2, [[0, { j: { ...POSES.stand.j, head: 18, torso: 10 }, face: { brow: 'sad', lookY: 1, open: 0.5 } }]], t, 700, 1640, 0.82, { seed: 61, flip: true, halo: 0.2 });
  dress(fr, t, { color: '#3a1a10' });
});

// ---- the gods plead; Daksha's word cannot be undone
plate(['gods', 0, -0.3], { place: 'screen', focus: [540, 1000], zoom: 1.1, move: 'panR' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cloth(fr, t, { floor: 1490 });
  const u = smooth(inv(sh.t0, sh.t1 + 0.6, t));
  silhouette(fr, (c) => {
    for (let i = 0; i < 4; i++) {
      const rig = S.devas[i];
      rig.draw(c, rig.plant({ ...POSES.stand, root: { x: lerp(-200, 300, u) + i * 120, y: 0, scale: 0.62 } }, 1380), { mono: '#140d07' });
    }
    S.rig.daksha.draw(c, S.rig.daksha.plant({ ...POSES.stand, root: { x: 880, y: 0, scale: 0.72, flip: true } }, 1380), { mono: '#140d07' });
  }, { who: ['deva0', 'deva1', 'deva2', 'deva3', 'daksha'] });
  frameScreen(fr, t, { floor: 1490 });
});
plate(['gods', 6], { place: 'court', on: [470, 1540, 0.9], group: true, shot: 'wide' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  court(fr, t);
  puppet(fr, S.rig.daksha, 'stand', t, 810, 1385, 1.0, { seed: 4, flip: true });
  for (let i = 0; i < 3; i++) puppet(fr, S.devas[i], 'namaste', t, 130 + i * 190, 1600, 0.86, { seed: 70 + i, halo: 0.35 });
});
plate(['word', 0, -0.3], { place: 'court', on: [540, 1385, 1.15], shot: 'full', angle: 'low' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  court(fr, t, { anger: 0.3 });
  puppet(fr, S.rig.daksha, [[0, 'stand'], [sh.t0 + 0.4, { j: { ...POSES.stand.j, armF: -150, foreF: -30, head: -4 }, face: { brow: 'stern' } }]], t, 540, 1385, 1.15, { seed: 4, flip: true, haloColor: '#ff7a4a', halo: 0.6 });
});
plate(['word', 3], (S) => { const p = posed(S.rig.daksha, WORD_KEYS, 0, 540, 1385, 1.15, { flip: true, seed: 4 }); const [hx, hy] = S.rig.daksha.point(p, 'handF', [0, 30]); const [fx, fy] = S.rig.daksha.point(p, 'head', [0, 0]); return { place: 'court', focus: [(hx + fx) / 2, (hy + fy) / 2 + 60], zoom: 1.85, shot: 'extreme', move: 'push' }; }, (fr, t, S, sh) => {
  // the word that cannot be taken back: Daksha, close, his raised palm burning like a seal
  const keys = WORD_KEYS;
  const p = posed(S.rig.daksha, keys, t, 540, 1385, 1.15, { flip: true, seed: 4 });
  const [hx, hy] = S.rig.daksha.point(p, 'handF', [0, 30]);
  const [fx, fy] = S.rig.daksha.point(p, 'head', [0, 0]);
  shoot(fr, sh, t);
  court(fr, t, { anger: 0.6 });
  puppet(fr, S.rig.daksha, keys, t, 540, 1385, 1.15, { seed: 4, flip: true, haloColor: '#ff7a4a', halo: 0.6 });
  const a = smooth(inv(sh.t0, sh.t0 + 0.6, t));
  glowDisc(fr, fr.ctx, hx, hy, 170, '#ff6a2a', 0.55 * a);
  for (let k = 0; k < 3; k++) { fr.ctx.beginPath(); fr.ctx.arc(hx, hy, 70 + k * 34 + (t * 30) % 34, 0, TAU); fr.ctx.strokeStyle = rgba('#ffb04a', 0.35 * a / (k + 1)); fr.ctx.lineWidth = 4; fr.ctx.stroke(); }
  dress(fr, t);
});

// ---- Brahma shows the way to Prabhasa
plate(['brahma', 0, -0.4], { place: 'brahma', on: [540, 1540, 1.15], divine: true, shot: 'full' }, (fr, t, S, sh) => {
  // the creator, close, a wheel of light turning behind him, as the references show a god
  const { ctx } = fr;
  shoot(fr, sh, t);
  sky(ctx, '#2a1a3a', '#6a3a3a', '#2a1a1a');
  starfield(fr, ctx, t, 43, { n: 60, alpha: 0.6 });
  mandala(fr, ctx, 540, 820, 420, t);
  puppet(fr, S.rig.brahma, [[0, 'stand'], [sh.t0 + 0.6, 'bless']], t, 540, 1540, 1.15, { seed: 8, board: false, haloColor: '#ffd27a', halo: 0.7 });
  dress(fr, t);
});
plate(['brahma', 5], { place: 'brahma', on: [540, 1540, 1.15], shot: 'medium', angle: null }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#2a1a3a', '#6a3a3a', '#2a1a1a');
  starfield(fr, ctx, t, 41, { n: 60, alpha: 0.6 });
  // a lotus under the creator
  ctx.save(); ctx.translate(540, 1560);
  for (let k = -3; k <= 3; k++) { ctx.save(); ctx.rotate(k * 0.32); ctx.beginPath(); ctx.ellipse(0, -60, 50, 110, 0, 0, TAU); paint(ctx, k % 2 ? '#f2a7a0' : '#e88a8a', {}, { width: 2.4 }); ctx.restore(); }
  ctx.restore();
  glowDisc(fr, ctx, 540, 1100, 520, '#ffd9a0', 0.35);
  puppet(fr, S.rig.brahma, [[0, 'stand'], [sh.t0 + 0.5, 'point']], t, 540, 1540, 1.15, { seed: 8, board: false, haloColor: '#ffd27a', halo: 0.7 });
  dress(fr, t, { color: '#4a0e10' });
});
plate(['brahma', 9], { place: 'map', focus: [600, 1050], zoom: 1.18, move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  // a painted map on cloth: the coast of the west, the Sarasvati, and a lantern at Prabhasa
  sky(ctx, '#d9c49a', '#e8d6ae', '#c9ae7e');
  const r0 = prng(5);
  for (let i = 0; i < 40; i++) { ctx.fillStyle = rgba('#8a6a3a', 0.06); ctx.beginPath(); ctx.arc(r0() * W, r0() * H, 40 + r0() * 120, 0, TAU); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(1200, -100); ctx.bezierCurveTo(820, 300, 900, 700, 640, 980); ctx.bezierCurveTo(520, 1100, 380, 1180, 300, 1380); ctx.bezierCurveTo(240, 1560, 420, 1760, 380, 2100); ctx.lineTo(-200, 2100); ctx.lineTo(-200, -100); ctx.closePath();
  ctx.fillStyle = rgba('#3f6f86', 0.75); ctx.fill(); ctx.strokeStyle = rgba('#3a2614', 0.9); ctx.lineWidth = 5; ctx.stroke();
  for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(120 + (k % 3) * 90, 400 + k * 140, 30, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = rgba('#dfeef4', 0.45); ctx.lineWidth = 3; ctx.stroke(); }
  ctx.font = '46px "Tiro Devanagari Hindi"'; ctx.fillStyle = rgba('#f0e6cc', 0.85); ctx.textAlign = 'center';
  ctx.fillText('पश्चिमी सागर', 220, 700);
  ctx.beginPath(); ctx.moveTo(1100, 400); ctx.bezierCurveTo(900, 700, 760, 900, 560, 1220);
  ctx.strokeStyle = rgba('#2f5f7a', 0.9); ctx.lineWidth = 8; ctx.stroke();
  ctx.fillStyle = rgba('#3a2614', 0.85); ctx.fillText('सरस्वती', 900, 640);
  const on = smooth(inv(sh.t0 + 0.3, sh.t0 + 1.0, t));
  hang(ctx, 520, 1200, 700, t, 141, (c) => shrineLantern(fr, c, 1.1, t, 1, on), { swing: 1.8 });
  glowText(fr, ctx, 'प्रभास', 520, 1400, 64, { alpha: on });
  dress(fr, t, { color: '#4a0e10' });
});
plate(['brahma', 11], { place: 'sea' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.92, moonX: 820, moonY: 380, moonR: 80 });
});
plate(['brahma', 17], { place: 'sea', focus: [540, 1300], zoom: 1.3, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.93, moonX: 820, moonY: 380, moonR: 80, river: false, linga: 0.2 });
});

// ---- the penance by the sea, months passing
plate(['tapas', 0, -0.4], { place: 'sea', on: [330, 1640, 1.15], shot: 'full', move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.94, moonX: 820, moonY: 380, moonR: 70, river: false, linga: 0.2 });
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 0.8, 'sit', 'inOut']], t, 330, 1640, 1.15, { seed: 5, haloColor: '#9fb0d0', halo: 0.3 });
});
plate(['tapas', 6], { place: 'turning', time: true, on: [540, 1640, 1.05], shot: 'wide', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  // the sky turning: sun and moon trade places on their threads, again and again
  const spin = (t - sh.t0) * 2.2;
  sky(ctx, '#080c1e', '#1a2448', '#2a3050', 1100);
  starfield(fr, ctx, t, 19, { n: 160, y1: 1000 });
  ctx.save(); ctx.translate(540, 1080); ctx.rotate(spin * 0.25);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    ctx.save(); ctx.translate(Math.cos(a) * 430, Math.sin(a) * 430);
    if (i % 2) moonPhase(fr, ctx, 0, 0, 56, 0.93 + i * 0.008, { glow: 0.6 }); else { ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); paint(ctx, '#e8b53e', {}, { width: 3 }); glowDisc(fr, ctx, 0, 0, 120, '#ffcf6a', 0.4); }
    ctx.restore();
  }
  ctx.restore();
  lake(ctx, fr, -200, W + 200, 1100, H, t, 13, { top: '#1f3e5a', bottom: '#0b1a2a' });
  puppet(fr, S.rig.chandra, 'sit', t, 540, 1640, 1.05, { seed: 5, haloColor: '#9fb0d0', halo: 0.35, board: false });
  dress(fr, t, { leaves: true });
});
plate(['tapas', 11], { place: 'sea', on: [540, 1500, 1.15], shot: 'medium', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.95, moonX: 820, moonY: 380, moonR: 70, river: false });
  puppet(fr, S.rig.chandra, [[0, { j: { ...POSES.sit.j, armB: -25, foreB: -114, armF: 25, foreF: 137, head: 6 }, face: { open: 0.05 } }]], t, 540, 1500, 1.15, { seed: 5, haloColor: '#dfeeff', halo: 0.5, board: false });
  mantra(fr, fr.ctx, 540, 700, t, sh.t0);
});

// ---- Shiva appears and changes the curse
plate(['shiva', 0, -0.9], { place: 'sea', on: [540, 1420, 1.05], tall: 1.3, shot: 'wide', angle: 'low', move: 'rise' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const at = S.event('shiva-appears', sh.t0 + 1);
  const rise = smooth(inv(at - 0.3, at + 0.5, t));
  seaShore(fr, t, { moon: 0.95, moonX: 820, moonY: 380, moonR: 70, river: false, linga: 0.3 + rise });
  if (rise > 0) {
    const p = puppet(fr, S.rig.shiva, 'blessHigh', t, 540, 1420, 1.05, { seed: 9, moon: 0, haloColor: '#cfe6ff', halo: 0.9, board: false, alpha: rise });
    
  }
});
plate(['shiva', 4], { place: 'glory', on: [540, 1500, 1.25], tall: 1.3, divine: true, shot: 'full' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: null, river: false });
  glowDisc(fr, fr.ctx, 540, 820, 600, '#cfe6ff', 0.35);
  const p = puppet(fr, S.rig.shiva, 'bless', t, 540, 1500, 1.25, { seed: 9, moon: 0, haloColor: '#cfe6ff', halo: 0.9, board: false });
  
  trident(fr.ctx, S.rig.shiva, p);
}, { kind: 'flash', dur: 0.5 });
plate(['shiva', 11], { place: 'night', on: [540, 1560, 0.9], group: true, shot: 'wide' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: null, floor: 1560, clouds: false });
  const { ctx } = fr;
  const turn = smooth(inv(sh.t0 + 0.6, sh.t0 + 2.0, t));
  const p = puppet(fr, S.rig.shiva, 'bless', t, 300, 1560, 0.9, { seed: 9, moon: 0, haloColor: '#cfe6ff', halo: 0.8 });
  
  const cp = puppet(fr, S.rig.chandra, 'namaste', t, 780, 1560, 0.9, { seed: 5, flip: true, haloColor: '#dfeeff', halo: 0.3 + 0.5 * turn });
  const [cx, cy] = S.rig.chandra.point(cp, 'torso', [0, -60]);
  sickness(fr, ctx, cx, cy, 300, 1 - turn, t);
  if (turn > 0) { glowDisc(fr, ctx, cx, cy, 340, '#eaf2ff', 0.5 * turn); }
});

// ---- the boon: one fortnight waning, one waxing
plate(['boon', 0, -0.4], { place: 'phases', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#05070f', '#0e1430', '#1a1a2a');
  starfield(fr, ctx, t, 31, { n: 150 });
  const done = inv(sh.t0, sh.t0 + 4.4, t) * 30;
  for (let i = 0; i < 30; i++) {
    const a = -Math.PI / 2 + (i / 30) * TAU;
    const x = 540 + Math.cos(a) * 380, y = 960 + Math.sin(a) * 380;
    const on = clamp(done - i);
    ctx.save(); ctx.globalAlpha = 0.25 + 0.75 * on;
    moonPhase(fr, ctx, x, y, 30, 0.5 + i / 30, { glow: on * 0.6, ring: false });
    ctx.restore();
  }
  const big = 0.5 + clamp(done / 30);
  moonPhase(fr, ctx, 540, 960, 150, big, { glow: 1, face: true });
  dress(fr, t, { leaves: true });
});
plate(['boon', 9], { place: 'sea', focus: [540, 640], zoom: 1.3 }, (fr, t, S, sh) => {
  // ever since: the moon over the sea thins and fills, thins and fills
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.5 + 0.36 * Math.sin((t - sh.t0) * 2.4), river: false, moonX: 540, moonY: 620, moonR: 190 });
});

// ---- Somnath
plate(['somnath', 0, -0.4], { place: 'sea', on: [540, 1420, 1.0], shot: 'wide', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const fade = smooth(inv(sh.t0 + 0.4, sh.t0 + 1.8, t));
  seaShore(fr, t, { moon: 0.5, moonX: 820, moonY: 380, moonR: 80, river: false, linga: 0.4 + 0.6 * fade });
  if (fade < 1) {
    const p = puppet(fr, S.rig.shiva, 'bless', t, 540, 1420, 1.0, { seed: 9, moon: 0, haloColor: '#cfe6ff', halo: 0.8 * (1 - fade), board: false, alpha: 1 - fade });
    
  }
});
plate(['somnath', 6], { place: 'sea', move: 'panL' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.5, moonX: 250, moonY: 360, moonR: 80, river: false, temple: smooth(inv(sh.t0, sh.t0 + 1.4, t)) });
});
plate(['somnath', 11], { place: 'lamps', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#1a120c', '#3a2616', '#1a0e08');
  motes(ctx, fr, t, 21, { n: 40 });
  for (let i = 0; i < 12; i++) {
    const row = Math.floor(i / 4), col = i % 4;
    const x = 180 + col * 240, y = 520 + row * 430;
    hang(ctx, x, y, y, t, 200 + i, (c) => shrineLantern(fr, c, i === 0 ? 1.15 : 0.85, t, i, i === 0 ? smooth(inv(sh.t0 + 0.6, sh.t0 + 1.2, t)) : 0.12), { swing: 1.6 });
  }
  dress(fr, t, { color: '#4a0e10' });
});

// ---- the light returns; Prabhasa named
plate(['prabhasa', 0, -0.4], { place: 'sea', on: [540, 1600, 1.3], shot: 'full', angle: 'low' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const back = smooth(inv(sh.t0, sh.t0 + 2.0, t));
  seaShore(fr, t, { moon: 0.5, moonX: 540, moonY: 420, moonR: 120 + 40 * back, river: false });
  puppet(fr, S.rig.chandra, [[0, 'stand'], [sh.t0 + 0.6, 'blessHigh']], t, 540, 1600, 1.3, { seed: 5, haloColor: '#eaf2ff', halo: 0.4 + 0.6 * back, board: false });
});
plate(['prabhasa', 6], { place: 'sea', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  seaShore(fr, t, { moon: 0.5, moonX: 250, moonY: 380, moonR: 110, river: false, temple: 1 });
});

// ---- the crescent on Shiva's head, as tradition tells
plate(['crescent', 0, -0.4], { place: 'screen', focus: [540, 1000], zoom: 1.1, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  cloth(fr, t, { floor: 1490 });
  silhouette(fr, (c) => {
    const p = S.rig.shiva.plant({ ...POSES.bless, moon: 1, root: { x: 540, y: 0, scale: 0.95 } }, 1380);
    S.rig.shiva.draw(c, p, { mono: '#140d07' });
  }, { who: ['shiva'] });
  frameScreen(fr, t, { floor: 1490 });
});
plate(['crescent', 4], { place: 'night', on: [540, 1560, 1.3], shot: 'close', move: 'rise', focus: [540, 830] }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nightStage(fr, t, { moon: null, floor: 1560, clouds: false });
  const set = smooth(inv(sh.t0 + 0.4, sh.t0 + 2.4, t));
  const p = puppet(fr, S.rig.shiva, 'bless', t, 540, 1560, 1.3, { seed: 9, haloColor: '#cfe6ff', halo: 0.8, moon: smooth(inv(0.75, 1, set)) });
  // the moon comes down on its thread and becomes the crescent in his jata
  const [hx, hy] = S.rig.shiva.point(p, 'crown', [26, -148]);
  if (set < 1) hang(fr.ctx, lerp(hx + 140, hx, set), lerp(hy - 420, hy, set), lerp(300, 620, set), t, 2, (c) => { c.globalAlpha = 1 - set * set; moonPhase(fr, c, 0, 0, lerp(80, 30, set), 0.12, { glow: 0.8 }); }, { swing: 0.6 });
  crescentGlow(fr, fr.ctx, S.rig.shiva, p, smooth(inv(0.6, 1, set)));
});

// ---- and truly: twenty-seven nights, twenty-seven stars
plate(['truly', 0, -0.4], { place: 'stars', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#03050d', '#0a1028', '#141a30');
  starfield(fr, ctx, t, 47, { n: 260 });
  moonPhase(fr, ctx, 540, 900, 110, 0.5, { glow: 1, face: true, ring: false });
});
plate(['truly', 3], { place: 'wheel', move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nakshatraWheel(fr, t, { travel: inv(sh.t0, sh.t1 + 2, t) });
});
plate(['truly', 16], { place: 'wheel', move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nakshatraWheel(fr, t, { travel: inv(sh.t0, sh.t1, t) * 0.25, step: true });
});
plate(['truly', 21], { place: 'wheel', focus: [540, 960], zoom: 1.12, move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  nakshatraWheel(fr, t, { travel: 0, show: smooth(inv(sh.t0 + 0.6, sh.t0 + 2.2, t)), figures: (c, i, x, y, a) => {
    // the twenty-seven nakshatras as the moon's wives, Rohini the fourth
    const rig = i === 3 ? S.rohini : S.wives[i % S.wives.length];
    rig.draw(c, rig.plant({ ...POSES.namaste, root: { x, y: 0, scale: 0.16, flip: Math.cos(a) > 0 } }, y + 40), {});
  } });
});

// ---- look at tonight's moon
plate(['ask', 0, -0.4], { place: 'town', focus: [680, 1000], zoom: 1.3, move: 'pull' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#05070f', '#141c3a', '#2a2a3a', 1300);
  starfield(fr, ctx, t, 53, { n: 140, y1: 1100 });
  moonPhase(fr, ctx, 700, 500, 110, 0.32, { glow: 1, face: true });
  // a town's rooftops, a family on a terrace looking up
  ctx.fillStyle = '#0d0f1a';
  ctx.beginPath(); ctx.moveTo(-100, H);
  for (const [x, y] of [[-100, 1300], [120, 1300], [120, 1220], [300, 1220], [300, 1340], [460, 1340], [460, 1180], [520, 1140], [580, 1180], [580, 1360], [800, 1360], [800, 1260], [1180, 1260]]) ctx.lineTo(x, y);
  ctx.lineTo(1180, H); ctx.closePath(); ctx.fill();
  for (const [x, y] of [[200, 1260], [370, 1380], [690, 1400], [960, 1300]]) { ctx.fillStyle = '#ffcf6a'; ctx.fillRect(x, y, 22, 30); glowDisc(fr, ctx, x + 11, y + 15, 50, '#ffcf6a', 0.4); }
  puppet(fr, S.villager, 'lookUp', t, 640, 1360, 0.42, { seed: 60, board: false, halo: 0.2, flip: false });
  puppet(fr, S.wives[4], 'lookUp', t, 720, 1360, 0.38, { seed: 62, board: false, halo: 0.2 });
});
plate(['ask', 8], { place: 'sky', focus: [540, 860], zoom: 1.12, move: 'push' }, (fr, t, S, sh) => {
  shoot(fr, sh, t);
  const { ctx } = fr;
  sky(ctx, '#05070f', '#141c3a', '#1a1a2a');
  starfield(fr, ctx, t, 59, { n: 160 });
  // the question in the sky: the moon thins (waning), then fills (waxing)
  const u = smooth(inv(sh.t0, sh.t1, t));
  const ph = u < 0.5 ? lerp(0.5, 0.85, smooth(u * 2)) : lerp(0.15, 0.5, smooth(u * 2 - 1));
  hang(ctx, 540, 860, 760, t, 41, (c) => moonPhase(fr, c, 0, 0, 250, ph, { glow: 0.8, face: true }), { swing: 1 });
});

// ---- the curtain call: the cast in a row on the lit stage, then the curtains close, as both
// reference films end
plate(['curtain', 0, -0.5], { place: 'stage', zoom: 1.02, move: 'pull', amount: 0.3 }, (fr, t, S, sh) => {
  const { ctx } = fr;
  shoot(fr, sh, t);
  // the painted backdrop: a warm cloth with a mandala of the moon's phases and marigold strings
  ctx.fillStyle = gradient(ctx, 0, 0, 0, H, [[0, '#3a1c10'], [0.45, '#d8b47a'], [0.8, '#b88a4e'], [1, '#3a2010']]);
  ctx.fillRect(-200, -200, W + 400, H + 400);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU, r = 190;
    moonPhase(fr, ctx, 540 + Math.cos(a) * r, 400 + Math.sin(a) * r, 28, k / 12, { glow: 0.2, ring: false });
  }
  moonPhase(fr, ctx, 540, 400, 95, 0.5, { glow: 0.5, face: true });
  garland(ctx, t, { y: 150, sag: 50, swags: 4, seed: 9 });
  boards(ctx, 1090, { color: '#4a2a14' });
  // the cast, each on its stand, filling the stage as the references' curtain calls do
  const row = [[S.rig.daksha, 150, 'bless'], [S.rohini, 345, 'namaste'], [S.rig.chandra, 540, 'bless'], [S.rig.shiva, 735, 'bless'], [S.rig.brahma, 930, 'bless']];
  // footlights: a row of little lamps along the front of the stage
  for (let k = 0; k < 9; k++) diya(fr, ctx, 70 + k * 117, 1520, 0.9, t, 90 + k);
  // the cast stands above the captions, on the front of the stage
  row.forEach(([rig, x, pose], i) => puppet(fr, rig, pose, t, x, 1090, 0.64, { seed: 80 + i, halo: 0.3, flip: x > 600 }));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  sideDrapes(fr, ctx, t, { open: 0.86 });
  pelmet(ctx, { mono: null });
  const close = smooth(inv(sh.t1 - 1.6, sh.t1 - 0.2, t));
  if (close > 0) curtainsFn(fr, ctx, close, t, { pelmetAlpha: 1 });
}, { kind: 'dip', dur: 0.7 });


// ------------------------------------------------------------------ the film

export default film({
  seed: 20261220,
  plates,
  cast: () => ({
    rig: { chandra: humanoid(CAST.chandra), daksha: humanoid(CAST.daksha), brahma: humanoid(CAST.brahma), shiva: humanoid(CAST.shiva) },
    rohini: humanoid(CAST.rohini),
    wives: Array.from({ length: 9 }, (_, k) => humanoid(CAST.nakshatra(k + 1))),
    devas: Array.from({ length: 4 }, (_, k) => humanoid(CAST.deva(k))),
    villager: humanoid(CAST.villager),
    villager2: humanoid(CAST.villagerWoman),
  }),
});
