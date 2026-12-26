// Animal puppets on the same pin rig: a heron (the bagula, a white egret) that can turn its neck
// and open its beak, and a deer that gallops.
import { Rig } from '../rig/rig.mjs';
import { INK, paint, topLight, curve, poly, line, dots, limb, pin } from '../rig/paint.mjs';
import { shade, rgba, TAU } from '../core/math.mjs';

export function heron() {
  // all white, with a breeding plume, a yellow bill and black legs: not the red-capped sarus crane
  const grey = '#e4e2d8', white = '#f4f2ea', dark = '#cfcbbe';
  const parts = [
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      curve(c, [[-96, -6], [-60, -30], [0, -40], [52, -26], [64, -6], [40, 22], [-20, 26], [-80, 12]], true, 0.4);
      paint(c, grey, o, { grad: o.mono ? null : topLight(c, grey, -40, 26, 0.15) });
      curve(c, [[-70, -14], [-30, -28], [20, -26], [30, -8], [-10, 10], [-60, 6]], true, 0.4);
      paint(c, white, o, { width: 2.2 });
      for (let k = 0; k < 4; k++) {
        curve(c, [[-60 + k * 14, -4], [-110 - k * 4, 8 + k * 5], [-70 + k * 12, 14]], true, 0.3);
        paint(c, shade(dark, k * 0.05), o, { width: 2 });
      }
      dots(c, [[-40, -18], [16, -20]], 10, 1.8, '#d8d4c8', o);
    }, contacts: [] },
    { id: 'legB', parent: 'body', at: [-6, 18], z: 1, draw: (c, p, pose, o) => { limb(c, 92, 8, 7, '#23201c', o); }, },
    { id: 'shinB', parent: 'legB', at: [0, 92], z: 1.1, draw: (c, p, pose, o) => { limb(c, 92, 7, 6, '#23201c', o); line(c, [[0, 92], [26, 96]], o.mono || INK, 4, o); }, contacts: [[0, 96]] },
    { id: 'legF', parent: 'body', at: [10, 18], z: 2, draw: (c, p, pose, o) => { limb(c, 92, 8, 7, '#2b2722', o); }, },
    { id: 'shinF', parent: 'legF', at: [0, 92], z: 2.1, draw: (c, p, pose, o) => { limb(c, 92, 7, 6, '#2b2722', o); line(c, [[0, 92], [28, 96]], o.mono || INK, 4, o); }, contacts: [[0, 96]] },
    { id: 'neck1', parent: 'body', at: [50, -20], z: 6, draw: (c, p, pose, o) => { limb(c, 70, 22, 16, white, o); } },
    { id: 'neck2', parent: 'neck1', at: [0, 70], z: 6.1, draw: (c, p, pose, o) => { limb(c, 64, 16, 14, white, o); pin(c, 4, white, o); } },
    { id: 'head', parent: 'neck2', at: [0, 64], z: 7, draw: (c, p, pose, o) => {
      curve(c, [[-14, 6], [-12, -12], [6, -16], [20, -6], [18, 8], [0, 14]], true, 0.4);
      paint(c, white, o);
      if (!o.mono) {
        // two plume feathers trailing from the back of the head
        c.strokeStyle = '#fbf9f2'; c.lineWidth = 2.4; c.lineCap = 'round';
        for (const k of [0, 1]) { c.beginPath(); c.moveTo(-10, -8 + k * 4); c.quadraticCurveTo(-40, -12 + k * 6, -58, 4 + k * 8); c.stroke(); }
        c.beginPath(); c.arc(8, -3, 3.4, 0, TAU); c.fillStyle = '#f2c94c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
        c.beginPath(); c.arc(8.6, -3, 1.5, 0, TAU); c.fillStyle = INK; c.fill();
      }
    } },
    { id: 'beakU', parent: 'head', at: [16, -2], z: 7.2, draw: (c, p, pose, o) => { poly(c, [[0, -5], [66, 2], [0, 4]]); paint(c, '#e6b93a', o, { width: 2 }); } },
    { id: 'beakL', parent: 'head', at: [16, 3], z: 7.1, draw: (c, p, pose, o) => { poly(c, [[0, -2], [60, 0], [0, 5]]); paint(c, '#b8862a', o, { width: 2 }); } },
  ];
  const rig = new Rig(parts);
  rig.rest = { j: { legB: -4, shinB: 8, legF: 6, shinF: -4, neck1: 196, neck2: -28, head: -168, beakU: 0, beakL: 0 } };
  return rig;
}

export function deer() {
  const coat = '#c98a3a';
  const parts = [
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      curve(c, [[-80, -10], [-60, -34], [10, -38], [62, -30], [80, -8], [60, 20], [-10, 24], [-70, 14]], true, 0.4);
      paint(c, coat, o, { grad: o.mono ? null : topLight(c, coat, -38, 24, 0.18) });
      if (!o.mono) dots(c, [[-50, -14], [40, -16]], 12, 3, '#fff0cc', o);
      poly(c, [[-80, -14], [-98, -30], [-84, -4]]); paint(c, coat, o, { width: 2 });
    } },
    { id: 'neck', parent: 'body', at: [58, -24], z: 6, draw: (c, p, pose, o) => { limb(c, 64, 30, 20, coat, o); } },
    { id: 'head', parent: 'neck', at: [0, 64], z: 7, draw: (c, p, pose, o) => {
      curve(c, [[-12, 8], [-14, -12], [10, -14], [48, -2], [44, 10], [10, 14]], true, 0.4);
      paint(c, coat, o);
      poly(c, [[-10, -10], [-22, -32], [-2, -14]]); paint(c, coat, o, { width: 2 });
      // antlers with the fire-sticks caught in them
      c.save();
      c.strokeStyle = o.mono || '#5a3a1e'; c.lineWidth = 5; c.lineCap = 'round';
      for (const s of [1, -1]) {
        c.beginPath(); c.moveTo(2, -12); c.lineTo(-6 + s * 4, -54); c.lineTo(-22 + s * 6, -78); c.moveTo(-5 + s * 4, -40); c.lineTo(14 + s * 4, -62); c.stroke();
      }
      c.strokeStyle = o.mono || '#8a5a2a'; c.lineWidth = 7;
      c.beginPath(); c.moveTo(-40, -60); c.lineTo(34, -72); c.stroke();
      c.beginPath(); c.moveTo(-30, -48); c.lineTo(28, -40); c.stroke();
      c.restore();
      if (!o.mono) { c.beginPath(); c.arc(18, -2, 3.2, 0, TAU); c.fillStyle = INK; c.fill(); }
    } },
  ];
  const legs = [['FL', 50, 3], ['FR', 44, 6.5], ['BL', -52, 3], ['BR', -60, 6.5]];
  for (const [n, x, z] of legs) {
    const col = z < 5 ? shade(coat, -0.15) : coat;
    parts.push({ id: 'u' + n, parent: 'body', at: [x, 8], z, draw: (c, p, pose, o) => limb(c, 52, 24, 15, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, 52], z: z + 0.1, draw: (c, p, pose, o) => { limb(c, 54, 14, 10, col, o); poly(c, [[-7, 52], [9, 52], [7, 62], [-7, 62]]); paint(c, '#3a2a1e', o, { width: 1.6 }); }, contacts: [[0, 62]] });
  }
  return new Rig(parts);
}

