// काकुद्मी: a king spends a few moments in Brahma's court; ages pass on Earth.
// Seven beats on shared CUES. Every frame is a pure function of time (seeded noise only).
//
// S1 the king at his palace by lamplight, title      S5 time-lapse on Earth: sun and moon race, cities rise and fall
// S2 the journey up through clouds and stars          S6 he returns to ruins in a forest he doesn't know
// S3 Brahmaloka: lotus light, the gandharvas' song    S7 under the turning stars he understands, closing title
// S4 Brahma's light speaks; his face changes
import { CUES, META } from "./cues.js";
import { W, H, lerp, smooth, easeOut, easeIn, easeInOut, ramp, win, frac, mix, rgba, prng } from "./engine/studio/core.js";
import { glowDot, vGrad, title, subtitle, makeStars, starfield, ridge, godRays, mist, motes, particles } from "./engine/studio/vfx.js";
import { createFilm, GRADES, camera } from "./engine/studio/film.js";
import { PI } from "./engine/studio/rig.js";
import { acting } from "./engine/studio/rig.js";
import { drawKing } from "./engine/studio/characters/king.js";
import { chakra, lotus, mandorla, palace, tree, moon, clouds, diya } from "./engine/studio/props.js";

const D = META.duration;
const STARS = makeStars(META.seed, 620);
const MOTES = particles(META.seed + 3, 100, (r) => ({ x: r() * W, y: r() * H, v: 14 + r() * 30, s: 1 + r() * 2.4, ph: r() * 6.28 }));
const WARP = particles(META.seed + 4, 220, (r) => ({ x: r() * W, y: r() * H, v: 0.6 + r() * 1.4, l: 40 + r() * 160, w: 1 + r() * 2.5 }));
const NOTES = particles(META.seed + 5, 26, (r) => ({ x: 120 + r() * 840, b: r() * 7, v: 60 + r() * 50, ph: r() * 6.28, s: 0.7 + r() * 0.6 }));
const PETALS = particles(META.seed + 6, 60, (r) => ({ x: r() * W, y: r() * H, v: 30 + r() * 40, sw: 30 + r() * 50, ph: r() * 6.28, s: 6 + r() * 6 }));
const VINES = particles(META.seed + 7, 18, (r) => ({ x: 160 + r() * 760, h: 120 + r() * 260, ph: r() * 6.28 }));

