/**
 * हनुमान और सुरसा: over the ocean the gods send Surasa, mother of serpents, to test Hanuman,
 * strength or wit. Built on the scene kit in the house look; the film is data in
 * 06_blocking.yaml. Code here only for what the blocking cannot say: where Hanuman is in the air
 * and how big he is (he flies in over the sea, brakes before her, grows twice, shrinks to a mote,
 * darts in and out of her mouth, takes his own size and flies on), his flight cycle and speed
 * lines, Surasa rising out of the heaving sea and swelling with her mouth, her true form in gold
 * with a halo, and Lanka's glow on the horizon at the end.
 */
import * as CUES from "./cues.js";
import { stage, heldTime } from "./engine/kit/stage.js";
import { m } from "./engine/world.js";
import { lerp, smoother, clamp01, prng } from "./engine/core.js";
import { solve } from "./engine/puppet.js";
import { place } from "./engine/figure.js";
import { flyCycle, addCycle, flight, speedLines } from "./engine/kit/tracks.js";
import { PAL, css, mix, tint } from "./engine/look/look.js";

const C = CUES.TIMELINE.cues;
const ease = (t, a, b) => smoother(clamp01((t - a) / (b - a)));

// Hanuman's sizes: his own, after the first and second growth, and the mote
const SIZE = { own: 1.0, grown1: 2.6, grown2: 4.2, mote: 0.08 };
const HOVER = [0.0, 2.2];
const HOME = [0.6, 2.2]; // where he hovers once he has his own size again, close enough to bow to her

/** A smooth path through keys [[t, x, y], ...] in metres (cubic Hermite; held at the ends). */
function path(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0].slice(1);
    const n = keys.length - 1;
    if (t >= keys[n][0]) return keys[n].slice(1);
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n, i + 2)];
    const u = (t - k1[0]) / (k2[0] - k1[0]);
    const tan = (a, c, j) => ((c[j] - a[j]) / Math.max(1e-6, c[0] - a[0])) * (k2[0] - k1[0]);
    const h = (j) => {
      const m1 = tan(k0, k2, j), m2 = tan(k1, k3, j), u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * k1[j] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * k2[j] + (u3 - u2) * m2;
    };
    return [h(1), h(2)];
  };
}

// his flight in over the sea; he comes into her shot as she rises and brakes to a hover before her
const FLY_IN = path([[0, -60, 3.0], [12.0, -34, 3.3], [20.0, -16, 3.7], [24.0, -4.6, 3.4], [25.6, -1.9, 3.1], [27.4, -0.5, 2.6], [C.halt, HOVER[0], HOVER[1]], [31.0, HOVER[0], HOVER[1]]]);
// how fast (metres a second) he flies when his body is stretched full length along his way
const CRUISE = 1.8;
// and on toward Lanka after her blessing
const FLY_ON = path([[C.fly_on, HOME[0], HOME[1]], [106.0, 3.0, 6.2], [108.0, 12.0, 5.2], [109.5, 18.0, 4.8], [111.0, 21.0, 4.8]]);

/** Hanuman's size at t (the drawing's time: he grows and shrinks by whole drawings). */
function sizeAt(t) {
  if (t < C.grow1) return SIZE.own;
  if (t < C.grow2) return lerp(SIZE.own, SIZE.grown1, ease(t, C.grow1, C.grown1));
  if (t < C.shrink) return lerp(SIZE.grown1, SIZE.grown2, ease(t, C.grow2, C.grown2));
  if (t < C.regrow) return lerp(SIZE.grown2, SIZE.mote, ease(t, C.shrink, C.tiny));
  return lerp(SIZE.mote, SIZE.own, ease(t, C.regrow, C.regrown));
}
/** Is Hanuman small enough to be the mote (drawn in front(), not as a registered figure)? */
const isMote = (t) => t >= C.tiny - 0.1 && t < C.regrow + 0.2;

/** Where his feet are while he hovers before her: backing off and down as he grows, so his
 *  head stays below hers; shrinking about his own middle, so he dwindles where he is (the
 *  mote takes over from there); and, his own size again, growing about his middle close in
 *  front of her to keep his word and bow. H: his height in metres at his own size. */
function hoverAt(t, H) {
  const g = ease(t, C.grow1, C.grown1) * 0.5 + ease(t, C.grow2, C.grown2) * 0.5;
  if (t < C.shrink) return [lerp(HOVER[0], -2.0, g), lerp(HOVER[1], 0.6, g)];
  const half = (sizeAt(t) * H) / 2;
  if (t < C.regrow) return [SHRUNK(H)[0], SHRUNK(H)[1] - half];
  return [HOME[0], HOME[1] + H / 2 - half];
}
/** The middle of him where he dwindles to a mote (metres). */
const SHRUNK = (H) => [-2.0, 0.6 + (SIZE.grown2 * H) / 2];

