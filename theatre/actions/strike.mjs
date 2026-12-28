// Striking with a weapon in the hand: the arm goes up and back, comes down, and the weapon's far end
// meets the mark at `hit`; then it is drawn back. The one who strikes must be near enough to touch.
//
//   strike({ by: bhima, to: demon, weapon: 'mace', start: 3, hit: 3.7, end: 4.6 }).draw(fr, t);
// `breaks`: a sword that snaps on what it strikes; the hilt stays in the hand and the blade flies off.
import { reach } from '../rig/reach.mjs';
import { act } from '../stage/facts.mjs';
import { clamp, ease } from '../core/math.mjs';
import { weapon as held } from '../rig/humanoid.mjs';
import { struck } from './shoot.mjs';
import { poseOf, put, chestOf, seg, blend, aimHeld, atMoment, unit } from './common.mjs';

/** The far end of a weapon, seen by the hand that holds it. */
export const TIPS = { mace: [0, -115], sword: [-14, -162], staff: [0, -108], sceptre: [0, -144], bowstave: [-4, -196], trishul: [-64, -286], hammer: [34, -102] };

/** mark: a stage point to hit in place of the chest of `to`. */
export function strike({ by, to = null, mark = null, weapon, start, hit: asked, end, breaks = false }) {
  const hit = Math.round(asked * 30) / 30; // on a frame, so the touch is seen
  const { rig } = by, tip = TIPS[weapon];
  if (!tip) throw new Error(`no weapon ${weapon} to strike with: ${Object.keys(TIPS).join(', ')}`);
  const aim = mark ?? chestOf(to, hit), holds = (t) => ({ ...by.hold, F: breaks && t >= hit ? 'hilt' : weapon, ...(rig.identity?.holds?.B === weapon ? { B: null } : {}) });
  const body = (t, torso) => { const p = poseOf(by, t); return { ...p, j: { ...p.j, torso: (p.j.torso || 0) + torso }, hold: holds(t), hands: { ...p.hands, F: 'fist' } }; };
  const raised = (t) => { const p = body(t, -8); return { ...p, j: { ...p.j, armF: -150, foreF: -40, handF: 150 }, face: { ...p.face, brow: 'stern' } }; };
  const landed = (t) => { // the fist behind the mark on the line from the shoulder, the weapon's end on it
    const p = body(t, 7), sh = rig.point(p, 'armF'), L = Math.hypot(...tip) * unit(rig, p), d = Math.hypot(aim[0] - sh[0], aim[1] - sh[1]) || 1;
    const fist = [aim[0] - ((aim[0] - sh[0]) / d) * L, aim[1] - ((aim[1] - sh[1]) / d) * L];
    return { ...aimHeld(rig, reach(rig, p, 'F', fist, 1, 0), 'F', tip, aim), face: { ...p.face, brow: 'stern' } };
  };
  const at = (t) => {
    const up = start + (hit - start) * 0.62;
    if (t < up) return blend(body(t, 0), raised(t), seg(t, start, up));
    if (t < hit) return blend(raised(t), landed(t), ease.in(clamp((t - up) / (hit - up))));
    return blend(landed(t), body(t, 0), seg(t, hit + 0.1, end));
  };
  return {
    at,
    draw(fr, t, { only = null } = {}) {
      const pose = at(t);
      if (to && only !== 'by') put(fr, to, poseOf(to, t));
      put(fr, by, pose);
      if (t >= hit) struck(fr.ctx, { hit: t - hit, target: aim, u: unit(rig, pose) * 1.6 }, by.flip ? -1 : 1);
      if (breaks && t >= hit) blade(fr.ctx, t - hit, aim, unit(rig, pose), by.flip ? 1 : -1, by.ground);
      if (t >= start && t <= end) act(fr, { kind: 'strike', by: by.id, to: to?.id ?? null, ...(atMoment(t, hit) ? { mark: aim, touch: rig.point(pose, 'handF', tip) } : {}) });
    },
  };
}

/** The broken blade: thrown up from where it struck, turning, until it lies on the ground. */
function blade(c, q, at, u, m, ground) {
  const v = [m * 330 * u, -620 * u], g = 1900 * u, y1 = ground + 26 * u, land = (-v[1] + Math.sqrt(v[1] ** 2 + 2 * g * (y1 - at[1]))) / g, z = Math.min(q, land);
  c.save(); c.translate(at[0] + v[0] * z, at[1] + v[1] * z + 0.5 * g * z * z); c.rotate(q < land ? m * z * 9 : m * Math.PI * 0.5); c.scale(u * 0.9, u * 0.9);
  c.beginPath(); c.rect(-60, -230, 120, 168); c.clip(); held(c, 'sword', {}); c.restore(); // all of the sword above its stump
}