// a small musical note glyph (the gandharvas' song)
function note(c, x, y, s, a) {
  if (a <= 0.01) return;
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = `rgba(255,236,190,${a.toFixed(3)})`; c.strokeStyle = c.fillStyle; c.lineWidth = 3;
  c.beginPath(); c.ellipse(0, 0, 11, 8, -0.4, 0, PI * 2); c.fill();
  c.beginPath(); c.moveTo(10, -3); c.lineTo(10, -42); c.quadraticCurveTo(22, -34, 26, -22); c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- S1 the king at his palace
function shotCourt(c, lt, t) {
  const END = CUES.journey;
  c.fillStyle = vGrad(c, 0, H, [[0, "#0A0A26"], [0.5, "#2A1E4A"], [0.72, "#6A3A4A"], [1, "#180E1C"]]);
  c.fillRect(0, 0, W, H);
  c.save();
  camera(c, { zoom: lerp(1.0, 1.07, easeInOut(lt / END)), y: lerp(980, 940, lt / END), t });
  starfield(c, STARS, t, 0.8);
  moon(c, 820, 360, 52, 0.6, 0.9, [30, 24, 70]);
  palace(c, 540, 1360, 1.15, "#1E1430", 1, t);
  // terrace with lamps
  c.fillStyle = "#2A1C2A"; c.fillRect(0, 1360, W, H - 1360);
  c.fillStyle = "#3A2838"; c.fillRect(0, 1360, W, 16);
  for (const x of [120, 300, 780, 960]) diya(c, x, 1370, 1.1, t + x, 1);
  drawKing(c, { x: 540, y: 1760, scale: 0.78, t, ...acting([[0, 0, "rest"], [2.6, 3.4, "open"]], lt), expr: "serene", expr2: "awe", exprK: smooth(ramp(lt, 3.0, 4.0)), gaze: lt > 2.8 ? [0, -1] : [0, 0], crownGlow: 0.4 + 0.6 * smooth(ramp(lt, 3.2, 5.0)) });
  // a golden beam starts to fall on him
  godRays(c, 540, -100, t, { color: [255, 220, 160], alpha: 0.2 * smooth(ramp(lt, 3.2, 5.2)), count: 7, spread: 0.35, length: 2200 });
  c.restore();
  title(c, "काकुद्मी", 640, win(lt, 0.5, END - 0.8, 1.0, 0.6), { size: 160, scaleIn: true });
  subtitle(c, "समय की एक अनोखी कथा", 790, win(lt, 1.3, END - 0.8, 0.8, 0.6), 52, { plate: 0.6 });
}

// ---------------------------------------------------------------- S2 the journey up
function shotJourney(c, lt, t) {
  const END = CUES.brahmaloka - CUES.journey;
  const k = lt / END;
  const space = smooth(ramp(lt, 1.6, 3.6));
  c.fillStyle = vGrad(c, 0, H, [[0, rgba(mix([60, 80, 150], [6, 6, 24], space))], [0.6, rgba(mix([150, 140, 200], [24, 18, 60], space))], [1, rgba(mix([90, 80, 130], [10, 8, 30], space))]]);
  c.fillRect(0, 0, W, H);
  starfield(c, STARS, t, space);
  // clouds rush down past him, then stars streak like rain upward travel
  if (space < 0.99) {
    c.save(); c.globalAlpha = 1 - space;
    for (let i = 0; i < 4; i++) clouds(c, frac(lt * 0.35 + i * 0.25) * 2600 - 400, t, { color: [240, 236, 255], alpha: 0.55, count: 5, speed: 0, seed: 20 + i, spread: 160 });
    c.restore();
  }
  c.save(); c.globalCompositeOperation = "lighter";
  const warp = smooth(ramp(lt, 2.0, 3.4)) * (1 - smooth(ramp(lt, END - 0.8, END)));
  for (const s of WARP) {
    const y = frac(s.y / H + lt * s.v * 0.9) * (H + 300) - 150;
    c.strokeStyle = `rgba(220,225,255,${(0.6 * warp).toFixed(3)})`; c.lineWidth = s.w;
    c.beginPath(); c.moveTo(s.x, y); c.lineTo(s.x, y - s.l * (0.3 + 2 * warp)); c.stroke();
  }
  c.restore();
  godRays(c, 540, -200, t, { color: [255, 225, 170], alpha: 0.22, count: 9, spread: 0.4, length: 2400 });
  glowDot(c, 540, 1000, 300, [255, 220, 160], 0.35);
  drawKing(c, { x: 540, y: 1300 + Math.sin(t * 1.3) * 12, scale: 0.6, t, pose: "namaskar", expr: "awe", expr2: "serene", exprK: smooth(ramp(lt, 2.5, 4)), wind: 1.4, shadow: false, crownGlow: 1 });
  subtitle(c, "राजा ब्रह्मलोक चले", 320, win(lt, 0.6, END - 0.4, 0.7, 0.4), 56, { plate: 0.7 });
}

// ---------------------------------------------------------------- S3 Brahmaloka
const BX = 540, BY = 760;
function shotBrahmaloka(c, lt, t) {
  const END = CUES.moment - CUES.brahmaloka;
  c.fillStyle = vGrad(c, 0, H, [[0, "#2A1450"], [0.35, "#7A3E86"], [0.6, "#E89A8A"], [0.75, "#F6C88C"], [1, "#6A3C5C"]]);
  c.fillRect(0, 0, W, H);
  c.save();
  camera(c, { zoom: lerp(1.08, 1.0, easeOut(lt / END)), y: lerp(1000, 960, easeOut(lt / END)), t });
  starfield(c, STARS, t, 0.35);
  // Brahma as golden light on a vast lotus, with four faint faces of light
  godRays(c, BX, BY, t, { color: [255, 220, 160], alpha: 0.2, count: 16, spread: PI * 2, angle: 0, length: 1400 });
  mandorla(c, BX, BY, 230, 330, t, 1, [255, 244, 210], [255, 170, 110]);
  for (let i = 0; i < 4; i++) glowDot(c, BX + (i - 1.5) * 80, BY - 230 - Math.abs(i - 1.5) * -12, 46, [255, 248, 220], 0.45);
  lotus(c, BX, BY + 330, 1.5, 1, t, [255, 170, 200], 1);
  clouds(c, 1180, t, { color: [255, 230, 220], alpha: 0.5, count: 8, speed: 6, spread: 120 });
  // the lotus floor where the king waits
  c.fillStyle = "rgba(255,210,190,0.35)";
  c.beginPath(); c.ellipse(540, 1640, 560, 120, 0, 0, PI * 2); c.fill();
  for (const [x, y, s] of [[160, 1560, 0.5], [920, 1580, 0.55], [300, 1720, 0.4], [800, 1740, 0.45]]) lotus(c, x, y, s, 0.9, t + x, [255, 160, 190], 0.9);
  drawKing(c, { x: 540, y: 1700, scale: 0.55, t, ...acting([[0, 0, "namaskar"], [3.6, 4.2, "heart"], [5.4, 6.0, "namaskar"]], lt), expr: "serene", expr2: "joy", exprK: win(lt, 2.0, 5.5, 1.0, 1.0), gaze: [0, -1], crownGlow: 0.6 });
  // the gandharvas' song: notes and petals drifting up
  c.save(); c.globalCompositeOperation = "lighter";
  for (const n of NOTES) {
    const age = frac((lt + n.b) / 7) * 7;
    note(c, n.x + Math.sin(t * 1.2 + n.ph) * 40, 1500 - age * n.v * 1.6, n.s, 0.7 * Math.sin(Math.min(PI, age / 7 * PI)));
  }
  c.restore();
  c.save();
  for (const p of PETALS) {
    const y = frac(p.y / H - lt * p.v / H * 1.4) * H, x = p.x + Math.sin(t * 0.8 + p.ph) * p.sw;
    c.fillStyle = "rgba(255,190,210,0.7)";
    c.beginPath(); c.ellipse(x, y, p.s, p.s * 0.5, t + p.ph, 0, PI * 2); c.fill();
  }
  c.restore();
  c.restore();
  title(c, "ब्रह्मलोक", 300, win(lt, 0.4, 3.4, 0.8, 0.5), { size: 130, plate: 0.6 });
  subtitle(c, "गंधर्वों का गान, बस कुछ पल", 300, win(lt, 3.8, END - 0.2, 0.7, 0.4), 54, { plate: 0.8 });
}

// ---------------------------------------------------------------- S4 Brahma's light speaks
function shotMoment(c, lt, t) {
  const END = CUES.ages - CUES.moment;
  c.fillStyle = vGrad(c, 0, H, [[0, "#3A1C5A"], [0.5, "#B86A80"], [1, "#4A2A4A"]]);
  c.fillRect(0, 0, W, H);
  const pulse = win(lt, 0.3, END, 0.8, 0.01);
  godRays(c, 540, 300, t, { color: [255, 230, 180], alpha: 0.25 * pulse, count: 14, spread: PI * 2, angle: 0, length: 1600 });
  glowDot(c, 540, 300, 700, [255, 230, 180], 0.5 * pulse);
  // light rings radiate as Brahma speaks
  c.save(); c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 3; i++) {
    const pk = frac((lt - i * 0.7) / 2.1);
    if (lt < i * 0.7) continue;
    c.strokeStyle = `rgba(255,236,200,${(0.45 * (1 - pk)).toFixed(3)})`; c.lineWidth = 6 * (1 - pk) + 1;
    c.beginPath(); c.arc(540, 300, 60 + pk * 1100, 0, PI * 2); c.stroke();
  }
  c.restore();
  c.save();
  camera(c, { zoom: lerp(1.0, 1.08, easeIn(lt / END)), y: 960, t });
  drawKing(c, { x: 540, y: 2350, scale: 1.75, t, ...acting([[0, 0, "namaskar"], [1.2, 1.8, "startle"]], lt), expr: "serene", expr2: "fear", exprK: smooth(ramp(lt, 1.0, 1.8)), gaze: [0, -1], headTilt: 0.02, crownGlow: 0.8, shadow: false });
  c.restore();
  title(c, "यहाँ एक पल…", 330, win(lt, 0.4, END - 0.1, 0.6, 0.3), { size: 120, plate: 0.8 });
}

