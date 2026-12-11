// King preset for the Sutradhar studio rig: crowned ruler in a royal jama (long coat),
// jewelled necklace, shawl and mustache. Colours are parametric (o.palette) so the same
// figure can play different kings (Kakudmi, Dasharatha, Uttanapada...).
import { arms, blendExpr, blendPose, cel, drawFace, earrings, ears, feet, headPath, neck, resolveExpr, resolvePose, torsoPath } from "../rig.js";

export const KING_PALETTES = {
  royal: {
    skin: "#D39A6A", skinShade: "#A66E44", line: "#3A2015", crease: "rgba(90,45,25,0.5)", noseLine: "#7A4426",
    iris: "#3B2416", irisLight: "#7A4E2E", brow: "#1E120C", lip: "#8A4A3A", blush: "rgba(210,90,70,0.14)", band: "#E7B84D",
    hair: "#1E140F", hairHi: "#3A2A20", coat: "#7B2D5E", coatShade: "#561B41", coatHi: "#A6457F", trim: "#F2C14E",
    shawl: "#1F6F78", shawlShade: "#134B52", gold: "#F2C14E", gem: "#D8344A", gem2: "#2E8FD8", sash: "#F2C14E",
  },
  sun: {
    skin: "#C98A5C", skinShade: "#9A6038", line: "#3A2015", crease: "rgba(90,45,25,0.5)", noseLine: "#7A4426",
    iris: "#3B2416", irisLight: "#7A4E2E", brow: "#1E120C", lip: "#8A4A3A", blush: "rgba(210,90,70,0.14)", band: "#E7B84D",
    hair: "#20140E", hairHi: "#3D2A1E", coat: "#C9662B", coatShade: "#96441A", coatHi: "#E58A45", trim: "#F6D46A",
    shawl: "#8E2F3A", shawlShade: "#661E28", gold: "#F2C14E", gem: "#2E8FD8", gem2: "#3EA35A", sash: "#8E2F3A",
  },
};

