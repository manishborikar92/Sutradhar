// A man born in gold that nothing can pierce cuts it off himself and gives it to the one god who wants him dead, knowing who it is.
// The gold is the brightest thing in every picture until it is gone; then the only light left on him is a weapon with one throw.
// Shots start on the words that name them; what is done happens at the timeline's events, which the sound shares.
import { film, chain } from '../../theatre/film.mjs';
import { give, strike, volley } from '../../theatre/actions/index.mjs';
import { KX, IX, G, M, SUN, DO, terrace, field, chamber, river, night, dream, karna, beggar, indra, sun, onHeart, cutting, armed, goldInShadow, round, landIn, realmIn, cradle, nightfall, rigs, at, one, says, step, shape, dark, seg, player, poseOf, PALM, vision, breastplate, goldFlakes, shakti, couch, bolster, godRays, haloRings, glowDisc, W, H, lerp, clamp, rgba, TAU } from './scenes.mjs';

const { plates, plate } = chain();
const CUT = { kind: 'cut', dur: 0 }, SOFT = { kind: 'dissolve', dur: 0.35 }, LATER = { kind: 'dip', dur: 0.4 };
const GOLDLAMP = { from: [540, 900], color: '#4a2a1c' }, VIOLET = { from: [540, 860], color: '#3a2258' };
const near = { pillar: null };
/** The god whose shadow falls from a beggar's feet. */
const CROWNED = (S) => ({ shadow: { rig: S.I, story: 'the beggar is Indra: his shadow keeps the crown his cloth hides' } });

// ---- the price
plate(0, { place: 'terrace', focus: [372, 1000], zoom: 2.75, shot: 'close', move: 'rise' }, terrace(near, (fr, t, S) => { const e = S.event('gold'), k = seg(t, e - 0.5, e + 0.2); godRays(fr, fr.ctx, KX, 1040, { angle: 0, spread: TAU, n: 18, len: 900, color: '#ffe08a', alpha: 0.16 * k, t }); karna(fr, t, S, DO.unmoved); glowDisc(fr, fr.ctx, KX + 6, 1040, 230, '#ffd870', 0.35 * k); }));
plate(['m1', 7, -0.2], { place: 'field', focus: [540, 1040], zoom: 1.22, shot: 'full', move: 'push', group: true }, field({}, (fr, t, S) => S.blow.draw(fr, t)), CUT);
plate(['m1', 15, -0.2], { place: 'dark', focus: [530, 985], zoom: 1.75, shot: 'medium', move: 'push' }, dark((fr, t, S) => { const q = cutting(fr, t, S, DO.looksHand, { x: 500, y: 1500, s: 1.2, board: false, mail: lerp(1, 0.4, clamp((t - S.event('blade') + 0.45) / 1.5)) }); goldFlakes(fr, fr.ctx, q.edge, t - S.event('blade'), { n: 34, w: 60 }); }, GOLDLAMP), SOFT);
/** The whole armour on a beggar's open palm, and on the cloth behind him the shadow of the one he is. */
const onPalm = (fr, t, S, k = 1) => {
  const c = fr.ctx; shape(fr, t, S.I, 590, 1690, 1.75, DO.god, { flip: true, seed: 12, hold: { F: null, B: 'vajra' }, board: false }, 1, '#0c0610');
  const p = beggar(fr, t, S, DO.begs, { x: 700, y: 1500, s: 1.12, board: false, plant: 60 }), h = S.B.point(p, 'handF', PALM); at(c, h[0], h[1] - 118, (d) => breastplate(fr, d, 1.36, t, { glow: 0.7 * k, rings: true }));
};
plate(['m1', 24, -0.15], { place: 'dark', focus: [560, 960], zoom: 1.34, shot: 'full', angle: 'low', move: 'rise' }, dark((fr, t, S) => onPalm(fr, t, S), { from: [500, 1000], color: '#6a3c22' }), { kind: 'dissolve', dur: 0.25 });
plate(['m1', 28, -0.15], { place: 'terrace', focus: [470, 950], zoom: 1.75, shot: 'medium', angle: 'low', move: 'push' }, terrace(near, (fr, t, S) => karna(fr, t, S, [[0, DO.unmoved], [S.event('what-price') - 0.25, { ...DO.demands, face: { brow: 'calm' } }]])), CUT);

