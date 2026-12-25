// Great birds of prey on the pin rig, in two views: one standing in profile (raptor), and one on the wing,
// seen with both wings spread (raptorAloft). A plumage says how a bird is coloured and what it wears, so a
// bird is the same in both. Their wings are drawn feather by feather, so they can scorch and grow again:
//   pose.burn  0 whole .. 1 charred stubs     pose.grow  0 .. 1 new feathers coming in over the stubs
//   pose.open  (standing) 0 folded .. 1 raised and spread
//   pose.lift  (aloft) how far a wing is turned to us: 1 full, 0 edge on; pose.bend turns the wing's hand down
//   pose.beak  0 shut .. 1 open     pose.face { open, brow: 'calm' | 'sad' | 'stern' | 'lift', look }
import { Rig } from '../rig/rig.mjs';
import { INK, paint, topLight, curve, poly, line, limb } from '../rig/paint.mjs';
import { shade, rgba, tint, lerp, clamp, smooth, prng, DEG, TAU } from '../core/math.mjs';

const CHAR = '#241a18', GOLD = '#d9b04a';

/** One feather from (x, y) along `a` degrees (0 to the front, 90 down): a blade with its quill; ragged when burnt. */
function feather(c, x, y, a, len, w, col, o, { burnt = 0, tip = null, seed = 1 } = {}) {
  if (len < 4) return;
  c.save(); c.translate(x, y); c.rotate(a * DEG);
  if (burnt > 0.35) {
    const r = prng(seed), k = (r() - 0.5) * w * 0.7;
    poly(c, [[0, -w * 0.3], [len * 0.6, -w * 0.5], [len * (0.8 + r() * 0.2), -w * 0.34 + k], [len * 0.74, -w * 0.08], [len, w * 0.1 + k], [len * 0.78, w * 0.24], [len * (0.86 + r() * 0.1), w * 0.44], [len * 0.5, w * 0.48], [0, w * 0.3]]);
  } else { c.beginPath(); c.moveTo(0, -w * 0.3); c.bezierCurveTo(len * 0.4, -w * 0.62, len * 0.84, -w * 0.56, len, -w * 0.04); c.bezierCurveTo(len * 0.9, w * 0.52, len * 0.4, w * 0.6, 0, w * 0.3); c.closePath(); }
  let g = null;
  if (!o.mono) { g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, shade(col, 0.1)); g.addColorStop(0.66, col); g.addColorStop(1, tip ?? shade(col, -0.26)); }
  paint(c, col, o, { width: 2.3, grad: g });
  if (!o.mono) {
    line(c, [[len * 0.06, 0], [len * 0.9, -w * 0.02]], rgba(INK, 0.42), 1.5, o);
    if (len > 70) for (let k = 0; k < 4; k++) { const u = len * (0.36 + k * 0.13); line(c, [[u, 0], [u + w * 0.34, -w * 0.36]], rgba(INK, 0.16), 1.2, o); line(c, [[u, 0], [u + w * 0.34, w * 0.36]], rgba(INK, 0.16), 1.2, o); }
  }
  c.restore();
}

/** How one feather is at this moment: its length and colour, from what the fire took and what has come back. */
function state(P, pose, col, k, seed) {
  const burn = clamp(pose.burn ?? 0), grow = clamp((pose.grow ?? 0) * 1.6 - k * 0.6), r = prng(seed)();
  if (grow > 0) return { f: lerp(1 - 0.7 * burn, 1, smooth(grow)), col: tint(tint(col, CHAR, burn), shade(P.fresh ?? col, (r - 0.5) * 0.12), Math.min(1, grow * 2.2)), burnt: burn * (1 - Math.min(1, grow * 3)), tip: P.freshTip };
  const b = clamp(burn * 1.35 - k * 0.35);
  return { f: 1 - b * (0.6 + 0.16 * r), col: tint(col, shade(CHAR, r * 0.1), Math.min(1, b * 1.3)), burnt: b, tip: b > 0.2 ? '#0f0a0a' : null };
}

