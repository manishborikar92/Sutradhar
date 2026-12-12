/**
 * Camera: one continuous world in metres (world.js), filmed in a few long takes whose
 * camera travels through keys with smooth (C1) motion, following characters with functions
 * of t. The picture gate measures the camera track the film exports (createFilm's cameraAt)
 * against speed, zoom-rate, roll and acceleration limits.
 *
 *   const cam = pathCamera([{ t: 0, on: [x, y], framing: "ws" }, { t: 6, on: hero, framing: "ms" }], t);
 *   c.save(); applyCamera(c, cam); ...draw the world... c.restore();
 */
import { clamp01, shakeN } from "./core.js";
import { UNIT } from "./world.js";

/**
 * How many metres of world fill the frame height for each framing, for a person of about
 * 1.7 m (world.js UNIT pixels per metre). ews shows the whole landscape, fs a
 * standing figure head to toe with a little air, cu a face.
 */
export const FRAME_M = { ews: 16, ws: 8, fs: 2.6, ms: 1.5, mcu: 0.95, cu: 0.6, ecu: 0.32, insert: 0.45 };
export const zoomFor = (k) => 1920 / ((typeof k === "number" ? k : FRAME_M[k ?? "fs"]) * UNIT);
/** The longest a whip pan may take, in seconds (the camera gate holds a whip to it). */
export const WHIP_MAX = 0.6;
export const metresOf = (cam) => 1920 / (cam.zoom * UNIT);

/** Report the camera to the QA probe (the first camera applied in a frame is the take's). */
function registerCamera(cam) {
  if (typeof window === "undefined" || !window.__probeFrame || window.__probeFrame.camera) return;
  window.__probeFrame.camera = { x: cam.x, y: cam.y, zoom: cam.zoom, rot: cam.rot ?? 0, metres: metresOf(cam) };
}
export function applyCamera(c, cam) {
  registerCamera(cam);
  const sx = cam.shake ? shakeN(cam.t, cam.seed) * cam.shake : 0, sy = cam.shake ? shakeN(cam.t, cam.seed + 9.1) * cam.shake : 0;
  c.translate(540 + sx, 960 + sy);
  if (cam.rot) c.rotate(cam.rot);
  c.scale(cam.zoom, cam.zoom);
  c.translate(-cam.x, -cam.y);
}

/** Where a world point lands on screen under cam (no shake): for panning sounds and probes. */
export function toScreen(cam, p) {
  const dx = (p[0] - cam.x) * cam.zoom, dy = (p[1] - cam.y) * cam.zoom, c = Math.cos(cam.rot || 0), s = Math.sin(cam.rot || 0);
  return [540 + dx * c - dy * s, 960 + dx * s + dy * c];
}

const resolveOn = (on, t) => (typeof on === "function" ? on(t) : on);
function hermite(p0, v0, p1, v1, k, d) {
  const k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * p0 + (k3 - 2 * k2 + k) * d * v0 + (-2 * k3 + 3 * k2) * p1 + (k3 - k2) * d * v1;
}

/**
 * A continuous camera through the world: one long take instead of a run of cuts.
 *   keys: [{ t, on, framing | metres, eyeline, roll, hold }, ...] with t in seconds (the
 *   same clock as the timeline). on is a world point or a function of t (follow a moving
 *   character: the camera travels with it). eyeline is the screen y the point sits at
 *   (default 960; use ~760 for a face, ~1150 to leave sky). hold: true stops the camera
 *   dead on that key (it eases in and out of it).
 * Between keys the position, log-zoom and roll run on a C1 spline (velocity is continuous,
 * so the camera never jerks; first and last keys and hold keys start and stop at rest).
 * Returns a camera for applyCamera / toScreen (fields x, y, zoom, rot, shake, t).
 */
export function pathCamera(keys, t, o = {}) {
  const n = keys.length;
  const sample = (i, tt) => {
    const k = keys[i], z = zoomFor(k.metres ?? k.framing), p = resolveOn(k.on, tt), eyeY = k.eyeline ?? 960;
    return [p[0], p[1] + (960 - eyeY) / z, Math.log(z), k.roll ?? 0];
  };
  const P = keys.map((k, i) => sample(i, k.t));
  const V = keys.map((k, i) => {
    // a whip starts and lands at rest, so its speed stays inside its own move
    if (i === 0 || i === n - 1 || k.hold || k.whip || keys[i + 1].whip) return [0, 0, 0, 0];
    const dt = keys[i + 1].t - keys[i - 1].t;
    return P[i].map((_, c) => (P[i + 1][c] - P[i - 1][c]) / dt);
  });
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  let out;
  if (n === 1 || t <= keys[0].t) out = sample(0, t);
  else if (t >= keys[n - 1].t) out = sample(n - 1, t);
  else {
    const d = keys[i + 1].t - keys[i].t, k = clamp01((t - keys[i].t) / d);
    out = P[i].map((_, c) => hermite(P[i][c], V[i][c], P[i + 1][c], V[i + 1][c], k, d));
    // followed subjects: add how far each end's subject has moved since its key time
    const h00 = 2 * k ** 3 - 3 * k * k + 1, h01 = 1 - h00;
    for (const [j, w] of [[i, h00], [i + 1, h01]]) {
      if (typeof keys[j].on !== "function") continue;
      const now = sample(j, t);
      out[0] += w * (now[0] - P[j][0]); out[1] += w * (now[1] - P[j][1]);
    }
  }
  const cam = { x: out[0], y: out[1], zoom: Math.exp(out[2]), rot: out[3], shake: o.shake ?? 0, t, seed: o.seed ?? 3 };
  if (n > 1 && t > keys[0].t && t < keys[n - 1].t && keys[i + 1].whip) cam.whip = true;
  const br = o.breathe ?? 1; // a tiny operator drift so a held frame still breathes
  cam.x += Math.sin(t * 0.37 + 1.3) * 2 * br / cam.zoom;
  cam.y += Math.sin(t * 0.29 + 0.4) * 1.6 * br / cam.zoom;
  return cam;
}
