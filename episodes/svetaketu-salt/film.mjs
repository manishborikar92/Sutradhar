// A lump of salt in a pot of water. The film keeps the pot closed for the people in it and cuts it open for us; what is in the
// water is not shown to anyone until it has been tasted three times, and then it is seen in everything.
// Shots start on the words that name them; what is done happens at the timeline's events, which the sound shares.
import { film, chain } from '../../theatre/film.mjs';
import { give } from '../../theatre/actions/index.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { SX, UX, G, M, POTAT, BIG, DO, overPot, onRock, leaving, yard, night, dawn, road, sea, under, space, world, son, father, pot, inside, falling, sips, vedas, filled, rigs, at, one, says, step, dark, seg, player, poseOf, PALM, saltLump, waterPot, leafCup, within, grainsAbout, POT, globe, townToScale, fish, turtle, godRays, haloRings, glowText, glowDisc, hermitage, INK, lerp, clamp, inv, smooth, rgba, TAU } from './scenes.mjs';

const { plates, plate } = chain();
const LAMP = { from: [540, 900], color: '#24405a' };
/** How plainly the grains of the top, the middle and the bottom are seen, each from the moment it was tasted. */
const band = (t, S, k = 0.95) => (y) => { const u = (y - POT.brim) / (POT.foot - POT.brim), i = u < 0.34 ? 1 : u < 0.67 ? 2 : 3, e = S.event(`salty-${i}`); return k * seg(t, e - 0.12, e + 0.25); };

// ---- a riddle
const hookPot = (fr, t, S, o = {}) => { const f = falling(fr, t, S.event('lump-in') - 0.24, { gone: S.event('melts') + 0.1, from: -448 }); if (t < S.word('hook', 7) - 0.1) overPot(fr, t, S, [545, 545]); inside(fr, t, { ...o, inside: (c) => { f.inside(c); o.inside?.(c); } }); at(fr.ctx, BIG[0], BIG[1], (c) => { c.scale(BIG[2], BIG[2]); f.before?.(c); f.drops(c); }); };
plate(0, { place: 'dark', focus: [500, 850], zoom: 1.1, shot: 'medium', move: 'push' }, dark((fr, t, S) => hookPot(fr, t, S), LAMP));
plate(['hook', 5, 0.05], { place: 'dark', focus: [530, 920], zoom: 1.3, shot: 'medium', move: 'sink' }, dark((fr, t, S) => hookPot(fr, t, S), LAMP));
plate(['hook', 7, -0.1], { place: 'dark', focus: [540, 950], zoom: 1.32, shot: 'medium', move: 'push' }, dark((fr, t, S, sh) => {
  // the night goes by behind the pot, the moon and then the sun, while the lump wears away
  const c = fr.ctx, u = (t - sh.t0) / 1.9; [['#dfe8ff', 0], ['#ffd890', 0.62]].forEach(([col, d]) => { const q = (u - d) / 0.72; if (q < -0.1 || q > 1.2) return; const x = lerp(120, 960, q), y = 640 - 330 * Math.sin(clamp(q) * Math.PI); glowDisc(fr, c, x, y, 230, col, 0.8); c.beginPath(); c.arc(x, y, 58, 0, TAU); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); });
  hookPot(fr, t, S);
}, LAMP));
plate(['hook', 12, -0.15], { place: 'dark', focus: [540, 1010], zoom: 1.9, shot: 'close', move: 'rise' }, dark((fr, t, S) => { const e = S.event('really'); inside(fr, t, { seen: () => 0.42 * seg(t, e - 0.1, e + 0.15) * (1 - seg(t, e + 0.35, e + 0.9)) }); }, LAMP));
plate(['title', 0, -0.08], { place: 'dark', focus: [540, 960], zoom: 1.04, shot: 'wide', move: 'pull' }, dark((fr, t, S) => { godRays(fr, fr.ctx, 540, 900, { angle: 0, spread: TAU, n: 16, len: 1000, alpha: 0.08, t }); at(fr.ctx, 700, 1330, (c) => waterPot(fr, c, 1.25, t)); one(fr, t, S.Sv, 270, 1340, 0.98, { seed: 3, keys: [[0, DO.peers]] }); }, LAMP), { kind: 'dissolve', dur: 0.3 });