// ---- born in it
plate(['m2', 0, -0.2], { place: 'field', focus: [480, 1010], zoom: 1.5, shot: 'medium', move: 'push' }, field({}, (fr, t, S) => S.rain.draw(fr, t)), SOFT);
plate(['m2', 4, -0.2], { place: 'river', focus: [540, 1080], zoom: 1.32, shot: 'wide', move: 'push' }, river({}, (fr, t, S) => { nightfall(fr, 0.62); cradle(fr, t, S, 540, 1290 + 7 * Math.sin(t * 1.3), 1.2); }), SOFT);

// ---- a dream
const SLEEP = { root: { rot: -90 }, j: { thighF: 4, shinF: 8, thighB: -2, shinB: 4, armF: 5, foreF: -8, armB: 4, foreB: -4, head: -6, torso: 0 }, face: { open: 0, brow: 'calm' } };
/** Karna asleep on his couch. gold: how brightly the mail burns. */
const asleep = (fr, t, S, gold = 1, X = 540, Y = 1352) => {
  const c = fr.ctx; couch(c, X, Y, 920); bolster(c, X - 330, Y - 16, 1.15); const p = one(fr, t, S.K, X + 50, Y - 6, 1, { seed: 3, keys: SLEEP, aloft: true }), h = S.K.point(p, 'torso', [6, -96]);
  glowDisc(fr, c, ...h, 300, '#ffd870', 0.55 * gold); return h;
};
plate(['m3', 0, -0.2], { place: 'chamber', focus: [540, 1000], zoom: 1.06, shot: 'establish', move: 'push' }, chamber({}, (fr, t, S) => asleep(fr, t, S, 0.7)), LATER);
plate(['m3', 2, -0.25], { place: 'chamber', focus: [540, 960], zoom: 1.12, shot: 'wide', move: 'rise' }, chamber((t, S) => ({ light: seg(t, S.event('sun-comes') - 0.25, S.event('sun-comes') + 0.7) }), (fr, t, S) => { const e = S.event('sun-comes'), k = seg(t, e, e + 0.7); if (k > 0) vision(fr, S.Su, [[0, DO.pleads]], t, 560, 1000, 0.94, { amt: k, flip: true, r: 360, color: '#ffd070' }); asleep(fr, t, S, 0.6 + 0.4 * k); }), SOFT);
plate(['m3', 7, -0.2], { place: 'dream', focus: [540, 960], zoom: 1.18, shot: 'full', angle: 'low', move: 'push' }, dream({ sun: [540, 930, 400], fierce: 0.2 }, (fr, t, S) => {
  // in the disc of the sun a king of gods puts on a beggar
  const e = S.event('disguise'), k = seg(t, e - 0.2, e + 0.3), o = { seed: 12, flip: true };
  if (k < 1) one(fr, t, S.I, 560, 1330, 1.12, { ...o, keys: DO.god, hold: { F: null, B: 'vajra' }, alpha: 1 - k }); if (k > 0) beggar(fr, t, S, [[e, DO.bent]], { x: 560, y: 1330, s: 1.12, alpha: k });
}), SOFT);
/** The two of them in the dream. */
const pair = (fr, t, S, sk, kk, o = {}) => { sun(fr, t, S, sk, o.sun); karna(fr, t, S, kk, o.karna); };
plate(['m3', 10, -0.2], { place: 'dream', focus: [545, 1010], zoom: 1.24, shot: 'full', move: 'drift', group: true }, dream({ sun: [600, 720, 220] }, (fr, t, S) => { const e = S.event('asked-for'), k = seg(t, e - 0.4, e + 0.2); sun(fr, t, S, [[e - 0.3, DO.pleads], [e, DO.pointsAt]], { speak: says(S, 'm3', 10, 13) }); onHeart(fr, t, S, DO.listens, k); glowDisc(fr, fr.ctx, KX + 6, 1040, 220, '#ffe08a', 0.5 * k); }), CUT);
plate(['m3', 14, -0.15], { place: 'dream', focus: [540, 960], zoom: 1.2, shot: 'full', move: 'push' }, dream({ sun: [540, 860, 330], fierce: 0.1 }, (fr, t, S) => {
  const e = S.event('enemy'), k = seg(t, e - 0.55, e - 0.05), g = S.word('m3', 19);
  one(fr, t, S.I, 730, 1400, 1.22, { seed: 12, flip: true, keys: [[g - 0.2, DO.god], [g + 0.2, { ...DO.shows, hands: { F: 'open' }, j: { ...DO.shows.j, armF: -58, foreF: -8 } }]], hold: { F: null, B: 'vajra' } }); if (k < 1) shape(fr, t, S.A, 430, 1440, 1.02, DO.stands, { hold: { F: null, B: 'bow' } }, 1 - k); else one(fr, t, S.A, 430, 1440, 1.02, { keys: DO.stands, hold: { F: null, B: 'bow' }, seed: 5 });
}), CUT);

