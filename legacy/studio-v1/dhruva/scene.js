/**
 * ध्रुव (Dhruva): a boy's devotion makes him the Pole Star. Sutradhar Studio Short.
 * Video-only: pictures, sparse Hindi title cards, and a score made in code (score.py).
 * Shared timings come from episode.yaml as CUES.
 */
import { CUES, META } from "./cues.js";
import { W, H, lerp, smooth, smoother, easeOut, easeIn, easeInOut, ramp, win, frac, mix, rgba, prng, shakeN, driftN } from "./engine/studio/core.js";
import { glowDot, vGrad, title, subtitle, makeStars, starfield, ridge, godRays, mist, motes, particles, rain } from "./engine/studio/vfx.js";
import { createFilm, GRADES, camera } from "./engine/studio/film.js";
import { acting, H as hand, PI } from "./engine/studio/rig.js";

// custom pose: the boy wipes his eyes with his right hand
const WIPE = { L: hand([-96, -330], 0.4, 0.15, 0.2, null, [-150, -430], -0.18), R: hand([40, -648], 0.35, 0.25, 0.4, PI + 0.25, [140, -540]), join: 0 };
import { drawChild } from "./engine/studio/characters/child.js";
import { chakra, shankh, lotus, mandorla, palace, tree, moon } from "./engine/studio/props.js";

const D = META.duration;
const R = prng(META.seed);
const STARS = makeStars(META.seed, 620);
const MOTES = particles(META.seed + 3, 90, (r) => ({ x: r() * W, y: r() * H, v: 14 + r() * 30, s: 1 + r() * 2.4, ph: r() * 6.28 }));
const RAIN = particles(META.seed + 4, 300, (r) => ({ x: r() * 1300 - 120, y: r() * H, v: 1500 + r() * 900, l: 30 + r() * 50 }));
const SNOW = particles(META.seed + 5, 220, (r) => ({ x: r() * W, y: r() * H, v: 60 + r() * 90, s: 2 + r() * 4, ph: r() * 6.28, sw: 20 + r() * 40 }));
const SPARK = particles(META.seed + 6, 160, (r) => ({ a: r() * 6.28, v: 200 + r() * 700, s: 2 + r() * 4, life: 0.8 + r() * 1.4 }));
const FIREFLY = particles(META.seed + 7, 40, (r) => ({ x: r() * W, y: 1100 + r() * 700, ph: r() * 6.28, f: 0.3 + r() * 0.5, s: 2 + r() * 2 }));

