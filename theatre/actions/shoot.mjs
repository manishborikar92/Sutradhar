// Archery. The archer takes an arrow from the quiver, lays it on the string, draws to the cheek and
// looses; the arrow leaves the bow, flies point first and lands on the one it was aimed at. Works
// facing either way, at any size.
//
//   const duel = shoot({ by: arjuna, to: hunter, releases: [0.5, 1.35, 2.2], after: 'break' });
//   duel.draw(fr, t);                 // both of them, and every arrow
//   duel.draw(fr, t, { only: 'to' }); // a shot of the one aimed at: the archer is out of the frame
import { prng, drift, TAU } from '../core/math.mjs';
import { INK, paint } from '../rig/paint.mjs';
import { reach } from '../rig/reach.mjs';
import { thing, act } from '../stage/facts.mjs';
import { seg, between, poseOf, put, chestOf, unit, PALM, clamp, lerp, flight } from './common.mjs';

/** Seconds an arrow takes from the quiver to the string's release, and in the air. */
export const CYCLE = 0.85, FLIGHT = 0.42;
const SHAFT = 184 * 1.2; // an arrow's length in the archer's units
const WEIGHT = 300; // how much its path bends

/** by, to: players (common.mjs). releases: when each arrow leaves the string, CYCLE apart or more.
 * mark: a stage point to hit in place of the chest of `to`. drawn: when the first
 * arrow is taken, to hold the bow full until it is loosed. after: what an arrow does when it lands,
 * 'break' (snaps and falls), 'stick' or 'gone'. */
export function shoot({ by, to = null, mark = null, releases, drawn = releases[0] - CYCLE, after = 'gone', air = FLIGHT }) {
  const aim = (r) => mark ?? chestOf(to, r + air);
  const memo = new Map();
  const archer = (t) => { if (!memo.has(t)) { if (memo.size > 40) memo.clear(); memo.set(t, bowman(by, t, releases, aim, drawn)); } return memo.get(t); };
  const arrows = (t) => releases.flatMap((r, i) => {
    if (t < r) return [];
    const a = archer(r - 1e-4), target = aim(r), q = t - r, L = SHAFT * a.u;
    if (q < air) { const f = flight(a.held.tip, target, q, air, WEIGHT * a.u); return [{ id: i + 1, state: 'air', tip: f.at, v: f.v, a: f.a, L, u: a.u, from: a.held.tip, target }]; }
    const f = flight(a.held.tip, target, air, air, WEIGHT * a.u);
    if (after === 'stick') return [{ id: i + 1, state: 'stuck', tip: target, a: f.a, L, u: a.u, target }];
    return after === 'break' ? [{ id: i + 1, state: 'broken', hit: q - air, target, u: a.u, pieces: snapped(i, q - air, target, (to ?? by).ground, a) }] : [];
  });
  return {
    archer, arrows,
    /** The same as shadows on a cloth (sets/shadowplay.mjs silhouette): `mono` is the shadows' colour. */
    shadows(c, t, o) {
      const A = archer(t);
      if (to) to.rig.draw(c, poseOf(to, t), o);
      armed(by.rig, A, 0).draw(c, A.pose, o);
      if (A.held) drawArrow(c, A.held.tip, A.held.a, A.u, null, o.mono);
      for (const a of arrows(t)) if (a.state === 'broken') { for (const p of a.pieces) drawArrow(c, [p.x, p.y], p.a, a.u, p.n, o.mono); } else drawArrow(c, a.tip, a.a, a.u, null, o.mono);
    },
    draw(fr, t, { only = null } = {}) {
      const c = fr.ctx, A = archer(t), flying = arrows(t), tag = (n) => `${by.id}-arrow-${n}`;
      for (const a of flying) if (a.state === 'broken') { for (const p of a.pieces) drawArrow(c, [p.x, p.y], p.a, a.u, p.n); struck(c, a); }
      if (to && only !== 'by') put(fr, to, poseOf(to, t));
      if (only !== 'to') {
        put(fr, by, A.pose, armed(by.rig, A, releases.filter((r) => t >= r).length));
        thing(fr, { id: `${by.id}-bow`, kind: 'bow', where: 'hand', by: by.id, tip: A.grip, tail: A.grip });
        if (A.held) thing(fr, { id: tag(A.n), kind: 'arrow', where: 'hand', by: by.id, to: to?.id, tip: A.held.tip, tail: A.held.tail, a: A.held.a });
      }
      for (const a of flying) {
        if (a.state === 'broken') continue;
        if (a.state === 'air') trail(c, a);
        drawArrow(c, a.tip, a.a, a.u);
        if (a.state === 'air') thing(fr, { id: tag(a.id), kind: 'arrow', where: 'air', by: by.id, to: to?.id, tip: a.tip, tail: [a.tip[0] - Math.cos(a.a) * a.L, a.tip[1] - Math.sin(a.a) * a.L], a: a.a, v: a.v, target: a.target });
      }
      const waits = t > drawn + CYCLE && t < releases[0] - 0.1; // drawn full and held: aim taken, nothing done yet
      if (t >= drawn && t < releases.at(-1) + air) act(fr, { kind: waits ? 'aim' : 'shoot', by: by.id, to: to?.id ?? null });
    },
  };
}

