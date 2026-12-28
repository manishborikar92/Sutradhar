// The king who waited out one song. He sits still on the rim of heaven while the days race by under him, and nobody in the
// picture sees it but us; only when the song is over does he hear how long it was.
// Shots start on the words that name them; what is done happens at the timeline's events, which the sound shares.
import { film, chain } from '../../theatre/film.mjs';
import { give } from '../../theatre/actions/index.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { KX, RX, G, M, F, BR, SUITORS, hall, edge, city, palace, porch, ages, shore, canopy, field, peak, orbit, seated, DO, laughs, king, revati, brahma, lotus, singers, music, suitors, drifts, dust, stair, stairs, skyTime, groundTime, rigs, at, one, says, step, shape, dark, seg, player, crownTurban, yugaWheel, beads, navSat, dial, altar, diya, marigolds, vision, glowText, godRays, haloRings, rock, glowDisc, brahmaHall, lerp, clamp, inv, smooth, TAU } from './scenes.mjs';

const { plates, plate } = chain();
const CLOSE = seated({ head: -4 }, { brow: 'calm', lookY: -0.3 }), HEARS = seated({ head: 4, armB: -10, foreB: -50 }, { brow: 'calm' });
/** The two of them on the rim, waiting. */
const wait = (fr, t, S, s = 0.72) => { one(fr, t, S.K, 420, 1196, s, { seed: 3, vast: true, keys: [[0, CLOSE]] }); one(fr, t, S.R, 640, 1200, s * 0.94, { seed: 8, vast: true, keys: [[0, HEARS]] }); };
/** Days gone by on the earth, `rate` a second and faster. */
const days = (rate, more = 0) => (t, S, sh) => { const q = t - sh.t0; return { days: 0.35 + q * rate + q * q * more }; };

// ---- one song
plate(0, { place: 'edge', focus: [530, 990], zoom: 1.5, shot: 'medium', move: 'drift' }, edge(days(0.25), (fr, t, S) => wait(fr, t, S)));
plate(['hook', 3, -0.2], { place: 'edge', focus: [540, 1090], zoom: 1.02, shot: 'establish', move: 'pull' }, edge(days(0.5, 0.6), (fr, t, S, sh) => { drifts(fr, t, seg(t, sh.t0, sh.t0 + 0.5)); wait(fr, t, S); }));
plate(['hook', 9, -0.15], { place: 'ruin', focus: [540, 1080], zoom: 1.06, shot: 'wide', move: 'push' }, palace({ hour: 'night', lost: true }, (fr, t, S, sh) => { const q = clamp((t - sh.t0) / 1.6), w = Math.min(1, (1 - q) * 6); king(fr, t, S, w > 0 ? [[0, step(t, 0.1, 1.1, 0.85 * w)]] : [[0, DO.looksUp]], { x: lerp(120, 300, q), y: 1520, s: 0.86 }); }), { kind: 'cut', dur: 0 });
plate(['hook', 15, -0.15], { place: 'land', focus: [540, 1060], zoom: 1.04, shot: 'establish', move: 'push' }, ages((t, S, sh) => ({ age: 0.5 + (t - sh.t0) * 2.1 }), () => {}));
/** The great wheel of the ages, and someone small before it. */
const wheel = (fr, t, turn, o = {}) => { const c = fr.ctx; godRays(fr, c, 540, 760, { angle: 0, spread: TAU, n: 18, len: 1100, alpha: 0.1, t }); at(c, 540, o.y ?? 760, (d) => { d.scale(o.s ?? 1, o.s ?? 1); yugaWheel(fr, d, 330, turn, { blur: o.blur ?? 0 }); }); };
plate(['title', 0, -0.08], { place: 'dark', focus: [540, 940], zoom: 1.02, shot: 'wide', move: 'pull' }, dark((fr, t, S, sh) => { wheel(fr, t, 0.1 + (t - sh.t0) * 0.16); one(fr, t, S.K, 540, 1560, 0.68, { seed: 3, keys: [[0, DO.looksUp]] }); }, { from: [540, 760], color: '#4a2c58' }));