// ---- do not give it
plate(['m4', 0, -0.15], { place: 'dream', focus: [725, 960], zoom: 1.9, shot: 'close', move: 'rise' }, dream({ sun: [600, 720, 220] }, (fr, t, S) => sun(fr, t, S, [[S.event('refuse') - 0.2, DO.pleads], [S.event('refuse') + 0.1, DO.forbids]], { speak: says(S, 'm4', 0, 1) })), CUT);
plate(['m4', 2, -0.2], { place: 'chamber', focus: [400, 1190], zoom: 1.75, shot: 'medium', move: 'pull' }, chamber((t, S) => ({ light: 0.7 * (1 - seg(t, S.event('dims') - 0.3, S.event('dims') + 0.5)) }), (fr, t, S) => { const e = S.event('dims'), k = 1 - seg(t, e - 0.2, e + 0.45); asleep(fr, t, S, k); nightfall(fr, 0.7 * (1 - k)); }), SOFT);

// ---- his word
plate(['m5', 0, -0.15], { place: 'dream', focus: [370, 960], zoom: 1.85, shot: 'medium', move: 'push' }, dream({ sun: [600, 720, 220] }, (fr, t, S) => { const e = S.event('his-word'); onHeart(fr, t, S, DO.stands, seg(t, e - 0.5, e), { speak: says(S, 'm5', 2, 4) }); }), SOFT);
plate(['m5', 5, -0.2], { place: 'terrace', focus: [540, 1040], zoom: 1.28, shot: 'full', move: 'drift', group: true }, terrace({}, (fr, t, S) => S.alms.draw(fr, t)), SOFT);
plate(['m5', 11, -0.2], { place: 'dream', focus: [520, 990], zoom: 1.3, shot: 'full', move: 'push', group: true }, dream({ sun: [600, 720, 220] }, (fr, t, S) => pair(fr, t, S, DO.pleads, DO.tells, { karna: { speak: says(S, 'm5', 11, 16) } })), SOFT);
plate(['m5', 'hold', 0.1], { place: 'dream', focus: [730, 960], zoom: 1.8, shot: 'medium', move: 'pull' }, dream({ sun: [600, 720, 220] }, (fr, t, S, sh) => sun(fr, t, S, [[sh.t0, DO.pleads], [sh.t0 + 0.55, DO.lowers]])), CUT);

// ---- one noon
plate(['m6', 0, -0.05], { place: 'terrace', focus: [540, 960], zoom: 1.04, shot: 'establish', move: 'push' }, terrace({}, (fr, t, S) => { goldInShadow(fr); karna(fr, t, S, DO.prays); }), LATER);
plate(['m6', 2, -0.15], { place: 'terrace', focus: [560, 1090], zoom: 1.14, shot: 'wide', move: 'drift', group: true }, terrace({}, (fr, t, S, sh) => {
  const e = S.event('staff'), u = clamp((t - sh.t0) / (e - sh.t0)), w = u < 1 ? step(t, 0.2, 1.05, 0.8 * Math.min(1, (1 - u) * 5)) : null;
  goldInShadow(fr); karna(fr, t, S, [[e - 0.3, DO.prays], [e + 0.3, DO.stands]]); beggar(fr, t, S, w ? { ...w, j: { ...w.j, torso: 13, armB: -22, foreB: -52 } } : DO.bent, { x: lerp(1010, IX, u), ...CROWNED(S) });
}), CUT);
plate(['m6', 6, -0.2], { place: 'terrace', focus: [715, 985], zoom: 1.72, shot: 'medium', move: 'push' }, terrace(near, (fr, t, S) => { const e = S.event('points'); beggar(fr, t, S, [[e - 0.45, DO.bent], [e, DO.pointsAt]], { speak: says(S, 'm6', 7, 8), ...CROWNED(S) }); }), CUT);
plate(['m6', 9, -0.2], { place: 'terrace', focus: [352, 1030], zoom: 3, shot: 'extreme', move: 'sink' }, terrace(near, (fr, t, S) => { const e = S.event('cut-it'); karna(fr, t, S, DO.stands); glowDisc(fr, fr.ctx, KX + 6, 1050, 190, '#ffd870', 0.15 + 0.25 * seg(t, e - 0.2, e + 0.1)); }), CUT);
plate(['m6', 12, -0.2], { place: 'terrace', focus: [545, 1010], zoom: 1.32, shot: 'full', move: 'pull', group: true }, terrace({}, (fr, t, S) => { const a = S.word('m6', 12), h = S.word('m6', 14) + 0.45; beggar(fr, t, S, [[a - 0.5, DO.pointsAt], [a, DO.begs]], { speak: says(S, 'm6', 12, 14), ...CROWNED(S) }); onHeart(fr, t, S, DO.listens, seg(t, h, h + 0.55)); }), CUT);