/** The archer's body, bow and string at t. */
function bowman(by, t, releases, aim, drawn) {
  const { rig, flip } = by, m = flip ? -1 : 1;
  const n = releases.findIndex((r) => t < r), next = releases[n], last = releases.findLast((r) => t >= r);
  const q = next == null ? 0 : n === 0 ? Math.min(t - drawn, CYCLE) : t - (next - CYCLE), since = last == null ? 9 : t - last;
  let pose = { t, j: { thighB: 15, thighF: -19, shinB: 2, shinF: 3, torso: -3 + drift(4, t, 0.3), head: 2 + drift(6, t, 0.25) * 1.5 }, hands: { F: 'fist', B: 'fist' }, hold: { F: null, B: null }, face: { brow: 'stern', look: 1, open: 0.9, ...by.face }, root: { x: by.x, y: 0, scale: by.scale, flip } };
  pose = rig.plant(pose, by.ground);
  const u = unit(rig, pose), sh = rig.point(pose, 'torso', [2, -140]), target = aim(next ?? last);
  const dir = Math.atan2(target[1] - sh[1], target[0] - sh[0]) - 0.012 * m; // a little above, for the fall of its flight
  const on = (d, up = 0) => [sh[0] + (Math.cos(dir) * d + Math.sin(dir) * up * m) * u, sh[1] + (Math.sin(dir) * d - Math.cos(dir) * up * m) * u];
  const quiver = rig.point(pose, 'torso', [-74, -196]), shaft = rig.point(pose, 'torso', [-112, -172]);
  // the draw: 0 the string at rest, 1 at the cheek; between arrows the bow comes back to the chest
  const draw = next == null ? 0 : seg(q, 0.42, 0.7), open = next == null ? 0.35 : q < 0.42 ? lerp(1, 0, seg(q, 0.1, 0.32)) : draw;
  const grip = on(lerp(128, 206, open)), nock = on(lerp(lerp(128, 206, open) - 46, 14, draw));
  const dip = (p, k) => [p[0], p[1] + Math.sin(k * Math.PI) * 40 * u];
  let hand, state;
  if (next == null || q < 0.08) { hand = on(4, 6 - 10 * clamp(since / 0.08)); state = 'loose'; }
  else if (q < 0.24) { const k = seg(q, 0.08, 0.24); hand = dip(between(on(4, -4), shaft, k), k); state = 'to the quiver'; }
  else if (q < 0.42) { const k = seg(q, 0.24, 0.42); hand = dip(between(shaft, nock, k), k); state = 'from the quiver'; }
  else { hand = nock; state = 'draws'; }
  pose = reach(rig, reach(rig, pose, 'F', grip), 'B', hand);
  const hB = rig.point(pose, 'handB', PALM), hF = rig.point(pose, 'handF', PALM), taking = state === 'from the quiver';
  let held = null;
  if (taking || state === 'draws') {
    const local = lerp(-1.9, Math.atan2(Math.sin(dir), Math.cos(dir) * m), seg(q, 0.24, 0.42)); // from upright in the quiver to the aim
    const a = taking ? Math.atan2(Math.sin(local), Math.cos(local) * m) : Math.atan2(hF[1] - hB[1], hF[0] - hB[0]);
    held = { tail: hB, a, tip: [hB[0] + Math.cos(a) * SHAFT * u, hB[1] + Math.sin(a) * SHAFT * u] };
  }
  return { pose, u, m, n: n + 1, dir, grip: hF, state, draw, string: state === 'draws' ? hB : null, held, quiver, since };
}

/** The archer's rig with the bow and the arrow in it, in the order they lie: quiver, body, bow, arrow,
 * and the arm that draws over them all. */
function armed(rig, A, shot) {
  const ARM = new Set(['armB', 'foreB', 'handB']), REST = new Set(rig.parts.map((p) => p.id).filter((id) => !ARM.has(id)));
  const it = Object.create(rig);
  it.draw = (c, pose, o = {}) => {
    if (!o.mono) { drawQuiver(c, A, Math.max(2, 6 - shot)); if (A.state === 'from the quiver') drawArrow(c, A.held.tip, A.held.a, A.u); }
    rig.draw(c, pose, { ...o, hide: ARM });
    drawBow(c, A, o.mono);
    if (!o.mono && A.string) drawArrow(c, A.held.tip, A.held.a, A.u);
    rig.draw(c, pose, { ...o, hide: REST });
  };
  return it;
}

