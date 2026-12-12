/**
 * हनुमान की छलांग: Hanuman's leap across the ocean, and the three he met on the way. Built on the
 * scene kit in the scroll look; the film is data in 06_blocking.yaml. Code here only for what
 * the blocking cannot say: where Hanuman is in the air and how big he is (he grows on Mahendra,
 * grows again before Surasa, shrinks to a mote to dart through her mouth and dives into
 * Simhika's), the mountains' people standing on the rising peaks, Surasa and Simhika rising out
 * of the sea and sinking back, the flowers shaken off Mahendra, his shadow on the water, and the
 * burst when he tears free.
 *
 * Every figure keeps the scroll's held drawings (three frames each); a body in flight is carried
 * smoothly through the frame's own time (now) while its drawing holds, as a painted cut-out is
 * carried along by the bhopa's hand.
 */
import * as CUES from "./cues.js";
import { stage, heldTime } from "./engine/kit/stage.js";
import { m, registerGround } from "./engine/world.js";
import { lerp, smoother, prng } from "./engine/core.js";
import { solve } from "./engine/puppet.js";
import { place } from "./engine/figure.js";
import { mountainAt, topAt } from "./engine/looks/scroll/set.js";
import { drawPhad } from "./engine/looks/scroll/figures.js";
import { COLORS, css } from "./engine/looks/scroll/look.js";

const C = CUES.TIMELINE.cues;
const SET = CUES.BLOCKING.set;
const piece = (name) => SET.find((p) => p.name === name);
const MAHENDRA = piece("mahendra"), MAINAKA = piece("mainaka"), LAMBA = piece("lamba");
const STEP = 3;
const held = (t) => heldTime(t, STEP);

// the panels
const T2 = C.mainaka_cut, T3 = C.surasa_cut, T4 = C.simhika_cut;
// Hanuman's sizes: his own, the giant on Mahendra and in flight, the giant before Surasa, a mote
const SIZE = { own: 1.0, giant: 1.7, bigger: 2.6, mote: 0.08 };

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
    // tangents scaled to the time steps, so uneven keys still give a smooth speed
    const tan = (a, c, j) => ((c[j] - a[j]) / Math.max(1e-6, c[0] - a[0])) * (k2[0] - k1[0]);
    const h = (j) => {
      const m1 = tan(k0, k2, j), m2 = tan(k1, k3, j), u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * k1[j] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * k2[j] + (u3 - u2) * m2;
    };
    return [h(1), h(2)];
  };
}

// Hanuman's flights (metres along the sea, metres above it; his feet)
const LEAP = path([[C.leap, 0.0, 2.4], [11.3, 3.0, 4.4], [T2, 9.0, 5.2]]);
const HOVER = [1.0, 2.0];
const FLY3 = path([[T3, -4.5, 2.6], [25.0, HOVER[0], HOVER[1]], [26.0, HOVER[0], HOVER[1]]]);
const FLY4 = path([[T4, -1.4, 3.9], [C.grab, 0.8, 3.6]]);
const AWAY = path([[C.burst, 3.6, 5.2], [44.6, 7.6, 5.6], [46.6, 13.6, 5.0], [47.8, 19.4, 3.6], [C.lamba, 21.0, 2.2]]);

// the flight over Mainaka, built once the cast is known: at the touch his front hand rests on
// the rising mountain's flat top, so the path is fitted to where his hand will be
const TOUCH_AT = 9.9; // metres along the sea: where his hand meets Mainaka's peak
let FLY2 = null, fitting = false;
function fly2(rig) {
  if (FLY2) return FLY2;
  if (fitting) return () => [0, 0]; // asked for the pose while fitting: where he is does not matter yet
  fitting = true;
  const spec = rig.spec.hanuman, pose = rig.actor("hanuman", C.touch).pose, j = solve(pose, spec.bones);
  const hand = place(spec, pose, { x: 0, y: 0, size: SIZE.giant }).toWorld(j.armF.end);
  const fx = (m(TOUCH_AT) - hand[0]) / m(1), fy = -(topAt(MAINAKA, C.touch) - hand[1]) / m(1);
  FLY2 = path([[T2, -6.5, 4.2], [15.5, 3.0, 4.6], [17.5, 5.0, 5.0], [19.5, fx - 1.5, fy + 0.5], [C.touch, fx, fy], [22.0, fx + 2.4, fy + 1.2], [T3, fx + 6.0, fy + 1.8]]);
  fitting = false;
  return FLY2;
}
/** A figure's front hand in world px, as drawn at t. */
function handOf(rig, name, t) {
  const s = rig.actor(name, t), spec = rig.spec[name], j = solve(s.pose, spec.bones);
  return place(spec, s.pose, { x: s.x, y: -(s.y ?? 0), size: s.size }).toWorld(j.armF.end);
}