/** A spread wing: the shoulder at the origin, its span along +x, its leading edge up and its feathers hanging down. */
function spreadWing(c, P, pose, o, back = false) {
  const dim = (h) => (back ? shade(h, -0.2) : h), bend = pose.bend ?? 0, E = [96, -32], Wr = [222, -8 + bend * 0.5];
  const put = (x, y, a, len, w, col, k, seed) => { const s = state(P, pose, dim(col), k, seed); feather(c, x, y, a, len * s.f, w, s.col, o, { burnt: s.burnt, tip: s.tip, seed }); };
  const on = (u) => (u < 0.45 ? [lerp(0, E[0], u / 0.45), lerp(0, E[1], u / 0.45)] : [lerp(E[0], Wr[0], (u - 0.45) / 0.55), lerp(E[1], Wr[1], (u - 0.45) / 0.55)]);
  for (let i = 0; i < 10; i++) { const u = i / 9, [x, y] = on(0.04 + u * 0.9); put(x, y + 10, 104 - u * 20 + bend * 0.2, 176 + 34 * u, 38, P.flight, 0.5 - 0.4 * u, 20 + i); } // the secondaries
  for (let i = 0; i < 10; i++) { const u = 1 - i / 9; put(Wr[0] - 6 + 10 * (1 - u), Wr[1] + 4, 76 * u - 6 + bend * (1 - u * 0.4), 226 + 92 * Math.sin((1 - u) * 1.9 + 0.35), 36, P.flight, 0.1 * u, 40 + i); } // the primaries, a hand's fingers
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13 - row; i++) { const u = (i + 0.5 * (row % 2)) / 12.5, [x, y] = on(u * 0.98); put(x, y + 14 - row * 8, 92 - u * 26 + bend * 0.4 * u, 104 - row * 30, 34 - row * 4, row === 1 ? P.covert2 : P.covert, 0.72 + row * 0.12, 70 + row * 20 + i); }
  const burn = clamp(pose.burn ?? 0) * (1 - clamp((pose.grow ?? 0) * 2)), edge = tint(dim(P.coat), CHAR, burn * 0.7);
  curve(c, [[-16, -14], [44, -40], [96, -52], [160, -40], [226, -24 + bend * 0.5], [246, -4 + bend * 0.6], [226, 10 + bend * 0.5], [160, -6], [98, -12], [40, 6], [-10, 24]], true, 0.4); paint(c, edge, o, { width: 3, grad: o.mono ? null : topLight(c, edge, -52, 24, 0.2) });
  if (!o.mono) for (let i = 0; i < 9; i++) { const [x, y] = on(0.1 + i * 0.1); c.beginPath(); c.arc(x, y - 4, 9, 0.3, 2.8); c.strokeStyle = rgba(INK, 0.3); c.lineWidth = 1.6; c.stroke(); }
}

/** A wing folded along a standing bird's side, its points towards the tail. */
function foldedWing(c, P, pose, o, back = false) {
  const dim = (h) => (back ? shade(h, -0.22) : h);
  const put = (x, y, a, len, w, col, k, seed) => { const s = state(P, pose, dim(col), k, seed); feather(c, x, y, a, len * s.f, w, s.col, o, { burnt: s.burnt, tip: s.tip, seed }); };
  for (let i = 0; i < 7; i++) put(-18 - i * 3, 40 + i * 5, 122 - i * 3.4, 228 - i * 12, 34, P.flight, 0.1, 40 + i);
  for (let i = 0; i < 7; i++) put(26 - i * 9, 6 + i * 9, 100 + i * 4, 150 - i * 6, 34, P.flight, 0.4, 20 + i);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) put(38 - i * 13 - row * 2, -18 + i * 12 - row * 16, 92 + i * 5, 84 - row * 16, 34, row === 1 ? P.covert2 : P.covert, 0.7 + row * 0.1, 70 + row * 20 + i);
  const burn = clamp(pose.burn ?? 0) * (1 - clamp((pose.grow ?? 0) * 2)), edge = tint(dim(P.coat), CHAR, burn * 0.7);
  curve(c, [[46, -56], [58, -26], [44, 6], [8, 4], [-34, 40], [-54, 62], [-46, 16], [-10, -44], [22, -64]], true, 0.4); paint(c, edge, o, { width: 2.8, grad: o.mono ? null : topLight(c, edge, -60, 60, 0.18) });
}

