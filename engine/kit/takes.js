/**
 * Takes and their cameras. 04_shots.yaml lists the takes (cues.js SHOTS); each take enters by
 * its transition. Takes joined by `through` are one continuous camera: their keys run on one
 * path, so the camera never stops or jumps where one take hands over to the next. Any other
 * transition breaks the path there. A film only says what each take holds (its camera keys)
 * and how to draw the world.
 *
 * Ways a take can enter, in the world or over it:
 *   through   the camera carries on: no break at all (the join only marks a new story beat)
 *   cover     a jump while something fills the frame: the camera passes behind a thing close to
 *             the lens or pushes into an opening, and comes out somewhere else (the shot names
 *             the thing as cover_by; the breaks gate measures that it really fills the frame)
 *   lapse     time passes in a held frame: the same framing on both sides, the world dissolving
 *             from one time to the next (the breaks gate measures that the camera holds)
 *   cut, dissolve, flash, dip, whip, and a look's own: breaks drawn over the picture
 * A quick pan to a reaction is not a break: it is a camera key with whip: true, a fast move
 * inside the path, streaked as it goes (camera.js).
 */
import { win } from "../core.js";
import { pathCamera } from "../camera.js";

/** How a take enters: the transitions every look has, and their lengths in seconds.
 *  A look adds its own (its kit's TRANSITIONS; film.js asks look.transitions to draw them). */
export const BASE = {
  cut: { kind: "cut", dur: 0 },
  dissolve: { kind: "dissolve", dur: 0.7 },
  flash: { kind: "flash", dur: 0.3, color: [255, 236, 190] },
  dip: { kind: "dip", dur: 0.6 },
  whip: { kind: "whip", dur: 0.45 },
  through: { kind: "through", dur: 0 },
  cover: { kind: "cover", dur: 0 },
  lapse: { kind: "lapse", dur: 1.2 },
};
/** The base transitions and a look's own ({ name: seconds }) in one table. */
export const enterTable = (own = {}) => ({ ...BASE, ...Object.fromEntries(Object.entries(own).map(([k, d]) => [k, { kind: k, dur: d }])) });

/** Runs of takes that share one camera path: a new run starts at every take that breaks it. */
export function runsOf(shots) {
  const runs = [];
  shots.forEach((s, i) => {
    if (i === 0 || s.transition !== "through") runs.push([]);
    runs[runs.length - 1].push(s.id);
  });
  return runs;
}

/** One path from the keys of a run's takes, in time order (a later take's key wins a tie). */
const joinKeys = (lists) => {
  const out = [];
  for (const k of lists.flat().slice().sort((a, b) => a.t - b.t)) {
    if (out.length && Math.abs(out[out.length - 1].t - k.t) < 1e-6) out[out.length - 1] = k; else out.push(k);
  }
  return out;
};

/**
 * shots: cues.js SHOTS; paths: { takeId: [camera keys] } (camera.js pathCamera keys);
 * o: { breathe (1), seed (the camera drift's seed), enter (enterTable(kit.TRANSITIONS)) }.
 * Returns { camFor(id, t), cameraAt(t), shotsFor(draw), runs }: shotsFor makes createFilm's
 * shots, each drawing draw(c, t, camera) through its own run's camera.
 */
export function takes(shots, paths, o = {}) {
  const enter = o.enter ?? BASE, opt = { breathe: o.breathe ?? 1, seed: o.seed ?? 1 };
  const runs = runsOf(shots), runOf = {}, keysOf = [];
  runs.forEach((r, i) => { r.forEach((id) => { runOf[id] = i; }); keysOf.push(r.length > 1 ? joinKeys(r.map((id) => paths[id])) : paths[r[0]]); });
  const camFor = (id, t) => pathCamera(keysOf[runOf[id]], t, opt);
  const cameraAt = (t) => {
    const s = shots.find((x) => t >= x.start && t < x.end) || shots[shots.length - 1];
    return camFor(s.id, t);
  };
  // a whip pan streaks the picture along its direction, as hard as the camera is moving
  const streak = (id) => (t) => {
    const a = camFor(id, t - 1 / 60), b = camFor(id, t + 1 / 60);
    if (!a.whip && !b.whip) return null;
    const v = ((b.x - a.x) * (a.zoom + b.zoom) / 2) / 1080 * 30; // frame widths a second
    return [Math.min(1, Math.abs(v) / 4), v < 0 ? 1 : -1];
  };
  const whips = Object.fromEntries(runs.map((r, i) => [i, keysOf[i].some((k) => k.whip)]));
  const shotsFor = (draw) => shots.map((s) => ({
    id: s.id, start: s.start, end: s.end, enter: enter[s.transition] || enter.cut,
    ...(whips[runOf[s.id]] ? { streak: streak(s.id) } : {}),
    draw(c, lt, t) { draw(c, t, camFor(s.id, t)); },
  }));
  return { camFor, cameraAt, shotsFor, runs };
}

/** Draw the timeline's texts that are up at t with the look's caption(c, text, alpha). */
export function captions(c, t, texts, caption) {
  for (const x of texts) {
    if (t < x.t0 - 0.05 || t > x.t1 + 0.05) continue;
    caption(c, x, win(t, x.t0, x.t1, 0.28, 0.3));
  }
}
