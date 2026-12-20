// Yaksha Prashna in the puppet-theatre style: an experiment on the existing episode's soundtrack.
// Every time here comes from episodes/yaksha-prashna/05_timeline.yaml (its cues, events and lines).
import { W, H } from '../core/frame.mjs';
import { Lake, GROUND, shoreX } from '../sets/lake.mjs';
import { Forest, FGROUND } from '../sets/forest.mjs';
import { cloth, silhouette, frameScreen } from '../sets/shadowplay.mjs';
import { humanoid } from '../rig/humanoid.mjs';
import { POSES, walk, run, blendPose, addJ } from '../rig/poses.mjs';
import { crane, deer, gallop } from '../cast/animals.mjs';
import * as CAST from '../cast/pandavas.mjs';
import { drawFigure, perform, travel } from '../stage/actor.mjs';
import { view, aim } from '../stage/camera.mjs';
import { hang, moon, star, cloud, motes, glowDisc, gradient } from '../props/sky.mjs';
import { diya, lantern, flame, pool } from '../props/lamps.mjs';
import { lotusFlower, lotusPad, reeds } from '../props/flora.mjs';
import { drawCaption } from '../text/captions.mjs';
import { INK, paint, curve, dots, poly } from '../rig/paint.mjs';
import { track, span, envelope, inv, clamp, smooth, ease, mix, prng, drift, rgba, tint, TAU, lerp } from '../core/math.mjs';

const BS = 0.66; // the brothers' cut size on the lake set
const ROW = { nakula: 1735, sahadeva: 1655, arjuna: 1575, bhima: 1500 };
const KNEELX = (g) => shoreX(g) - 128;
// where each lies after he falls: thrown back from the water, one beyond the other
const BACK = { nakula: 150, sahadeva: 280, arjuna: 410, bhima: 540 };
const LIEX = (n) => KNEELX(ROW[n]) - BACK[n];

// ------------------------------------------------------------------ performances
// Each brother is a function of film time: where he is, how he stands, whether he is drawn.

function walker(rig, t, keys, { scale = BS, seed = 1, base = 'stand', ground, stride = 1, limp = 0, flip = false, life = 1 } = {}) {
  const tr = travel(t, keys, 150 * scale / BS * stride);
  const still = typeof base === 'object' && base.j ? base : perform([[0, base]], t, { seed, life });
  const w = walk(tr.phase, { stride, limp });
  const m = smooth(tr.moving);
  const j = mix(still.j, addJ(w.j, { torso: still.j.torso * 0.3 }), m);
  let p = { j, hands: still.hands, root: { x: tr.x, y: 0, scale, flip } };
  p = rig.plant(p, ground);
  p.root.y += w.bob * m * scale;
  return p;
}

/** A brother who walks to the shore, kneels, drinks and falls; then lies still until he rises. */
function brother(S, name, t, plan) {
  const rig = S.rig[name];
  const g = ROW[name];
  const kx = KNEELX(g);
  const seed = name.length * 7;
  const { enter, arrive, kneel, drink, fall, rise, from = -260, extra } = plan;
  if (t < enter) return null;
  if (t < kneel) {
    const base = extra && t >= extra.t0 && t < extra.t1 ? extra.pose(t) : 'stand';
    return { rig, ground: g, pose: walker(rig, t, [[enter, from], [arrive, kx]], { seed, ground: g, base, stride: name === 'bhima' ? 0.85 : 1 }) };
  }
  let keys;
  if (rise == null || t < rise) {
    keys = [[kneel, 'stand'], [kneel + 0.45, 'kneel'], [drink - 0.35, 'kneel'], [drink, 'kneelDrink'], [fall - 0.15, 'kneelDrink'], [fall + 0.55, 'lie', 'out']];
  } else {
    keys = [[rise, 'lie'], [rise + 0.5, 'kneel', 'out'], [rise + 1.1, 'stand', 'back']];
  }
  const lifeAmt = t > fall + 0.6 && (rise == null || t < rise) ? 0.05 : 1;
  let p = perform(keys, t, { seed, life: lifeAmt });
  const back = span(t, fall - 0.05, fall + 0.55, ease.out) * BACK[name];
  p.root = { ...p.root, x: kx - back, y: 0, scale: BS };
  p = rig.plant(p, g);
  return { rig, ground: g, pose: p };
}

function arjunaShoot(t) {
  const k = span(t, 37.2, 37.5, ease.out);
  return blendPose('stand', { ...POSES.shootUp, hold: { F: 'bow' } }, k);
}

function bodies(S, t) {
  const out = [];
  const add = (x) => x && out.push(x);
  add(brother(S, 'nakula', t, { enter: 22.4, arrive: 26.6, kneel: 27.0, drink: 29.8, fall: 31.2, rise: 129.6, from: 120 }));
  add(brother(S, 'sahadeva', t, { enter: 33.0, arrive: 35.0, kneel: 35.1, drink: 35.6, fall: 36.3, rise: 130.0, from: 380 }));
  add(brother(S, 'arjuna', t, { enter: 33.2, arrive: 37.1, kneel: 38.85, drink: 39.3, fall: 39.8, rise: 130.4, from: 120,
    extra: { t0: 37.1, t1: 38.85, pose: arjunaShoot } }));
  add(brother(S, 'bhima', t, { enter: 33.2, arrive: 41.9, kneel: 42.0, drink: 42.6, fall: 43.0, rise: 130.8, from: -320 }));
  if (out.length) {
    const ar = out.find((b) => b.rig === S.rig.arjuna);
    if (ar && t >= 37.1 && t < 38.85) ar.pose.hold = { F: 'bow' };
  }
  return out;
}