// ---- a king, a daughter
plate(['king', 0, -0.15], { place: 'city', focus: [540, 1000], zoom: 1.03, shot: 'establish', move: 'push' }, city({}, () => {}), { kind: 'dip', dur: 0.4 });
plate(['king', 5, -0.2], { place: 'palace', focus: [520, 1090], zoom: 1.28, shot: 'full', move: 'push' }, palace({ seat: [540, 1] }, (fr, t, S) => { king(fr, t, S, [[S.word('king', 8), DO.rests], [S.word('king', 9) + 0.2, DO.proud]], { x: 540, y: 1530, s: 0.98 }); }), { kind: 'cut', dur: 0 });
const court = (fr, t, S, kk, rk, sh) => { king(fr, t, S, kk, { x: 330, y: 1520 }); revati(fr, t, S, rk, { x: 760, y: 1520, flip: true, ...sh }); };
plate(['king', 10, -0.15], { place: 'palace', focus: [540, 1080], zoom: 1.16, shot: 'wide', move: 'drift', group: true }, palace({}, (fr, t, S, sh) => { const u = seg(t, sh.t0, sh.t0 + 1.2), w = Math.min(1, (1 - u) * 6); court(fr, t, S, [[S.word('king', 11), DO.rests], [S.word('king', 13), DO.welcomes]], w > 0 ? [[0, step(t, 0, 1.1, 0.7 * w)]] : 'stand', { x: lerp(900, 760, u) }); }));
plate(['king', 15, -0.2], { place: 'palace', focus: [750, 960], zoom: 2.05, shot: 'close', move: 'push' }, palace({}, (fr, t, S) => revati(fr, t, S, [[S.word('king', 15) + 0.3, 'stand'], [S.word('journey', 1), DO.shy]], { x: 760, y: 1520, flip: true })));
plate(['journey', 3, -0.2], { place: 'palace', focus: [360, 960], zoom: 1.5, shot: 'medium', move: 'drift' }, palace({}, (fr, t, S, sh) => {
  [[210, 0], [380, 1], [560, 2]].forEach(([x, k], i) => vision(fr, S.P[k], k % 2 ? [[0, DO.proud]] : 'stand', t, x, 900, 0.46, { r: 240, amt: seg(t, sh.t0 + 0.1 + i * 0.35, sh.t0 + 0.5 + i * 0.35) * (1 - 0.6 * seg(t, S.word('journey', 6), S.word('journey', 7) + 0.2)) }));
  king(fr, t, S, [[0, { j: { armB: 10, foreB: -34, armF: -30, foreF: -128, torso: 0, head: -8 }, face: { brow: 'lift', lookY: -0.7 }, hands: { F: 'open' } }]], { x: 330, y: 1520 });
}));
plate(['journey', 8, -0.2], { place: 'porch', focus: [540, 1080], zoom: 1.14, shot: 'wide', move: 'panR', group: true }, porch({}, (fr, t, S, sh) => { const q = (t - sh.t0) * 95; king(fr, t, S, [[0, step(t, 0.1, 1.1, 0.8)]], { x: 470 + q, y: 1520 }); revati(fr, t, S, [[0, step(t, 0.6, 1.1, 0.7)]], { x: 280 + q, y: 1520 }); }), { kind: 'cut', dur: 0 });
const UP = stair([230, 1500], [770, 640]);
/** The two of them on a stair, at step u of it. */
const climb = (fr, t, S, way, u, keys = null) => { const p = way(u + 1.7), q = way(u); one(fr, t, S.K, p.x, p.y + 6, 0.66 * p.s, { aloft: true, vast: true, seed: 3, keys: keys ?? [[0, step(t, 0.1, 1, 0.8)]] }); one(fr, t, S.R, q.x, q.y + 6, 0.62 * q.s, { aloft: true, vast: true, seed: 8, keys: keys ?? [[0, step(t, 0.6, 1, 0.7)]] }); };
plate(['journey', 13, -0.2], { place: 'sky', focus: [540, 1020], zoom: 1.04, shot: 'establish', move: 'rise' }, city({ hour: 'dusk', at: [250, 1690], s: 0.44, light: [790, 520] }, (fr, t, S, sh) => {
  const c = fr.ctx; godRays(fr, c, 790, 480, { angle: Math.PI / 2, spread: TAU, n: 16, len: 900, alpha: 0.14, t }); glowDisc(fr, c, 790, 470, 420, '#ffe2a0', 0.9);
  one(fr, t, S.B, 790, 560, 0.34, { aloft: true, vast: true, flip: true, hold: undefined, seed: 11, keys: [[0, DO.listens]] }); at(c, 790, 582, (d) => { for (let k = -4; k <= 4; k++) { d.save(); d.rotate(k * 0.3); d.beginPath(); d.moveTo(0, 24); d.quadraticCurveTo(-34, -20, 0, -74); d.quadraticCurveTo(34, -20, 0, 24); d.fillStyle = k % 2 ? '#f2a6b4' : '#ffd0d0'; d.fill(); d.strokeStyle = '#3a2030'; d.lineWidth = 3; d.stroke(); d.restore(); } });
  stairs(fr, t, UP); climb(fr, t, S, UP, 1.6 + (t - sh.t0) * 1.4);
}), { kind: 'dissolve', dur: 0.35 });
plate(['journey', 18, -0.2], { place: 'edge', focus: [560, 1040], zoom: 1.2, shot: 'wide', move: 'panR', group: true }, edge({ days: 0.4 }, (fr, t, S, sh) => { const u = seg(t, sh.t0 - 0.4, sh.t0 + 1.4), w = Math.min(1, (1 - u) * 6), x = lerp(260, 560, u), c = fr.ctx, k = seg(t, S.event('song-heard') - 0.2, S.event('song-heard') + 0.6); glowDisc(fr, c, 1000, 900, 520, '#ffe2a0', 0.5 + 0.3 * k); drifts(fr, t, k); one(fr, t, S.K, x, 1196, 0.72, { vast: true, seed: 3, keys: w > 0 ? [[0, step(t, 0.1, 1.1, 0.8 * w)]] : [[0, DO.asks]] }); one(fr, t, S.R, x - 170, 1200, 0.68, { vast: true, seed: 8, keys: w > 0 ? [[0, step(t, 0.6, 1.1, 0.7 * w)]] : [[0, DO.looksUp]] }); }));