/** Surasa: her feet under the water, rising out of it; her size swelling with her mouth; her
 *  own smaller form, closer to him, once the test is over. */
const SURASA = {
  y: (t) => lerp(lerp(-9.0, -1.2, ease(t, C.rise_up, C.risen)), -0.5, ease(t, C.gold, C.own_form)),
  size: (t) => lerp(3.4 + 0.8 * ease(t, C.mouth1, C.wide1) + 0.8 * ease(t, C.mouth2, C.wide2), 2.5, ease(t, C.gold, C.own_form)),
  x: (t) => lerp(5.2, 3.7, ease(t, C.gold, C.own_form)),
};

/** A cut-hide cloud: a row of pale scallops in the ink line, a curl at one end. Clouds
 *  stand still in the world, so they stream past as the camera flies with him. */
function cloud(L, x, y, w, seed) {
  const r = prng(seed), n = 4 + Math.floor(r() * 3), step = w / n, body = mix(PAL.slate, PAL.night, 0.5);
  const lobes = [];
  for (let i = 0; i < n; i++) {
    const rr = step * (0.62 + 0.2 * r());
    lobes.push([x - w / 2 + step * (i + 0.5), y - rr * 0.35 * Math.sin((i / (n - 1)) * Math.PI), rr]);
  }
  const outline = () => {
    L.beginPath();
    for (const [cx, cy, rr] of lobes) { L.moveTo(cx + rr, cy); L.arc(cx, cy, rr, 0, Math.PI * 2); }
    L.rect(x - w / 2 + step * 0.3, y - step * 0.05, w - step * 0.6, step * 0.55);
  };
  L.save();
  // the ink line is drawn wide first and the hide laid over it, so only the outer edge shows
  outline(); L.strokeStyle = css(PAL.ink); L.lineWidth = m(0.1); L.lineJoin = "round"; L.stroke();
  outline(); L.fillStyle = css(body); L.fill();
  L.strokeStyle = css(tint(body, 0.25)); L.lineWidth = m(0.04); L.lineCap = "round";
  L.beginPath();
  for (let a = 0; a < Math.PI * 3; a += 0.2) {
    const rr = step * 0.42 * (1 - a / (Math.PI * 3.4)), px = x + w / 2 - step * 0.9 + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8;
    if (a === 0) L.moveTo(px, py); else L.lineTo(px, py);
  }
  L.stroke();
  L.restore();
}
const CLOUDS = (() => {
  const r = prng(41), out = [];
  for (let x = -66; x < 40; x += 6 + r() * 5) out.push([x, 5.6 + r() * 4.2, 2.6 + r() * 2.2, Math.floor(r() * 1000)]);
  return out;
})();

/** A figure's point in world px, as drawn at t: fn(joints, state) -> local point. */
function pointOf(rig, name, t, fn) {
  const s = rig.actor(name, t), spec = rig.spec[name], j = solve(s.pose, spec.bones);
  return place(spec, s.pose, { x: s.x, y: -(s.y ?? 0), size: s.size }).toWorld(fn(j, s));
}
/** Where her open mouth is: the middle of the cavern the look draws in front of her lips
 *  (engine/look/figures.js head: from (92, 34) in the head's 100-unit frame, growing with maw). */
const mouthOf = (rig, t) => pointOf(rig, "surasa", t, (j, s) => {
  const a = j.headA, k = j.B.headR / 100, w = Math.max(0.3, s.pose.maw ?? 0);
  const lx = (92 + 36 * w) * k, ly = (34 + 22 * w) * k;
  return [j.headC[0] + lx * Math.cos(a) - ly * Math.sin(a), j.headC[1] + lx * Math.sin(a) + ly * Math.cos(a)];
});
const headOf = (rig, name, t) => pointOf(rig, name, t, (j) => j.headC);
const chestOf = (rig, t) => pointOf(rig, "hanuman", t, (j) => [lerp(j.sh[0], j.hip[0], 0.5), lerp(j.sh[1], j.hip[1], 0.5)]);

/** The mote's journey: hovering before her face, into her mouth like lightning, out again as
 *  her jaws snap, and home. Returns its point in world px and whether it shows. */