function yudhi(S, t) {
  const rig = S.rig.yudhishthira;
  const seed = 11;
  // grief: he comes to the bank and kneels among his brothers
  if (t < 52.0) {
    const g = 1700;
    if (t < 47.0) return { rig, ground: g, pose: walker(rig, t, [[43.2, -300], [46.4, 470]], { seed, ground: g }) };
    let p = perform([[47.0, 'stand'], [47.6, 'kneelGrief', 'out'], [51.0, 'kneelGrief'], [51.6, 'stand']], t, { seed, life: 0.6 });
    p.root = { x: 470, y: 0, scale: BS };
    return { rig, ground: g, pose: rig.plant(p, g) };
  }
  // to the water, the crane, the giant, the questions: he stands at the shore
  if (t < 95.8) {
    const g = 1610, x = KNEELX(g) - 30;
    let base = 'stand';
    if (t >= 59.6) base = perform([[59.6, 'stand'], [60.2, 'lookUp', 'back'], [65.2, 'lookUp'], [65.8, 'namaste', 'back'], [69.6, 'namaste'], [70.2, 'lookUp'], [74.2, 'lookUp'], [74.7, 'bless'], [79.6, 'bless'], [80.1, 'lookUp'], [81.4, 'lookUp'], [81.8, 'bless'], [86.9, 'bless'], [87.4, 'namaste'], [95, 'namaste']], t, { seed });
    return { rig, ground: g, pose: walker(rig, t, [[52.0, 470], [55.4, x]], { seed, ground: g, base }) };
  }
  // the choice: he goes to Nakula and lays his hand on his chest
  const gN = ROW.nakula + 30, xN = LIEX('nakula') - 230;
  if (t < 99.4) return { rig, ground: gN, pose: walker(rig, t, [[95.8, KNEELX(1610) - 30], [99.3, xN]], { seed, ground: gN, flip: false }) };
  if (t < 119.8) {
    let p = perform([[99.4, 'stand'], [99.9, 'kneel', 'out'], [100.6, 'kneel'], [101.0, 'kneelTouch', 'back'], [109.6, 'kneelTouch'], [110.2, { j: { ...POSES.kneel.j, head: -20, armF: -40, foreF: -60 } }]], t, { seed });
    p.root = { x: xN, y: 0, scale: BS };
    return { rig, ground: gN, pose: rig.plant(p, gN) };
  }
  // he stands, speaks of kindness; the brothers rise; he bows to his father
  let p = perform([[119.8, 'kneel'], [120.5, 'stand', 'back'], [120.9, 'namaste'], [126, 'namaste'], [126.6, 'lookUp'], [138.0, 'lookUp'], [140.4, 'bow', 'back'], [146, 'bow'], [146.8, 'namaste'], [160, 'namaste']], t, { seed });
  p.root = { x: xN, y: 0, scale: BS };
  return { rig, ground: gN, pose: rig.plant(p, gN) };
}

// the brothers at the end, risen, then bowing
function risenRow(S, t) {
  const out = [];
  const order = ['bhima', 'arjuna', 'sahadeva', 'nakula'];
  order.forEach((name, i) => {
    const g = ROW[name];
    const rig = S.rig[name];
    const bowAt = 140.4 + i * 0.18;
    let p = perform([[0, 'stand'], [bowAt, 'stand'], [bowAt + 0.6, 'bow', 'back'], [146 + i * 0.1, 'bow'], [146.8 + i * 0.1, 'namaste']], t, { seed: 31 + i });
    p.root = { x: LIEX(name), y: 0, scale: BS };
    out.push({ rig, ground: g, pose: rig.plant(p, g) });
  });
  return out;
}

// ------------------------------------------------------------------ the giant and the god

function yakshaPose(S, t) {
  let keys = [[0, 'stand'], [62, 'stand'], [63.2, { j: { ...POSES.stand.j, armF: -60, foreF: -40, armB: 30, foreB: -30, head: 12 } }], [69, { j: { ...POSES.stand.j, armF: -60, foreF: -40, armB: 30, foreB: -30, head: 12 } }],
    [70.4, 'point'], [74.1, 'point'], [74.6, 'stand'], [80.0, 'stand'], [80.4, 'point'], [81.4, 'point'], [81.8, 'stand'], [83.6, 'stand'], [84.0, 'bless'], [87.0, 'bless'], [87.4, 'stand'],
    [95.2, 'stand'], [95.6, 'point'], [100.2, 'point'], [100.8, 'stand'],
    [104.0, 'stand'], [104.6, { j: { ...POSES.point.j, torso: 18, head: 16 } }], [109.5, { j: { ...POSES.point.j, torso: 18, head: 16 } }], [110.2, { j: { ...POSES.stand.j, torso: 10, head: 10 } }],
    [126.0, { j: { ...POSES.stand.j, torso: 10, head: 10 } }], [126.4, 'blessHigh', 'back'], [133, 'blessHigh'], [134, 'stand']];
  return perform(keys, t, { seed: 77, life: 1.3 });
}

/** Where the giant stands: on the far bank, then (from his first step) in the lake. */
function yakshaPlace(t) {
  const k = span(t, 96.2, 98.6, ease.inOut);
  return { depth: lerp(0.75, 0.93, k), x: lerp(1130, 1210, k), ground: lerp(1052, 1520, k), scale: lerp(2.15, 1.5, k), inLake: k > 0 };
}