/** Surasa's and Simhika's feet: under the water, rising out of it and sinking back. */
const SURASA_Y = (t) => lerp(-7.0, -1.0, smoother((t - T3) / (C.surasa_up + 0.8 - T3)));
const SIMHIKA_Y = (t) => lerp(-8.0, -1.6, smoother((t - C.rise2) / 1.2)) - 6.0 * smoother((t - C.sink) / 1.6);
const SURASA_SIZE = (t) => lerp(3.4, 4.4, smoother((t - C.grow2) / 2.4));
const SIMHIKA_SIZE = 2.3;

/** Where a figure's open mouth is, in world px: its head, a little forward and down. */
function mouthOf(rig, name, t) {
  const s = rig.actor(name, t), spec = rig.spec[name], j = solve(s.pose, spec.bones);
  const P = place(spec, s.pose, { x: s.x, y: -(s.y ?? 0), size: s.size });
  const a = j.headA, k = j.B.headR / 72, lx = 40 * k, ly = (56 + 30 * Math.min(2, s.pose.maw ?? 0)) * k;
  return P.toWorld([j.headC[0] + lx * Math.cos(a) - ly * Math.sin(a), j.headC[1] + lx * Math.sin(a) + ly * Math.cos(a)]);
}
/** Hanuman's chest in world px, his size and pose as drawn. */
function chestOf(rig, t) {
  const s = rig.actor("hanuman", t), spec = rig.spec.hanuman, j = solve(s.pose, spec.bones);
  const P = place(spec, s.pose, { x: s.x, y: -(s.y ?? 0), size: s.size });
  return P.toWorld([lerp(j.sh[0], j.hip[0], 0.5), lerp(j.sh[1], j.hip[1], 0.5)]);
}

/** Hanuman's size at t (the drawing's time: he grows and shrinks by whole drawings). */
function sizeAt(t) {
  if (t < T2) return lerp(SIZE.own, SIZE.giant, smoother((t - C.grow) / (C.grown - C.grow)));
  if (t < T3) return SIZE.giant;
  if (t < T4) {
    if (t < 29.4) return lerp(SIZE.giant, SIZE.bigger, smoother((t - C.grow2) / 2.2));
    if (t < C.thumb) return lerp(SIZE.bigger, SIZE.mote, smoother((t - 29.4) / (C.thumb - 29.4)));
    if (t < 32.4) return SIZE.mote;
    return lerp(SIZE.mote, SIZE.giant, smoother((t - 32.4) / 1.0));
  }
  if (t < 41.9) return SIZE.giant;
  if (t < C.burst) return lerp(SIZE.giant, SIZE.mote, smoother((t - 41.9) / 0.6));
  return lerp(SIZE.giant, SIZE.own, smoother((t - 45.6) / 2.4));
}
/** Is Hanuman small enough to be the mote (drawn in front(), not as a registered figure)? */
const isMote = (t) => (t >= C.thumb && t < 32.4) || (t >= 42.5 && t < C.burst);

/** The mote's journey into Surasa's mouth and out again: where it is, and whether it shows. */
function motePos(rig, now) {
  const from = chestOf(rig, C.thumb - 0.05), mouth = mouthOf(rig, "surasa", now);
  if (now < C.inside) {
    const u = smoother((now - C.thumb) / (C.inside - C.thumb));
    return { p: [lerp(from[0], mouth[0], u), lerp(from[1], mouth[1], u) - Math.sin(Math.PI * u) * m(0.5)], show: true };
  }
  if (now < C.out) return { p: mouth, show: false };
  const home = [m(HOVER[0]), -m(HOVER[1] + 0.9)], u = smoother((now - C.out) / (32.4 - C.out));
  return { p: [lerp(mouth[0], home[0], u), lerp(mouth[1], home[1], u) - Math.sin(Math.PI * u) * m(0.7)], show: true };
}