// ---- twelve years
plate(['home', 0, -0.1], { place: 'leaving', focus: [540, 1010], zoom: 1.1, shot: 'wide', move: 'drift', group: true }, leaving({}, (fr, t, S, sh) => { father(fr, t, S, [[0, DO.waves]]); one(fr, t, S.Bo, lerp(520, 330, (t - sh.t0) / 1.9), G, 0.7, { flip: true, seed: 5, keys: [[0, step(t, 0.1, 1.2, 0.8)]] }); }), { kind: 'dip', dur: 0.4 });
plate(['home', 6, -0.2], { place: 'road', focus: [500, 1010], zoom: 1.02, shot: 'establish', move: 'panL' }, road('morning', [300, 470])({}, (fr, t, S, sh) => one(fr, t, S.Bo, lerp(640, 390, (t - sh.t0) / 1.9), G + 10, 0.66, { flip: true, seed: 5, keys: [[0, step(t, 0.3, 1.2, 0.8)]] })), { kind: 'cut', dur: 0 });
plate(['home', 12, -0.15], { place: 'road-back', focus: [500, 1010], zoom: 1.02, shot: 'establish', move: 'panR' }, road('evening', [820, 520])({}, (fr, t, S, sh) => one(fr, t, S.Sv, lerp(300, 560, (t - sh.t0) / 2.2), G + 10, 0.98, { seed: 3, keys: [[0, step(t, 0.2, 0.95, 1)]] })), { kind: 'dissolve', dur: 0.4 });
plate(['home', 16, -0.15], { place: 'road-back', focus: [450, 960], zoom: 1.42, shot: 'medium', angle: 'low', move: 'rise' }, road('evening', [820, 520])({}, (fr, t, S) => { const e = S.event('books'); vedas(fr, t, [440, 880], 1, (k) => seg(t, e - 0.15 + k * 0.24, e + 0.2 + k * 0.24)); one(fr, t, S.Sv, 430, G + 10, 0.98, { seed: 3, keys: [[0, DO.knows]] }); }));
plate(['proud', 4, -0.2], { place: 'road-back', focus: [450, 940], zoom: 1.12, shot: 'full', angle: 'low', move: 'push' }, road('evening', [820, 520])({}, (fr, t, S) => { const k = seg(t, S.event('knows-all') - 0.3, S.event('knows-all') + 0.1); godRays(fr, fr.ctx, 440, 900, { angle: 0, spread: TAU, n: 20, len: 1200, alpha: 0.2 * k, t }); haloRings(fr.ctx, 440, 930, 250, t, { alpha: 0.5 * k }); vedas(fr, t, [440, 880], 1, () => 1); one(fr, t, S.Sv, 430, G + 10, 0.98, { seed: 3, keys: [[S.event('knows-all') - 0.2, DO.proud], [S.event('knows-all') + 0.15, DO.opens]] }); }));
plate(['proud', 9, -0.2], { place: 'yard', focus: [540, 1020], zoom: 1.08, shot: 'wide', move: 'drift', group: true }, yard({}, (fr, t, S, sh) => { const u = clamp((t - sh.t0) / 1.6), w = Math.min(1, (1 - u) * 6); son(fr, t, S, w > 0 ? [[0, { ...step(t, 0.2, 1.0, 1.1), j: { ...step(t, 0.2, 1.0, 1.1).j, torso: -7, head: -12 } }]] : [[0, DO.proud]], { x: lerp(170, SX, u) }); father(fr, t, S, [[0, DO.welcomes]]); }), { kind: 'dissolve', dur: 0.35 });
plate(['proud', 13, -0.15], { place: 'yard', focus: [375, 950], zoom: 2.3, shot: 'close', angle: 'low', move: 'push' }, yard({ near: false, home: null }, (fr, t, S) => son(fr, t, S, [[0, DO.proud]])));

// ---- one question
plate(['question', 0, -0.15], { place: 'yard', focus: [735, 960], zoom: 1.85, shot: 'medium', move: 'rise' }, yard({ near: false }, (fr, t, S) => father(fr, t, S, [[S.event('asks') - 0.9, DO.waits], [S.event('asks') - 0.4, DO.speaks], [S.event('asks'), DO.oneThing]])));
plate(['question', 7, -0.15], { place: 'yard', focus: [540, 1000], zoom: 1.34, shot: 'full', move: 'drift', group: true }, yard({}, (fr, t, S) => { father(fr, t, S, [[S.word('question', 7), DO.oneThing], [S.word('question', 8), DO.speaks]], { speak: says(S, 'question', 7, 11) }); son(fr, t, S, [[S.word('question', 9), DO.proud], [S.word('question', 11) + 0.2, DO.halts]]); }));
const search = (fr, t, S) => { const a = S.event('books-open'), b = S.event('books-shut'); vedas(fr, t, [SX + 10, 870], 1, (k) => 1 - seg(t, b + k * 0.2, b + 0.35 + k * 0.2), 1.6 * seg(t, a - 0.1, a + 0.4) * (1 - seg(t, b - 0.35, b))); };
plate(['question', 12, -0.2], { place: 'yard', focus: [360, 930], zoom: 1.46, shot: 'medium', move: 'rise' }, yard({ near: false, home: null }, (fr, t, S) => { search(fr, t, S); son(fr, t, S, [[S.event('books-open') - 0.3, DO.halts], [S.event('books-open') + 0.2, DO.thinks]]); }));
plate(['question', 17, -0.15], { place: 'yard', focus: [365, 930], zoom: 1.8, shot: 'medium', move: 'push' }, yard({ near: false, home: null }, (fr, t, S) => { search(fr, t, S); son(fr, t, S, [[S.event('books-shut') + 0.3, DO.thinks], [S.event('books-shut') + 1, DO.humbled]]); }));

