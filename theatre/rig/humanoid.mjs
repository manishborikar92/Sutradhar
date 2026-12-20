// The humanoid puppet: frontal chest, profile head and feet, every limb a separate piece on a pin.
// One rig serves every man, god and giant; an identity (cast/*.mjs) says how each is cut and
// painted. The figure faces right (+x); y points down; the pelvis is the origin.
import { Rig } from './rig.mjs';
import { INK, paint, topLight, limb, pin, band, dots, poly, curve, line } from './paint.mjs';
import { shade, rgba } from '../core/math.mjs';

const GOLD = '#e2b13a';
const GOLD_D = '#b07a1c';

function hand(ctx, kind, skin, opts) {
  // a hand hangs from the wrist pin (0,0) along +y
  if (kind === 'fist') {
    ctx.beginPath();
    ctx.ellipse(0, 13, 12, 14, 0, 0, Math.PI * 2);
    paint(ctx, skin, opts);
    if (!opts.mono) {
      line(ctx, [[-6, 8], [6, 8]], rgba(INK, 0.6), 1.6, opts);
      line(ctx, [[-6, 14], [6, 14]], rgba(INK, 0.6), 1.6, opts);
    }
    return;
  }
  // open hand: palm and fingers together, thumb out to the front
  curve(ctx, [[-9, 0], [-11, 14], [-9, 30], [-3, 36], [4, 35], [9, 28], [10, 12], [8, 0]]);
  paint(ctx, skin, opts);
  curve(ctx, [[8, 6], [17, 10], [19, 17], [12, 18], [7, 14]], true);
  paint(ctx, skin, opts, { width: 2.6 });
  if (!opts.mono) {
    line(ctx, [[-3, 22], [-3, 33]], rgba(INK, 0.55), 1.4, opts);
    line(ctx, [[2, 22], [2, 34]], rgba(INK, 0.55), 1.4, opts);
  }
}

function foot(ctx, skin, opts, gold) {
  curve(ctx, [[-9, -4], [-13, 8], [-6, 14], [22, 15], [40, 14], [42, 8], [30, 2], [12, -2], [6, -10], [-6, -10]]);
  paint(ctx, skin, opts);
  if (gold && !opts.mono) {
    ctx.beginPath();
    ctx.rect(-10, -9, 18, 6);
    ctx.fillStyle = GOLD; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  }
}

function crownTiered(ctx, c, opts) {
  const tiers = c.tiers ?? 4;
  const col = c.color || GOLD;
  // plume behind
  if (c.plume) {
    ctx.save();
    ctx.translate(-20, -74);
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.rotate((-50 - k * 22) * Math.PI / 180);
      poly(ctx, [[0, 0], [-6, -22], [0, -34], [6, -22]]);
      paint(ctx, c.plume, opts, { width: 2.2 });
      ctx.restore();
    }
    ctx.restore();
  }
  // band
  poly(ctx, [[-28, -60], [-26, -74], [30, -74], [32, -60]]);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -74, -60, 0.15) });
  dots(ctx, [[-22, -67], [28, -67]], 8, 2.4, c.jewel || '#b8322a', opts);
  // tiers
  let y = -74, w0 = 54, x0 = 2;
  for (let k = 0; k < tiers; k++) {
    const h = 11 - k * 0.6;
    const w1 = w0 * (k === tiers - 1 ? 0.62 : 0.84);
    poly(ctx, [[x0 - w0 / 2, y], [x0 - w1 / 2, y - h], [x0 + w1 / 2, y - h], [x0 + w0 / 2, y]]);
    paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, y - h, y, 0.18), width: 2.6 });
    if (!opts.mono) dots(ctx, [[x0 - w1 / 2 + 5, y - h / 2], [x0 + w1 / 2 - 4, y - h / 2]], 7, 1.7, k % 2 ? '#fff1c4' : '#b8322a', opts);
    y -= h; w0 = w1;
  }
  // finial
  poly(ctx, [[x0 - 6, y], [x0, y - 16], [x0 + 6, y]]);
  paint(ctx, col, opts, { width: 2.4 });
}

