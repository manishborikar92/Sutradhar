/**
 * Takes and their cameras. 04_shots.yaml lists the takes (cues.js SHOTS); each take is one
 * continuous pathCamera through the world, and each take enters by its transition. A film
 * only says what each take holds (its camera keys) and how to draw the world.
 */
import { win } from "../core.js";
import { pathCamera } from "../camera.js";

/** How a take enters: the shot list's transition names and their lengths in seconds.
 *  lamp and cloth are the tholu look's own (film.js asks the look for them). */
export const ENTER = {
  cut: { kind: "cut", dur: 0 },
  dissolve: { kind: "dissolve", dur: 0.7 },
  lamp: { kind: "lamp", dur: 0.9 },
  cloth: { kind: "cloth", dur: 0.8 },
  flash: { kind: "flash", dur: 0.3, color: [255, 236, 190] },
  dip: { kind: "dip", dur: 0.6 },
};

/**
 * shots: cues.js SHOTS; paths: { takeId: [camera keys] } (camera.js pathCamera keys);
 * o: { breathe (1), seed (the camera drift's seed), enter (a different ENTER table) }.
 * Returns { camFor(id, t), cameraAt(t), shotsFor(draw) }: shotsFor makes createFilm's shots,
 * each drawing draw(c, t, camera) through its own take's camera.
 */
export function takes(shots, paths, o = {}) {
  const enter = o.enter ?? ENTER, opt = { breathe: o.breathe ?? 1, seed: o.seed ?? 1 };
  const camFor = (id, t) => pathCamera(paths[id], t, opt);
  const cameraAt = (t) => {
    const s = shots.find((x) => t >= x.start && t < x.end) || shots[shots.length - 1];
    return camFor(s.id, t);
  };
  const shotsFor = (draw) => shots.map((s) => ({
    id: s.id, start: s.start, end: s.end, enter: enter[s.transition] || enter.cut,
    draw(c, lt, t) { draw(c, t, camFor(s.id, t)); },
  }));
  return { camFor, cameraAt, shotsFor };
}

/** Draw the timeline's texts that are up at t with the look's caption(c, text, alpha). */
export function captions(c, t, texts, caption) {
  for (const x of texts) {
    if (t < x.t0 - 0.05 || t > x.t1 + 0.05) continue;
    caption(c, x, win(t, x.t0, x.t1, 0.28, 0.3));
  }
}
