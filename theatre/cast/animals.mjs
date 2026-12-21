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
