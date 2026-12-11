// Child preset for the Sutradhar studio rig (Dhruva, Prahlada, Nachiketa, young Krishna...).
// Built from rig parts: a slimmer body and an enlarged head (o.headScale, default 1.32)
// give child proportions. Draw it at about scale 0.6 next to adults.
import { arms, blendExpr, blendPose, cel, drawFace, ears, feet, headPath, mala, neck, resolveExpr, resolvePose, torsoDetail, torsoPath } from "../rig.js";

export const CHILD_PALETTES = {
  dhruva: {
    skin: "#D9A274", skinShade: "#AE7448", line: "#3A2015", crease: "rgba(90,45,25,0.45)", noseLine: "#8A5430",
    iris: "#2E1B10", irisLight: "#6E4428", brow: "#22140C", lip: "#A0544A", blush: "rgba(225,95,80,0.22)", band: "#E7B84D",
    hair: "#1A110C", hairHi: "#3A281C", dhoti: "#F2A93B", dhotiShade: "#C77F1E", sash: "#B83A3A", gold: "#E7B84D",
    mala: "#5A7A2A", mala2: "#9ABF5A",
  },
};

function hairBack(ctx, C) {
  const p = () => { ctx.beginPath(); ctx.moveTo(-50, -664); ctx.bezierCurveTo(-60, -630, -58, -600, -50, -584); ctx.lineTo(50, -584); ctx.bezierCurveTo(58, -600, 60, -630, 50, -664); ctx.closePath(); };
  cel(ctx, p, C.hairHi, C.hair, C.line, 3, -5, 0);
}
function hairFront(ctx, C, t) {
  const cap = () => {
    ctx.beginPath();
    ctx.moveTo(-52, -640);
    ctx.bezierCurveTo(-58, -694, -30, -716, 0, -716);
    ctx.bezierCurveTo(30, -716, 58, -694, 52, -640);
    ctx.bezierCurveTo(44, -662, 34, -668, 22, -664);
    ctx.bezierCurveTo(14, -680, -6, -682, -14, -670);
    ctx.bezierCurveTo(-30, -676, -46, -664, -52, -640);
    ctx.closePath();
  };
  cel(ctx, cap, C.hairHi, C.hair, C.line, 3, -5, -3);
  // little top knot with a flower
  const knot = () => { ctx.beginPath(); ctx.ellipse(0, -730, 17, 15, 0, 0, Math.PI * 2); };
  cel(ctx, knot, C.hairHi, C.hair, C.line, 3, -3, -2);
  const sw = Math.sin(t * 1.6) * 0.15;
  ctx.save(); ctx.translate(16, -738); ctx.rotate(sw);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.fillStyle = "#F7F2E4"; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 4, 2.6, a, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#F2C14E"; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // stray curls on the forehead
  ctx.strokeStyle = C.hair; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (const [x, d] of [[-24, -1], [-8, 1], [10, -1]]) { ctx.beginPath(); ctx.moveTo(x, -672); ctx.quadraticCurveTo(x + d * 8, -664, x + d * 2, -656); ctx.stroke(); }
}
function dhoti(ctx, C, t) {
  const sway = Math.sin(t * 1.3) * 2.5;
  const p = () => {
    ctx.beginPath(); ctx.moveTo(-52, -410);
    ctx.bezierCurveTo(-60, -340, -62, -240, -58 + sway, -150);
    ctx.quadraticCurveTo(-30, -140, -10, -150); ctx.lineTo(10, -150);
    ctx.quadraticCurveTo(30, -140, 58 + sway, -150);
    ctx.bezierCurveTo(62, -240, 60, -340, 52, -410); ctx.closePath();
  };
  cel(ctx, p, C.dhoti, C.dhotiShade, C.line, 3, -12, 0);
  ctx.strokeStyle = "rgba(150,80,20,0.4)"; ctx.lineWidth = 1.8;
  for (const x of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(x, -400); ctx.lineTo(x * 2.2 + sway * 0.5, -156); ctx.stroke(); }
  ctx.fillStyle = C.sash; ctx.fillRect(-54, -418, 108, 12);
  ctx.strokeStyle = C.line; ctx.lineWidth = 2.2; ctx.strokeRect(-54, -418, 108, 12);
}
function legs(ctx, C, o) {
  // bare shins below the dhoti; o.oneLeg lifts the right foot to the left knee (tapasya pose)
  const lift = o.oneLeg ?? 0;
  const L = () => { ctx.beginPath(); ctx.moveTo(-34, -152); ctx.lineTo(-14, -152); ctx.lineTo(-18, -22); ctx.lineTo(-32, -22); ctx.closePath(); };
  cel(ctx, L, C.skin, C.skinShade, C.line, 2.6, -3, 0);
  ctx.save();
  if (lift > 0.01) {
    // shin folds up and in: rotate about the knee
    ctx.translate(24, -152); ctx.rotate(lift * 2.2); ctx.translate(-24, 152);
  }
  const R = () => { ctx.beginPath(); ctx.moveTo(14, -152); ctx.lineTo(34, -152); ctx.lineTo(32, -22); ctx.lineTo(18, -22); ctx.closePath(); };
  cel(ctx, R, C.skin, C.skinShade, C.line, 2.6, -3, 0);
  feet(ctx, C, [[25, 1]]);
  ctx.restore();
  feet(ctx, C, [[-25, -1]]);
}