// ---- he is listening
plate(['music', 2, -0.15], { place: 'hall', focus: [560, 1080], zoom: 1.02, shot: 'establish', move: 'push', group: true }, hall({}, (fr, t, S) => { brahma(fr, t, S); music(fr, t); singers(fr, t, S); king(fr, t, S, 'stand'); revati(fr, t, S, 'stand'); }), { kind: 'dissolve', dur: 0.35 });
plate(['music', 6, -0.15], { place: 'hall', focus: [745, 1390], zoom: 1.95, shot: 'medium', move: 'panR', group: true }, hall({ lamps: false }, (fr, t, S) => { lotus(fr, t); music(fr, t); singers(fr, t, S); }));
plate(['music', 10, -0.2], { place: 'hall', focus: [310, 1220], zoom: 1.6, shot: 'medium', move: 'drift', group: true }, hall({ lamps: false }, (fr, t, S) => { const e = S.event('holds-back'); lotus(fr, t); king(fr, t, S, [[e - 0.7, DO.begins], [e - 0.1, DO.begins], [e + 0.3, DO.holdsBack]]); revati(fr, t, S, 'stand'); }));
plate(['music', 15, -0.2], { place: 'hall', focus: [735, 880], zoom: 1.6, shot: 'medium', angle: 'low', move: 'push' }, hall({ lamps: false }, (fr, t, S) => { brahma(fr, t, S); music(fr, t); }));

// ---- so they wait
plate(['wait', 0, -0.2], { place: 'hall', focus: [330, 1220], zoom: 1.56, shot: 'full', move: 'sink', group: true }, hall({}, (fr, t, S) => { const e = S.event('sits-down'), k = seg(t, e - 0.3, e + 0.4); lotus(fr, t); music(fr, t, 0.8); king(fr, t, S, [[e - 0.4, DO.leads], [e + 0.3, CLOSE]]); revati(fr, t, S, [[e - 0.15, 'stand'], [e + 0.55, HEARS]]); if (k > 0) glowDisc(fr, fr.ctx, 290, 1540, 300, '#ffd890', 0.25 * k); }));
plate(['wait', 5, -0.2], { place: 'edge', focus: [540, 1130], zoom: 1.12, shot: 'wide', move: 'pull' }, edge(days(0.6, 0.9), (fr, t, S) => { drifts(fr, t, 0.8); wait(fr, t, S); }), { kind: 'dissolve', dur: 0.3 });
plate(['wait', 8, -0.2], { place: 'hall', focus: [745, 1370], zoom: 1.85, shot: 'medium', move: 'push', group: true }, hall({ lamps: false }, (fr, t, S) => { const e = S.event('song-ends'), k = 1 - seg(t, e - 0.1, e + 0.5); lotus(fr, t); music(fr, t, k); singers(fr, t, S, k); }), { kind: 'dissolve', dur: 0.3 });

// ---- the names
/** All of them at the audience, or, with no Brahma, only the two on the left, his lotus at the edge. */
const audience = (fr, t, S, bk, kk, rk, o = {}) => { if (bk) { brahma(fr, t, S, bk, o.b); singers(fr, t, S, 0); } else lotus(fr, t); o.mid?.(); king(fr, t, S, kk, o.k); revati(fr, t, S, rk, o.r); };
plate(['names', 0, -0.1], { place: 'hall', focus: [500, 1130], zoom: 1.1, shot: 'wide', move: 'drift', group: true }, hall({}, (fr, t, S) => { const e = S.event('bows'); audience(fr, t, S, [[e - 0.2, DO.listens], [e + 0.5, DO.wakes]], [[e - 0.3, 'namaste'], [e + 0.1, 'bow'], [e + 0.7, 'bow'], [e + 1.1, 'namaste']], [[e, 'namaste'], [e + 0.3, 'bow'], [e + 1, 'namaste']]); }));
plate(['names', 4, -0.2], { place: 'hall', focus: [300, 1070], zoom: 1.45, shot: 'full', move: 'rise', group: true }, hall({ lamps: false }, (fr, t, S, sh) => audience(fr, t, S, null, [[0, DO.counts]], 'stand', { mid: () => suitors(fr, t, S, (k) => seg(t, sh.t0 + 0.2 + k * 0.42, sh.t0 + 0.6 + k * 0.42)), k: { speak: says(S, 'names', 4, 9) } })));
plate(['names', 10, -0.2], { place: 'hall', focus: [300, 1090], zoom: 1.6, shot: 'medium', move: 'push', group: true }, hall({ lamps: false }, (fr, t, S) => audience(fr, t, S, null, [[S.word('names', 12), DO.counts], [S.word('names', 13), DO.welcomes]], [[S.word('names', 13), 'stand'], [S.word('names', 14) + 0.2, DO.shy]], { mid: () => suitors(fr, t, S, () => 1), k: { speak: says(S, 'names', 11, 16) } })));

// ---- he laughs
plate(['laugh', 0, -0.05], { place: 'hall', focus: [735, 900], zoom: 1.65, shot: 'medium', move: 'rise' }, hall({ lamps: false }, (fr, t, S) => brahma(fr, t, S, [[S.word('laugh', 1), DO.wakes], [S.word('laugh', 2) + 0.2, seated({ head: 0, armF: 10, foreF: -96 }, { brow: 'lift', smile: 0.4 })]])));
plate(['laugh', 3, -0.2], { place: 'hall', focus: [545, 1040], zoom: 1.05, shot: 'full', angle: 'low', move: 'pull', group: true }, hall({}, (fr, t, S) => { const e = S.event('laughs'), k = seg(t, e - 0.35, e + 0.1); if (k > 0) { godRays(fr, fr.ctx, 745, 720, { angle: 0, spread: TAU, n: 18, len: 1300, alpha: 0.16 * k, t }); haloRings(fr.ctx, 745, 720, 300 + 40 * Math.sin(t * 20) * k, t, { alpha: 0.5 * k }); } audience(fr, t, S, k > 0 ? laughs(t) : seated({ head: 0, armF: 10, foreF: -96 }, { brow: 'lift', smile: 0.4 }), [[e - 0.2, DO.welcomes], [e + 0.4, DO.holdsBack]], 'stand'); }));