// ---- quiet
plate(['silent', 0, -0.15], { place: 'yard', focus: [540, 1010], zoom: 1.2, shot: 'full', move: 'pull', group: true }, yard({}, (fr, t, S) => { const e = S.event('falls-quiet'); son(fr, t, S, [[e - 0.5, { ...DO.humbled, j: { ...DO.humbled.j, head: 10 } }], [e + 0.3, DO.humbled]]); father(fr, t, S, [[0, DO.waits]]); }));
plate(['silent', 4, -0.2], { place: 'yard', focus: [375, 960], zoom: 1.95, shot: 'medium', move: 'push' }, yard({ near: false, home: null }, (fr, t, S) => son(fr, t, S, [[S.word('silent', 5), DO.humbled], [S.word('silent', 8), DO.admits]], { speak: says(S, 'silent', 8, 15) })));
plate(['silent', 16, -0.25], { place: 'yard', focus: [545, 1000], zoom: 1.3, shot: 'full', move: 'drift', group: true }, yard({}, (fr, t, S) => { const e = S.event('joins-palms'); son(fr, t, S, [[e - 0.6, DO.admits], [e - 0.1, DO.asks]], { speak: says(S, 'silent', 16, 18) }); father(fr, t, S, [[e, DO.waits], [e + 0.5, DO.tender]]); }));

// ---- a lump of salt
plate(['salt', 0, -0.1], { place: 'night', focus: [552, 1030], zoom: 1.5, shot: 'full', move: 'push', group: true }, night({}, (fr, t, S) => { S.gift.draw(fr, t); pot(fr, t); }), { kind: 'dip', dur: 0.45 });
const lumpInHand = (fr, t, S, k) => { const p = son(fr, t, S, k, { hold: { F: null, B: null } }), h = S.Sv.point(p, 'handF', PALM); return h; };
plate(['salt', 8, -0.2], { place: 'night', focus: [600, 1010], zoom: 1.38, shot: 'full', move: 'drift', group: true }, night({}, (fr, t, S) => { const h = lumpInHand(fr, t, S, [[S.word('salt', 9), DO.holds], [S.word('salt', 11) + 0.2, DO.drops]]); father(fr, t, S, [[S.word('salt', 9), DO.speaks], [S.word('salt', 10), DO.oneThing]], { speak: says(S, 'salt', 10, 14) }); pot(fr, t); at(fr.ctx, h[0], h[1], (c) => saltLump(fr, c, 46)); }));
plate(['salt', 13, -0.22], { place: 'dark', focus: [540, 930], zoom: 1.16, shot: 'medium', move: 'sink' }, dark((fr, t, S) => { const f = falling(fr, t, S.event('dropped') - 0.24); inside(fr, t, { inside: f.inside }); at(fr.ctx, BIG[0], BIG[1], (c) => { c.scale(BIG[2], BIG[2]); f.before?.(c); f.drops(c); }); }, LAMP), { kind: 'cut', dur: 0 });
plate(['salt', 15, -0.15], { place: 'night', focus: [545, 1000], zoom: 1.02, shot: 'establish', move: 'pull', group: true }, night({}, (fr, t, S) => { son(fr, t, S, [[S.word('salt', 16), DO.peers], [S.word('salt', 18), DO.waits]]); father(fr, t, S, [[0, DO.speaks]], { speak: says(S, 'salt', 16, 19) }); pot(fr, t); }));

// ---- gone
plate(['morning', 0, -0.15], { place: 'dawn', focus: [530, 1010], zoom: 1.04, shot: 'establish', move: 'push' }, dawn({}, (fr, t, S, sh) => { const u = clamp((t - sh.t0) / 1.55), w = Math.min(1, (1 - u) * 6); pot(fr, t); son(fr, t, S, w > 0 ? [[0, step(t, 0.1, 1.5, 0.9 * w)]] : [[0, DO.peers]], { x: lerp(110, SX + 40, u) }); }), { kind: 'dissolve', dur: 0.45 });
plate(['morning', 3, -0.2], { place: 'dawn', focus: [480, 1080], zoom: 1.75, shot: 'medium', move: 'sink' }, dawn({ near: false, home: null }, (fr, t, S) => { son(fr, t, S, [[S.event('searches') - 0.45, DO.peers], [S.event('searches'), DO.feels]], { x: SX + 40 }); pot(fr, t); }));
plate(['morning', 7, -0.2], { place: 'dark', focus: [540, 990], zoom: 1.35, shot: 'medium', move: 'push' }, dark((fr, t) => inside(fr, t, { inside: (c) => { for (let i = 0; i < 9; i++) { const u = (t * 0.5 + i / 9) % 1; c.beginPath(); c.arc(-60 + i * 15 + Math.sin(t * 2 + i) * 8, lerp(POT.foot - 10, POT.brim + 6, u), 3 + i % 3, 0, TAU); c.strokeStyle = 'rgba(240,255,255,0.5)'; c.lineWidth = 2; c.stroke(); } } }), LAMP), { kind: 'cut', dur: 0 });
plate(['morning', 12, -0.15], { place: 'dark', focus: [540, 1010], zoom: 1.75, shot: 'close', move: 'pull' }, dark((fr, t, S) => { const e = S.event('melted'), k = clamp((t - e + 0.35) / 1.1); inside(fr, t, { from: [10, -80, 1 - k], seen: () => 0.9 * (1 - seg(t, e + 0.3, e + 0.95)), inside: (c) => at(c, 10, -80, (d) => saltLump(fr, d, 96, { left: 1 - k, glow: 0.3 })) }); }, LAMP), { kind: 'dissolve', dur: 0.25 });

