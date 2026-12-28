// The chariot of the gods, as the temple cars and painted scrolls show it: a gold car on two great spoked
// wheels, a swan at its prow, a tasselled canopy and a banner over it. Someone may stand in it, so it is drawn in
// two halves: chariotBack, then whoever rides, then chariotFront. It faces right from (0, 0), the ground under its
// axle, in a figure's own units; DECK is how high its floor stands. Its horses are horse() (cast/animals.mjs).
import { INK, paint, topLight, curve, poly, line, dots } from '../rig/paint.mjs';
import { drift, shade, rgba, TAU } from '../core/math.mjs';

export const DECK = 172;
const ROOF = -1035; // clear of the tallest crown
const GOLD = '#dba63a', DEEP = '#a8742a', RED = '#a3284e', CREAM = '#f6e3a8', BLUE = '#2f6fa8';
const R = 142;

function wheel(c, x, turn, near) {
  const g = near ? GOLD : DEEP;
  c.save(); c.translate(x, -R); c.rotate(turn);
  c.beginPath(); c.arc(0, 0, R, 0, TAU); c.arc(0, 0, R - 24, 0, TAU, true); paint(c, g, {}, { width: 3.4 });
  for (let k = 0; k < 12; k++) {
    c.save(); c.rotate(k / 12 * TAU);
    curve(c, [[-5, -28], [-9, -74], [-4, -R + 22], [4, -R + 22], [9, -74], [5, -28]], true, 0.3); paint(c, near ? shade(g, 0.12) : g, {}, { width: 2.2 });
    c.beginPath(); c.arc(0, -R + 12, 4.4, 0, TAU); c.fillStyle = near ? RED : shade(RED, -0.3); c.fill();
    c.restore();
  }
  c.beginPath(); c.arc(0, 0, 31, 0, TAU); paint(c, near ? RED : shade(RED, -0.3), {}, { width: 3 });
  c.beginPath(); c.arc(0, 0, 16, 0, TAU); paint(c, CREAM, {}, { width: 2.4 });
  c.restore();
}

function post(c, x, y0, y1) {
  c.beginPath(); c.roundRect(x - 8, y1, 16, y0 - y1, 6); paint(c, GOLD, {}, { width: 2.8 });
  for (let y = y1 + 40; y < y0 - 20; y += 74) { c.beginPath(); c.ellipse(x, y, 13, 7, 0, 0, TAU); paint(c, RED, {}, { width: 2.2 }); }
}

/** Indra's banner, blue, the thunderbolt on it. */
function indraFlag(c, top, w) {
  curve(c, [[-150, top - 146], [-230, top - 150 + w(3)], [-318, top - 118 + w(5)], [-392, top - 96 + w(7)], [-318, top - 78 + w(5)], [-232, top - 82 + w(3)], [-150, top - 66]], true, 0.35); paint(c, BLUE, {}, { width: 3 });
  c.save(); c.translate(-226, top - 116 + w(3)); // the thunderbolt on it
  for (const e of [-1, 1]) { curve(c, [[e * 4, 0], [e * 26, -15], [e * 46, 0], [e * 26, 15]], true, 0.4); paint(c, CREAM, {}, { width: 2 }); } c.restore();
}

/** What is behind whoever rides: the far wheel, the floor, the back rail, the far posts and the canopy with its banner.
 * flag: (c) => draws another banner than Indra's, from the top of its staff. */
export function chariotBack(c, t, { turn = 0, flag = null } = {}) {
  wheel(c, 34, turn, false);
  // the banner, behind everything, on its own staff
  const top = -1130, w = (k) => drift(k, t, 0.8) * 16;
  line(c, [[-150, -DECK], [-150, top - 150]], INK, 11, {}); line(c, [[-150, -DECK], [-150, top - 150]], GOLD, 7, {});
  if (flag) { c.save(); c.translate(-150, top - 146); flag(c); c.restore(); } else indraFlag(c, top, w);
  post(c, -112, -DECK, ROOF); post(c, 104, -DECK, ROOF);
  // the back of the car
  curve(c, [[-158, -DECK + 10], [-172, -300], [-146, -384], [-90, -350], [40, -342], [120, -330], [140, -DECK + 10]], true, 0.2); paint(c, shade(DEEP, -0.18), {}, { width: 3 });
  c.beginPath(); c.rect(-168, -DECK - 4, 330, 26); paint(c, DEEP, {}, { width: 3 });
}

