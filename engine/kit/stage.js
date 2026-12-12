/**
 * The stage: turns a blocking (06_blocking.yaml, resolved into cues.js BLOCKING) into a film.
 *
 *   import * as CUES from "./cues.js";
 *   import { stage } from "./engine/kit/stage.js";
 *   stage(CUES).mount();                      // a film made of blocking alone
 *   stage(CUES, { actors: { hero: (t, s) => s }, front(c, t, cam, rig) {} }).mount();
 *
 * The blocking places the cast (the look's cast library, dressed), the set (the look's set
 * library), the light, the sky and the camera; each actor walks on its step events with planted
 * feet, turns, acts from the action vocabulary (puppet.js POSES), feels (EMOTIONS), jolts on
 * impacts, speaks with the lip-sync track and shivers on its sticks like a real hide.
 *
 * Signature moments, the few beats no library move can play, are the second argument:
 *   actors: { name(t, state) -> state }   change an actor's state ({ pose, x, depth, alpha })
 *   behind(L, t, cam, rig)                draw in the set's leather layer, behind the cast
 *   front(c, t, cam, rig)                 draw in world space in front of the cast
 *   over(c, t, cam, rig)                  draw in screen space under the captions
 *   light(t, base) -> { dim, warm }       change the light
 * rig gives them the stage: rig.actor(name, t), rig.spec[name], rig.x(name, t), m, ground.
 */
import { lerp, smoother, ramp } from "../core.js";
import { createFilm } from "../film.js";
import { applyCamera } from "../camera.js";
import { resolve, act, tremor, withFeel, POSES } from "../puppet.js";
import { m, registerGround, viewOf } from "../world.js";
import { stepper, armSwing } from "./walk.js";
import { hit, turnTo, jawFrom, lightTrack } from "./tracks.js";
import { takes, captions } from "./takes.js";
import * as tholu from "../looks/tholu/kit.js";

export const LOOKS = { tholu };
const GROUND = 0;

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
    p.jaw = Math.max(p.jaw ?? 0, jaw(name, t));
    const alpha = a.on ? ramp(t, a.on[0], a.on[0] + 0.3) * (1 - ramp(t, a.on[1] - 0.3, a.on[1])) : 1;
    return { pose: feel.length ? withFeel(p, feel, t) : p, x: rx, alpha, depth: 0, press: a.press };
  };
}