/** Rows of small body feathers inside the current clip. */
function scales(c, box, col, o, step = 24) {
  if (o.mono) return;
  const [x0, y0, x1, y1] = box; let row = 0;
  for (let y = y0; y < y1; y += step * 0.72, row++) for (let x = x0 + (row % 2) * step * 0.5; x < x1; x += step) { c.beginPath(); c.arc(x, y, step * 0.5, 0.15, Math.PI - 0.15); c.strokeStyle = rgba(INK, 0.32); c.lineWidth = 1.7; c.stroke(); c.beginPath(); c.arc(x, y - 2, step * 0.4, 0.5, Math.PI - 0.5); c.strokeStyle = rgba(col, 0.5); c.lineWidth = 1.6; c.stroke(); }
}

const soot = (P, pose, col) => tint(col, CHAR, 0.34 * clamp(pose.burn ?? 0) * (1 - clamp(pose.grow ?? 0)));

/** The head in profile, facing +x, on a bare neck: a hooked beak, a heavy brow and a puppet's almond eye. */
const headPart = (P) => (c, p, pose, o) => {
  const f = pose.face ?? {}, open = clamp(f.open ?? 1), b = f.brow ?? 'calm', skin = soot(P, pose, P.skin);
  if (P.tuft) for (let k = 0; k < 4; k++) feather(c, -22 + k * 5, -24 - k * 4, 206 + k * 13, 62 - k * 7, 17, k % 2 ? shade(P.tuft, -0.12) : P.tuft, o);
  c.save(); c.rotate((pose.beak ?? 0) * 0.34); curve(c, [[20, 4], [56, 8], [72, 15], [58, 24], [22, 22]], true, 0.36); paint(c, shade(P.beak, -0.24), o, { width: 2.6 }); c.restore();
  curve(c, [[-34, 12], [-39, -14], [-22, -39], [8, -44], [34, -30], [42, -10], [32, 12], [8, 26], [-18, 26]], true, 0.42); paint(c, skin, o, { width: 3.2, grad: o.mono ? null : topLight(c, skin, -44, 26, 0.14) });
  curve(c, [[30, -28], [56, -30], [84, -16], [94, 8], [86, 34], [78, 14], [58, 8], [28, 10]], true, 0.36); paint(c, P.beak, o, { width: 3, grad: o.mono ? null : topLight(c, P.beak, -30, 30, 0.2) });
  if (o.mono) return P.crown ? coronet(c, P, o) : null;
  c.beginPath(); c.ellipse(48, -15, 5.4, 2.8, 0.35, 0, TAU); c.fillStyle = rgba(INK, 0.8); c.fill();
  line(c, [[30, 8], [58, 7], [77, 14]], rgba(INK, 0.7), 2, o);
  for (let k = 0; k < 3; k++) line(c, [[-26 + k * 7, 4 + k * 6], [-14 + k * 7, 8 + k * 5]], rgba(INK, 0.3), 1.8, o);
  const ex = 13, ey = -14;
  if (open < 0.16) { c.beginPath(); c.moveTo(ex - 14, ey); c.quadraticCurveTo(ex, ey + 6, ex + 13, ey + 1); c.strokeStyle = INK; c.lineWidth = 3.4; c.lineCap = 'round'; c.stroke(); } else {
    const h = 9.5 * open, lids = () => { c.beginPath(); c.moveTo(ex - 15, ey); c.quadraticCurveTo(ex - 2, ey - h * 1.7, ex + 14, ey + 1); c.quadraticCurveTo(ex, ey + h * 1.25, ex - 15, ey); c.closePath(); };
    lids(); c.fillStyle = '#efe6cc'; c.fill(); c.save(); lids(); c.clip(); const px = ex + (f.look ?? 0.4) * 5, py = ey + (f.lookY ?? 0) * 3; c.beginPath(); c.arc(px, py, 7.4, 0, TAU); c.fillStyle = P.eye ?? '#b8741e'; c.fill(); c.beginPath(); c.arc(px, py, 3.7, 0, TAU); c.fillStyle = '#120c08'; c.fill(); c.beginPath(); c.arc(px - 2, py - 3, 1.5, 0, TAU); c.fillStyle = '#fff6dc'; c.fill(); c.restore();
    lids(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
  }
  const [q0, q1, up] = b === 'sad' ? [3, -7, 0] : b === 'stern' ? [-5, 5, 2] : b === 'lift' ? [-6, -6, -5] : [2, -5, -2];
  c.beginPath(); c.moveTo(-6, -26 + q0 + up); c.quadraticCurveTo(12, -39 + up, 34, -27 + q1 + up); c.strokeStyle = INK; c.lineWidth = 5.4; c.lineCap = 'round'; c.stroke();
  if (P.crown) coronet(c, P, o);
};

/** A small gold mukuta: a beaded band, two narrowing tiers set with a stone and a bud at the top. */
function coronet(c, P, o) {
  c.save(); c.translate(-4, -37); c.rotate(-0.13);
  const gold = (pts) => { poly(c, pts); paint(c, P.crown, o, { width: 2.6, grad: o.mono ? null : topLight(c, P.crown, -64, 4, 0.22) }); };
  curve(c, [[-9, -44], [-11, -56], [0, -76], [11, -56], [9, -44]], true, 0.4); paint(c, P.crown, o, { width: 2.4 });
  gold([[-15, -24], [-11, -46], [11, -46], [15, -24]]); gold([[-23, -2], [-18, -26], [18, -26], [23, -2]]);
  poly(c, [[-28, -5], [28, -5], [28, 7], [-28, 7]]); paint(c, shade(P.crown, -0.08), o, { width: 2.4 });
  if (!o.mono) { c.beginPath(); c.arc(1, -14, 6.4, 0, TAU); paint(c, P.jewel ?? '#b8322a', o, { width: 1.8 }); c.beginPath(); c.arc(0, -35, 4, 0, TAU); paint(c, P.jewel ?? '#b8322a', o, { width: 1.5 }); for (let x = -22; x <= 22; x += 11) { c.beginPath(); c.arc(x, 1, 2.6, 0, TAU); c.fillStyle = '#f6ecc8'; c.fill(); } }
  c.restore();
}

/** The collar of long loose feathers at the foot of the neck, and a bead necklace if the bird wears one. */
function ruff(c, P, pose, o, n = 11) {
  const col = soot(P, pose, P.ruff);
  for (const [r, w, k] of [[64, 26, 0], [46, 22, 0.08]]) for (let i = 0; i < n; i++) feather(c, 0, 0, 180 - (i / (n - 1)) * 180 + (k ? 8 : 0), r, w, shade(col, k - (i % 2) * 0.06), o);
  if (o.mono || !P.beads) return;
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12); c.beginPath(); c.arc(Math.cos(a) * 45, Math.sin(a) * 42 + 4, 5, 0, TAU); paint(c, i === 6 ? '#b8322a' : P.beads, o, { width: 1.7 }); }
}

