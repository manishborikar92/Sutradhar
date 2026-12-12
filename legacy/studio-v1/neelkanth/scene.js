// नीलकंठ: the churning of the ocean, the halahala poison, and Shiva who drinks it.
// Eight beats on shared CUES. Every frame is a pure function of time (seeded noise only).
//
// S1 night over the ocean of milk, title          S5 Kailash: Shiva opens his eyes, steps forward
// S2 the churning: Mandara, Vasuki, Kurma           S6 he draws the poison down and drinks it
// S3 the halahala erupts                            S7 close: it stops in his throat, which glows blue
// S4 the poison spreads, the world withers          S8 dawn over a clean ocean, title
import { CUES, META } from "./cues.js";
import { W, H, lerp, smooth, easeOut, easeIn, easeInOut, ramp, win, mix, rgba, prng, catmull } from "./engine/studio/core.js";
import { glowDot, vGrad, title, subtitle, makeStars, starfield, ridge, godRays, mist, motes, particles, lightning, waterRibbon } from "./engine/studio/vfx.js";
import { createFilm, GRADES, camera } from "./engine/studio/film.js";
import { acting, H as hand, PI } from "./engine/studio/rig.js";
import { drawShiva } from "./engine/studio/characters/shiva.js";
import { ocean, clouds, tree, moon } from "./engine/studio/props.js";
import { draw as drawManthan } from "./props/samudra_manthan_halahala.js";

const D = META.duration;
const STARS = makeStars(META.seed, 560);
const MOTES = particles(META.seed + 3, 90, (r) => ({ x: r() * W, y: r() * H, v: 14 + r() * 30, s: 1 + r() * 2.4, ph: r() * 6.28 }));
const SPRAY = particles(META.seed + 4, 120, (r) => ({ x: 240 + r() * 600, v: 260 + r() * 420, a: -PI / 2 + (r() - 0.5) * 1.6, ph: r() * 2, s: 2 + r() * 4 }));
const SMOKE = particles(META.seed + 5, 90, (r) => ({ b: r() * 3.2, a: -PI / 2 + (r() - 0.5) * 3.4, v: 180 + r() * 260, r0: 40 + r() * 60, g: 1.6 + r() * 1.8, ph: r() * 6.28, dk: r() }));
const FOG = particles(META.seed + 6, 40, (r) => ({ x: r() * 1500 - 200, y: r() * 1500, s: 220 + r() * 260, v: 30 + r() * 50, ph: r() * 6.28, dk: r() }));
const BIRDS = particles(META.seed + 7, 7, (r) => ({ x: r() * 400, y: 600 + r() * 260, v: 70 + r() * 40, ph: r() * 6.28, s: 0.7 + r() * 0.5 }));

// a sickly green grade for the poison shots
const POISON = { hi: [140, 255, 170], lo: [6, 40, 30], bloom: 0.55 };

const MILK = ["#C9D9EC", "#9DB6D6", "#6E8EBA", "#3E5E92", "#1C3264"];
const DARK_SEA = ["#2E4A3A", "#1E3A2E", "#122A22", "#0A1C16", "#04100C"];

// billowing poison smoke from (ox, oy); age-based puffs, darker core, glowing rim
function poisonSmoke(c, ox, oy, lt, amount, t) {
  if (amount <= 0.01) return;
  c.save();
  for (const p of SMOKE) {
    const age = lt - p.b;
    if (age <= 0) continue;
    const d = p.v * Math.pow(age, 0.72);
    const x = ox + Math.cos(p.a) * d + Math.sin(t * 0.7 + p.ph) * 26;
    const y = oy + Math.sin(p.a) * d * 0.8 - age * 40;
    const r = p.r0 + age * 95 * p.g;
    const a = amount * Math.min(1, age * 1.5) * 0.62;
    const g = c.createRadialGradient(x, y, r * 0.1, x, y, r);
    const core = p.dk > 0.5 ? [16, 46, 30] : [30, 80, 44];
    g.addColorStop(0, rgba(core, a));
    g.addColorStop(0.65, rgba([40, 120, 70], a * 0.55));
    g.addColorStop(1, rgba([60, 200, 110], 0));
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill();
  }
  c.restore();
}

// low rolling poison fog across the frame (for the spread and Kailash shots)
function poisonFog(c, t, a, y0 = 0) {
  if (a <= 0.01) return;
  c.save();
  for (const f of FOG) {
    const x = ((f.x + t * f.v) % 1700) - 300;
    const y = y0 + f.y + Math.sin(t * 0.4 + f.ph) * 30;
    glowDot(c, x, y, f.s, f.dk > 0.5 ? [30, 90, 50] : [70, 170, 90], a * 0.32);
  }
  c.restore();
}