/** Build the film from cues.js (CUES, META, TIMELINE, SHOTS, LIPSYNC, BLOCKING). */
export function stage(cues, sig = {}) {
  const { META, TIMELINE: T, LIPSYNC, BLOCKING: B } = cues;
  // no shot list yet: one take over the whole film, following the cast
  const SHOTS = cues.SHOTS?.length ? cues.SHOTS : [{ id: "take", start: 0, end: META.duration, framing: "ws", transition: "cut", path: [] }];
  if (!B) throw new Error("this episode has no 06_blocking.yaml");
  const L = LOOKS[B.look];
  if (!L) throw new Error(`no kit for look ${B.look}`);
  const END = SHOTS[SHOTS.length - 1].end;
  const LAMP = B.lamp;
  const jaw = jawFrom(LIPSYNC ?? {});

  // the cast and their tracks
  const spec = Object.fromEntries(Object.entries(B.cast).map(([n, c]) => [n, L.castOf(c.archetype, c.dress ?? {})]));
  const names = Object.keys(B.actors).sort((a, b) => (B.actors[a].z ?? 0) - (B.actors[b].z ?? 0));
  const tracks = Object.fromEntries(names.map((n, i) => [n, actorTrack(n, B.actors[n], spec[n], { jaw, seed: i + 2 })]));
  const actor = (n, t) => {
    let s = tracks[n](t);
    if (s.press != null) s.depth = L.pressOn(t, s.press, 0.4);
    if (sig.actors?.[n]) s = sig.actors[n](t, s, rig) ?? s;
    return s;
  };
  const chest = (n) => m((spec[n].height ?? 1.7) * 0.62);
  const xOf = (n, t) => actor(n, t).x;
  const rig = { actor, spec, x: xOf, m, ground: GROUND, lamp: LAMP };

  // the light
  const baseLight = lightTrack(B.light.keys, B.light.flutter);
  const light = sig.light ? (t) => sig.light(t, baseLight(t)) : baseLight;

  // the camera: the blocking's keys for a take, or the shot list's path following the cast
  const onstage = (t) => names.filter((n) => actor(n, t).alpha > 0.5);
  const onOf = (on, y) => {
    if (typeof on === "string" && B.actors[on]) return (t) => [xOf(on, t), GROUND - (y != null ? m(y) : chest(on))];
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
    PATHS[s.id] = keys.map((k) => ({ t: k.t, on: onOf(k.on), framing: k.framing ?? s.framing, metres: k.metres, eyeline: k.eyeline ?? 960, hold: k.hold, roll: k.roll ?? 0 }));
  }
  const cam = takes(SHOTS, PATHS, { breathe: B.camera.breathe, seed: B.camera.seed });

  // drawing
  function drawWorld(c, t, cm) {
    const L0 = light(t), zoomLight = Math.min(1.9, Math.max(0.95, 0.85 + 0.35 * cm.zoom));
    L.screen(c, t, { lamp: LAMP, reach: 1250 * zoomLight, warm: L0.warm, dim: L0.dim });
    const view = viewOf(cm, 300);
    const inView = (x, half) => x + half > view[0] && x - half < view[2];
    c.save(); applyCamera(c, cm);
    registerGround(c, GROUND, view[0], view[2]);
    L.leather(c, (Ly) => {
      L.backdrop(Ly, cm, t, GROUND, B.sky, B.hills);
      for (const p of B.set) {
        if (p.on && (t < p.on[0] || t > p.on[1])) continue;
        const kind = L.SET[p.kind], x = m(p.x) + (kind.at ? kind.at(p, t) : 0);
        if (inView(x, kind.half(p))) kind.draw(Ly, p, x, GROUND - m(p.y ?? 0), t);
      }
      L.groundStrip(Ly, GROUND, t, { view, dye: B.ground.dye ? tholu.dye(B.ground.dye) : undefined });
      if (sig.behind) sig.behind(Ly, t, cm, rig);
    });
    for (const n of names) {
      const s = actor(n, t);
      if (s.alpha <= 0.001 || s.hidden) continue;
      L.drawPuppet(c, s.pose, spec[n], { t, x: s.x, y: GROUND, lamp: LAMP, depth: s.depth, alpha: s.alpha < 1 ? s.alpha : undefined, id: n, prop: s.prop });
    }
    if (sig.front) sig.front(c, t, cm, rig);
    c.restore();
    if (sig.over) sig.over(c, t, cm, rig);
    captions(c, t, T.texts, L.caption);
  }

  // the model sheet: each of the cast in up to three of its poses, at one scale
  function modelSheet(c) {
    L.screen(c, 0, { warm: 0.4, frame: false });
    const tallest = Math.max(...Object.values(spec).map((s) => s.height ?? 1.7));
    const ref = Object.values(spec).find((s) => (s.height ?? 1.7) === tallest);
    const ppm = 0.42 * L.upmOf(ref) * Math.min(1, 1.72 / tallest);
    const rows = names.slice(0, 3);
    rows.forEach((n, r) => {
      const poses = [...new Set(B.actors[n].acts.map((k) => k[1]))].concat(["stand", "attend", "namaste"]);
      [...new Set(poses)].slice(0, 3).forEach((p, i) => {
        L.drawPuppet(c, { ...resolve(p), turn: B.actors[n].face }, spec[n], { x: 200 + i * 340, y: 560 + r * 600, sheetScale: ppm / L.upmOf(spec[n]) });
      });
      if (B.cast[n].name) L.plate(c, B.cast[n].name, 610 + r * 600, 1, { size: 44, id: "sheet_" + n });
    });
  }

  const film = createFilm({
    duration: END, look: L.look, shots: cam.shotsFor(drawWorld), modelSheet, cameraAt: cam.cameraAt,
    post: B.post, fonts: L.FONTS, fontSample: META.title?.hi ?? "",
  });
  return { film, rig, light, cameraAt: cam.cameraAt, mount: () => (typeof window !== "undefined" ? film.mount() : null) };
}