function hairBack(ctx, C) {
  const p = () => {
    ctx.beginPath();
    ctx.moveTo(-50, -660); ctx.bezierCurveTo(-64, -620, -62, -580, -56, -548);
    ctx.lineTo(56, -548); ctx.bezierCurveTo(62, -580, 64, -620, 50, -660); ctx.closePath();
  };
  cel(ctx, p, C.hairHi, C.hair, C.line, 3, -5, 0);
}
function crown(ctx, C, t, glow) {
  // tall mukut: band, tiered body, central spire with a jewel, side flares
  const band = () => { ctx.beginPath(); ctx.moveTo(-54, -664); ctx.quadraticCurveTo(0, -684, 54, -664); ctx.lineTo(52, -690); ctx.quadraticCurveTo(0, -708, -52, -690); ctx.closePath(); };
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-48, -690); ctx.lineTo(-40, -742); ctx.quadraticCurveTo(-22, -760, -14, -790);
    ctx.quadraticCurveTo(-6, -812, 0, -838); ctx.quadraticCurveTo(6, -812, 14, -790);
    ctx.quadraticCurveTo(22, -760, 40, -742); ctx.lineTo(48, -690); ctx.quadraticCurveTo(0, -706, -48, -690); ctx.closePath();
  };
  if (glow > 0.01) {
    const g = ctx.createRadialGradient(0, -760, 4, 0, -760, 140);
    g.addColorStop(0, `rgba(255,220,140,${(0.5 * glow).toFixed(3)})`); g.addColorStop(1, "rgba(255,220,140,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -760, 140, 0, Math.PI * 2); ctx.fill();
  }
  cel(ctx, body, C.gold, "#B98424", C.line, 3, -8, -2);
  cel(ctx, band, "#FFE08A", "#C99430", C.line, 3, -4, -1);
  // engraved tiers
  ctx.strokeStyle = "rgba(120,70,10,0.55)"; ctx.lineWidth = 2;
  for (const [y, w] of [[-716, 42], [-742, 36], [-768, 24]]) { ctx.beginPath(); ctx.moveTo(-w, y); ctx.quadraticCurveTo(0, y - 10, w, y); ctx.stroke(); }
  // jewels on band
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = i % 2 ? C.gem2 : C.gem;
    ctx.beginPath(); ctx.arc(i * 19, -684 - (2 - Math.abs(i)) * 3, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.beginPath(); ctx.arc(i * 19 - 1.5, -685.5 - (2 - Math.abs(i)) * 3, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  // central jewel with a slow glint
  const gl = 0.5 + 0.5 * Math.sin(t * 2.2);
  ctx.fillStyle = C.gem; ctx.beginPath(); ctx.ellipse(0, -748, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${(0.5 + 0.4 * gl).toFixed(2)})`; ctx.beginPath(); ctx.arc(-3, -752, 2.6, 0, Math.PI * 2); ctx.fill();
  // spire finial
  ctx.fillStyle = "#FFE08A"; ctx.beginPath(); ctx.arc(0, -842, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // side flares (makara wings)
  for (const s of [-1, 1]) {
    const f = () => { ctx.beginPath(); ctx.moveTo(s * 46, -700); ctx.quadraticCurveTo(s * 76, -716, s * 70, -748); ctx.quadraticCurveTo(s * 60, -726, s * 42, -722); ctx.closePath(); };
    cel(ctx, f, C.gold, "#B98424", C.line, 2.4, -2, -1);
  }
}
function mustache(ctx, C, E) {
  const c = -E.smile * 3;
  ctx.fillStyle = C.hair;
  ctx.beginPath();
  ctx.moveTo(-1, -601);
  ctx.bezierCurveTo(-12, -605, -24, -600, -30, -588 + c);
  ctx.bezierCurveTo(-34, -584 + c, -36, -590 + c, -33, -594 + c);
  ctx.bezierCurveTo(-22, -596, -10, -597, -1, -596);
  ctx.bezierCurveTo(10, -597, 22, -596, 33, -594 + c);
  ctx.bezierCurveTo(36, -590 + c, 34, -584 + c, 30, -588 + c);
  ctx.bezierCurveTo(24, -600, 12, -605, 1, -601);
  ctx.closePath(); ctx.fill();
}
function coat(ctx, C, t) {
  // long jama flaring from the waist to the shins, with gold trim and a front opening
  const sway = Math.sin(t * 1.05) * 4;
  const skirt = () => {
    ctx.beginPath();
    ctx.moveTo(-58, -410);
    ctx.bezierCurveTo(-74, -320, -96, -190, -110 + sway, -70);
    ctx.quadraticCurveTo(-56, -52, 0, -58);
    ctx.quadraticCurveTo(56, -52, 110 + sway, -70);
    ctx.bezierCurveTo(96, -190, 74, -320, 58, -410);
    ctx.closePath();
  };
  cel(ctx, skirt, C.coat, C.coatShade, C.line, 3, -16, 0);
  // pleat folds
  ctx.strokeStyle = "rgba(30,0,20,0.32)"; ctx.lineWidth = 2.2;
  for (const [x0, x1] of [[-30, -70], [-14, -34], [14, 34], [30, 70]]) { ctx.beginPath(); ctx.moveTo(x0, -380); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.4, -220, x1 + sway, -72); ctx.stroke(); }
  // hem trim
  ctx.strokeStyle = C.trim; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-108 + sway, -72); ctx.quadraticCurveTo(-56, -54, 0, -60); ctx.quadraticCurveTo(56, -54, 108 + sway, -72); ctx.stroke();
  ctx.strokeStyle = C.line; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-108 + sway, -66); ctx.quadraticCurveTo(-56, -48, 0, -54); ctx.quadraticCurveTo(56, -48, 108 + sway, -66); ctx.stroke();
  // churidar legs and feet below the hem
  ctx.fillStyle = "#EFE3C8"; ctx.strokeStyle = C.line; ctx.lineWidth = 2.4;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 18, -62); ctx.lineTo(s * 40, -60); ctx.lineTo(s * 36, -22); ctx.lineTo(s * 20, -22); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
function jamaTop(ctx, C, breath) {
  cel(ctx, () => torsoPath(ctx, 82, 54, 60, breath), C.coat, C.coatShade, C.line, 3.2, -14, -2);
  // angled front closure with trim
  ctx.strokeStyle = C.trim; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-26, -548); ctx.bezierCurveTo(-4, -500, 22, -460, 30, -404); ctx.stroke();
  // sash at the waist
  ctx.fillStyle = C.sash; ctx.fillRect(-58, -420, 116, 18);
  ctx.strokeStyle = C.line; ctx.lineWidth = 2.4; ctx.strokeRect(-58, -420, 116, 18);
  // hanging sash ends
  const e = () => { ctx.beginPath(); ctx.moveTo(10, -404); ctx.lineTo(30, -404); ctx.lineTo(34, -300); ctx.lineTo(22, -292); ctx.lineTo(12, -300); ctx.closePath(); };
  cel(ctx, e, C.sash, "#B98424", C.line, 2.2, -2, 0);
  // brocade dots
  ctx.fillStyle = "rgba(255,220,140,0.55)";
  for (let i = 0; i < 14; i++) { const x = -60 + ((i * 37) % 120), y = -520 + ((i * 53) % 100); ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
}
function necklace(ctx, C, t) {
  for (const [depth, n, r, col] of [[488, 18, 4.4, C.gold], [462, 14, 5.2, C.gem]]) {
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (0.1 + 0.8 * (i / n));
      const x = -Math.cos(a) * 46, y = -546 + Math.sin(a) * (546 - depth);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // pendant
  const sw = Math.sin(t * 1.5) * 1.2;
  ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(sw, -470); ctx.lineTo(10 + sw, -452); ctx.lineTo(sw, -434); ctx.lineTo(-10 + sw, -452); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = C.gem2; ctx.beginPath(); ctx.arc(sw, -452, 4.5, 0, Math.PI * 2); ctx.fill();
}
function shawl(ctx, C, t, front, wind) {
  const sw = Math.sin(t * 1.2) * 6 + wind * (14 + Math.sin(t * 5) * 6);
  if (!front) {
    for (const s of [-1, 1]) {
      const p = () => {
        ctx.beginPath(); ctx.moveTo(s * 70, -534);
        ctx.bezierCurveTo(s * (108 + sw * 0.4), -460, s * (114 + sw), -340, s * (104 + sw * 1.6), -230);
        ctx.lineTo(s * (82 + sw * 1.6), -236);
        ctx.bezierCurveTo(s * (90 + sw), -340, s * 86, -450, s * 52, -520); ctx.closePath();
      };
      cel(ctx, p, C.shawl, C.shawlShade, C.line, 2.6, -4, 0);
    }
    return;
  }
  // over both shoulders
  for (const s of [-1, 1]) {
    const p = () => { ctx.beginPath(); ctx.moveTo(s * 20, -552); ctx.quadraticCurveTo(s * 60, -556, s * 84, -528); ctx.quadraticCurveTo(s * 76, -506, s * 60, -500); ctx.quadraticCurveTo(s * 46, -532, s * 18, -540); ctx.closePath(); };
    cel(ctx, p, C.shawl, C.shawlShade, C.line, 2.4, -2, 0);
  }
}

export function drawKing(ctx, o) {
  const t = o.t ?? 0;
  const s = o.scale ?? 1;
  const C = typeof o.palette === "object" ? o.palette : KING_PALETTES[o.palette || "royal"];
  const P = o.poseObj || (o.pose2 ? blendPose(o.pose, o.pose2, o.poseK ?? 0) : resolvePose(o.pose));
  const E = o.exprObj || (o.expr2 ? blendExpr(o.expr, o.expr2, o.exprK ?? 0) : resolveExpr(o.expr));
  const breath = Math.sin(t * 1.4) * 1.4;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s * (o.dir ?? 1), s);
  if (o.shadow !== false) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 0, 104, 15, 0, 0, Math.PI * 2); ctx.fill();
  }
  hairBack(ctx, C);
  shawl(ctx, C, t, false, o.wind ?? 0);
  feet(ctx, C, [[-26, -1], [26, 1]]);
  arms(ctx, { ...C, sleeve: C.coat, sleeveShade: C.coatShade, cuff: C.trim }, P, 82, t, false, 1.05, o);
  coat(ctx, C, t);
  jamaTop(ctx, C, breath);
  neck(ctx, C);
  necklace(ctx, C, t);
  shawl(ctx, C, t, true, 0);
  ctx.save();
  const tilt = (o.headTilt ?? 0) + Math.sin(t * 0.8) * 0.012;
  ctx.translate(0, -590); ctx.rotate(tilt); ctx.translate(0, 590);
  ears(ctx, C);
  earrings(ctx, t, C.gold, 1.3);
  const fx = (o.turn || 0) * 7;
  cel(ctx, () => headPath(ctx, fx), C.skin, C.skinShade, C.line, 3, -10, -3);
  // tilak
  ctx.fillStyle = "#C8282E"; ctx.beginPath(); ctx.ellipse(fx, -672, 3, 7, 0, 0, Math.PI * 2); ctx.fill();
  drawFace(ctx, C, E, { t, gaze: o.gaze, turn: o.turn, seed: 4, blink: o.blink });
  mustache(ctx, C, E);
  // hair at the temples under the crown
  ctx.fillStyle = C.hair;
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 52, -664); ctx.quadraticCurveTo(sd * 56, -640, sd * 50, -618); ctx.lineTo(sd * 46, -650); ctx.closePath(); ctx.fill(); }
  crown(ctx, C, t, o.crownGlow ?? 0);
  ctx.restore();
  arms(ctx, { ...C, sleeve: C.coat, sleeveShade: C.coatShade, cuff: C.trim }, P, 82, t, true, 1.05, o);
  ctx.restore();
}
