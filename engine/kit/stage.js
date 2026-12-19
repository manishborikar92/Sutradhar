/**
 * The stage: turns a blocking (06_blocking.yaml, resolved into cues.js BLOCKING) into a film in
 * the house look. Nothing here knows how the look draws: its kit (engine/look/kit.js) draws the
 * surface, the set, the far backdrop, the ground, the cast and the captions, and says how its
 * characters move in time (on ones, twos or threes).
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
 *   behind(L, t, cam, rig)                draw in world space over the backdrop and the floor,
 *                                         behind the set and the cast
 *   front(c, t, cam, rig)                 draw in world space in front of the cast
 *   over(c, t, cam, rig)                  draw in screen space under the captions
 *   light(t, base) -> { dim, warm }       change the light
 * rig gives them the stage: rig.actor(name, t), rig.spec[name], rig.x(name, t), rig.env(t, cam),
 * rig.look (the kit), m, ground, and rig.withDepth(c, d, fn) / rig.atDepth(c, d) to draw d metres
 * back with the frame's camera (a figure a hook draws at depth must go through them, so the probe
 * knows its depth).
 *
 * The stage has depth (engine/world.js): an actor stands in a lane (`lane`, metres back, moving on
 * `lanes`), a set piece at `d`. Everything that stands on the floor is drawn far to near, each at
 * its depth; depth 0 is the picture as it was before depth. A set kind may declare `foot(p)`, the
 * half-width in metres of what it puts on the floor, and the probe learns it as a solid (not in a
 * blocking written before depth, `depth: false`, whose cast always stood in front of its set).
 *
 * The kit contract (engine/look/kit.js exports these):
 *   look, FONTS, TRANSITIONS { name: seconds }, MOTION { step, boil }, SET, castOf, upmOf,
 *   optionally shadow(c, x0, x1, groundY, lift, env, alpha), lakeAt(env, x, lane),
 *   veils(env) -> [{ d, draw(c) }] (fog layers, drawn in the depth sort at d),
 *   dust(c, puffs, groundY, env, span) (dust an actor raises, drawn after it),
 *   wade(c, x, groundY, lane, env, alpha), foreground(c, env) (drawn over the cast, nearest the eye),
 *   surface(c, env), backdrop(L, env), ground(L, y, env),
 *   drawFigure(c, pose, spec, o), enter(t, t0) -> depth, caption(c, text, a), plate(c, text, y, a, o),
 *   and optionally over(c, env): drawn in screen space over the picture, under the captions
 * env: { t, cam, light: { at, dim, warm }, backdrop, ground, sky, air, groundY, view, drawing }
 * (drawing: the index of the drawing on screen at t, which changes every MOTION.step frames).
 */
import { lerp, smoother, ramp } from "../core.js";
import { createFilm } from "../film.js";
import { composePoster } from "./poster.js";
import { applyCamera } from "../camera.js";
import { resolve, act, tremor, withFeel, life, POSES, stature, solve } from "../puppet.js";
import { place } from "../figure.js";
import { dragAt } from "./follow.js";
import { m, UNIT, registerGround, registerPlace, registerSolid, viewOf, atDepth, withDepth, depthScale, horizonY } from "../world.js";
import { stepper, armSwing } from "./walk.js";
import { hit, turnTo, jawFrom, lightTrack } from "./tracks.js";
import { takes, captions, enterTable } from "./takes.js";
import * as L from "../look/kit.js";

const GROUND = 0, FPS = 30;
/** Padding (metres) round the part of a body near the floor, for the room it takes there. */
export const BODY_PAD = 0.1;

/** Far to near: the deepest first; z only orders things at the same depth. */
export const byDepth = (items) => items.sort((a, b) => b.d - a.d || a.z - b.z);

/** What the set puts on the floor at t, for the gate that keeps bodies out of it: each piece whose
 *  kind declares foot(p), as { id, kind, span (metres), d }. A blocking written before the stage had
 *  depth (B.depth false: no lane, lanes or d anywhere) takes no room: its cast always stood in front
 *  of its set, and still does. */
export function solidsAt(B, SET, t) {
  if (B.depth === false) return [];
  const out = [];
  B.set.forEach((p, pi) => {
    if (p.on && (t < p.on[0] || t > p.on[1])) return;
    const kind = SET[p.kind];
    if (!kind?.foot) return;
    const x = m(p.x) + (kind.at ? kind.at(p, t) : 0), f = kind.foot(p);
    out.push({ id: p.id ?? `${p.kind}${pi}`, kind: p.kind, span: [x / UNIT - f, x / UNIT + f], d: p.d ?? 0 });
  });
  return out;
}