function motePos(rig, now) {
  const H = rig.spec.hanuman.height ?? 1.7, bob = Math.sin(now * 5.0) * m(0.12);
  const start = [m(SHRUNK(H)[0]), -m(SHRUNK(H)[1])], at = [m(1.0), -m(5.6) + bob];
  const mouth = mouthOf(rig, Math.min(now, C.out - 0.05));
  if (now < C.dart) {
    // up from where he dwindled to hover before her face
    const u = smoother(clamp01((now - C.tiny) / 2.0));
    return { p: [lerp(start[0], at[0], u), lerp(start[1], at[1], u)], show: true, fast: u > 0.05 && u < 0.95 };
  }
  if (now < C.inside) {
    const u = smoother((now - C.dart) / (C.inside - C.dart));
    return { p: [lerp(at[0], mouth[0], u), lerp(at[1], mouth[1], u) - Math.sin(Math.PI * u) * m(0.6)], show: true, fast: true };
  }
  const back = C.out - 0.3;
  if (now < back) return { p: mouth, show: false };
  // home to where he takes his own size again (his middle there)
  const end = [m(HOME[0]), -m(HOME[1] + H / 2)], u = smoother(clamp01((now - back) / (C.home - back)));
  return { p: [lerp(mouth[0], end[0], u), lerp(mouth[1], end[1], u) - Math.sin(Math.PI * u) * m(0.9)], show: true, fast: now < C.home };
}

/** How hard he is flying (0..1), from his path. */
function flySpeed(pathFn, t, top) {
  const a = pathFn(t - 0.05), b = pathFn(t + 0.05);
  return clamp01(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1 / top);
}