// sky rotation about the pole: every star circles (POLE_X, POLE_Y)
const POLE_X = 540, POLE_Y = 640;
function turningSky(c, t, rot, alpha, trail = 0) {
  c.save();
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const dx = s.x - POLE_X, dy = s.y - POLE_Y;
    const r0 = Math.hypot(dx, dy), a0 = Math.atan2(dy, dx);
    const a = a0 + rot;
    const x = POLE_X + Math.cos(a) * r0, y = POLE_Y + Math.sin(a) * r0;
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * s.tw + s.ph));
    if (trail > 0.01) {
      // star trail arc behind each star (long-exposure look)
      c.strokeStyle = `rgba(200,215,255,${(alpha * 0.32 * s.d).toFixed(3)})`;
      c.lineWidth = s.s * 0.9;
      c.beginPath(); c.arc(POLE_X, POLE_Y, r0, a - trail, a); c.stroke();
    }
    c.fillStyle = `rgba(255,246,228,${(alpha * tw).toFixed(3)})`;
    c.beginPath(); c.arc(x, y, s.s, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ S1 night
function shotNight(c, lt, t) {
  c.fillStyle = vGrad(c, 0, H, [[0, "#03040F"], [0.55, "#0B1030"], [1, "#1A1840"]]);
  c.fillRect(0, 0, W, H);
  c.save();
  camera(c, { zoom: lerp(1.0, 1.08, easeInOut(lt / CUES.palace)), y: lerp(900, 820, lt / CUES.palace), t });
  turningSky(c, t, lt * 0.03, 0.95, 0.05 + lt * 0.02);
  // the pole star waits, faint, at the centre of the turning sky
  glowDot(c, POLE_X, POLE_Y, 60, [200, 220, 255], 0.25 + 0.1 * Math.sin(t * 2));
  ridge(c, 11, 1560, 180, 0.004, "#0E1230", "rgba(150,170,255,0.2)");
  ridge(c, 12, 1700, 120, 0.007, "#080A1E", null);
  mist(c, 1560, 260, t, 0.14, [150, 170, 255]);
  c.restore();
  title(c, META.title.hi, 880, win(lt, 0.7, CUES.palace - 0.3, 0.9, 0.5), { size: 180, scaleIn: true });
  subtitle(c, "अटल तारे की कथा", 1030, win(lt, 1.4, CUES.palace - 0.3, 0.8, 0.5));
}

// ------------------------------------------------------------------ S2 palace at dusk
function shotPalace(c, lt, t) {
  const RES = CUES.resolve - CUES.palace, END = CUES.tapasya - CUES.palace;
  c.save();
  camera(c, { zoom: lerp(1.06, 1.16, easeInOut(lt / END)), y: lerp(1050, 1110, lt / END), x: 540 + driftN(t, 2) * 6, t });
  c.fillStyle = vGrad(c, -200, 1500, [[0, "#1C1640"], [0.45, "#5A2F5E"], [0.8, "#C2604A"], [1, "#E8955A"]]);
  c.fillRect(-200, -300, W + 400, H + 600);
  glowDot(c, 820, 1080, 320, [255, 170, 100], 0.45);
  turningSky(c, t, 0, 0.25 * (1 - lt / END) + 0.15);
  palace(c, 540, 1360, 1.05, "#2A1830", 0.9, t);
  // terrace floor
  c.fillStyle = vGrad(c, 1360, H, [[0, "#3A2236"], [1, "#160C18"]]);
  c.fillRect(-200, 1360, W + 400, H);
  c.strokeStyle = "rgba(255,180,120,0.12)"; c.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const y = 1380 + Math.pow(i / 8, 1.8) * 560; c.beginPath(); c.moveTo(-200, y); c.lineTo(W + 200, y); c.stroke(); }
  // the boy: sobbing, hand on chest, then wipes his tears and sets his jaw
  const sob = 1 - smooth(ramp(lt, RES - 0.6, RES + 0.4));
  drawChild(c, {
    x: 540, y: 1840, scale: 1.0, t,
    ...acting([[0, 0, "heart"], [RES - 0.7, RES + 0.1, WIPE], [RES + 0.9, RES + 1.6, "fists"]], lt),
    expr: "fear", expr2: "determined", exprK: smooth(ramp(lt, RES, RES + 1.2)),
    tears: sob, sob, gaze: lt < RES ? [0.2, 0.6] : [0, -0.3], headTilt: lerp(0.08, -0.04, smooth(ramp(lt, RES, RES + 1))),
  });
  motes(c, MOTES, t, 0.3, [255, 190, 120]);
  c.restore();
  subtitle(c, "पिता की गोद से उतार दिया गया", 360, win(lt, 0.6, RES - 0.2, 0.7, 0.5), 52);
  title(c, "पर मन अडिग", 360, win(lt, RES + 0.8, END - 0.1, 0.6, 0.4), { size: 120, scaleIn: true });
}

