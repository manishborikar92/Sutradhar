// What the film's shots and its staging trials share: the places, the cast, the dog, the chariot and the march.
// Everyone goes from left to right, towards heaven; the king is first and the dog last. Indra and his chariot come
// from the right and face the other way, so the dog is always between the king's hand and the car.
import { W, H } from '../../theatre/core/frame.mjs';
import { drift, lerp, clamp, smooth, inv } from '../../theatre/core/math.mjs';
import { humanoid } from '../../theatre/rig/humanoid.mjs';
import { walk } from '../../theatre/rig/poses.mjs';
import { reach } from '../../theatre/rig/reach.mjs';
import { shoot as frame } from '../../theatre/stage/direct.mjs';
import { creature } from '../../theatre/stage/puppet.mjs';
import { drawLit } from '../../theatre/stage/light.mjs';
import { player, put, poseOf, seg } from '../../theatre/actions/common.mjs';
import { mountain, snowfall } from '../../theatre/sets/mountain.mjs';
import { cityGate } from '../../theatre/sets/citygate.mjs';
import { chariotBack, chariotFront, DECK } from '../../theatre/props/chariot.mjs';
import { track, footprint, pawprint } from '../../theatre/props/tracks.mjs';
import { godRays, haloRings } from '../../theatre/props/atmosphere.mjs';
import { glowDisc, motes } from '../../theatre/props/sky.mjs';
import * as CAST from '../../theatre/cast/index.mjs';

export const at = (c, x, y, fn) => { c.save(); c.translate(x, y); fn(c); c.restore(); };
const opt = (o, t, S, sh) => (typeof o === 'function' ? o(t, S, sh) : o);

/** A shot on the snow, at an hour of the day; `wind` blows the snow across it. */
export const snow = (hour, o, draw, wind = 0.25) => (fr, t, S, sh) => { frame(fr, sh, t); mountain(fr, t, { hour, ...opt(o, t, S, sh) }); draw(fr, t, S, sh); if (wind > 0) snowfall(fr, t, { wind, n: hour === 'gold' ? 70 : 150 }); };
export const gold = (o, draw, wind = 0.12) => snow('gold', o, draw, wind);
export const grey = (o, draw, wind = 0.45) => snow('grey', o, draw, wind);
export const gate = (o, draw) => (fr, t, S, sh) => { frame(fr, sh, t); cityGate(fr, t, opt(o, t, S, sh)); draw(fr, t, S, sh); };

/** Someone of the cast on their own. `touch`: a stage point the near hand is laid on, and how far it has come (0..1). */
export function one(fr, t, rig, x, ground, scale, o = {}) {
  const p = player(rig, x, ground, scale, { hold: { F: null, B: null }, ...o }); let pose = poseOf(p, t);
  if (o.touch) { const k = o.touch[2] ?? 1, to = reach(rig, pose, 'F', o.touch); pose = { ...pose, j: { ...pose.j, armF: lerp(pose.j.armF, to.j.armF, k), foreF: lerp(pose.j.foreF, to.j.foreF, k) } }; }
  return put(fr, p, pose);
}

/** The dog: standing, sitting, or trotting by `phase`. up: how far it lifts its head, in degrees; pant, breath and look as its rig has them. */
const dogTurn = (S, t, { sit = 0, phase = null, up = 0 }) => {
  const rest = S.D.rest0, base = phase == null ? rest : { ...rest, ...CAST.trot(phase).j }, s = smooth(sit), j = {};
  for (const k of Object.keys(rest)) j[k] = lerp(base[k], CAST.DOG.sit.j[k] ?? rest[k], s);
  j.neck += up * 0.25 + drift(7, t, 0.3) * 2; j.head -= up + drift(9, t, 0.4) * 3; j.tail += Math.sin(t * 5.2) * 5;
  return { j, rot: 36 * s };
};
export function dogAt(fr, t, S, x, ground, scale, o = {}) {
  const { pant = 0, breath = null, flip = false, eye = 1, alpha = 1 } = o, { j, rot } = dogTurn(S, t, o), b = (t + 0.9) % 3.9, blink = b < 0.13 ? 0.1 : 1;
  return creature(fr, S.D, { t, j, pant, look: 0.5, eye: eye * blink, breath: breath ?? 0.5 + 0.5 * Math.sin(t * 3.1) }, { x, ground, scale, flip, rot: (flip ? 1 : -1) * rot, alpha });
}
/** Where it would be, without drawing it. */
export const dogPose = (S, t, x, ground, scale, o = {}) => { const { j, rot } = dogTurn(S, t, o); return S.D.plant({ j, root: { x, y: 0, scale, rot: -rot } }, ground); };
/** A point on the dog's side, where a hand lies. */
export const sideOf = (S, q, xy = [6, -30]) => S.D.point(q, 'body', xy);

/** Heaven's chariot, facing left at (x, ground) under its axle, with whoever rides in it: [[rig, dx, options], ...].
 * run: 0 standing .. 1 at a canter; lift: how far off the snow it is. */
