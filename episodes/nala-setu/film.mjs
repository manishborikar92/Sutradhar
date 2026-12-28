// The bridge that carries a builder's name. It opens on the bridge and on a shape against the light, and it is not until
// the name is said that the shape is seen; in between, the one the army needs is in the crowd of every shot, unnoticed.
// Shots start on the words that name them; what is done happens at the timeline's events, which the sound shares.
import { film, chain } from '../../theatre/film.mjs';
import { shoot as archery, offer } from '../../theatre/actions/index.mjs';
import { sideDrapes, pelmet, curtains } from '../../theatre/stage/curtain.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { RA, TO, G, M, EMPTY, BOW, DO, WAY, DECK, SPAN, coast, shore, night, morning, far, garden, deep, burnt, strait, water, away, step, rama, lakshmana, nala, army, host, ocean, leaps, splash, kusa, parted, beam, shape, rigs, at, one, says, dark, seg, player, poseOf, reach, PALM, setuSide, setuAt, piece, fish, turtle, breaker, ship, pothi, arrow, vision, glowText, godRays, haloRings, glowDisc, seaShore, W, lerp, clamp, inv, smooth, rgba, TAU } from './scenes.mjs';

const { plates, plate } = chain();
const book = (word, id, w = 760) => dark((fr, t, S) => { const e = S.event(id), k = seg(t, e - 0.2, e + 0.6); godRays(fr, fr.ctx, 540, 900, { angle: 0, spread: TAU, n: 16, len: 900, alpha: 0.12 * k, t }); at(fr.ctx, 540, 900, (d) => { d.rotate(-0.04); pothi(fr, d, w, word, t, { open: k, glow: 0.6 + 0.4 * k, leaves: 6 }); }); }, { from: [540, 860], color: '#4a3020' });
/** The one at the head of the bridge, against the light. k: 1 a shape .. 0 seen. */
const builder = (fr, t, S, k, s = 0.92) => { const c = fr.ctx, x = 590, y = 1500; glowDisc(fr, c, 610, 940, 560, '#ffb868', 0.25 + 0.45 * k); if (k < 1) one(fr, t, S.N, x, y, s, { seed: 9, keys: [[0, DO.proud]] }); shape(fr, t, S.N, x, y, s, [[0, DO.proud]], { seed: 9 }, k); };

// ---- whose bridge?
plate(0, { place: 'bridge', focus: [540, 1150], zoom: 1.04, shot: 'establish', move: 'push' }, away({}, (fr, t, S) => {
  for (const [u, k, ph] of [[0.62, 'V', 1], [0.55, 'K', 0], [0.5, 'V', 2], [0.44, 'V', 0]]) { const p = setuAt(WAY, u - 0.01 * t); one(fr, t, S[k][ph], p.x, p.y, p.s * 0.95, { aloft: true, vast: true, seed: ph + 4, keys: [[0, step(t, ph * 0.3)]] }); }
  one(fr, t, S.R, 505, 1610, 0.74, { ...BOW, seed: 3, keys: [[0, DO.looksOut]] });
}));
plate(['hook', 7, -0.15], { place: 'dark', focus: [540, 900], zoom: 1.14, shot: 'full', move: 'push' }, book('महाभारत', 'book-opens'), { kind: 'dissolve', dur: 0.3 });
plate(['hook', 12, -0.15], { place: 'bridge', focus: [580, 1180], zoom: 1.3, shot: 'full', move: 'drift' }, away({}, (fr, t, S) => builder(fr, t, S, 1)), { kind: 'dissolve', dur: 0.3 });
plate(['hook', 17, -0.1], { place: 'bridge', focus: [600, 1000], zoom: 2.1, shot: 'close', move: 'push' }, away({}, (fr, t, S) => builder(fr, t, S, 1)));
plate(['title', 0, -0.08], { place: 'works', focus: [540, 1130], zoom: 1.05, shot: 'wide', move: 'pull' }, water({ hour: 'dusk', near: 1500, light: [620, 780] }, (fr, t, S) => { setuSide(fr.ctx, SPAN, 1); one(fr, t, S.R, 560, DECK + 8, 0.72, { ...BOW, seed: 3, keys: [[0, DO.looksOut]] }); }));

// ---- the army comes to the end of the land
plate(['army', 0, -0.2], { place: 'grove', focus: [560, 1180], zoom: 1.24, shot: 'full', move: 'drift' }, garden({}, (fr, t, S) => { one(fr, t, S.Si, 540, 1540, 0.98, { seed: 14, keys: [[0, { j: { thighF: -122, shinF: 128, thighB: -90, shinB: 160, footB: -60, torso: 6, head: 10, armB: -6, foreB: -40, armF: -46, foreF: -96 }, face: { brow: 'sad', open: 0.7, lookY: 0.4 } }], [S.event('sita-waits') + 1.1, { j: { thighF: -122, shinF: 128, thighB: -90, shinB: 160, footB: -60, torso: 0, head: -10, armB: -6, foreB: -40, armF: -46, foreF: -96 }, face: { brow: 'sad', look: 1 } }]] }); }), { kind: 'dip', dur: 0.4 });
const ranks = (dx, near = true) => [['b2', -250, -60], ['v3', -150, -66], ['b1', 10, -64], ['v2', 150, -70], ...(near ? [['b0', -140, 46], ['v0', 20, 44]] : [])].map(([k, x, dy]) => [k, x + dx, dy]);
plate(['army', 6, -0.2], { place: 'coast', focus: [540, 1130], zoom: 1.1, shot: 'wide', move: 'panR', group: true }, coast({}, (fr, t, S, sh) => {
  const q = (t - sh.t0) * 105, w = (x) => [[0, step(t, x / 330)]];
  army(fr, t, S, ranks(300 + q).slice(0, 4), w); one(fr, t, S.N, 330 + q, G - 50, M * 0.9, { seed: 9, keys: w(200) });
  rama(fr, t, S, [[0, step(t, 0.2)]], { x: 690 + q, y: G + 20 }); lakshmana(fr, t, S, [[0, step(t, 0.6)]], { x: 500 + q, y: G + 10 }); army(fr, t, S, ranks(300 + q).slice(4), w);
}), { kind: 'dissolve', dur: 0.35 });
plate(['army', 11, -0.15], { place: 'coast', focus: [540, 1050], zoom: 1.02, shot: 'establish', move: 'rise', group: true }, coast({}, (fr, t, S, sh) => {
  const e = S.event('halts'), v = clamp((e - t) / (e - sh.t0)), q = -50 * v, s = 0.62, w = (x) => [[0, step(t, x / 330, 1.15, 0.9 * Math.min(1, v * 5))]], row = (dy, list) => { for (const [k, x] of list) army(fr, t, S, [[k, x + q, dy, s]], w); };
host(fr, t, S, [-20, 70, 160, 250, 340, 430, 520].map((x) => [x + q, -100, 0.55]), (i) => w(i * 140)); row(-60, [['v1', 120], ['b1', 210], ['v3', 430]]); one(fr, t, S.N, 320 + q, G - 52, s * 0.98, { seed: 9, keys: w(80) }); row(20, [['b0', 140], ['v0', 250], ['b2', 370], ['v2', 480]]);
  lakshmana(fr, t, S, [[0, step(t, 0.6, 1.15, 0.9 * Math.min(1, v * 5))]], { x: 590 + q, y: G - 6, s: s * 1.03 }); rama(fr, t, S, v > 0 ? [[0, step(t, 0.2, 1.15, 0.9 * Math.min(1, v * 5))]] : [[e, 'stand'], [e + 0.5, DO.looksOut]], { x: 730 + q, y: G, s: s * 1.06 });
}));