// ---------------------------------------------------------------- S1 night over the ocean of milk
function shotOcean(c, lt, t) {
  const END = CUES.churn;
  c.fillStyle = vGrad(c, 0, H, [[0, "#05061A"], [0.45, "#141A44"], [0.62, "#3A3F78"], [1, "#0E1636"]]);
  c.fillRect(0, 0, W, H);
  c.save();
  camera(c, { zoom: lerp(1.0, 1.06, lt / END), y: 960 - lt * 6, t });
  starfield(c, STARS, t, 0.9);
  moon(c, 800, 420, 58, 0.95, 0.85, [20, 26, 70]);
  glowDot(c, 800, 420, 260, [200, 210, 255], 0.18);
  // distant Mandara on the horizon, waiting
  c.save(); c.globalAlpha = 0.35 * smooth(ramp(lt, 1.5, 4.0));
  c.fillStyle = "#1A1E44";
  c.beginPath(); c.moveTo(430, 1150); c.lineTo(520, 930); c.lineTo(560, 920); c.lineTo(650, 1150); c.closePath(); c.fill();
  c.restore();
  ocean(c, 1150, t, { colors: MILK, amp: 0.8, speed: 0.6, foam: 1.3, glint: [800, [230, 236, 255]] });
  mist(c, 1120, 160, t, 0.3, [220, 228, 255]);
  c.restore();
  title(c, "नीलकंठ", 820, win(lt, 0.6, END - 0.6, 1.0, 0.6), { size: 170, scaleIn: true });
  subtitle(c, "क्षीरसागर की कथा", 990, win(lt, 1.4, END - 0.6, 0.8, 0.6));
}

// ---------------------------------------------------------------- S2 the churning
function shotChurn(c, lt, t) {
  const END = CUES.poison - CUES.churn;
  c.fillStyle = vGrad(c, 0, H, [[0, "#070A22"], [0.4, "#1C2156"], [0.58, "#4A3C78"], [1, "#101838"]]);
  c.fillRect(0, 0, W, H);
  starfield(c, STARS, t, 0.6);
  c.save();
  const z = lerp(0.92, 1.05, easeInOut(lt / END));
  camera(c, { zoom: z, y: lerp(1000, 960, lt / END), shake: 3 + lt * 0.6, t, seed: 3 });
  // the rope pulls harder as the churn speeds up
  const sp = lerp(2.6, 5.2, lt / END);
  const osc = Math.sin(t * sp) * lerp(14, 26, lt / END);
  drawManthan(c, { x: 540, y: 1080, scale: 1.0, erupt: lerp(0.0, 0.32, lt / END), churnOsc: osc, waveColors: MILK, orbRadius: lerp(4, 20, ramp(lt, 3.5, END)) }, t);
  // spray thrown up where the mountain turns
  c.save(); c.globalCompositeOperation = "lighter";
  for (const p of SPRAY) {
    const age = (t * 0.9 + p.ph) % 1.4;
    const x = p.x + Math.cos(p.a) * p.v * age, y = 1150 + Math.sin(p.a) * p.v * age + 380 * age * age;
    glowDot(c, x, y, p.s * 3, [230, 240, 255], 0.35 * (1 - age / 1.4));
  }
  c.restore();
  c.restore();
  title(c, "समुद्र मंथन", 300, win(lt, 0.3, 3.2, 0.7, 0.5), { size: 120, plate: 0.8 });
  subtitle(c, "अमृत की खोज में देव और असुर", 300, win(lt, 3.6, END - 0.1, 0.7, 0.3), 52, { plate: 0.8 });
}

