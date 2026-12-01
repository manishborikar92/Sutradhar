import { drawSky, drawSunOrAura } from "./atmosphere_v1.js";
import { lerp, parseHexColor, smooth } from "../core/seek_runtime.js";

const TAU = Math.PI * 2;

function fillShape(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function light(ctx, x, y, radius, center, edge) {
  const wash = ctx.createRadialGradient(x, y, 0, x, y, radius);
  wash.addColorStop(0, center);
  wash.addColorStop(1, edge);
  ctx.fillStyle = wash;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function ground(ctx, y, upper, lower) {
  const grade = ctx.createLinearGradient(0, y, 0, y + 950);
  grade.addColorStop(0, upper);
  grade.addColorStop(1, lower);
  ctx.fillStyle = grade;
  ctx.fillRect(-250, y, 1580, 1200);
}

function banyan(ctx, x, y, scale, color, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-78, 15);
  ctx.bezierCurveTo(-28, -90, -50, -250, -21, -376);
  ctx.quadraticCurveTo(-133, -500, -207, -548);
  ctx.lineTo(-169, -551);
  ctx.lineTo(-11, -432);
  ctx.quadraticCurveTo(26, -496, 116, -566);
  ctx.lineTo(156, -575);
  ctx.quadraticCurveTo(53, -485, 37, -376);
  ctx.bezierCurveTo(21, -214, 39, -98, 87, 16);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.399;
    const canopyX = Math.cos(angle) * (105 + i * 7) + Math.sin(t * 0.7 + i) * 5;
    const canopyY = -545 + Math.sin(angle) * (48 + i * 4);
    ctx.beginPath();
    ctx.ellipse(canopyX, canopyY, 100 - i * 2, 35 + i % 5 * 7, -0.10, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  for (const root of [-125, -67, 70, 131]) {
    ctx.beginPath();
    ctx.moveTo(root, -525);
    ctx.quadraticCurveTo(root - 8, -419, root + 6, -323);
    ctx.stroke();
  }
  ctx.restore();
}

function leafHut(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  light(ctx, 5, -75, 298, "rgba(253, 173, 75, 0.36)", "rgba(253, 173, 75, 0)");
  fillShape(ctx, "#72463B", [[-162, 0], [-157, -155], [162, -155], [164, 0]]);
  fillShape(ctx, "#382535", [[-209, -129], [-12, -279], [196, -125], [176, -104], [-187, -104]]);
  for (let i = -10; i <= 10; i++) {
    ctx.strokeStyle = i % 2 ? "#6E4C42" : "#865847";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, -269);
    ctx.quadraticCurveTo(i * 11 - 6, -184, i * 19 - 5, -120);
    ctx.stroke();
  }
  ctx.fillStyle = "#2D1E2C";
  ctx.fillRect(-82, -114, 167, 114);
  ctx.fillStyle = "#B6714C";
  ctx.fillRect(-74, -103, 151, 93);
  ctx.fillStyle = "#382D40";
  ctx.beginPath();
  ctx.ellipse(-19, -18, 46, 12, 0, 0, TAU);
  ctx.ellipse(26, -41, 46, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#DF9F72";
  for (const [hx, hy] of [[-59, -24], [-14, -46]]) {
    ctx.beginPath();
    ctx.ellipse(hx, hy, 15, 9, -0.15, 0, TAU);
    ctx.fill();
  }
  light(ctx, 10, -38, 67, `rgba(255, 198, 116, ${0.14 + 0.035 * Math.sin(t * 9)})`, "rgba(255, 198, 116, 0)");
  ctx.restore();
}

function forest(ctx, env, horizon, t, { pan }) {
  drawSky(ctx, ...["#0A1930", "#214453", "#477273"].map(parseHexColor), 1080, 1920);
  const moonX = env.moon_x ?? 684;
  const moonY = env.moon_y ?? 473;
  light(ctx, moonX, moonY, 370, "rgba(166, 217, 199, 0.34)", "rgba(166, 217, 199, 0)");
  ctx.fillStyle = "#BCD5B5";
  ctx.beginPath();
  ctx.arc(moonX, moonY, 86, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 13; i++) {
    const x = i * 122 - 180;
    banyan(ctx, x + pan * 0.16, horizon + 12, 0.55 + i % 3 * 0.07, "#284B52", t);
  }
  ground(ctx, horizon, "#173332", "#0B1625");
  for (let i = 0; i < 6; i++) {
    banyan(ctx, -138 + i * 277 + pan * 0.36, horizon + 19, 1.18 + i % 3 * 0.17, "#112B35", t);
  }
  if (env.hut !== false) leafHut(ctx, env.hut_x ?? 278, horizon, t);
  for (let i = 0; i < 15; i++) {
    const x = (i * 167 + t * (6 + i % 3)) % 1250 - 90;
    const y = 602 + (i * 137) % 500 + Math.sin(2 * t + i) * 24;
    ctx.fillStyle = `rgba(238, 240, 159, ${0.38 + 0.28 * Math.sin(t * 3 + i)})`;
    ctx.beginPath();
    ctx.arc(x, y, 2 + i % 3, 0, TAU);
    ctx.fill();
  }
}

function chamber(ctx, env, horizon, t, { localT }) {
  drawSky(ctx, ...["#211936", "#4B354E", "#87706C"].map(parseHexColor), 1080, 1920);
  const x = env.window_x ?? 556;
  const base = horizon - 116;
  const night = env.seasons ? (0.5 + 0.5 * Math.cos(localT * 2.15)) : 0.96;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 208, base);
  ctx.lineTo(x - 208, base - 372);
  ctx.bezierCurveTo(x - 201, base - 515, x - 109, base - 526, x, base - 656);
  ctx.bezierCurveTo(x + 109, base - 526, x + 201, base - 515, x + 208, base - 372);
  ctx.lineTo(x + 208, base);
  ctx.closePath();
  ctx.strokeStyle = "#BD936D";
  ctx.lineWidth = 17;
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = `rgb(${Math.round(lerp(192, 25, night))}, ${Math.round(lerp(114, 39, night))}, ${Math.round(lerp(92, 71, night))})`;
  ctx.fillRect(x - 216, base - 666, 432, 680);
  const orbX = x + 115 - (env.seasons ? 170 * smooth(localT / 4) : 0);
  light(ctx, orbX, base - 438, 155, "rgba(255, 208, 143, 0.56)", "rgba(255, 208, 143, 0)");
  ctx.fillStyle = "#EED7B4";
  ctx.beginPath();
  ctx.arc(orbX, base - 438, 43, 0, TAU);
  ctx.fill();
  for (let j = 0; j < 3; j++) {
    const height = 150 - j * 45;
    fillShape(ctx, ["#4C5367", "#3A4A56", "#263644"][j], [
      [x - 224, base - height], [x - 155, base - height - 55],
      [x - 19, base - height - 22], [x + 129, base - height - 90 + j * 15],
      [x + 224, base - height + 10], [x + 224, base], [x - 224, base],
    ]);
  }
  if (env.seasons) {
    for (let i = 0; i < 23; i++) {
      const px = x - 210 + (i * 59 + localT * (40 + i % 4 * 10)) % 432;
      const py = base - 570 + (i * 127 + localT * (125 + i % 5 * 14)) % 570;
      ctx.fillStyle = night > 0.47 ? "rgba(194, 206, 246, 0.57)" : "rgba(255, 196, 113, 0.66)";
      ctx.beginPath();
      ctx.ellipse(px, py, 2.2, night > 0.47 ? 11 : 4, 0.42, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  ground(ctx, horizon, "#60444C", "#271D37");
  fillShape(ctx, "#794F54", [[x - 232, base + 4], [x + 232, base + 4], [x + 201, base + 26], [x - 202, base + 26]]);
  for (const xx of [x - 310, x + 310]) {
    ctx.fillStyle = "#3A2A3D";
    ctx.fillRect(xx - 22, -150, 44, horizon + 150);
    ctx.fillStyle = "#916653";
    ctx.fillRect(xx - 31, horizon - 41, 62, 41);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? "#4A3A53" : "#705660";
      ctx.fillRect(xx - 17 + i * 5, -150, 2, horizon + 110);
    }
  }
  const lampX = env.lamp_x ?? 252;
  const lampY = horizon - 35;
  light(ctx, lampX, lampY, 185, "rgba(239, 143, 73, 0.48)", "rgba(239, 143, 73, 0)");
  ctx.fillStyle = "#BC7857";
  ctx.beginPath();
  ctx.ellipse(lampX, lampY + 16, 42, 12, 0, 0, TAU);
  ctx.fill();
  fillShape(ctx, "#FFE1A2", [[lampX - 8, lampY + 13], [lampX + 3 + Math.sin(t * 9) * 5, lampY - 19], [lampX + 9, lampY + 12]]);
}

function battlefield(ctx, env, horizon, t, { localT }) {
  drawSky(ctx, ...["#321E37", "#784956", "#C88260"].map(parseHexColor), 1080, 1920);
  drawSunOrAura(ctx, 618, 735, 390, 0.65, 0.02, 7, t,
    parseHexColor("#FFCF9A"), parseHexColor("#CB755D"), parseHexColor("#824C66"));
  fillShape(ctx, "#603742", [[-240, horizon], [-240, horizon - 230], [85, horizon - 338], [295, horizon - 234], [512, horizon - 342], [840, horizon - 258], [1330, horizon - 323], [1330, horizon]]);
  ctx.fillStyle = "#392638";
  ctx.fillRect(-210, horizon - 150, 1500, 162);
  for (let i = 0; i < 20; i++) {
    const x = i * 80 - 230;
    ctx.fillRect(x, horizon - 170 - i % 3 * 18, 41, 45 + i % 3 * 18);
  }
  for (const x of [135, 550, 890]) {
    const top = horizon - 258;
    fillShape(ctx, "#472C3D", [[x - 42, horizon], [x - 40, top], [x, top - 41], [x + 40, top], [x + 42, horizon]]);
    fillShape(ctx, "#AA644C", [[x, top - 84], [x + 76 + Math.sin(t * 3 + x) * 10, top - 64], [x, top - 41]]);
  }
  ground(ctx, horizon, "#684349", "#271D2F");
  for (let i = 0; i < 24; i++) {
    const x = (i * 97 + t * (33 + i % 6)) % 1400 - 160;
    const y = horizon - (i * 115 + t * 46) % 510;
    ctx.fillStyle = `rgba(255, 177, 101, ${0.22 + i % 4 * 0.13})`;
    ctx.fillRect(x, y, 2 + i % 4, 2 + i % 3);
  }
  if (env.release) {
    const progress = smooth(Math.min(1, localT / 0.50));
    const x = lerp(320, 1160, progress);
    const flash = Math.max(0, 0.85 * (1 - Math.max(0, (localT - 0.5) * 1.8)));
    light(ctx, x, horizon - 187, 210, `rgba(255, 207, 104, ${flash})`, "rgba(255, 207, 104, 0)");
    if (progress < 1) {
      fillShape(ctx, "#FFF1C2", [[x - 156, horizon - 172], [x, horizon - 198], [x + 68, horizon - 188], [x, horizon - 178]]);
    }
  }
}

function cover(ctx, env, horizon, t, timing) {
  forest(ctx, env, horizon, t, timing);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(680, 0);
  ctx.lineTo(1080, 0);
  ctx.lineTo(1080, 1920);
  ctx.lineTo(446, 1920);
  ctx.closePath();
  ctx.clip();
  chamber(ctx, env, horizon, t, timing);
  ctx.restore();
}

const WORLDS = { forest, chamber, battlefield, cover };

export function drawRamayanaBackdrop(ctx, env, horizon, t, pan = 0, localT = 0) {
  const draw = WORLDS[env.ramayana_world];
  if (!draw) return false;
  draw(ctx, env, horizon, t, { pan, localT });
  return true;
}