stage(CUES, {
  actors: {
    hanuman: (t, s, rig, now = t) => {
      const out = { ...s, size: sizeAt(t), air: true, hidden: isMote(t) };
      let xy;
      if (now < C.halt + 1.5) {
        xy = FLY_IN(now);
        // his body lies along his way at speed and swings upright, flaring, as he brakes
        out.pose = flight(s.pose, FLY_IN, now, { cruise: CRUISE });
        if (now < 28.0) out.pose = addCycle(out.pose, flyCycle(t, { speed: 0.4 + 0.6 * out.pose.flying, rate: 1.4 }));
      } else if (now < C.fly_on) {
        xy = hoverAt(t, rig.spec.hanuman.height ?? 1.7);
        // he holds himself in the air before her: a slow breath of a bob
        xy = [xy[0], xy[1] + 0.05 * Math.sin(now * 2.6)];
      } else {
        xy = FLY_ON(now);
        out.pose = flight(s.pose, FLY_ON, now, { cruise: CRUISE });
        out.pose = addCycle(out.pose, flyCycle(t, { speed: 0.5 + 0.5 * out.pose.flying, rate: 1.6, seed: 1 }));
      }
      return { ...out, x: m(xy[0]), y: m(xy[1]) };
    },
    surasa: (t, s) => ({ ...s, x: m(SURASA.x(t)), y: m(SURASA.y(t)), size: SURASA.size(t), air: true }),
  },
  behind(L, tt, cam, rig) {
    const t = heldTime(tt, rig.stepAt(tt));
    // painted clouds over the sea, still in the world, so the sky streams past his flight
    for (const [x, y, w, seed] of CLOUDS) cloud(L, m(x), -m(y), m(w), seed);
    // her true form: a gold halo opens behind her head and stays
    const g = ease(t, C.gold, C.own_form);
    if (g > 0) {
      const [hx, hy] = headOf(rig, "surasa", t), r = m(1.1) * (0.6 + 0.4 * g);
      L.save();
      L.globalAlpha = g;
      L.fillStyle = css(PAL.gold); L.strokeStyle = css(PAL.ink); L.lineWidth = 6;
      L.beginPath(); L.arc(hx, hy, r, 0, Math.PI * 2); L.fill(); L.stroke();
      L.strokeStyle = css(PAL.vermilion); L.lineWidth = 10;
      L.beginPath(); L.arc(hx, hy, r * 0.82, 0, Math.PI * 2); L.stroke();
      // rays punched around it, as in the hide
      L.strokeStyle = css(PAL.amber); L.lineWidth = 8; L.lineCap = "round";
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, r2 = r * (1.3 + 0.08 * (i % 2));
        L.beginPath(); L.moveTo(hx + Math.cos(a) * r * 1.08, hy + Math.sin(a) * r * 1.08);
        L.lineTo(hx + Math.cos(a) * r2, hy + Math.sin(a) * r2); L.stroke();
      }
      L.restore();
    }
    // Lanka's glow on the far horizon at the end
    if (tt > 104) {
      const f = ease(tt, 105, 109), x = m(25), y = -m(1.8);
      const gr = L.createRadialGradient(x, y, m(0.5), x, y, m(9));
      gr.addColorStop(0, css(PAL.amber, 0.55 * f)); gr.addColorStop(1, css(PAL.amber, 0));
      L.save(); L.fillStyle = gr; L.fillRect(x - m(9), y - m(9), m(18), m(18)); L.restore();
    }
  },
  front(c, tt, cam, rig) {
    const t = heldTime(tt, rig.stepAt(tt));
    const E = rig.env(tt, cam);
    // the sea again over Surasa's body below the water
    if (tt >= C.surasa_cut) rig.look.ground(c, 0, E);
    // the water heaving where she will rise, then thrown up as she breaks the surface
    if (tt >= C.ripple && tt < C.risen + 1.0) {
      const r = prng(17), x0 = m(5.2), heave = ease(t, C.ripple, C.rise_up), burst = ease(t, C.rise_up, C.risen);
      const fall = 1 - ease(t, C.risen, C.risen + 1.0);
      c.save();
      for (let i = 0; i < 16; i++) {
        const dx = (r() - 0.5) * m(7.5), hgt = m(0.3 + 0.6 * r()) * heave * (1 + 3.5 * burst * Math.max(0, 1 - Math.abs(dx) / m(4))) * fall;
        const w = m(0.45 + r() * 0.5), ph = Math.sin(t * 5 + i);
        c.fillStyle = css(i % 3 ? PAL.foam : PAL.white, 0.9);
        c.strokeStyle = css(PAL.ink); c.lineWidth = m(0.04);
        const x = x0 + dx;
        c.beginPath(); c.moveTo(x - w, 0); c.quadraticCurveTo(x - w * 0.3, -hgt * (1.1 + 0.2 * ph), x + w * 0.2, -hgt);
        c.quadraticCurveTo(x - w * 0.1, -hgt * 0.4, x + w, 0); c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
    }
    // speed lines behind him while he flies fast, changing with the drawing
    const k = rig.actor("hanuman", tt);
    if (!k.hidden) {
      let sp = 0, dir = [1, 0];
      if (tt < C.halt) sp = flySpeed(FLY_IN, tt, 2.4) * 0.7;
      else if (tt >= C.fly_on) {
        sp = flySpeed(FLY_ON, tt, 5.0);
        const a = FLY_ON(tt - 0.05), b = FLY_ON(tt + 0.05), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        dir = [(b[0] - a[0]) / l, -(b[1] - a[1]) / l];
      }
      if (sp > 0.1) {
        const ch = chestOf(rig, tt);
        speedLines(c, ch[0], ch[1], dir, sp, E.drawing, { color: css(PAL.cream), width: 7, spread: m(1.2), alpha: 0.6 });
      }
    }
    // the mote: Hanuman smaller than a thumb, ringed in gold so the eye finds him
    if (tt >= C.tiny - 0.1 && tt < C.regrow + 0.2) {
      const { p, show, fast } = motePos(rig, tt);
      if (show) {
        const glow = 0.6 + 0.4 * Math.sin(tt * 18), g = c.createRadialGradient(p[0], p[1], 8, p[0], p[1], m(0.5));
        g.addColorStop(0, css(PAL.white, 0.8)); g.addColorStop(0.6, css(PAL.gold, 0.5)); g.addColorStop(1, css(PAL.gold, 0));
        c.save();
        c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], m(0.5), 0, Math.PI * 2); c.fill();
        c.strokeStyle = css(PAL.gold, glow); c.lineWidth = 9;
        c.beginPath(); c.arc(p[0], p[1], m(0.48), 0, Math.PI * 2); c.stroke();
        c.restore();
        if (fast) {
          const q = motePos(rig, tt - 0.04).p, l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
          speedLines(c, p[0], p[1], [(p[0] - q[0]) / l, (p[1] - q[1]) / l], 1, E.drawing, { color: css(PAL.gold), width: 6, spread: m(0.5), alpha: 0.8 });
        }
        const pose = { ...rig.actor("hanuman", t).pose, rot: 1.2, turn: tt < C.out - 0.3 ? 1 : -1 };
        rig.look.drawFigure(c, pose, rig.spec.hanuman, { t, x: p[0], y: p[1] + m(0.3), size: 0.36, air: true, env: E });
      }
    }
  },
  over(c, t) {
    // her true form: a gold flash, gone in a second
    const f = t >= C.gold && t < C.gold + 1.0 ? 1 - (t - C.gold) / 1.0 : 0;
    if (f <= 0) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createRadialGradient(700, 760, 30, 700, 760, 1100);
    g.addColorStop(0, css(PAL.white, 0.85 * f)); g.addColorStop(0.35, css(PAL.gold, 0.6 * f)); g.addColorStop(1, css(PAL.gold, 0));
    c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
    c.restore();
  },
}).mount();