/** A humped Indian cow, white, her horns dyed and a bell at her neck. pose.thin: 0 well fed, 1 skin over her ribs. */
export function cow() {
  const hide = '#e9e2d4', low = (p) => p.thin ?? 0;
  const parts = [
    { id: 'tail', parent: 'body', at: [-104, -40], z: 4, draw: (c, p, pose, o) => { limb(c, 92, 10, 6, shade(hide, -0.08), o); curve(c, [[-8, 86], [8, 86], [11, 116], [0, 130], [-11, 114]], true, 0.4); paint(c, '#3a2c26', o, { width: 2 }); } },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      const k = low(pose);
      curve(c, [[-110, -34], [-92, -58], [-40, -52 + 9 * k], [18, -58 + 5 * k], [40, -92 + 22 * k], [64, -84 + 18 * k], [82, -56], [106, -34], [104, 14], [70, 42 - 7 * k], [0, 52 - 25 * k], [-56, 46 - 27 * k], [-98, 26 - 6 * k]], true, 0.36);
      paint(c, hide, o, { grad: o.mono ? null : topLight(c, hide, -90, 54, 0.2) });
      if (o.mono || k <= 0) return;
      c.save(); c.globalAlpha *= k; c.lineCap = 'round';
      for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(46 - i * 17, -34); c.quadraticCurveTo(36 - i * 17, -4, 44 - i * 17, 22 - i * 0.8); c.strokeStyle = 'rgba(90,70,62,0.75)'; c.lineWidth = 4; c.stroke(); }
      c.beginPath(); c.moveTo(-104, -28); c.quadraticCurveTo(-84, -42, -70, -20); c.quadraticCurveTo(-74, 6, -88, 18); c.stroke(); c.restore();
    } },
    { id: 'neck', parent: 'body', at: [88, -30], z: 5.5, draw: (c, p, pose, o) => {
      const k = low(pose); curve(c, [[-32, -8], [-24, 42], [-16, 78], [16, 80], [30 - 6 * k, 44], [42 - 12 * k, 2], [20, -16]], true, 0.4); paint(c, hide, o, { grad: o.mono ? null : topLight(c, hide, -10, 80, 0.12) });
      if (!o.mono) { c.beginPath(); c.moveTo(-22, 52); c.quadraticCurveTo(4, 66, 28, 48); c.strokeStyle = '#a8402c'; c.lineWidth = 8; c.stroke(); c.beginPath(); c.arc(30, 58, 10, 0, TAU); paint(c, '#d9a83a', o, { width: 2.4 }); }
    } },
    { id: 'head', parent: 'neck', at: [0, 74], z: 7, draw: (c, p, pose, o) => {
      for (const [x, s, col] of [[-8, 0.94, '#8a5a3a'], [2, 1, '#b8703a']]) { c.beginPath(); c.moveTo(x - 6, -20); c.bezierCurveTo(x - 14, -52 * s, x + 14, -74 * s, x + 32, -78 * s); c.bezierCurveTo(x + 18, -60 * s, x + 10, -40 * s, x + 9, -20); c.closePath(); paint(c, col, o, { width: 2.6 }); }
      curve(c, [[-18, 10], [-16, -18], [8, -25], [40, -13], [76, 2], [84, 15], [72, 27], [30, 23], [0, 25]], true, 0.4); paint(c, hide, o);
      curve(c, [[62, -4], [77, 2], [84, 15], [72, 27], [58, 25]], true, 0.4); paint(c, '#8a706a', o, { width: 2.2 });
      c.save(); c.translate(-14, -8); c.rotate(0.5 + 0.5 * low(pose)); curve(c, [[0, -9], [-30, -13], [-44, 2], [-24, 11], [0, 9]], true, 0.4); paint(c, shade(hide, -0.08), o, { width: 2.6 }); c.restore();
      if (!o.mono) { const open = pose.eye ?? 1; c.beginPath(); c.ellipse(23, -6, 6, 5 * Math.max(0.16, open), 0.2, 0, TAU); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(74, 9, 2.6, 0, TAU); c.fill(); }
    } },
  ];
  for (const [n, x, z] of [['FL', 66, 4.4], ['FR', 82, 6.4], ['BL', -92, 4.5], ['BR', -76, 6.5]]) {
    const col = z < 5 ? shade(hide, -0.16) : hide, back = n[0] === 'B';
    parts.push({ id: 'u' + n, parent: 'body', at: [x, 14], z, draw: (c, p, pose, o) => limb(c, 64, (back ? 44 : 32) - 8 * low(pose), 17, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, 62], z: z + 0.05, draw: (c, p, pose, o) => { limb(c, 58, 17, 12, col, o); poly(c, [[-9, 54], [11, 54], [14, 68], [-10, 68]]); paint(c, '#4a3a34', o, { width: 2 }); }, contacts: [[0, 68]] });
  }
  return new Rig(parts);
}

/**
 * The bull Vishnu became to lift Shiva's sinking chariot (Mahabharata, Karna Parva 34): a great humped bull of his own
 * rain-cloud blue, long gilded horns, a dewlap, a yellow cloth on his back and his kirita between the horns, so the
 * bull is seen to be the god. It faces right and stands with its legs straight; strain with pose.j.
 */