function crownFlame(ctx, c, opts) {
  // a giant's crown: a gold band with flame points
  const col = c.color || GOLD;
  const pts = [[-30, -58]];
  const n = 6;
  for (let k = 0; k <= n; k++) {
    const x = -30 + (k / n) * 62;
    pts.push([x - 4, -78]);
    pts.push([x + 1, -100 - (k % 2 ? 0 : 12) - (k === 3 ? 16 : 0)]);
  }
  pts.push([32, -58]);
  poly(ctx, pts);
  paint(ctx, col, opts, { grad: opts.mono ? null : topLight(ctx, col, -110, -58, 0.2) });
  poly(ctx, [[-30, -58], [-30, -72], [32, -72], [32, -58]]);
  paint(ctx, shade(col, -0.1), opts, { width: 2.4 });
  dots(ctx, [[-24, -65], [28, -65]], 9, 3, c.jewel || '#c03a24', opts);
}

function hairFall(ctx, h, opts) {
  // long hair from the back of the head down over the back
  const len = h.length ?? 40;
  curve(ctx, [[-12, -72], [-32, -52], [-38, -16], [-40, len * 0.5], [-36, len], [-28, len + 2], [-24, len * 0.5], [-20, 0], [-8, -38]]);
  paint(ctx, h.color, opts, { width: 3 });
  if (!opts.mono) {
    line(ctx, [[-32, -24], [-36, len * 0.7]], rgba('#ffffff', 0.12), 2, opts);
  }
}

function hairWild(ctx, h, opts) {
  // flame hair for giants: spikes fanning back
  const pts = [];
  const n = 9;
  for (let k = 0; k <= n; k++) {
    const a = (-150 + k * 22) * Math.PI / 180;
    const r0 = 40, r1 = 78 + (k % 2) * 26;
    pts.push([Math.cos(a - 0.1) * r0 - 8, Math.sin(a - 0.1) * r0 - 40]);
    pts.push([Math.cos(a) * r1 - 8, Math.sin(a) * r1 - 40]);
  }
  poly(ctx, pts);
  paint(ctx, h.color, opts, { width: 3 });
}