// ------------------------------------------------------------------ S3 penance through the seasons
function season(lt) {
  const s1 = CUES.snow - CUES.tapasya, s2 = CUES.sun - CUES.tapasya;
  return { rain: 1 - smooth(ramp(lt, s1 - 0.5, s1 + 0.3)), snow: win(lt, s1 - 0.3, s2 + 0.3, 0.6, 0.6), sun: smooth(ramp(lt, s2 - 0.3, s2 + 0.6)) };
}
function shotTapasya(c, lt, t) {
  const END = CUES.tremble - CUES.tapasya;
  const S = season(lt);
  const skyRain = [[0, "#1E2A3A"], [1, "#4A5A66"]], skySnow = [[0, "#7C8CA8"], [1, "#D6DDEA"]], skySun = [[0, "#3A7AC8"], [1, "#F4D28A"]];
  const blendStops = (k) => skyRain.map(([o, col], i) => {
    const a = parseInt(col.slice(1), 16), b = parseInt(skySnow[i][1].slice(1), 16), cc = parseInt(skySun[i][1].slice(1), 16);
    const ra = [(a >> 16) & 255, (a >> 8) & 255, a & 255], rb = [(b >> 16) & 255, (b >> 8) & 255, b & 255], rc = [(cc >> 16) & 255, (cc >> 8) & 255, cc & 255];
    return [o, rgba(mix(mix(ra, rb, S.snow + S.sun), rc, S.sun))];
  });
  c.save();
  camera(c, { zoom: lerp(1.0, 1.12, easeInOut(lt / END)), y: lerp(960, 1000, lt / END), t, shake: S.rain * 0.0 });
  c.fillStyle = vGrad(c, -200, 1400, blendStops());
  c.fillRect(-200, -300, W + 400, H + 600);
  // racing moon phases: time is passing (a month in about two seconds)
  moon(c, 860, 560, 46, frac(lt * 0.45), 0.85 * (1 - S.sun), [40, 50, 70]);
  // the sun takes over the sky in the last season
  if (S.sun > 0.01) { glowDot(c, 820, 380, 420, [255, 220, 140], 0.6 * S.sun); glowDot(c, 820, 380, 110, [255, 250, 220], 0.95 * S.sun); godRays(c, 820, 380, t, { alpha: 0.18 * S.sun, angle: Math.PI * 0.65, spread: 1.4 }); }
  ridge(c, 31, 1180, 260, 0.003, rgba(mix([40, 50, 64], [150, 160, 190], S.snow)), null, 0, S.snow * 0.9);
  ridge(c, 33, 1300, 160, 0.006, rgba(mix([26, 34, 40], [90, 110, 90], S.sun)), null, 0, S.snow * 0.7);
  tree(c, 170, 1600, 1.0, t, rgba(mix([16, 26, 20], [30, 50, 30], S.sun)), S.snow > 0.2 ? `rgba(240,245,255,${(0.75 * S.snow).toFixed(3)})` : null, 9);
  // ground: wet mud, then snow, then dry grass
  c.fillStyle = vGrad(c, 1450, H, [[0, rgba(mix(mix([40, 46, 42], [220, 228, 240], S.snow), [150, 130, 70], S.sun))], [1, rgba(mix(mix([18, 20, 18], [170, 180, 200], S.snow), [90, 70, 40], S.sun))]]);
  c.fillRect(-200, 1450, W + 400, H);
  // the rock he stands on
  c.fillStyle = rgba(mix(mix([50, 50, 56], [200, 205, 220], S.snow * 0.8), [120, 100, 80], S.sun));
  c.beginPath(); c.moveTo(380, 1700); c.quadraticCurveTo(400, 1640, 470, 1630); c.lineTo(620, 1628); c.quadraticCurveTo(690, 1640, 710, 1700); c.closePath(); c.fill();
  // aura grows as the penance deepens
  const aura = smooth(ramp(lt, 1, END));
  glowDot(c, 545, 1400, 380, [255, 220, 150], 0.12 + 0.3 * aura);
  drawChild(c, {
    x: 545, y: 1640, scale: 0.85, t,
    ...acting([[0, 0, "namaskar"], [0.8, 2.0, "urdhva"]], lt),
    oneLeg: smooth(ramp(lt, 0.4, 1.6)),
    expr: "meditate", expr2: "resolve", exprK: S.snow * 0.6 + S.sun * 0.4,
    headTilt: -0.03,
  });
  // weather
  rain(c, RAIN, t, 0.45 * S.rain, 0.12);
  if (S.snow > 0.01) {
    for (const p of SNOW) {
      const y = ((p.y + t * p.v) % (H + 40)) - 20, x = p.x + Math.sin(t * 0.8 + p.ph) * p.sw;
      c.fillStyle = `rgba(255,255,255,${(0.85 * S.snow).toFixed(3)})`;
      c.beginPath(); c.arc(x, y, p.s, 0, Math.PI * 2); c.fill();
    }
  }
  if (S.sun > 0.01) {
    // heat shimmer: faint rising bands
    for (let i = 0; i < 6; i++) { const y = 1500 - ((t * 60 + i * 90) % 540); glowDot(c, 300 + i * 90, y, 160, [255, 230, 170], 0.05 * S.sun); }
  }
  mist(c, 1500, 200, t, 0.2 * S.rain + 0.15 * S.snow, [200, 210, 225]);
  c.restore();
  subtitle(c, "ॐ नमो भगवते वासुदेवाय", 340, win(lt, 0.8, END - 0.2, 0.9, 0.6), 54, { color: "#FFF4D2", plate: 1 });
  title(c, "तपस्या", 470, win(lt, 1.6, 6.0, 0.8, 0.6), { size: 110, plate: 0.8 });
}