export function vishnuBull() {
  const hide = '#3f5f9f', far = shade(hide, -0.2), gold = '#e2b13a', red = '#c8322a';
  const parts = [
    { id: 'tail', parent: 'body', at: [-152, -40], z: 4, rest: 8, draw: (c, p, pose, o) => { limb(c, 118, 12, 7, far, o); curve(c, [[-10, 110], [10, 110], [15, 150], [0, 172], [-15, 148]], true, 0.4); paint(c, '#141a30', o, { width: 2.6 }); } },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      curve(c, [[-158, -30], [-140, -74], [-76, -76], [-10, -64], [24, -82], [48, -136], [86, -140], [104, -96], [146, -66], [160, -6], [138, 50], [70, 66], [-20, 60], [-104, 52], [-150, 26]], true, 0.36);
      paint(c, hide, o, { width: 3.4, grad: o.mono ? null : topLight(c, hide, -140, 66, 0.22) });
      if (o.mono) return;
      curve(c, [[52, -122], [68, -126], [84, -108]], false, 0.4); c.strokeStyle = rgba('#dfe8ff', 0.5); c.lineWidth = 4; c.stroke();
      curve(c, [[-84, -76], [-40, -70], [4, -66], [10, -10], [4, 26], [-80, 24], [-94, -20]], true, 0.24); paint(c, '#f0c230', o, { width: 3 });
      line(c, [[-84, 14], [4, 16]], red, 8, o); dots(c, [[-82, 2], [4, 4]], 13, 3, '#fff1c8', o);
      for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(-76 + k * 15, 30, 6, 0, TAU); paint(c, k % 2 ? red : gold, o, { width: 1.8 }); }
    } },
    { id: 'neck', parent: 'body', at: [124, -40], z: 5.5, rest: 228, draw: (c, p, pose, o) => {
      curve(c, [[-60, -30], [-44, 50], [-26, 112], [22, 116], [40, 70], [66, 34], [82, -10], [50, -40]], true, 0.4); paint(c, hide, o, { width: 3.2, grad: o.mono ? null : topLight(c, hide, -30, 116, 0.12) });
      if (o.mono) return;
      for (const [a, b] of [[[52, 40], [70, -6]], [[36, 66], [48, 14]]]) { c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(b[0] - 8, (a[1] + b[1]) / 2, ...b); c.strokeStyle = rgba(INK, 0.45); c.lineWidth = 3; c.stroke(); }
      for (let k = 0; k <= 9; k++) { const u = k / 9; c.beginPath(); c.arc(-46 + u * 92, 60 + Math.sin(u * Math.PI) * -14, 8, 0, TAU); paint(c, k % 2 ? gold : red, o, { width: 1.8 }); }
    } },
    { id: 'head', parent: 'neck', at: [0, 104], z: 7, rest: -204, draw: (c, p, pose, o) => {
      const horn = (x, s, col) => { c.beginPath(); c.moveTo(x - 10, -24); c.bezierCurveTo(x - 34, -70 * s, x - 6, -122 * s, x + 44, -138 * s); c.bezierCurveTo(x + 14, -104 * s, x + 2, -66 * s, x + 14, -24); c.closePath(); paint(c, col, o, { width: 3 }); if (!o.mono) { c.save(); c.clip(); c.fillStyle = gold; c.fillRect(x - 40, -150 * s, 100, 46 * s); c.restore(); } };
      horn(-16, 0.94, '#b9a88a');
      c.beginPath(); c.roundRect(-8, -92, 34, 66, 9); paint(c, gold, o, { width: 2.8 }); c.beginPath(); c.arc(9, -98, 10, 0, TAU); paint(c, gold, o, { width: 2.4 }); if (!o.mono) { for (const y of [-78, -40]) line(c, [[-8, y], [26, y]], red, 5, o); c.beginPath(); c.arc(9, -58, 7, 0, TAU); paint(c, red, o, { width: 2 }); }
      horn(6, 1, '#e4d6b4');
      curve(c, [[-30, 14], [-26, -26], [10, -38], [54, -20], [100, 6], [112, 26], [94, 44], [42, 38], [2, 42]], true, 0.4); paint(c, hide, o, { width: 3.2 });
      curve(c, [[82, -4], [102, 6], [112, 26], [94, 44], [76, 40]], true, 0.4); paint(c, '#22345f', o, { width: 2.6 });
      c.save(); c.translate(-22, -10); c.rotate(0.42); curve(c, [[0, -12], [-40, -17], [-58, 2], [-32, 15], [0, 12]], true, 0.4); paint(c, far, o, { width: 2.8 }); c.restore();
      if (o.mono) return;
      const open = pose.eye ?? 1; c.beginPath(); c.ellipse(33, -9, 9, 7.6 * Math.max(0.16, open), 0.2, 0, TAU); c.fillStyle = '#fff6dc'; c.fill(); c.beginPath(); c.ellipse(35, -9, 6, 6.6 * Math.max(0.16, open), 0.2, 0, TAU); c.fillStyle = INK; c.fill();
      line(c, [[24, -20], [46, -16]], INK, 3.4, o); line(c, [[13, -34], [13, -16]], '#fff4dc', 4, o); line(c, [[23, -33], [21, -16]], '#fff4dc', 4, o); line(c, [[18, -33], [17, -15]], red, 3, o); // the namam on his brow
      c.beginPath(); c.arc(98, 18, 3.4, 0, TAU); c.fillStyle = '#0c1226'; c.fill(); line(c, [[104, 36], [80, 32]], '#0c1226', 2.4, o);
    } },
  ];
  for (const [n, x, z] of [['FL', 82, 4.4], ['FR', 108, 6.4], ['BL', -126, 4.5], ['BR', -104, 6.5]]) {
    const col = z < 5 ? far : hide, back = n[0] === 'B';
    parts.push({ id: 'u' + n, parent: 'body', at: [x, 22], z, draw: (c, p, pose, o) => limb(c, 88, back ? 74 : 56, 32, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, 86], z: z + 0.05, draw: (c, p, pose, o) => { limb(c, 76, 32, 23, col, o); if (!o.mono) { line(c, [[-14, 54], [14, 54]], INK, 11, o); line(c, [[-14, 54], [14, 54]], gold, 7, o); } poly(c, [[-15, 70], [16, 70], [22, 92], [-16, 92]]); paint(c, '#141a30', o, { width: 2.4 }); }, contacts: [[0, 92]] });
  }
  return Object.assign(new Rig(parts), { reach: 560, who: 'vishnu', look: [30, -20, 60], ends: [['tail', [0, 170]], ['head', [110, 26]]] });
}

/** A gallop: the legs reach and gather, the body pitches. */
export function gallop(phase) {
  const s = Math.sin(phase * TAU), c = Math.cos(phase * TAU);
  return {
    j: {
      uFL: -38 * s - 10, lFL: Math.max(0, c) * 50, uFR: -38 * Math.sin(phase * TAU + 0.6) - 10, lFR: Math.max(0, Math.cos(phase * TAU + 0.6)) * 50,
      uBL: 40 * s + 8, lBL: -Math.max(0, -c) * 40, uBR: 40 * Math.sin(phase * TAU + 0.6) + 8, lBR: -Math.max(0, -Math.cos(phase * TAU + 0.6)) * 40,
      neck: 210 + 8 * s, head: -200,
    },
    pitch: 6 * c,
    bob: -Math.abs(s) * 26,
  };
}