const talons = (c, P, o, s = 1) => { for (const [x, y] of [[36, 6], [22, 11], [-18, 8]]) { curve(c, [[-3 * s, -6], [x * 0.6 * s, -5 + y * 0.3], [x * s, y], [x * 0.92 * s, y + 7], [x * 0.4 * s, y * 0.6 + 4], [-3 * s, 5]], true, 0.4); paint(c, P.leg, o, { width: 2.2 }); poly(c, [[x * 0.92 * s, y - 2], [x * 1.3 * s, y + 9], [x * 0.86 * s, y + 7]]); paint(c, '#2b2420', o, { width: 1.4 }); } };

/** ends: the points its body comes to, crown to claws, wings aside. */
const finish = (parts, P, id, rest, look, ends, reach = 760) => { const rig = new Rig(parts); rig.rest = { j: rest }; rig.bird = id; rig.look = look; rig.ends = ends; rig.reach = reach; return rig; };

/** A great bird standing in profile, facing +x: about 560 units from its feet to its brow. The hip is the origin. */
export function raptor(id, P) {
  const raised = (back) => (c, p, pose, o) => {
    const k = clamp(pose.open ?? 0); if (k < 0.12) return foldedWing(c, P, pose, o, back);
    c.rotate((-118 + (back ? 22 : 0)) * DEG); c.scale(lerp(0.45, 1, k), -lerp(0.35, 1, k) * (pose.lift ?? 1)); spreadWing(c, P, pose, o, back);
  };
  const leg = (n, x, z, dark) => [
    { id: `u${n}`, parent: 'body', at: [x, 34], z, draw: (c, p, pose, o) => { const col = soot(P, pose, dark ? shade(P.coat, -0.2) : P.coat); curve(c, [[-34, -26], [30, -28], [36, 10], [22, 52], [14, 86], [-12, 86], [-26, 46], [-40, 8]], true, 0.4); paint(c, col, o, { grad: o.mono ? null : topLight(c, col, -26, 86, 0.16) }); if (!o.mono) for (let k = 0; k < 5; k++) line(c, [[-22 + k * 10, 20 + (k % 2) * 8], [-16 + k * 7, 62 + (k % 2) * 8]], rgba(INK, 0.28), 1.8, o); } },
    { id: `l${n}`, parent: `u${n}`, at: [0, 82], z: z + 0.05, draw: (c, p, pose, o) => { limb(c, 54, 19, 15, dark ? shade(P.leg, -0.2) : P.leg, o); if (!o.mono) { for (let k = 0; k < 4; k++) line(c, [[-7, 12 + k * 10], [7, 14 + k * 10]], rgba(INK, 0.35), 1.6, o); if (P.anklet) { c.beginPath(); c.rect(-11, 34, 22, 9); paint(c, P.anklet, o, { width: 1.8 }); } } } },
    { id: `f${n}`, parent: `l${n}`, at: [0, 58], z: z + 0.1, draw: (c, p, pose, o) => talons(c, P, o), contacts: [[0, 14], [36, 14]] },
  ];
  const chest = [[62, -214], [106, -150], [112, -72], [76, 4], [14, 54], [-54, 58], [-98, 36], [-84, -30], [-46, -122], [4, -204]];
  return finish([
    { id: 'tail', parent: 'body', at: [-74, 18], z: 2, draw: (c, p, pose, o) => { for (let i = 0; i < 6; i++) { const s = state(P, { burn: (pose.burn ?? 0) * 0.55, grow: pose.grow }, i % 2 ? P.flight : shade(P.flight, -0.08), 0.3, 90 + i); feather(c, i * 3, i * 4, 146 - i * 7, 176 * s.f, 36, s.col, o, { burnt: s.burnt, tip: s.tip, seed: 90 + i }); } } },
    { id: 'wingB', parent: 'body', at: [22, -122], z: 1, draw: raised(true) },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => { const col = soot(P, pose, P.coat); curve(c, chest, true, 0.4); paint(c, col, o, { width: 3.4, grad: o.mono ? null : topLight(c, col, -210, 60, 0.18) }); if (o.mono) return; c.save(); curve(c, chest, true, 0.4); c.clip(); scales(c, [-100, -200, 120, 70], P.covert2, o); c.restore(); }, contacts: [[20, 58], [-60, 58]] },
    { id: 'neck', parent: 'body', at: [40, -190], z: 6, draw: (c, p, pose, o) => { const col = soot(P, pose, P.skin); curve(c, [[-32, -6], [-25, 46], [-20, 92], [20, 94], [27, 46], [32, -6]], true, 0.4); paint(c, col, o, { width: 3, grad: o.mono ? null : topLight(c, col, 0, 94, 0.1) }); if (!o.mono) for (const y of [34, 50, 66]) line(c, [[-14, y], [14, y + 3]], rgba(INK, 0.22), 1.8, o); } },
    { id: 'head', parent: 'neck', at: [0, 92], z: 7, draw: headPart(P), contacts: [[0, -40], [40, 0]] },
    { id: 'ruff', parent: 'body', at: [42, -196], z: 6.5, draw: (c, p, pose, o) => { c.rotate(-0.18); ruff(c, P, pose, o); } },
    ...leg('B', -26, 3, true), ...leg('F', 18, 6, false),
    { id: 'wingF', parent: 'body', at: [4, -118], z: 8, draw: raised(false) },
  ], P, id, { neck: 200, head: -200 }, [6, -10, 46], [['head', [0, -105]], ['body', [112, -72]], ['body', [-98, 36]], ['fF', [36, 14]], ['fB', [0, 14]]], 1000);
}