// ------------------------------------------------------------------ S4 the worlds tremble
function shotTremble(c, lt, t) {
  const END = CUES.darshan - CUES.tremble;
  const build = smooth(ramp(lt, 0, END));
  const shake = 4 + 22 * easeIn(build);
  c.save();
  camera(c, { zoom: lerp(1.0, 0.86, easeOut(lt / END)), y: lerp(1000, 900, lt / END), t, shake, seed: 4 });
  c.fillStyle = vGrad(c, -300, H, [[0, "#05051A"], [0.6, "#16123A"], [1, "#3A2450"]]);
  c.fillRect(-400, -400, W + 800, H + 800);
  turningSky(c, t, lt * (0.05 + build * 0.6), 0.9, 0.1 + build * 1.4);
  // the pillar of light rising from the boy into the sky
  const pill = smooth(ramp(lt, 0.0, 1.4));
  c.save(); c.globalCompositeOperation = "lighter";
  for (const [w, a] of [[220, 0.08], [110, 0.14], [40, 0.35], [12, 0.7]]) {
    const g = c.createLinearGradient(0, 1500, 0, -300);
    g.addColorStop(0, `rgba(255,230,170,${(a * pill).toFixed(3)})`); g.addColorStop(1, "rgba(160,190,255,0)");
    c.fillStyle = g; c.fillRect(540 - w / 2 * (1 + 0.1 * Math.sin(t * 6)), -400, w * (1 + 0.1 * Math.sin(t * 6)), 1900);
  }
  c.restore();
  // shockwave rings pulsing outward as the tapas grows
  for (let i = 0; i < 5; i++) {
    const k = frac(lt * (0.35 + build * 0.5) + i / 5);
    c.strokeStyle = `rgba(255,220,160,${(0.35 * (1 - k) * pill).toFixed(3)})`;
    c.lineWidth = 3 + 6 * (1 - k);
    c.beginPath(); c.ellipse(540, 1480, 60 + k * 900, (60 + k * 900) * 0.3, 0, 0, Math.PI * 2); c.stroke();
  }
  ridge(c, 41, 1560, 220, 0.004, "#120E28", "rgba(255,210,160,0.25)");
  c.fillStyle = "#0A0818"; c.fillRect(-400, 1560, W + 800, H);
  c.fillStyle = "#1A1430";
  c.beginPath(); c.moveTo(440, 1560); c.quadraticCurveTo(470, 1500, 520, 1494); c.lineTo(560, 1494); c.quadraticCurveTo(610, 1500, 640, 1560); c.closePath(); c.fill();
  glowDot(c, 540, 1420, 160, [255, 230, 170], 0.5 + 0.3 * build);
  drawChild(c, { x: 540, y: 1500, scale: 0.5, t, pose: "urdhva", oneLeg: 1, expr: "resolve", shadow: false });
  // falling sparks: the heavens shed light
  c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 60; i++) { const r = prng(700 + i); const x = r() * W, sp = 200 + r() * 400; const y = ((r() * H + lt * sp) % H); glowDot(c, x, y, 3 + r() * 4, [255, 220, 160], 0.5 * build * (0.5 + 0.5 * Math.sin(t * 4 + i))); }
  c.restore();
  c.restore();
  // the hit at the end: light gathers into the centre
  const gather = easeIn(ramp(lt, END - 1.2, END));
  glowDot(c, 540, 960, 900 * gather + 10, [255, 240, 210], 0.8 * gather);
  title(c, "तीनों लोक काँप उठे", 360, win(lt, 0.8, END - 1.0, 0.7, 0.5), { size: 96, plate: 0.6 });
}