// ---- all of them, long ago
plate(['gone', 0, -0.1], { place: 'hall', focus: [735, 900], zoom: 1.75, shot: 'medium', move: 'sink' }, hall({ lamps: false }, (fr, t, S) => brahma(fr, t, S, [[S.word('gone', 0), DO.wakes], [S.word('gone', 1), DO.speaks]], { speak: says(S, 'gone', 1, 1) })));
plate(['gone', 2, -0.2], { place: 'hall', focus: [480, 1100], zoom: 1.06, shot: 'wide', move: 'push', group: true }, hall({}, (fr, t, S) => audience(fr, t, S, DO.speaks, DO.holdsBack, 'stand', { mid: () => suitors(fr, t, S, () => seg(t, S.word('gone', 2) - 0.3, S.word('gone', 2) + 0.2)), b: { speak: says(S, 'gone', 2, 7) } })));
plate(['gone', 8, -0.2], { place: 'hall', focus: [300, 1070], zoom: 1.5, shot: 'medium', move: 'drift', group: true }, hall({ lamps: false }, (fr, t, S) => { const e = S.event('princes-go'); audience(fr, t, S, null, [[e, DO.holdsBack], [e + 0.7, DO.dread]], [[e + 0.2, 'stand'], [e + 0.9, DO.grieves]], { mid: () => { suitors(fr, t, S, (k) => 1 - seg(t, e + k * 0.22, e + 0.4 + k * 0.22)); SUITORS.forEach(([x, y, k]) => dust(fr.ctx, x, y, (t - e - k * 0.22) / 1.3, 300, '#ffe0a8', k)); } }); }));
plate(['gone', 15, -0.2], { place: 'dark', focus: [540, 1010], zoom: 1.05, shot: 'wide', move: 'pull' }, dark((fr, t, S) => {
  // a line of lamps going back into the dark: the princes, their sons, their grandsons, and all who came after
  const c = fr.ctx, rows = [[1, 1560, 'princes-go'], [0.72, 1290, 'sons-go'], [0.5, 1090, 'grandsons-go'], [0.32, 950, 'line-goes'], [0.2, 860, 'line-goes'], [0.12, 806, 'line-goes']];
  rows.slice().reverse().forEach(([s, y, ev], r) => { const i = 5 - r, e = S.event(ev), k = i ? 1 - seg(t, e - 0.05 + (i > 3 ? (i - 3) * 0.12 : 0), e + 0.4) : 0; for (let q = 0; q < 4; q++) { const x = 540 + (q - 1.5) * 262 * (0.3 + 0.7 * s); if (i === 1 && k > 0) one(fr, t, S.P[(q + 1) % 4], x, y - 40, 0.62, { vast: true, alpha: k, seed: 60 + q, keys: 'stand' }); else if (i && i < 5 && k > 0.02) { c.save(); c.globalAlpha *= k; shape(fr, t, S.P[(q + i) % 4], x, y - 40 * s, 0.86 * s, 'stand', { seed: 70 + q }, 0.75, '#6a4a44'); c.restore(); } diya(fr, c, x, y, 78 * s, t, 10 * i + q, { lit: k }); if (k < 1) { const z = clamp(t - e); for (let w = 0; w < 7; w++) { const u = w / 7; c.beginPath(); c.arc(x + Math.sin(u * 6 + t * 1.6 + q) * 14 * s, y - (40 + u * 230 * (i ? z : 1)) * s, (5 + u * 12) * s, 0, TAU); c.fillStyle = `rgba(200,190,200,${0.22 * (1 - u) * (i ? z : 0.7)})`; c.fill(); } } } });
}, { from: [540, 1080], color: '#3a2230' }), { kind: 'dissolve', dur: 0.35 });

// ---- twenty-seven times
plate(['yugas', 0, -0.15], { place: 'hall', focus: [540, 1120], zoom: 1.04, shot: 'wide', move: 'pull', group: true }, hall({}, (fr, t, S) => { brahma(fr, t, S); music(fr, t); singers(fr, t, S); king(fr, t, S, [[0, CLOSE]]); revati(fr, t, S, [[0, HEARS]]); }), { kind: 'dissolve', dur: 0.4 });
plate(['yugas', 7, -0.2], { place: 'edge', focus: [540, 1240], zoom: 1.2, shot: 'wide', move: 'sink' }, edge(days(1.4, 1.2), (fr, t, S) => { drifts(fr, t, 0.8); wait(fr, t, S); }));
plate(['yugas', 12, -0.2], { place: 'land', focus: [540, 960], zoom: 1.02, shot: 'establish', move: 'pull' }, ages((t, S, sh) => ({ age: 0.4 + (t - sh.t0) * 3.1 }), (fr, t, S, sh) => {
  const c = fr.ctx, a = S.event('twenty-seven'), b = S.event('ages-gone'), k = smooth(clamp((t - a) / (b - a))); at(c, 540, 640, (d) => { yugaWheel(fr, d, 215, 0.1 + (t - sh.t0) * 0.775, { blur: 0.8 * (1 - seg(t, b, b + 0.4)) }); beads(fr, d, [372, 372], 27 * k, { r: 24 }); });
}), { kind: 'flash', dur: 0.25 });

