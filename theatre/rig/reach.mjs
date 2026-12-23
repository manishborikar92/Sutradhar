// An arm that ends exactly where it should. A pose from the library says how an arm hangs; when a hand
// must meet something (a string, a gift, another hand) the arm is turned until its palm is there.
import { clamp } from '../core/math.mjs';
import { PALM } from '../stage/facts.mjs';

const DEG = 180 / Math.PI;

/** The pose with one arm (`side` F or B) turned so its palm lands on a stage point, by the triangle of
 * shoulder, elbow and palm. bend says which side the elbow falls (1 behind and below, -1 before). A point
 * further than the arm is reached for, and missed. grip: how far past the wrist the point is met. */
export function reach(rig, pose, side, target, bend = 1, grip = PALM[1]) {
  const part = rig.byId[`arm${side}`], m = rig.solve(pose)[part.parent];
  const det = m[0] * m[3] - m[1] * m[2], x = target[0] - m[4], y = target[1] - m[5]; // the point as the body sees it
  const dx = (m[3] * x - m[2] * y) / det - part.at[0], dy = (m[0] * y - m[1] * x) / det - part.at[1];
  const l1 = rig.byId[`fore${side}`].at[1], l2 = rig.byId[`hand${side}`].at[1] + grip;
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const to = Math.atan2(-dx, dy); // a limb hangs down at angle 0
  const arm = to + bend * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ex = -Math.sin(arm) * l1, ey = Math.cos(arm) * l1; // the elbow
  const fore = Math.atan2(-(-Math.sin(to) * d - ex), Math.cos(to) * d - ey) - arm;
  return { ...pose, j: { ...pose.j, [`arm${side}`]: arm * DEG, [`fore${side}`]: Math.atan2(Math.sin(fore), Math.cos(fore)) * DEG, [`hand${side}`]: 0 } };
}

/** How far a hand can go from its shoulder, on the stage. */
export function armLength(rig, pose, side) {
  const m = rig.solve(pose)[`arm${side}`];
  return (rig.byId[`fore${side}`].at[1] + rig.byId[`hand${side}`].at[1] + PALM[1]) * Math.hypot(m[0], m[1]);
}