// ---- a hundred yojanas of water
plate(['ask', 0, -0.2], { place: 'far', focus: [540, 1040], zoom: 1.12, shot: 'wide', move: 'push' }, far({}, (fr, t, S) => { const e = S.event('only-water'); leaps(fr.ctx, 560, 1400, t - e + 0.3, [[-150, 0, 190, 150, '#e8862e'], [60, 0.25, 240, 170, '#d84a5a']]); }), { kind: 'dissolve', dur: 0.3 });
plate(['ask', 4, -0.2], { place: 'shore', focus: [330, 1040], zoom: 1.6, shot: 'medium', move: 'push' }, shore({}, (fr, t, S) => { lakshmana(fr, t, S, 'stand'); rama(fr, t, S, [[S.word('ask', 5), DO.looksOut], [S.word('ask', 6) + 0.2, DO.asks]], { speak: says(S, 'ask', 6, 9) }); }));

// ---- we can jump it
plate(['boast', 0, -0.2], { place: 'shore', focus: [640, 1080], zoom: 1.14, shot: 'full', move: 'rise', group: true }, shore({}, (fr, t, S) => {
  const e = S.event('leap'), u = clamp((t - e + 0.1) / 1.2), hop = (d) => Math.max(0, Math.sin((t - e + d) * 5.4)) * 90;
  rama(fr, t, S, 'stand', { x: 230 }); army(fr, t, S, [['v3', 1010, -40, M * 0.88]], [[0, DO.boasts]], { flip: true, speak: says(S, 'boast', 3, 6) });
  one(fr, t, S.V[0], 760, G + 10 - hop(0.2), M * 0.92, { flip: true, aloft: hop(0.2) > 1, seed: 31, keys: [[0, DO.boasts]], speak: says(S, 'boast', 3, 6) });
  one(fr, t, S.V[1], 545, G - 40 - 260 * Math.sin(u * Math.PI), M * 0.9, { aloft: u > 0 && u < 1, seed: 32, keys: [[e - 0.25, { ...DO.cringes, face: { brow: 'stern' } }], [e, DO.springs], [e + 0.95, DO.springs], [e + 1.2, DO.boasts]] });
}));
plate(['boast', 7, -0.15], { place: 'shore', focus: [690, 1150], zoom: 1.3, shot: 'full', move: 'drift', group: true }, shore({}, (fr, t, S) => { army(fr, t, S, [['b2', 930, -30, M * 0.95]], 'stand', { flip: true }); army(fr, t, S, [['b0', 690, 10, M * 0.95]], [[0, { ...DO.cringes, j: { ...DO.cringes.j, thighF: -44, shinF: 30, footF: -20 } }]], { flip: true }); one(fr, t, S.V[2], 455, G + 26, 0.5, { vast: true, flip: false, seed: 40, keys: [[0, DO.cringes]] }); }));
plate(['boast', 12, -0.15], { place: 'shore', focus: [735, 960], zoom: 2, shot: 'close', move: 'push' }, shore({}, (fr, t, S) => { army(fr, t, S, [['b0', 700, 10, M * 0.95]], [[0, { ...DO.shakes, j: { ...DO.shakes.j, head: 8 + 9 * Math.sin(t * 9) } }]], { flip: true }); }));