// ---------------------------------------------------------------- S5 time-lapse on Earth
const HZ = 1300;
function shotAges(c, lt, t) {
  const END = CUES.ret - CUES.ages;
  const sp = easeIn(Math.min(1, lt / 3)) * 2.2 + 0.4;       // days per second, accelerating
  const days = lt * sp * 1.6;
  const ph = frac(days);
  const day = Math.max(0, Math.sin(ph * PI * 2 - PI / 2) * 0.5 + 0.5);
  // the sky blurs between day and night as time speeds up
  const blur = smooth(ramp(lt, 1.5, 3.5));
  const dk = lerp(day, 0.5, blur);
  c.fillStyle = vGrad(c, 0, H, [[0, rgba(mix([8, 10, 36], [80, 130, 210], dk))], [0.6, rgba(mix([30, 26, 70], [240, 190, 150], dk))], [1, "#141018"]]);
  c.fillRect(0, 0, W, H);
  starfield(c, STARS, t, (1 - dk) * 0.8);
  // sun and moon arcs, becoming streaks of light
  c.save(); c.globalCompositeOperation = "lighter";
  for (const [off, col, r] of [[0, [255, 230, 170], 60], [0.5, [210, 220, 255], 40]]) {
    const a = PI - frac(days + off - 0.25) * PI * 2;   // rises in the east (left), sets in the west
    if (blur < 0.9 && Math.sin(a) > -0.05) glowDot(c, 540 - Math.cos(a) * 520, HZ - Math.sin(a) * 760, r * 3, col, 0.7 * (1 - blur));
    if (blur > 0.05) {
      c.strokeStyle = rgba(col, 0.3 * blur); c.lineWidth = r * 0.7;
      c.beginPath(); c.ellipse(540, HZ, 520, 760, 0, PI, PI * 2); c.stroke();
    }
  }
  c.restore();
  // the great wheel of time turning in the sky
  chakra(c, 540, 560, lerp(160, 260, smooth(ramp(lt, 0, 3))), t * (0.4 + sp), 0.55, t);
  // a city rises and falls three times; the forest wins in the end
  ridge(c, 77, HZ - 40, 160, 0.003, "#2A2440", null);
  for (let era = 0; era < 3; era++) {
    const e0 = 0.6 + era * 1.9;
    const rise = smooth(ramp(lt, e0, e0 + 0.7)), fall = smooth(ramp(lt, e0 + 1.2, e0 + 1.9));
    const k = rise * (1 - fall);
    if (k < 0.01) continue;
    c.save(); c.translate(540 + (era - 1) * 160, HZ + 40); c.scale(1, k); c.translate(-540 - (era - 1) * 160, -HZ - 40);
    palace(c, 540 + (era - 1) * 160, HZ + 40, 0.75 + era * 0.12, ["#3A2A44", "#2E2A3E", "#3E3040"][era], 1 - dk, t);
    c.restore();
  }
  const forest = smooth(ramp(lt, 5.2, 7.2));
  for (const [x, s, sd] of [[140, 0.5, 3], [420, 0.42, 7], [700, 0.48, 11], [960, 0.52, 15]]) tree(c, x, HZ + 60, s * (0.2 + 0.8 * forest), t, "#16201A", null, sd);
  c.fillStyle = "#120E16"; c.fillRect(0, HZ + 50, W, H - HZ);
  // the counter of ages
  const yug = Math.min(27, Math.floor(1 + 26 * easeIn(Math.min(1, lt / (END - 1.2)))));
  const dev = String(yug).replace(/[0-9]/g, (d) => "०१२३४५६७८९"[d]);
  title(c, `${dev} चतुर्युग`, 1560, win(lt, 0.8, END - 0.1, 0.4, 0.3), { size: 110, plate: 0.8 });
  subtitle(c, "धरती पर युग बीत गए", 1720, win(lt, 1.6, END - 0.1, 0.6, 0.3), 54, { plate: 0.8 });
}