// ------------------------------------------------------------------ S5 darshan
function shotDarshan(c, lt, t) {
  const TOUCH = CUES.touch - CUES.darshan, END = CUES.star - CUES.darshan;
  const appear = smooth(ramp(lt, 0, 1.6));
  c.save();
  camera(c, { zoom: lerp(1.12, 1.0, easeOut(lt / 3)) + 0.05 * smooth(ramp(lt, TOUCH, END)), y: 1000, t, shake: 10 * Math.exp(-lt * 3) });
  c.fillStyle = vGrad(c, -300, H, [[0, "#0A1240"], [0.5, "#2A3A8A"], [1, "#6A5A9A"]]);
  c.fillRect(-400, -400, W + 800, H + 800);
  starfield(c, STARS, t, 0.5, 0, 0, 3);
  // Vishnu, shown as light: mandorla, crown of light, chakra and conch
  const VX = 540, VY = 820;
  mandorla(c, VX, VY, 470 * appear, 640 * appear, t, appear, [255, 236, 190], [90, 140, 255]);
  // kirita (crown) silhouette of light at the top of the mandorla
  c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.7 * appear;
  c.fillStyle = vGrad(c, VY - 520, VY - 330, [[0, "rgba(255,240,200,0.9)"], [1, "rgba(255,200,120,0)"]]);
  c.beginPath(); c.moveTo(VX - 80, VY - 330); c.lineTo(VX - 64, VY - 440); c.lineTo(VX - 30, VY - 470); c.lineTo(VX, VY - 540); c.lineTo(VX + 30, VY - 470); c.lineTo(VX + 64, VY - 440); c.lineTo(VX + 80, VY - 330); c.closePath(); c.fill();
  c.restore();
  // four arms of light fanning (suggested, not drawn as a figure)
  c.save(); c.globalCompositeOperation = "lighter";
  for (const [ang, len] of [[-2.4, 360], [-0.74, 360], [-2.0, 300], [-1.14, 300]]) {
    const g = c.createLinearGradient(VX, VY - 160, VX + Math.cos(ang) * len, VY - 160 + Math.sin(ang) * len);
    g.addColorStop(0, `rgba(170,200,255,${(0.16 * appear).toFixed(3)})`); g.addColorStop(1, "rgba(170,200,255,0)");
    c.strokeStyle = g; c.lineWidth = 46; c.lineCap = "round";
    c.beginPath(); c.moveTo(VX, VY - 140); c.lineTo(VX + Math.cos(ang) * len, VY - 140 + Math.sin(ang) * len); c.stroke();
  }
  c.restore();
  chakra(c, VX + 280, VY - 300, 78, t * 3.2, appear, t);
  lotus(c, VX - 280, VY - 280, 0.55, appear, t, [255, 160, 200], appear);
  // the conch: held top-left, then drifts down to touch the boy's cheek
  const BX = 540, BY = 1760, BS = 0.95;
  const cheek = [BX - 42 * BS * 1.32 * 0.86, BY - (150 + (628 - 150) * 0.86) * BS];
  const k = easeInOut(ramp(lt, TOUCH - 2.2, TOUCH));
  const sx = lerp(VX - 280, cheek[0] - 60, k), sy = lerp(VY - 120, cheek[1] - 10, k) - Math.sin(Math.PI * k) * 120;
  shankh(c, sx, sy, lerp(0.75, 0.5, k), lerp(-0.4, 0.3, k), appear, 0.7);
  // the boy opens his eyes in wonder, bows, then opens his hands in joy after the touch
  drawChild(c, {
    x: BX, y: BY, scale: BS, t,
    ...acting([[0, 0, "urdhva"], [1.4, 2.4, "namaskar"], [TOUCH + 0.4, TOUCH + 1.4, "open"]], lt),
    oneLeg: 1 - smooth(ramp(lt, 1.0, 2.2)),
    expr: lt < TOUCH ? "meditate" : "awe", expr2: lt < TOUCH ? "awe" : "joy",
    exprK: lt < TOUCH ? smooth(ramp(lt, 0.8, 1.8)) : smooth(ramp(lt, TOUCH + 0.3, TOUCH + 1.3)),
    gaze: lt < TOUCH ? [0, -1] : [0, -0.4], headTilt: lt > TOUCH - 0.6 && lt < TOUCH + 0.6 ? 0.06 : 0,
  });
  // the touch: a golden burst on his cheek, sparks, a wave of light
  if (lt > TOUCH) {
    const q = lt - TOUCH;
    glowDot(c, cheek[0], cheek[1], 260 * easeOut(q / 0.6), [255, 230, 160], 0.9 * Math.exp(-q * 1.6));
    c.save(); c.globalCompositeOperation = "lighter";
    for (const p of SPARK) { if (q > p.life) continue; glowDot(c, cheek[0] + Math.cos(p.a) * p.v * q, cheek[1] + Math.sin(p.a) * p.v * q * 0.8 + 200 * q * q, p.s * 3, [255, 225, 150], 0.8 * (1 - q / p.life)); }
    c.restore();
    for (let i = 0; i < 2; i++) { const kk = q - i * 0.15; if (kk > 0 && kk < 1.6) { c.strokeStyle = `rgba(255,236,190,${(0.6 * (1 - kk / 1.6)).toFixed(3)})`; c.lineWidth = 8 * (1 - kk / 1.6) + 1; c.beginPath(); c.arc(cheek[0], cheek[1], 40 + kk * 700, 0, Math.PI * 2); c.stroke(); } }
  }
  motes(c, MOTES, t, 0.55 * appear, [255, 225, 160]);
  c.restore();
  title(c, "श्री हरि के दर्शन", 310, win(lt, 2.4, TOUCH - 0.3, 0.8, 0.5), { size: 108, plate: 0.9 });
  title(c, "शंख का स्पर्श", 300, win(lt, TOUCH + 1.2, END - 0.2, 0.8, 0.5), { size: 96, plate: 0.9 });
}