// ---- boats?
plate(['boats', 0, -0.2], { place: 'shore', focus: [560, 1160], zoom: 1.12, shot: 'full', move: 'pull', group: true }, shore({}, (fr, t, S) => {
  const c = fr.ctx, e = S.event('boat-sinks'), k = smooth(seg(t, e - 0.5, e + 0.9)), x = 735, y = 1420 + 118 * k + 5 * Math.sin(t * 3), r = 0.05 * Math.sin(t * 3) + 0.12 * k;
  c.save(); c.beginPath(); c.rect(-400, -400, 1900, 400 + 1478); c.clip(); army(fr, t, S, [['b1', x - 90, y - G - 40, 0.62], ['b2', x + 86, y - G - 44, 0.62]], [[0, DO.shrinks]], { aloft: true, vast: true, flip: true }); one(fr, t, S.V[3], x, y - 64, 0.6, { aloft: true, vast: true, seed: 41, keys: [[0, DO.cringes]] });
  at(c, x, y, (d) => { d.rotate(r); d.beginPath(); d.moveTo(-250, -104); d.quadraticCurveTo(0, -46, 250, -108); d.quadraticCurveTo(190, 20, 110, 34); d.lineTo(-110, 34); d.quadraticCurveTo(-200, 16, -250, -104); d.closePath(); d.fillStyle = '#8a5230'; d.fill(); d.strokeStyle = '#2b1b10'; d.lineWidth = 6; d.stroke(); for (const q of [-44, -10]) { d.beginPath(); d.moveTo(-210 - q, q); d.quadraticCurveTo(0, q + 22, 210 + q, q - 2); d.strokeStyle = 'rgba(40,20,10,0.6)'; d.lineWidth = 4; d.stroke(); } }); c.restore();
  const edge = (u) => [400 + u * 860, 1506 - 46 * Math.sin(Math.min(1, u * 4) * Math.PI / 2) + Math.sin(u * 26 + t * 3) * 6 * Math.min(1, u * 5)], pool = c.createLinearGradient(0, 1450, 0, 1580); pool.addColorStop(0, '#6a5f86'); pool.addColorStop(1, 'rgba(90,74,104,0)');
  c.beginPath(); for (let q = 0; q <= 40; q++) c.lineTo(...edge(q / 40)); c.lineTo(1260, 1590); c.quadraticCurveTo(620, 1590, 400, 1506); c.closePath(); c.fillStyle = pool; c.fill(); c.beginPath(); for (let q = 0; q <= 40; q++) c.lineTo(...edge(q / 40)); c.strokeStyle = 'rgba(255,226,190,0.85)'; c.lineWidth = 5; c.stroke(); splash(c, 700, 1470, t - e, 1);
  rama(fr, t, S, [[e - 0.2, DO.asks], [e + 0.4, DO.shakes]], { x: 235, speak: says(S, 'boats', 0, 3) });
}));
plate(['boats', 4, -0.2], { place: 'trade', focus: [540, 1080], zoom: 1.08, shot: 'wide', move: 'panR' }, water({ near: 1380, light: [860, 480] }, (fr, t, S, sh) => { const c = fr.ctx, q = (t - sh.t0) * 60; at(c, 210 + q * 0.4, 1010, (d) => ship(d, 200, t + 2, { sail: '#e8b070', mark: '#2f6f74' })); at(c, 860 + q * 0.5, 1090, (d) => ship(d, 300, t + 1, { sail: '#d8e0d0', mark: '#a3284e' })); at(c, 470 + q, 1362, (d) => ship(d, 620, t)); }), { kind: 'dissolve', dur: 0.3 });

// ---- he asks the sea
plate(['fast', 0, -0.2], { place: 'night', focus: [320, 1030], zoom: 1.6, shot: 'medium', move: 'drift' }, night({}, (fr, t, S) => { lakshmana(fr, t, S, 'stand'); rama(fr, t, S, [[0, DO.stern], [S.word('fast', 3), 'stand']]); }), { kind: 'dip', dur: 0.4 });
plate(['fast', 5, -0.2], { place: 'night', focus: [540, 1030], zoom: 1.04, shot: 'establish', move: 'pull' }, night({}, (fr, t, S) => { rama(fr, t, S, [[S.word('fast', 5), 'stand'], [S.word('fast', 7), 'namaste']], { x: 330, y: G - 20, s: 0.78, ...EMPTY }); }));
plate(['fast', 9, -0.2], { place: 'night', focus: [450, 1080], zoom: 1.3, shot: 'full', move: 'push', group: true }, night({}, (fr, t, S) => {
  const e = S.event('no-food'); rama(fr, t, S, [[e - 0.3, 'stand'], [e, DO.refuses]], { x: 300 }); const p = one(fr, t, S.V[2], 650, G, M * 0.92, { flip: true, seed: 26, keys: [[e, DO.offers], [e + 0.5, { ...DO.offers, j: { ...DO.offers.j, head: 20 } }]] }), h = S.V[2].point(p, 'handF', PALM), c = fr.ctx;
  at(c, h[0] - 10, h[1] - 18, (d) => { d.beginPath(); d.ellipse(0, 12, 74, 17, 0, 0, TAU); d.fillStyle = '#4a7a3e'; d.fill(); d.strokeStyle = '#2b1b10'; d.lineWidth = 3.4; d.stroke(); for (const [x, y, col] of [[-34, -8, '#e8a02e'], [0, -14, '#c8482e'], [34, -8, '#e8c04a'], [-14, -34, '#d8702e'], [18, -36, '#e8a02e']]) { d.beginPath(); d.arc(x, y, 19, 0, TAU); d.fillStyle = col; d.fill(); d.stroke(); } });
}));
plate(['fast', 12, -0.2], { place: 'night', focus: [500, 1290], zoom: 1.36, shot: 'full', move: 'sink' }, night({}, (fr, t, S) => { kusa(fr.ctx, 460, 1500, 900); one(fr, t, S.R, 500, 1500, M, { seed: 3, ...EMPTY, keys: [[0, { root: { rot: -90 }, j: { thighF: 3, shinF: 5, thighB: -2, shinB: 4, armF: 6, foreF: -96, armB: -40, foreB: -30, head: -4, torso: 0 }, face: { open: 0.75, brow: 'calm', lookY: -0.4 } }], [S.event('lies-down') + 0.6, { root: { rot: -90 }, j: { thighF: 3, shinF: 5, thighB: -2, shinB: 4, armF: 6, foreF: -96, armB: -40, foreB: -30, head: -4, torso: 0 }, face: { open: 0, brow: 'calm' } }]] }); }));

// ---- the Ocean stands up
plate(['vision', 0, -0.15], { place: 'night', focus: [700, 1130], zoom: 1.16, shot: 'full', move: 'push' }, night({}, (fr, t, S, sh) => { const e = S.event('sea-stirs'), c = fr.ctx, k = seg(t, e - 0.2, e + 1.2); glowDisc(fr, c, 780, 1290, 760, '#5af0d0', 0.8 * k); ocean(fr, t, S, 'stand', { up: 0.05 + 0.55 * k }); leaps(c, 640, 1420, t - sh.t0, [[-190, 0.1, 330, 150, '#e8862e'], [40, 0.3, 460, 170, '#d84a5a'], [-60, 0.55, 300, 130, '#e8c04a']]); }));
plate(['vision', 4, -0.12], { place: 'night', focus: [760, 950], zoom: 1.2, shot: 'full', angle: 'low', move: 'rise' }, night({}, (fr, t, S) => { const e = S.event('ocean-rises'), k = seg(t, e - 0.12, e + 0.75); godRays(fr, fr.ctx, 780, 900, { angle: -Math.PI / 2, spread: TAU, n: 18, len: 1200, alpha: 0.18 * k, color: '#c8fff0', t }); ocean(fr, t, S, [[e, 'stand'], [e + 0.9, 'blessHigh']], { up: 0.6 + 0.4 * k }); splash(fr.ctx, 700, 1500, t - e, 1.8); }), { kind: 'flash', dur: 0.3 });
plate(['vision', 6, -0.2], { place: 'night', focus: [540, 1060], zoom: 1.08, shot: 'wide', move: 'pull', group: true }, night({}, (fr, t, S) => { ocean(fr, t, S, [[S.word('vision', 7), 'stand'], [S.word('vision', 8), DO.welcomes]], { speak: says(S, 'vision', 7, 10) }); rama(fr, t, S, 'namaste', { x: 225, ...EMPTY }); }));