function drawYaksha(fr, S, t, cam, { rise = 1 } = {}) {
  const pl = yakshaPlace(t);
  const { ctx } = fr;
  view(ctx, cam, pl.depth);
  const rig = S.yaksha;
  let p = yakshaPose(S, t);
  p.root = { x: pl.x, y: 0, scale: pl.scale, flip: true };
  p = rig.plant(p, pl.ground);
  p.root.y += (1 - rise) * 1300;
  const top = rig.point(p, 'head', [0, -60]);
  // the fire behind him: a ring of flame petals and sparks rising
  const fire = smooth(clamp(rise * 1.4)) * (1 - span(t, 137.4, 138.2));
  if (fire > 0) {
    const cx = top[0] + 10, cy = top[1] + 150 * pl.scale;
    ctx.save();
    ctx.globalAlpha = fire;
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU + t * 0.15;
      const r0 = 190 * pl.scale, fl = 1 + drift(k + 5, t, 2) * 0.25;
      ctx.save(); ctx.translate(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.rotate(a + Math.PI / 2);
      flame(ctx, 58 * pl.scale * fl, t, k, {}, ['#b8261c', '#f0642a', '#ffc85a']);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(cx, cy, 186 * pl.scale, 0, TAU); ctx.strokeStyle = '#e7b53c'; ctx.lineWidth = 10; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    fr.emissive((c) => {
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, 300 * pl.scale);
      g.addColorStop(0, `rgba(255,140,50,${0.4 * fire})`); g.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 300 * pl.scale, 0, TAU); c.fill();
    });
    const r = prng(9);
    for (let i = 0; i < 26; i++) {
      const ph = r(), sp = 120 + r() * 160;
      const age = ((t * 0.5 + ph) % 1);
      const x = cx + (r() - 0.5) * 420 * pl.scale + drift(i, t, 1) * 30;
      const y = cy + 200 * pl.scale - age * sp * 6;
      fr.emissive((c) => { c.globalAlpha = fire * (1 - age); c.fillStyle = '#ffb060'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); });
      ctx.save(); ctx.globalAlpha = fire * (1 - age); ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill(); ctx.restore();
    }
  }
  const gone = span(t, 137.6, 138.4);
  if (gone >= 1) return;
  ctx.save();
  if (pl.inLake) {
    ctx.beginPath(); ctx.rect(-4000, -4000, 9000, pl.ground - 40 * pl.scale + 4000); ctx.clip();
  }
  ctx.globalAlpha = 1 - gone;
  drawFigure(fr, rig, p, { halo: 0.35, haloColor: '#ff9a4a', haloRadius: 30, shadow: 0 });
  ctx.restore();
  if (pl.inLake) {
    const wl = pl.ground - 40 * pl.scale;
    for (const xx of [rig.point(p, 'footF')[0], rig.point(p, 'footB')[0]]) {
      ctx.beginPath(); ctx.ellipse(xx, wl, 60 + drift(3, t, 1) * 6, 12, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(220,240,230,0.6)'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
}

function drawDharma(fr, S, t, cam) {
  const show = span(t, 137.6, 138.6);
  if (show <= 0) return;
  const { ctx } = fr;
  const depth = 0.93, x = 1220, ground = 1530, sc = 1.35;
  view(ctx, cam, depth);
  const rig = S.dharma;
  let p = perform([[0, 'onLeg'], [142.6, 'onLeg'], [143.2, { ...POSES.onLeg, j: { ...POSES.onLeg.j, armF: -118, foreF: -22 } }], [160, { ...POSES.onLeg, j: { ...POSES.onLeg.j, armF: -118, foreF: -22 } }]], t, { seed: 91, life: 0.8 });
  p.root = { x, y: 0, scale: sc, flip: true };
  p = rig.plant(p, ground);
  p.root.y += drift(4, t, 0.3) * 6;
  const hd = rig.point(p, 'head', [0, -40]);
  // rays and the great halo
  const k = show;
  ctx.save();
  ctx.globalAlpha = k;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + t * 0.05;
    ctx.save(); ctx.translate(hd[0], hd[1]); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(0, -900); ctx.lineTo(10, 0); ctx.closePath();
    ctx.fillStyle = 'rgba(255,236,170,0.08)'; ctx.fill();
    ctx.restore();
  }
  for (const [r, w, c] of [[170, 12, '#f3cf62'], [200, 4, '#fff0c0']]) {
    ctx.beginPath(); ctx.arc(hd[0], hd[1] + 20, r * sc / 1.5, 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke();
  }
  dots(ctx, Array.from({ length: 61 }, (_, i) => [hd[0] + Math.cos(i / 60 * TAU) * 185, hd[1] + 20 + Math.sin(i / 60 * TAU) * 185]), 24, 4, '#fff3cf', {});
  ctx.restore();
  fr.emissive((c) => {
    const g = c.createRadialGradient(hd[0], hd[1], 0, hd[0], hd[1], 520);
    g.addColorStop(0, `rgba(255,240,200,${0.55 * k})`); g.addColorStop(0.4, `rgba(255,220,140,${0.22 * k})`); g.addColorStop(1, 'rgba(255,220,140,0)');
    c.fillStyle = g; c.beginPath(); c.arc(hd[0], hd[1], 520, 0, TAU); c.fill();
  });
  // a lotus under his foot
  ctx.save(); ctx.globalAlpha = k; ctx.translate(x, ground - 40); ctx.scale(2.2, 2.2); lotusPad(ctx, 60, {}); ctx.translate(0, -6); lotusFlower(ctx, 40, 1, {}); ctx.restore();
  ctx.save();
  ctx.globalAlpha = k;
  ctx.beginPath(); ctx.rect(-4000, -4000, 9000, ground - 40 + 4000); ctx.clip();
  drawFigure(fr, rig, p, { halo: 0.5, haloColor: '#fff0c0', haloRadius: 36, shadow: 0 });
  ctx.restore();
  // gold motes
  const r = prng(17);
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU, d = 60 + r() * 420, sp = 0.1 + r() * 0.3;
    const ang = a + t * sp;
    const px = hd[0] + Math.cos(ang) * d, py = hd[1] + 200 + Math.sin(ang) * d * 0.6 - ((t * 30 + r() * 400) % 400);
    fr.emissive((c) => { c.globalAlpha = k * 0.9; c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(px, py, 5, 0, TAU); c.fill(); });
  }
}

// ------------------------------------------------------------------ drawing the bank

function mid(fr, S, t, cam, { only = null, crane: showCrane = true, extra = [] } = {}) {
  const items = [];
  for (const b of bodies(S, t)) items.push(b);
  if (t >= 126.0 && t < 160) {
    // after they rise, the four stand in a row
    if (t >= 131.9) {
      items.length = 0;
      for (const b of risenRow(S, t)) items.push(b);
    }
  }
  const y = yudhi(S, t);
  if (y && t >= 43.2) items.push(y);
  for (const e of extra) items.push(e);
  items.sort((a, b) => a.ground - b.ground);
  for (const it of items) {
    if (only && !only.includes(it.rig)) continue;
    const glow = it.glow ?? 0;
    drawFigure(fr, it.rig, it.pose, { ground: it.ground, halo: 0.42 + glow, haloColor: glow > 0 ? '#ffe08a' : '#ffcf7a' });
  }
  if (showCrane) drawCrane(fr, S, t);
}

function drawCrane(fr, S, t) {
  if (t > 58.6 && t < 160) return;
  const rig = S.crane;
  let p = { j: { ...rig.rest.j }, root: { x: 1340, y: 0, scale: 0.8, flip: true } };
  // it dips to fish now and then, and its beak moves with its words
  const dip = envelope((t % 9), 3, 5.2, 0.6, 0.8);
  p.j.neck1 += dip * 30; p.j.neck2 -= dip * 40; p.j.head += dip * 20;
  const words = S.beakWords;
  let open = 0;
  for (const [, a, b] of words) open = Math.max(open, envelope(t, a, b, 0.06, 0.1));
  p.j.beakU = -12 * open; p.j.beakL = 14 * open;
  p.j.head += drift(5, t, 0.4) * 6;
  p = rig.plant(p, 1790);
  const { ctx } = fr;
  ctx.save();
  ctx.beginPath(); ctx.rect(-4000, -4000, 9000, 1770 + 4000); ctx.clip();
  drawFigure(fr, rig, p, { halo: 0.3, shadow: 0 });
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(1340, 1772, 54, 10, 0, 0, TAU); ctx.strokeStyle = 'rgba(220,240,230,0.55)'; ctx.lineWidth = 3; ctx.stroke();
}

// ------------------------------------------------------------------ hanging words (the questions)

const LANTERNS = [
  { x: 180, y: 640, len: 560, t0: 70.6, word: 'धरती', next: 'माता', swap: 76.0, out: 83.0 },
  { x: 900, y: 600, len: 520, t0: 72.6, word: 'आकाश', next: 'पिता', swap: 78.2, out: 83.0 },
  { x: 180, y: 1080, len: 980, t0: 80.3, word: 'हवा', next: 'मन', swap: 81.75, out: 83.0 },
];

function drawLanterns(fr, t) {
  const { ctx } = fr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const L of LANTERNS) {
    if (t < L.t0 || t > L.out + 0.8) continue;
    const drop = ease.settle(clamp((t - L.t0) / 1.2));
    const lift = span(t, L.out, L.out + 0.8, ease.in);
    const y = L.y - (1 - drop) * 900 - lift * 1100;
    const swap = span(t, L.swap, L.swap + 0.35);
    hang(ctx, L.x, y, L.len, t, L.x, (c) => lantern(fr, c, 190, t, L.x, { glow: 0.35 + 0.65 * swap, word: L.word, next: L.next, swap }), { swing: 3 });
  }
}