export function car(fr, t, S, x, ground, s, riders = [], { run = 0, lift = 0, glow = 0.5, flip = true, tilt = 0 } = {}) {
  const c = fr.ctx, f = flip ? -1 : 1, g = ground - lift, turn = -t * 2.6 * run;
  if (glow) glowDisc(fr, c, x, g - 420 * s, 640 * s, '#ffd98a', glow);
  c.save(); c.translate(x, g); c.rotate(tilt); c.translate(-x, -g);
  if (lift < 40) at(c, x, ground, (d) => { d.scale(1, 0.14); d.beginPath(); d.arc(0, 0, 220 * s, 0, 7); d.fillStyle = 'rgba(70,36,58,0.4)'; d.fill(); });
  const team = [[408, -16, 0.1, S.H1], [370, 0, 0.42, S.H2]];
  for (const [dx, dy, ph, rig] of team) creature(fr, rig, { t, j: run > 0 ? CAST.canter(t * 1.5 + ph, run) : { neck: 212 + drift(ph * 10, t, 0.4) * 6, tail: 18 + drift(ph * 20, t, 0.6) * 6 } }, { x: x + f * dx * s, ground: lift > 0 ? g - 250 * s + dy * s : g + dy, scale: s * 1.05, flip, aloft: lift > 0 });
  at(c, x, g, (d) => { d.scale(f * s, s); chariotBack(d, t, { turn }); });
  for (const [rig, dx, o] of riders) one(fr, t, rig, x + f * dx * s, g - DECK * s, s, { flip, aloft: true, ...o });
  at(c, x, g, (d) => { d.scale(f * s, s); chariotFront(d, t, { turn, pole: 330 }); });
  c.restore();
}

/** The king and those behind him, in the order they walked: [who, how far behind]. The dog is last. */
export const LINE = ['Y', 'Bh', 'Ar', 'Na', 'Sa', 'Dr'];
/** Some of them walking. x0: where the first is at `from`, `speed` in stage units a second; falls: { who: time }, one who
 * falls stays where they fell. */
export function march(fr, t, S, { who = LINE, x0, ground, scale, from, speed = 60, gap = 150, falls = {}, dog = true, slow = null }) {
  const x = (q) => x0 + speed * ((slow ? Math.min(q, slow) : q) - from), list = who.map((w, i) => [w, i * gap * (scale / 0.62)]);
  for (const [w, back] of [...list].reverse()) {
    const e = falls[w], down = e != null && t > e - 0.35, px = (down ? x(e - 0.35) : x(t)) - back;
    const step = { ...walk(px / 150 / (scale / 0.62) + back * 0.013, { stride: 0.72 }), face: { brow: 'sad', open: 0.8, lookY: 0.3 } };
    if (e == null) one(fr, t, S[w], px, ground, scale, { keys: [[0, step]], seed: 3 + back });
    else one(fr, t, S[w], px, ground + 6 * seg(t, e, e + 0.3), scale, { keys: down ? [[e - 0.35, step], [e, 'beaten', 'in'], [e + 0.45, 'lie', 'in']] : [[0, step]], seed: 3 + back, face: { open: 0.8 * (1 - seg(t, e, e + 0.5)) } });
  }
  if (dog) { const back = list.length * gap * (scale / 0.62) + 10; dogAt(fr, t, S, x(t) - back, ground + 14, scale, { phase: (x(t) - back) / 150, up: 8 }); }
  return x;
}

export const LOOKS = {
  invite: { j: { armF: -74, foreF: -16, armB: 14, foreB: -20, torso: -2 }, face: { brow: 'lift' } },
  order: { j: { armF: -52, foreF: -12, armB: 16, foreB: -24, torso: 3, head: 8 }, hands: { F: 'point' }, face: { brow: 'stern', lookY: 0.7 } },
  no: { j: { armF: -34, foreF: -104, armB: 10, foreB: -10, head: -2, torso: -1, thighB: 4, thighF: -4 }, face: { brow: 'calm' } },
  asks: { j: { armF: -30, foreF: -88, armB: 14, foreB: -14, torso: 6, head: 6 }, face: { brow: 'lift' } },
  toDog: { j: { armF: -30, foreF: -14, armB: 10, foreB: -10, head: 12, torso: 4, thighB: 3, thighF: -3 }, face: { lookY: 0.8, brow: 'calm' } },
};

export function rigs() {
  const D = CAST.dog(), rest0 = Object.fromEntries(D.parts.filter((p) => p.id !== 'body').map((p) => [p.id, p.rest ?? 0]));
  D.rest0 = rest0;
  return {
    Y: humanoid(CAST.yudhishthiraLast), Bh: humanoid(CAST.bhimaLast), Ar: humanoid(CAST.arjunaLast), Na: humanoid(CAST.nakulaLast), Sa: humanoid(CAST.sahadevaLast), Dr: humanoid(CAST.draupadiLast),
    I: humanoid(CAST.indra), Dh: humanoid(CAST.dharma), K: humanoid(CAST.yudhishthira), D, H1: CAST.horse({ coat: '#dcc7a4' }), H2: CAST.horse(),
  };
}
export { frame, drawLit, seg, player, put, poseOf, reach, walk, track, footprint, pawprint, godRays, haloRings, glowDisc, motes, snowfall, W, H, lerp, clamp, inv, smooth, drift, DECK, CAST };
