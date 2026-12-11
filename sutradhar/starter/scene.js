/**
 * Starter scene in the tholu bommalata (shadow-puppet) look. `python -m sutradhar new <slug>`
 * copies it; rewrite it for your story. It already follows the house rules:
 *
 *  - every frame is a pure function of time t (no Math.random or Date.now: use prng(seed))
 *  - every time comes from the documents through cues.js: the takes and their camera keys from
 *    04_shots.yaml, the texts, events and cues from 05_timeline.yaml
 *  - the world is in metres (world.js m()), characters are sized by their real height, and the
 *    ground and the sky are registered so the picture gate can check scale and the sun
 *  - one continuous world filmed in long takes: each take is a pathCamera through it
 *
 * The figure walks in on the timeline's step events, stops by the tree and greets the rising
 * sun. Replace the cast, the world and the acting; keep the structure.
 */
import { CUES, META, TIMELINE, SHOTS } from "./cues.js";
import { clamp01, smooth, ramp, win } from "./engine/core.js";
import { createFilm } from "./engine/film.js";
import { applyCamera, pathCamera } from "./engine/camera.js";
import { resolve, act, walkCycle } from "./engine/puppet.js";
import { m, registerGround, registerSky, skyPath, viewOf } from "./engine/world.js";
import { look, screen, leather, plate, titlePlate, DYE } from "./engine/looks/tholu/look.js";
import { drawPuppet } from "./engine/looks/tholu/puppets.js";
import { tree, groundStrip, sun, farHills, hillHeight } from "./engine/looks/tholu/scenery.js";

const T = TIMELINE;
const cue = { ...CUES, ...T.cues };
const END = SHOTS.length ? SHOTS[SHOTS.length - 1].end : META.duration;
const GROUND = 0;            // world y of the ground line
const LAMP = [540, 700];     // the lamp behind the cloth, fixed on the screen

// ------------------------------------------------------------------ the cast (real heights)
const SAGE = {
  skin: DYE.skin, cloth: DYE.turmeric, border: DYE.lac, crown: "knot", moustache: true,
  height: 1.7, kind: "person", bones: {},
  top: (L0) => [[-40, L0 * 0.5], [-20, L0 * 0.98], [10, L0 * 0.98], [46, L0 * 0.44]], topDye: DYE.lac,
};

// ------------------------------------------------------------------ the world, in metres
const TREE_X = m(1.6);
const START_X = m(-3.2), STOP_X = m(0.6);

// ------------------------------------------------------------------ acting
// the walk lands its heel strikes on the timeline's step events (or a default stretch of time)
const steps = T.events.filter((e) => e.type === "step").map((e) => e.t);
const WALK0 = steps.length ? steps[0] - 0.4 : 1.0;
const WALK1 = steps.length ? steps[steps.length - 1] + 0.2 : Math.min(6.0, END * 0.4);
const GREET = cue.greet ?? Math.min(WALK1 + 1.5, END - 2);

function sage(t) {
  const w = walkCycle(t, WALK0, WALK1, START_X, STOP_X);
  const body = act([
    [0, resolve("stand"), 0],
    [WALK0, resolve("stride"), 0.4],
    [WALK1, resolve("attend"), 0.5],
    [GREET, { ...resolve("namaste"), browUp: 0.4, mouth: 0.3 }, 0.8],
  ], t);
  const walking = t > WALK0 && t < WALK1;
  const pose = walking ? { ...body, footF: w.footF, footB: w.footB, y: -w.bob } : body;
  return { x: w.x, pose: { ...pose, turn: 1 } };
}

// ------------------------------------------------------------------ the sky: far away, fixed on the screen
// keys are screen px; "set" is just behind the far hills. Bodies rise and set, never fade.
const SUN_PATH = [{ t: 0, x: 860, y: "set" }, { t: Math.min(8, END * 0.5), x: 850, y: 420 }, { t: END, x: 840, y: 340 }];