/**
 * The boar Vishnu becomes to dig for the column's root (Varaha): a great dark-blue boar, his own
 * rain-cloud colour, bristling along the spine, gold-tusked and wearing his kirita and a garland,
 * so the boar is seen to be the god. Legs dig with dig(phase).
 */
export function boar() {
  const coat = '#33456e', belly = '#4a5f8e', bristle = '#1e2a46';
  const parts = [
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      curve(c, [[-110, 6], [-96, -40], [-30, -66], [40, -64], [96, -38], [110, 0], [80, 34], [-10, 42], [-90, 32]], true, 0.4);
      paint(c, coat, o, { grad: o.mono ? null : topLight(c, coat, -66, 42, 0.18) });
      if (!o.mono) {
        // the bristled ridge along the spine
        for (let k = 0; k < 16; k++) {
          const x = -90 + k * 12, y = -42 - Math.sin((k / 15) * Math.PI) * 24;
          poly(c, [[x - 6, y + 8], [x + 2, y - 14 - (k % 2) * 6], [x + 8, y + 8]]);
          paint(c, bristle, o, { width: 1.2 });
        }
        curve(c, [[-70, 20], [0, 30], [70, 22], [40, 36], [-40, 36]], true, 0.4);
        paint(c, belly, o, { width: 1.4 });
        // a garland of gold beads across the shoulder, the god's mark
        for (let k = 0; k < 9; k++) {
          c.beginPath(); c.arc(54 - k * 4, -50 + k * 9, 4.2, 0, TAU);
          c.fillStyle = k % 2 ? '#e2b13a' : '#c8322a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
        }
      }
      // the tail with its tuft
      line(c, [[-108, -8], [-128, -2], [-132, 12]], o.mono || INK, 4, o);
    } },
    { id: 'head', parent: 'body', at: [92, -22], z: 7, draw: (c, p, pose, o) => {
      curve(c, [[-14, -34], [30, -30], [70, -6], [96, 4], [96, 22], [60, 28], [10, 30], [-20, 14]], true, 0.4);
      paint(c, coat, o, { grad: o.mono ? null : topLight(c, coat, -34, 30, 0.2) });
      // the snout disc and the tusks
      c.beginPath(); c.ellipse(98, 13, 8, 12, 0, 0, TAU); paint(c, '#6a7aa6', o, { width: 2 });
      curve(c, [[66, 22], [84, 4], [92, -16], [80, 0], [62, 14]], true, 0.3);
      paint(c, '#f4e6b8', o, { width: 2 });
      // the ear and the eye
      poly(c, [[-4, -30], [6, -56], [20, -28]]); paint(c, shade(coat, -0.1), o, { width: 2 });
      if (!o.mono) {
        c.beginPath(); c.arc(40, -10, 4.4, 0, TAU); c.fillStyle = '#f2c94c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
        c.beginPath(); c.arc(41, -10, 2, 0, TAU); c.fillStyle = INK; c.fill();
        // a small gold kirita between the ears
        c.beginPath(); c.roundRect(-2, -78, 22, 34, 4); paint(c, '#e2b13a', o, { width: 1.6 });
        c.beginPath(); c.arc(9, -62, 3, 0, TAU); c.fillStyle = '#c8322a'; c.fill();
      }
    } },
  ];
  const legs = [['FL', 70, 3], ['FR', 60, 6.5], ['BL', -70, 3], ['BR', -80, 6.5]];
  for (const [n, x, z] of legs) {
    const col = z < 5 ? shade(coat, -0.18) : coat;
    parts.push({ id: 'u' + n, parent: 'body', at: [x, 22], z, draw: (c, p, pose, o) => limb(c, 46, 30, 20, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, 46], z: z + 0.1, draw: (c, p, pose, o) => { limb(c, 44, 18, 13, col, o); poly(c, [[-9, 42], [10, 42], [8, 54], [-9, 54]]); paint(c, '#1a1410', o, { width: 1.6 }); pin(c, 4, col, o); }, contacts: [[0, 54]] });
  }
  return new Rig(parts);
}

/**
 * Muka, the demon in a boar's shape: black and hump-backed, a ridge of bristles like spikes, long
 * tusks, an eye that burns. He runs with gallop(phase). pose.arrows sticks that many arrows in his
 * side; pose.down (0..1) closes the eye as he falls.
 */