// ---- there is one, on earth, now
plate(['balarama', 0, -0.05], { place: 'hall', focus: [500, 1100], zoom: 1.08, shot: 'wide', move: 'push', group: true }, hall({}, (fr, t, S) => { const e = S.event('sent'); audience(fr, t, S, [[e - 0.4, DO.grave], [e, DO.sends]], DO.falls, [[0, DO.grieves]], { b: { speak: says(S, 'balarama', 0, 3) } }); }));
plate(['balarama', 4, -0.2], { place: 'hall', focus: [310, 1050], zoom: 1.45, shot: 'full', move: 'rise', group: true }, hall({ lamps: false }, (fr, t, S) => { const e = S.event('balarama-seen'), k = seg(t, e - 0.15, e + 0.4); audience(fr, t, S, null, [[e, DO.falls], [e + 0.7, DO.looksUp]], [[e + 0.1, DO.grieves], [e + 0.8, DO.looksUp]], { mid: () => { godRays(fr, fr.ctx, 300, 700, { angle: 0, spread: TAU, n: 16, len: 620, alpha: 0.14 * k, color: '#cfe0ff', t }); vision(fr, S.Ba, [[0, DO.rests]], t, 300, 990, 0.78, { amt: k, color: '#c8d8ff', r: 360 }); } }); }));
const hero = (fr, t, S, keys, o = {}) => one(fr, t, S.Ba, o.x ?? 540, o.y ?? 1530, o.s ?? 1.08, { seed: 15, hold: { F: null, B: 'plough' }, keys, ...o });
plate(['balarama', 8, -0.2], { place: 'field', focus: [530, 1010], zoom: 1.34, shot: 'medium', angle: 'low', move: 'push' }, field({}, (fr, t, S) => { hero(fr, t, S, [[S.event('mighty') - 0.4, DO.rests], [S.event('mighty') + 0.1, DO.mighty]]); }));
plate(['balarama', 11, -0.2], { place: 'field', focus: [540, 1080], zoom: 1.02, shot: 'wide', move: 'pull' }, field({}, (fr, t, S) => { hero(fr, t, S, [[0, DO.rests]]); }));

// ---- home
plate(['return', 0, -0.15], { place: 'hall', focus: [540, 1100], zoom: 1.03, shot: 'wide', move: 'pull', group: true }, hall({}, (fr, t, S) => { const e = S.event('takes-leave'); audience(fr, t, S, seated({ armF: -40, foreF: -112, head: 6 }, { open: 0.85 }), [[e - 0.4, 'namaste'], [e, 'bow']], [[e - 0.2, 'namaste'], [e + 0.2, 'bow']]); }), { kind: 'dissolve', dur: 0.3 });
const DOWN = stair([700, 1310], [150, 520]);
plate(['return', 3, -0.2], { place: 'descent', focus: [540, 1060], zoom: 1.04, shot: 'establish', move: 'sink' }, city({ hour: 'night', at: [620, 1560], s: 0.86, light: [200, 360], lost: true }, (fr, t, S, sh) => { stairs(fr, t, DOWN, 15, 0.75); climb(fr, t, S, DOWN, 5.4 - (t - sh.t0) * 1.3); }), { kind: 'dissolve', dur: 0.35 });
const ruin = (fr, t, S, kk, rk) => { king(fr, t, S, kk, { x: 285, y: 1520, s: 0.86 }); revati(fr, t, S, rk, { x: 120, y: 1505, s: 0.81 }); };
plate(['return', 6, -0.2], { place: 'ruin', focus: [540, 1050], zoom: 1.02, shot: 'establish', move: 'push' }, palace({ hour: 'night', lost: true }, (fr, t, S) => ruin(fr, t, S, [[S.word('return', 8), DO.looksUp], [S.event('empty') + 0.4, DO.falls]], [[0, DO.looksUp]])));
plate(['return', 12, -0.2], { place: 'ruin', focus: [520, 1080], zoom: 1.06, shot: 'full', move: 'drift', group: true }, palace({ hour: 'night', lost: true }, (fr, t, S) => {
  const e = S.event('kin-seen'), g = S.event('kin-gone'); [[470, 0], [620, 1], [770, 2], [920, 3]].forEach(([x, k], i) => { vision(fr, S.P[k], k % 2 ? [[0, DO.welcomes]] : 'namaste', t, x, 1440, 0.7, { flip: true, r: 280, color: '#a8c0ff', alpha: 0.75, amt: seg(t, e - 0.2 + i * 0.18, e + 0.3 + i * 0.18) * (1 - seg(t, g - 0.35 + i * 0.05, g + 0.05 + i * 0.05)) }); dust(fr.ctx, x, 1440, (t - g + 0.3) / 1.2, 420, '#c8d8ff', k); });
  ruin(fr, t, S, [[e, DO.falls], [e + 0.5, DO.asks]], [[0, DO.grieves]]);
}));
plate(['return', 14, -0.12], { place: 'ruin', focus: [250, 1050], zoom: 2, shot: 'close', move: 'push' }, palace({ hour: 'night', lost: true }, (fr, t, S) => { const g = S.event('kin-gone'); ruin(fr, t, S, [[g - 0.2, DO.asks], [g + 0.5, DO.falls]], [[0, DO.grieves]]); }));