/**
 * A rain of arrows from an archer out of the frame, on one who is in it: every `gap` seconds one flies
 * in, strikes the body below the face and snaps; the pieces pile up at the feet. by: the archer's id.
 * from: how far off they come, in the picture's widths.
 */
export function volley({ by, to, start, end, gap = 0.15, from = 1.1, air = 0.36, seed = 7 }) {
  const m = to.flip ? 1 : -1, r = prng(seed), shots = []; // m: the way they fly
  for (let k = 0, at = start; at < end; k++, at += gap * (0.6 + r() * 0.8)) shots.push({ k, at, spot: [18 + r() * 34, -112 + r() * 128], rise: (r() - 0.5) * 60 });
  const arrow = (s, t) => {
    const p = poseOf(to, s.at + air), u = unit(to.rig, p), target = to.rig.point(p, 'torso', s.spot), P = [target[0] - m * 900 * from, target[1] + s.rise * u], q = t - s.at;
    if (q < air) { const f = flight(P, target, q, air, WEIGHT * u); return { ...s, state: 'air', tip: f.at, v: f.v, a: f.a, u, from: P, target }; }
    const f = flight(P, target, air, air, WEIGHT * u);
    return { ...s, state: 'broken', hit: q - air, target, u, pieces: snapped(s.k + 40, q - air, target, to.ground, { u, m, dir: f.a }) };
  };
  return {
    draw(fr, t) {
      const c = fr.ctx, all = shots.filter((s) => t >= s.at).map((s) => arrow(s, t));
      for (const a of all) if (a.state === 'broken') for (const p of a.pieces) if (p.y < to.ground) drawArrow(c, [p.x, p.y], p.a, a.u, p.n);
      put(fr, to, poseOf(to, t));
      for (const a of all) {
        if (a.state === 'broken') { for (const p of a.pieces) if (p.y >= to.ground) drawArrow(c, [p.x, p.y], p.a, a.u, p.n); struck(c, a, m); continue; }
        trail(c, a); drawArrow(c, a.tip, a.a, a.u);
        const L = SHAFT * a.u;
        thing(fr, { id: `${by}-rain-${a.k}`, kind: 'arrow', where: 'air', by, to: to.id, tip: a.tip, tail: [a.tip[0] - Math.cos(a.a) * L, a.tip[1] - Math.sin(a.a) * L], a: a.a, v: a.v, target: a.target });
      }
    },
  };
}

/** An arrow that strikes and snaps: two pieces fall at the feet of the one it hit, and stay. */
function snapped(i, k, target, ground, a) {
  const rnd = prng(400 + i), u = a.u;
  return [0, 1].map((n) => {
    const vx = -a.m * (40 + rnd() * 130 + n * 60) * u, vy = -(60 + rnd() * 160) * u, g = 3000 * u, y1 = ground + (8 + rnd() * 60) * u, w = (rnd() - 0.5) * 9;
    const land = (-vy + Math.sqrt(vy * vy + 2 * g * (y1 - target[1]))) / g, z = Math.min(k, land), rest = (rnd() - 0.5) * 0.5 + Math.PI * Math.round((a.dir + w * land) / Math.PI);
    return { n, x: target[0] + vx * z, y: target[1] + vy * z + 0.5 * g * z * z, a: k >= land ? rest : a.dir + w * z };
  });
}

/** The flash where something strikes: a.hit seconds ago, at a.target; m: the way it came. */
export function struck(c, a, m = 1) {
  const q = a.hit / 0.16, u = a.u;
  if (q >= 1) return;
  c.save(); c.globalCompositeOperation = 'screen'; c.strokeStyle = `rgba(255,236,190,${1 - q})`; c.lineWidth = 3 * u;
  for (let k = 0; k < 7; k++) {
    const an = m > 0 ? 2.2 + k * 0.32 : 0.94 - k * 0.32, r = [16, 30 + 46 * q].map((x) => x * u);
    c.beginPath(); c.moveTo(a.target[0] + Math.cos(an) * r[0], a.target[1] + Math.sin(an) * r[0]); c.lineTo(a.target[0] + Math.cos(an) * r[1], a.target[1] + Math.sin(an) * r[1]); c.stroke();
  }
  c.restore();
}