// ---------------------------------------------------------------- S3 the halahala erupts
function shotPoison(c, lt, t) {
  const END = CUES.spread - CUES.poison;
  const er = smooth(ramp(lt, 0, 1.2));
  c.fillStyle = vGrad(c, 0, H, [[0, rgba(mix([7, 10, 34], [4, 22, 16], er))], [0.5, rgba(mix([40, 50, 100], [20, 70, 46], er))], [1, "#06120E"]]);
  c.fillRect(0, 0, W, H);
  starfield(c, STARS, t, 0.5 * (1 - er));
  c.save();
  camera(c, { zoom: lerp(1.05, 0.9, easeOut(lt / END)), y: 980, shake: 10 * Math.exp(-lt * 1.2) + 4, t, seed: 7 });
  // green lightning in the smoke
  for (const [tt, x, sd] of [[0.6, 380, 3], [1.6, 720, 8], [2.5, 470, 12]]) {
    const a = win(lt, tt, tt + 0.25, 0.03, 0.2);
    if (a > 0.01) { c.save(); c.globalCompositeOperation = "lighter"; c.filter = "hue-rotate(80deg)"; lightning(c, sd, x, 0, 820, a); c.restore(); }
  }
  drawManthan(c, { x: 540, y: 1080, scale: 1.0, erupt: lerp(0.4, 1.0, er), churnOsc: Math.sin(t * 6) * 10, waveColors: DARK_SEA, orbRadius: lerp(24, 92, easeOut(ramp(lt, 0.0, 1.5))) }, t);
  poisonSmoke(c, 540, 840, lt, smooth(ramp(lt, 0.3, 1.2)), t);
  glowDot(c, 540, 840, 420, [60, 255, 150], 0.35 * er * (0.8 + 0.2 * Math.sin(t * 9)));
  c.restore();
  title(c, "हलाहल", 330, win(lt, 0.9, END - 0.1, 0.5, 0.3), { size: 160, scaleIn: true, plate: 0.9 });
  subtitle(c, "मंथन से निकला महाविष", 480, win(lt, 1.5, END - 0.1, 0.6, 0.3), 50, { plate: 0.9 });
}

// ---------------------------------------------------------------- S4 the poison spreads
function shotSpread(c, lt, t) {
  const END = CUES.shiva - CUES.spread;
  const k = smooth(ramp(lt, 0.3, END - 0.4));   // how far the poison has spread
  c.fillStyle = vGrad(c, 0, H, [[0, rgba(mix([30, 50, 90], [12, 30, 20], k))], [0.55, rgba(mix([200, 150, 120], [60, 110, 70], k))], [1, "#0A140E"]]);
  c.fillRect(0, 0, W, H);
  c.save();
  camera(c, { zoom: lerp(1.0, 1.08, lt / END), x: 540 + lt * 8, t, shake: 2, seed: 11 });
  // the sun dims behind the smoke
  glowDot(c, 760, 760, 300, mix([255, 210, 150], [120, 200, 120], k), 0.55 * (1 - 0.7 * k));
  ridge(c, 41, 1060, 140, 0.004, rgba(mix([70, 80, 120], [30, 50, 40], k)), null);
  ocean(c, 1180, t, { colors: k < 0.5 ? ["#4F6E92", "#3A587E", "#294466", "#1A3050", "#0E1C34"] : DARK_SEA, amp: 0.7, speed: 0.5, foam: 1 - k });
  // shore and trees that wither as the smoke reaches them
  c.fillStyle = rgba(mix([40, 60, 40], [26, 30, 24], k));
  c.beginPath(); c.moveTo(-50, 1480); c.quadraticCurveTo(300, 1380, 620, 1450); c.quadraticCurveTo(900, 1500, 1130, 1420); c.lineTo(1130, H + 20); c.lineTo(-50, H + 20); c.closePath(); c.fill();
  for (const [x, y, s, sd, lag] of [[170, 1470, 0.5, 5, 0.0], [560, 1455, 0.36, 9, 0.15], [900, 1470, 0.44, 13, 0.3]]) {
    const w = smooth(ramp(k, lag, lag + 0.55));
    c.save(); c.translate(x, y); c.rotate(0.06 * w * (x < 540 ? -1 : 1)); c.translate(-x, -y);
    tree(c, x, y, s, t * (1 - w), rgba(mix([30, 70, 34], [60, 52, 40], w)), null, sd);
    c.restore();
  }
  // birds flee across the frame
  c.strokeStyle = "rgba(20,20,30,0.85)"; c.lineWidth = 3.5; c.lineCap = "round";
  for (const b of BIRDS) {
    const bx = b.x + lt * b.v * 3 - 200, by = b.y - lt * 30 + Math.sin(t * 6 + b.ph) * 6, f = Math.sin(t * 14 + b.ph) * 10;
    if (bx > W + 40) continue;
    c.beginPath(); c.moveTo(bx - 16 * b.s, by - f * b.s); c.quadraticCurveTo(bx - 6 * b.s, by - 6 * b.s, bx, by); c.quadraticCurveTo(bx + 6 * b.s, by - 6 * b.s, bx + 16 * b.s, by - f * b.s); c.stroke();
  }
  c.restore();
  // the smoke rolls in from the left and over the sky
  c.save(); c.translate(lerp(-900, 0, k), 0);
  poisonFog(c, t, 0.4 + 1.2 * k, 300);
  c.restore();
  poisonSmoke(c, -100, 700, lt + 1.5, 0.9 * k, t);
  title(c, "सृष्टि पर संकट", 330, win(lt, 0.8, END - 0.2, 0.7, 0.4), { size: 120, plate: 0.9 });
}