// ------------------------------------------------------------------ S6 the Pole Star
function shotStar(c, lt, t) {
  const POLE = CUES.pole - CUES.star, END = D - CUES.star;
  const rise = easeInOut(ramp(lt, 0.6, POLE));
  c.save();
  camera(c, { zoom: lerp(1.0, 1.06, lt / END), y: 960, t });
  c.fillStyle = vGrad(c, 0, H, [[0, "#02030D"], [0.6, "#0A0E2A"], [1, "#1E1A3E"]]);
  c.fillRect(-200, -200, W + 400, H + 400);
  // after the boy becomes the star, the sky turns around him with growing trails
  const turn = smooth(ramp(lt, POLE - 0.5, END));
  turningSky(c, t, lt * 0.02 + turn * (lt - POLE + 0.5) * 0.18, 0.95, 0.02 + turn * 1.1);
  ridge(c, 51, 1640, 200, 0.004, "#0A0C22", "rgba(150,170,255,0.2)");
  ridge(c, 52, 1760, 120, 0.007, "#05061A", null);
  tree(c, 880, 1780, 0.55, t, "#04050F", null, 12);
  // the rising light: from the hilltop to the pole
  const sx = lerp(540, POLE_X, rise), sy = lerp(1600, POLE_Y, rise);
  if (lt < POLE + 0.2) {
    // a comet-like trail behind the rising light
    for (let i = 0; i < 24; i++) {
      const kk = Math.max(0, rise - i * 0.012);
      glowDot(c, lerp(540, POLE_X, kk) + Math.sin(kk * 9) * 20 * (1 - kk), lerp(1600, POLE_Y, kk), 26 - i * 0.8, [255, 230, 170], 0.5 * (1 - i / 24));
    }
    // he is still a boy for a moment as he lifts off
    const fig = 1 - smooth(ramp(lt, 0.6, 2.0));
    if (fig > 0.01) { c.save(); c.globalAlpha = fig; drawChild(c, { x: 540, y: 1660 - rise * 900, scale: 0.42 * (1 - rise * 0.6), t, pose: "open", expr: "joy", shadow: false }); c.restore(); }
  }
  const lock = lt > POLE ? Math.exp(-(lt - POLE) * 1.5) : 0;
  const starR = lerp(10, 22, smooth(ramp(lt, POLE - 0.5, POLE + 0.5)));
  glowDot(c, sx, sy, 160 + 600 * lock, [255, 240, 210], 0.55 + 0.4 * lock);
  glowDot(c, sx, sy, 60, [255, 255, 255], 0.95);
  // four-point star flare
  c.save(); c.globalCompositeOperation = "lighter";
  for (const [ang, L] of [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, 0.45], [-Math.PI / 4, 0.45]]) {
    const len = (120 + 260 * lock) * L * (1 + 0.08 * Math.sin(t * 3));
    c.save(); c.translate(sx, sy); c.rotate(ang);
    const g = c.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, "rgba(255,240,210,0)"); g.addColorStop(0.5, "rgba(255,250,235,0.9)"); g.addColorStop(1, "rgba(255,240,210,0)");
    c.fillStyle = g; c.fillRect(-len, -2.5, len * 2, 5);
    c.restore();
  }
  c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(sx, sy, starR * 0.45, 0, Math.PI * 2); c.fill();
  c.restore();
  // fireflies on the hill below
  c.save(); c.globalCompositeOperation = "lighter";
  for (const f of FIREFLY) glowDot(c, f.x + Math.sin(t * f.f + f.ph) * 30, f.y + 300 + Math.cos(t * f.f * 1.3 + f.ph) * 20, f.s * 5, [220, 255, 150], 0.4 * (0.5 + 0.5 * Math.sin(t * 2 + f.ph)));
  c.restore();
  c.restore();
  title(c, "ध्रुव तारा", 1060, win(lt, POLE + 0.6, END, 0.9, 0.01), { size: 150, scaleIn: true });
  subtitle(c, "जो कभी नहीं डिगता", 1210, win(lt, POLE + 1.3, END, 0.8, 0.01));
}

const film = createFilm({
  duration: D,
  shots: [
    { start: 0, end: CUES.palace, draw: shotNight, grade: GRADES.night },
    { start: CUES.palace, end: CUES.tapasya, draw: shotPalace, grade: GRADES.dusk, enter: { kind: "dissolve", dur: 1.0 } },
    { start: CUES.tapasya, end: CUES.tremble, draw: shotTapasya, grade: GRADES.mountain, enter: { kind: "dip", dur: 0.8 } },
    { start: CUES.tremble, end: CUES.darshan, draw: shotTremble, grade: GRADES.cosmic, enter: { kind: "whip", dur: 0.5, dir: -1 } },
    { start: CUES.darshan, end: CUES.star, draw: shotDarshan, grade: GRADES.divine, enter: { kind: "flash", dur: 0.5 } },
    { start: CUES.star, end: D, draw: shotStar, grade: GRADES.night, enter: { kind: "dissolve", dur: 1.2 } },
  ],
  post: { grain: 0.03, vignette: 0.55, fadeIn: 0.6, fadeOut: 1.6 },
  fonts: ['400 120px "Rozha One"', '400 50px "Tiro Devanagari Hindi"'],
  fontSample: "ध्रुव",
});
film.mount();