// ---- give way, or burn
plate(['demand', 0, -0.2], { place: 'night', focus: [330, 1020], zoom: 1.7, shot: 'medium', move: 'push' }, night({}, (fr, t, S) => { const e = S.event('asks-way'); rama(fr, t, S, [[S.word('demand', 2), DO.stern], [e - 0.3, DO.stern], [e, DO.points]], { speak: says(S, 'demand', 2, 6) }); }));
plate(['demand', 5, -0.1], { place: 'night', focus: [540, 1070], zoom: 1.12, shot: 'wide', move: 'pull', group: true }, night({}, (fr, t, S) => { const e = S.event('asks-way'); ocean(fr, t, S, [[e, 'stand'], [e + 0.45, DO.shrinks]]); rama(fr, t, S, [[0, DO.points]], { x: 230, speak: says(S, 'demand', 5, 6) }); }));
plate(['demand', 7, -0.2], { place: 'night', focus: [400, 1000], zoom: 1.5, shot: 'medium', angle: 'dutch', move: 'rise' }, night({}, (fr, t, S) => { const h = S.aim.archer(t).held; S.aim.draw(fr, t); if (h) { glowDisc(fr, fr.ctx, ...h.tip, 260, '#ff9a3a', 0.9 * seg(t, S.event('bow-drawn') - 0.2, S.event('bow-drawn') + 0.3)); godRays(fr, fr.ctx, ...h.tip, { angle: 0, spread: TAU, n: 10, len: 420, alpha: 0.2, color: '#ffb060', t }); } }));
plate(['demand', 10, -0.2], { place: 'burnt', focus: [540, 1190], zoom: 1.14, shot: 'wide', move: 'pull' }, burnt({}, (fr, t, S) => {
  const c = fr.ctx, e = S.event('sea-burnt'); for (let i = 0; i < 9; i++) { const x = [120, 300, 470, 640, 820, 980, 220, 560, 900][i], y = [1330, 1290, 1380, 1300, 1360, 1310, 1520, 1500, 1540][i], q = clamp((t - e + 0.35 - i * 0.05) / 0.22), s = i > 5 ? 330 : 220; if (q <= 0) continue; const d = (1 - q) * 900; at(c, x - d * 0.42, y - d, (g) => { g.rotate(1.17); arrow(g, s); }); if (q >= 1) glowDisc(fr, c, x, y, 120, '#ff8a3a', 0.6); }
  at(c, 420, 1470, (d) => { d.rotate(0.24 + 0.1 * Math.max(0, Math.sin(t * 17))); fish(d, 190, '#c89a6a', t * 0.6); }); at(c, 760, 1430, (d) => { d.scale(-1, 1); d.rotate(-0.18); fish(d, 150, '#b8846a', t * 0.5, 2); });
}), { kind: 'flash', dur: 0.25 });

// ---- I am not your enemy
plate(['hands', 0, -0.2], { place: 'night', focus: [760, 950], zoom: 1.55, shot: 'medium', move: 'sink' }, night({}, (fr, t, S) => { const e = S.event('folds-hands'); ocean(fr, t, S, [[e - 0.3, DO.shrinks], [e + 0.3, 'namaste']]); }), { kind: 'dissolve', dur: 0.25 });
plate(['hands', 4, -0.2], { place: 'night', focus: [540, 1070], zoom: 1.12, shot: 'wide', move: 'drift', group: true }, night({}, (fr, t, S) => { const e = S.event('bow-lowered'); ocean(fr, t, S, 'namaste', { speak: says(S, 'hands', 4, 7) }); rama(fr, t, S, [[e - 0.3, DO.stern], [e + 0.3, 'stand']], { x: 230 }); }));
plate(['hands', 8, -0.2], { place: 'night', focus: [540, 1080], zoom: 1.06, shot: 'wide', move: 'push' }, night({}, (fr, t, S) => {
  const e = S.event('sea-parts'); parted(fr.ctx, t, smooth(seg(t, e - 0.55, e + 0.35)));
  rama(fr, t, S, [[S.word('hands', 11), DO.points]], { x: 520, y: 1530, s: 0.7 });
}), { kind: 'dissolve', dur: 0.3 });
plate(['hands', 15, -0.25], { place: 'night', focus: [540, 1090], zoom: 1.08, shot: 'wide', move: 'panR', group: true }, night({}, (fr, t, S) => {
  ocean(fr, t, S, DO.shrinks, { x: 830, speak: says(S, 'hands', 17, 21) }); const e = S.event('every-bow'), draws = { armF: -92, foreF: 2, armB: -64, foreB: -118, head: -2, torso: -4, thighB: 12, thighF: -16 };
  for (const [i, x, y, s] of [[3, 470, 1452, 0.72], [2, 350, 1470, 0.78], [1, 220, 1494, 0.86], [0, 80, 1522, 0.94]]) { const u = seg(t, e - 0.9 + i * 0.16, e - 0.2 + i * 0.16), q = shape(fr, t, S.A, x, y, s, [[0, { j: Object.fromEntries(Object.entries(draws).map(([j, a]) => [j, a * u])), hands: { F: 'fist', B: 'fist' } }]], { hold: { F: 'bow', B: null }, seed: 50 + i }, 1, '#0c0a1a'), h = S.A.point(q, 'handF', PALM), b = S.A.point(q, 'handB', PALM); if (u > 0.8) at(fr.ctx, h[0] + 26 * s, h[1], (d) => { d.rotate(Math.atan2(h[1] - b[1], h[0] - b[0])); arrow(d, 200 * s, { mono: '#0c0a1a' }); glowDisc(fr, d, 0, 0, 50, '#ffd890', 0.7); }); }
}), { kind: 'dissolve', dur: 0.25 });