// ------------------------------------------------------------------ the lamps of the wonder

function wonderSet(fr, S, t, cam) {
  const { ctx } = fr;
  view(ctx, cam, 0.1);
  ctx.fillStyle = gradient(ctx, 0, -200, 0, 1900, [[0, '#0b0f1c'], [0.6, '#1a2234'], [1, '#2a2418']]);
  ctx.fillRect(-1000, -1000, 3200, 4000);
  view(ctx, cam, 0.25);
  hang(ctx, 760, 420, 700, t, 3, (c) => moon(c, 70, {}), { swing: 1.2 });
  glowDisc(fr, ctx, 760, 420, 220, '#f6e8c0', 0.5);
  for (const [x, y, l] of [[180, 300, 400], [420, 180, 260], [980, 260, 330], [100, 640, 620], [1000, 700, 680]]) hang(ctx, x, y, l, t, x, (c) => star(c, 13, {}), { swing: 2 });
  view(ctx, cam, 1);
  ctx.fillStyle = gradient(ctx, 0, 1100, 0, 2100, [[0, '#2a2316'], [1, '#0c0905']]);
  ctx.fillRect(-1200, 1100, 3600, 1400);
  ctx.beginPath(); ctx.moveTo(-1200, 1100); ctx.lineTo(2400, 1100); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  // rows of lamps going away; a grid of them, each with its time to go out
  const answerA = 87.4, answerB = 90.6;
  for (const L of S.lampField) {
    const out = L.dies && t > answerA + L.when * (answerB - answerA) ? smooth(clamp((t - (answerA + L.when * (answerB - answerA))) / 0.35)) : 0;
    const flare = L.dies ? 0 : span(t, 90.8, 92.4) * 0.6;
    diya(fr, ctx, L.x, L.y, L.s, t, L.seed, { lit: Math.max(0, 1 - out) * (0.7 + flare) });
    if (out > 0 && out < 1.5) {
      const age = t - (answerA + L.when * (answerB - answerA));
      if (age < 2.2) {
        ctx.save(); ctx.globalAlpha = (1 - age / 2.2) * 0.5; ctx.strokeStyle = '#c8c0b0'; ctx.lineWidth = L.s * 0.12;
        ctx.beginPath(); const sx = L.x + L.s, sy = L.y - L.s * 0.4;
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(sx + 10, sy - age * 40, sx - 14, sy - age * 80, sx + drift(L.seed, t, 1) * 12, sy - age * 120);
        ctx.stroke(); ctx.restore();
      }
    }
  }
  // the eldest, at the front among the lamps, hands joined
  const rig = S.rig.yudhishthira;
  let p = perform([[83.2, 'namaste'], [90.4, 'namaste'], [91.0, { j: { ...POSES.namaste.j, head: 14, torso: 8 } }], [95, { j: { ...POSES.namaste.j, head: 14, torso: 8 } }]], t, { seed: 11, life: 0.7 });
  p.root = { x: 250, y: 0, scale: 1.15 };
  p = rig.plant(p, 1960);
  drawFigure(fr, rig, p, { ground: 1960, halo: 0.45 });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  motes(ctx, fr, t, 61, { n: 26 });
}