export function demonBoar() {
  const coat = '#3a2c30', belly = '#5a3c38', bristle = '#15101a', bone = '#efe0b4';
  const parts = [
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      // the bristled ridge stands behind the back's line
      for (let k = 0; k < 24; k++) {
        const u = k / 23, x = -104 + u * 206, y = -30 - Math.sin(u * Math.PI * 0.92 + 0.35) * 58, L = 24 + 30 * Math.sin(u * 3) + (k % 3) * 8;
        poly(c, [[x - 11, y + 18], [x - 14 - L * 0.55, y - L], [x + 10, y + 16]]); paint(c, k % 2 ? bristle : shade(bristle, 0.12), o, { width: 1.8 });
      }
      curve(c, [[-126, 2], [-112, -40], [-50, -66], [20, -88], [82, -74], [122, -30], [120, 14], [84, 44], [-10, 46], [-98, 38]], true, 0.4);
      paint(c, coat, o, { grad: o.mono ? null : topLight(c, coat, -88, 46, 0.24) });
      if (!o.mono) {
        curve(c, [[-86, 26], [0, 34], [84, 28], [50, 43], [-50, 43]], true, 0.4); paint(c, belly, o, { width: 1.4 });
        c.strokeStyle = rgba('#8a6a62', 0.55); c.lineWidth = 2; c.lineCap = 'round';
        for (let k = 0; k < 34; k++) { const x = -96 + (k * 37) % 190, y = -46 + (k * 23) % 66; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 12, y + 7); c.stroke(); }
      }
      line(c, [[-122, -8], [-146, -20], [-152, 2]], o.mono || INK, 6, o);
    } },
    { id: 'head', parent: 'body', at: [104, -26], z: 7, draw: (c, p, pose, o) => {
      curve(c, [[-22, -46], [26, -40], [72, -10], [108, 2], [112, 24], [70, 36], [10, 40], [-26, 22]], true, 0.4);
      paint(c, coat, o, { grad: o.mono ? null : topLight(c, coat, -46, 40, 0.24) });
      if (!o.mono) { curve(c, [[38, 30], [74, 24], [104, 25], [76, 36]], true, 0.4); paint(c, '#6a1c1c', o, { width: 1.6 }); }
      c.beginPath(); c.ellipse(112, 12, 9, 15, -0.1, 0, TAU); paint(c, '#7a4a48', o, { width: 2.4 });
      if (!o.mono) for (const y of [7, 17]) { c.beginPath(); c.ellipse(114, y, 2.4, 3.4, 0, 0, TAU); c.fillStyle = INK; c.fill(); }
      for (const [x, k] of [[80, 1], [62, 0.74]]) { curve(c, [[x - 10, 28], [x + 14 * k, 14], [x + 20 * k, -26 * k], [x + 4 * k, 4], [x - 16, 18]], true, 0.35); paint(c, bone, o, { width: 2.2 }); }
      poly(c, [[-10, -38], [-14, -78], [18, -40]]); paint(c, shade(coat, -0.1), o, { width: 2.4 });
      if (o.mono) return;
      const open = 1 - (pose.down ?? 0);
      if (open < 0.4) return line(c, [[34, -14], [52, -9]], INK, 3, o);
      c.save(); c.translate(44, -12); c.rotate(0.25);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 26); g.addColorStop(0, 'rgba(255,90,30,0.75)'); g.addColorStop(1, 'rgba(255,60,20,0)'); c.fillStyle = g; c.fillRect(-26, -26, 52, 52);
      c.beginPath(); c.ellipse(0, 0, 9, 6 * open, 0, 0, TAU); c.fillStyle = '#ffcf4a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.ellipse(1, 0, 2.6, 5 * open, 0, 0, TAU); c.fillStyle = '#5a0e08'; c.fill();
      line(c, [[-14, -12], [12, -4]], INK, 5, o); c.restore();
    } },
    // the arrows that brought him down, their feathers out
    { id: 'arrows', parent: 'body', at: [0, 0], z: 8, draw: (c, p, pose, o) => {
      [[34, -34, -0.5], [-28, -26, Math.PI + 0.5]].slice(0, pose.arrows ?? 0).forEach(([x, y, a]) => {
        c.save(); c.translate(x, y); c.rotate(a);
        line(c, [[0, 0], [92, 0]], INK, 8, o); line(c, [[0, 0], [92, 0]], '#d8ae62', 4.4, o);
        for (const q of [-1, 1]) { poly(c, [[62, 0], [72, q * 11], [104, q * 13], [94, 0]]); paint(c, '#d9d0b8', o, { width: 2 }); }
        c.restore();
      });
    } },
  ];
  for (const [n, x, z] of [['FL', 76, 3], ['FR', 62, 6.5], ['BL', -78, 3], ['BR', -92, 6.5]]) {
    const col = z < 5 ? shade(coat, -0.2) : coat;
    parts.push({ id: 'u' + n, parent: 'body', at: [x, 24], z, draw: (c, p, pose, o) => limb(c, 48, 38, 24, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, 48], z: z + 0.1, draw: (c, p, pose, o) => { limb(c, 46, 20, 13, col, o); poly(c, [[-9, 44], [12, 44], [10, 58], [-9, 58]]); paint(c, '#15100e', o, { width: 1.6 }); }, contacts: [[0, 58]] });
  }
  return new Rig(parts);
}

/** Digging: the forelegs claw down in turn, the head roots, the body pitches nose-down. */
export function dig(phase) {
  const s = Math.sin(phase * TAU), c = Math.cos(phase * TAU);
  return {
    j: { uFL: -30 * s + 20, lFL: Math.max(0, c) * 60, uFR: 30 * s + 20, lFR: Math.max(0, -c) * 60, uBL: 6 * s, uBR: -6 * s, lBL: 0, lBR: 0, head: 18 + 8 * c },
    pitch: 18 + 4 * s,
  };
}

/**
 * The swan Brahma becomes to fly up to the column's top (Hamsa, his own mount): white, gold-beaked
 * and crowned with a small jata-mukuta in Brahma's own white and red, wings that beat with flap(phase).
 */
export function swan() {
  const white = '#f6f2e6', shade1 = '#dcd6c6';
  const wing = (back) => (c, p, pose, o) => {
    const col = back ? shade1 : white;
    curve(c, [[0, 0], [-40, -30], [-150, -40], [-230, -20], [-170, 0], [-100, 14]], true, 0.4);
    paint(c, col, o, { grad: o.mono ? null : topLight(c, col, -40, 14, 0.12) });
    if (!o.mono) for (let k = 0; k < 6; k++) line(c, [[-60 - k * 26, -6], [-90 - k * 26, 12 - k]], rgba(INK, 0.28), 1.6, o);
    if (!o.mono && !back) line(c, [[-10, -8], [-150, -34]], '#c8402c', 3, o);
  };
  const parts = [
    { id: 'wingB', parent: 'body', at: [-10, -20], z: 3, draw: wing(true) },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      curve(c, [[-100, 0], [-70, -30], [10, -34], [70, -16], [80, 8], [30, 30], [-60, 24]], true, 0.4);
      paint(c, white, o, { grad: o.mono ? null : topLight(c, white, -34, 30, 0.12) });
      // the tail fan
      poly(c, [[-96, -2], [-138, -26], [-132, 4], [-140, 22], [-96, 10]]); paint(c, white, o, { width: 2 });
    } },
    { id: 'neck', parent: 'body', at: [66, -10], z: 6, draw: (c, p, pose, o) => { limb(c, 92, 20, 14, white, o); } },
    { id: 'head', parent: 'neck', at: [0, 92], z: 7, draw: (c, p, pose, o) => {
      curve(c, [[-14, 6], [-14, -12], [4, -18], [22, -8], [20, 10], [0, 14]], true, 0.4);
      paint(c, white, o);
      poly(c, [[16, -6], [56, 2], [16, 8]]); paint(c, '#e2a23a', o, { width: 2 });
      if (!o.mono) {
        c.beginPath(); c.arc(6, -3, 3.4, 0, TAU); c.fillStyle = INK; c.fill();
        // Brahma's crown on the swan: a small white jata-mukuta with a red band
        c.beginPath(); c.roundRect(-12, -46, 22, 30, 6); paint(c, '#efe8d6', o, { width: 1.6 });
        line(c, [[-12, -22], [10, -22]], '#c8402c', 3, o);
      }
    } },
    { id: 'wingF', parent: 'body', at: [-6, -22], z: 8, draw: wing(false) },
  ];
  const rig = new Rig(parts);
  rig.rest = { j: { neck: 200, head: -200, wingB: 0, wingF: 0 } };
  return rig;
}

/** A wingbeat: both wings sweep up and down, the body lifting on the downstroke. */
export function flap(phase) {
  const s = Math.sin(phase * TAU);
  return { j: { wingF: -40 * s - 10, wingB: -34 * s - 16, neck: 200 + 6 * s, head: -200 }, bob: 18 * s };
}

/**
 * An Indian village dog: lean, short-coated and tan, prick-eared, the tail curled over the back.
 * pose.eye: 0 shut .. 1 open; pose.pant: 0..1, the mouth open and the tongue out; pose.breath: 0..1, its side filling.
 */