// ---- take anything else
const let2 = (fr, t, S, e, seed, draw, r = 215) => round(fr, t, 556, 480, r, seg(t, e - 0.6, e - 0.02), seed, (c) => draw(c, r));
plate(['m7', 0, -0.1], { place: 'terrace', focus: [540, 960], zoom: 1.06, shot: 'wide', move: 'push', group: true }, terrace(near, (fr, t, S) => { let2(fr, t, S, S.event('land'), 5, (c, r) => landIn(fr, c, r, t, S)); karna(fr, t, S, [[S.word('m7', 0), DO.listens], [S.word('m7', 1), DO.offers]], { speak: says(S, 'm7', 2, 4) }); beggar(fr, t, S, DO.bent, CROWNED(S)); }), CUT);
plate(['m7', 5, -0.2], { place: 'terrace', focus: [540, 900], zoom: 1.08, shot: 'wide', move: 'drift', group: true }, terrace((t, S) => ({ ...near, city: seg(t, S.event('realm') - 0.8, S.event('realm') + 0.2) }), (fr, t, S) => { let2(fr, t, S, S.event('realm'), 9, (c, r) => realmIn(fr, c, r, t), 235); karna(fr, t, S, [[0, DO.offers], [S.event('realm') - 0.3, { ...DO.offers, j: { ...DO.offers.j, armB: 96, armF: -64, foreF: -40 } }]], { speak: says(S, 'm7', 5, 9) }); beggar(fr, t, S, DO.bent, CROWNED(S)); }), CUT);
plate(['m7', 10, -0.15], { place: 'terrace', focus: [715, 960], zoom: 1.95, shot: 'medium', move: 'pull' }, terrace(near, (fr, t, S) => { const e = S.event('will-not'), n = Math.sin((t - e + 0.1) * 9) * 7 * seg(t, e - 0.2, e) * (1 - seg(t, e + 0.55, e + 0.8)); beggar(fr, t, S, [[e - 0.4, DO.bent], [e, { ...DO.refuses, j: { ...DO.refuses.j, head: 4 + n } }]], CROWNED(S)); }), CUT);

// ---- I know you
plate(['m8', 0, -0.1], { place: 'terrace', focus: [365, 890], zoom: 3, shot: 'extreme', move: 'push' }, terrace(near, (fr, t, S) => karna(fr, t, S, [[S.event('smiles') - 0.3, DO.listens], [S.event('smiles') + 0.15, DO.knows]])), CUT);
plate(['m8', 3, -0.15], { place: 'terrace', focus: [545, 1030], zoom: 1.24, shot: 'full', move: 'drift', group: true }, terrace({}, (fr, t, S) => { const e = S.event('recognised'); karna(fr, t, S, DO.knows, { speak: says(S, 'm8', 4, 7) }); beggar(fr, t, S, [[e - 0.15, DO.bent], [e + 0.15, DO.caught]], CROWNED(S)); }), CUT);
plate(['m8', 8, -0.2], { place: 'terrace', focus: [712, 905], zoom: 2.85, shot: 'close', move: 'push' }, terrace(near, (fr, t, S) => { const e = S.event('named'); beggar(fr, t, S, DO.caught, CROWNED(S)); fr.appear(fr.ctx, 'indra', 700, 890, 60); glowDisc(fr, fr.ctx, IX, 900, 260, '#ffe6a8', 0.35 * seg(t, e, e + 0.4)); }), CUT);
plate(['m8', 'hold', 0.18], { place: 'terrace', focus: [600, 980], zoom: 1.16, shot: 'full', angle: 'low', move: 'rise', group: true }, terrace({}, (fr, t, S) => {
  const e = S.event('revealed'), k = seg(t, e - 0.2, e + 0.45), c = fr.ctx; karna(fr, t, S, DO.unmoved);
  if (k > 0) { godRays(fr, c, IX, 1080, { angle: 0, spread: TAU, n: 20, len: 1100, color: '#fff0c0', alpha: 0.3 * Math.sin(Math.PI * clamp((t - e + 0.2) / 1.3)), t }); haloRings(c, IX, 900, 200, t, { alpha: 0.5 * k }); }
  if (k < 1) beggar(fr, t, S, DO.caught, { ...CROWNED(S), alpha: 1 - k }); if (k > 0) indra(fr, t, S, DO.god, { alpha: k });
}), CUT);