// ---- his name is Nala
const camp = (fr, t, S, lit, near = false) => {
  army(fr, t, S, near ? [['v0', 850, -94, 0.68]] : [['b1', 120, -90, 0.7], ['v3', 250, -96, 0.68], ['b2', 925, -90, 0.7], ['v0', 800, -94, 0.68]], [[0, DO.dozes]]); army(fr, t, S, [['v1', near ? 440 : 360, -40, 0.76]], [[0, DO.dozes]]);
  beam(fr, 640, G + 6, lit); one(fr, t, S.N, 640, G - 10, 0.84, { seed: 9, flip: true, keys: [[S.event('light-falls') - 0.1, { ...DO.dozes, j: { ...DO.dozes.j, head: 20, foreF: -80 }, face: { open: 0.7, lookY: 0.8 } }], [S.event('light-falls') + 0.7, { ...DO.dozes, j: { ...DO.dozes.j, torso: 0, head: -16, armF: -40, foreF: -100 }, face: { open: 1.1, brow: 'lift', lookY: -0.7 } }]] });
  if (!near) army(fr, t, S, [['b0', 210, 30, 0.8], ['v2', 900, 34, 0.8]], [[0, DO.dozes]]);
};
plate(['nala', 0, -0.25], { place: 'camp', focus: [560, 1220], zoom: 1.06, shot: 'wide', move: 'push', group: true }, night({ light: [600, 420] }, (fr, t, S) => { const e = S.event('light-falls'); at(fr.ctx, 840, 1424, (d) => { breaker(d, 230, t); d.scale(-1, 1); breaker(d, 230, t, 2); }); glowDisc(fr, fr.ctx, 840, 1160, 420, '#7af0d8', 0.6); one(fr, t, S.O, 840, 1410, 0.74, { flip: true, aloft: true, vast: true, seed: 13, keys: [[0, DO.gives]], speak: says(S, 'nala', 0, 7) }); camp(fr, t, S, seg(t, e - 0.25, e + 0.35)); }));
plate(['nala', 5, -0.1], { place: 'camp', focus: [640, 1290], zoom: 1.72, shot: 'medium', move: 'drift' }, night({ light: [600, 420] }, (fr, t, S) => camp(fr, t, S, 1, true)));
plate(['nala', 8, -0.2], { place: 'camp', focus: [600, 1080], zoom: 1.22, shot: 'full', move: 'rise' }, night({ light: [600, 420] }, (fr, t, S) => {
  const e = S.event('craftsman'), blow = Math.max(0, Math.sin((t - e) * 7 + 1.6)); vision(fr, S.Vk, [[0, { j: { armB: -50 - 90 * blow, foreB: -40, armF: -38, foreF: -60, torso: 6, head: 6 }, hands: { B: 'fist' }, face: { brow: 'calm', lookY: 0.6 } }]], t, 470, 1130, 0.8, { amt: seg(t, S.word('nala', 8) - 0.1, S.word('nala', 10)), color: '#ffc070' });
  beam(fr, 640, G + 6, 0.8); one(fr, t, S.N, 640, G - 10, 0.84, { seed: 9, flip: true, keys: [[0, { ...DO.dozes, j: { ...DO.dozes.j, torso: 0, head: -16, armF: -40, foreF: -100 }, face: { open: 1.1, brow: 'lift', lookY: -0.7 } }]] });
}));

// ---- whatever he lays on the water
const FALL = [['wood-falls', 'timber', 300, 190], ['grass-falls', 'grass', 540, 200], ['stone-falls', 'stone', 780, 210]];
const swims = (fr, t) => { const c = fr.ctx; at(c, 120 + t * 14 % 900, 1330, (d) => turtle(d, 210, t)); for (const [i, y, s, col] of [[0, 1180, 110, '#e8862e'], [1, 1250, 90, '#e8c04a'], [2, 1450, 120, '#d84a5a']]) at(c, 1000 - ((t * 60 + i * 370) % 1200), y, (d) => { d.scale(-1, 1); fish(d, s, col, t, i); }); };
/** What has been thrown in: it falls, sinks a little, and is held. hands: 0..1, how far the hands under it have come up. */
const thrown = (fr, t, S, top, depth = 250) => FALL.map(([id, kind, x, w], i) => { const q = t - S.event(id), y = q < 0 ? top - 40 + q * 1100 : top + depth * (1 - Math.exp(-q * 1.8)); if (q > -0.6) { at(fr.ctx, x, y, (d) => { d.rotate(q > 0 ? 0.3 * Math.exp(-q) * Math.sin(q * 5) : q); piece(d, kind, w, 7 + i * 5); }); splash(fr.ctx, x, top, q, 1.1); } return [x, y]; });
plate(['float', 0, -0.25], { place: 'deep', focus: [540, 840], zoom: 1.14, shot: 'full', move: 'drift' }, deep({}, (fr, t, S) => { swims(fr, t); thrown(fr, t, S, 620); }), { kind: 'dissolve', dur: 0.3 });
plate(['float', 5, -0.2], { place: 'deep', focus: [540, 1010], zoom: 1.02, shot: 'wide', move: 'pull' }, deep({}, (fr, t, S, sh) => {
  const c = fr.ctx, e = S.event('caught'), k = smooth(seg(t, sh.t0, e)), y = lerp(870, 700, k); swims(fr, t); glowDisc(fr, c, 540, 1100, 760, '#7af0d8', 0.6 * k); godRays(fr, c, 540, 700, { angle: Math.PI / 2, spread: 1.6, n: 11, len: 1300, alpha: 0.14 * k, color: '#e0fff4', t });
  const p = one(fr, t, S.O, 540, 1720, 1.42, { aloft: true, vast: true, seed: 13, keys: [[sh.t0, DO.welcomes], [e, DO.holdsUp]], speak: says(S, 'float', 8, 11) });
  const f = S.O.point(p, 'handF', PALM), b = S.O.point(p, 'handB', PALM), m = (from, h) => [lerp(from[0], h[0], k), lerp(from[1], h[1] - 6, k)];
  for (const [i, h] of [[0, b], [2, f]]) { const q = m([FALL[i][2], y], h); at(c, ...q, (d) => piece(d, FALL[i][1], FALL[i][3], 7 + i * 5)); glowDisc(fr, c, ...q, 190, '#c8fff0', 0.6 * k); } at(c, 540, lerp(870, 640, k), (d) => piece(d, 'grass', 200, 12));
  one(fr, t, S.N, 860, 634, 0.42, { aloft: true, vast: true, flip: true, seed: 9, keys: [[e, { ...DO.me, face: { lookY: 0.9, brow: 'lift' } }]] }); at(c, 860, 650, (d) => piece(d, 'slab', 260, 3));
}));