export function drawChild(ctx, o) {
  const t = o.t ?? 0;
  const s = o.scale ?? 0.6;
  const C = typeof o.palette === "object" ? o.palette : CHILD_PALETTES[o.palette || "dhruva"];
  const P = o.poseObj || (o.pose2 ? blendPose(o.pose, o.pose2, o.poseK ?? 0) : resolvePose(o.pose));
  const E = o.exprObj || (o.expr2 ? blendExpr(o.expr, o.expr2, o.exprK ?? 0) : resolveExpr(o.expr));
  const hs = o.headScale ?? 1.32;
  const breath = Math.sin(t * 1.9) * 1.2 + (o.sob ?? 0) * Math.max(0, Math.sin(t * 7)) * 3;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s * (o.dir ?? 1), s);
  if (o.shadow !== false) {
    ctx.fillStyle = "rgba(0,0,0,0.26)";
    ctx.beginPath(); ctx.ellipse(0, 0, 70, 12, 0, 0, Math.PI * 2); ctx.fill();
  }
  // body is a little shorter than an adult's: squash the torso band toward the hips
  ctx.save();
  ctx.translate(0, -150); ctx.scale(0.92, 0.86); ctx.translate(0, 150);
  ctx.save(); ctx.translate(0, -560); ctx.scale(hs, hs); ctx.translate(0, 560); hairBack(ctx, C); ctx.restore();
  arms(ctx, C, P, 66, t, false, 0.8, o);
  cel(ctx, () => torsoPath(ctx, 66, 44, 50, breath), C.skin, C.skinShade, C.line, 3, -12, -2);
  torsoDetail(ctx, C, 66);
  ctx.restore();
  legs(ctx, C, o);
  ctx.save();
  ctx.translate(0, -150); ctx.scale(0.92, 0.86); ctx.translate(0, 150);
  dhoti(ctx, C, t);
  neck(ctx, C);
  mala(ctx, t, C.mala, C.mala2, 470, 20);
  // head, enlarged about the neck
  ctx.save();
  const tilt = (o.headTilt ?? 0) + Math.sin(t * 0.9) * 0.015;
  ctx.translate(0, -560); ctx.scale(hs, hs); ctx.rotate(tilt); ctx.translate(0, 560);
  ears(ctx, C);
  const fx = (o.turn || 0) * 7;
  cel(ctx, () => headPath(ctx, fx), C.skin, C.skinShade, C.line, 3, -10, -3);
  // tilak dot
  ctx.fillStyle = "#C8282E"; ctx.beginPath(); ctx.arc(fx, -670, 3.4, 0, Math.PI * 2); ctx.fill();
  drawFace(ctx, C, E, { t, gaze: o.gaze, turn: o.turn, seed: 6, blink: o.blink });
  // tears (o.tears 0..1): glistening drops on the cheeks
  if ((o.tears ?? 0) > 0.02) {
    for (const sd of [-1, 1]) {
      const k = ((t * 0.6 + (sd > 0 ? 0.45 : 0)) % 1);
      ctx.fillStyle = `rgba(190,225,255,${(0.85 * o.tears * (1 - k)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(sd * 22 + fx, -616 + k * 34, 3, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(190,225,255,${(0.45 * o.tears).toFixed(3)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sd * 22 + fx, -620); ctx.lineTo(sd * 22 + fx, -616 + k * 34); ctx.stroke();
    }
  }
  hairFront(ctx, C, t);
  ctx.restore();
  arms(ctx, C, P, 66, t, true, 0.8, o);
  ctx.restore();
  ctx.restore();
}