function trail(c, a) {
  const n = [Math.cos(a.a), Math.sin(a.a)], u = a.u, L = Math.min(330 * u, Math.hypot(a.tip[0] - a.from[0], a.tip[1] - a.from[1])) + 60 * u;
  const p = [a.tip[0] - n[0] * L, a.tip[1] - n[1] * L], q = [a.tip[0] - n[0] * 150 * u, a.tip[1] - n[1] * 150 * u], g = c.createLinearGradient(...p, ...q);
  g.addColorStop(0, 'rgba(255,226,170,0)'); g.addColorStop(1, 'rgba(255,226,170,0.55)');
  c.save(); c.strokeStyle = g; c.lineWidth = 5 * u; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); c.restore();
}

/** An arrow by its point; `piece` draws one half of a broken one. */
export function drawArrow(c, tip, a, u, piece = null, mono = null) {
  c.save(); c.translate(...tip); c.rotate(a); c.scale(1.2 * u, 1.2 * u); c.translate(piece == null ? -34 : piece ? 26 : -74, 0);
  const x0 = piece === 0 ? -56 : -150, x1 = piece === 1 ? -66 : 0;
  c.lineCap = 'round'; c.strokeStyle = mono || INK; c.lineWidth = 8; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x1, 0); c.stroke(); c.strokeStyle = mono || '#d8ae62'; c.lineWidth = 4.4; c.stroke();
  if (piece !== 1) { c.beginPath(); c.moveTo(34, 0); c.lineTo(-6, -11); c.lineTo(2, 0); c.lineTo(-6, 11); c.closePath(); paint(c, '#e9e2cc', { mono }, { width: 2.4 }); }
  if (piece !== 0) for (const q of [-1, 1]) { c.beginPath(); c.moveTo(-150, 0); c.lineTo(-162, q * 13); c.lineTo(-122, q * 11); c.lineTo(-108, 0); c.closePath(); paint(c, '#d9d0b8', { mono }, { width: 2 }); }
  c.restore();
}

function drawBow(c, { u, dir, grip, string, since, draw }, mono) {
  const buzz = since < 0.16 ? Math.sin(since * 190) * 7 * (1 - since / 0.16) : 0, bend = string ? draw : 0; // the string hums after a shot
  const P = (x, y) => [grip[0] + (Math.cos(dir) * x - Math.sin(dir) * y) * u, grip[1] + (Math.sin(dir) * x + Math.cos(dir) * y) * u], tip = (k) => P(-46 - 26 * bend, k * (150 - 14 * bend));
  const line = (path, color, w) => { path(); c.strokeStyle = mono || color; c.lineWidth = w * u; c.stroke(); };
  const cord = () => { c.beginPath(); c.moveTo(...tip(-1)); c.lineTo(...(string || P(-46 + buzz, 0))); c.lineTo(...tip(1)); };
  const limb = () => { c.beginPath(); c.moveTo(...tip(-1)); c.quadraticCurveTo(...P(18, -92), ...P(0, -20)); c.lineTo(...P(0, 20)); c.quadraticCurveTo(...P(18, 92), ...tip(1)); };
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  line(cord, 'rgba(30,18,8,0.8)', 3.4); if (!mono) line(cord, '#fbeccb', 1.7);
  line(limb, INK, 11);
  if (!mono) {
    line(limb, '#d9a441', 7.4);
    for (const k of [-1, 1]) for (const z of [0.36, 0.62]) { c.beginPath(); c.arc(...P(9 * (1 - z), k * 150 * z), 3.6 * u, 0, TAU); c.fillStyle = '#6b4520'; c.fill(); }
    line(() => { c.beginPath(); c.moveTo(...P(0, -17)); c.lineTo(...P(0, 17)); }, '#5b3a1c', 9);
  }
  c.restore();
}

function drawQuiver(c, { quiver, u, m }, left) {
  c.save(); c.translate(...quiver); c.scale(u * m, u); c.rotate(-0.42);
  for (let i = 0; i < left; i++) { c.save(); c.translate(-13 + i * 6.5, 2 - (i % 2) * 7); c.beginPath(); c.moveTo(-4, -2); c.lineTo(-5, -22); c.lineTo(0, -28); c.lineTo(5, -22); c.lineTo(4, -2); c.closePath(); c.fillStyle = '#d9d0b8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); c.restore(); }
  c.beginPath(); c.moveTo(-19, 0); c.lineTo(19, 0); c.lineTo(14, 128); c.lineTo(-14, 128); c.closePath(); paint(c, '#7a3f22', {}, { width: 2.6 });
  for (const y of [8, 108]) { c.fillStyle = '#d9a441'; c.fillRect(-18 + y * 0.03, y, 36 - y * 0.06, 9); }
  c.restore();
}