// ---- you build it
plate(['trust', 0, -0.2], { place: 'morning', focus: [540, 1100], zoom: 1.1, shot: 'wide', move: 'pull', group: true }, morning({}, (fr, t, S, sh) => { const e = S.event('called'), u = seg(t, e - 0.2, e + 1), w = Math.min(1, (1 - u) * 6); army(fr, t, S, [['b2', 950, -70], ['v3', 850, -74]], 'stand', { flip: true }); lakshmana(fr, t, S, 'stand', { x: 90 }); rama(fr, t, S, [[sh.t0 + 0.1, 'stand'], [e - 0.1, DO.beckons]], { x: 270 }); nala(fr, t, S, w > 0 && t > e - 0.2 ? [[0, step(t, 0, 1.2, 0.8 * w)]] : 'stand', { x: lerp(900, 720, u), y: G + 10 }); }), { kind: 'dip', dur: 0.4 });
plate(['trust', 5, -0.2], { place: 'morning', focus: [690, 1000], zoom: 1.75, shot: 'medium', move: 'push' }, morning({}, (fr, t, S) => { nala(fr, t, S, [[S.word('trust', 6), 'stand'], [S.word('trust', 6) + 0.4, DO.me]], { x: 700 }); }));
const hand = (fr, t, S, k, keys) => { const p = player(S.N, 640, G, M * 0.94, { flip: true, seed: 9, ...EMPTY, keys }), q = poseOf(p, t), sh = S.N.point(q, 'torso', [66, -106]), r = player(S.R, 330, G, M, { seed: 3, ...BOW, keys: [[0, { j: { armB: 10, foreB: -8, armF: -40, foreF: -30, torso: 2, head: 2 }, face: { brow: 'calm', smile: 0.3 } }]] }), a = poseOf(r, t), h = S.R.point(a, 'handF', PALM); one(fr, t, S.N, 640, G, M * 0.94, { flip: true, seed: 9, keys }); const to = [lerp(h[0], sh[0], k), lerp(h[1], sh[1], k)], held = reach(S.R, { ...a, hands: { F: 'open' } }, 'F', to); return { r, held }; };
plate(['trust', 8, -0.2], { place: 'morning', focus: [490, 1000], zoom: 1.55, shot: 'medium', move: 'drift', group: true }, morning({}, (fr, t, S) => { const e = S.event('on-shoulder'); glowDisc(fr, fr.ctx, 500, 1000, 520, '#ffd890', 0.45 * seg(t, e - 0.2, e + 0.5)); const { r, held } = hand(fr, t, S, smooth(seg(t, e - 0.45, e + 0.05)), [[e - 0.2, { ...DO.me, j: { ...DO.me.j, head: 2 } }], [e + 0.5, 'stand']]); one(fr, t, S.R, r.x, r.ground, r.scale, { seed: 3, ...BOW, keys: [[0, held]] }); }));
plate(['trust', 11, -0.2], { place: 'morning', focus: [540, 1080], zoom: 1.24, shot: 'full', move: 'rise', group: true }, morning({}, (fr, t, S) => { const e = S.event('takes-mallet'); army(fr, t, S, [['v3', 885, -60]], [[0, DO.boasts]], { flip: true }); rama(fr, t, S, [[0, { ...DO.welcomes, hands: undefined }]], { x: 260 }); nala(fr, t, S, [[e - 0.4, 'namaste'], [e + 0.1, { j: { armB: 12, foreB: -14, armF: -150, foreF: -14, torso: -4, head: -8 }, hands: { F: 'fist' }, face: { brow: 'stern' } }]], { x: 680, hold: { F: t > e - 0.15 ? 'hammer' : null, B: null } }); }));

