// Bhagiratha preset for the Sutradhar studio rig.
import { PI, arms, blendExpr, blendPose, cel, drawFace, earrings, ears, feet, headPath, mala, neck, resolveExpr, resolvePose, torsoDetail, torsoPath } from "../rig.js";

const BG = {
  skin: "#C98A5C", skinShade: "#9A6038", line: "#3A2015", crease: "rgba(90,45,25,0.55)", noseLine: "#7A4426",
  iris: "#3B2416", irisLight: "#7A4E2E", brow: "#1E120C", lip: "#8A4A3A", blush: "rgba(210,90,70,0.16)", band: "#D9A441",
  hair: "#20140E", hairHi: "#3D2A1E", dhoti: "#EFA23D", dhotiShade: "#C27A22", pleat: "#F7C26A", scarf: "#8E2F3A", scarfShade: "#661E28",
  gold: "#E7B84D",
};
function bhagHairBack(ctx, t) {
  // hair falling to shoulders behind head
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-48, -670);
    ctx.bezierCurveTo(-64, -620, -62, -570, -54 + Math.sin(t * 1.2) * 3, -538);
    ctx.lineTo(54 + Math.sin(t * 1.2 + 1) * 3, -538);
    ctx.bezierCurveTo(62, -570, 64, -620, 48, -670);
    ctx.closePath();
  };
  cel(ctx, p, BG.hairHi, BG.hair, BG.line, 3, -5, 0);
}
function bhagHairFront(ctx, t) {
  const cap = () => {
    ctx.beginPath();
    ctx.moveTo(-52, -628);
    ctx.bezierCurveTo(-58, -690, -30, -714, 0, -714);
    ctx.bezierCurveTo(30, -714, 58, -690, 52, -628);
    ctx.bezierCurveTo(46, -660, 28, -680, 0, -682);
    ctx.bezierCurveTo(-28, -680, -46, -660, -52, -628);
    ctx.closePath();
  };
  cel(ctx, cap, BG.hairHi, BG.hair, BG.line, 3, -5, -3);
  // top knot
  const knot = () => { ctx.beginPath(); ctx.ellipse(0, -734, 23, 21, 0, 0, Math.PI * 2); };
  cel(ctx, knot, BG.hairHi, BG.hair, BG.line, 3, -4, -3);
  ctx.strokeStyle = "rgba(160,120,90,0.4)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-3, -737, 13, Math.PI * 1.05, Math.PI * 1.8); ctx.stroke();
  // rudraksha band at base of the knot
  ctx.fillStyle = "#6A2E16";
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + 0.76 * (i / 6)); ctx.beginPath(); ctx.arc(Math.cos(a) * 24, -722 + Math.sin(a) * 6, 3.3, 0, Math.PI * 2); ctx.fill(); }
}
function bhagBeard(ctx) {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-51, -640);
    ctx.bezierCurveTo(-50, -604, -40, -580, -24, -565);
    ctx.bezierCurveTo(-14, -552, -6, -540, 0, -536);
    ctx.bezierCurveTo(6, -540, 14, -552, 24, -565);
    ctx.bezierCurveTo(40, -580, 50, -604, 51, -640);
    ctx.lineTo(44, -640);
    ctx.bezierCurveTo(42, -616, 34, -602, 24, -596);
    ctx.bezierCurveTo(16, -582, 8, -578, 0, -578);
    ctx.bezierCurveTo(-8, -578, -16, -582, -24, -596);
    ctx.bezierCurveTo(-34, -602, -42, -616, -44, -640);
    ctx.closePath();
  };
  cel(ctx, p, BG.hairHi, BG.hair, BG.line, 2.6, -4, -2);
  ctx.strokeStyle = "rgba(150,110,80,0.35)"; ctx.lineWidth = 1.6;
  for (const x of [-30, -16, 0, 16, 30]) { ctx.beginPath(); ctx.moveTo(x, -580 + Math.abs(x) * 0.3); ctx.quadraticCurveTo(x * 0.8, -565, x * 0.6, -552 + Math.abs(x) * 0.3); ctx.stroke(); }
}
function bhagMustache(ctx, E) {
  const c = -E.smile * 2.5;
  ctx.fillStyle = BG.hair;
  ctx.beginPath();
  ctx.moveTo(-1, -601);
  ctx.bezierCurveTo(-10, -604, -20, -600, -24, -590 + c);
  ctx.bezierCurveTo(-16, -594, -8, -596, -1, -596);
  ctx.bezierCurveTo(8, -596, 16, -594, 24, -590 + c);
  ctx.bezierCurveTo(20, -600, 10, -604, 1, -601);
  ctx.closePath();
  ctx.fill();
}
function dhoti(ctx, t) {
  const sway = Math.sin(t * 1.1) * 3;
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-60, -410);
    ctx.bezierCurveTo(-68, -320, -72, -160, -78 + sway, -30);
    ctx.quadraticCurveTo(-40, -22, -20, -30);
    ctx.lineTo(20, -30);
    ctx.quadraticCurveTo(40, -22, 78 + sway, -30);
    ctx.bezierCurveTo(72, -160, 68, -320, 60, -410);
    ctx.closePath();
  };
  cel(ctx, p, BG.dhoti, BG.dhotiShade, BG.line, 3, -14, 0);
  // front pleats panel
  const pl = () => {
    ctx.beginPath();
    ctx.moveTo(-12, -404); ctx.lineTo(12, -404);
    ctx.lineTo(22 + sway * 0.5, -32);
    for (let i = 0; i <= 6; i++) ctx.lineTo(22 - i * (44 / 6) + sway * 0.5, -32 + (i % 2 ? 9 : 0));
    ctx.closePath();
  };
  cel(ctx, pl, BG.pleat, BG.dhoti, BG.line, 2.4, -3, 0);
  ctx.strokeStyle = "rgba(150,80,20,0.45)"; ctx.lineWidth = 1.8;
  for (const x of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(x, -400); ctx.lineTo(x * 2.6 + sway * 0.5, -36); ctx.stroke(); }
  // fold lines
  ctx.strokeStyle = "rgba(140,70,20,0.35)"; ctx.lineWidth = 2;
  for (const [x0, x1] of [[-40, -56], [-26, -40], [40, 56], [28, 44]]) { ctx.beginPath(); ctx.moveTo(x0, -360); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.4, -200, x1 + sway, -60); ctx.stroke(); }
  // waist sash
  ctx.fillStyle = BG.scarf; ctx.fillRect(-60, -418, 120, 14);
  ctx.strokeStyle = BG.line; ctx.lineWidth = 2.4; ctx.strokeRect(-60, -418, 120, 14);
  ctx.fillStyle = BG.gold; ctx.fillRect(-60, -418, 120, 3);
}
function uttariya(ctx, t, front) {
  const sw = Math.sin(t * 1.3) * 6;
  if (!front) {
    // trailing end behind the left shoulder
    const p = () => {
      ctx.beginPath();
      ctx.moveTo(-70, -530);
      ctx.bezierCurveTo(-110 + sw, -470, -118 + sw * 1.5, -380, -104 + sw * 2, -300);
      ctx.lineTo(-80 + sw * 2, -306);
      ctx.bezierCurveTo(-92 + sw, -390, -86, -460, -52, -520);
      ctx.closePath();
    };
    cel(ctx, p, BG.scarf, BG.scarfShade, BG.line, 2.6, -4, 0);
    return;
  }
  // diagonal band over left shoulder across the chest
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-74, -540); ctx.lineTo(-44, -548);
    ctx.bezierCurveTo(-10, -490, 30, -440, 62, -404);
    ctx.lineTo(40, -398);
    ctx.bezierCurveTo(10, -430, -30, -480, -74, -540);
    ctx.closePath();
  };
  cel(ctx, p, BG.scarf, BG.scarfShade, BG.line, 2.6, -3, -2);
  ctx.strokeStyle = BG.gold; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-44, -548); ctx.bezierCurveTo(-10, -490, 30, -440, 62, -404); ctx.stroke();
}
function tilakUrdhva(ctx, fx) {
  ctx.strokeStyle = "#F3E3B0"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-7 + fx, -688); ctx.lineTo(-5 + fx, -664); ctx.quadraticCurveTo(fx, -658, 5 + fx, -664); ctx.lineTo(7 + fx, -688); ctx.stroke();
  ctx.strokeStyle = "#C8282E"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(fx, -686); ctx.lineTo(fx, -666); ctx.stroke();
}