/** The same bird on the wing, seen from below: both wings spread to the sides, the head turned to +x. The breast is the origin. */
export function raptorAloft(id, P) {
  const wing = (m) => (c, p, pose, o) => { c.scale(m, pose.lift ?? 1); spreadWing(c, P, pose, o, m < 0 && !!pose.turned); };
  const body = [[-40, -116], [40, -116], [66, -50], [60, 30], [34, 102], [0, 128], [-34, 102], [-60, 30], [-66, -50]];
  return finish([
    { id: 'tail', parent: 'body', at: [0, 88], z: 1, draw: (c, p, pose, o) => { for (const i of [-3, 3, -2, 2, -1, 1, 0]) { const s = state(P, { burn: (pose.burn ?? 0) * 0.6, grow: pose.grow }, i % 2 ? P.flight : shade(P.flight, -0.08), 0.4, 93 + i); feather(c, i * 9, 0, 90 - i * 11, (186 - Math.abs(i) * 9) * s.f, 40, s.col, o, { burnt: s.burnt, tip: s.tip, seed: 93 + i }); } } },
    { id: 'wingL', parent: 'body', at: [-40, -66], z: 3, draw: wing(-1) },
    { id: 'wingR', parent: 'body', at: [40, -66], z: 3, draw: wing(1) },
    { id: 'footL', parent: 'body', at: [-24, 94], z: 4, draw: (c, p, pose, o) => { limb(c, 34, 20, 13, soot(P, pose, P.coat), o); c.translate(0, 38); c.rotate(0.9); talons(c, P, o, 0.72); } },
    { id: 'footR', parent: 'body', at: [24, 94], z: 4, draw: (c, p, pose, o) => { limb(c, 34, 20, 13, soot(P, pose, P.coat), o); c.translate(0, 38); c.rotate(0.9); talons(c, P, o, 0.72); } },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => { const col = soot(P, pose, P.coat); curve(c, body, true, 0.4); paint(c, col, o, { width: 3.4, grad: o.mono ? null : topLight(c, col, -110, 124, 0.18) }); if (o.mono) return; c.save(); curve(c, body, true, 0.4); c.clip(); scales(c, [-70, -100, 70, 130], P.covert2, o); c.restore(); }, contacts: [[0, 128]] },
    { id: 'neck', parent: 'body', at: [0, -100], z: 6, draw: (c, p, pose, o) => { const col = soot(P, pose, P.skin); limb(c, 66, 50, 40, col, o); } },
    { id: 'head', parent: 'neck', at: [0, 74], z: 7, draw: headPart(P) },
    { id: 'ruff', parent: 'body', at: [0, -108], z: 6.5, draw: (c, p, pose, o) => ruff(c, P, pose, o) },
  ], P, id, { neck: 184, head: -184 }, [6, -10, 46], [['head', [0, -105]], ['body', [-66, -50]], ['body', [66, -50]], ['tail', [0, 186]]]);
}

/** A wingbeat for one on the wing: the wings row down and are drawn up, the body riding on them. power 0 gliding .. 1. */
export function beat(phase, power = 1) {
  const s = Math.sin(phase * TAU), up = -26 * s * power - 8;
  return { j: { wingR: up, wingL: -up, neck: 184 + 3 * s, head: -184 }, lift: 1 - 0.3 * power * Math.max(0, Math.cos(phase * TAU)), bend: 14 - 20 * s * power, bob: 16 * s * power };
}

export const CROWN_GOLD = GOLD;