// ---- taste it
const DEPTH = [0, POT.brim + 22, -178, POT.foot - 34];
/** The pot cut open, a leaf cup let down on a stick to the k-th depth; what was tasted before stays seen. */
const dip = (k) => dark((fr, t, S) => { const e = S.event(['', 'from-top', 'from-middle', 'from-bottom'][k]), u = seg(t, e - 0.35, e + 0.3), y = lerp(POT.brim - 150, DEPTH[k], u); inside(fr, t, { seen: band(t, S, 0.8), inside: (c) => { if (y > POT.brim - 30) at(c, 0, y, (d) => { const g = d.createRadialGradient(0, 0, 10, 0, 0, 120); g.addColorStop(0, 'rgba(255,246,216,0.3)'); g.addColorStop(1, 'rgba(255,246,216,0)'); d.fillStyle = g; d.fillRect(-120, -120, 240, 240); }); } }); at(fr.ctx, BIG[0], BIG[1], (c) => { c.scale(BIG[2], BIG[2]); c.beginPath(); c.moveTo(6, y - 14); c.lineTo(64, y - 420); c.strokeStyle = INK; c.lineWidth = 12; c.lineCap = 'round'; c.stroke(); c.strokeStyle = '#c89a5a'; c.lineWidth = 7; c.stroke(); at(c, 0, y, (d) => leafCup(d, 0.86, 1)); }); }, LAMP);
const sipping = (k, more = {}) => (fr, t, S) => { const e = S.event(`salty-${k}`), u = seg(t, e - 0.75, e - 0.4) * (1 - seg(t, e - 0.12, e + 0.12)); if (more.father) father(fr, t, S, more.father(t, S)); pot(fr, t); sips(fr, t, S, [[e - 0.2, DO.holds], [e + 0.12, k === 3 ? DO.amazed : DO.salty]], u, { x: SX }); const q = seg(t, e - 0.1, e + 0.2); if (q > 0) glowDisc(fr, fr.ctx, SX + 60, 960, 300, '#fff0c8', 0.3 * q); };
plate(['taste', 0, -0.15], { place: 'dawn', focus: [545, 1010], zoom: 1.24, shot: 'wide', move: 'push', group: true }, dawn({}, (fr, t, S) => { pot(fr, t); son(fr, t, S, [[0, DO.halts]]); father(fr, t, S, [[S.word('taste', 0), DO.speaks], [S.word('taste', 2), DO.shows]], { speak: says(S, 'taste', 2, 4) }); }));
plate(['taste', 2, -0.1], { place: 'dark', focus: [540, 830], zoom: 1.34, shot: 'medium', move: 'sink' }, dip(1), { kind: 'cut', dur: 0 });
plate(['taste', 5, -0.2], { place: 'dawn', focus: [400, 960], zoom: 1.9, shot: 'medium', move: 'push' }, dawn({ near: false, home: null }, sipping(1)), { kind: 'cut', dur: 0 });
plate(['taste', 8, -0.2], { place: 'dark', focus: [540, 930], zoom: 1.3, shot: 'medium', move: 'sink' }, dip(2), { kind: 'cut', dur: 0 });
plate(['taste', 10, 0.12], { place: 'dawn', focus: [400, 960], zoom: 2.05, shot: 'close', move: 'push' }, dawn({ near: false, home: null }, sipping(2)), { kind: 'cut', dur: 0 });
plate(['taste', 12, -0.2], { place: 'dark', focus: [540, 1010], zoom: 1.26, shot: 'medium', move: 'sink' }, dip(3), { kind: 'cut', dur: 0 });
plate(['taste', 14, 0.12], { place: 'dawn', focus: [540, 990], zoom: 1.36, shot: 'full', move: 'push', group: true }, dawn({}, sipping(3, { father: (t, S) => [[S.event('salty-3'), DO.waits], [S.event('salty-3') + 0.5, DO.tender]] })), { kind: 'cut', dur: 0 });
plate(['there', 0, -0.15], { place: 'dark', focus: [540, 1000], zoom: 1.5, shot: 'medium', move: 'pull' }, dark((fr, t, S) => { const e = S.event('everywhere'), a = S.word('there', 1); inside(fr, t, { seen: (y) => Math.max(0.8 * (1 - seg(t, a - 0.2, a + 0.4)), seg(t, e - 0.35 + (y - POT.brim) / 900, e + 0.2 + (y - POT.brim) / 900)) }); }, LAMP), { kind: 'dissolve', dur: 0.3 });
plate(['there', 5, -0.1], { place: 'dark', focus: [540, 1010], zoom: 1.02, shot: 'wide', move: 'drift', group: true }, dark((fr, t, S) => { const e = S.event('everywhere'), k = seg(t, e - 0.4, e + 0.4); glowDisc(fr, fr.ctx, 540, 1050, 640, '#fff0c8', 0.5 * k); one(fr, t, S.Sv, 150, 1400, 1.02, { seed: 3, keys: [[e - 0.1, DO.peers], [e + 0.5, DO.amazed]] }); one(fr, t, S.U, 930, 1400, 1.02, { seed: 12, flip: true, keys: [[0, DO.waits]] }); at(fr.ctx, 540, 1330, (c) => waterPot(fr, c, 1.16, t, { cut: true, seen: (y) => seg(t, e - 0.4 + (y - POT.brim) / 900, e + 0.15 + (y - POT.brim) / 900) })); }, LAMP));