export function dog() {
  const coat = '#c48a4a', pale = '#ead2a4', far = shade(coat, -0.18);
  const parts = [
    { id: 'tail', parent: 'body', at: [-92, -22], z: 4.8, rest: 0, draw: (c, p, pose, o) => {
      const path = () => { c.beginPath(); c.moveTo(4, 4); c.bezierCurveTo(-34, -8, -42, -62, -8, -72); c.bezierCurveTo(16, -78, 24, -52, 6, -46); };
      c.lineCap = 'round'; path(); c.strokeStyle = o.mono || INK; c.lineWidth = 20; c.stroke(); if (o.mono) return;
      path(); c.strokeStyle = coat; c.lineWidth = 14.5; c.stroke();
      c.beginPath(); c.moveTo(-6, -70); c.bezierCurveTo(14, -76, 22, -54, 8, -48); c.strokeStyle = pale; c.lineWidth = 7; c.stroke();
    } },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      const deep = 1 + 0.09 * (pose.breath ?? 0);
      const back = [[-100, -8], [-92, -30], [-56, -38], [0, -32], [50, -42], [86, -34], [100, -6], [88, 28], [56, 40], [10, 28], [-40, 12], [-72, 18], [-96, 14]].map(([x, y]) => [x, y > 0 && x > -60 && x < 84 ? y * deep : y * (1 + (deep - 1) * 0.3)]);
      curve(c, back, true, 0.4);
      paint(c, coat, o, { width: 3, grad: o.mono ? null : topLight(c, coat, -42, 40, 0.16) });
      if (o.mono) return;
      c.save(); curve(c, back, true, 0.4); c.clip();
      curve(c, [[108, -8], [84, 8], [58, 26], [10, 20], [-34, 6], [-40, 22], [20, 50], [100, 50]], true, 0.4); c.fillStyle = pale; c.fill();
      c.restore();
      for (let k = 0; k < 4; k++) line(c, [[34 - k * 15, -10], [29 - k * 15, 4], [34 - k * 15, 16]], rgba(INK, 0.28), 1.8, o); // the ribs of a dog that has walked far
      curve(c, back, true, 0.4); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    } },
    { id: 'neck', parent: 'body', at: [76, -12], z: 6.6, rest: 212, draw: (c, p, pose, o) => {
      const s = [[-30, -4], [-25, 34], [-18, 62], [16, 62], [22, 30], [30, 2], [14, -20], [-16, -20]];
      curve(c, s, true, 0.4); paint(c, coat, o, { width: 0, noLine: true });
      if (o.mono) return;
      c.save(); curve(c, s, true, 0.4); c.clip(); curve(c, [[-34, -26], [-15, 0], [-13, 40], [-8, 70], [-34, 70]], true, 0.4); c.fillStyle = pale; c.fill(); c.restore();
      c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round';
      curve(c, [[-32, 4], [-25, 34], [-18, 62]], false, 0.4); c.stroke(); curve(c, [[32, 6], [22, 30], [16, 62]], false, 0.4); c.stroke();
    } },
    { id: 'head', parent: 'neck', at: [0, 58], z: 7, rest: -212, draw: (c, p, pose, o) => {
      const ear = (x, col) => { poly(c, [[x - 13, -14], [x - 7, -54], [x + 12, -20]]); paint(c, col, o, { width: 2.8 }); if (!o.mono) { poly(c, [[x - 6, -20], [x - 5, -43], [x + 6, -21]]); c.fillStyle = '#b06a4a'; c.fill(); } };
      ear(10, far);
      const pant = pose.pant ?? 0;
      if (pant > 0.05) {
        curve(c, [[16, 10], [44, 13 + 8 * pant], [62, 14 + 11 * pant], [52, 24 + 11 * pant], [18, 24]], true, 0.4); paint(c, pale, o, { width: 2.6 });
        curve(c, [[36, 12], [58, 14], [58, 28 + 16 * pant], [48, 34 + 16 * pant], [43, 20]], true, 0.4); paint(c, '#d8707a', o, { width: 2 });
      }
      const skull = [[-26, 6], [-24, -14], [-6, -27], [18, -23], [34, -9], [66, -4], [75, 3], [70, 15], [42, 20], [10, 25], [-14, 22]];
      curve(c, skull, true, 0.4); paint(c, coat, o, { width: 3 });
      if (!o.mono) {
        c.save(); curve(c, skull, true, 0.4); c.clip(); curve(c, [[80, 2], [52, 3], [30, 6], [10, 10], [-8, 26], [40, 36], [84, 24]], true, 0.4); c.fillStyle = pale; c.fill(); c.restore();
        curve(c, skull, true, 0.4); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.moveTo(70, 11); c.quadraticCurveTo(50, 13, 32, 9); c.lineWidth = 1.8; c.stroke();
        c.beginPath(); c.ellipse(72, 0, 7, 5.6, 0.3, 0, TAU); c.fillStyle = INK; c.fill();
        const open = pose.eye ?? 1;
        if (open < 0.15) { c.beginPath(); c.moveTo(13, -6); c.quadraticCurveTo(20, -2, 28, -5); c.lineWidth = 2.4; c.stroke(); }
        else {
          c.beginPath(); c.moveTo(11, -5); c.quadraticCurveTo(19, -15 * open - 1, 30, -4); c.quadraticCurveTo(20, 0, 11, -5); c.fillStyle = '#f3e4bd'; c.fill(); c.lineWidth = 2; c.stroke();
          c.beginPath(); c.arc(21 + (pose.look ?? 0) * 3, -6, 4.2 * Math.min(1, open + 0.2), 0, TAU); c.fillStyle = '#4a2712'; c.fill();
          c.beginPath(); c.arc(22.4 + (pose.look ?? 0) * 3, -7.4, 1.3, 0, TAU); c.fillStyle = '#fff6dc'; c.fill();
        }
        c.beginPath(); c.moveTo(12, -17); c.quadraticCurveTo(20, -21, 28, -15); c.strokeStyle = pale; c.lineWidth = 3; c.stroke();
      }
      ear(-10, coat);
    } },
  ];
  for (const [n, x, z] of [['FL', 58, 4.4], ['FR', 72, 6.4], ['BL', -80, 4.5], ['BR', -66, 6.5]]) {
    const col = z < 5 ? far : coat, back = n[0] === 'B';
    parts.push({ id: 'u' + n, parent: 'body', at: [x, back ? 0 : 8], z, rest: back ? -10 : 6, draw: (c, p, pose, o) => limb(c, back ? 58 : 56, back ? 52 : 34, back ? 22 : 18, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, back ? 58 : 56], z: z + 0.05, rest: back ? 10 : -6, draw: (c, p, pose, o) => {
      // a hind leg bends back to the hock before it comes down to the paw
      const leg = back ? [[-11, -4], [-15, 20], [-27, 38], [-19, 66], [-3, 66], [-10, 40], [4, 22], [11, 0]] : [[-9, -2], [-8, 30], [-7, 64], [7, 64], [8, 30], [9, -2]];
      curve(c, leg, true, 0.3); paint(c, col, o, { width: 2.8 });
      const px = back ? -10 : 1; curve(c, [[px - 10, 62], [px - 9, 74], [px + 16, 75], [px + 18, 67], [px + 6, 59]], true, 0.4); paint(c, z < 5 ? shade(pale, -0.18) : pale, o, { width: 2.4 });
      if (!o.mono) for (const k of [6, 11]) line(c, [[px + k, 68], [px + k + 1, 74]], rgba(INK, 0.7), 1.6, o);
    }, contacts: [[back ? -10 : 1, 75]] });
  }
  const rig = new Rig(parts);
  return Object.assign(rig, { who: 'villageDog', look: [24, -4, 52], ends: [['tail', [0, -40]], ['uBL', [0, 50]], ['uFR', [0, 50]]] });
}

