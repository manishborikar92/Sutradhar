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
 * A camera key on an actor follows it, its lift into the air included. An actor's `looks` keys
 * put its eyes on another actor or a set piece (the pupils turn to it), whatever the feeling.
 *
 * Signature moments, the few beats no library move can play, are the second argument:
 *   actors: { name(t, state, rig) -> state }  change an actor's state ({ pose, x, y, depth, alpha, air })
 *   behind(L, t, cam, rig)                draw in the set layer, behind the cast
 *   front(c, t, cam, rig)                 draw in world space in front of the cast
 *   over(c, t, cam, rig)                  draw in screen space under the captions
 *   light(t, base) -> { dim, warm }       change the light
 * rig gives them the stage: rig.actor(name, t), rig.spec[name], rig.x(name, t), rig.env(t, cam),
 * rig.look (the kit), m, ground, and rig.atDepth(c, back, cam, fn) to draw `back` metres deep.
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
import { applyCamera } from "../camera.js";
import { resolve, act, tremor, withFeel, POSES, solve } from "../puppet.js";
import { place } from "../figure.js";
import { m, UNIT, keyed, registerGround, depthGround, viewOf } from "../world.js";
import { toScreen } from "../camera.js";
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
  let x = m(a.x), back = a.back ?? 0;
  for (const w of a.walks) {
    const wk = stepper(spec, w.strikes, x, m(w.to), { lift: w.lift, stance: w.stance });
    wk.swing = w.swing;
    // a walk may also go toward or away from the camera: back eases from where it was to w.back
    wk.back0 = back; wk.back1 = w.back ?? back; back = wk.back1;
    walks.push(wk);
    x = m(w.to);
  }
  const backAt = (t) => {
    let b = a.back ?? 0;
    for (const wk of walks) if (t >= wk.start) b = lerp(wk.back0, wk.back1, smoother(ramp(t, wk.start, Math.max(wk.end, wk.start + 1e-3))));
    return b;
  };
  const nameAt = (list, t) => { let v = null; for (const k of list) if (k[0] <= t) v = k[1]; return v; };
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
    p.jaw = Math.max(p.jaw ?? 0, jaw(name, t));
    const alpha = a.on ? ramp(t, a.on[0], a.on[0] + 0.3) * (1 - ramp(t, a.on[1] - 0.3, a.on[1])) : 1;
    return {
      pose: feel.length ? withFeel(p, feel, t) : p, x: rx, y: 0, alpha, depth: 0, enter: a.enter, air: false,
      back: backAt(t), face: turn >= 0 ? 1 : -1, act: nameAt(a.acts, t) ?? "stand", feeling: nameAt(feel, t),
    };
  };
}

/**
 * How tall a body stands in its pose, in metres: a crouch, a kneel or a seat drops it by the
 * pose's own drop (local units, upm to the metre), a lean folds the trunk, and a body lying
 * down is only a little off the ground. What a character can see over, and be seen over,
 * follows from this, not from their full height.
 */