// ---- just so
const two = (fr, t, S, sk, uk, o = {}) => { pot(fr, t); son(fr, t, S, sk, o.s); father(fr, t, S, uk, o.u); };
plate(['unseen', 0, -0.15], { place: 'dawn', focus: [560, 1000], zoom: 1.3, shot: 'full', move: 'drift', group: true }, dawn({}, (fr, t, S) => two(fr, t, S, [[0, DO.waits]], [[S.word('unseen', 2), DO.waits], [S.word('unseen', 4), DO.speaks]], { u: { speak: says(S, 'unseen', 4, 6) } })), { kind: 'dissolve', dur: 0.35 });
plate(['unseen', 4, 0.2], { place: 'dawn', focus: [735, 950], zoom: 1.95, shot: 'medium', move: 'push' }, dawn({ near: false }, (fr, t, S) => father(fr, t, S, [[S.word('unseen', 8), DO.speaks], [S.word('unseen', 9), DO.tender]], { speak: says(S, 'unseen', 4, 9) })));
const BODY = [540, 1400, 1.36];
/** The son alone in the dark, and the grains in him. k: how plainly; heart: how much they gather there. */
const lit = (fr, t, S, keys, k, heart = 0, o = {}) => { const p = one(fr, t, S.Sv, BODY[0], BODY[1], BODY[2], { seed: 3, keys }), h = S.Sv.point(p, 'torso', [8, -96]); if (k > 0) { glowDisc(fr, fr.ctx, h[0], h[1], 620, '#8fb8ff', 0.28 * k); filled(fr, t, S.Sv, p, { amt: k, body: '#2a4c8c', size: 1.25, heart: [h[0], h[1], 40 + 130 * heart], ...o }); } return p; };
plate(['unseen', 10, -0.15], { place: 'dark', focus: [540, 1000], zoom: 1.12, shot: 'full', move: 'push' }, dark((fr, t, S) => { const e = S.event('in-body'); lit(fr, t, S, [[0, DO.waits]], 0.94 * seg(t, e - 0.4, e + 0.35), seg(t, e, e + 0.8)); }, LAMP), { kind: 'dissolve', dur: 0.3 });
plate(['unseen', 15, -0.2], { place: 'dawn', focus: [395, 1000], zoom: 1.7, shot: 'medium', move: 'drift' }, dawn({ near: false, home: null }, (fr, t, S) => son(fr, t, S, [[S.word('unseen', 15) - 0.1, DO.waits], [S.word('unseen', 17), DO.ownHands]])));
plate(['unseen', 20, -0.2], { place: 'dawn', focus: [390, 1000], zoom: 2.0, shot: 'close', move: 'push' }, dawn({ near: false, home: null }, (fr, t, S) => { const e = S.event('it-is'), k = seg(t, e - 0.4, e + 0.2), p = son(fr, t, S, [[e - 0.3, DO.ownHands], [e + 0.2, DO.understands]]), h = S.Sv.point(p, 'torso', [8, -96]); glowDisc(fr, fr.ctx, ...h, 260, '#ffe6a8', 0.95 * k); }));

