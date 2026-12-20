// Yaksha Prashna in the puppet-theatre style: an experiment on the existing episode's soundtrack.
// Every time here comes from episodes/yaksha-prashna/05_timeline.yaml (its cues, events and lines).
import { W, H } from '../core/frame.mjs';
import { Lake, GROUND, shoreX } from '../sets/lake.mjs';
import { Forest, FGROUND } from '../sets/forest.mjs';
import { cloth, silhouette, frameScreen } from '../sets/shadowplay.mjs';
import { humanoid } from '../rig/humanoid.mjs';
import { POSES, walk, run, blendPose, addJ } from '../rig/poses.mjs';
import { heron, deer, gallop } from '../cast/animals.mjs';
import * as CAST from '../cast/pandavas.mjs';
import { drawFigure, perform, travel, blink, lips } from '../stage/actor.mjs';
import { view, aim, toScreen } from '../stage/camera.mjs';
import { hang, moon, star, cloud, motes, glowDisc, gradient } from '../props/sky.mjs';
import { diya, lantern, flame, pool } from '../props/lamps.mjs';
import { lotusFlower, lotusPad, reeds } from '../props/flora.mjs';
import { caption } from '../../engine/look/look.js';
import { captions } from '../../engine/kit/takes.js';
import { INK, paint, curve, dots, poly } from '../rig/paint.mjs';
import { track, span, envelope, inv, clamp, smooth, ease, mix, prng, drift, rgba, tint, TAU, lerp } from '../core/math.mjs';

const BS = 0.66; // the brothers' cut size on the lake set
const ROW = { nakula: 1790, sahadeva: 1680, arjuna: 1580, bhima: 1495 };
const KNEELX = (g) => shoreX(g) - 128;
// where each lies after he falls: thrown back from the water, one beyond the other
const BACK = { nakula: 150, sahadeva: 340, arjuna: 530, bhima: 720 };
const LIEX = (n) => KNEELX(ROW[n]) - BACK[n];

// ------------------------------------------------------------------ performances
// Each brother is a function of film time: where he is, how he stands, whether he is drawn.

