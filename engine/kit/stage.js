/**
 * The stage: turns a blocking (06_blocking.yaml, resolved into cues.js BLOCKING) into a film,
 * in whichever look the blocking names. Nothing here knows how a look draws: the look's kit
 * (engine/looks/<name>/kit.js, registered in engine/looks/index.js) draws the surface, the
 * set, the far backdrop, the ground, the cast and the captions, and says how its characters
 * move in time (on ones, twos or threes).
 *
 *   import * as CUES from "./cues.js";
 *   import { stage } from "./engine/kit/stage.js";
 *   stage(CUES).mount();                      // a film made of blocking alone
 *   stage(CUES, { actors: { hero: (t, s) => s }, front(c, t, cam, rig) {} }).mount();
 *
 * The blocking places the cast (the look's cast library, dressed), the set (the look's set
 * library), the light, the sky and the camera; each actor walks on its step events with planted
 * feet, turns, acts from the action vocabulary (puppet.js POSES), feels (EMOTIONS), jolts on
 * impacts and speaks with the lip-sync track.
 *
 * A camera key on an actor follows it, its lift into the air included.
 *
 * Signature moments, the few beats no library move can play, are the second argument:
 *   actors: { name(t, state, rig, now) -> state }  change an actor's state ({ pose, x, y, depth,
 *                                         alpha, air, size, hidden }); t is the look's held time
 *                                         (the drawing on screen), now the frame's own time, for a
 *                                         figure carried smoothly across the picture (a flight)
 *                                         while its drawing holds
 *   behind(L, t, cam, rig)                draw in the set layer, behind the cast
 *   front(c, t, cam, rig)                 draw in world space in front of the cast
 *   over(c, t, cam, rig)                  draw in screen space under the captions
 *   light(t, base) -> { dim, warm }       change the light
 * rig gives them the stage: rig.actor(name, t), rig.spec[name], rig.x(name, t), rig.env(t, cam),
 * rig.look (the kit), m, ground.
 *
 * The kit contract (every look's kit.js exports these):
 *   look, FONTS, TRANSITIONS { name: seconds }, MOTION { step, boil }, SET, castOf, upmOf,
 *   surface(c, env), layer(c, fn, env), backdrop(L, env), ground(L, y, env),
 *   drawFigure(c, pose, spec, o), enter(t, t0) -> depth, caption(c, text, a), plate(c, text, y, a, o),
 *   and optionally over(c, env): drawn in screen space over the picture, under the captions
 * env: { t, cam, light: { at, dim, warm }, params, backdrop, ground, sky, groundY, view, drawing }
 * (drawing: the index of the drawing on screen at t, which changes every MOTION.step frames).
 */
import { lerp, smoother, ramp } from "../core.js";
import { createFilm } from "../film.js";
import { composePoster } from "./poster.js";
import { applyCamera } from "../camera.js";
import { resolve, act, tremor, withFeel, life, POSES, stature } from "../puppet.js";
import { place } from "../figure.js";
import { dragAt } from "./follow.js";
import { m, registerGround, viewOf } from "../world.js";
import { stepper, armSwing } from "./walk.js";
import { hit, turnTo, jawFrom, lightTrack } from "./tracks.js";
import { takes, captions, enterTable } from "./takes.js";
import { LOOKS } from "../looks/index.js";

const GROUND = 0, FPS = 30;

/** Does this key's pose place its own feet (a kneel, a plead) rather than stand on the walk's? */
const ownFeet = (k) => k.feet;