// ---------------------------------------------------------------- S6 the return
function shotReturn(c, lt, t) {
  const END = CUES.realize - CUES.ret;
  c.fillStyle = vGrad(c, 0, H, [[0, "#5A6A8A"], [0.55, "#C8B6A0"], [1, "#2A2A28"]]);
  c.fillRect(0, 0, W, H);
  c.save();
  camera(c, { zoom: lerp(1.12, 1.0, easeOut(lt / END)), y: lerp(1040, 960, easeOut(lt / END)), t });
  glowDot(c, 760, 760, 260, [255, 230, 190], 0.4);
  ridge(c, 91, 1250, 220, 0.003, "#5A6070", null);
  // the ruins of his palace, grown over
  c.fillStyle = "#3A3238";
  for (const [x, w, h, tilt] of [[200, 90, 520, -0.04], [360, 80, 300, 0.02], [720, 90, 440, 0.05], [890, 80, 240, -0.03]]) {
    c.save(); c.translate(x, 1500); c.rotate(tilt);
    c.fillRect(-w / 2, -h, w, h); c.fillRect(-w / 2 - 12, -h - 18, w + 24, 18);
    c.restore();
  }
  // a broken dome
  c.beginPath(); c.arc(540, 1200, 210, PI, PI * 1.62); c.lineTo(540, 1200); c.closePath(); c.fill();
  c.fillRect(330, 1200, 120, 300); c.fillRect(630, 1240, 110, 260);
  c.strokeStyle = "#2E4A2C"; c.lineWidth = 5; c.lineCap = "round";
  for (const v of VINES) {
    c.beginPath(); c.moveTo(v.x, 1500);
    for (let k = 0; k <= 6; k++) c.lineTo(v.x + Math.sin(k * 1.3 + v.ph) * 14, 1500 - (v.h * k) / 6);
    c.stroke();
  }
  tree(c, 60, 1560, 0.36, t, "#24341E", null, 21);
  tree(c, 1030, 1570, 0.4, t, "#24341E", null, 25);
  c.fillStyle = "#33402A"; c.fillRect(0, 1500, W, H - 1500);
  mist(c, 1460, 140, t, 0.2, [230, 230, 220]);
  // he lands in a column of fading light
  const land = smooth(ramp(lt, 0, 1.0));
  glowDot(c, 540, 1500, 320, [255, 225, 170], 0.5 * (1 - smooth(ramp(lt, 1.0, 3.0))));
  drawKing(c, { x: 540, y: lerp(1500, 1760, land), scale: 0.72, t, ...acting([[0, 0, "namaskar"], [1.3, 1.9, "startle"], [3.4, 4.2, "awe"]], lt), expr: "serene", expr2: "fear", exprK: smooth(ramp(lt, 1.2, 2.0)), gaze: lt > 1.5 ? [Math.sin(lt * 1.2) * 0.8, 0] : [0, 0], turn: lt > 1.5 ? Math.sin(lt * 1.2) * 0.4 : 0, crownGlow: 0.3 * (1 - land) });
  c.restore();
  subtitle(c, "न राज्य रहा, न कोई अपना", 330, win(lt, 1.8, END - 0.2, 0.7, 0.4), 56, { plate: 0.8 });
}