/** How the dog holds itself: standing (as it rests) or sitting up on its haunches. */
export const DOG = {
  stand: { j: {} },
  sit: { root: { rot: -36 }, j: { uFL: 40, lFL: -4, uFR: 36, lFR: 0, uBL: -57, lBL: 108, uBR: -53, lBR: 104, neck: 236, head: -204, tail: -64 } },
};

/** A trot: the legs in crossed pairs, the body riding a little up and down. */
export function trot(phase, { stride = 1 } = {}) {
  const s = Math.sin(phase * TAU) * stride, c = Math.cos(phase * TAU) * stride, up = (v) => Math.max(0, v);
  return {
    j: { uFR: -24 * s + 4, lFR: up(c) * 46 - 4, uBL: -22 * s - 8, lBL: up(c) * 28 + 8, uFL: 24 * s + 4, lFL: up(-c) * 46 - 4, uBR: 22 * s - 8, lBR: up(-c) * 28 + 8, neck: 214 + 2 * c, head: -212, tail: 5 * s },
    bob: -Math.abs(s) * 7,
  };
}

/**
 * A horse of the gods' chariots, facing right: cream, its mane and tail tawny, in gold harness with a plume.
 * Its legs move with canter(phase); at rest it stands. pose.eye: 0 shut .. 1 open.
 */
export function horse({ coat = '#f1e6cf', mane = '#b8702c', cloth = '#a3284e' } = {}) {
  const far = shade(coat, -0.16), gold = '#dba63a';
  const parts = [
    { id: 'tail', parent: 'body', at: [-150, -36], z: 4, rest: 18, draw: (c, p, pose, o) => { curve(c, [[-10, -8], [-40, 40], [-46, 110], [-30, 176], [-12, 120], [4, 60], [14, 6]], true, 0.4); paint(c, mane, o, { width: 3 }); for (const x of [-24, -10]) line(c, [[x * 0.4, 6], [x - 8, 70], [x - 6, 140]], rgba(INK, 0.3), 2, o); } },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      const s = [[-156, -10], [-146, -56], [-96, -74], [-20, -58], [60, -70], [124, -58], [150, -14], [130, 42], [70, 58], [-10, 60], [-84, 40], [-136, 34]];
      curve(c, s, true, 0.4); paint(c, coat, o, { width: 3.2, grad: o.mono ? null : topLight(c, coat, -74, 60, 0.16) });
      if (o.mono) return;
      curve(c, [[-54, -68], [-8, -62], [38, -70], [44, -8], [34, 26], [-50, 22], [-60, -12]], true, 0.25); paint(c, cloth, o, { width: 2.6 });
      line(c, [[-50, 14], [34, 18]], gold, 6, o); dots(c, [[-46, -2], [36, 0]], 13, 3, '#f6e3a8', o);
      line(c, [[42, -30], [146, -4]], INK, 13, o); line(c, [[42, -30], [146, -4]], gold, 8, o); dots(c, [[52, -28], [142, -6]], 15, 2.6, cloth, o);
    } },
    { id: 'neck', parent: 'body', at: [116, -34], z: 6, rest: 212, draw: (c, p, pose, o) => {
      curve(c, [[30, -34], [48, 40], [46, 100], [28, 152], [2, 146], [-6, 90], [2, 30], [14, -26]], true, 0.4); paint(c, mane, o, { width: 2.8 }); // the mane down the back of the neck
      curve(c, [[-52, -8], [-34, 60], [-20, 132], [22, 136], [30, 70], [40, 4], [24, -40], [-30, -38]], true, 0.4); paint(c, coat, o, { width: 3 });
      if (!o.mono) { line(c, [[-46, 18], [38, 8]], INK, 12, o); line(c, [[-46, 18], [38, 8]], gold, 7, o); }
    } },
    { id: 'head', parent: 'neck', at: [0, 128], z: 7, rest: -188, draw: (c, p, pose, o) => {
      for (const [x, col] of [[2, far], [-10, coat]]) { poly(c, [[x - 11, -26], [x - 3, -62], [x + 11, -26]]); paint(c, col, o, { width: 2.6 }); }
      const s = [[-28, 8], [-24, -24], [4, -34], [40, -22], [84, 14], [104, 34], [98, 54], [72, 54], [34, 34], [2, 36], [-20, 28]];
      curve(c, s, true, 0.38); paint(c, coat, o, { width: 3 }); if (o.mono) return;
      curve(c, [[76, 10], [104, 34], [98, 54], [74, 54], [68, 30]], true, 0.4); c.fillStyle = shade(coat, -0.2); c.fill();
      c.beginPath(); c.ellipse(93, 34, 4.4, 3, 0.7, 0, TAU); c.fillStyle = INK; c.fill(); line(c, [[98, 47], [78, 44]], INK, 2, o);
      const open = pose.eye ?? 1; c.beginPath(); c.ellipse(20, -8, 6.4, 5.4 * Math.max(0.14, open), 0.3, 0, TAU); c.fillStyle = '#2a1a12'; c.fill(); c.beginPath(); c.arc(22, -10, 1.6, 0, TAU); c.fillStyle = '#fff6dc'; c.fill();
      for (const q of [[[-20, -20], [58, 34]], [[52, -12], [44, 38]], [[-18, 20], [44, 38]]]) { line(c, q, INK, 7, o); line(c, q, gold, 4, o); }
      for (let k = -1; k <= 1; k++) { c.save(); c.translate(-2, -36); c.rotate(k * 0.42); curve(c, [[-6, 0], [-9, -26], [0, -52], [9, -26], [6, 0]], true, 0.4); paint(c, k ? cloth : '#e8b84a', o, { width: 2.2 }); c.restore(); }
    } },
  ];
  for (const [n, x, z] of [['FL', 82, 4.4], ['FR', 104, 6.4], ['BL', -122, 4.5], ['BR', -100, 6.5]]) {
    const col = z < 5 ? far : coat, back = n[0] === 'B';
    parts.push({ id: 'u' + n, parent: 'body', at: [x, 22], z, draw: (c, p, pose, o) => limb(c, 104, back ? 74 : 52, 28, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, 104], z: z + 0.05, draw: (c, p, pose, o) => {
      limb(c, 104, 27, 19, col, o); if (!o.mono) { line(c, [[-12, 84], [12, 84]], INK, 10, o); line(c, [[-12, 84], [12, 84]], gold, 6, o); }
      poly(c, [[-13, 100], [13, 100], [20, 124], [-14, 124]]); paint(c, '#5a4030', o, { width: 2.4 });
    }, contacts: [[0, 124]] });
  }
  return Object.assign(new Rig(parts), { reach: 620 });
}