// ---------------------------------------------------------------- S5 Kailash: Shiva steps forward
function shotShiva(c, lt, t) {
  const END = CUES.drink - CUES.shiva;
  c.fillStyle = vGrad(c, 0, H, [[0, "#06101A"], [0.5, "#16304A"], [1, "#0A1420"]]);
  c.fillRect(0, 0, W, H);
  starfield(c, STARS, t, 0.35);
  c.save();
  camera(c, { zoom: lerp(1.12, 1.0, easeOut(lt / END)), y: lerp(1060, 980, easeOut(lt / END)), t });
  ridge(c, 61, 1250, 260, 0.0035, "#22324E", "rgba(190,210,240,0.5)", 0, 0.6);
  // Kailash: a tall snow peak behind him
  c.fillStyle = "#2A3A5E";
  c.beginPath(); c.moveTo(150, 1500); c.lineTo(500, 640); c.lineTo(580, 640); c.lineTo(930, 1500); c.closePath(); c.fill();
  c.fillStyle = "#DDE6F6";
  c.beginPath(); c.moveTo(430, 815); c.lineTo(500, 640); c.lineTo(580, 640); c.lineTo(650, 815); c.lineTo(600, 780); c.lineTo(560, 830); c.lineTo(520, 785); c.lineTo(470, 840); c.closePath(); c.fill();
  const rise = smooth(ramp(lt, 1.6, 3.2));
  godRays(c, 540, 1000, t, { color: [150, 200, 255], alpha: 0.18 * rise, count: 11, spread: 2.4, angle: -PI / 2 });
  glowDot(c, 540, 1150, 520, [140, 190, 255], 0.3 * rise);
  // rock he stands on
  c.fillStyle = "#1A2236";
  c.beginPath(); c.ellipse(540, 1780, 300, 70, 0, 0, PI * 2); c.fill();
  const eyes = smooth(ramp(lt, 1.0, 1.8));
  drawShiva(c, {
    x: 540, y: 1770, scale: 1.08, t,
    ...acting([[0, 0, "namaskar"], [2.2, 3.0, "rest"], [3.2, 4.0, "abhaya"]], lt),
    expr: "meditate", expr2: "resolve", exprK: eyes, thirdEye: win(lt, 1.0, 2.8, 0.3, 0.8), windHair: 0.6, throat: 0.0,
    gaze: lt > 2 ? [0.3, -0.4] : [0, 0],
  });
  c.restore();
  poisonFog(c, t, 0.55 * (1 - 0.6 * rise), 1150);
  poisonSmoke(c, 540, 260, lt + 2, 0.5, t);
  subtitle(c, "तब महादेव आगे आए", 340, win(lt, 1.2, END - 0.2, 0.7, 0.4), 56, { plate: 0.8 });
}