function buildLampField() {
  const r = prng(404);
  const out = [];
  for (let row = 0; row < 7; row++) {
    const y = 1160 + row * row * 26 + row * 40;
    const s = 22 + row * 9;
    const n = 9 - Math.floor(row / 2);
    const gap = 1400 / n;
    for (let i = 0; i < n; i++) {
      const x = -180 + i * gap + (row % 2) * gap * 0.5 + (r() - 0.5) * 20;
      out.push({ x, y, s, seed: row * 31 + i, dies: r() < 0.62, when: r() });
    }
  }
  return out;
}

// ------------------------------------------------------------------ the title board

function titleBoard(fr, t) {
  if (t < 5.6 || t > 9) return;
  const { ctx } = fr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const drop = ease.settle(clamp((t - 5.7) / 1.4));
  const y = 560 - (1 - drop) * 900;
  const w = 640, h = 230;
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.rotate(drift(3, t, 0.5) * 0.02);
  ctx.strokeStyle = 'rgba(24,16,10,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-w * 0.35, -h / 2); ctx.lineTo(-w * 0.3, -y - 50); ctx.moveTo(w * 0.35, -h / 2); ctx.lineTo(w * 0.3, -y - 50); ctx.stroke();
  // the board
  curve(ctx, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 + 20, 0], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2 - 20, 0]], true, 0.2);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#7a4a26'); g.addColorStop(1, '#4a2a14');
  paint(ctx, '#6a3e20', {}, { grad: g, width: 4 });
  ctx.strokeStyle = '#e2b13a'; ctx.lineWidth = 5;
  ctx.strokeRect(-w / 2 + 22, -h / 2 + 18, w - 44, h - 36);
  dots(ctx, [[-w / 2 + 40, -h / 2 + 34], [w / 2 - 40, -h / 2 + 34]], 22, 3.5, '#f3d27a', {});
  dots(ctx, [[-w / 2 + 40, h / 2 - 34], [w / 2 - 40, h / 2 - 34]], 22, 3.5, '#f3d27a', {});
  ctx.font = '112px "Rozha One"';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 8; ctx.strokeStyle = '#2a1408'; ctx.strokeText('यक्ष प्रश्न', 0, 8);
  ctx.fillStyle = '#f2c95a'; ctx.fillText('यक्ष प्रश्न', 0, 8);
  ctx.restore();
  fr.emissive((c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(255,200,110,0.35)'; c.fillRect(W / 2 - 280, y - 70, 560, 140); });
}

// ------------------------------------------------------------------ shots

const CT = (keys) => track(keys.map(([t, x, y, z, e]) => [t, [x, y, z], e]));
const camAt = (f, t) => { const [x, y, zoom] = f(t); return { x, y, zoom }; };

function lakeShot(fr, t, S, cam, mood = {}, opts = {}) {
  const ripples = [{ t: 30.3, x: shoreX(ROW.nakula) + 10, y: ROW.nakula + 20 }, { t: 35.6, x: shoreX(ROW.sahadeva) + 10, y: ROW.sahadeva + 20 }, { t: 39.3, x: shoreX(ROW.arjuna) + 10, y: ROW.arjuna + 20 }, { t: 42.6, x: shoreX(ROW.bhima) + 10, y: ROW.bhima + 20 }];
  S.lake.draw(fr, t, cam, mood, {
    ripples,
    glintX: opts.glintX ?? 900,
    behindBank: opts.giantRise != null ? () => drawYaksha(fr, S, t, cam, { rise: opts.giantRise }) : null,
    inWater: (opts.yaksha ? () => drawYaksha(fr, S, t, cam) : null) || (opts.dharma ? () => drawDharma(fr, S, t, cam) : null),
    mid: () => { if (opts.mid !== false) mid(fr, S, t, cam, opts.midOpts || {}); if (opts.after) opts.after(fr); },
    lightPool: opts.lightPool,
  });
}

const shots = [];

// 0: the still lake at dusk and the crane; the title hangs down
const omenCam = CT([[0, 800, 1300, 0.9], [8.2, 1240, 1560, 1.35, 'sine']]);
shots.push({ id: 'omen', t0: 0, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(omenCam, t), { dusk: 1 });
  titleBoard(fr, t);
} });

// 1: the chase, told in shadow on the screen
shots.push({ id: 'chase', t0: 8.0, in: { kind: 'curtain', dur: 1.4 }, draw(fr, t, S) {
  cloth(fr, t);
  const { ctx } = fr;
  const z = 1 + span(t, 8, 17) * 0.06;
  ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z), 1300 * (1 - z));
  silhouette(fr, (c, o) => {
    // the banyan the brothers stop under
    c.save(); c.translate(860, 1490); c.scale(0.62, 0.62); S.forest.tree.draw(c, t, o, { wind: 0.6 }); c.restore();
    // the deer
    const dx = track([[8.6, 120], [12.6, 1300, 'in']])(t);
    if (dx < 1290) {
      const g = gallop(t * 2.1);
      let q = { j: g.j, root: { x: dx, y: 0, rot: g.pitch, scale: 1.05 } };
      q = S.deer.plant(q, 1490 + g.bob);
      S.deer.draw(c, q, o);
    }
    // five brothers running after it, then stopping spent under the tree
    const names = ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva'];
    names.forEach((n, i) => {
      const rig = S.rig[n];
      const x = track([[9.1 + i * 0.07, -120 - i * 120], [13.4, 700 - i * 130, 'out']])(t);
      const stopK = span(t, 13.3, 14.2);
      const r = run(x / (170 * 0.62) + i * 0.13, 1 - stopK);
      const still = perform([[13.6, 'stand'], [14.6 + i * 0.12, i % 2 ? 'sitTired' : 'kneelGrief', 'out']], t, { seed: i + 3 });
      const j = mix(r.j, still.j, stopK);
      let p = { j, root: { x, y: 0, scale: 0.62 }, hold: n === 'bhima' ? { F: 'mace' } : n === 'arjuna' ? { F: 'bow' } : null };
      p = rig.plant(p, 1490);
      p.root.y += r.bob * 0.62 * (1 - stopK);
      rig.draw(c, p, o);
    });
  });
  frameScreen(fr, t);
} });