function head(ctx, id, opts) {
  const skin = id.skin;
  const f = id.face || {};
  // profile skin
  curve(ctx, [[-14, 6], [-30, -14], [-34, -42], [-24, -68], [0, -80], [22, -70], [29, -56], [31, -46], [44, -30], [34, -26], [35, -20], [31, -16], [33, -12], [29, -4], [16, 2]], true, 0.45);
  paint(ctx, skin, opts, { grad: opts.mono ? null : topLight(ctx, skin, -80, 6, 0.1) });
  if (opts.mono) return;
  // hair cap behind the face
  curve(ctx, [[18, -72], [0, -81], [-24, -70], [-34, -44], [-30, -16], [-18, 0], [-14, -14], [-10, -40], [-2, -56], [12, -62]], true, 0.4);
  paint(ctx, id.hair?.color || '#1c1612', opts, { width: 2.6 });
  // ear ornament: the big ring and its drop
  ctx.beginPath(); ctx.arc(-6, -34, 9.5, 0, Math.PI * 2);
  paint(ctx, GOLD, opts, { width: 2.4 });
  ctx.beginPath(); ctx.arc(-6, -34, 5, 0, Math.PI * 2);
  ctx.fillStyle = f.earJewel || '#d0592a'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, -24); ctx.quadraticCurveTo(-11, -14, -6, -9); ctx.quadraticCurveTo(-1, -14, -6, -24);
  paint(ctx, GOLD, opts, { width: 1.8 });
  // eye: almond with a dark iris, a heavy lid and kohl wing, and the brow
  if (f.fierce) {
    ctx.beginPath(); ctx.ellipse(18, -46, 9, 8, 0, 0, Math.PI * 2);
    paint(ctx, '#fff6dc', opts, { width: 2.4 });
    ctx.beginPath(); ctx.arc(20, -46, 4.6, 0, Math.PI * 2); ctx.fillStyle = '#b3261e'; ctx.fill();
    ctx.beginPath(); ctx.arc(20.5, -46, 2, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    line(ctx, [[6, -58], [16, -55], [30, -60]], INK, 4, opts);
  } else {
    ctx.beginPath();
    ctx.moveTo(8, -46); ctx.quadraticCurveTo(18, -53, 28, -47); ctx.quadraticCurveTo(18, -41, 8, -46);
    paint(ctx, '#fbf2dc', opts, { width: 2 });
    ctx.beginPath(); ctx.arc(22, -47, 3.2, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    line(ctx, [[2, -45.5], [9, -46.5], [18, -51.5], [28.5, -47.5]], INK, 2.8, opts);
    line(ctx, [[8, -57], [18, -59], [29, -55]], INK, 3, opts);
  }
  // tilak
  if (f.tilak === 'lines') {
    for (let k = 0; k < 3; k++) line(ctx, [[14, -65 + k * 3.2], [26, -64 + k * 3.2]], '#f4ecd8', 1.8, opts);
  } else if (f.tilak === 'namam') {
    line(ctx, [[21, -60], [22, -72]], '#c8322a', 2.6, opts);
    ctx.beginPath(); ctx.moveTo(15, -72); ctx.quadraticCurveTo(21, -58, 28, -71); ctx.strokeStyle = '#f4ecd8'; ctx.lineWidth = 2; ctx.stroke();
  } else if (f.tilak === 'dot') {
    ctx.beginPath(); ctx.arc(26, -60, 2.6, 0, Math.PI * 2); ctx.fillStyle = '#c8322a'; ctx.fill();
  }
  // nostril and mouth
  line(ctx, [[35, -28], [38, -27]], rgba(INK, 0.7), 1.6, opts);
  line(ctx, [[27, -18], [33, -18.5]], INK, 1.8, opts);
  if (f.moustache) {
    const m = f.moustache;
    ctx.beginPath();
    ctx.moveTo(35, -23);
    ctx.quadraticCurveTo(28, -26 - m * 2, 18, -21);
    ctx.quadraticCurveTo(13, -18, 14, -25 - m * 3);
    ctx.quadraticCurveTo(22, -19, 35, -21);
    paint(ctx, id.hair?.color || '#1c1612', opts, { width: 1.6 });
  }
  if (f.fangs) {
    poly(ctx, [[28, -17], [30, -8], [32, -17]]);
    paint(ctx, '#fff8e6', opts, { width: 1.4 });
  }
  if (f.beard) {
    curve(ctx, [[32, -14], [30, -2], [18, 14], [0, 18], [-12, 6], [-4, -4], [14, -6]], true);
    paint(ctx, f.beard, opts, { width: 2.4 });
  }
}

function torso(ctx, id, d, opts) {
  const c = d.chest, sk = id.skin;
  const P = [[-34 * d.waist, 0], [-46 * c, -96], [-60 * c, -124], [-52 * c, -146], [-16, -156], [16, -156], [52 * c, -146], [60 * c, -124], [46 * c, -96], [34 * d.waist, 0]];
  poly(ctx, [[-10, -146], [-9, -176], [19, -176], [20, -146]]);
  paint(ctx, shade(sk, -0.08), opts);
  curve(ctx, P, true, 0.35);
  paint(ctx, sk, opts, { grad: opts.mono ? null : topLight(ctx, sk, -156, 0, 0.12) });
  if (opts.mono) return;
  // chest and belly lines
  ctx.strokeStyle = rgba(INK, 0.45); ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-34 * c, -112); ctx.quadraticCurveTo(-16 * c, -100, -3, -110); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(34 * c, -112); ctx.quadraticCurveTo(16 * c, -100, 3, -110); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -94); ctx.lineTo(0, -40); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -30, 2.4, 0, Math.PI * 2); ctx.fillStyle = rgba(INK, 0.5); ctx.fill();
  // upper cloth: a sash from the near shoulder to the far hip
  if (id.sash) {
    poly(ctx, [[30 * c, -152], [52 * c, -138], [-24 * d.waist, -4], [-40 * d.waist, -14]]);
    paint(ctx, id.sash, opts, { width: 2.6 });
    dots(ctx, [[44 * c, -142], [-30 * d.waist, -6]], 9, 1.8, '#fff1c8', opts);
  }
  // sacred thread
  ctx.beginPath(); ctx.moveTo(-44 * c, -146); ctx.quadraticCurveTo(-4, -70, 30 * d.waist, -4);
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  ctx.strokeStyle = id.thread || '#efe2c0'; ctx.lineWidth = 3.4; ctx.stroke();
  // collar
  ctx.beginPath(); ctx.moveTo(-30, -152); ctx.quadraticCurveTo(0, -128, 30, -152);
  ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 6; ctx.stroke();
  dots(ctx, [[-22, -144], [-10, -138], [0, -137], [10, -138], [22, -144]], 7, 1.6, '#b8322a', opts);
}

