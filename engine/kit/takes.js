/**
 * Takes and their cameras. 04_shots.yaml lists the takes (cues.js SHOTS); each take is one
 * continuous pathCamera through the world, and each take enters by its transition. A film
 * only says what each take holds (its camera keys) and how to draw the world.
 */
import { win } from "../core.js";
import { pathCamera } from "../camera.js";

/** How a take enters: the base transitions and their lengths in seconds. The look adds its
 *  own (its kit's TRANSITIONS; film.js asks look.transitions to draw them). */
export const BASE = {
  cut: { kind: "cut", dur: 0 },
  dissolve: { kind: "dissolve", dur: 0.7 },
  flash: { kind: "flash", dur: 0.3, color: [255, 236, 190] },
  dip: { kind: "dip", dur: 0.6 },
  whip: { kind: "whip", dur: 0.45 },
};
/** The base transitions and the look's own ({ name: seconds }) in one table. */
export const enterTable = (own = {}) => ({ ...BASE, ...Object.fromEntries(Object.entries(own).map(([k, d]) => [k, { kind: k, dur: d }])) });

/**
 * shots: cues.js SHOTS; paths: { takeId: [camera keys] } (camera.js pathCamera keys);
 * o: { breathe (1), seed (the camera drift's seed), enter (enterTable(kit.TRANSITIONS)) }.
 * Returns { camFor(id, t), cameraAt(t), shotsFor(draw) }: shotsFor makes createFilm's shots,
 * each drawing draw(c, t, camera) through its own take's camera.
 */
export function takes(shots, paths, o = {}) {
  const enter = o.enter ?? BASE, opt = { breathe: o.breathe ?? 1, seed: o.seed ?? 1 };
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

/** Draw the timeline's texts that are up at t with the look's caption(c, x, alpha, t). A long
 *  spoken line carries `phrases`: each is shown while its words are heard, swapping cleanly
 *  without a container box and with live word-sync time `t`. */
export function captions(c, t, texts, caption) {
  for (const x of texts) {
    if (t < x.t0 - 0.05 || t > x.t1 + 0.05) continue;
    if (!x.phrases) { caption(c, x, win(t, x.t0, x.t1, 0.14, 0.16), t); continue; }
    const i = x.phrases.findIndex((p, k) => (Array.isArray(p) ? t < p[2] : t < p.t1) || k === x.phrases.length - 1);
    const p = x.phrases[i];
    const obj = Array.isArray(p)
      ? { ...x, text: p[0], phrases: undefined, held: i > 0 && t < x.t1 - 0.16 }
      : { ...x, text: p.text, lines: p.lines, words: p.words, phrases: undefined, held: i > 0 && t < x.t1 - 0.16 };
    caption(c, obj, win(t, x.t0, x.t1, 0.14, 0.16), t);
  }
}
