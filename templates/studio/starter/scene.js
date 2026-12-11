/**
 * Starter episode for Sutradhar Studio. Copy of this folder = a new Short.
 *
 * Rules of the house (see docs/STUDIO.md):
 *  - every frame is a pure function of time (no Math.random, no Date.now; use prng(seed))
 *  - one draw function per shot; film.js adds the grade, bloom, grain, vignette and transitions
 *  - characters act on cues: poses, expressions and hands come from acting([...]) tracks
 */
import { CUES, META } from "./cues.js";
import { W, H, lerp, smooth, easeOut, ramp, win, mix, rgba, prng } from "./engine/studio/core.js";
import { glowDot, vGrad, title, subtitle, makeStars, starfield, ridge, godRays, mist, motes } from "./engine/studio/vfx.js";
import { createFilm, GRADES, camera } from "./engine/studio/film.js";
import { acting } from "./engine/studio/rig.js";
import { drawBhagiratha } from "./engine/studio/characters/bhagiratha.js";

const STARS = makeStars(META.seed);
const R = prng(META.seed + 1);
const MOTES = Array.from({ length: 70 }, () => ({ x: R() * W, y: R() * H, v: 20 + R() * 40, s: 1 + R() * 2.5, ph: R() * 6.28 }));

// Shot 1: night sky, slow push in, title card.
function shotNight(c, lt, t) {
  c.save();
  camera(c, { zoom: lerp(1.0, 1.06, lt / CUES.dawn), t });
  c.fillStyle = vGrad(c, 0, H, [[0, "#05061A"], [0.6, "#141A44"], [1, "#2B2552"]]);
  c.fillRect(-100, -100, W + 200, H + 200);
  starfield(c, STARS, t, 1, 0, 0, 4);
  glowDot(c, 780, 420, 90, [230, 236, 255], 0.5);
  ridge(c, 11, 1500, 160, 0.004, "#191B38", "rgba(160,170,255,0.25)");
  ridge(c, 12, 1650, 120, 0.006, "#0E0F24", null);
  mist(c, 1450, 300, t, 0.18);
  c.restore();
  title(c, META.title.hi, 820, win(lt, 0.8, CUES.dawn - 0.4, 0.8, 0.5), { size: 150, scaleIn: true });
  subtitle(c, "सूत्रधार स्टूडियो", 960, win(lt, 1.4, CUES.dawn - 0.4, 0.8, 0.5));
}

// Shot 2: sunrise, the sage greets the sun and opens his hands on the "bless" cue.
function shotDawn(c, lt, t) {
  const sun = smooth(ramp(lt, 0, 4));
  c.save();
  camera(c, { zoom: lerp(1.04, 1.0, easeOut(lt / 7)), y: 1000, t });
  c.fillStyle = vGrad(c, 0, 1400, [[0, rgba(mix([40, 50, 110], [120, 170, 230], sun))], [1, rgba(mix([200, 110, 90], [255, 200, 140], sun))]]);
  c.fillRect(-100, -100, W + 200, H + 200);
  godRays(c, 540, lerp(1500, 1180, sun), t, { alpha: 0.16 * sun });
  glowDot(c, 540, lerp(1500, 1180, sun), 260, [255, 220, 150], 0.6);
  ridge(c, 21, 1380, 150, 0.005, "#5E5A8A", "rgba(255,220,180,0.4)", 0, 0.3);
  c.fillStyle = vGrad(c, 1400, H, [[0, "#6E8A4A"], [1, "#2F4A28"]]);
  c.fillRect(-100, 1400, W + 200, H);
  const bless = CUES.bless - CUES.dawn;
  drawBhagiratha(c, {
    x: 540, y: 1720, scale: 0.95, t,
    ...acting([[0, 0, "namaskar"], [bless, bless + 0.8, "bless"]], lt),
    expr: "meditate", expr2: "joy", exprK: smooth(ramp(lt, bless, bless + 0.8)),
  });
  motes(c, MOTES, t, 0.5 * sun);
  c.restore();
}

const film = createFilm({
  duration: META.duration,
  shots: [
    { start: 0, end: CUES.dawn, draw: shotNight, grade: GRADES.night },
    { start: CUES.dawn, end: META.duration, draw: shotDawn, grade: GRADES.golden, enter: { kind: "dissolve", dur: 1.0 } },
  ],
  post: { grain: 0.03, vignette: 0.5, fadeIn: 0.5, fadeOut: 1.0 },
  fonts: ['400 120px "Rozha One"', '400 50px "Tiro Devanagari Hindi"'],
  fontSample: "प्रभात",
});
film.mount();