// 2: under the banyan; Nakula up the tree hears the cranes, jumps down and sets out
const cranesCam = CT([[17.0, 470, 1030, 1.5], [19.8, 470, 1080, 1.45], [20.6, 520, 1240, 1.15, 'inOut'], [22.4, 760, 1260, 1.1]]);
shots.push({ id: 'cranes', t0: 17.0, in: { kind: 'slide', dur: 0.9 }, draw(fr, t, S) {
  const cam = camAt(cranesCam, t);
  S.forest.draw(fr, t, cam, {}, {
    sky: () => {
      // two cranes crossing far off, calling
      const { ctx } = fr;
      for (const [k, dy] of [[0, 0], [0.12, 50]]) {
        const x = lerp(1250, 520, span(t, 17.4 + k * 2, 22.4 + k * 2, ease.linear));
        const flap = Math.sin(t * 7 + k * 9) * 0.5;
        ctx.save(); ctx.translate(x, 620 + dy); ctx.scale(-1, 1);
        ctx.strokeStyle = '#2b2a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(50, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-18, -30 * flap); ctx.moveTo(10, 0); ctx.lineTo(-8, 30 * flap * 0.6 - 6); ctx.stroke();
        ctx.restore();
      }
    },
    mid: () => {
      const items = [];
      [['yudhishthira', 120, 'sitTired'], ['bhima', 270, 'sit'], ['arjuna', 600, 'sitTired'], ['sahadeva', 730, 'sit']].forEach(([n, x, ps], i) => {
        const rig = S.rig[n];
        let p = perform([[0, ps]], t, { seed: 20 + i, life: 0.8 });
        p.root = { x, y: 0, scale: 0.6 };
        if (n === 'bhima') p.hold = { F: 'mace' };
        items.push({ rig, ground: FGROUND + 40 + (i % 2) * 30, pose: rig.plant(p, FGROUND + 40 + (i % 2) * 30) });
      });
      // Nakula: on the fork looking out, then down and away to the right
      const rig = S.rig.nakula;
      const fork = S.forest.fork;
      if (t < 20.45) {
        let p = perform([[17.0, 'stand'], [17.5, 'shade', 'back'], [20.1, 'shade'], [20.4, 'kneel']], t, { seed: 8 });
        p.root = { x: fork[0] + 30, y: 0, scale: 0.58 };
        items.push({ rig, ground: fork[1] + 40, pose: rig.plant(p, fork[1] + 6) });
      } else if (t < 20.8) {
        // the jump: off the fork in an arc to the ground, landing on bent knees
        const g = FGROUND + 70;
        const k = clamp((t - 20.45) / 0.3);
        let p = perform([[20.45, 'kneel'], [20.6, { j: { ...POSES.stand.j, armF: -150, armB: 150, thighF: -30, shinF: 40 } }], [20.75, 'kneel']], t, { seed: 8 });
        p.root = { x: lerp(fork[0] + 30, fork[0] + 60, k), y: 0, scale: lerp(0.58, 0.6, k) };
        p = rig.plant(p, lerp(fork[1] + 6, g, k * k) - Math.sin(k * Math.PI) * 60);
        items.push({ rig, ground: g, pose: p });
      } else {
        const g = FGROUND + 70;
        const p = walker(rig, t, [[20.8, fork[0] + 60], [22.6, 1150]], { seed: 8, ground: g, scale: 0.6 });
        items.push({ rig, ground: g, pose: p });
      }
      items.sort((a, b) => a.ground - b.ground);
      for (const it of items) drawFigure(fr, it.rig, it.pose, { ground: it.ground, halo: 0.4 });
    },
  });
} });

// 3: Nakula at the lake; the voice forbids the water; he drinks and falls
const warnCam = CT([[22.4, 720, 1460, 1.05], [27.0, 950, 1520, 1.25], [29.4, 1060, 1600, 1.7], [31.0, 1020, 1610, 1.72], [33.0, 930, 1600, 1.45]]);
shots.push({ id: 'warning', t0: 22.4, in: { kind: 'dip', dur: 0.9 }, draw(fr, t, S) {
  const voice = envelope(t, 23.1, 29.0, 0.3, 0.6);
  lakeShot(fr, t, S, camAt(warnCam, t), { voice, dusk: 1 - voice * 0.5 });
} });

// 4: one wide take along the bank: Sahadeva, Arjuna at the sky, Bhima
const fallsCam = CT([[33.0, 700, 1520, 1.12], [35.0, 930, 1560, 1.42], [36.7, 900, 1540, 1.3], [37.5, 880, 1400, 1.2], [38.9, 900, 1470, 1.3], [40.3, 800, 1500, 1.2], [42.2, 820, 1460, 1.38], [43.2, 780, 1480, 1.3]]);
shots.push({ id: 'falls', t0: 33.0, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(fallsCam, t), { dusk: 0.8 }, { after: (fr) => arrows(fr, t, S) });
} });

function arrows(fr, t, S) {
  const { ctx } = fr;
  const ar = brother(S, 'arjuna', 37.5, { enter: 33.2, arrive: 37.1, kneel: 38.85, drink: 39.3, fall: 39.8, rise: 130.4, from: 120, extra: { t0: 37.1, t1: 38.85, pose: arjunaShoot } });
  if (!ar) return;
  const [bx, by] = S.rig.arjuna.point(ar.pose, 'handF', [0, 14]);
  for (const t0 of [37.5, 37.85, 38.2, 38.55]) {
    const age = t - t0;
    if (age < 0 || age > 1.2) continue;
    const d = age * 1900;
    const dir = [0.55, -0.84];
    const x = bx + dir[0] * d, y = by + dir[1] * d;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dir[1], dir[0]));
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(20, 0); ctx.stroke();
    poly(ctx, [[20, -7], [36, 0], [20, 7]]); paint(ctx, '#c9c2b0', {}, { width: 2 });
    ctx.restore();
    fr.emissive((c) => { c.strokeStyle = 'rgba(255,220,150,0.7)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x - dir[0] * 140, y - dir[1] * 140); c.lineTo(x, y); c.stroke(); });
  }
}