function sky(L, cam, t) {
  const k = cam.zoom, at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k];
  const groundY = 960 + (GROUND - cam.y) * k; // the horizon on the screen
  const top = (sx) => groundY - hillHeight(sx);
  const r = 80;
  const p = skyPath(SUN_PATH, t, (sx) => top(sx) + r * 1.2);
  if (p) {
    const [x, y] = at(p[0], p[1]);
    L.save();
    L.beginPath(); L.rect(cam.x - 1e5, GROUND - 1e5, 2e5, 1e5); L.clip(); // nothing of it below the ground
    sun(L, x, y, r / k, t);
    L.restore();
    const shown = clamp01((top(p[0]) - p[1]) / (2 * r) + 0.5); // share of the disc above the hills
    if (shown > 0) registerSky(L, "sun", [x, y], r / k, { vis: +shown.toFixed(2) });
  }
  farHills(L, at, groundY, k); // drawn after the sun, so it hides it
}

function drawWorld(c, t, cam) {
  const dawn = smooth(ramp(t, 0, END * 0.6));
  screen(c, t, { lamp: LAMP, warm: dawn, dim: 0.3 * (1 - dawn) });
  const view = viewOf(cam, 300), s = sage(t);
  c.save(); applyCamera(c, cam);
  registerGround(c, GROUND, view[0], view[2]);
  leather(c, (L) => {
    sky(L, cam, t);
    tree(L, TREE_X, GROUND, { h: 7, seed: 4, sway: 0.01 * Math.sin(t * 0.7), id: "tree" });
    groundStrip(L, GROUND, t, { view });
  });
  drawPuppet(c, s.pose, SAGE, { t, x: s.x, y: GROUND, lamp: LAMP, id: "sage" });
  c.restore();
  texts(c, t);
}

function texts(c, t) {
  for (const x of T.texts) {
    if (t < x.t0 - 0.05 || t > x.t1 + 0.05) continue;
    const a = win(t, x.t0, x.t1, 0.28, 0.3);
    if (x.kind === "title") titlePlate(c, x.text, 420, a, { id: x.id });
    else plate(c, x.text, 1600, a, { id: x.id, kind: x.kind });
  }
}

// ------------------------------------------------------------------ the camera: one path per take
// Each take's path keys in 04_shots.yaml give the time and framing; here they follow the figure.
// For a richer film give each take its own keys with world points, as episodes/savitri does.
const follow = (t) => [sage(t).x, GROUND - m(1.2)]; // chest height: head and feet both in a medium shot
const TAKES = SHOTS.length ? SHOTS : [{ id: "take", start: 0, end: END, framing: "ws", transition: "cut", path: [] }];
const keysOf = (s) => {
  const keys = s.path?.length ? s.path : [{ t: s.start, framing: s.framing ?? "ws" }];
  return keys.map((k) => ({ t: k.t, framing: k.framing ?? s.framing ?? "ws", on: follow, eyeline: 1050 }));
};
const PATHS = Object.fromEntries(TAKES.map((s) => [s.id, keysOf(s)]));
const ENTER = { cut: { kind: "cut", dur: 0 }, dissolve: { kind: "dissolve", dur: 0.7 }, lamp: { kind: "lamp", dur: 0.9 }, cloth: { kind: "cloth", dur: 0.8 } };
const camFor = (id, t) => pathCamera(PATHS[id], t, { breathe: 1, seed: 3 });
function cameraAt(t) {
  const s = TAKES.find((x) => t >= x.start && t < x.end) || TAKES[TAKES.length - 1];
  return camFor(s.id, t);
}
const shots = TAKES.map((s) => ({
  id: s.id, start: s.start, end: s.end, enter: ENTER[s.transition] || ENTER.cut,
  draw(c, lt, t) { drawWorld(c, t, camFor(s.id, t)); },
}));

// ------------------------------------------------------------------ model sheet (the cast at one scale)
function modelSheet(c) {
  screen(c, 0, { warm: 0.4, frame: false });
  ["stand", "stride", "namaste"].forEach((p, i) => drawPuppet(c, { ...resolve(p), turn: 1 }, SAGE, { x: 200 + i * 340, y: 1200, sheetScale: 0.9 }));
}

const film = createFilm({
  duration: END, look, shots, modelSheet, cameraAt,
  post: { fadeIn: 0.3, fadeOut: 1.0 },
  fonts: ['400 64px "Tiro Devanagari Hindi"', '400 112px "Rozha One"'], fontSample: "प्रभात",
});
if (typeof window !== "undefined") film.mount();