// ---- the bargain
const face2 = (fr, t, S, kk, ik, o = {}) => { indra(fr, t, S, ik, o.i); karna(fr, t, S, kk, o.k); };
plate(['m9', 0, -0.15], { place: 'terrace', focus: [545, 1010], zoom: 1.28, shot: 'full', move: 'drift', group: true }, terrace({}, (fr, t, S) => face2(fr, t, S, [[S.event('take-it') - 0.3, DO.stands], [S.event('take-it') + 0.15, DO.gives]], [[S.word('m9', 0), DO.god], [S.word('m9', 1) + 0.2, DO.troubled]], { k: { speak: says(S, 'm9', 2, 4) } })), CUT);
plate(['m9', 5, -0.2], { place: 'terrace', focus: [455, 955], zoom: 1.7, shot: 'medium', angle: 'low', move: 'push' }, terrace(near, (fr, t, S) => karna(fr, t, S, [[S.word('m9', 5), DO.gives], [S.word('m9', 7), DO.demands]], { speak: says(S, 'm9', 5, 9) })), CUT);
plate(['m9', 10, -0.15], { place: 'flight', focus: [540, 960], zoom: 1.08, shot: 'wide', move: 'push' }, dark((fr, t, S) => {
  // the weapon by itself, waking
  const e = S.event('weapon'), k = seg(t, e - 0.15, e + 0.3), c = fr.ctx; godRays(fr, c, 540, 900, { angle: 0, spread: TAU, n: 18, len: 1100, color: '#b088ff', alpha: 0.22 * k, t }); at(c, 540, 1330, (d) => { d.rotate(-Math.PI / 2 + 0.05 * Math.sin(t * 1.3)); shakti(fr, d, 1080, t, { power: 0.25 + 0.75 * k }); });
}, VIOLET), SOFT);
plate(['m9', 12, -0.15], { place: 'flight', focus: [540, 960], zoom: 1.05, shot: 'establish', move: 'panR' }, night({ light: [540, 1500] }, (fr, t, S, sh) => {
  // it crosses the whole night, bending after the one it was thrown at
  const c = fr.ctx, e = S.event('never-misses'), P = (q) => [lerp(-120, 840, q), 1080 - 760 * Math.sin(q * 2.35) + 430 * q], u = clamp((t - sh.t0) / (e + 0.12 - sh.t0)) ** 1.15, X = P(1);
  shape(fr, t, S.D[1], X[0] + 10, X[1] + 270, 0.84, [[e - 0.3, DO.stands], [e + 0.15, DO.caught]], { flip: true, seed: 6 }, 1, '#170d2c');
  c.save(); c.globalCompositeOperation = 'screen'; c.lineCap = 'round'; for (let k = 0; k < 40; k++) { const a = u - k * 0.014, b = a - 0.016; if (b < 0) break; c.beginPath(); c.moveTo(...P(a)); c.lineTo(...P(b)); c.strokeStyle = rgba(k < 10 ? '#ffe0a0' : '#8a50e0', 0.7 * (1 - k / 40)); c.lineWidth = 30 * (1 - k / 44); c.stroke(); } c.restore();
  if (u < 1) { const p = P(u), q = P(u + 0.01); at(c, ...p, (d) => { d.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); d.translate(-250, 0); shakti(fr, d, 420, t, { power: 1 }); }); }
  else { const z = clamp((t - e - 0.12) / 0.7); glowDisc(fr, c, ...X, 700, '#fff0d0', 1 - z); haloRings(c, ...X, 90 + 500 * z, t, { alpha: 1 - z }); }
}), CUT);