export function bodyHeight(pose, height, upm) {
  if (Math.abs(pose.rot ?? 0) > 1) return Math.min(height, 0.35);
  const drop = Math.max(0, pose.y ?? 0) / upm;
  return Math.max(0.35, (height - drop) * (0.55 + 0.45 * Math.cos(pose.lean ?? 0)));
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
  const step = L.MOTION?.step ?? 1;
  const jaw = jawFrom(LIPSYNC ?? {});

  // the cast and their tracks
  const spec = Object.fromEntries(Object.entries(B.cast).map(([n, c]) => [n, L.castOf(c.archetype, c.dress ?? {}, B.params)]));
  const names = Object.keys(B.actors).sort((a, b) => (B.actors[a].z ?? 0) - (B.actors[b].z ?? 0));
  const tracks = Object.fromEntries(names.map((n, i) => [n, actorTrack(n, B.actors[n], spec[n], { jaw, seed: i + 2 })]));
  // where an actor's hands are, from its pose as drawn (the look's squash included): world x in
  // pixels and height in metres off the ground, front hand and back hand. Read from the track,
  // not the eyes, so a carrier watching what it carries does not ask where its own hands are.
  const handsOf = (n, t) => {
    const s = tracks[n](heldTime(t, step)), j = solve(s.pose, spec[n].bones), [qx, qy] = L.squashOf ? L.squashOf(s.pose) : [1, 1];
    const P = place(spec[n], s.pose, { x: s.x, y: GROUND - (s.y ?? 0) });
    return [j.armF.end, j.armB.end].map((e) => { const [wx, wy] = P.toWorld([e[0] * qx, e[1] * qy]); return [wx, (GROUND - wy) / UNIT]; });
  };
  // who holds a piece at t: its carriers (`carried`: [[from, to, [actors]]]) or the actor pulling
  // its rope (`pulled`: [[from, to, actor]])
  const holders = (p, t) => {
    const out = [];
    for (const [a, b, who] of p.carried ?? []) if (t >= a && t <= b) out.push(...who.filter((n) => tracks[n]));
    for (const [a, b, who] of p.pulled ?? []) if (t >= a && t <= b && tracks[who]) out.push(who);
    return [...new Set(out)];
  };
  // where a set piece is: its own x, or, while actors carry it, where their hands meet (the
  // middle of all their hands: one carrier's palm, or between two carriers' grips), eased in
  // and out over 0.2 s at the ends of the carry
  const pieceX = (p, t) => {
    const kind = L.SET[p.kind], own = m(p.x) + (kind.at ? kind.at(p, t) : 0);
    for (const [a, b, who] of p.carried ?? []) {
      if (t < a || t > b) continue;
      const xs = who.filter((n) => tracks[n]).flatMap((n) => handsOf(n, t).map((h) => h[0]));
      if (!xs.length) continue;
      const mid = xs.reduce((sum, v) => sum + v, 0) / xs.length, k = Math.max(0, Math.min(1, (t - a) / 0.2, (b - t) / 0.2));
      return own + (mid - own) * k * k * (3 - 2 * k);
    }
    return own;
  };
  // how high an actor's hands are, in metres off the ground: where a piece it carries is held
  const handsHigh = (n, t) => { const [f, b] = handsOf(n, t); return (f[1] + b[1]) / 2; };
  // how high a set piece is off its ground: its own lift, or, while actors carry it, wherever
  // their hands are (at the kind's grip, metres up the piece), eased in and out like its x, so
  // a carried thing never floats above or sinks below the hands that hold it
  const pieceLift = (p, t) => {
    const own = keyed(p.lift, t, 0);
    for (const [a, b, who] of p.carried ?? []) {
      if (t < a || t > b) continue;
      const hs = who.filter((n) => tracks[n]).map((n) => handsHigh(n, t));
      if (!hs.length) continue;
      const kind = L.SET[p.kind], held = hs.reduce((sum, v) => sum + v, 0) / hs.length - (kind.grip ? kind.grip(p) : 0) - (p.y ?? 0);
      const k = Math.max(0, Math.min(1, (t - a) / 0.2, (b - t) / 0.2));
      return own + (held - own) * k * k * (3 - 2 * k);
    }
    return own;
  };
  // a piece as it stands at t: a carried piece's lift is where its carriers hold it
  const posed = (p, t) => (p.carried?.length ? { ...p, lift: [[0, pieceLift(p, t)]] } : p);
  // where an actor is: smooth, for the camera to follow
  // the eyes: an actor's `looks` aim the pupils at another actor or a set piece, so what a
  // character is watching shows (a figure further back reads higher on the screen)
  const heightOf = (n, s) => 0.92 * bodyHeight(s.pose, spec[n].height ?? 1.7, L.upmOf(spec[n])) + (s.y ?? 0) / UNIT;
  const gazeAt = (n, s, t) => {
    let tgt = "";
    for (const [tk, g] of B.actors[n].looks ?? []) if (tk <= t) tgt = g;
    if (!tgt) return s;
    let tx, tb, th;
    if (B.actors[tgt]) {
      const o = tracks[tgt](t);
      [tx, tb, th] = [o.x / UNIT, o.back ?? 0, heightOf(tgt, o)];
    } else {
      const p = B.set.find((q) => q.id === tgt), kind = p && L.SET[p.kind];
      if (!kind) return s;
      tx = pieceX(p, t) / UNIT;
      tb = keyed(p.back, t, 0);
      th = (p.y ?? 0) + 0.4 + pieceLift(p, t);
    }
    const dx = (tx - s.x / UNIT) * (s.face ?? 1), up = th - heightOf(n, s) + 0.3 * (tb - (s.back ?? 0)), d = Math.hypot(dx, up) || 1;
    const k = (v) => Math.max(-1, Math.min(1, v));
    return { ...s, pose: { ...s.pose, gaze: k((dx / d) * 1.2), gazeY: k((-1.4 * up) / d), watching: tgt } };
  };
  const actor = (n, t) => {
    let s = gazeAt(n, tracks[n](t), t);
    if (s.enter != null) s.depth = L.enter(t, s.enter);
    if (sig.actors?.[n]) s = sig.actors[n](t, s, rig) ?? s;
    return s;
  };
  // what is drawn: the actor at the look's held time, so it moves on its own drawings
  const drawn = (n, t) => actor(n, heldTime(t, step));
  const chest = (n) => m((spec[n].height ?? 1.7) * 0.62);
  const xOf = (n, t) => actor(n, t).x;

  // the light
  const baseLight = lightTrack(B.light.keys, B.light.flutter);
  const light = sig.light ? (t) => sig.light(t, baseLight(t)) : baseLight;
  const env = (t, cam) => ({
    t, cam, light: { at: B.light.at, ...light(t) }, params: B.params, backdrop: B.backdrop, ground: B.ground, sky: B.sky,
    groundY: GROUND, view: viewOf(cam, 300), drawing: Math.floor(t * FPS / step + 1e-6),
  });
  const rig = { actor, drawn, spec, x: xOf, m, ground: GROUND, env, look: L, light };

  // the camera: the blocking's keys for a take, or the shot list's path following the cast
  const onstage = (t) => names.filter((n) => actor(n, t).alpha > 0.5);
  const onOf = (on, y) => {
    // an actor, followed wherever it is, lifted into the air too (a flight, a fall)
    if (typeof on === "string" && B.actors[on]) return (t) => [xOf(on, t), GROUND - (actor(on, t).y ?? 0) - (y != null ? m(y) : chest(on))];
    if (Array.isArray(on)) return [m(on[0]), GROUND - m(on[1])];
    if (on && on.actor) return onOf(on.actor, on.y);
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
    PATHS[s.id] = keys.map((k) => ({ t: k.t, on: onOf(k.on), framing: k.framing ?? s.framing, metres: k.metres, eyeline: k.eyeline ?? 960, hold: k.hold, roll: k.roll ?? 0, whip: k.whip }));
  }
  const cam = takes(SHOTS, PATHS, { breathe: B.camera.breathe, seed: B.camera.seed, enter: enterTable(L.TRANSITIONS) });

  // depth: how far back from the camera's front line a thing stands, in metres. A thing further
  // back is drawn smaller and higher, toward the eye line, about the camera (so it moves less
  // as the camera pans), and behind what is nearer. A blocking with no depth draws as before.
  const DEPTH = B.depth ?? {}, FOCAL = m(DEPTH.focal ?? 7), EYE = m(DEPTH.eye ?? 1.6);
  const pieceBack = (p, t) => keyed(p.back, t, 0);
  // a deep piece (a house) is drawn at its front face, where a character at its door stands;
  // the scene query layer still knows its whole box, centred on pieceBack
  const faceBack = (p, t) => pieceBack(p, t) - (L.SET[p.kind]?.front ? L.SET[p.kind].front(p) : 0);
  const deep = B.set.some((p) => p.back) || names.some((n) => B.actors[n].back || B.actors[n].walks.some((w) => w.back));
  const shrink = (back) => FOCAL / (FOCAL + m(Math.max(back, -0.9 * (DEPTH.focal ?? 7))));
  // the world point (x, y) of a thing `back` metres deep, where it lands on the front plane
  const project = (x, y, back, cm) => { const k = shrink(back), hy = GROUND - EYE; return [cm.x + (x - cm.x) * k, hy + (y - hy) * k]; };
  const atDepth = (c, back, cm, fn) => {
    if (!back) return fn();
    const k = shrink(back), hy = GROUND - EYE;
    c.save(); c.translate(cm.x * (1 - k), hy * (1 - k)); c.scale(k, k);
    // the probe's ruler at this depth: what is drawn here is judged against the ground and
    // the metre at its own depth, not at the front line
    const fr = typeof window !== "undefined" ? window.__probeFrame : null, was = fr?.here;
    if (fr) fr.here = depthGround(c, GROUND);
    fn();
    if (fr) fr.here = was;
    c.restore();
  };
  rig.atDepth = atDepth; // a scene hook draws something `back` metres deep: rig.atDepth(c, back, cm, () => ...)
  const farBack = () => Math.max(0, ...B.set.map((p) => (Array.isArray(p.back) ? Math.max(...p.back.map((k) => k[1])) : p.back ?? 0)),
    ...names.map((n) => Math.max(B.actors[n].back ?? 0, ...B.actors[n].walks.map((w) => w.back ?? 0))));
  const FAR = farBack() + 2;

  // drawing
  function drawDeep(c, t, cm) {
    const E = { ...env(t, cm), deep: true };
    const inView = (x, half, back) => { const [a] = project(x - half, GROUND, back, cm), [b] = project(x + half, GROUND, back, cm); return b > E.view[0] && a < E.view[2]; };
    L.surface(c, E);
    c.save(); applyCamera(c, cm);
    registerGround(c, GROUND, E.view[0], E.view[2]);
    L.layer(c, (Ly) => {
      L.backdrop(Ly, E);
      L.ground(Ly, project(0, GROUND, FAR, cm)[1], E); // the ground reaches back to the furthest thing,
      L.ground(Ly, GROUND, E); // and the near ground keeps the look's own edge under the front line
      if (sig.behind) sig.behind(Ly, t, cm, rig);
    }, E);
    const items = [];
    B.set.forEach((p, i) => {
      if (p.on && (t < p.on[0] || t > p.on[1])) return;
      items.push({ back: faceBack(p, t), order: 0, i, p });
    });
    names.forEach((n, i) => items.push({ back: drawn(n, t).back ?? 0, order: 1, i, n }));
    items.sort((a, b) => b.back - a.back || a.order - b.order || a.i - b.i);
    for (const it of items) {
      if (it.p) {
        const p = it.p, kind = L.SET[p.kind], x = pieceX(p, t);
        if (inView(x, kind.half(p), it.back)) L.layer(c, (Ly) => atDepth(Ly, it.back, cm, () => kind.draw(Ly, posed(p, t), x, GROUND - m(p.y ?? 0), t, E)), E);
      } else {
        const n = it.n, s = drawn(n, t);
        if (s.alpha <= 0.001 || s.hidden) continue;
        atDepth(c, it.back, cm, () => L.drawFigure(c, s.pose, spec[n], {
          t: heldTime(t, step), x: s.x, y: GROUND - (s.y ?? 0), depth: s.depth, alpha: s.alpha < 1 ? s.alpha : undefined,
          id: n, prop: s.prop, air: s.air || undefined, env: E,
        }));
      }
    }
    pulledRopes(c, t, cm, E);
    if (sig.front) sig.front(c, t, cm, rig);
    c.restore();
    if (sig.over) sig.over(c, t, cm, rig);
    if (L.over) L.over(c, E);
    captions(c, t, T.texts, L.caption);
  }

  // a rope pulled by an actor (`pulled`: [[from, to, actor]] on a piece whose kind has a
  // ropeTop): from the top of its rope down to the actor's hands, drawn once both are placed
  function pulledRopes(c, t, cm, E) {
    for (const p of B.set) {
      const kind = L.SET[p.kind], top = kind.ropeTop ? kind.ropeTop(p) : null;
      if (top == null || (p.on && (t < p.on[0] || t > p.on[1]))) continue;
      for (const [a, b, who] of p.pulled ?? []) {
        const hand = E.hands?.[who];
        if (t < a || t > b || !hand) continue;
        let m0;
        atDepth(c, deep ? faceBack(p, t) : 0, cm, () => { m0 = c.getTransform(); });
        const px = pieceX(p, t), py = GROUND - m(p.y ?? 0) - m(top);
        const from = [m0.a * px + m0.c * py + m0.e, m0.b * px + m0.d * py + m0.f], to = [(hand.F[0] + hand.B[0]) / 2, (hand.F[1] + hand.B[1]) / 2];
        const w = m(0.035) * Math.hypot(m0.a, m0.b);
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = "round";
        for (const [lw, col] of [[w * 1.9, "rgb(40,30,24)"], [w, "rgb(200,170,110)"]]) {
          c.beginPath(); c.moveTo(...from); c.lineTo(...to); c.lineWidth = lw; c.strokeStyle = col; c.stroke();
        }
        c.restore();
      }
    }
  }

  function drawWorld(c, t, cm) {
    if (deep) return drawDeep(c, t, cm);
    const E = env(t, cm);
    const inView = (x, half) => x + half > E.view[0] && x - half < E.view[2];
    L.surface(c, E);
    c.save(); applyCamera(c, cm);
    registerGround(c, GROUND, E.view[0], E.view[2]);
    L.layer(c, (Ly) => {
      L.backdrop(Ly, E);
      for (const p of B.set) {
        if (p.on && (t < p.on[0] || t > p.on[1])) continue;
        const kind = L.SET[p.kind], x = pieceX(p, t);
        if (inView(x, kind.half(p))) kind.draw(Ly, posed(p, t), x, GROUND - m(p.y ?? 0), t, E);
      }
      L.ground(Ly, GROUND, E);
      if (sig.behind) sig.behind(Ly, t, cm, rig);
    }, E);
    for (const n of names) {
      const s = drawn(n, t);
      if (s.alpha <= 0.001 || s.hidden) continue;
      L.drawFigure(c, s.pose, spec[n], {
        t: heldTime(t, step), x: s.x, y: GROUND - (s.y ?? 0), depth: s.depth, alpha: s.alpha < 1 ? s.alpha : undefined,
        id: n, prop: s.prop, air: s.air || undefined, env: E,
      });
    }
    pulledRopes(c, t, cm, E);
    if (sig.front) sig.front(c, t, cm, rig);
    c.restore();
    if (sig.over) sig.over(c, t, cm, rig);
    if (L.over) L.over(c, E);
    captions(c, t, T.texts, L.caption);
  }

  // the model sheet: each of the cast in up to three of its poses, at one scale
  function modelSheet(c) {
    const E = { ...env(0, { x: 0, y: -m(1), zoom: 1, rot: 0 }), sheet: true };
    L.surface(c, E);
    const tallest = Math.max(...Object.values(spec).map((s) => s.height ?? 1.7));
    const ref = Object.values(spec).find((s) => (s.height ?? 1.7) === tallest);
    const ppm = 0.42 * L.upmOf(ref) * Math.min(1, 1.72 / tallest);
    const rows = names.slice(0, 3);
    rows.forEach((n, r) => {
      const poses = [...new Set(B.actors[n].acts.map((k) => k[1]))].concat(["stand", "attend", "namaste"]);
      [...new Set(poses)].slice(0, 3).forEach((p, i) => {
        L.drawFigure(c, { ...resolve(p), turn: B.actors[n].face }, spec[n], { x: 200 + i * 340, y: 560 + r * 600, sheetScale: ppm / L.upmOf(spec[n]), env: E });
      });
      if (B.cast[n].name) L.plate(c, B.cast[n].name, 610 + r * 600, 1, { size: 44, id: "sheet_" + n });
    });
  }

  // what is on the stage at t, for the scene query layer (sutradhar/quality/space.py)
  const FRAME = 1 / FPS;
  // a break in the camera's path (every join but `through`) lands in the frame it starts
  const cutAt = (t) => SHOTS.some((sh, i) => i > 0 && sh.transition !== "through" && sh.start > t - FRAME + 1e-6 && sh.start <= t + 1e-6);
  const screenBox = (x0, x1, y0, y1, back, cm) => {
    const [a, b] = [project(x0, y1, back, cm), project(x1, y0, back, cm)];
    const p = toScreen(cm, a), q = toScreen(cm, b);
    return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
  };
  // a keyed value at t: numbers ease between keys (world.js keyed), anything else holds
  const stateAt = (v, t) => {
    if (!v.every((k) => typeof k[1] === "number")) { let out = v[0][1]; for (const k of v) if (k[0] <= t) out = k[1]; return out; }
    return keyed(v, t, 0);
  };
  function scene(t) {
    const cm = cam.cameraAt(t) ?? { x: 0, y: GROUND - m(1.1), zoom: 1, rot: 0 };
    const things = {};
    names.forEach((n) => {
      const s = actor(n, t), s2 = actor(n, Math.min(t + FRAME, END)), lift = (s.y ?? 0) / UNIT, back = s.back ?? 0;
      const h = bodyHeight(s.pose, spec[n].height ?? 1.7, L.upmOf(spec[n]));
      const w = 0.45 * h, x = s.x / UNIT;
      things[n] = {
        kind: "actor", on: s.alpha > 0.5 && !s.hidden, x, back, lift, w, d: 0.4, h, face: s.face ?? 1, eye: 0.92 * h,
        hands: handsOf(n, t).map(([hx, hh]) => [hx / UNIT, hh]), eyes_open: (s.pose.lid ?? 0) < 0.9, v: Math.hypot(s2.x / UNIT - x, (s2.back ?? 0) - back) / FRAME, solid: false,
        box: screenBox(s.x - m(w / 2), s.x + m(w / 2), GROUND - m(lift + h), GROUND - m(lift), back, cm), solid_box: null,
        state: {
          act: s.act, ...(s.feeling ? { feel: s.feeling } : {}),
          ...Object.fromEntries(Object.entries(B.actors[n].state ?? {}).filter(([, v]) => v.length).map(([k, v]) => [k, stateAt(v, t)])),
        },
      };
    });
    B.set.forEach((q, i) => {
      const p = posed(q, t), kind = L.SET[p.kind], name = p.id || `${p.kind}#${i}`, back = pieceBack(p, t);
      const x = pieceX(p, t) / UNIT, half = kind.half(p) / UNIT;
      const bx = kind.box ? kind.box(p, t) : { w: 2 * half, d: 0.5, h: 1, solid: false };
      const lift = (p.y ?? 0) + (bx.lift ?? 0), solid = bx.solid !== false && bx.h > 0;
      const state = {};
      for (const [f, v] of Object.entries(p)) if (Array.isArray(v) && v.length && Array.isArray(v[0]) && f !== "on" && f !== "back") state[f] = stateAt(v, t);
      things[name] = {
        kind: "piece", order: i, on: !(p.on && (t < p.on[0] || t > p.on[1])), x, back, lift, w: bx.w, d: bx.d ?? 0.5, h: bx.h, face: 1, solid, held_by: holders(q, t), in_hands: (q.carried ?? []).filter(([a, b]) => t >= a && t <= b).flatMap(([, , w]) => w), rise: (p.y ?? 0) + keyed(p.lift, t, 0),
        amounts: Object.fromEntries((kind.amounts ?? []).map((k) => [k, keyed(p[k], t, 1)])),
        holds: kind.holds ? kind.holds(p) : null, parts: Object.fromEntries((kind.parts ?? []).map((k) => [k, keyed(p[k], t, 0)])),
        box: screenBox(m(x - half), m(x + half), GROUND - m(lift + Math.max(bx.h, 0.05)), GROUND - m(lift), faceBack(p, t), cm),
        solid_box: solid ? screenBox(m(x - bx.w / 2), m(x + bx.w / 2), GROUND - m(lift + bx.h), GROUND - m(lift), faceBack(p, t), cm) : null, state,
      };
    });
    return { t, cut: cutAt(t), light: light(t), hearing: B.hearing ?? 25, things };
  }

  const film = createFilm({
    duration: END, look: L.look, shots: cam.shotsFor(drawWorld), modelSheet, cameraAt: cam.cameraAt,
    post: B.post, fonts: L.FONTS, fontSample: META.title?.hi ?? "",
  });
  const mount = () => {
    if (typeof window === "undefined") return null;
    window.__scene = scene;
    return film.mount();
  };
  return { film, rig, light, scene, project, cameraAt: cam.cameraAt, mount };
}