function hips(ctx, id, d, opts) {
  const g = id.garment;
  const len = g.length ?? 84;
  const w = d.waist * 1.08;
  const flare = (g.flare ?? 1) * 1.12;
  // the dhoti
  curve(ctx, [[-40 * w, 0], [-54 * w * flare, len * 0.55], [-50 * w * flare, len], [-10, len - 8], [10, len - 8], [50 * w * flare, len], [54 * w * flare, len * 0.55], [40 * w, 0]], true, 0.3);
  paint(ctx, g.color, opts, { grad: opts.mono ? null : topLight(ctx, g.color, 0, len, 0.16) });
  if (!opts.mono) {
    // hem border and stitch dots
    ctx.save();
    curve(ctx, [[-40 * w, 0], [-54 * w * flare, len * 0.55], [-50 * w * flare, len], [-10, len - 8], [10, len - 8], [50 * w * flare, len], [54 * w * flare, len * 0.55], [40 * w, 0]], true, 0.3);
    ctx.clip();
    ctx.strokeStyle = g.border || GOLD; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(-60 * w, len + 2); ctx.quadraticCurveTo(-30, len - 10, 0, len - 8); ctx.quadraticCurveTo(30, len - 10, 60 * w, len + 2); ctx.stroke();
    ctx.restore();
    dots(ctx, [[-44 * w, len * 0.5], [-20, len * 0.66], [0, len * 0.7], [20, len * 0.66], [44 * w, len * 0.5]], 9, 2, g.dots || '#fff1c8', opts);
    if (g.pattern === 'tiger') {
      ctx.fillStyle = rgba(INK, 0.75);
      for (const [x, y, r] of [[-30, 20, 0.3], [-10, 40, -0.2], [18, 22, 0.4], [32, 52, 0.1], [-34, 58, -0.3]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(r);
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(0, -6, 10, 0); ctx.quadraticCurveTo(0, -2, -10, 0); ctx.fill();
        ctx.restore();
      }
    }
  }
  // the hanging pleat
  poly(ctx, [[-9, 6], [9, 6], [4, len + 26], [0, len + 34], [-4, len + 26]]);
  paint(ctx, g.pleat || g.border || GOLD, opts, { width: 2.4 });
  // waistband
  poly(ctx, [[-42 * w, -8], [42 * w, -8], [41 * w, 7], [-41 * w, 7]]);
  paint(ctx, GOLD, opts, { grad: opts.mono ? null : topLight(ctx, GOLD, -8, 7, 0.2), width: 2.6 });
  dots(ctx, [[-36 * w, -0.5], [36 * w, -0.5]], 10, 2.4, '#b8322a', opts);
}

function weapon(ctx, kind, opts) {
  if (kind === 'bow') {
    ctx.save();
    ctx.translate(0, 14);
    ctx.rotate(-Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(-4, -120); ctx.quadraticCurveTo(-46, 0, -4, 120);
    ctx.strokeStyle = opts.mono || INK; ctx.lineWidth = 10; ctx.stroke();
    if (!opts.mono) { ctx.strokeStyle = '#c28a3c'; ctx.lineWidth = 6; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-4, -120); ctx.lineTo(-4, 120);
    ctx.strokeStyle = opts.mono || '#efe2c0'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  } else if (kind === 'mace') {
    ctx.save();
    ctx.translate(0, 14);
    ctx.rotate(Math.PI);
    ctx.beginPath(); ctx.rect(-4.5, -30, 9, 130);
    paint(ctx, '#8a5a2b', opts, { width: 2.4 });
    ctx.beginPath(); ctx.ellipse(0, 120, 30, 34, 0, 0, Math.PI * 2);
    paint(ctx, GOLD, opts, { grad: opts.mono ? null : topLight(ctx, GOLD, 86, 154, 0.25) });
    if (!opts.mono) {
      for (const yy of [104, 120, 136]) line(ctx, [[-24, yy], [24, yy]], GOLD_D, 2.4, opts);
    }
    poly(ctx, [[-6, 152], [0, 168], [6, 152]]);
    paint(ctx, GOLD, opts, { width: 2 });
    ctx.restore();
  } else if (kind === 'lotus') {
    ctx.save(); ctx.translate(4, 10);
    for (let k = -2; k <= 2; k++) {
      ctx.save(); ctx.rotate(k * 0.35);
      curve(ctx, [[0, 0], [-7, -14], [0, -28], [7, -14]]);
      paint(ctx, '#f2a6b4', opts, { width: 1.8 });
      ctx.restore();
    }
    ctx.restore();
  }
}

/** Build a humanoid rig for an identity (see cast/). */
export function humanoid(id) {
  const b = id.build || {};
  const d = { chest: b.chest ?? 1, waist: b.waist ?? 1, limb: b.limb ?? 1, arm: b.arm ?? 1, leg: b.leg ?? 1 };
  const sk = id.skin;
  const UA = 70 * d.arm, FA = 64 * d.arm, TH = 80 * d.leg, SH = 82 * d.leg;
  const aw = 33 * d.limb, lw = 40 * d.limb;
  const HS = id.headScale ?? 1.32;
  const bands = id.ornaments?.bands !== false;
  const parts = [
    { id: 'pelvis', parent: null, at: [0, 0], z: 0 },
    // legs, behind the dhoti
    { id: 'thighB', parent: 'pelvis', at: [-18 * d.waist, 40], z: 1, draw: (c, p, pose, o) => limb(c, TH, lw, lw * 0.8, shade(sk, -0.12), o) , contacts: [[0, TH + 8]] },
    { id: 'shinB', parent: 'thighB', at: [0, TH], z: 1.1, draw: (c, p, pose, o) => { limb(c, SH, lw * 0.78, lw * 0.6, shade(sk, -0.12), o); if (bands) band(c, SH - 10, lw * 0.66, 8, o); pin(c, 5, shade(sk, -0.12), o); } },
    { id: 'footB', parent: 'shinB', at: [0, SH], z: 1.2, draw: (c, p, pose, o) => foot(c, shade(sk, -0.12), o, false), contacts: [[-8, 14], [40, 14]] },
    { id: 'thighF', parent: 'pelvis', at: [18 * d.waist, 40], z: 2, draw: (c, p, pose, o) => limb(c, TH, lw, lw * 0.8, sk, o), contacts: [[0, TH + 8]] },
    { id: 'shinF', parent: 'thighF', at: [0, TH], z: 2.1, draw: (c, p, pose, o) => { limb(c, SH, lw * 0.78, lw * 0.6, sk, o); if (bands) band(c, SH - 10, lw * 0.66, 8, o); pin(c, 5, sk, o); } },
    { id: 'footF', parent: 'shinF', at: [0, SH], z: 2.2, draw: (c, p, pose, o) => foot(c, sk, o, false), contacts: [[-8, 14], [40, 14]] },
    // the back arm, behind the chest
    { id: 'armB', parent: 'torso', at: [-56 * d.chest, -132], z: 3, draw: (c, p, pose, o) => { limb(c, UA, aw, aw * 0.84, shade(sk, -0.1), o, -1); if (bands) band(c, 22, aw * 0.9, 9, o); pin(c, 6, shade(sk, -0.1), o); } },
    { id: 'foreB', parent: 'armB', at: [0, UA], z: 3.1, draw: (c, p, pose, o) => { limb(c, FA, aw * 0.8, aw * 0.66, shade(sk, -0.1), o, -1); if (bands) band(c, FA - 10, aw * 0.72, 8, o); pin(c, 5, shade(sk, -0.1), o); } },
    { id: 'handB', parent: 'foreB', at: [0, FA], z: 3.2, draw: (c, p, pose, o) => { hand(c, pose.hands?.B || 'open', shade(sk, -0.1), o); if (pose.hold?.B) weapon(c, pose.hold.B, o); } },
    { id: 'hips', parent: 'pelvis', at: [0, 0], z: 4, draw: (c, p, pose, o) => hips(c, id, d, o) },
    { id: 'torso', parent: 'pelvis', at: [0, -2], z: 5, draw: (c, p, pose, o) => torso(c, id, d, o), contacts: [[-44, -140], [44, -140], [0, 0]] },
    { id: 'head', parent: 'torso', at: [6, -166], z: 9, scale: HS, draw: (c, p, pose, o) => { head(c, id, o); }, contacts: [[0, -80], [-32, -44], [30, -46]] },
    { id: 'hair', parent: 'head', at: [0, 0], z: 6, draw: (c, p, pose, o) => (id.hair?.wild ? hairWild(c, id.hair, o) : id.hair?.fall !== false ? hairFall(c, id.hair || { color: '#1c1612' }, o) : null) },
    { id: 'crown', parent: 'head', at: [0, 0], z: 10, draw: (c, p, pose, o) => (id.crown?.type === 'flame' ? crownFlame(c, id.crown, o) : id.crown?.type === 'tiered' ? crownTiered(c, id.crown, o) : null) },
    // the front arm, over everything
    { id: 'armF', parent: 'torso', at: [56 * d.chest, -132], z: 11, draw: (c, p, pose, o) => { limb(c, UA, aw, aw * 0.84, sk, o); if (bands) band(c, 22, aw * 0.9, 9, o); pin(c, 6, sk, o); } },
    { id: 'foreF', parent: 'armF', at: [0, UA], z: 11.1, draw: (c, p, pose, o) => { limb(c, FA, aw * 0.8, aw * 0.66, sk, o); if (bands) band(c, FA - 10, aw * 0.72, 8, o); pin(c, 5, sk, o); } },
    { id: 'handF', parent: 'foreF', at: [0, FA], z: 11.2, draw: (c, p, pose, o) => { hand(c, pose.hands?.F || 'open', sk, o); if (pose.hold?.F) weapon(c, pose.hold.F, o); } },
  ];
  // the seat touches the ground when sitting or lying
  parts[0].contacts = [[0, 60]];
  const rig = new Rig(parts);
  rig.identity = id;
  rig.dims = { UA, FA, TH, SH };
  return rig;
}
