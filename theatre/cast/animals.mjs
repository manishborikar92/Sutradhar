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