/** A canter for the horse: the forelegs reach and fold, the hind legs drive. */
export function canter(phase, amt = 1) {
  const j = {}, q = (o) => Math.sin((phase + o) * TAU), up = (o) => Math.max(0, Math.cos((phase + o) * TAU));
  for (const [n, o] of [['FL', 0], ['FR', 0.12], ['BL', 0.45], ['BR', 0.57]]) { const back = n[0] === 'B'; j['u' + n] = amt * (-32 * q(o) + (back ? 4 : -12)); j['l' + n] = amt * (back ? 46 : 78) * up(o); }
  return { ...j, neck: 212 + 5 * amt * q(0.2), head: -188 - 3 * amt * q(0.2), tail: 18 + amt * (26 + 8 * q(0.3)) };
}

/** A war elephant, grey, with short tusks and a red cloth edged in gold. It faces right; the trunk hangs, and curls with pose.curl. */
export function elephant({ hide = '#7a7488', cloth = '#a8283c' } = {}) {
  const far = shade(hide, -0.2), gold = '#e2b13a';
  const parts = [
    { id: 'tail', parent: 'body', at: [-176, -60], z: 4, rest: 10, draw: (c, p, pose, o) => { limb(c, 120, 12, 6, far, o); curve(c, [[-9, 112], [9, 112], [10, 146], [0, 158], [-10, 144]], true, 0.4); paint(c, '#2a2430', o, { width: 2.4 }); } },
    { id: 'body', parent: null, at: [0, 0], z: 5, draw: (c, p, pose, o) => {
      curve(c, [[-182, -20], [-170, -92], [-110, -138], [-20, -150], [70, -136], [140, -104], [170, -30], [140, 56], [40, 84], [-90, 78], [-166, 46]], true, 0.36); paint(c, hide, o, { width: 3.6, grad: o.mono ? null : topLight(c, hide, -150, 84, 0.2) });
      if (o.mono) return;
      curve(c, [[-110, -137], [-20, -149], [62, -137], [74, -30], [66, 34], [-104, 36], [-122, -40]], true, 0.24); paint(c, cloth, o, { width: 3 }); line(c, [[-106, 22], [66, 20]], gold, 11, o); dots(c, [[-96, -4], [62, -6]], 16, 4, '#fff1c8', o);
      for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(-98 + k * 20, 44, 7, 0, TAU); paint(c, gold, o, { width: 1.8 }); }
    } },
    { id: 'head', parent: 'body', at: [150, -86], z: 7, draw: (c, p, pose, o) => {
      const k = pose.curl ?? 0; c.save(); c.lineCap = 'round'; // the trunk, tapering
      for (const [grow, col] of [[7, INK], [0, hide]]) for (let i = 0; i <= 30; i++) { const u = i / 30, x = 84 + 44 * u + 74 * k * Math.sin(u * 2.6), y = 18 + 200 * u * (1 - 0.72 * k * u), q = 34 - 22 * u + grow / 2; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fillStyle = o.mono || col; c.fill(); }
      c.restore();
      curve(c, [[-34, -52], [20, -84], [74, -66], [108, -10], [104, 44], [62, 70], [0, 56], [-36, 20]], true, 0.4); paint(c, hide, o, { width: 3.4, grad: o.mono ? null : topLight(c, hide, -84, 70, 0.2) });
      curve(c, [[72, 44], [112, 70], [150, 62], [118, 88], [70, 70]], true, 0.4); paint(c, '#f6ecd4', o, { width: 2.6 });
      if (!o.mono) { curve(c, [[28, -80], [70, -64], [98, -22], [70, -14], [40, -34]], true, 0.3); paint(c, gold, o, { width: 2.4 }); c.beginPath(); c.arc(66, -40, 8, 0, TAU); paint(c, cloth, o, { width: 1.8 }); c.beginPath(); c.ellipse(74, 8, 8, 6, 0.2, 0, TAU); c.fillStyle = '#fff6e0'; c.fill(); c.beginPath(); c.arc(77, 8, 4.4, 0, TAU); c.fillStyle = INK; c.fill(); }
    } },
    { id: 'ear', parent: 'head', at: [6, -34], z: 8, rest: 6, draw: (c, p, pose, o) => { curve(c, [[-6, -20], [26, 0], [22, 58], [-8, 110], [-58, 92], [-74, 34], [-52, -14]], true, 0.4); paint(c, shade(hide, -0.07), o, { width: 3.2 }); if (!o.mono) { curve(c, [[-10, 4], [8, 40], [-14, 84], [-46, 60], [-44, 16]], true, 0.4); c.fillStyle = rgba('#d8a0a0', 0.4); c.fill(); } } },
  ];
  for (const [n, x, z] of [['FL', 84, 4.4], ['FR', 112, 6.4], ['BL', -132, 4.5], ['BR', -106, 6.5]]) {
    const col = z < 5 ? far : hide;
    parts.push({ id: 'u' + n, parent: 'body', at: [x, 34], z, draw: (c, p, pose, o) => limb(c, 92, 74, 58, col, o) });
    parts.push({ id: 'l' + n, parent: 'u' + n, at: [0, 90], z: z + 0.05, draw: (c, p, pose, o) => { limb(c, 74, 58, 60, col, o); if (o.mono) return; for (const q of [-18, 0, 18]) { c.beginPath(); c.arc(q + 4, 92, 9, Math.PI, 0); c.fillStyle = '#efe4d0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); } }, contacts: [[0, 100]] });
  }
  const rig = new Rig(parts); rig.reach = 640; return rig;
}