// ---- and it was built
const load = (fr, t, rig, x, y, s, kind, seed, o = {}) => { const p = one(fr, t, rig, x, y, s, { seed, keys: [[0, { ...step(t, seed * 0.17), j: { ...step(t, seed * 0.17).j, armB: 192, foreB: 26, armF: -192, foreF: -26 }, hands: { F: 'cup', B: 'cup' }, face: { brow: 'stern' } }]], ...o }), a = rig.point(p, 'handF', PALM), b = rig.point(p, 'handB', PALM); at(fr.ctx, (a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 4, (d) => piece(d, kind, 170 * s, seed)); };
plate(['bridge', 0, -0.2], { place: 'works', focus: [540, 1130], zoom: 1.08, shot: 'wide', move: 'panR' }, water({ near: 1500 }, (fr, t, S, sh) => {
  const c = fr.ctx, k = clamp(0.36 + (t - sh.t0) * 0.24), edge = -260 + 1680 * k; setuSide(c, SPAN, k, { drop: 900 }); const y = DECK + 8, q = (t - sh.t0) * 90;
  load(fr, t, S.V[3], 130 + q * 0.5, y, 0.62, 'stone', 5); load(fr, t, S.K[0], 270 + q * 0.5, y, 0.64, 'timber', 3); one(fr, t, S.N, Math.min(edge - 330, 700), y, 0.66, { seed: 9, hold: { F: 'hammer', B: null }, keys: [[0, { j: { armB: 14, foreB: -20, armF: -96, foreF: -10, torso: 2, head: 0 }, hands: { F: 'fist' }, face: { brow: 'stern', mouth: 0.6 } }]] });
  for (let i = 0; i < 4; i++) splash(c, edge + 20 + i * 40, 1500, ((t * 1.5 + i * 0.37) % 1.4), 0.8);
}), { kind: 'dissolve', dur: 0.3 });
plate(['bridge', 4, -0.2], { place: 'bridge', focus: [540, 1160], zoom: 1.04, shot: 'establish', move: 'rise' }, away((t, S, sh) => ({ k: 0.42 + 0.5 * smooth(clamp((t - sh.t0) / 1.6)) }), (fr, t, S) => { for (const [u, k, i, kind] of [[0.36, 'V', 2, 'stone'], [0.24, 'K', 1, 'timber'], [0.15, 'V', 0, 'stone']]) { const p = setuAt(WAY, u); load(fr, t, S[k][i], p.x + (i - 1) * 90 * p.s, p.y, p.s * 0.95, kind, i + 4, { aloft: true, vast: true }); } }));
plate(['bridge', 7, -0.2], { place: 'far', focus: [540, 980], zoom: 1.1, shot: 'wide', move: 'pull' }, far({ at: [690, 860], s: 0.5 }, (fr, t, S, sh) => { const c = fr.ctx, e = S.event('reaches'), k = clamp((t - sh.t0) / (e - sh.t0)), n = 150; for (let i = Math.floor(n * k); i >= 0; i--) { const u = i / n, s = lerp(1, 0.16, u ** 0.7), x = lerp(-120, 600, u ** 0.8) + Math.sin(u * 5) * 60 * (1 - u), y = lerp(1560, 884, u ** 0.62); at(c, x, y, (d) => piece(d, i % 9 === 4 ? 'timber' : 'slab', 210 * s, i + 3)); } if (k >= 1) glowDisc(fr, c, 600, 880, 200, '#ffe6a0', 0.8 * seg(t, e, e + 0.4)); }), { kind: 'dissolve', dur: 0.3 });
const cross = (fr, t, S, q) => { const y = DECK + 8, s = 0.72, w = (p) => [[0, step(t, p)]]; [['b1', 0], ['v3', 125], ['b0', 250], ['v0', 370]].forEach(([k, x], i) => one(fr, t, k[0] === 'v' ? S.V[+k[1]] : S.K[+k[1]], x + q, y, s * 0.95, { seed: 60 + i, keys: w(i * 0.27) })); one(fr, t, S.N, 490 + q, y, s * 0.96, { seed: 9, keys: w(0.1) }); one(fr, t, S.L, 625 + q, y, s, { seed: 5, keys: w(0.6) }); one(fr, t, S.R, 765 + q, y, s * 1.03, { seed: 3, ...BOW, keys: w(0.2) }); };
plate(['bridge', 10, -0.2], { place: 'works', focus: [540, 1110], zoom: 1.12, shot: 'wide', move: 'panR', group: true }, water({ near: 1500 }, (fr, t, S, sh) => { setuSide(fr.ctx, SPAN, 1); cross(fr, t, S, 95 + (t - sh.t0) * 45); }));

// ---- the name it carries
plate(['name', 0, -0.2], { place: 'dark', focus: [540, 900], zoom: 1.14, shot: 'full', move: 'push' }, book('महाभारत', 'book-again'), { kind: 'dip', dur: 0.4 });
plate(['name', 3, -0.2], { place: 'bridge', focus: [560, 1130], zoom: 1.06, shot: 'wide', move: 'pull' }, away({}, (fr, t, S) => { const p = setuAt(WAY, 0.12); one(fr, t, S.R, p.x - 190, p.y + 60, 0.8, { ...BOW, seed: 3, keys: [[0, DO.looksOut]] }); builder(fr, t, S, 1, 0.8); }), { kind: 'dissolve', dur: 0.35 });
plate(['name', 8, -0.2], { place: 'bridge', focus: [600, 1000], zoom: 2.1, shot: 'close', move: 'drift' }, away({}, (fr, t, S) => builder(fr, t, S, 1)));
plate(['name', 14, -0.15], { place: 'bridge', focus: [580, 1170], zoom: 1.28, shot: 'full', move: 'rise' }, away({}, (fr, t, S) => { const e = S.event('it-is-nala'), k = seg(t, e - 0.2, e + 0.25); godRays(fr, fr.ctx, 600, 1050, { angle: 0, spread: TAU, n: 18, len: 1200, alpha: 0.12 * k, t }); builder(fr, t, S, 1 - k); }), { kind: 'cut', dur: 0 });

// ---- today
/** A name over the bright water, on a soft dark ground of its own so that it can be read. */
const label = (fr, text, x, y, size, k = 1) => { if (k <= 0) return; const c = fr.ctx, w = text.length * size * 0.42; at(c, x, y - size * 0.3, (d) => { d.scale(1, 0.42); const g = d.createRadialGradient(0, 0, 0, 0, 0, w); g.addColorStop(0, rgba('#04222e', 0.85 * k)); g.addColorStop(0.6, rgba('#04222e', 0.6 * k)); g.addColorStop(1, rgba('#04222e', 0)); d.fillStyle = g; d.fillRect(-w, -w, w * 2, w * 2); }); glowText(fr, c, text, x, y, size, { alpha: k, color: '#ffe6a8' }); };
plate(['truly', 0, -0.2], { place: 'strait', focus: [540, 960], zoom: 1.02, shot: 'establish', move: 'push' }, strait({ lit: 0 }, (fr, t, S) => { const tag = (w, text, x, y) => { const k = seg(t, S.word('truly', w) - 0.1, S.word('truly', w) + 0.25); label(fr, text, x, y, 84, k); }; tag(3, 'रामेश्वरम', 260, 1110); tag(5, 'श्रीलंका', 770, 400); }), { kind: 'dip', dur: 0.4 });
plate(['truly', 8, -0.2], { place: 'strait', focus: [470, 980], zoom: 1.9, shot: 'medium', move: 'panR' }, strait((t, S, sh) => ({ lit: clamp((t - sh.t0) / (S.event('shoals-lit') - sh.t0)) }), () => {}), { kind: 'dissolve', dur: 0.3 });
const names = (fr, t, S, both) => { vision(fr, S.R, 'stand', t, both ? 290 : 540, 1290, 0.86, { amt: seg(t, S.event('ram-setu') - 0.3, S.event('ram-setu') + 0.2), color: '#ffe0a0' }); if (both) vision(fr, S.N, [[0, DO.proud]], t, 770, 1290, 0.84, { amt: seg(t, S.event('nal-setu') - 0.4, S.event('nal-setu') + 0.1), flip: true, color: '#a8f0e0' }); };
plate(['truly', 16, -0.2], { place: 'strait', focus: [540, 960], zoom: 1.18, shot: 'full', move: 'drift' }, strait({}, (fr, t, S) => { names(fr, t, S, false); const k = seg(t, S.event('ram-setu') - 0.1, S.event('ram-setu') + 0.25); label(fr, 'राम सेतु', 540, 560, 124, k); }), { kind: 'dissolve', dur: 0.3 });
plate(['truly', 22, -0.2], { place: 'strait', focus: [540, 960], zoom: 1.08, shot: 'wide', move: 'pull', group: true }, strait({}, (fr, t, S) => { names(fr, t, S, true); label(fr, 'राम सेतु', 290, 600, 96); const k = seg(t, S.event('nal-setu') - 0.1, S.event('nal-setu') + 0.25); label(fr, 'नल सेतु', 770, 600, 96, k); }));

// ---- hands that know their work
plate(['moral', 0, -0.2], { place: 'coast', focus: [540, 1070], zoom: 1.04, shot: 'wide', move: 'push', group: true }, coast({}, (fr, t, S) => { const s = 0.62; host(fr, t, S, [0, 90, 180, 270, 360, 450, 540, 630].map((x) => [x, -110, 0.55])); army(fr, t, S, [['v1', 60, -60, s], ['b1', 190, -56, s], ['v3', 460, -60, s], ['v0', 120, 30, s], ['b2', 270, 34, s], ['v2', 400, 30, s], ['b0', 545, 34, s]], 'stand'); one(fr, t, S.N, 330, G - 50, s * 0.98, { seed: 9 }); lakshmana(fr, t, S, 'stand', { x: 700, y: G + 6, s: s * 1.03 }); rama(fr, t, S, [[0, DO.looksOut]], { x: 830, y: G + 10, s: s * 1.06 }); }), { kind: 'dissolve', dur: 0.4 });
plate(['moral', 5, -0.2], { place: 'works', focus: [560, 1090], zoom: 1.08, shot: 'full', move: 'panR', group: true }, water({ near: 1500 }, (fr, t, S, sh) => { setuSide(fr.ctx, SPAN, 1); cross(fr, t, S, 115 + (t - sh.t0) * 45); }));
plate(['moral', 8, -0.25], { place: 'works', focus: [540, 1130], zoom: 1.5, shot: 'medium', move: 'push', group: true }, water({ near: 1500 }, (fr, t, S) => { const e = S.event('stone-laid'); setuSide(fr.ctx, SPAN, 1); one(fr, t, S.R, 730, DECK + 8, 0.86, { flip: true, seed: 3, keys: [[0, { ...DO.welcomes, hands: undefined }], [e + 0.6, 'namaste']] }); if (t >= e) { at(fr.ctx, 505, DECK + 6, (d) => piece(d, 'stone', 120, 11)); glowDisc(fr, fr.ctx, 505, DECK - 30, 260, '#ffe0a0', 0.7 * (1 - 0.5 * seg(t, e, e + 0.8))); } S.lays.draw(fr, t); }));

function call(fr, t, S, sh, close) {
  frame(fr, sh, t); const c = fr.ctx; seaShore(fr, t, { hour: 'dawn', ground: 1460, light: [540, 700] }); haloRings(c, 540, 700, 210, t, { alpha: 0.5 }); glowDisc(fr, c, 540, 700, 460, '#ffd890', 0.7);
  one(fr, t, S.V[0], 200, 1490, 0.8, { keys: 'namaste', seed: 80 }); one(fr, t, S.K[0], 890, 1490, 0.8, { flip: true, keys: 'namaste', seed: 81 }); one(fr, t, S.O, 540, 1480, 0.94, { flip: true, keys: 'namaste', seed: 13, vast: true }); one(fr, t, S.R, 370, 1560, 0.92, { keys: 'namaste', seed: 3 }); one(fr, t, S.N, 710, 1560, 0.88, { flip: true, keys: 'namaste', seed: 9, face: { smile: 0.3 } });
  c.setTransform(1, 0, 0, 1, 0, 0); sideDrapes(fr, c, t, { open: 0.86 }); pelmet(c, { mono: null }); if (close > 0) curtains(fr, c, close, t, { pelmetAlpha: 1 });
}
plate(['curtain', 0, -0.12], { place: 'stage', focus: [540, 1080], zoom: 1.04, shot: 'wide', move: 'pull', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, 0), { kind: 'dip', dur: 0.45 });
plate(['curtain', 6], { place: 'stage', focus: [540, 1080], zoom: 1.08, shot: 'wide', move: 'push', amount: 0.3 }, (fr, t, S, sh) => call(fr, t, S, sh, smooth(inv(S.event('curtain-moves'), S.event('curtain-moves') + 1.7, t))));

export default film({
  seed: 20261230,
  plates,
  cast: (S) => {
    const R = rigs(), E = S.event;
    return {
      ...R,
      aim: archery({ by: player(R.R, RA, G, M, { seed: 3 }), mark: [1500, 1060], releases: [E('sea-burnt') + 3], drawn: E('bow-drawn') - 0.75 }),
      lays: offer({ by: player(R.N, 350, DECK + 8, 0.84, { seed: 9, ...EMPTY, keys: [[0, { j: { thighF: -88, shinF: 90, thighB: 18, shinB: 98, footB: -70, torso: 50, head: 2, armB: -6, foreB: -30, armF: -30, foreF: -60 }, face: { brow: 'calm', lookY: 0.8 } }]] }), at: [505, DECK - 58], what: 'stone', draw: (c, palm) => at(c, palm[0], palm[1] + 58, (d) => piece(d, 'stone', 120, 11)), start: E('stone-laid') - 0.8, lay: E('stone-laid'), end: E('stone-laid') + 0.9, both: true }),
    };
  },
});