/** One actor's state over time, from its blocking. */
export function actorTrack(name, a, spec, o = {}) {
  const jaw = o.jaw ?? (() => 0), seed = o.seed ?? 3;
  const walks = [];
  let x = m(a.x);
  for (const w of a.walks) {
    const wk = stepper(spec, w.strikes, x, m(w.to), { lift: w.lift, stance: w.stance });
    wk.swing = w.swing;
    walks.push(wk);
    x = m(w.to);
  }
  const keys = a.acts.map(([t, pose, mods, dur, ease]) => {
    const k = [t, { ...resolve(pose), ...mods }, dur, ease];
    k.feet = "footF" in (POSES[pose] ?? {}) || "footF" in mods;
    return k;
  });
  if (!keys.length) keys.push(Object.assign([0, resolve("stand"), 0.45, "back"], { feet: false }));
  const feel = a.feel.map(([t, e, d]) => [t, e, d]);
  return (t) => {
    const p = act(keys, t, { lagHands: a.lag });
    // where the body is: the last walk that has begun (or, before any, standing at the first's start)
    let w = null;
    for (const wk of walks) if (t >= wk.start) w = wk;
    if (!w && walks.length) w = walks[0];
    let rx = m(a.x);
    if (w) {
      const s = w(t);
      rx = s.x;
      // the walk's feet hold while walking, and after it until a pose places its own feet
      let ki = -1;
      for (let i = 0; i < keys.length; i++) if (keys[i][0] <= t) ki = i;
      let wgt = 1;
      if (!(t > w.start && t < w.end) && ki >= 0) {
        const k = keys[ki], prev = keys[ki - 1], e = smoother(ramp(t, k[0], k[0] + k[2]));
        if (ownFeet(k)) wgt = prev && ownFeet(prev) ? 0 : 1 - e;
        else if (prev && ownFeet(prev)) wgt = e;
      }
      if (wgt > 0) {
        p.footF = [lerp(p.footF[0], s.footF[0], wgt), lerp(p.footF[1], s.footF[1], wgt)];
        p.footB = [lerp(p.footB[0], s.footB[0], wgt), lerp(p.footB[1], s.footB[1], wgt)];
        p.y += s.y * wgt;
      }
      if (w.swing && t > w.start && t < w.end) {
        const sw = armSwing(w, t);
        p.handF = [p.handF[0] + 40 * sw, p.handF[1]]; p.handB = [p.handB[0] - 40 * sw, p.handB[1]];
      }
    }
    let turn = a.face;
    for (const [t0, to, d] of a.turns) turn = lerp(turn, to, smoother(ramp(t, t0, t0 + d)));
    p.turn = turnTo(turn);
    for (const [at, px, d] of a.hits) p.y += hit(t, at, d) * px;
    const [dx, dy] = tremor(t, seed, a.tremor); p.x += dx; p.y += dy;
    // a still body breathes and shifts its weight; walking carries its own motion
    const walking = w && t > w.start && t < w.end;
    if (!walking && (a.life ?? 1) > 0) {
      const L = life(t, seed, a.life ?? 1);
      p.y += L.y; p.lean += L.lean; p.head += L.head;
      p.handF = [p.handF[0], p.handF[1] + L.hand]; p.handB = [p.handB[0], p.handB[1] + L.hand];
    }
    p.jaw = Math.max(p.jaw ?? 0, jaw(name, t));
    const alpha = a.on ? ramp(t, a.on[0], a.on[0] + 0.3) * (1 - ramp(t, a.on[1] - 0.3, a.on[1])) : 1;
    return { pose: feel.length ? withFeel(p, feel, t) : p, x: rx, y: 0, alpha, depth: 0, enter: a.enter, air: false };
  };
}

/** The time a look's characters are drawn at: held for `step` frames (on twos, on threes). */
export const heldTime = (t, step = 1) => (step > 1 ? (Math.floor(t * FPS / step + 1e-6) * step) / FPS : t);