// ---------------------------------------------------------------- S6 he drinks the poison
const SX6 = 540, SY6 = 1900, S6 = 1.5;
const MOUTH6 = [SX6, SY6 - 591 * S6];
function shotDrink(c, lt, t) {
  const END = CUES.throat - CUES.drink;
  const pull = smooth(ramp(lt, 0.8, END - 0.8));    // how much of the poison is drawn in
  c.fillStyle = vGrad(c, 0, H, [[0, rgba(mix([8, 30, 18], [12, 26, 50], pull))], [0.6, rgba(mix([30, 80, 50], [40, 60, 110], pull))], [1, "#08121C"]]);
  c.fillRect(0, 0, W, H);
  starfield(c, STARS, t, 0.3 * pull);
  c.save();
  camera(c, { zoom: lerp(1.0, 1.06, lt / END), y: 980, shake: 3 + 5 * pull * (lt < END - 0.6 ? 1 : 0), t, seed: 17 });
  // the poison cloud overhead, shrinking as he drinks
  const cloudA = 1 - 0.75 * pull;
  poisonSmoke(c, 540, 260, 2.6 + lt * 0.3, cloudA, t);
  glowDot(c, 540, 300, 420, [60, 255, 150], 0.3 * cloudA);
  glowDot(c, SX6, 1100, 600, [120, 170, 255], 0.22 + 0.2 * pull);
  drawShiva(c, {
    x: SX6, y: SY6, scale: S6, t,
    ...acting([[0, 0, "abhaya"], [0.3, 1.1, "open"], [END - 1.2, END - 0.4, "fists"]], lt),
    expr: "resolve", expr2: "strain", exprK: smooth(ramp(lt, 1.2, 3.0)),
    gaze: [0, -1], headTilt: -0.04, windHair: 1.2 + pull, throat: lerp(0.0, 0.85, pull), shadow: false,
  });
  // the stream: a spiral from the cloud that swings in from the side into his mouth (drawn over him)
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8, ang = u * PI * 2.6 + t * 1.6;
    const rad = lerp(170, 70, u);
    pts.push([MOUTH6[0] + 270 + Math.cos(ang) * rad, lerp(330, MOUTH6[1] - 170, u) + Math.sin(ang) * rad * 0.2]);
  }
  pts.push([MOUTH6[0] + 200, MOUTH6[1] - 70], [MOUTH6[0] + 70, MOUTH6[1] - 8], [MOUTH6[0] + 4, MOUTH6[1]]);
  const path = catmull(pts, 10);
  const fin = smooth(ramp(lt, 0.6, 1.6)), fout = smooth(ramp(lt, END - 1.2, END - 0.4));
  if (fin - fout > 0.01) {
    c.save(); c.globalCompositeOperation = "lighter";
    c.strokeStyle = `rgba(70,255,150,${(0.22 * (1 - fout)).toFixed(3)})`; c.lineWidth = 60; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath();
    path.pts.forEach(([x, y], i) => { const u = path.lens[i] / path.L; if (u < fout || u > fin) return; c.lineTo(x, y); });
    c.stroke();
    c.restore();
    waterRibbon(c, path, fout, fin, (u) => lerp(26, 5, u), t, { c0: "#C8FFDC", c1: "#1C9A5A", glow: false, flow: 0.6, shimmer: 0.25, streaks: 18, streakW: 2.5 });
    glowDot(c, MOUTH6[0], MOUTH6[1], 60, [120, 255, 170], 0.4 * fin * (1 - fout));
  }
  c.restore();
  title(c, "विषपान", 300, win(lt, 0.8, END - 0.4, 0.6, 0.4), { size: 130, plate: 0.9 });
}

// ---------------------------------------------------------------- S7 close: the poison stops in his throat
const S7 = 2.6, SX7 = 540, SY7 = 1180 + 556 * S7;
const THROAT_POSE = { L: hand([-100, -302], 0.38, 0.15, 0.15, null, [-150, -420], -0.18), R: hand([34, -548], 0.3, 0.3, 0.6, PI + 0.15, [150, -470]), join: 0 };
function shotThroat(c, lt, t) {
  const END = CUES.calm - CUES.throat;
  c.fillStyle = vGrad(c, 0, H, [[0, "#0A0F2C"], [0.5, "#1C2A66"], [1, "#0A1230"]]);
  c.fillRect(0, 0, W, H);
  const glow = smooth(ramp(lt, 0.4, 2.2));
  const calm = smooth(ramp(lt, 2.8, 4.2));
  godRays(c, SX7, 1180, t, { color: [120, 170, 255], alpha: 0.16 * glow, count: 13, spread: PI * 2, angle: 0 });
  glowDot(c, SX7, 1180, 700, [90, 140, 255], 0.35 * glow);
  c.save();
  camera(c, { zoom: lerp(1.0, 1.05, lt / END), y: 960, t, shake: 4 * (1 - calm), seed: 23 });
  drawShiva(c, {
    x: SX7, y: SY7, scale: S7, t,
    ...acting([[0, 0, "fists"], [0.4, 1.4, THROAT_POSE], [3.6, 4.6, "abhaya"]], lt),
    expr: "strain", expr2: "serene", exprK: calm, thirdEye: 0.3 * glow,
    throat: lerp(0.85, 1.0, glow) * (0.92 + 0.08 * Math.sin(t * 5)), shadow: false, windHair: 0.6 * (1 - calm),
  });
  c.restore();
  // a ring of blue light pulses out from the throat
  const pk = (lt - 1.0) / 1.6;
  if (pk > 0 && pk < 1) {
    c.save(); c.globalCompositeOperation = "lighter";
    c.strokeStyle = `rgba(140,190,255,${(0.6 * (1 - pk)).toFixed(3)})`; c.lineWidth = 10 * (1 - pk) + 2;
    c.beginPath(); c.arc(SX7, 1180, 40 + pk * 700, 0, PI * 2); c.stroke();
    c.restore();
  }
  title(c, "विष कंठ में रुका", 300, win(lt, 1.6, END - 0.2, 0.7, 0.4), { size: 110, plate: 0.9 });
}