// ---------------------------------------------------------------- S7 he understands
function shotRealize(c, lt, t) {
  const END = D - CUES.realize;
  c.fillStyle = vGrad(c, 0, H, [[0, "#05061A"], [0.6, "#1A1A44"], [1, "#0C0A18"]]);
  c.fillRect(0, 0, W, H);
  // the stars turn slowly about a point overhead (time goes on)
  c.save(); c.translate(540, 520); c.rotate(lt * 0.04); c.translate(-540, -520);
  starfield(c, STARS, t, 0.9);
  c.restore();
  chakra(c, 540, 520, 300, t * 0.25, 0.22, t);
  c.save();
  camera(c, { zoom: lerp(1.0, 1.06, lt / END), y: 980, t });
  ridge(c, 101, 1500, 160, 0.004, "#141428", null);
  c.fillStyle = "#0E0C1A"; c.fillRect(0, 1480, W, H - 1480);
  drawKing(c, { x: 540, y: 1840, scale: 0.9, t, ...acting([[0, 0, "awe"], [1.0, 2.0, "heart"]], lt), expr: "fear", expr2: "serene", exprK: smooth(ramp(lt, 0.8, 2.2)), gaze: [0, -0.8], crownGlow: 0.25 });
  c.save(); c.globalCompositeOperation = "lighter"; motes(c, MOTES, t, 0.3, [210, 220, 255]); c.restore();
  c.restore();
  title(c, "समय", 820, win(lt, 2.0, END, 1.0, 0.01), { size: 170, scaleIn: true });
  subtitle(c, "किसी के लिए नहीं रुकता", 980, win(lt, 2.8, END, 0.8, 0.01), 56);
}

const film = createFilm({
  duration: D,
  shots: [
    { start: 0, end: CUES.journey, draw: shotCourt, grade: GRADES.temple },
    { start: CUES.journey, end: CUES.brahmaloka, draw: shotJourney, grade: GRADES.cosmic, enter: { kind: "flash", dur: 0.5 } },
    { start: CUES.brahmaloka, end: CUES.moment, draw: shotBrahmaloka, grade: GRADES.golden, enter: { kind: "flash", dur: 0.6 } },
    { start: CUES.moment, end: CUES.ages, draw: shotMoment, grade: GRADES.golden, enter: { kind: "dissolve", dur: 0.5 } },
    { start: CUES.ages, end: CUES.ret, draw: shotAges, grade: GRADES.cosmic, enter: { kind: "whip", dur: 0.5, dir: 1 } },
    { start: CUES.ret, end: CUES.realize, draw: shotReturn, grade: GRADES.mountain, enter: { kind: "flash", dur: 0.6 } },
    { start: CUES.realize, end: D, draw: shotRealize, grade: GRADES.night, enter: { kind: "dip", dur: 1.0 } },
  ],
  post: { grain: 0.03, vignette: 0.55, fadeIn: 0.6, fadeOut: 1.6 },
  fonts: ['400 120px "Rozha One"', '400 50px "Tiro Devanagari Hindi"'],
  fontSample: "काकुद्मी",
});
film.mount();