// ---- one, and no more
const grip = (fr, t, S, ik, o = {}) => armed(fr, t, S, S.I, ik, { x: IX, flip: true, seed: 12, hold: { F: null, B: 'vajra' }, ...o });
plate(['m10', 0, -0.15], { place: 'terrace', focus: [560, 960], zoom: 1.14, shot: 'full', angle: 'low', move: 'rise', group: true }, terrace((t, S) => ({ dim: seg(t, S.event('agreed') - 0.5, S.event('agreed') + 0.2) }), (fr, t, S) => { const e = S.event('agreed'), k = seg(t, e - 0.4, e + 0.1); karna(fr, t, S, DO.listens); if (k > 0) grip(fr, t, S, [[e - 0.5, DO.troubled], [e, DO.shows]], { L: 430 * k, power: k }); else indra(fr, t, S, [[e - 0.5, DO.troubled], [e, DO.shows]]); }), SOFT);
const ROW = [[110, 0], [322, 1], [540, 2], [758, 3], [970, 0]];
plate(['m10', 6, 0.15], { place: 'field', focus: [540, 1010], zoom: 1.06, shot: 'wide', move: 'push', group: true }, field({}, (fr, t, S, sh) => {
  // a whole line of enemies, and the one it takes
  const c = fr.ctx, e = S.event('only-one'), k = seg(t, e + 0.05, e + 0.6); nightfall(fr, 0.95); glowDisc(fr, c, 540, 1180, 760, '#a070ff', 0.7);
  ROW.forEach(([x, d], i) => { c.save(); if (i === 2 && k > 0) { c.translate(x, 1480); c.rotate(1.45 * k); c.translate(-x, -1480); } shape(fr, t, S.D[d], x, 1480, 0.92, i === 2 && t > e ? DO.caught : DO.stands, { flip: true, seed: 5 + i }, 1, '#120a1e'); c.restore(); });
  const u = clamp((t - e + 0.55) / 0.55), X = [548, 1090]; if (u > 0 && u < 1) at(c, lerp(-260, X[0], u), lerp(560, X[1], u), (d) => { d.rotate(Math.atan2(X[1] - 560, X[0] + 260)); d.translate(-260, 0); shakti(fr, d, 420, t, { power: 1 }); });
  if (u >= 1) { const z = clamp((t - e) / 0.5); glowDisc(fr, c, ...X, 260, '#e8d0ff', 1 - z); haloRings(c, ...X, 60 + 340 * z, t, { alpha: 1 - z }); }
}), CUT);

// ---- the one he wants
plate(['m11', 0, -0.15], { place: 'field', focus: [600, 960], zoom: 1.5, shot: 'medium', move: 'rise' }, field({}, (fr, t, S) => { const e = S.event('the-man'); one(fr, t, S.A, 640, 1470, 1, { flip: true, seed: 5, keys: [[e - 0.4, DO.stands], [e + 0.1, { ...DO.demands, hands: { F: 'fist' } }]], hold: { F: null, B: 'bow' } }); }), SOFT);
plate(['m11', 6, -0.2], { place: 'field', focus: [540, 1010], zoom: 1.2, shot: 'full', angle: 'low', move: 'pull', group: true }, field({}, (fr, t, S, sh) => {
  // Krishna comes between, one arm out
  const c = fr.ctx, e = S.event('guard'), k = seg(t, sh.t0, e); one(fr, t, S.A, 730, 1470, 1, { flip: true, seed: 5, keys: DO.stands, hold: { F: null, B: 'bow' } }); glowDisc(fr, c, 430, 1040, 460, '#8fc8ff', 0.4 * k); haloRings(c, 430, 900, 230, t, { alpha: 0.5 * k });
  one(fr, t, S.Kr, lerp(520, 400, k), 1500, 1.06, { flip: true, seed: 9, keys: [[e - 0.5, DO.stands], [e, { ...DO.demands, j: { ...DO.demands.j, armF: -86, foreF: -8, armB: 74, foreB: -10 }, hands: { F: 'open', B: 'open' }, face: { brow: 'calm' } }]] });
}), CUT);
plate(['m11', 'hold', 0.05], { place: 'terrace', focus: [560, 990], zoom: 1.2, shot: 'full', move: 'drift', group: true }, terrace({ dim: 1 }, (fr, t, S) => { karna(fr, t, S, DO.listens); grip(fr, t, S, DO.shows); }), CUT);