export function drawBhagiratha(ctx, o) {
  const t = o.t ?? 0;
  const s = o.scale ?? 1;
  const P = o.poseObj || (o.pose2 ? blendPose(o.pose, o.pose2, o.poseK ?? 0) : resolvePose(o.pose));
  const E = o.exprObj || (o.expr2 ? blendExpr(o.expr, o.expr2, o.exprK ?? 0) : resolveExpr(o.expr));
  const breath = Math.sin(t * 1.4) * 1.4;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s * (o.dir ?? 1), s);
  if (o.shadow !== false) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 0, 86, 13, 0, 0, Math.PI * 2); ctx.fill();
  }
  bhagHairBack(ctx, t);
  uttariya(ctx, t, false);
  feet(ctx, BG, [[-26, -1], [26, 1]]);
  arms(ctx, BG, P, 76, t, false, 0.92, o);
  cel(ctx, () => torsoPath(ctx, 76, 48, 56, breath), BG.skin, BG.skinShade, BG.line, 3, -13, -2);
  torsoDetail(ctx, BG, 76);
  dhoti(ctx, t);
  uttariya(ctx, t, true);
  neck(ctx, BG);
  mala(ctx, t, "#6A2E16", "#B9774A", 462, 24);
  ctx.save();
  const tilt = (o.headTilt ?? 0) + Math.sin(t * 0.8) * 0.012;
  ctx.translate(0, -590); ctx.rotate(tilt); ctx.translate(0, 590);
  ears(ctx, BG);
  earrings(ctx, t, BG.gold);
  const fx = (o.turn || 0) * 7;
  cel(ctx, () => headPath(ctx, fx), BG.skin, BG.skinShade, BG.line, 3, -10, -3);
  tilakUrdhva(ctx, fx);
  bhagBeard(ctx);
  drawFace(ctx, BG, E, { t, gaze: o.gaze, turn: o.turn, seed: 2, blink: o.blink });
  bhagMustache(ctx, E);
  bhagHairFront(ctx, t);
  ctx.restore();
  arms(ctx, BG, P, 76, t, true, 0.92, o);
  ctx.restore();
}

