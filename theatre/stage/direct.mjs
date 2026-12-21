// The director: decides how every plate of a film is shot, from what the plate shows and where it
// sits in the story, so a film declares what it wants to show and never hand-tunes a camera.
//
// A plate says what it shows: the place (`place`), who or what to look at (`on`: a puppet's x,
// ground and scale, or `focus`: a point), and, only when it matters, a size, an angle, a move or a
// transition. The director fills in the rest, after the reference films:
//   - a new place opens wide (an establishing shot), then the camera comes closer as the beat's
//     intensity rises: wide, full, medium, close, extreme;
//   - the camera always moves, and its move follows the moment: it pushes in on tension, pulls
//     back or rises on release, pans across a group or a reveal, and never repeats the move of the
//     plate before;
//   - a divine arrival is shot from below, an angry or shaken moment tilts the frame (a dutch
//     angle), a lonely one looks down on its subject;
//   - cuts stay inside a place; a new place dissolves in; time passing dips through black; a divine
//     light flashes; and no transition but a cut is used twice in a row.
// The frame never leaves the painted set: zoom and centre are clamped so its edges stay inside.
import { W, H } from '../core/frame.mjs';
import { clamp, smooth, lerp, drift } from '../core/math.mjs';
import { view } from './camera.mjs';
import { MOVE } from './plate.mjs';

/** A puppet's height at scale 1, from the feet to the top of the head. */
export const FIGURE = 640;

/** The shot sizes: how many figure heights the frame shows (`span`) and how far up the figure,
 * from the feet (0) to the crown (1), the frame's centre sits (`at`). An establishing shot shows
 * the whole set. */
export const SIZES = {
  establish: { span: null, at: 0.5 },
  wide: { span: 2.4, at: 0.62 },
  full: { span: 1.4, at: 0.52 },
  medium: { span: 0.95, at: 0.68 },
  close: { span: 0.6, at: 0.83 },
  extreme: { span: 0.36, at: 0.9 },
};
const LADDER = ['establish', 'wide', 'full', 'medium', 'close', 'extreme'];
/** The closest the camera comes: a puppet's paint holds up to here. */
const ZMAX = 3.2;

/** The moves, each an offset from the frame at the start to the frame at the end, in units of the
 * visible frame (zoom is a factor). `amount` scales with the plate's length. */
export const MOVES = {
  push: { z: 1.15 },
  pull: { z: 1 / 1.15 },
  panL: { x: -0.16 },
  panR: { x: 0.16 },
  rise: { y: -0.12, z: 1.05 },
  sink: { y: 0.1, z: 1.05 },
  drift: { z: 1.06 },
};

/** The transitions the director picks between, by what changes from one plate to the next. */
const TRANSITION = {
  place: { kind: 'dissolve', dur: 0.6 },
  time: { kind: 'dip', dur: 0.7 },
  divine: { kind: 'flash', dur: 0.5 },
  cut: { kind: 'cut', dur: 0 },
};

const DUTCH = (3.2 * Math.PI) / 180;

/** The beat of the story at time t, from the film's beats ({t, end, intensity, emotion}). */
export function beatAt(beats, t) {
  let b = null;
  for (const x of beats || []) if (x.t <= t + 1e-6) b = x;
  return b || { intensity: 0.5, emotion: 0 };
}

/** The size the story asks for: a new place opens wide; inside it, the size climbs with the beat's
 * intensity and with how long the camera has stayed in that place. */
function chooseSize(p, beat, prev, sameplace, run) {
  if (p.shot) return p.shot;
  if (!p.on && !p.focus) return 'establish';
  if (!sameplace) return beat.intensity >= 0.85 ? 'full' : 'wide';
  let k = 1 + Math.round(beat.intensity * 2) + Math.min(1, run - 1);
  if (beat.intensity >= 0.9 && run >= 3) k = 5;
  if (prev && LADDER.indexOf(prev) === k) k += beat.intensity >= 0.6 ? 1 : -1; // never the same size twice
  if (p.group) k = Math.min(k, 2); // a group is never cut into pieces
  return LADDER[clamp(k, 1, 5)];
}