const probing = () => typeof window !== "undefined" && !!window.__probeFrame;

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
  // dust raised from the floor: each footfall (0.9 s), and a body dropping to lie (1.6 s, from
  // 0.85 of the way into its fall)
  const falls = walks.flatMap((wk) => wk.falls ?? []);
  const drops = a.acts.filter(([, pose], i) => pose === "lie" && a.acts[i - 1]?.[1] !== "lie").map(([t, , , dur]) => t + (dur ?? 0.45) * 0.85);
  const dustAt = (t, x) => {
    const out = [];
    falls.forEach(([tf, fx], i) => { if (t >= tf && t < tf + 0.9) out.push({ age: t - tf, x: fx, size: 1, seed: i }); });
    drops.forEach((td, i) => { if (t >= td && t < td + 1.6) out.push({ age: t - td, x, size: 3.2, seed: 50 + i }); });
    return out;
  };
  // its depth on the stage (metres back from the front): a lane, and moves between lanes
  // [[t, depth, seconds], ...] eased, so a character can step back to the water or forward
  const laneAt = (t) => {
    let d = a.lane ?? 0;
    for (const [t0, to, dur] of a.lanes ?? []) d = lerp(d, to, smoother(ramp(t, t0, t0 + Math.max(0.001, dur))));
    return d;
  };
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
        p.rollF = lerp(p.rollF ?? 0, s.rollF ?? 0, wgt); p.rollB = lerp(p.rollB ?? 0, s.rollB ?? 0, wgt);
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
    return { pose: feel.length ? withFeel(p, feel, t) : p, x: rx, y: 0, alpha, depth: 0, enter: a.enter, air: false, lane: laneAt(t), dust: dustAt(t, rx) };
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
  const END = SHOTS[SHOTS.length - 1].end;
  // drawings held `step` frames (the film's own step, else the look's), fast action on ones
  const step0 = B.motion?.step ?? L.MOTION?.step ?? 1, ones = B.motion?.ones ?? [];
  const stepAt = (t) => (ones.some(([a, b]) => t >= a && t < b) ? 1 : step0);
  const jaw = jawFrom(LIPSYNC ?? {});

  // the cast and their tracks
  const spec = Object.fromEntries(Object.entries(B.cast).map(([n, c]) => [n, L.castOf(c.archetype, c.dress ?? {})]));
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
    t, cam, light: { at: B.light.at, ...light(t) }, backdrop: B.backdrop, ground: B.ground, sky: B.sky, air: B.air,
    groundY: GROUND, view: viewOf(cam, 300), drawing: Math.floor(t * FPS / stepAt(t) + 1e-6),
  });
  // the camera of the frame being drawn, for hooks drawing at a depth
  let camNow = null;
  const rig = {
    actor, drawn, spec, x: xOf, m, ground: GROUND, env, look: L, light, stepAt,
    atDepth: (c, d) => atDepth(c, camNow, d), withDepth: (c, d, fn) => withDepth(c, camNow, d, fn),
  };

  // the camera: the blocking's keys for a take, or the shot list's path following the cast
  const onstage = (t) => names.filter((n) => actor(n, t).alpha > 0.5);
  const onOf = (on, y, dx = 0) => {
    // an actor, followed wherever it is, lifted into the air too (a flight, a fall); dx (metres)
    // leads it, for a body that lies along the way it is going
    // where it is drawn: its target moved toward the horizon by its lane
    if (typeof on === "string" && B.actors[on]) return (t) => {
      const s = actor(on, t), k = depthScale(s.lane ?? 0), vy = horizonY(), wy = GROUND - (s.y ?? 0) - (y != null ? m(y) : chest(on));
      return [xOf(on, t) + m(dx), vy + (wy - vy) * k];
    };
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
    camNow = cm;
    // no depth carried in from a hook that set one bare (rig.atDepth) in the last frame
    c.__depth = undefined; c.__ds = undefined;
    const inView = (x, half) => x + half > E.view[0] && x - half < E.view[2];
    L.surface(c, E);
    c.save(); applyCamera(c, cm);
    registerGround(c, GROUND, E.view[0], E.view[2]);
    // far to near: the backdrop and the floor, then everything that stands on the stage sorted by
    // its depth, farthest first, each drawn at its depth with its shadow on the floor under it and
    // the fog's layers among them
    L.backdrop(c, E);
    L.ground(c, GROUND, E);
    if (sig.behind) sig.behind(c, t, cm, rig);
    const items = [];
    // what the set puts on the floor, for the gate that keeps bodies out of it
    for (const s of solidsAt(B, L.SET, t)) registerSolid(c, s);
    B.set.forEach((p) => {
      if (p.on && (t < p.on[0] || t > p.on[1])) return;
      const kind = L.SET[p.kind], x = m(p.x) + (kind.at ? kind.at(p, t) : 0), d = p.d ?? 0, k = depthScale(d);
      if (!inView(cm.x + (x - cm.x) * k, kind.half(p) * k)) return;
      items.push({ d, z: -100, draw: () => kind.draw(c, p, x, GROUND - m(p.y ?? 0), t, E) });
    });
    names.forEach((n, i) => {
      const s = drawn(n, t);
      if (s.alpha <= 0.001 || s.hidden) return;
      const lane = s.lane ?? 0, ba = B.actors[n];
      items.push({ d: lane, z: i, draw: () => {
        const wet = !!(L.lakeAt && !(s.y > m(0.05)) && L.lakeAt(E, s.x, lane));
        // what of the body is near the floor: where its shadow falls and the room it takes
        let span = null, feet = null;
        if (L.shadow || probing()) {
          const j = solve(s.pose, spec[n].bones), P = place(spec[n], s.pose, { x: s.x, y: GROUND - (s.y ?? 0), size: s.size });
          const pts = [j.legF.end, j.legB.end, j.legF.mid, j.legB.mid, j.hip, j.headC, j.armF.end, j.armB.end].map(P.toWorld);
          const low = pts.filter(([, y]) => y > GROUND - (s.y ?? 0) - m(0.42));
          if (low.length) span = [Math.min(...low.map((q) => q[0])), Math.max(...low.map((q) => q[0]))];
          feet = [P.toWorld(j.legF.end)[0] / UNIT, P.toWorld(j.legB.end)[0] / UNIT];
          if (!wet && span && L.shadow && (s.alpha ?? 1) > 0.05) L.shadow(c, span[0], span[1], GROUND, s.air ? m(1) : (s.y ?? 0), E, s.alpha ?? 1);
        }
        if (probing()) {
          const M = c.getTransform();
          // a body in flight or lifted off the floor (a leap, a drop) takes no room there; its span
          // is still measured from its own root, for the shadow above
          registerPlace(c, {
            id: n, lane, ds: depthScale(lane), floor: M.b * s.x + M.d * GROUND + M.f,
            air: !!s.air || (s.y ?? 0) > m(0.05),
            span: span && [span[0] / UNIT - BODY_PAD, span[1] / UNIT + BODY_PAD], feet,
            lying: Math.abs(s.pose.rot ?? 0) > 1.0, wet, wade: !!ba.wade,
            touching: (ba.touching ?? []).filter(([a, b]) => t >= a && t <= b).map(([, , other]) => other),
          });
        }
        L.drawFigure(c, s.pose, spec[n], {
          t: heldTime(t, stepAt(t)), x: s.x, y: GROUND - (s.y ?? 0), depth: s.depth, alpha: s.alpha < 1 ? s.alpha : undefined,
          id: n, prop: s.prop, air: s.air || undefined, size: s.size, env: E,
        });
        if (wet && L.wade) L.wade(c, s.x, GROUND, lane, E, s.alpha ?? 1);
        else if (L.dust && s.dust?.length && (s.alpha ?? 1) > 0.05) L.dust(c, s.dust, GROUND, E, span);
      } });
    });
    // the fog lying on the floor at several depths, so what stands farther back stands deeper in it
    if (L.veils) for (const v of L.veils(E)) items.push({ d: v.d, z: 1000, draw: () => v.draw(c) });
    for (const it of byDepth(items)) withDepth(c, cm, it.d, it.draw);
    if (L.foreground) L.foreground(c, E);
    if (sig.front) sig.front(c, t, cm, rig);
    // nothing drawn after the world (screen-space hooks, captions) inherits a hook's depth
    c.__depth = undefined; c.__ds = undefined;
    c.restore();
    if (sig.over) sig.over(c, t, cm, rig);
    if (L.over) L.over(c, E);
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

  const captionPass = (c, t) => { if (!quiet) captions(c, t, T.texts, L.caption); };

  const film = createFilm({
    duration: END, look: L.look, shots: cam.shotsFor(drawWorld), modelSheet, poster, captionPass, cameraAt: cam.cameraAt,
    post: B.post, fonts: L.FONTS, fontSample: `${META.title?.hi ?? ""} गंगा Aa0123!?`,
  });
  return { film, rig, light, cameraAt: cam.cameraAt, mount: () => (typeof window !== "undefined" ? film.mount() : null) };
}