stage(CUES, {
  actors: {
    hanuman: (t, s, rig, now = t) => {
      const out = { ...s, size: sizeAt(t) };
      if (now < C.leap) {
        // standing on Mahendra's flat top, shaking with it
        const { dx } = mountainAt(MAHENDRA, now);
        return { ...out, x: m(MAHENDRA.x) + dx, y: -topAt(MAHENDRA, now) };
      }
      let xy, air = true;
      if (now < T2) xy = LEAP(now);
      else if (now < T3) xy = fly2(rig)(now);
      else if (now < T4) xy = FLY3(now);
      else if (now < 41.9) {
        // held by the shadow: a struggle in place
        xy = FLY4(now);
        if (now > C.grab) xy = [xy[0] + 0.05 * Math.sin(now * 9), xy[1] + 0.06 * Math.sin(now * 13 + 1)];
      } else if (now < C.burst) {
        // the dive: down and forward into her mouth as he shrinks
        const a = FLY4(41.9), u = smoother((now - 41.9) / 0.9), mo = mouthOf(rig, "simhika", now);
        xy = [lerp(a[0], mo[0] / m(1), u), lerp(a[1], -mo[1] / m(1), u)];
      } else {
        xy = AWAY(now);
        if (now >= C.lamba) air = false;
      }
      // a gentle bob while hovering before Surasa
      if (now >= 26.0 && now < T4) xy = [xy[0], xy[1] + 0.06 * Math.sin(now * 3.1)];
      return { ...out, x: m(xy[0]), y: m(xy[1]), air, hidden: isMote(t) };
    },
    mainaka: (t, s, rig, now = t) => ({ ...s, y: -topAt(MAINAKA, now) }),
    surasa: (t, s) => ({ ...s, y: m(SURASA_Y(t)), size: SURASA_SIZE(t), air: true }),
    simhika: (t, s) => ({ ...s, y: m(SIMHIKA_Y(t)), size: SIMHIKA_SIZE, air: true }),
  },
  behind(L, tt, cam, rig) {
    const t = held(tt);
    // whoever stands on a peak stands on its flat top
    if (tt < C.leap) registerGround(L, topAt(MAHENDRA, tt));
    else if (tt >= 16.6 && tt < T3) registerGround(L, topAt(MAINAKA, tt));
    else if (tt >= 47.8) registerGround(L, topAt(LAMBA, tt));
  },
  front(c, tt, cam, rig) {
    const t = held(tt);
    // the flowers shaken off Mahendra, tumbling down to the sea on threes
    if (t > C.shake && t < T2) {
      const r = prng(41), top = topAt(MAHENDRA, t);
      for (let i = 0; i < 26; i++) {
        const t0 = C.shake + r() * 3.6, x0 = m(MAHENDRA.x) + (r() - 0.5) * m(5.4), y0 = top + r() * m(1.6), sp = 0.7 + r() * 0.6;
        const col = r() < 0.5 ? COLORS.vermilion : COLORS.yellow, a = t - t0;
        if (a < 0 || a > 2.6) continue;
        const x = x0 + Math.sin(a * 3 + i) * 50, y = y0 + a * a * m(0.9) * sp;
        if (y > 0) continue;
        c.save(); c.translate(x, y); c.rotate(a * 4 + i);
        c.fillStyle = css(col);
        for (let p = 0; p < 5; p++) { c.beginPath(); c.ellipse(0, -14, 9, 15, (p * Math.PI * 2) / 5, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = css(COLORS.yellow); c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill();
        c.restore();
      }
    }
    // the sea churned by the speed of his flight: foam heaped up in his wake, on threes
    if (tt >= T2 && tt < 16.6) {
      const k = rig.actor("hanuman", tt), r = prng(77), f = Math.min(1, (tt - T2) / 0.4) * Math.min(1, (16.6 - tt) / 0.8);
      c.save();
      for (let i = 0; i < 14; i++) {
        const lag = r() * 2.4, x = k.x - m(lag * 1.3) + (r() - 0.5) * m(0.8), hgt = m(0.35 + 0.9 * r()) * (1 - lag / 3) * f;
        const w = m(0.5 + r() * 0.6), ph = Math.sin(t * 6 + i);
        c.fillStyle = css(i % 3 ? COLORS.foam : COLORS.white, 0.85);
        c.strokeStyle = css(COLORS.sea); c.lineWidth = m(0.04);
        c.beginPath(); c.moveTo(x - w, 0); c.quadraticCurveTo(x - w * 0.3, -hgt * (1.1 + 0.2 * ph), x + w * 0.2, -hgt);
        c.quadraticCurveTo(x - w * 0.1, -hgt * 0.4, x + w, 0); c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
    }
    // the sea again over Surasa's and Simhika's bodies below the water
    if ((tt >= T3 && tt < T4) || (tt >= C.rise2 - 0.5 && tt < 45.7)) rig.look.ground(c, 0, rig.env(tt, cam));
    // Hanuman's shadow on the water, which Simhika seizes and pulls on
    if (tt >= T4 && tt < 42.6) {
      const k = rig.actor("hanuman", tt), caught = tt >= C.grab, hand = handOf(rig, "simhika", tt);
      const sx = caught ? hand[0] : k.x + m(0.9);
      c.save();
      c.fillStyle = css(COLORS.black, caught ? 0.62 : 0.4);
      c.beginPath(); c.ellipse(sx, m(0.05), m(1.3), m(0.2), 0, 0, Math.PI * 2); c.fill();
      if (caught) {
        c.strokeStyle = css(COLORS.vermilion, 0.6 + 0.3 * Math.sin(t * 8)); c.lineWidth = m(0.06); c.stroke();
        // the shadow's pull: dark strands from her fist down to it, and up from it to him
        c.strokeStyle = css(COLORS.black, 0.6); c.lineWidth = m(0.07); c.lineCap = "round";
        for (let i = -1; i <= 1; i++) {
          const w = Math.sin(t * 7 + i * 2) * m(0.15);
          c.beginPath(); c.moveTo(hand[0] + i * m(0.08), hand[1]);
          c.quadraticCurveTo(hand[0] + i * m(0.2) + w, hand[1] * 0.5, sx + i * m(0.3), 4); c.stroke();
        }
        c.lineWidth = m(0.05); c.strokeStyle = css(COLORS.black, 0.4);
        const ch = chestOf(rig, tt);
        c.beginPath(); c.moveTo(sx - m(0.6), 4);
        c.quadraticCurveTo(lerp(sx, ch[0], 0.5) + Math.sin(t * 9) * m(0.2), ch[1] * 0.4, ch[0], ch[1]); c.stroke();
      }
      c.restore();
    }
    // the last of the dive: a gold spark slipping into Simhika's mouth
    if (tt >= 42.5 && tt < 42.85) {
      const a = FLY4(41.9), u = smoother((tt - 41.9) / 0.9), mo = mouthOf(rig, "simhika", tt);
      const p = [lerp(m(a[0]), mo[0], u), lerp(-m(a[1]), mo[1], u)], f = 1 - (tt - 42.5) / 0.35;
      const g = c.createRadialGradient(p[0], p[1], 4, p[0], p[1], m(0.35));
      g.addColorStop(0, css(COLORS.white, 0.9 * f)); g.addColorStop(0.5, css(COLORS.yellow, 0.6 * f)); g.addColorStop(1, css(COLORS.yellow, 0));
      c.save(); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], m(0.35), 0, Math.PI * 2); c.fill(); c.restore();
    }
    // the mote: Hanuman smaller than a thumb, ringed in gold so the eye finds him
    if (tt >= C.thumb && tt < 32.4) {
      const { p, show } = motePos(rig, tt);
      if (show) {
        const glow = 0.6 + 0.4 * Math.sin(tt * 18), g = c.createRadialGradient(p[0], p[1], 8, p[0], p[1], m(0.5));
        g.addColorStop(0, css(COLORS.white, 0.75)); g.addColorStop(0.6, css(COLORS.yellow, 0.45)); g.addColorStop(1, css(COLORS.yellow, 0));
        c.save();
        c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], m(0.5), 0, Math.PI * 2); c.fill();
        c.strokeStyle = css(COLORS.yellow, glow); c.lineWidth = 9;
        c.beginPath(); c.arc(p[0], p[1], m(0.48), 0, Math.PI * 2); c.stroke();
        c.restore();
        const pose = { ...rig.actor("hanuman", t).pose, rot: 1.2, turn: tt < C.out ? 1 : -1 };
        drawPhad(c, pose, rig.spec.hanuman, { t, x: p[0], y: p[1] + m(0.3), size: 0.36 });
      }
    }
  },
  over(c, t) {
    // he tears free: a burst of gold and red out of Simhika, gone in under a second
    const f = t >= C.burst && t < C.burst + 0.8 ? 1 - (t - C.burst) / 0.8 : 0;
    if (f <= 0) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createRadialGradient(560, 900, 30, 560, 900, 1200);
    g.addColorStop(0, css(COLORS.white, 0.95 * f)); g.addColorStop(0.3, css(COLORS.gold, 0.85 * f));
    g.addColorStop(0.7, css(COLORS.vermilion, 0.55 * f)); g.addColorStop(1, css(COLORS.vermilion, 0));
    c.fillStyle = g; c.fillRect(0, 0, 1080, 1920);
    c.translate(560, 900); c.strokeStyle = css(COLORS.gold, 0.8 * f); c.lineWidth = 18;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r1 = 400 + 500 * (1 - f);
      c.beginPath(); c.moveTo(Math.cos(a) * 120, Math.sin(a) * 120); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.stroke();
    }
    c.restore();
  },
}).mount();