// 5: the eldest comes and kneels among them
const griefCam = CT([[43.2, 560, 1540, 1.08], [48.0, 520, 1600, 1.5], [52.0, 540, 1610, 1.55]]);
shots.push({ id: 'grief', t0: 43.2, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(griefCam, t), { dusk: 0.6 }, { lightPool: [560, 1630, 300] });
} });

// 6: he goes to the water; the crane answers
const craneCam = CT([[52.0, 700, 1500, 1.15], [55.6, 1080, 1520, 1.25], [58.6, 1110, 1520, 1.3]]);
shots.push({ id: 'crane', t0: 52.0, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(craneCam, t), { dusk: 0.6 }, { glintX: 1200 });
} });

// 7: the giant rises on the far bank
const giantCam = CT([[58.6, 1060, 1300, 1.0], [59.4, 1040, 1250, 0.92], [63.5, 880, 1120, 0.66, 'inOut'], [69.8, 880, 1110, 0.64]]);
shots.push({ id: 'giant', t0: 58.6, draw(fr, t, S) {
  const rise = span(t, 59.4, 63.0, ease.out);
  lakeShot(fr, t, S, camAt(giantCam, t), { fire: rise * 0.8, dusk: 0.5 }, { giantRise: rise, glintX: 1130 });
} });

// 8: questions and answers, the hanging lanterns
shots.push({ id: 'questions', t0: 69.8, in: { kind: 'dissolve', dur: 0.6 }, draw(fr, t, S) {
  const onY = (t >= 74.2 && t < 80.1) || t >= 81.5;
  const yd = yudhi(S, t);
  const head = yd.rig.point(yd.pose, 'head', [0, -40]);
  const camY = aim(head[0] - 40, head[1] + 120, 2.0, 1);
  const camK = aim(1130 - 60, 1052 - 760, 1.15, 0.75);
  const cam = onY ? camY : camK;
  cam.zoom *= 1 + (t - (onY ? 74.2 : 69.8)) * 0.006;
  lakeShot(fr, t, S, cam, { fire: 0.75, dusk: 0.5 }, { giantRise: 1, glintX: 1130 });
  drawLanterns(fr, t);
} });

// 9: the greatest wonder: lamps going out while the rest burn on
const wonderCam = CT([[83.2, 540, 1250, 1.05], [94.8, 600, 1380, 1.3]]);
shots.push({ id: 'wonder', t0: 83.2, in: { kind: 'dissolve', dur: 0.8 }, draw(fr, t, S) {
  wonderSet(fr, S, t, camAt(wonderCam, t));
} });

// 10: the choice: one brother to live; the giant leans over the water
const choiceCam = CT([[94.8, 880, 1290, 0.9], [98.6, 820, 1420, 1.05], [100.6, 740, 1600, 1.55], [103.4, 760, 1590, 1.55], [104.6, 900, 1300, 0.95], [109.8, 880, 1320, 0.93]]);
shots.push({ id: 'choice', t0: 94.8, in: { kind: 'dissolve', dur: 0.8 }, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(choiceCam, t), { fire: 0.6, dusk: 0.4 }, { yaksha: true, glintX: 1300, lightPool: [640, 1700, 260] });
} });

// 11: why Nakula: the two mothers, told in a shadow panel
const reasonCam = CT([[109.8, 860, 1330, 0.94], [119.8, 780, 1430, 1.05], [126.0, 840, 1350, 0.94]]);
shots.push({ id: 'reason', t0: 109.8, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(reasonCam, t), { fire: 0.55, dusk: 0.4 }, { yaksha: true, glintX: 1300, lightPool: [640, 1700, 300 + span(t, 120.6, 123) * 200] });
  mothersPanel(fr, t, S);
} });

function mothersPanel(fr, t, S) {
  const k = Math.min(span(t, 110.2, 110.9, ease.back), 1 - span(t, 119.6, 120.3));
  if (k <= 0) return;
  const { ctx } = fr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cx = W / 2, cy = 700, w = 780, h = 560;
  ctx.save();
  ctx.translate(cx, cy - (1 - k) * 900);
  ctx.strokeStyle = 'rgba(24,16,10,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-w * 0.4, -h / 2); ctx.lineTo(-w * 0.4, -cy - 200); ctx.moveTo(w * 0.4, -h / 2); ctx.lineTo(w * 0.4, -cy - 200); ctx.stroke();
  // frame and lit cloth
  ctx.fillStyle = '#5a1a16'; ctx.fillRect(-w / 2 - 24, -h / 2 - 24, w + 48, h + 48);
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(-w / 2 - 24, -h / 2 - 24, w + 48, h + 48);
  dots(ctx, [[-w / 2 - 12, -h / 2 - 12], [w / 2 + 12, -h / 2 - 12]], 22, 4, '#e2b13a', {});
  dots(ctx, [[-w / 2 - 12, h / 2 + 12], [w / 2 + 12, h / 2 + 12]], 22, 4, '#e2b13a', {});
  const g = ctx.createRadialGradient(0, 0, 20, 0, 0, w * 0.6);
  g.addColorStop(0, '#f3dca4'); g.addColorStop(1, '#a8834a');
  ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
  // two queens, each with a son; one son's figure fades and returns as the words say
  const qs = [[-190, S.queen, S.rig.yudhishthira, 'कुंती'], [170, S.queen2, S.rig.nakula, 'माद्री']];
  qs.forEach(([x, q, son, nm], i) => {
    const show = span(t, 111.0 + i * 1.6, 111.8 + i * 1.6);
    ctx.globalAlpha = show;
    let p = perform([[0, 'stand']], t, { seed: 50 + i });
    p.j.armF = -50; p.j.foreF = -40;
    p.root = { x, y: 0, scale: 0.42 }; p = q.plant(p, 220);
    q.draw(ctx, p, { mono: '#2a1c10' });
    const sonShow = i === 0 ? 1 : span(t, 116.0, 117.0);
    ctx.globalAlpha = show * (0.25 + 0.75 * sonShow);
    let s = perform([[0, 'stand']], t, { seed: 60 + i });
    s.root = { x: x + 120, y: 0, scale: 0.26 }; s = son.plant(s, 220);
    son.draw(ctx, s, { mono: '#2a1c10' });
    ctx.globalAlpha = show;
    ctx.font = '44px "Rozha One"'; ctx.textAlign = 'center'; ctx.fillStyle = '#5a2a10';
    ctx.fillText(nm, x + 40, -h / 2 + 70);
  });
  ctx.restore();
}