/** Build the film from cues.js (CUES, META, TIMELINE, SHOTS, LIPSYNC, BLOCKING). */
export function stage(cues, sig = {}) {
  const { META, TIMELINE: T, LIPSYNC, BLOCKING: B } = cues;
  // no shot list yet: one take over the whole film, following the cast
  const SHOTS = cues.SHOTS?.length ? cues.SHOTS : [{ id: "take", start: 0, end: META.duration, framing: "ws", transition: "cut", path: [] }];
  if (!B) throw new Error("this episode has no 06_blocking.yaml");
  const L = LOOKS[B.look];
  if (!L) throw new Error(`no kit for look ${B.look} (engine/looks/index.js)`);
  const END = SHOTS[SHOTS.length - 1].end;
  // drawings held `step` frames (the film's own step, else the look's), fast action on ones
  const step0 = B.motion?.step ?? L.MOTION?.step ?? 1, ones = B.motion?.ones ?? [];
  const stepAt = (t) => (ones.some(([a, b]) => t >= a && t < b) ? 1 : step0);
  const jaw = jawFrom(LIPSYNC ?? {});

  // the cast and their tracks
  const spec = Object.fromEntries(Object.entries(B.cast).map(([n, c]) => [n, L.castOf(c.archetype, c.dress ?? {}, B.params)]));
  const names = Object.keys(B.actors).sort((a, b) => (B.actors[a].z ?? 0) - (B.actors[b].z ?? 0));
  const tracks = Object.fromEntries(names.map((n, i) => [n, actorTrack(n, B.actors[n], spec[n], { jaw, seed: i + 2 })]));
  // where an actor is: smooth, for the camera to follow
  const actor = (n, t, now = t) => {
    let s = tracks[n](t);
    if (s.enter != null) s.depth = L.enter(t, s.enter);
    if (sig.actors?.[n]) s = sig.actors[n](t, s, rig, now) ?? s;
    return s;
  };
  // secondary motion: what hangs off each body (tail, ribbons, hem) follows it late and settles
  // (kit/follow.js); pose.drag is where it has been carried, in the figure's local units
  const tall = Object.fromEntries(names.map((n) => [n, stature(spec[n].bones)]));
  const dragMemo = new Map();
  const dragOf = (n, th) => {
    if (spec[n].follow === false) return null;
    const key = `${n}|${th.toFixed(4)}`;
    if (dragMemo.has(key)) return dragMemo.get(key);
    // the body's own travel, at its size now: a figure that grows or shrinks by its power carries
    // its parts with it, so a change of size is not motion they lag behind
    const size = actor(n, th, th).size;
    const hang = (tau) => {
      const q = actor(n, tau, tau);
      return { place: place(spec[n], q.pose, { x: q.x, y: GROUND - (q.y ?? 0), size }), at: [0, -0.55 * tall[n]], height: tall[n] };
    };
    const d = dragAt(hang, th, { ...(L.FOLLOW ?? {}), ...(spec[n].follow ?? {}) });
    if (dragMemo.size > 4000) dragMemo.clear();
    dragMemo.set(key, d);
    return d;
  };
  // what is drawn: the actor at the look's held time, so it moves on its own drawings (a hook
  // may still carry it smoothly through the frame's own time)
  const drawn = (n, t) => {
    const th = heldTime(t, stepAt(t)), s = actor(n, th, t), drag = dragOf(n, th);
    return drag ? { ...s, pose: { ...s.pose, drag } } : s;
  };
  const chest = (n) => m((spec[n].height ?? 1.7) * 0.62);
  const xOf = (n, t) => actor(n, t).x;

  // the light
  const baseLight = lightTrack(B.light.keys, B.light.flutter);
  const light = sig.light ? (t) => sig.light(t, baseLight(t)) : baseLight;
  const env = (t, cam) => ({
    t, cam, light: { at: B.light.at, ...light(t) }, params: B.params, backdrop: B.backdrop, ground: B.ground, sky: B.sky,
    groundY: GROUND, view: viewOf(cam, 300), drawing: Math.floor(t * FPS / stepAt(t) + 1e-6),
  });
  const rig = { actor, drawn, spec, x: xOf, m, ground: GROUND, env, look: L, light, stepAt };

  // the camera: the blocking's keys for a take, or the shot list's path following the cast
  const onstage = (t) => names.filter((n) => actor(n, t).alpha > 0.5);
  const onOf = (on, y, dx = 0) => {
    // an actor, followed wherever it is, lifted into the air too (a flight, a fall); dx (metres)
    // leads it, for a body that lies along the way it is going
    if (typeof on === "string" && B.actors[on]) return (t) => [xOf(on, t) + m(dx), GROUND - (actor(on, t).y ?? 0) - (y != null ? m(y) : chest(on))];
    if (Array.isArray(on)) return [m(on[0]), GROUND - m(on[1])];
    // level (metres): follow the actor along the way but hold the camera at that height,
    // so a flight keeps the ground or the sea under it in frame
    if (on && on.actor && on.level != null) return (t) => [xOf(on.actor, t) + m(on.dx ?? 0), GROUND - m(on.level)];
    if (on && on.actor) return onOf(on.actor, on.y, on.dx ?? 0);
    if (on && on.mid) return (t) => [on.mid.reduce((a, n) => a + xOf(n, t), 0) / on.mid.length, GROUND - m(on.y ?? 1.1)];
    return (t) => { // anything else: the middle of whoever is on stage
      const ns = onstage(t);
      return ns.length ? [ns.reduce((a, n) => a + xOf(n, t), 0) / ns.length, GROUND - m(1.1)] : [0, GROUND - m(1.1)];
    };
  };
  const PATHS = {};
  for (const s of SHOTS) {
    const own = B.camera.takes[s.id];
    const keys = own ?? (s.path?.length ? s.path : [{ t: s.start, framing: s.framing }]);
    PATHS[s.id] = keys.map((k) => ({ t: k.t, on: onOf(k.on), framing: k.framing ?? s.framing, metres: k.metres, eyeline: k.eyeline ?? 960, hold: k.hold, roll: k.roll ?? 0 }));
  }
  const cam = takes(SHOTS, PATHS, { breathe: B.camera.breathe, seed: B.camera.seed, enter: enterTable(L.TRANSITIONS) });

  // drawing
  let quiet = false; // true while the thumbnail is drawn: no captions
  function drawWorld(c, t, cm) {
    const E = env(t, cm);
    const inView = (x, half) => x + half > E.view[0] && x - half < E.view[2];
    L.surface(c, E);
    c.save(); applyCamera(c, cm);
    registerGround(c, GROUND, E.view[0], E.view[2]);
    L.layer(c, (Ly) => {
      L.backdrop(Ly, E);
      for (const p of B.set) {
        if (p.on && (t < p.on[0] || t > p.on[1])) continue;
        const kind = L.SET[p.kind], x = m(p.x) + (kind.at ? kind.at(p, t) : 0);
        if (inView(x, kind.half(p))) kind.draw(Ly, p, x, GROUND - m(p.y ?? 0), t, E);
      }
      L.ground(Ly, GROUND, E);
      if (sig.behind) sig.behind(Ly, t, cm, rig);
    }, E);
    for (const n of names) {
      const s = drawn(n, t);
      if (s.alpha <= 0.001 || s.hidden) continue;
      L.drawFigure(c, s.pose, spec[n], {
        t: heldTime(t, stepAt(t)), x: s.x, y: GROUND - (s.y ?? 0), depth: s.depth, alpha: s.alpha < 1 ? s.alpha : undefined,
        id: n, prop: s.prop, air: s.air || undefined, size: s.size, env: E,
      });
    }
    if (sig.front) sig.front(c, t, cm, rig);
    c.restore();
    if (sig.over) sig.over(c, t, cm, rig);
    if (L.over) L.over(c, E);
    if (!quiet) captions(c, t, T.texts, L.caption);
  }

  // the model sheet: each of the cast in up to three of its poses, at one scale
  function modelSheet(c) {
    const E = { ...env(0, { x: 0, y: -m(1), zoom: 1, rot: 0 }), sheet: true };
    L.surface(c, E);
    const tallest = Math.max(...Object.values(spec).map((s) => s.height ?? 1.7));
    const ref = Object.values(spec).find((s) => (s.height ?? 1.7) === tallest);
    // up to four of the cast, one row each, in the order the blocking lists them
    const rows = Object.keys(B.cast).filter((n) => names.includes(n)).slice(0, 4);
    const gap = rows.length > 3 ? 450 : 600, y0 = rows.length > 3 ? 420 : 560;
    const ppm = 0.42 * L.upmOf(ref) * Math.min(1, 1.72 / tallest) * (gap / 600);
    rows.forEach((n, r) => {
      const poses = [...new Set(B.actors[n].acts.map((k) => k[1]))].concat(["stand", "attend", "namaste"]);
      [...new Set(poses)].slice(0, 3).forEach((p, i) => {
        L.drawFigure(c, { ...resolve(p), turn: B.actors[n].face }, spec[n], { x: 200 + i * 340, y: y0 + r * gap, sheetScale: ppm / L.upmOf(spec[n]), env: E });
      });
      if (B.cast[n].name) L.plate(c, B.cast[n].name, y0 + 50 + r * gap, 1, { size: 44, id: "sheet_" + n });
    });
  }

  // the thumbnail (07_release.yaml `thumbnail`): the frame at t with the captions left off,
  // then the headline in the look's title lettering (engine/kit/poster.js)
  function poster(t, spec, f) {
    const frame = { t, subjects: [], texts: [], joints: {}, scale: [], contacts: [], ground: null, camera: null };
    const was = window.__probeFrame;
    quiet = true; window.__probeFrame = frame;
    try { f.renderAt(t); } finally { quiet = false; window.__probeFrame = was; }
    const style = { font: L.FONTS[1] ?? L.FONTS[0], ...(L.POSTER || {}) };
    return composePoster(f.canvas, spec, style, frame.subjects);
  }

  const film = createFilm({
    duration: END, look: L.look, shots: cam.shotsFor(drawWorld), modelSheet, poster, cameraAt: cam.cameraAt,
    post: B.post, fonts: L.FONTS, fontSample: META.title?.hi ?? "",
  });
  return { film, rig, light, cameraAt: cam.cameraAt, mount: () => (typeof window !== "undefined" ? film.mount() : null) };
}
