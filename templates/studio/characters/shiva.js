// Shiva preset for the Sutradhar studio rig.
import { PI, arms, blendExpr, blendPose, cel, drawFace, earrings, ears, feet, headPath, lerp, limb, mala, neck, resolveExpr, resolvePose, torsoDetail, torsoPath } from "../rig.js";

const SH = {
  skin: "#9EC3EC", skinShade: "#6F95CB", line: "#22284A", crease: "rgba(40,50,95,0.55)", noseLine: "#4D6698",
  iris: "#3A2E5A", irisLight: "#6E5C9A", brow: "#1C1626", lip: "#6E4C80", blush: null, band: "#E3B04B",
  hair: "#1D1828", hairHi: "#3D3456", tiger: "#E8932E", tigerShade: "#B96A1B", stripe: "#2A1A12", gold: "#F2C14E",
  snake: "#3E8F5A", snakeShade: "#2A6A40", ash: "rgba(245,248,255,0.92)",
};

function shivaHairBack(ctx, t, sway) {
  // long matted locks flowing behind shoulders
  ctx.save();
  ctx.lineCap = "round";
  const locks = [-46, -36, -24, 24, 36, 46];
  for (const pass of [0, 1]) {
    locks.forEach((x0, i) => {
      const side = Math.sign(x0);
      ctx.beginPath();
      ctx.moveTo(x0, -660);
      const L = 6;
      for (let k = 1; k <= L; k++) {
        const s = k / L;
        const x = x0 + side * (14 + s * 34) + Math.sin(t * 1.3 + i * 0.9 + s * 2.5) * 9 * s * sway;
        const y = -660 + s * (260 + (i % 3) * 30);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pass ? SH.hair : SH.line;
      ctx.lineWidth = pass ? 15 : 20;
      ctx.stroke();
    });
  }
  ctx.restore();
}
function shivaJata(ctx, t, gangaJet) {
  // hairline cap
  const cap = () => {
    ctx.beginPath();
    ctx.moveTo(-52, -640);
    ctx.bezierCurveTo(-56, -690, -28, -716, 0, -716);
    ctx.bezierCurveTo(28, -716, 56, -690, 52, -640);
    ctx.bezierCurveTo(44, -662, 30, -684, 0, -686);
    ctx.bezierCurveTo(-30, -684, -44, -662, -52, -640);
    ctx.closePath();
  };
  cel(ctx, cap, SH.hairHi, SH.hair, SH.line, 3, -6, -3);
  // jata: a mass of matted locks piled on the crown, with looping coils
  const mass = () => { ctx.beginPath(); ctx.moveTo(-44, -720); ctx.bezierCurveTo(-58, -770, -26, -812, 4, -808); ctx.bezierCurveTo(36, -806, 58, -768, 44, -720); ctx.closePath(); };
  cel(ctx, mass, SH.hairHi, SH.hair, SH.line, 3, -7, -4);
  const loops = [[-26, -748, 20, 11, -0.6], [18, -752, 22, 11, 0.55], [-8, -776, 20, 10, -0.25], [20, -782, 15, 9, 0.7], [-24, -790, 13, 8, -0.8], [4, -800, 12, 8, 0.1]];
  for (const [x, y, rx, ry, a] of loops) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.strokeStyle = SH.line; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.05, Math.PI * 1.95); ctx.stroke();
    ctx.strokeStyle = SH.hairHi; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.05, Math.PI * 1.95); ctx.stroke();
    ctx.restore();
  }
  // a few locks spilling from the jata over the sides
  ctx.lineCap = "round";
  for (const [x0, dirx, ph] of [[-40, -1, 0], [42, 1, 1.3], [-30, -1, 2.1]]) {
    for (const pass of [0, 1]) {
      ctx.beginPath(); ctx.moveTo(x0, -760);
      ctx.bezierCurveTo(x0 + dirx * 30, -760, x0 + dirx * 40 + Math.sin(t * 1.4 + ph) * 4, -720, x0 + dirx * 34 + Math.sin(t * 1.4 + ph) * 6, -690);
      ctx.strokeStyle = pass ? SH.hair : SH.line; ctx.lineWidth = pass ? 8 : 12; ctx.stroke();
    }
  }
  // rudraksha band around bun base
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.1 + 0.8 * (i / 8));
    ctx.fillStyle = "#7A3A1E";
    ctx.beginPath(); ctx.arc(Math.cos(a) * 44, -720 + Math.sin(a) * 7, 3.8, 0, Math.PI * 2); ctx.fill();
  }
  // crescent moon (chandra) on the left of the bun with glow
  const mx = -36, my = -760;
  const g = ctx.createRadialGradient(mx, my, 2, mx, my, 40);
  g.addColorStop(0, "rgba(255,250,220,0.75)"); g.addColorStop(1, "rgba(255,250,220,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 40, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(mx, my, 15, 0, Math.PI * 2); ctx.arc(mx + 7, my - 4, 13, 0, Math.PI * 2, true);
  ctx.fillStyle = "#FFF6D8"; ctx.fill("evenodd");
  ctx.restore();
  ctx.strokeStyle = "rgba(200,170,90,0.9)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(mx, my, 15, Math.PI * 0.35, Math.PI * 1.65); ctx.stroke();
  // little Ganga jet from the top of the jata
  if (gangaJet > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const [w, a] of [[16, 0.18], [8, 0.45], [3.5, 0.95]]) {
      ctx.strokeStyle = `rgba(150,225,255,${(a * gangaJet).toFixed(3)})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(4, -806);
      ctx.bezierCurveTo(10, -860 - 30 * gangaJet, 70, -870 - 30 * gangaJet, 95, -800);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const k = ((t * 1.7 + i / 10) % 1);
      const x = lerp(4, 100, k), y = -815 - Math.sin(k * Math.PI) * (55 + 30 * gangaJet) + k * 20;
      ctx.fillStyle = `rgba(220,248,255,${(0.8 * gangaJet * (1 - k * 0.5)).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
function shivaForehead(ctx, fx, thirdEye) {
  // tripundra: three ash lines + red bindu / third eye
  ctx.strokeStyle = SH.ash; ctx.lineCap = "round"; ctx.lineWidth = 3.2;
  for (const y of [-682, -675, -668]) { ctx.beginPath(); ctx.moveTo(-26 + fx, y); ctx.quadraticCurveTo(fx, y - 3, 26 + fx, y); ctx.stroke(); }
  ctx.save();
  ctx.translate(fx, -675);
  const op = thirdEye;
  ctx.fillStyle = "#B8263A";
  ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 9, 0, 0, Math.PI * 2); ctx.fill();
  if (op > 0.02) {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 30);
    g.addColorStop(0, `rgba(255,170,90,${(0.85 * op).toFixed(3)})`); g.addColorStop(1, "rgba(255,120,60,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,236,190,${op.toFixed(3)})`; ctx.beginPath(); ctx.ellipse(0, 0, 2, 6 * op, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function tigerWrap(ctx) {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-58, -410);
    ctx.bezierCurveTo(-66, -360, -72, -300, -74, -238);
    const pts = [[-74, -238], [-60, -226], [-50, -240], [-36, -222], [-22, -236], [-8, -218], [8, -232], [22, -216], [36, -230], [50, -214], [62, -228], [76, -212]];
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.bezierCurveTo(74, -290, 66, -360, 58, -410);
    ctx.closePath();
  };
  cel(ctx, p, SH.tiger, SH.tigerShade, SH.line, 3, -10, 0);
  ctx.save();
  p(); ctx.clip();
  ctx.strokeStyle = SH.stripe; ctx.lineCap = "round";
  const stripes = [[-50, -380, 26], [-38, -320, 32], [-56, -280, 22], [10, -390, 24], [24, -340, 30], [44, -296, 26], [-12, -300, 22], [56, -380, 18]];
  for (const [x, y, l] of stripes) {
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l * 0.5, y + 6, x + l, y - 2); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 4, y + 10); ctx.quadraticCurveTo(x + l * 0.4, y + 15, x + l * 0.8, y + 9); ctx.stroke();
  }
  // waist knot belt
  ctx.restore();
  ctx.fillStyle = "#5B3A22"; ctx.fillRect(-58, -414, 116, 12);
  ctx.strokeStyle = SH.line; ctx.lineWidth = 2.5; ctx.strokeRect(-58, -414, 116, 12);
  ctx.fillStyle = SH.gold; ctx.beginPath(); ctx.arc(0, -408, 7, 0, Math.PI * 2); ctx.fill();
}
function snake(ctx, t) {
  // Vasuki coiled around the neck, hood rising over the right shoulder
  ctx.save();
  ctx.lineCap = "round";
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-30, -540);
    ctx.bezierCurveTo(-46, -520, -20, -508, 0, -512);
    ctx.bezierCurveTo(26, -516, 44, -528, 40, -548);
    ctx.bezierCurveTo(36, -566, 50, -578, 58, -590 - Math.sin(t * 1.8) * 2);
  };
  path(); ctx.strokeStyle = SH.line; ctx.lineWidth = 17; ctx.stroke();
  path(); ctx.strokeStyle = SH.snake; ctx.lineWidth = 12; ctx.stroke();
  path(); ctx.strokeStyle = "rgba(220,240,180,0.55)"; ctx.setLineDash([3, 7]); ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
  // hood
  const hx = 60, hy = -598 - Math.sin(t * 1.8) * 2;
  const hood = () => { ctx.beginPath(); ctx.moveTo(hx, hy + 14); ctx.bezierCurveTo(hx - 18, hy + 4, hx - 16, hy - 20, hx, hy - 24); ctx.bezierCurveTo(hx + 16, hy - 20, hx + 18, hy + 4, hx, hy + 14); ctx.closePath(); };
  cel(ctx, hood, SH.snake, SH.snakeShade, SH.line, 2.6, -3, -2);
  ctx.fillStyle = "#F4E7A0";
  ctx.beginPath(); ctx.arc(hx - 4, hy - 12, 2, 0, Math.PI * 2); ctx.arc(hx + 4, hy - 12, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function trishul(ctx, x, yTop, yBot) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = SH.line; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x, yTop + 40); ctx.lineTo(x, yBot); ctx.stroke();
  ctx.strokeStyle = "#8C5A2B"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, yTop + 40); ctx.lineTo(x, yBot); ctx.stroke();
  // prongs
  ctx.fillStyle = "#DCE3F2"; ctx.strokeStyle = SH.line; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 30, yTop + 4); ctx.quadraticCurveTo(x - 32, yTop + 40, x - 4, yTop + 46);
  ctx.lineTo(x - 4, yTop - 8); ctx.lineTo(x, yTop - 30); ctx.lineTo(x + 4, yTop - 8); ctx.lineTo(x + 4, yTop + 46);
  ctx.quadraticCurveTo(x + 32, yTop + 40, x + 30, yTop + 4);
  ctx.quadraticCurveTo(x + 22, yTop + 26, x + 9, yTop + 30); ctx.lineTo(x - 9, yTop + 30); ctx.quadraticCurveTo(x - 22, yTop + 26, x - 30, yTop + 4);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // damaru
  ctx.fillStyle = "#B8452E";
  ctx.beginPath(); ctx.moveTo(x - 12, yTop + 52); ctx.lineTo(x + 12, yTop + 52); ctx.lineTo(x - 12, yTop + 80); ctx.lineTo(x + 12, yTop + 80); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawShiva(ctx, o) {
  const t = o.t ?? 0;
  const s = o.scale ?? 1;
  const P = o.poseObj || (o.pose2 ? blendPose(o.pose, o.pose2, o.poseK ?? 0) : resolvePose(o.pose));
  const E = o.exprObj || (o.expr2 ? blendExpr(o.expr, o.expr2, o.exprK ?? 0) : resolveExpr(o.expr));
  const breath = Math.sin(t * 1.6) * 1.6;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s * (o.dir ?? 1), s);
  if (o.shadow !== false) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 0, 90, 14, 0, 0, Math.PI * 2); ctx.fill();
  }
  shivaHairBack(ctx, t, 1 + (o.windHair ?? 0));
  // legs (below tiger skin)
  for (const side of [-1, 1]) limb(ctx, [[side * 30, -350], [side * 33, -190], [side * 28, -24]], [40, 30], SH.skin, SH.skinShade, SH.line, 3);
  feet(ctx, SH, [[-28, -1], [28, 1]]);
  ctx.fillStyle = SH.gold; for (const side of [-1, 1]) ctx.fillRect(side * 28 - 12, -36, 24, 6);
  arms(ctx, SH, P, 84, t, false, 1, o);
  cel(ctx, () => torsoPath(ctx, 84, 52, 60, breath), SH.skin, SH.skinShade, SH.line, 3.2, -14, -2);
  torsoDetail(ctx, SH, 84);
  // ash lines on arms/chest (tripundra on chest)
  ctx.strokeStyle = "rgba(245,248,255,0.55)"; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (const y of [-470, -462, -454]) { ctx.beginPath(); ctx.moveTo(-34, y); ctx.lineTo(-12, y - 1); ctx.moveTo(12, y - 1); ctx.lineTo(34, y); ctx.stroke(); }
  tigerWrap(ctx);
  neck(ctx, SH);
  // blue throat (neelakantha)
  // o.throat: 0 = no blue, default 0.45 = the usual tint, 1 = the full Neelkantha glow
  const thr = o.throat ?? 0.45;
  if (thr > 0.01) {
    const e = Math.max(0, (thr - 0.45) / 0.55);   // 0 at the default tint, so older episodes look the same
    ctx.fillStyle = `rgba(40,70,160,${(thr <= 0.45 ? thr : 0.45 + 0.55 * e).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(0, -556, 15 + 9 * e, 9 + 5 * e, 0, 0, Math.PI * 2); ctx.fill();
    if (thr > 0.5) {
      const k = (thr - 0.5) * 2;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(0, -556, 2, 0, -556, 70 + 40 * k);
      g.addColorStop(0, `rgba(110,170,255,${(0.75 * k).toFixed(3)})`);
      g.addColorStop(0.4, `rgba(60,110,255,${(0.35 * k).toFixed(3)})`);
      g.addColorStop(1, "rgba(30,60,200,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -556, 110, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  mala(ctx, t, "#7A3A1E", "#C27A4A", 470, 26);
  snake(ctx, t);
  // head
  ctx.save();
  const tilt = (o.headTilt ?? 0) + Math.sin(t * 0.9) * 0.012;
  ctx.translate(0, -590); ctx.rotate(tilt); ctx.translate(0, 590);
  ears(ctx, SH);
  earrings(ctx, t, SH.gold);
  const fx = (o.turn || 0) * 7;
  cel(ctx, () => headPath(ctx, fx), SH.skin, SH.skinShade, SH.line, 3.2, -10, -3);
  shivaForehead(ctx, fx, o.thirdEye ?? 0);
  drawFace(ctx, SH, E, { t, gaze: o.gaze, turn: o.turn, seed: 5, blink: o.blink });
  shivaJata(ctx, t, o.gangaJet ?? 0);
  ctx.restore();
  if (o.trishul) {
    const lx = P.L.p[0];
    trishul(ctx, lx, -760, -4);
  }
  arms(ctx, SH, P, 84, t, true, 1, o);
  ctx.restore();
}

// ------------------------------------------------------------------ BHAGIRATHA