const folk = (fr, t, S, keys) => { [[700, 1525, 0.5, 0], [835, 1510, 0.47, 1], [965, 1530, 0.46, 2]].forEach(([x, y, s, k]) => one(fr, t, S.Vi[k], x, y, s, { vast: true, flip: true, seed: 90 + k, hold: { F: null, B: k === 2 ? 'staff' : null }, keys: keys(k, x) })); };
plate(['people', 0, -0.2], { place: 'beach', focus: [560, 1130], zoom: 1.1, shot: 'wide', move: 'drift', group: true }, shore({}, (fr, t, S) => { folk(fr, t, S, () => [[0, DO.peers]]); king(fr, t, S, [[S.word('people', 1), 'stand'], [S.word('people', 2), { ...DO.falls, j: { ...DO.falls.j, head: 14 } }]], { x: 380, y: 1520, s: 1 }); revati(fr, t, S, 'stand', { x: 165, y: 1505, s: 0.95 }); }), { kind: 'dissolve', dur: 0.35 });
plate(['people', 5, -0.2], { place: 'beach', focus: [660, 1200], zoom: 1.42, shot: 'full', move: 'sink', group: true }, shore({}, (fr, t, S) => { const e = S.event('weak'); folk(fr, t, S, (k) => (k === 2 ? [[e - 0.2, DO.peers], [e + 0.4, { j: { armB: -34, foreB: -30, armF: -20, foreF: -40, torso: 22, head: -6, thighF: -14, shinF: 22 }, face: { brow: 'sad' } }]] : [[0, DO.peers], [e + 0.3, { ...DO.peers, j: { ...DO.peers.j, torso: 12 } }]])); king(fr, t, S, [[0, { ...DO.falls, j: { ...DO.falls.j, head: 20, armF: -40, foreF: -30 }, hands: { F: 'open' } }]], { x: 380, y: 1520, s: 1 }); }));

// ---- given
const fire = (fr, t) => altar(fr, fr.ctx, 540, 1640, t, { size: 190 });
plate(['wedding', 0, -0.2], { place: 'canopy', focus: [520, 1090], zoom: 1.05, shot: 'wide', move: 'drift', group: true }, canopy({}, (fr, t, S) => { king(fr, t, S, [[0, DO.leads], [S.word('wedding', 3), DO.leads], [S.word('wedding', 5), DO.welcomes]], { x: 175, y: 1505 }); revati(fr, t, S, 'stand', { x: 385, y: 1520, s: 0.88 }); hero(fr, t, S, 'stand', { x: 715, y: 1520, s: M * 1.04, flip: true, hold: { F: null, B: null } }); fire(fr, t); }), { kind: 'dip', dur: 0.4 });
plate(['wedding', 6, -0.2], { place: 'canopy', focus: [550, 1040], zoom: 1.45, shot: 'medium', move: 'push', group: true }, canopy({}, (fr, t, S) => { const e = S.event('garland'); S.weds.draw(fr, t); fire(fr, t); for (let i = 0; i < 26; i++) { const q = t - e + 0.2 - (i % 7) * 0.07; if (q < 0) continue; const x = 240 + (i * 97) % 600 + Math.sin(t * 2 + i) * 18, y = 640 + q * 330 + (i % 5) * 60; at(fr.ctx, x, y, (d) => { d.rotate(t * 2 + i); d.beginPath(); d.ellipse(0, 0, 11, 6, 0, 0, TAU); d.fillStyle = ['#f0a02c', '#e8662a', '#fbe0e0'][i % 3]; d.fill(); }); } }));
plate(['wedding', 10, -0.2], { place: 'farewell', focus: [520, 1130], zoom: 1.2, shot: 'full', move: 'drift' }, shore({ hour: 'dawn', light: [820, 560] }, (fr, t, S, sh) => {
  const c = fr.ctx, q = (t - sh.t0) * 90; one(fr, t, S.Kv, 600 + q, 1490, 0.86, { seed: 3, keys: [[0, step(t, 0.1, 1, 0.75)]] });
  at(c, 300, 1600, (d) => { rock(d, 300, 130, 3, '#8a7a80'); d.translate(10, -44); d.scale(1.5, 1.5); d.rotate(-0.1); crownTurban(d, { color: '#23808a', band: '#f0c65a', plume: '#fbf1dc', jewel: '#d8402c' }, {}, t); }); glowDisc(fr, c, 300, 1440, 230, '#ffe0a0', 0.4);
}), { kind: 'dip', dur: 0.4 });
plate(['wedding', 14, -0.15], { place: 'peak', focus: [540, 1000], zoom: 1.03, shot: 'establish', move: 'rise' }, peak({ hour: 'gold' }, (fr, t, S, sh) => one(fr, t, S.Kv, 320 + (t - sh.t0) * 55, 1530, 0.6, { seed: 3, keys: [[0, step(t, 0.1, 1, 0.75)]] })), { kind: 'dissolve', dur: 0.3 });