// ---- the finest thing there is
plate(['essence', 0, -0.15], { place: 'dark', focus: [540, 900], zoom: 1.05, shot: 'close', move: 'push' }, dark((fr, t, S, sh) => {
  // one grain, and nothing else
  const c = fr.ctx, q = t - sh.t0, r = 54 + 8 * Math.sin(t * 2); grainsAbout(fr, t, { amt: 0.35 * clamp(q), n: 70, size: 1.2 }); godRays(fr, c, 540, 860, { angle: 0, spread: TAU, n: 14, len: 760, alpha: 0.16, t }); haloRings(c, 540, 860, 170 + 14 * Math.sin(t * 1.4), t, { alpha: 0.55 }); glowDisc(fr, c, 540, 860, 420, '#ffe6a8', 0.9); at(c, 540, 860, (d) => { d.rotate(t * 0.3); d.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, z = r * (k % 2 ? 0.72 : 1); d.lineTo(Math.cos(a) * z, Math.sin(a) * z); } d.closePath(); d.fillStyle = '#fffaf0'; d.fill(); d.strokeStyle = '#d8a050'; d.lineWidth = 5; d.stroke(); });
}, { from: [540, 860], color: '#3a3a5c' }), { kind: 'dissolve', dur: 0.35 });
/** All that lives, standing on the round of the earth, each drawn flat for the grains to fill. */
const EARTH = (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-300, 2300); c.lineTo(-300, 1500); c.quadraticCurveTo(540, 1140, 1380, 1500); c.lineTo(1380, 2300); c.closePath(); c.fill(); };
const TREES = (c) => { c.strokeStyle = INK; c.lineJoin = 'round'; for (const [x, y, h] of [[90, 1400, 760], [1000, 1400, 700]]) { c.beginPath(); c.moveTo(x - h * 0.06, y + 12); c.quadraticCurveTo(x - h * 0.02, y - h * 0.25, x - h * 0.03, y - h * 0.5); c.lineTo(x + h * 0.03, y - h * 0.5); c.quadraticCurveTo(x + h * 0.02, y - h * 0.25, x + h * 0.06, y + 12); c.closePath(); c.fillStyle = '#7a5a3a'; c.fill(); c.lineWidth = 5; c.stroke(); for (let k = 0; k < 17; k++) { const a2 = k * 2.4, d = Math.sqrt(k / 17), px = x + Math.cos(a2) * d * h * 0.27, py = y - h * 0.68 + Math.sin(a2) * d * h * 0.2, r = h * (0.085 + (k % 4) * 0.014); c.beginPath(); for (let i = 0; i <= 20; i++) { const q = i / 20 * TAU, z = r * (i % 2 ? 0.92 : 1.06); c.lineTo(px + Math.cos(q) * z, py + Math.sin(q) * z); } c.closePath(); c.fillStyle = ['#6aa06a', '#88b878', '#5a9080'][k % 3]; c.fill(); c.lineWidth = 3.4; c.stroke(); } } };
const BEASTS = (S, t) => (c) => {
  const beast = (rig, x, y, s, flip, j = {}) => { c.save(); c.translate(x, y); c.scale(flip ? -1 : 1, 1); rig.draw(c, rig.plant({ t, j, root: { x: 0, y: 0, scale: s } }, 0), {}); c.restore(); };
  beast(S.El, 780, 1352, 0.88, true); beast(S.De, 262, 1372, 1.05, false, { neck: 214, head: -206 }); beast(S.Vi, 490, 1342, 0.8, false, { armB: 10, foreB: -8, armF: -60, foreF: -30, thighB: 3, thighF: -3 });
};
const alive = (fr, t, S, k) => { const c = fr.ctx, o = { amt: 1, size: 0.5 + 0.8 * k, n: Math.round(200 + 900 * k) }; within(fr, TREES, t, { ...o, seed: 21, body: '#2f5a94', veil: 0.66 }); within(fr, EARTH, t, { ...o, seed: 22, body: '#16305c' }); within(fr, BEASTS(S, t), t, { ...o, seed: 23, body: '#4a78c0', veil: 0.68 }); fr.appear(c, 'villager', 470, 1100, 110); grainsAbout(fr, t, { amt: 0.7 * k, n: 170, y1: 1100, size: 1.1, rise: 8 }); };
plate(['essence', 4, -0.15], { place: 'world', focus: [540, 1000], zoom: 1.2, shot: 'establish', move: 'pull' }, world({ earth: null }, (fr, t, S) => alive(fr, t, S, seg(t, S.event('world-lit') - 0.7, S.event('world-lit') + 0.3))), { kind: 'dissolve', dur: 0.35 });

// ---- and you
plate(['tattvam', 0, -0.15], { place: 'dawn', focus: [400, 950], zoom: 2.2, shot: 'close', move: 'push' }, dawn({ near: false, home: null }, (fr, t, S) => son(fr, t, S, [[0, DO.understands]])), { kind: 'dissolve', dur: 0.35 });
plate(['tattvam', 2, -0.35], { place: 'dark', focus: [540, 900], zoom: 1.02, shot: 'wide', move: 'pull' }, dark((fr, t, S) => { const e = S.event('thou-art'), k = seg(t, e - 0.25, e + 0.25); godRays(fr, fr.ctx, 540, 1000, { angle: 0, spread: TAU, n: 22, len: 1300, alpha: 0.18 * k, t }); grainsAbout(fr, t, { amt: 0.7 * k }); lit(fr, t, S, [[0, DO.opens]], 0.35 + 0.6 * k, k, { n: 1300 }); glowText(fr, fr.ctx, 'तत्त्वमसि', 540, 500, 190, { alpha: k, color: '#ffe6a8' }); }, { from: [540, 1000], color: '#4a3a5c' }), { kind: 'dissolve', dur: 0.3 });
plate(['tattvam', 3, -0.2], { place: 'dawn', focus: [550, 1000], zoom: 1.32, shot: 'full', move: 'push', group: true }, dawn({}, (fr, t, S) => { grainsAbout(fr, t, { amt: 0.5, n: 90 }); two(fr, t, S, [[S.word('tattvam', 4), DO.understands], [S.word('tattvam', 6), DO.asks]], [[0, DO.tender]], { u: { speak: says(S, 'tattvam', 3, 6) } }); }), { kind: 'dissolve', dur: 0.35 });