/** What is before whoever rides: the side of the car with the swan at its prow, the near posts, the canopy, the near
 * wheel and the pole to the horses. */
export function chariotFront(c, t, { turn = 0, pole = 470 } = {}) {
  line(c, [[120, -DECK + 14], [300, -206], [pole, -262]], INK, 20, {}); line(c, [[120, -DECK + 14], [300, -206], [pole, -262]], GOLD, 14, {});
  // the side of the car
  const side = [[-176, -DECK + 18], [-190, -270], [-196, -372], [-160, -352], [-118, -296], [-20, -290], [84, -304], [150, -352], [178, -300], [166, -236], [150, -DECK + 18]];
  curve(c, side, true, 0.24); paint(c, GOLD, {}, { width: 3.6, grad: topLight(c, GOLD, -372, -150, 0.22) });
  c.save(); curve(c, side, true, 0.24); c.clip();
  c.fillStyle = RED; c.fillRect(-220, -262, 420, 56); line(c, [[-220, -262], [200, -262]], INK, 3, {}); line(c, [[-220, -206], [200, -206]], INK, 3, {});
  for (let x = -166; x < 160; x += 46) { for (let k = 0; k < 8; k++) { c.save(); c.translate(x, -234); c.rotate(k / 8 * TAU); c.beginPath(); c.ellipse(0, -11, 4.6, 9, 0, 0, TAU); c.fillStyle = CREAM; c.fill(); c.restore(); } c.beginPath(); c.arc(x, -234, 5, 0, TAU); c.fillStyle = GOLD; c.fill(); }
  dots(c, [[-180, -192], [170, -192]], 16, 4, RED, {}); dots(c, [[-180, -276], [170, -276]], 16, 3.4, shade(DEEP, -0.2), {});
  c.restore();
  // the swan's neck and head at the prow
  curve(c, [[140, -300], [196, -330], [222, -392], [200, -440], [176, -452], [172, -474], [200, -486], [232, -470], [252, -412], [238, -330], [190, -270], [150, -262]], true, 0.4); paint(c, '#f6efdc', {}, { width: 3.2 });
  poly(c, [[176, -474], [140, -456], [178, -452]]); paint(c, '#d9702c', {}, { width: 2.4 });
  c.beginPath(); c.arc(194, -468, 4.6, 0, TAU); c.fillStyle = INK; c.fill();
  // the canopy: a tiered gold roof, its fringe swinging
  const y = ROOF;
  post(c, -150, -330, y); post(c, 140, -330, y);
  for (let k = 0; k <= 12; k++) { const x = -196 + k * 32.4, s = drift(20 + k, t, 1.1) * 5; line(c, [[x, y + 8], [x + s, y + 40]], INK, 4, {}); line(c, [[x, y + 8], [x + s, y + 40]], GOLD, 2.2, {}); c.beginPath(); c.arc(x + s, y + 46, 8, 0, TAU); paint(c, k % 2 ? RED : CREAM, {}, { width: 2 }); }
  curve(c, [[-222, y + 14], [-196, y - 34], [-120, y - 96], [-6, y - 124], [108, y - 96], [186, y - 34], [212, y + 14]], true, 0.3); paint(c, RED, {}, { width: 3.6, grad: topLight(c, RED, y - 124, y + 14, 0.2) });
  for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) line(c, [[-6 + k * 60, y - 120 + Math.abs(k) * 22], [-6 + k * 300, y + 6]], rgba(GOLD, 0.9), 5, {});
  c.beginPath(); c.roundRect(-226, y, 442, 20, 8); paint(c, GOLD, {}, { width: 3 }); dots(c, [[-214, y + 10], [206, y + 10]], 22, 4, RED, {});
  curve(c, [[-34, y - 116], [-30, y - 152], [-6, y - 176], [18, y - 152], [22, y - 116]], true, 0.4); paint(c, GOLD, {}, { width: 3 });
  poly(c, [[-14, y - 168], [-6, y - 222], [2, y - 168]]); paint(c, GOLD, {}, { width: 2.6 });
  wheel(c, -14, turn, true);
}