// ---- and truly
plate(['truly', 0, -0.05], { place: 'peak', focus: [540, 1000], zoom: 1.12, shot: 'wide', move: 'pull' }, peak({ hour: 'moon' }, (fr, t, S, sh) => { const c = fr.ctx, u = (t - sh.t0) / 2.6, x = lerp(140, 1000, u), y = 560 - 190 * Math.sin(u * Math.PI); for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(x - i * 13, y + i * 13 * 0.62 * Math.cos(u * Math.PI), 6 * (1 - i / 12), 0, TAU); c.fillStyle = `rgba(230,244,255,${0.7 * (1 - i / 12)})`; c.fill(); } glowDisc(fr, c, x, y, 90, '#cfe8ff', 1); one(fr, t, S.Kv, 420, 1530, 0.74, { seed: 3, keys: [[0, seated({ head: -26, torso: -4, armB: -25, foreB: -80, armF: -8, foreF: -76 }, { brow: 'lift', lookY: -1 })]] }); }), { kind: 'dip', dur: 0.4 });
const clocks = (fr, t, r = 190) => { const c = fr.ctx; at(c, 540, 520, (d) => { glowDisc(fr, d, 0, 0, r * 1.7, '#9fd7ff', 0.4); dial(d, r, skyTime(t), { ring: '#6ab0e0' }); }); at(c, 540, 1030, (d) => { glowDisc(fr, d, 0, 0, r * 1.7, '#ffd890', 0.3); dial(d, r, groundTime(t)); }); };
plate(['truly', 4, -0.2], { place: 'orbit', focus: [540, 960], zoom: 1.04, shot: 'wide', move: 'push' }, orbit({ earth: 1260 }, (fr, t) => clocks(fr, t)));

plate(['gps', 0, -0.15], { place: 'orbit', focus: [540, 900], zoom: 1.02, shot: 'establish', move: 'panR' }, orbit({}, (fr, t, S, sh) => { const c = fr.ctx, u = (t - sh.t0) / 2.6, X = (v) => lerp(-40, 860, v), Y = (v) => 820 - 210 * Math.sin((v * 0.7 + 0.15) * Math.PI); c.beginPath(); for (let i = -6; i <= 30; i++) c.lineTo(X(i / 20), Y(i / 20)); c.strokeStyle = 'rgba(159,215,255,0.45)'; c.lineWidth = 5; c.setLineDash([18, 18]); c.stroke(); c.setLineDash([]); at(c, X(0.2 + u * 0.6), Y(0.2 + u * 0.6), (d) => { d.rotate(-0.16 + u * 0.2); navSat(fr, d, 0.72, t); }); }));
plate(['gps', 6, -0.2], { place: 'orbit', focus: [540, 900], zoom: 1.12, shot: 'full', move: 'push' }, orbit({}, (fr, t, S) => { const c = fr.ctx; at(c, 540, 560, (d) => { navSat(fr, d, 0.86, t); d.translate(0, 8); dial(d, 96, skyTime(t), { ring: '#6ab0e0' }); }); const k = seg(t, S.word('gps', 7) - 0.2, S.word('gps', 7) + 0.3); if (k > 0) at(c, 540, 1040, (d) => { d.globalAlpha *= k; dial(d, 150, groundTime(t)); }); }));
plate(['gps', 11, -0.2], { place: 'orbit', focus: [540, 930], zoom: 1.1, shot: 'wide', move: 'drift' }, orbit({ earth: 1400 }, (fr, t, S) => {
  // the two of them side by side, and between their hands the little that is gained every day
  const c = fr.ctx, k = seg(t, S.event('thirty-eight') - 0.15, S.event('thirty-eight') + 0.3); at(c, 300, 700, (d) => dial(d, 190, skyTime(t), { ring: '#6ab0e0' })); at(c, 780, 700, (d) => dial(d, 190, groundTime(t)));
  glowText(fr, c, 'रोज़ 38', 540, 1090, 180, { alpha: k, color: '#ffe6a8' }); glowText(fr, c, 'माइक्रोसेकंड आगे', 540, 1220, 104, { alpha: k, color: '#ffe6a8' });
}));
plate(['gps', 15, -0.15], { place: 'orbit', focus: [540, 640], zoom: 1.7, shot: 'medium', move: 'push' }, orbit({}, (fr, t) => {
  const c = fr.ctx, a = groundTime(t), b = skyTime(t); at(c, 540, 640, (d) => { glowDisc(fr, d, 0, 0, 460, '#9fd7ff', 0.4); dial(d, 250, b, { ring: '#6ab0e0' }); d.beginPath(); d.moveTo(0, 0); d.arc(0, 0, 196, (a - 0.25) * TAU, (b - 0.25) * TAU); d.closePath(); d.fillStyle = 'rgba(255,176,60,0.55)'; d.fill(); d.save(); d.rotate(a * TAU); d.beginPath(); d.rect(-3, -196, 6, 196); d.fillStyle = 'rgba(60,40,60,0.6)'; d.fill(); d.restore(); });
}));
/** On the bench, before it goes: the satellite, its clock open, the lever that sets its pace. */
const bench = (fr, t, S, lever) => { const c = fr.ctx, e = S.event('set-slow'); at(c, 540, 830, (d) => { navSat(fr, d, 0.92, t); }); at(c, 540, 1190, (d) => { d.beginPath(); d.roundRect(-420, -40, 840, 40, 10); d.fillStyle = '#7a4a2a'; d.fill(); d.strokeStyle = '#1a1018'; d.lineWidth = 5; d.stroke(); for (const m of [-1, 1]) { d.beginPath(); d.moveTo(m * 60, -40); d.lineTo(m * 110, -250); d.lineWidth = 16; d.strokeStyle = '#1a1018'; d.stroke(); d.lineWidth = 9; d.strokeStyle = '#aab0bc'; d.stroke(); } }); const slow = Math.max(0, t - e); at(c, 540, 838, (d) => { dial(d, 112, 0.2 + (t - S.word('slowed', 0)) * 0.3 - slow * 0.17, { ring: '#6ab0e0' }); }); if (lever) at(c, 540, 1040, (d) => { d.beginPath(); d.arc(0, 0, 118, Math.PI * 1.16, Math.PI * 1.84); d.strokeStyle = '#1a1018'; d.lineWidth = 26; d.lineCap = 'round'; d.stroke(); d.strokeStyle = '#d9ab4a'; d.lineWidth = 17; d.stroke(); d.save(); d.rotate(lerp(0.62, -0.5, seg(t, e - 0.45, e + 0.3))); d.beginPath(); d.moveTo(-8, 0); d.lineTo(-4, -138); d.lineTo(4, -138); d.lineTo(8, 0); d.closePath(); d.fillStyle = '#d8402c'; d.fill(); d.strokeStyle = '#1a1018'; d.lineWidth = 4; d.stroke(); d.beginPath(); d.arc(0, -146, 17, 0, TAU); d.fill(); d.stroke(); d.restore(); }); };
plate(['slowed', 0, -0.05], { place: 'dark', focus: [540, 930], zoom: 1.25, shot: 'wide', move: 'pull' }, dark((fr, t, S) => bench(fr, t, S, false), { from: [540, 760], color: '#2c4464' }), { kind: 'cut', dur: 0 });
plate(['slowed', 6, -0.2], { place: 'dark', focus: [540, 930], zoom: 2.1, shot: 'close', move: 'push' }, dark((fr, t, S) => bench(fr, t, S, true), { from: [540, 760], color: '#2c4464' }));