// ---- and truly
plate(['truly', 0, -0.1], { place: 'sea', focus: [540, 940], zoom: 1.03, shot: 'establish', move: 'push' }, sea({}, (fr, t, S) => onRock(fr, t, S, [[0, DO.waits]])), { kind: 'dip', dur: 0.4 });
plate(['truly', 4, -0.15], { place: 'under', focus: [540, 980], zoom: 1.08, shot: 'wide', move: 'sink' }, under({}, (fr, t, S, sh) => { const c = fr.ctx, q = t - sh.t0, k = seg(t, S.word('truly', 6) - 0.1, S.word('truly', 7) + 0.4); [[0, 760, 0.8, '#e88a4a'], [210, 860, 0.62, '#f0c65a'], [-150, 930, 0.7, '#d8607a'], [90, 1120, 0.9, '#6ac0b0']].forEach(([x, y, s, col], i) => at(c, 200 + x + q * (90 + i * 12), y + Math.sin(t * 1.4 + i) * 16, (d) => fish(d, 150 * s, col, t, i))); at(c, 860 - q * 40, 1240, (d) => { d.scale(-1, 1); turtle(d, 210, t); }); grainsAbout(fr, t, { amt: 0.95 * k, n: 260, y0: 430, y1: 1700, rise: 6, size: 1.15 }); }), { kind: 'dissolve', dur: 0.3 });
const SEAWATER = ['#a8dcd8', '#2f8fa4', '#123f66'];
const share = (fr, t, S) => { const e = S.event('settles'); inside(fr, t, { water: SEAWATER, clay: '#5f86a0', seen: () => 1, settle: clamp((t - e + 0.45) / 1.1) }); };
plate(['truly', 10, -0.15], { place: 'dark', focus: [540, 890], zoom: 1.04, shot: 'wide', move: 'pull' }, dark((fr, t, S) => { const e = S.event('share'); share(fr, t, S); glowText(fr, fr.ctx, '3.5%', 540, 480, 250, { alpha: seg(t, e - 0.15, e + 0.2), color: '#ffe6a8' }); }, LAMP), { kind: 'cut', dur: 0 });
plate(['truly', 19, -0.15], { place: 'dark', focus: [540, 1130], zoom: 1.6, shot: 'close', move: 'push' }, dark((fr, t, S) => share(fr, t, S), LAMP));