// ---- even so
plate(['m12', 0, -0.1], { place: 'terrace', focus: [450, 930], zoom: 1.85, shot: 'close', angle: 'low', move: 'push' }, terrace({ ...near, dim: 1 }, (fr, t, S) => { const e = S.event('even-so'); karna(fr, t, S, [[e - 0.35, DO.listens], [e + 0.1, DO.demands]], { speak: says(S, 'm12', 2, 4) }); }), CUT);

// ---- the cutting
plate(['m13', 0, -0.35], { place: 'terrace', focus: [545, 1010], zoom: 1.3, shot: 'full', move: 'drift', group: true }, terrace({ dim: 1 }, (fr, t, S) => S.bargain.draw(fr, t)), CUT);
const at13 = (fr, t, S, keys, o = {}) => { const q = cutting(fr, t, S, keys, { dart: true, ...o }); goldFlakes(fr, fr.ctx, q.edge, t - S.event('begins'), { n: 26, w: 54, until: S.event('last-plate') - S.event('begins') }); return q; };
plate(['m13', 2, -0.15], { place: 'terrace', focus: [375, 1010], zoom: 1.6, shot: 'medium', move: 'push' }, terrace({ ...near, dim: 1 }, (fr, t, S) => at13(fr, t, S, DO.looksHand)), CUT);
plate(['m13', 7, -0.2], { place: 'terrace', focus: [345, 1035], zoom: 3.1, shot: 'extreme', move: 'sink' }, terrace({ ...near, dim: 1 }, (fr, t, S) => at13(fr, t, S, DO.looksHand)), CUT);
plate(['m13', 12, -0.2], { place: 'terrace', focus: [372, 895], zoom: 2.9, shot: 'close', move: 'push' }, terrace({ ...near, dim: 1 }, (fr, t, S) => { at13(fr, t, S, { ...DO.unmoved, face: { brow: 'calm', open: 0.92 } }); }), CUT);
plate(['m13', 'hold', 0.0], { place: 'terrace', focus: [545, 1000], zoom: 1.14, shot: 'full', move: 'pull', group: true }, terrace({ dim: 1 }, (fr, t, S, sh) => { indra(fr, t, S, [[sh.t0, DO.troubled], [sh.t0 + 0.75, DO.looksAway]]); at13(fr, t, S, DO.unmoved); }), CUT);

// ---- gone
const dartAt = (fr, t, h) => at(fr.ctx, ...h, (c) => { c.rotate(-Math.PI / 2 - 0.16); shakti(fr, c, 430, t, { power: 0.8 }); });
plate(['m14', 0, -0.12], { place: 'terrace', focus: [545, 1010], zoom: 1.3, shot: 'full', move: 'drift', group: true }, terrace((t, S) => ({ dim: 1 - 0.6 * seg(t, S.word('m14', 0), S.word('m14', 4)) }), (fr, t, S) => { dartAt(fr, t, S.K.point(S.handing.at(t)[0], 'handB', PALM)); S.handing.draw(fr, t); }), CUT);
plate(['m14', 5, -0.2], { place: 'terrace', focus: [365, 985], zoom: 2.0, shot: 'medium', move: 'sink' }, terrace((t, S) => ({ ...near, dim: 0.4 - 0.4 * seg(t, S.event('wind') - 0.3, S.event('wind') + 0.4) }), (fr, t, S) => { const e = S.event('wind'); armed(fr, t, S, S.K, [[e - 0.3, DO.unmoved], [e + 0.4, { ...DO.stands, face: { brow: 'calm', open: 0.82 } }]], { side: 'B', a: -0.16, wind: seg(t, e - 0.15, e + 0.5) }); }), CUT);
plate(['m14', 9, -0.2], { place: 'terrace', focus: [400, 950], zoom: 1.7, shot: 'medium', move: 'rise' }, terrace(near, (fr, t, S) => armed(fr, t, S, S.K, [[S.word('m14', 9) - 0.2, DO.stands], [S.word('m14', 10) + 0.2, DO.looksHand]], { wind: 0.6, power: 0.8 })), CUT);
plate(['m14', 12, -0.2], { place: 'dark', focus: [540, 930], zoom: 1.12, shot: 'close', move: 'push' }, dark((fr, t, S) => { const e = S.event('one-throw'), k = seg(t, e - 0.2, e + 0.1); godRays(fr, fr.ctx, 540, 860, { angle: 0, spread: TAU, n: 14, len: 1000, color: '#b088ff', alpha: 0.2 * k, t }); armed(fr, t, S, S.K, { ...DO.shows, j: { ...DO.shows.j, armF: -74, foreF: -74 } }, { x: 330, y: 1960, s: 1.9, L: 340, a: 0.05, power: 0.7 + 0.3 * k, mail: 0 }); }, VIOLET), { kind: 'dissolve', dur: 0.25 });