function walker(rig, t, keys, { scale = BS, seed = 1, base = 'stand', ground, stride = 1, limp = 0, flip = false, life = 1 } = {}) {
  const tr = travel(t, keys, 150 * scale / BS * stride);
  if (Array.isArray(ground)) {
    const x0 = keys[0][1], x1 = keys[keys.length - 1][1];
    ground = lerp(ground[0], ground[1], clamp(x1 === x0 ? 1 : (tr.x - x0) / (x1 - x0)));
  }
  const still = typeof base === 'object' && base.j ? base : perform([[0, base]], t, { seed, life });
  const w = walk(tr.phase, { stride, limp });
  const m = smooth(tr.moving);
  const j = mix(still.j, addJ(w.j, { torso: still.j.torso * 0.3 }), m);
  let p = { j, hands: still.hands, hold: still.hold, root: { x: tr.x, y: 0, scale, flip }, face: { ...(still.face || {}), open: (still.face?.open ?? 1) * blink(seed, t) }, t };
  p = rig.plant(p, ground);
  p.root.y += w.bob * m * scale;
  p.ground = ground;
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

const PLAN = {
  nakula: { enter: 22.4, arrive: 26.6, kneel: 27.0, drink: 29.8, fall: 31.2, rise: 129.6, from: 120, extra: { t0: 23.4, t1: 26.0, pose: () => POSES.lookUp } },
  sahadeva: { enter: 33.0, arrive: 35.0, kneel: 35.1, drink: 35.6, fall: 36.3, rise: 130.0, from: 380 },
  arjuna: { enter: 33.2, arrive: 37.1, kneel: 38.85, drink: 39.3, fall: 39.8, rise: 130.4, from: 120, extra: { t0: 37.1, t1: 38.85, pose: arjunaShoot } },
  bhima: { enter: 33.2, arrive: 41.9, kneel: 42.0, drink: 42.6, fall: 43.0, rise: 130.8, from: -320 },
};

function bodies(S, t) {
  const out = [];
  for (const n of ['nakula', 'sahadeva', 'arjuna', 'bhima']) {
    const b = brother(S, n, t, PLAN[n]);
    if (b) out.push(b);
  }
  const ar = out.find((b) => b.rig === S.rig.arjuna);
  if (ar && t >= 37.1 && t < 38.85) ar.pose.hold = { F: 'bow' };
  return out;
}

function yudhi(S, t) {
  const rig = S.rig.yudhishthira;
  const seed = 11;
  // grief: he comes to the bank and kneels among his brothers
  if (t < 52.0) {
    const g = 1910;
    if (t < 47.0) return { rig, ground: g, pose: walker(rig, t, [[43.2, -300], [46.4, 400]], { seed, ground: g }) };
    let p = perform([[47.0, 'stand'], [47.6, 'kneelGrief', 'out'], [51.0, 'kneelGrief'], [51.6, 'stand']], t, { seed, life: 0.6 });
    p.root = { x: 400, y: 0, scale: BS };
    return { rig, ground: g, pose: rig.plant(p, g) };
  }
  // to the water, the heron, the giant, the questions: he stands at the shore
  if (t < 95.8) {
    const g = 1610, x = KNEELX(g) - 30;
    let base = 'stand';
    if (t >= 59.6) base = perform([[59.6, 'stand'], [60.2, 'lookUp', 'back'], [65.2, 'lookUp'], [65.8, 'namaste', 'back'], [69.6, 'namaste'], [70.2, 'lookUp'], [74.2, 'lookUp'], [74.7, 'bless'], [79.6, 'bless'], [80.1, 'lookUp'], [81.4, 'lookUp'], [81.8, 'bless'], [86.9, 'bless'], [87.4, 'namaste'], [95, 'namaste']], t, { seed });
    const pose = walker(rig, t, [[52.0, 400], [55.4, x]], { seed, ground: [1910, g], base });
    return { rig, ground: pose.ground, pose };
  }
  // the choice: he goes to Nakula and lays his hand on his chest
  const gN = ROW.nakula + 95, xN = LIEX('nakula') - 200;
  if (t < 99.4) {
    const pose = walker(rig, t, [[95.8, KNEELX(1610) - 30], [99.3, xN]], { seed, ground: [1610, gN], flip: false });
    return { rig, ground: pose.ground, pose };
  }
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

/** Where the giant stands: on the far bank, from his rising to his change into Dharma. */
const YAKSHA = { depth: 0.75, x: 1130, ground: 1052, scale: 1.7 };

/** The giant's posed figure on the far bank, and a point on it as seen at depth 1 by `cam`. */
function yakshaPosed(S, t) {
  let p = yakshaPose(S, t);
  p.root = { x: YAKSHA.x, y: 0, scale: YAKSHA.scale, flip: true };
  return S.yaksha.plant(p, YAKSHA.ground);
}
function onGiant(S, t, cam, part, at = [0, 0]) {
  const [sx, sy] = toScreen(cam, S.yaksha.point(yakshaPosed(S, t), part, at), YAKSHA.depth);
  return [cam.x + (sx - W / 2) / cam.zoom, cam.y + (sy - H / 2) / cam.zoom];
}

function drawYaksha(fr, S, t, cam, { rise = 1 } = {}) {
  const pl = YAKSHA;
  const { ctx } = fr;
  view(ctx, cam, pl.depth);
  const rig = S.yaksha;
  let p = yakshaPose(S, t);
  p.root = { x: pl.x, y: 0, scale: pl.scale, flip: true };
  p = rig.plant(p, pl.ground);
  p.root.y += (1 - rise) * 1300;
  const chest = rig.point(p, 'torso', [0, -120]);
  // the fire behind him: a ring of flame petals and sparks rising
  const fire = smooth(clamp(rise * 1.4)) * (1 - span(t, 137.4, 138.2));
  if (fire > 0) {
    const cx = chest[0], cy = chest[1];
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
  p.face = { ...p.face, brow: p.face?.brow === 'calm' || !p.face?.brow ? 'stern' : p.face.brow, mouth: S.speak.yaksha(t) };
  ctx.save();
  ctx.globalAlpha = 1 - gone;
  drawFigure(fr, rig, p, { halo: 0.35, haloColor: '#ff9a4a', haloRadius: 30, shadow: 0 });
  ctx.restore();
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
  p.face = { ...p.face, mouth: S.speak.dharma(t) };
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

function mid(fr, S, t, cam, { only = null, heron: showHeron = true, extra = [] } = {}) {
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
    if (it.rig === S.rig.yudhishthira) it.pose.face = { ...(it.pose.face || {}), mouth: S.speak.yudhishthira(t) };
    drawFigure(fr, it.rig, it.pose, { ground: it.ground, halo: 0.42 + glow, haloColor: glow > 0 ? '#ffe08a' : '#ffcf7a' });
  }
  if (showHeron) drawHeron(fr, S, t);
}

function heronPose(S, t) {
  const rig = S.heron;
  let p = { j: { ...rig.rest.j }, root: { x: 1340, y: 0, scale: 0.8, flip: true } };
  // it dips to fish now and then, and its beak moves with its words
  const dip = envelope((t % 9), 3, 5.2, 0.6, 0.8);
  p.j.neck1 += dip * 30; p.j.neck2 -= dip * 40; p.j.head += dip * 20;
  const words = S.beakWords;
  let open = 0;
  for (const [, a, b] of words) open = Math.max(open, envelope(t, a, b, 0.06, 0.1));
  p.j.beakU = -12 * open; p.j.beakL = 14 * open;
  p.j.head += drift(5, t, 0.4) * 6;
  return rig.plant(p, 1790);
}

function drawHeron(fr, S, t) {
  // the heron is the giant in disguise: as the giant rises it goes up in fire and is gone
  if (t > 60.4) return;
  const vanish = span(t, 58.9, 59.5);
  const rig = S.heron;
  const p = heronPose(S, t);
  const { ctx } = fr;
  if (vanish < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - vanish;
    ctx.beginPath(); ctx.rect(-4000, -4000, 9000, 1770 + 4000); ctx.clip();
    drawFigure(fr, rig, p, { halo: 0.3 + vanish * 0.6, haloColor: vanish > 0 ? '#ff9a4a' : '#ffcf7a', shadow: 0 });
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(1340, 1772, 54, 10, 0, 0, TAU); ctx.strokeStyle = `rgba(220,240,230,${0.55 * (1 - vanish)})`; ctx.lineWidth = 3; ctx.stroke();
    // the voice's ripples now come from its beak: the voice was the heron's
    const [bx, by] = rig.point(p, 'beakU', [30, 0]);
    voiceRipples(fr, ctx, bx, by, t, S.beakWords, { scale: 0.5 });
  }
  const age = t - 58.9;
  if (age > 0 && age < 1.5) {
    const r = prng(31);
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 1.6, v = 120 + r() * 380;
      const x = 1340 + Math.cos(a) * v * age + drift(i, t, 1) * 20, y = 1650 + Math.sin(a) * v * age;
      const al = Math.max(0, 1 - age / 1.5);
      fr.emissive((c) => { c.globalAlpha = al; c.fillStyle = '#ff9a4a'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); });
      ctx.save(); ctx.globalAlpha = al; ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill(); ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ hanging words (the questions)

// The word lanterns hang on the bank around the eldest, where he stands for the questions: each
// drops in with its question and turns to his answer. Placed in the stage, so every cut agrees.
const LANTERNS = [
  { dx: -165, dy: -150, len: 700, t0: 70.6, word: 'धरती', next: 'माता', swap: 76.0, out: 83.0 },
  { dx: 150, dy: -215, len: 640, t0: 72.6, word: 'आकाश', next: 'पिता', swap: 78.2, out: 83.0 },
  { dx: -170, dy: 200, len: 1060, t0: 80.3, word: 'हवा', next: 'मन', swap: 81.75, out: 83.0 },
];

function drawLanterns(fr, t, cam, S) {
  const { ctx } = fr;
  const yd = yudhi(S, 75);
  const [hx, hy] = yd.rig.point(yd.pose, 'head', [0, -40]);
  view(ctx, cam, 1);
  for (const L of LANTERNS) {
    if (t < L.t0 || t > L.out + 0.8) continue;
    const drop = ease.settle(clamp((t - L.t0) / 1.2));
    const lift = span(t, L.out, L.out + 0.8, ease.in);
    const x = hx + L.dx, y = hy + L.dy - (1 - drop) * 900 - lift * 1100;
    const swap = span(t, L.swap, L.swap + 0.35);
    hang(ctx, x, y, L.len, t, L.word.length, (c) => { c.scale(0.55, 0.55); lantern(fr, c, 190, t, L.dx, { glow: 0.35 + 0.65 * swap, word: L.word, next: L.next, swap }); }, { swing: 3 });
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
  const { rig, pose: p } = wonderYudhi(S, t);
  p.face = { ...p.face, mouth: S.speak.yudhishthira(t) };
  drawFigure(fr, rig, p, { ground: 1960, halo: 0.45 });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  motes(ctx, fr, t, 61, { n: 26 });
}

function wonderYudhi(S, t) {
  const rig = S.rig.yudhishthira;
  let p = perform([[83.2, 'namaste'], [90.4, 'namaste'], [91.0, { j: { ...POSES.namaste.j, head: 14, torso: 8 }, face: { open: 0.4 } }], [95, { j: { ...POSES.namaste.j, head: 14, torso: 8 }, face: { open: 0.4 } }]], t, { seed: 11, life: 0.7 });
  p.root = { x: 250, y: 0, scale: 1.15 };
  return { rig, ground: 1960, pose: rig.plant(p, 1960) };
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

// ------------------------------------------------------------------ shots


function lakeShot(fr, t, S, cam, mood = {}, opts = {}) {
  const ripples = [{ t: 30.3, x: shoreX(ROW.nakula) + 10, y: ROW.nakula + 20 }, { t: 35.6, x: shoreX(ROW.sahadeva) + 10, y: ROW.sahadeva + 20 }, { t: 39.3, x: shoreX(ROW.arjuna) + 10, y: ROW.arjuna + 20 }, { t: 42.6, x: shoreX(ROW.bhima) + 10, y: ROW.bhima + 20 }];
  S.lake.draw(fr, t, cam, mood, {
    ripples,
    glintX: opts.glintX ?? 900,
    behindBank: opts.giantRise != null || opts.yaksha ? () => drawYaksha(fr, S, t, cam, { rise: opts.giantRise ?? 1 }) : null,
    inWater: opts.dharma ? () => drawDharma(fr, S, t, cam) : null,
    far: () => { const k = envelope(t, 23.1, 29.2, 0.2, 0.6); if (k > 0) { fr.ctx.save(); fr.ctx.globalAlpha = k; voiceRipples(fr, fr.ctx, VOICE.x, VOICE.y, t, S.voiceWords); fr.ctx.restore(); } },
    mid: () => { if (opts.mid !== false) mid(fr, S, t, cam, opts.midOpts || {}); bankFx(fr, S, t); if (opts.after) opts.after(fr); },
    lightPool: opts.lightPool,
  });
}

// ------------------------------------------------------------------ the voice
// The Mahabharata's voice speaks from the air over the lake (3.296.011); nobody sees a speaker.
// Its words ripple out from one place in the sky over the far bank, where the giant later rises,
// and Arjuna's arrows fly there. Only when it tells Yudhishthira it is a heron (3.297.011) do the
// same ripples come from the heron's beak.
const VOICE = { depth: 0.75, x: 1130, y: 640 };

function onVoice(cam) {
  const [sx, sy] = toScreen(cam, [VOICE.x, VOICE.y], VOICE.depth);
  return [cam.x + (sx - W / 2) / cam.zoom, cam.y + (sy - H / 2) / cam.zoom];
}

/** Ripples of a spoken word: one ring per word, spreading and fading. */
function voiceRipples(fr, ctx, x, y, t, words, { scale = 1, color = '#d6ecff' } = {}) {
  for (const [, start] of words) {
    const age = t - start;
    if (age < 0 || age > 1.6) continue;
    const r = (30 + age * 360) * scale, a = 0.55 * (1 - age / 1.6);
    const ring = (c, k) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = rgba(color, a * k); c.lineWidth = 5 * scale; c.stroke(); };
    ctx.save(); ring(ctx, 1); ctx.restore();
    fr.emissive((c) => ring(c, 0.8));
  }
}

// ------------------------------------------------------------------ the camera's direction
const CT = (keys) => track(keys.map(([t, x, y, z, e]) => [t, [x, y, z], e]));
const camAt = (f, t) => { const [x, y, zoom] = f(t); return { x, y, zoom }; };
// Shots frame their subjects: a figure's crown and feet set the zoom, so a figure fills the frame
// as in the references. A segment follows its subject with a little lag and pushes in slowly; a new
// segment is a cut.

/** Points that bound a figure on the stage: crown top, feet, hands. */
function fig(it, { waist = false } = {}) {
  const r = it.rig, p = it.pose;
  const pts = [r.point(p, 'head', [0, -118]), r.point(p, 'handF'), r.point(p, 'handB')];
  if (waist) pts.push(r.point(p, 'pelvis', [0, 30]));
  else pts.push(r.point(p, 'footF', [16, 16]), r.point(p, 'footB', [16, 16]), [r.point(p, 'pelvis')[0], it.ground ?? r.point(p, 'footF', [0, 16])[1]]);
  return pts;
}

/** The camera that puts the points between `top` and `bottom` of the frame, centred at `xc`. */
function frameOn(pts, { top = 0.3, bottom = 0.84, xc = 0.5, minZ = 1, maxZ = 3.2, wide = 0.86 } = {}) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  let z = ((bottom - top) * H) / Math.max(40, y1 - y0);
  z = Math.min(z, (wide * W) / Math.max(40, x1 - x0));
  z = clamp(z, minZ, maxZ);
  const cy = (y0 + y1) / 2 - (((top + bottom) / 2) * H - H / 2) / z;
  const cx = (x0 + x1) / 2 - (xc * W - W / 2) / z;
  return { x: cx, y: cy, zoom: z };
}

/** A camera that trails its subject: the mean of where it wanted to be over the last `lag` s. */
function follow(fn, t, t0, lag = 0.7, n = 5) {
  let x = 0, y = 0, z = 0;
  for (let k = 0; k < n; k++) {
    const c = fn(Math.max(t0, t - (lag * k) / (n - 1)));
    x += c.x; y += c.y; z += c.zoom;
  }
  return { x: x / n, y: y / n, zoom: z / n };
}

/** A segment on subjects: pick(S, t) gives the points. */
const on = (pick, o = {}) => (t, t0, S) => {
  const c = follow((tt) => frameOn(pick(S, tt), o), t, t0, o.lag ?? 0.7);
  c.zoom *= 1 + (o.push ?? 0.012) * (t - t0);
  return c;
};
/** A segment on a keyed camera track. */
const ct = (keys) => { const f = CT(keys); return (t) => camAt(f, t); };
/** The direction of a shot: [[t0, segment], ...]; each new segment is a cut. */
const dir = (segs) => (t, S) => {
  let s = segs[0];
  for (const g of segs) if (g[0] <= t) s = g;
  return s[1](t, s[0], S);
};

const B = (n, o) => (S, t) => fig(brother(S, n, t, PLAN[n]), o);
const Y = (o) => (S, t) => fig(yudhi(S, t), o);
const HR = () => (S, t) => { const p = heronPose(S, t); return [S.heron.point(p, 'head', [0, -40]), [p.root.x - 90, 1800], [p.root.x + 90, 1800]]; };
const BOTH = (...picks) => (S, t) => picks.flatMap((f) => f(S, t));
const ALL = () => (S, t) => bodies(S, t).flatMap((b) => fig(b));

// ------------------------------------------------------------------ effects on the bank
// Water thrown up where a brother drinks, and the dust he raises when he falls.

function splash(ctx, fr, x, y, age, seed) {
  if (age < 0 || age > 0.9) return;
  const r = prng(seed);
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = 260 + r() * 260;
    const px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age + 900 * age * age;
    if (py > y + 6) continue;
    ctx.save(); ctx.globalAlpha = 1 - age / 0.9;
    ctx.fillStyle = '#dff1ec'; ctx.beginPath(); ctx.ellipse(px, py, 4 + r() * 4, 6 + r() * 5, a, 0, TAU); ctx.fill();
    ctx.restore();
  }
  for (const k of [0, 0.25]) {
    const a2 = age - k;
    if (a2 < 0) continue;
    ctx.beginPath(); ctx.ellipse(x, y + 6, 30 + a2 * 160, 6 + a2 * 26, 0, 0, TAU);
    ctx.strokeStyle = `rgba(225,240,235,${0.7 * (1 - a2 / 0.9)})`; ctx.lineWidth = 3; ctx.stroke();
  }
  fr.emissive((c) => { c.globalAlpha = 0.5 * (1 - age); c.fillStyle = '#cfe8ff'; c.beginPath(); c.arc(x, y - 30, 60, 0, TAU); c.fill(); });
}

function dust(ctx, x, y, age, seed, w = 220) {
  if (age < 0 || age > 1.6) return;
  const r = prng(seed);
  for (let i = 0; i < 12; i++) {
    const dx = (r() - 0.5) * w, rise = 20 + r() * 60;
    const rad = (18 + r() * 26) * (0.6 + age * 1.4);
    ctx.save(); ctx.globalAlpha = 0.32 * (1 - age / 1.6);
    const g = ctx.createRadialGradient(x + dx * (1 + age), y - rise * age, 0, x + dx * (1 + age), y - rise * age, rad);
    g.addColorStop(0, 'rgba(176,150,110,0.9)'); g.addColorStop(1, 'rgba(176,150,110,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + dx * (1 + age), y - rise * age, rad, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function bankFx(fr, S, t) {
  const { ctx } = fr;
  for (const n of ['nakula', 'sahadeva', 'arjuna', 'bhima']) {
    const P = PLAN[n], g = ROW[n];
    splash(ctx, fr, shoreX(g) + 30, g + 14, t - P.drink - 0.1, n.length * 3);
    dust(ctx, LIEX(n) - 120, g, t - P.fall - 0.45, n.length * 5);
    if (t > P.rise - 0.2 && t < P.rise + 1.6) dust(ctx, LIEX(n) - 100, g, t - P.rise, n.length * 7, 180);
  }
}

const shots = [];

// 0: the still lake at dusk and the heron in its shallows
const omenCam = CT([[0, 760, 1160, 1.0], [8.2, 1250, 1600, 2.0, 'sine']]);
shots.push({ id: 'omen', t0: 0, draw(fr, t, S) {
  lakeShot(fr, t, S, camAt(omenCam, t), { dusk: 1 });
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
const warnCam = dir([
  [22.4, ct([[22.4, 640, 1330, 1.1], [23.2, 700, 1360, 1.2]])],
  [23.2, (t, t0) => { const c = aim(VOICE.x, VOICE.y + 260, 1.25, VOICE.depth); c.zoom *= 1 + 0.03 * (t - t0); return c; }],
  [24.6, on(B('nakula'), { top: 0.32, bottom: 0.84, maxZ: 2.3 })],
  [29.4, on(B('nakula', { waist: true }), { top: 0.3, bottom: 0.82, maxZ: 3.1, push: 0.03 })],
  [31.1, on(B('nakula'), { top: 0.36, bottom: 0.8, maxZ: 2.2 })],
]);
shots.push({ id: 'warning', t0: 22.4, in: { kind: 'dissolve', dur: 0.8 }, draw(fr, t, S) {
  const voice = envelope(t, 23.1, 29.0, 0.3, 0.6);
  lakeShot(fr, t, S, warnCam(t, S), { voice, dusk: 1 - voice * 0.5 });
} });

// 4: one wide take along the bank: Sahadeva, Arjuna at the sky, Bhima
const fallsCam = dir([
  [33.0, on(B('sahadeva'), { top: 0.34, bottom: 0.84, maxZ: 2.4 })],
  [36.5, on(BOTH(B('arjuna'), (S, t) => [[S.rig.arjuna.point(brother(S, 'arjuna', t, PLAN.arjuna).pose, 'head')[0] + 160, 1050]]), { top: 0.16, bottom: 0.86, maxZ: 2.2 })],
  [38.9, on(B('arjuna'), { top: 0.32, bottom: 0.84, maxZ: 2.4 })],
  [40.0, on(B('bhima'), { top: 0.32, bottom: 0.84, maxZ: 2.3 })],
  [42.4, on(ALL(), { top: 0.36, bottom: 0.78, maxZ: 1.8, push: 0.02 })],
]);
shots.push({ id: 'falls', t0: 33.0, draw(fr, t, S) {
  const cam = fallsCam(t, S);
  lakeShot(fr, t, S, cam, { dusk: 0.8 }, { after: (fr) => arrows(fr, t, S, cam) });
} });

function arrows(fr, t, S, cam) {
  const { ctx } = fr;
  const ar = brother(S, 'arjuna', 37.5, PLAN.arjuna);
  if (!ar) return;
  const [bx, by] = S.rig.arjuna.point(ar.pose, 'handF', [0, 14]);
  for (const t0 of [37.5, 37.85, 38.2, 38.55]) {
    const age = t - t0;
    if (age < 0 || age > 1.2) continue;
    const d = age * 1900;
    const [vx, vy] = onVoice(cam);
    const L = Math.hypot(vx - bx, vy - by) || 1;
    const dir = [(vx - bx) / L, (vy - by) / L];
    const x = bx + dir[0] * d, y = by + dir[1] * d;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dir[1], dir[0]));
    ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(20, 0); ctx.stroke();
    poly(ctx, [[20, -7], [36, 0], [20, 7]]); paint(ctx, '#c9c2b0', {}, { width: 2 });
    ctx.restore();
    fr.emissive((c) => { c.strokeStyle = 'rgba(255,220,150,0.7)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x - dir[0] * 140, y - dir[1] * 140); c.lineTo(x, y); c.stroke(); });
  }
}

// 5: the eldest comes and kneels among them
const griefCam = dir([
  [43.2, on(BOTH(ALL(), Y()), { top: 0.34, bottom: 0.8, maxZ: 1.7, push: 0.01 })],
  [47.3, on(Y({ waist: true }), { top: 0.28, bottom: 0.8, maxZ: 3.0, push: 0.02, xc: 0.55 })],
]);
shots.push({ id: 'grief', t0: 43.2, draw(fr, t, S) {
  lakeShot(fr, t, S, griefCam(t, S), { dusk: 0.6 }, { lightPool: [560, 1630, 300] });
} });

// 6: he goes to the water; the voice says it is the heron
const craneCam = dir([
  [52.0, on(Y(), { top: 0.32, bottom: 0.84, maxZ: 2.3 })],
  [52.8, on(HR(), { top: 0.26, bottom: 0.8, maxZ: 2.7, xc: 0.55, push: 0.02 })],
  [55.4, on(BOTH(Y(), HR()), { top: 0.3, bottom: 0.82, maxZ: 2.2 })],
]);
shots.push({ id: 'crane', t0: 52.0, draw(fr, t, S) {
  lakeShot(fr, t, S, craneCam(t, S), { dusk: 0.6 }, { glintX: 1200 });
} });

// 7: the giant rises on the far bank
const giantCam = CT([[58.6, 1060, 1300, 1.0], [59.4, 1040, 1250, 0.92], [63.5, 880, 1120, 0.72, 'inOut'], [69.8, 900, 1100, 0.76]]);
shots.push({ id: 'giant', t0: 58.6, draw(fr, t, S) {
  const rise = span(t, 59.4, 63.0, ease.out);
  lakeShot(fr, t, S, camAt(giantCam, t), { fire: rise * 0.8, dusk: 0.5 }, { giantRise: rise, glintX: 1130 });
} });

// 8: questions and answers, the hanging lanterns
shots.push({ id: 'questions', t0: 69.8, in: { kind: 'dissolve', dur: 0.6 }, draw(fr, t, S) {
  const onY = (t >= 74.2 && t < 80.1) || t >= 81.5;
  const yd = yudhi(S, t);
  const head = yd.rig.point(yd.pose, 'head', [0, -40]);
  const camY = aim(head[0], head[1] + 120, 2.0, 1);
  const gh = S.yaksha.point(yakshaPosed(S, t), 'head', [0, 0]);
  const camK = aim(gh[0] - 60, gh[1] + 300, 1.2, 0.75);
  const cam = onY ? camY : camK;
  cam.zoom *= 1 + (t - (onY ? 74.2 : 69.8)) * 0.006;
  lakeShot(fr, t, S, cam, { fire: 0.75, dusk: 0.5 }, { giantRise: 1, glintX: 1130 });
  drawLanterns(fr, t, cam, S);
} });

// 9: the greatest wonder: lamps going out while the rest burn on
const wonderCam = dir([
  [83.2, ct([[83.2, 540, 1250, 1.05], [87.4, 560, 1300, 1.25]])],
  [87.4, on((S, t) => fig(wonderYudhi(S, t), { waist: true }), { top: 0.3, bottom: 0.84, maxZ: 2.2, xc: 0.42, push: 0.015 })],
  [91.2, ct([[91.2, 600, 1300, 1.15], [94.8, 620, 1380, 1.35]])],
]);
shots.push({ id: 'wonder', t0: 83.2, in: { kind: 'dissolve', dur: 0.8 }, draw(fr, t, S) {
  wonderSet(fr, S, t, wonderCam(t, S));
} });

// 10: the choice: one brother to live; the giant leans over the water
const choiceCam = dir([
  [94.8, ct([[94.8, 880, 1110, 0.84], [98.6, 820, 1280, 0.96]])],
  [98.6, on(Y(), { top: 0.32, bottom: 0.84, maxZ: 2.2 })],
  [100.8, on(Y({ waist: true }), { top: 0.3, bottom: 0.82, maxZ: 3.0, push: 0.02 })],
  [104.2, ct([[104.2, 900, 1120, 0.88], [110.0, 880, 1100, 0.95]])],
]);
shots.push({ id: 'choice', t0: 94.8, in: { kind: 'dissolve', dur: 0.8 }, draw(fr, t, S) {
  lakeShot(fr, t, S, choiceCam(t, S), { fire: 0.6, dusk: 0.4 }, { yaksha: true, glintX: 1300, lightPool: [640, 1700, 260] });
} });

// 11: why Nakula: the two queens, told in shadow on the screen like the chase
shots.push({ id: 'mothers', t0: 110.0, in: { kind: 'dissolve', dur: 0.5 }, draw(fr, t, S) {
  cloth(fr, t);
  const { ctx } = fr;
  const z = 1 + span(t, 110, 120.2) * 0.07;
  ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z), 1300 * (1 - z));
  // Kunti and her son, then Madri and hers; Madri's son is faint until the eldest asks for him
  const queens = [[230, S.queen, S.rig.yudhishthira, 110.9, 115.8, 112.7], [690, S.queen2, S.rig.nakula, 111.4, 118.9, 113.8]];
  silhouette(fr, (c, o) => {
    queens.forEach(([x, q, son, tq, ts], i) => {
      const show = span(t, tq, tq + 0.6);
      if (show <= 0) return;
      c.save(); c.globalAlpha = show;
      let p = perform([[0, { j: { ...POSES.stand.j, armF: -38, foreF: -30 } }]], t, { seed: 50 + i });
      p.root = { x, y: 0, scale: 0.95 }; p = q.plant(p, 1490);
      q.draw(c, p, o);
      c.globalAlpha = show * (0.22 + 0.78 * span(t, ts, ts + 0.8));
      let sp = perform([[0, 'namaste']], t, { seed: 60 + i });
      sp.root = { x: x + 190, y: 0, scale: 0.58 }; sp = son.plant(sp, 1490);
      son.draw(c, sp, o);
      c.restore();
    });
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = '64px "Rozha One"'; ctx.textAlign = 'center';
  queens.forEach(([x, , , , , tn], i) => {
    const a = span(t, tn, tn + 0.5);
    if (a <= 0) return;
    ctx.globalAlpha = a; ctx.fillStyle = '#4a2410';
    ctx.fillText(i ? 'माद्री' : 'कुंती', W / 2 + (x + 80 - W / 2) * z, 640);
  });
  ctx.globalAlpha = 1;
  frameScreen(fr, t);
} });

// back at the lake: the eldest stands and speaks of kindness
const kindCam = dir([[120.2, on(Y({ waist: true }), { top: 0.3, bottom: 0.82, maxZ: 2.8, push: 0.02 })]]);
shots.push({ id: 'kindness', t0: 120.2, in: { kind: 'dissolve', dur: 0.5 }, draw(fr, t, S) {
  lakeShot(fr, t, S, kindCam(t, S), { fire: 0.55, dusk: 0.4 }, { yaksha: true, glintX: 1300, lightPool: [640, 1700, 300 + span(t, 120.6, 123) * 200] });
} });

// 12: kindness above all; all four live and rise
const lifeCam = dir([
  [126.0, ct([[126.0, 860, 1040, 0.84], [129.2, 760, 1400, 1.05]])],
  [129.2, on(BOTH(ALL(), Y()), { top: 0.34, bottom: 0.8, maxZ: 1.9, push: 0.015 })],
  [133.6, ct([[133.6, 820, 1060, 0.86], [137.4, 840, 1060, 0.84]])],
]);
shots.push({ id: 'life', t0: 126.0, in: { kind: 'dissolve', dur: 0.6 }, draw(fr, t, S) {
  const warm = span(t, 126.4, 129.6);
  const cam = lifeCam(t, S);
  lakeShot(fr, t, S, cam, { fire: 0.4 * (1 - warm), gold: warm * 0.6, dusk: 0.6 }, { yaksha: true, glintX: 1100, lightPool: [760, 1600, 520], after: (fr) => blessing(fr, t, S, cam) });
} });

function blessing(fr, t, S, cam) {
  const [hx, hy] = onGiant(S, t, cam, 'handF');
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
      const px = lerp(hx, x, ph) + Math.sin(ph * 9 + i) * 30, py = lerp(hy, y, ph) - Math.sin(ph * Math.PI) * 220;
      fr.emissive((c) => { c.globalAlpha = k; c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(px, py, 7, 0, TAU); c.fill(); });
      ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = '#fff0b8'; ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill(); ctx.restore();
    }
    fr.emissive((c) => { const gg = c.createRadialGradient(x, y, 0, x, y, 200); gg.addColorStop(0, `rgba(255,220,140,${0.3 * k})`); gg.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = gg; c.beginPath(); c.arc(x, y, 200, 0, TAU); c.fill(); });
  }
}

// 13: the true form: Dharma on one leg in the lake
const dharmaCam = dir([
  [137.4, ct([[137.4, 980, 1260, 0.95], [142.9, 900, 1320, 0.9]])],
  [142.9, (t, t0) => { const c = aim(1180, 1240, 1.75, 0.93); c.zoom *= 1 + 0.015 * (t - t0); return c; }],
  [146.6, on(BOTH(Y(), (S, t) => risenRow(S, t).flatMap((b) => fig(b))), { top: 0.36, bottom: 0.82, maxZ: 1.9, push: 0.012 })],
]);
shots.push({ id: 'dharma', t0: 137.4, in: { kind: 'flash', dur: 0.7 }, draw(fr, t, S) {
  const cam = dharmaCam(t, S);
  lakeShot(fr, t, S, cam, { gold: 1, dusk: 0.8 }, { dharma: true, yaksha: t < 138.4, glintX: 1330, lightPool: [900, 1600, 600], after: (fr) => change(fr, t, S, cam) });
} });

// the giant turns to light, which comes down into the lake where Dharma stands
function change(fr, t, S, cam) {
  const k = envelope(t, 137.3, 139.2, 0.3, 0.9);
  if (k <= 0) return;
  const [ax, ay] = onGiant(S, t, cam, 'torso', [0, -120]);
  const [bx, by] = (() => { const [sx, sy] = toScreen(cam, [1220, 1490], 0.93); return [cam.x + (sx - W / 2) / cam.zoom, cam.y + (sy - H / 2) / cam.zoom]; })();
  const { ctx } = fr;
  const beam = (c, a) => {
    const g = c.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, `rgba(255,236,180,${0.5 * a})`); g.addColorStop(1, `rgba(255,250,220,${0.9 * a})`);
    c.strokeStyle = g; c.lineCap = 'round';
    for (const w of [90, 34, 8]) { c.lineWidth = w; c.globalAlpha = w === 90 ? 0.25 : w === 34 ? 0.5 : 0.9; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2 + 80, Math.min(ay, by) - 80, bx, by); c.stroke(); }
    c.globalAlpha = 1;
  };
  ctx.save(); ctx.globalCompositeOperation = 'screen'; beam(ctx, k); ctx.restore();
  fr.emissive((c) => beam(c, k));
}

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
    const cues = data?.cues || [];
    const wordsOf = (ids) => cues.filter((c) => ids.includes(c.id)).flatMap((c) => c.phrases.flatMap((p) => p.words));
    // the heron's beak moves only on the line where the voice says it is the heron
    const beakWords = wordsOf(['crane']);
    const voiceWords = wordsOf(['forbid']);
    const mouth = (ids) => lips(wordsOf(ids).map(([, start, end]) => ({ start, end })));
    const speak = {
      yudhishthira: mouth(['a-earth', 'a-wind', 'a-wonder', 'nakula-chosen', 'mothers', 'kindness']),
      yaksha: mouth(['ask', 'q-earth', 'q-wind', 'q-wonder', 'choose', 'why', 'all-live']),
      dharma: mouth(['dharma']),
    };
    // the house captions: each on-screen text with its cue's phrases and word timings
    const texts = (data?.timeline?.texts || []).map((tx) => ({ ...tx, ...(cues.find((q) => q.id === tx.id) || {}) }));
    const queen = humanoid({ id: 'kunti', female: true, skin: '#d6a86a', hair: { color: '#1d1611', length: 220 }, face: { tilak: 'dot', noseRing: true }, crown: { type: 'tiered', tiers: 2 }, garment: { color: '#777' } });
    const queen2 = humanoid({ id: 'madri', female: true, skin: '#e2b98a', hair: { color: '#1d1611', length: 220 }, face: { tilak: 'dot', noseRing: true }, crown: { type: 'tiered', tiers: 2 }, garment: { color: '#777' } });
    return {
      cues,
      lake: new Lake(7),
      forest: new Forest(21),
      rig,
      yaksha: humanoid(CAST.yaksha),
      dharma: humanoid(CAST.dharma),
      heron: heron(),
      speak,
      texts,
      voiceWords,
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
    fr.ctx.setTransform(1, 0, 0, 1, 0, 0);
    captions(fr.ctx, t, S.texts, caption);
  },
};

import { curtains as curtainsFn } from '../stage/curtain.mjs';