plate(['layer', 0, -0.15], { place: 'sea', focus: [540, 900], zoom: 1.06, shot: 'wide', move: 'rise' }, sea({}, (fr, t, S) => {
  // the salt goes up out of the water, all of it
  onRock(fr, t, S, [[S.event('drawn-out') - 0.2, DO.waits], [S.event('drawn-out') + 0.2, DO.amazed]]);
  const c = fr.ctx, e = S.event('drawn-out'), k = seg(t, e - 0.35, e + 0.35); for (let i = 0; i < 420; i++) { const a = Math.sin(i * 12.99) * 43758.5, r = a - Math.floor(a), b = Math.sin(i * 78.23) * 12543.1, z = b - Math.floor(b), u = clamp((t - e + 0.4 - z * 0.5) / 1.1), x = 540 + (r - 0.5) * 1300 * (1 - 0.45 * u) + Math.sin(u * 5 + i) * 22, y = lerp(930 + z * 420, 200 + r * 460, u ** 1.4); c.beginPath(); c.arc(x, y, 3 + z * 6, 0, TAU); c.fillStyle = `rgba(255,252,240,${0.95 * k})`; c.fill(); } glowDisc(fr, c, 540, 520, 560, '#fffaf0', 0.4 * k);
}), { kind: 'dissolve', dur: 0.3 });
plate(['layer', 2, -0.15], { place: 'space', focus: [540, 900], zoom: 1.04, shot: 'wide', move: 'push' }, space({}, (fr, t, S, sh) => { const e = S.event('spread'); at(fr.ctx, 540, 860, (c) => globe(fr, c, 400, { lon: 56 + (t - sh.t0) * 11, lat: 14, white: clamp((t - e + 0.75) / 1.15) })); }), { kind: 'cut', dur: 0 });
const FT = 1.62, GROUND = 1360;
/** The town, and the salt over it, `ft` feet deep. */
const buried = (fr, t, ft) => {
  const c = fr.ctx, g = c.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#123a60'); g.addColorStop(0.35, '#2f6a94'); g.addColorStop(0.75, '#8ac0cc'); g.addColorStop(1, '#f4dcae'); c.fillStyle = g; c.fillRect(-400, -400, 1900, GROUND + 400); glowDisc(fr, c, 1010, 900, 420, '#fff2c8', 0.4);
  townToScale(c, GROUND, FT); c.fillStyle = '#6a5038'; c.fillRect(-400, GROUND, 1900, 900); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(-400, GROUND); c.lineTo(1500, GROUND); c.stroke();
  const y = GROUND - ft * FT; if (ft > 1) { const wave = (x) => y + Math.sin(x / 90 + 1) * 9 + Math.sin(x / 37) * 4; c.beginPath(); c.moveTo(-400, GROUND); for (let x = -400; x <= 1500; x += 16) c.lineTo(x, wave(x)); c.lineTo(1500, GROUND); c.closePath(); const s = c.createLinearGradient(0, y, 0, GROUND); s.addColorStop(0, 'rgba(255,253,248,0.97)'); s.addColorStop(0.25, 'rgba(250,240,234,0.86)'); s.addColorStop(1, 'rgba(238,214,206,0.74)'); c.fillStyle = s; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); for (let x = -400; x <= 1500; x += 16) c.lineTo(x, wave(x)); c.stroke(); for (let i = 0; i < 130; i++) { const x = (i * 173) % 1300 - 100, z = y + 24 + ((i * 97) % 100) / 100 * (ft * FT - 30); c.beginPath(); c.arc(x, z, 2 + (i % 3) * 1.5, 0, TAU); c.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.sin(t * 3 + i)})`; c.fill(); } }
  c.lineCap = 'round'; for (const [col, w] of [[INK, 15], ['#d8402c', 8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(168, GROUND); c.lineTo(168, GROUND - 500 * FT); for (let k = 0; k <= 5; k++) { c.moveTo(168, GROUND - k * 100 * FT); c.lineTo(200 + (k === 5 ? 20 : 0), GROUND - k * 100 * FT); } c.stroke(); }
};
const depth = (t, S) => 515 * smooth(clamp((t - S.event('five-hundred') + 0.35) / 1.25));
plate(['layer', 9, -0.15], { place: 'town', focus: [540, 900], zoom: 1.04, shot: 'establish', move: 'push' }, (fr, t, S, sh) => { frame(fr, sh, t); const e = S.word('layer', 12); buried(fr, t, depth(t, S)); glowText(fr, fr.ctx, '500 फ़ुट', 560, 410, 180, { alpha: seg(t, e - 0.2, e + 0.15), color: '#fff2d0' }); }, { kind: 'cut', dur: 0 });

// ---- what the eyes don't see
plate(['moral', 0, -0.15], { place: 'dawn', focus: [430, 1010], zoom: 1.6, shot: 'medium', move: 'drift' }, dawn({ near: false, home: null }, (fr, t, S) => { son(fr, t, S, [[S.word('moral', 1), DO.peers], [S.word('moral', 4), DO.understands]], { x: SX + 10 }); pot(fr, t); }), { kind: 'dip', dur: 0.4 });
plate(['moral', 5, -0.2], { place: 'dawn', focus: [545, 980], zoom: 1.02, shot: 'establish', move: 'pull', group: true }, dawn({}, (fr, t, S) => { const e = S.event('all-about'), k = seg(t, e - 0.5, e + 0.4); two(fr, t, S, [[e - 0.2, DO.understands], [e + 0.5, DO.opens]], [[0, DO.waits]]); grainsAbout(fr, t, { amt: k, n: 300, size: 1.25, rise: 10 }); }));

function call(fr, t, S, sh, close) {
  frame(fr, sh, t); const c = fr.ctx; hermitage(fr, t, { hour: 'dawn', sun: [540, 520], ground: 1460, home: null, trees: [] }); grainsAbout(fr, t, { amt: 0.5, n: 80 });
  one(fr, t, S.Sv, 270, 1540, 1, { keys: 'namaste', seed: 3 }); one(fr, t, S.U, 810, 1540, 1, { flip: true, keys: 'namaste', seed: 12 }); at(c, 540, 1500, (d) => waterPot(fr, d, 0.72, t));
  c.setTransform(1, 0, 0, 1, 0, 0); sideDrapes(fr, c, t, { open: 0.86 }); pelmet(c, { mono: null }); if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', focus: [540, 1080], zoom: 1.04, shot: 'wide', move: 'pull', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', focus: [540, 1080], zoom: 1.08, shot: 'wide', move: 'push', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, smooth(inv(S.event('curtain-moves'), S.event('curtain-moves') + 1.7, t))));

export default film({
  seed: 20261227,
  plates,
  cast: (S) => {
    const R = rigs(), e = S.event('given'), hold = { F: null, B: null };
    return { ...R, gift: give({ by: player(R.U, UX, G, M, { flip: true, seed: 12, hold, keys: [[e - 1.6, DO.waits], [e - 1, DO.speaks]] }), to: player(R.Sv, SX, G, M, { seed: 3, hold, keys: [[0, DO.waits]] }), what: 'salt', draw: (c, palm) => at(c, ...palm, (d) => saltLump({ emissive() {} }, d, 46, { glow: 0 })), start: e - 1.05, meet: e, end: e + 0.9 }) };
  },
});