// ---- it waits for no one
plate(['moral', 0, -0.2], { place: 'hall', focus: [560, 1090], zoom: 1.06, shot: 'wide', move: 'push', group: true }, hall({}, (fr, t, S) => { brahma(fr, t, S); music(fr, t); singers(fr, t, S); }), { kind: 'dip', dur: 0.4 });
plate(['moral', 3, -0.15], { place: 'edge', focus: [540, 1130], zoom: 1.06, shot: 'wide', move: 'pull' }, edge(days(0.9, 0.7), (fr, t, S) => { drifts(fr, t, 0.8); wait(fr, t, S); }));
plate(['moral', 7, -0.2], { place: 'dark', focus: [540, 940], zoom: 1.06, shot: 'wide', move: 'push' }, dark((fr, t, S, sh) => { wheel(fr, t, 0.3 + (t - sh.t0) * 0.22); one(fr, t, S.Kv, 540, 1560, 0.68, { seed: 3, keys: [[0, DO.looksUp], [S.event('wheel-goes') + 0.3, 'namaste']] }); }, { from: [540, 760], color: '#4a2c58' }), { kind: 'dissolve', dur: 0.3 });

function call(fr, t, S, sh, close) {
  frame(fr, sh, t); const c = fr.ctx; brahmaHall(fr, t, { ground: 1460, light: [540, 620] });
  one(fr, t, S.B, 540, 1160, 0.8, { aloft: true, vast: true, hold: undefined, seed: 11, keys: [[0, seated({ armF: -40, foreF: -112 }, { open: 0.85 })]] });
  one(fr, t, S.K, 280, 1570, 0.86, { keys: 'namaste', seed: 3 }); one(fr, t, S.R, 545, 1590, 0.81, { keys: 'namaste', seed: 8 }); one(fr, t, S.Ba, 810, 1570, 0.9, { flip: true, keys: 'namaste', seed: 15 });
  c.setTransform(1, 0, 0, 1, 0, 0); sideDrapes(fr, c, t, { open: 0.86 }); pelmet(c, { mono: null }); if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', focus: [540, 1080], zoom: 1.04, shot: 'wide', move: 'pull', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', focus: [540, 1080], zoom: 1.08, shot: 'wide', move: 'push', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, smooth(inv(S.event('curtain-moves'), S.event('curtain-moves') + 1.7, t))));

export default film({
  seed: 20261231,
  plates,
  cast: (S) => {
    const R = rigs(), e = S.event('garland');
    return {
      ...R,
      weds: give({ by: player(R.R, 385, 1520, 0.88, { seed: 8 }), to: player(R.Ba, 715, 1520, M * 1.04, { flip: true, seed: 15, hold: { F: null, B: null } }), what: 'garland', draw: (c, palm) => at(c, ...palm, (d) => marigolds(d, Array.from({ length: 19 }, (_, i) => [Math.sin(i / 18 * TAU) * 52, 92 - Math.cos(i / 18 * TAU) * 92]), 12)), start: e - 0.75, meet: e, end: e + 0.8 }),
    };
  },
});