/** The angle: from below for a god's arrival or a ruler's command, a tilt for anger or shock, from
 * above for loneliness and loss. */
function chooseAngle(p, beat, prev) {
  if (p.angle !== undefined) return p.angle;
  if (!p.on) return null; // an angle is taken on someone; a place or a thing is shot straight
  if (p.divine) return 'low';
  const a = pickAngle(beat);
  return a && a === prev ? null : a; // a tilt or a look down once, then straight again
}
function pickAngle(beat) {
  if (beat.intensity >= 0.85 && beat.emotion <= -0.5) return 'dutch';
  if (beat.emotion <= -0.6 && beat.intensity < 0.7) return 'high';
  return null;
}

/** The move: in on tension, back or up on release, across on a reveal or a group, and never the
 * move of the plate before. */
function chooseMove(p, beat, size, angle, prev, pan) {
  if (p.move) return p.move;
  const order = [];
  if (angle === 'low') order.push('rise');
  if (angle === 'high') order.push('sink');
  if (size === 'establish' || size === 'wide') order.push(p.group ? (pan > 0 ? 'panR' : 'panL') : 'pull', 'panR', 'panL', 'push');
  else if (beat.intensity >= 0.7) order.push('push', 'rise', 'panR');
  else if (beat.emotion >= 0.5) order.push('pull', 'rise', 'push');
  else if (p.group) order.push(pan > 0 ? 'panR' : 'panL', 'push', 'pull');
  else order.push('push', 'pull', 'panR', 'panL');
  return order.find((m) => m !== prev) || 'drift';
}

/** The frame for a size on a subject: { x, y, z }. */
function frameOn(p, size) {
  const f = frameFor(p, size);
  if (p.zoom) f.z = p.zoom;
  f.z = clamp(f.z, 1.04, ZMAX);
  return f;
}
function frameFor(p, size) {
  if (size === 'establish' || (!p.on && !p.focus)) return { x: p.focus?.[0] ?? W / 2, y: p.focus?.[1] ?? H / 2, z: 1.04 };
  const s = SIZES[size];
  if (p.focus && !p.on) return { x: p.focus[0], y: p.focus[1], z: Math.max(1.04, H / (FIGURE * s.span * (p.focus[2] ?? 1))) };
  const [x, ground, scale] = p.on;
  const h = FIGURE * scale;
  const z = Math.max(1.04, H / (h * s.span));
  const fx = p.focus ? p.focus[0] : x;
  const fy = p.focus ? p.focus[1] : ground - h * s.at;
  return { x: fx, y: fy, z };
}

/** Keep a figure's head in the frame for any shot wider than a close-up: the frame's top stays
 * above the crown (`tall` is the figure's height with its crown, in figure heights). */
function headroom(f, p, size) {
  if (!p.on || size === 'close' || size === 'extreme') return f;
  const [, ground, scale] = p.on;
  const top = ground - FIGURE * scale * (p.tall ?? 1.12);
  const hv = H / f.z;
  return { ...f, y: Math.min(f.y, top + hv * 0.44) };
}

/** Keep the visible frame inside the painted set (0..W by 0..H) with room for the drift. */
function inside(f, rot) {
  const tilt = Math.cos(rot) + (H / W) * Math.abs(Math.sin(rot));
  const z = Math.max(f.z, 1.04 * tilt);
  const m = MOVE.drift * 1.2;
  const hw = (W * tilt) / (2 * z) + m, hh = (H * tilt) / (2 * z) + m;
  const x = hw * 2 >= W ? W / 2 : clamp(f.x, hw, W - hw);
  const y = hh * 2 >= H ? H / 2 : clamp(f.y, hh, H - hh);
  return { x, y, z };
}

/**
 * Plan the shots of a film: for each shot (with t0, t1 and the plate's spec in `spec`), set
 * `cam = { from, to, rot }`, `size`, `move`, `angle`, and its transition in `in` unless the plate set
 * one. `beats` are the story's beats, re-timed to the narration.
 */