// 12: kindness above all; all four live and rise
const lifeCam = CT([[126.0, 860, 1300, 0.9], [128.6, 720, 1500, 1.15], [131.6, 680, 1520, 1.2], [134.0, 760, 1440, 1.05], [137.4, 840, 1360, 0.94]]);
shots.push({ id: 'life', t0: 126.0, in: { kind: 'dissolve', dur: 0.6 }, draw(fr, t, S) {
  const warm = span(t, 126.4, 129.6);
  lakeShot(fr, t, S, camAt(lifeCam, t), { fire: 0.4 * (1 - warm), gold: warm * 0.6, dusk: 0.6 }, { yaksha: true, glintX: 1100, lightPool: [760, 1600, 520], after: (fr) => blessing(fr, t, S) });
} });

function blessing(fr, t, S) {
  // streams of gold from the giant's hand to each brother as he rises
  const { ctx } = fr;
  const order = [['nakula', 129.6], ['sahadeva', 130.0], ['arjuna', 130.4], ['bhima', 130.8]];
  for (const [n, t0] of order) {
    const k = envelope(t, t0 - 1.2, t0 + 0.9, 0.5, 0.6);
    if (k <= 0) continue;
    const g = ROW[n];
    const x = LIEX(n), y = g - 120;
    const r = prng(n.length * 13);
    for (let i = 0; i < 30; i++) {
      const ph = (t * 0.8 + r()) % 1;
      const px = lerp(1240, x, ph) + Math.sin(ph * 9 + i) * 30, py = lerp(1050, y, ph) - Math.sin(ph * Math.PI) * 220;
      fr.emissive((c) => { c.globalAlpha = k; c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(px, py, 7, 0, TAU); c.fill(); });
      ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = '#fff0b8'; ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill(); ctx.restore();
    }
    fr.emissive((c) => { const gg = c.createRadialGradient(x, y, 0, x, y, 200); gg.addColorStop(0, `rgba(255,220,140,${0.3 * k})`); gg.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = gg; c.beginPath(); c.arc(x, y, 200, 0, TAU); c.fill(); });
  }
}

// 13: the true form: Dharma on one leg in the lake
const dharmaCam = CT([[137.4, 980, 1260, 0.95], [140.0, 880, 1330, 0.88], [149.2, 860, 1320, 0.86]]);
shots.push({ id: 'dharma', t0: 137.4, in: { kind: 'flash', dur: 0.7 }, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(dharmaCam, t), { gold: 1, dusk: 0.8 }, { dharma: true, glintX: 1330, lightPool: [900, 1600, 600] });
} });

// 14: the end: the five before the lake and the god; the curtains close
const endCam = CT([[149.2, 860, 1320, 0.86], [156.0, 820, 1240, 0.74]]);
shots.push({ id: 'end', t0: 149.2, in: { kind: 'dissolve', dur: 1.0 }, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(endCam, t), { gold: 0.9, dusk: 0.9 }, { dharma: true, glintX: 1330, lightPool: [900, 1600, 600] });
  const shut = span(t, 155.7, 157.3, ease.inOut);
  if (shut > 0) {
    fr.ctx.setTransform(1, 0, 0, 1, 0, 0);
    S.curtains(fr, fr.ctx, shut, t, { title: { text: 'यक्ष प्रश्न', alpha: span(t, 157.4, 158.0) } });
  }
} });

// ------------------------------------------------------------------ the film

export default {
  fps: 30,
  duration: 158.5,
  seed: 20261216,
  setup(data) {
    const rig = {};
    for (const n of ['yudhishthira', 'bhima', 'arjuna', 'nakula', 'sahadeva']) rig[n] = humanoid(CAST[n]);
    const crane = (data?.cues || []).find((c) => c.id === 'crane');
    const beakWords = crane ? crane.phrases.flatMap((p) => p.words) : [];
    const queen = humanoid({ ...CAST.nakula, id: 'kunti', crown: { type: 'tiered', tiers: 2 }, face: { tilak: 'dot' }, garment: { color: '#777', length: 150, flare: 1.2 } });
    const queen2 = humanoid({ ...CAST.nakula, id: 'madri', crown: { type: 'tiered', tiers: 2 }, face: { tilak: 'dot' }, garment: { color: '#777', length: 150, flare: 1.2 } });
    return {
      cues: data?.cues || [],
      lake: new Lake(7),
      forest: new Forest(21),
      rig,
      yaksha: humanoid(CAST.yaksha),
      dharma: humanoid(CAST.dharma),
      crane: crane ? cranesRig() : cranesRig(),
      deer: deer(),
      beakWords,
      queen, queen2,
      lampField: buildLampField(),
      curtains: curtainsFn,
    };
  },
  shots,
  finish(t) {
    let focus = [0.5, 0.52];
    return { focus, bloom: 0.8, vignette: 0.9, warmth: 0.55 };
  },
  overlay(fr, t, S) {
    const capY = t > 110.2 && t < 120.3 ? 1330 : 300;
    drawCaption(fr.ctx, S.cues, t, { y: capY, size: 60 });
  },
};

import { curtains as curtainsFn } from '../stage/curtain.mjs';
function cranesRig() { return crane(); }