// ---- only a man
const alone = (fr, t, S, keys, o = {}) => armed(fr, t, S, S.K, keys, { wind: 0.5, power: 0.55, ...o });
plate(['m15', 0, -0.12], { place: 'terrace', focus: [375, 960], zoom: 1.75, shot: 'medium', move: 'push' }, terrace(near, (fr, t, S) => alone(fr, t, S, DO.unmoved)), SOFT);
plate(['m15', 7, -0.2], { place: 'terrace', focus: [365, 905], zoom: 2.45, shot: 'close', move: 'rise' }, terrace(near, (fr, t, S) => alone(fr, t, S, [[S.word('m15', 7), DO.unmoved], [S.word('m15', 8), { ...DO.looksHand, face: { ...DO.looksHand.face, lookY: 0.4 } }]])), CUT);
plate(['m15', 9, -0.15], { place: 'terrace', focus: [540, 985], zoom: 1.05, shot: 'establish', move: 'pull' }, terrace({}, (fr, t, S, sh) => { alone(fr, t, S, DO.unmoved); const k = seg(t, sh.t1 - 0.55, sh.t1 - 0.05); if (k > 0) { const c = fr.ctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(6,3,8,${k})`; c.fillRect(0, 0, W, H); c.restore(); } }), CUT);

export default film({
  seed: 20261229,
  plates,
  cast: (S) => {
    const who = (rig, x, g, s, o) => player(rig, x, g, s, { ...o, keys: o.keys?.j ? [[0, o.keys]] : o.keys ?? 'stand' }), R = rigs(), none = { F: null, B: null }, K = (o = {}) => who(R.K, KX, G, M, { seed: 3, hold: none, mail: 1, ...o }), I = (keys) => who(R.I, IX, G, M, { seed: 12, flip: true, hold: { F: null, B: 'vajra' }, keys });
    const hit = S.event('sword-breaks'), alms = S.event('alms'), got = S.event('taken'), over = S.event('handed-over');
    return {
      ...R,
      blow: strike({ by: who(R.P[1], 700, 1480, 1, { seed: 6, flip: true, hold: none, keys: DO.stands }), to: who(R.K, 400, 1480, M, { seed: 3, hold: none, keys: DO.unmoved, mail: 1 }), weapon: 'sword', start: hit - 0.95, hit, end: hit + 0.9, breaks: true }),
      rain: volley({ by: 'warriors', to: who(R.K, 430, 1480, 1.02, { seed: 3, hold: none, keys: DO.unmoved, mail: 1 }), start: S.event('arrows') - 0.4, end: S.word('m2', 4) - 0.3, gap: 0.12 }),
      alms: give({ by: K({ keys: DO.stands }), to: who(R.E, IX - 10, G, 0.96, { seed: 9, flip: true, hold: none, keys: { j: { torso: 8, armF: -30, foreF: -50, armB: 6, foreB: -20 }, face: { brow: 'lift' } } }), what: 'coins', draw: (c, p) => { for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(p[0] + ((k * 37) % 46) - 23, p[1] - 6 - ((k * 23) % 22), 9, 0, TAU); c.fillStyle = k % 2 ? '#f0c04a' : '#d89a2a'; c.fill(); c.strokeStyle = '#3a1c10'; c.lineWidth = 2.4; c.stroke(); } }, start: alms - 0.8, meet: alms, end: alms + 0.85 }),
      bargain: give({ by: I(DO.troubled), to: K({ keys: DO.stands }), what: 'shakti', draw: (c, p) => at(c, ...p, (d) => { d.rotate(-Math.PI / 2 + 0.06); shakti({ emissive() {} }, d, 430, got, { power: 1 }); }), start: got - 1, meet: got, end: got + 0.9 }),
      handing: give({ by: K({ keys: { ...DO.unmoved, hands: { B: 'fist' } }, mail: 0 }), to: I([[over - 0.6, DO.looksAway], [over - 0.1, DO.troubled]]), what: 'mail', draw: (c, p) => at(c, p[0], p[1] - 40, (d) => breastplate({ emissive() {} }, d, 0.82, over, { glow: 0.8, rings: true })), start: over - 1, meet: over, end: over + 0.95 }),
    };
  },
});