export function direct(shots, beats) {
  let prev = null, run = 0, pan = 1, lastTr = null;
  for (const sh of shots) {
    const p = sh.spec || {};
    const beat = beatAt(beats, (sh.t0 + sh.t1) / 2);
    const sameplace = prev && p.place && prev.spec?.place === p.place;
    run = sameplace ? run + 1 : 1;
    const size = chooseSize(p, beat, prev?.size, sameplace, run);
    const angle = chooseAngle(p, beat, prev?.angle);
    const move = chooseMove(p, beat, size, angle, prev?.move, pan);
    if (move === 'panL' || move === 'panR') pan = -pan;
    const rot = angle === 'dutch' ? DUTCH * (p.flip ? -1 : 1) : 0;
    const base = frameOn(p, size);
    if (angle === 'low') base.y += (0.12 * H) / base.z;
    if (angle === 'high') base.y -= (0.08 * H) / base.z;
    const len = sh.t1 - sh.t0;
    const amt = clamp(len / 4.5, 0.6, 1.5) * (p.amount ?? 1);
    const mv = MOVES[move] || MOVES.drift;
    const zk = Math.pow(mv.z ?? 1, amt);
    const span = (q) => (q * (move.startsWith('pan') ? W : H)) / base.z;
    // pull and sink start close and end on the frame; the rest start on the frame and travel
    const back = move === 'pull';
    const a = back ? { ...base, z: base.z / zk } : { ...base };
    const b = back ? { ...base } : { ...base, z: base.z * zk };
    if (mv.x) { a.x -= (span(mv.x) * amt) / 2; b.x += (span(mv.x) * amt) / 2; }
    if (mv.y) { a.y -= (span(mv.y) * amt) / 2; b.y += (span(mv.y) * amt) / 2; }
    if (p.to) { b.x = p.to[0] ?? b.x; b.y = p.to[1] ?? b.y; }
    sh.cam = { from: inside(headroom(a, p, size), rot), to: inside(headroom(b, p, size), rot), rot };
    Object.assign(sh, { size, move, angle });
    if (!sh.fixedIn) {
      let tr = TRANSITION.cut;
      if (p.divine && !(prev?.spec?.divine)) tr = TRANSITION.divine;
      else if (p.time) tr = TRANSITION.time;
      else if (prev && !sameplace) tr = TRANSITION.place;
      if (tr.kind !== 'cut' && lastTr === tr.kind) tr = tr.kind === 'dissolve' ? TRANSITION.cut : TRANSITION.place;
      sh.in = { ...tr };
    }
    lastTr = sh.in?.kind === 'cut' ? null : sh.in?.kind;
    prev = sh;
  }
  return shots;
}

/** Set the camera for a planned shot at time t; returns its progress 0..1. */
export function shoot(fr, sh, t, { hold = 0.4 } = {}) {
  const c = sh.cam;
  const len = Math.max(1, sh.t1 - sh.t0 + hold);
  const u = smooth(clamp((t - sh.t0) / len));
  const z = lerp(c.from.z, c.to.z, u) * (1 + MOVE.breathe * drift(11, t, 0.15));
  const x = lerp(c.from.x, c.to.x, u) + MOVE.drift * drift(3, t, 0.11);
  const y = lerp(c.from.y, c.to.y, u) + MOVE.drift * 0.6 * drift(5, t, 0.09);
  fr.cam = { x, y, zoom: z, rot: c.rot * (0.85 + 0.15 * u) };
  view(fr.ctx, fr.cam, 1);
  return u;
}

/** One line per shot, for reading a film's coverage at a glance. */
export function coverage(shots) {
  return shots.map((s) => `${s.t0.toFixed(2).padStart(7)} ${(s.spec?.place || '-').padEnd(8)} ${s.size.padEnd(9)} ${(s.angle || '').padEnd(5)} ${s.move.padEnd(5)} ${s.in.kind}`).join('\n');
}