// ---------------------------------------------------------------- S8 dawn over a clean ocean
function shotDawn(c, lt, t) {
  const END = D - CUES.calm, TT = CUES.dawn - CUES.calm;
  const up = smooth(ramp(lt, 0, 4));
  c.fillStyle = vGrad(c, 0, H, [[0, rgba(mix([30, 30, 80], [70, 110, 190], up))], [0.45, rgba(mix([140, 80, 120], [255, 190, 140], up))], [0.6, "#FFD9A0"], [1, "#2A3A66"]]);
  c.fillRect(0, 0, W, H);
  c.save();
  camera(c, { zoom: lerp(1.08, 1.0, easeOut(lt / END)), y: 960, t });
  const sunY = lerp(1220, 1080, easeOut(lt / END));
  glowDot(c, 540, sunY, 520, [255, 210, 150], 0.6);
  glowDot(c, 540, sunY, 90, [255, 245, 220], 0.95);
  godRays(c, 540, sunY, t, { color: [255, 220, 170], alpha: 0.12 * up, count: 12, spread: PI * 1.2, angle: -PI / 2 });
  clouds(c, 760, t, { color: [255, 220, 200], alpha: 0.35, count: 7, speed: 10, spread: 260 });
  ocean(c, 1180, t, { colors: ["#D9B48A", "#9E8C9A", "#5E6A96", "#2E3E70", "#141E44"], amp: 0.6, speed: 0.5, foam: 0.9, glint: [540, [255, 230, 190]] });
  // Shiva on a rock out in the water, poison held, the world safe
  c.fillStyle = "#1C2036";
  c.beginPath(); c.ellipse(540, 1290, 120, 26, 0, 0, PI * 2); c.fill();
  drawShiva(c, { x: 540, y: 1286, scale: 0.42, t, pose: "abhaya", expr: "serene", throat: 1, shadow: false });
  glowDot(c, 540, 1286 - 556 * 0.42, 70, [110, 170, 255], 0.5 + 0.15 * Math.sin(t * 3));
  c.save(); c.globalCompositeOperation = "lighter"; motes(c, MOTES, t, 0.45, [255, 225, 170]); c.restore();
  c.restore();
  title(c, "नीलकंठ महादेव", 470, win(lt, TT, END, 0.9, 0.01), { size: 140, scaleIn: true });
  subtitle(c, "जिसने जग का विष पी लिया", 620, win(lt, TT + 0.8, END, 0.8, 0.01), 52, { plate: 0.6 });
}

const film = createFilm({
  duration: D,
  shots: [
    { start: 0, end: CUES.churn, draw: shotOcean, grade: GRADES.night },
    { start: CUES.churn, end: CUES.poison, draw: shotChurn, grade: GRADES.cosmic, enter: { kind: "dissolve", dur: 1.0 } },
    { start: CUES.poison, end: CUES.spread, draw: shotPoison, grade: POISON, enter: { kind: "flash", dur: 0.5 } },
    { start: CUES.spread, end: CUES.shiva, draw: shotSpread, grade: POISON, enter: { kind: "whip", dur: 0.5, dir: -1 } },
    { start: CUES.shiva, end: CUES.drink, draw: shotShiva, grade: GRADES.storm, enter: { kind: "dip", dur: 0.8 } },
    { start: CUES.drink, end: CUES.throat, draw: shotDrink, grade: GRADES.divine, enter: { kind: "dissolve", dur: 0.5 } },
    { start: CUES.throat, end: CUES.calm, draw: shotThroat, grade: GRADES.divine, enter: { kind: "dissolve", dur: 0.6 } },
    { start: CUES.calm, end: D, draw: shotDawn, grade: GRADES.golden, enter: { kind: "flash", dur: 0.8 } },
  ],
  post: { grain: 0.03, vignette: 0.55, fadeIn: 0.6, fadeOut: 1.6 },
  fonts: ['400 120px "Rozha One"', '400 50px "Tiro Devanagari Hindi"'],
  fontSample: "नीलकंठ",
});
film.mount();
