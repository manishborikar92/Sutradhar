/**
 * Sutradhar "storybook" character rig v2 (experimental, lives in build/ only).
 * Hand-drawn style Canvas2D characters with cel shading, an expressive face
 * (eyes with iris + highlights, animated brows/lids/mouth), 2-bone IK arms,
 * blendable poses and expressions, and secondary motion (breath, blink, hair,
 * scarf and earring sway). Fully deterministic: everything derives from t.
 *
 * Local space: feet at (0,0), up is negative y, ~700 units tall at scale 1.
 */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { const c = clamp01(k); return c * c * (3 - 2 * c); };

// ------------------------------------------------------------------ expressions
// brow: raise (+up), furrow (inner down), worry (inner up); eye: open (1 normal),
// lower (lower-lid lift, smiling eyes), closed (meditative arc); mouth: smile (-1..1), open (0..1)
export const EXPR = {
  neutral:    { raise: 0.0, furrow: 0.0, worry: 0.0, open: 0.85, lower: 0.0, closed: 0, smile: 0.1, mouth: 0.0 },
  serene:     { raise: 0.1, furrow: 0.0, worry: 0.1, open: 0.55, lower: 0.15, closed: 0, smile: 0.45, mouth: 0.0 },
  meditate:   { raise: 0.05, furrow: 0.0, worry: 0.05, open: 0.0, lower: 0.0, closed: 1, smile: 0.25, mouth: 0.0 },
  resolve:    { raise: 0.0, furrow: 0.25, worry: 0.0, open: 0.0, lower: 0.0, closed: 1, smile: -0.05, mouth: 0.0 },
  determined: { raise: 0.0, furrow: 0.85, worry: 0.0, open: 0.95, lower: 0.15, closed: 0, smile: -0.2, mouth: 0.0 },
  fierce:     { raise: 0.0, furrow: 1.0, worry: 0.0, open: 1.05, lower: 0.1, closed: 0, smile: -0.35, mouth: 0.15 },
  awe:        { raise: 1.0, furrow: 0.0, worry: 0.3, open: 1.15, lower: 0.0, closed: 0, smile: 0.0, mouth: 0.55 },
  fear:       { raise: 0.7, furrow: 0.2, worry: 0.9, open: 1.1, lower: 0.0, closed: 0, smile: -0.4, mouth: 0.35 },
  joy:        { raise: 0.45, furrow: 0.0, worry: 0.2, open: 0.75, lower: 0.55, closed: 0, smile: 1.0, mouth: 0.45 },
  compassion: { raise: 0.3, furrow: 0.0, worry: 0.45, open: 0.65, lower: 0.25, closed: 0, smile: 0.6, mouth: 0.0 },
  strain:     { raise: 0.2, furrow: 0.9, worry: 0.3, open: 0.0, lower: 0.0, closed: 1, smile: -0.5, mouth: 0.25 },
};
function resolveExpr(e) { return typeof e === "string" ? EXPR[e] || EXPR.neutral : e || EXPR.neutral; }
export function blendExpr(a, b, k) {
  const A = resolveExpr(a), B = resolveExpr(b), out = {};
  for (const key of Object.keys(EXPR.neutral)) out[key] = lerp(A[key] ?? 0, B[key] ?? 0, k);
  return out;
}

// ------------------------------------------------------------------ poses
// Each hand: p = wrist target (local space, screen-left arm L / screen-right arm R),
// curl 0 open .. 1 fist, spread 0..1 finger fan, face 0 side-on .. 1 palm to camera,
// ang = absolute hand angle (null = follow forearm, plus wrist bend wb), pole = elbow hint.
// join = palms pressed together (drawn once between the wrists).
const PI = Math.PI;
export function H(p, curl, spread, face, ang, pole, wb = 0) { return { p, curl, spread, face, ang, pole, wb }; }
export function mirrorHand(h) { return { ...h, p: [-h.p[0], h.p[1]], ang: h.ang == null ? null : PI - h.ang, pole: [-h.pole[0], h.pole[1]], wb: -h.wb }; }
export function sym(L, extra = {}) { return { L, R: mirrorHand(L), join: 0, ...extra }; }
export const POSES = {
  rest:     sym(H([-100, -302], 0.38, 0.15, 0.15, null, [-150, -420], -0.18)),
  namaskar: sym(H([-7, -462], 0, 0, 0, -PI / 2, [-125, -430]), { join: 1 }),
  urdhva:   sym(H([-5, -748], 0, 0, 0, -PI / 2, [-175, -700]), { join: 1 }),
  catch:    sym(H([-150, -800], 0.1, 0.8, 0.7, -PI / 2 - 0.5, [-220, -660])),
  brace:    sym(H([-122, -735], 0.12, 0.85, 0.65, -PI / 2 - 0.42, [-235, -565])),
  abhaya:   { L: H([-118, -372], 0.12, 0.3, 1, PI / 2 + 0.22, [-205, -470]), R: H([104, -578], 0.04, 0.25, 1, -PI / 2 + 0.12, [175, -450]), join: 0 },
  open:     sym(H([-196, -588], 0.08, 0.9, 1, -PI / 2 - 0.62, [-195, -470])),
  awe:      { L: H([-30, -468], 0.55, 0.2, 0.25, -PI / 2 + 0.5, [-135, -420]), R: H([70, -664], 0.12, 0.1, 0.3, PI + 0.06, [165, -560]), join: 0 },
  shield:   sym(H([-95, -610], 0.1, 0.5, 1, -PI / 2 - 0.2, [-175, -480])),
  startle:  sym(H([-118, -606], 0.05, 1, 1, -PI / 2 - 0.35, [-190, -470])),
  heart:    { L: H([-40, -472], 0.18, 0.15, 1, -0.4, [-135, -405]), R: H([30, -492], 0.18, 0.15, 1, PI + 0.45, [135, -415]), join: 0 },
  fists:    sym(H([-104, -312], 0.95, 0.1, 0.1, null, [-160, -420], -0.1)),
  reach:    { L: H([-82, -330], 0.38, 0.15, 0.15, null, [-160, -430], -0.18), R: H([152, -690], 0.1, 0.5, 0.8, -PI / 2 + 0.7, [190, -560]), join: 0 },
};
function resolvePose(p) {
  const P = typeof p === "string" ? POSES[p] || POSES.rest : p || POSES.rest;
  if (P.blended) return P;
  const one = (h) => ({ p: h.p, curl: h.curl, spread: h.spread, face: h.face, angA: h.ang, angB: h.ang, wbA: h.wb, wbB: h.wb, angK: 0, pole: h.pole });
  return { L: one(P.L), R: one(P.R), join: P.join, blended: true };
}
// anticipation + overshoot ease (small, so hands settle instead of sliding)
function easeBack(k) {
  k = clamp01(k);
  const c2 = 0.75 * 1.525;
  return k < 0.5 ? (Math.pow(2 * k, 2) * ((c2 + 1) * 2 * k - c2)) / 2 : (Math.pow(2 * k - 2, 2) * ((c2 + 1) * (k * 2 - 2) + c2) + 2) / 2;
}
const sub = (k, a, b) => clamp01((k - a) / (b - a));
export function blendPose(a, b, k) {
  const A = typeof a === "string" ? POSES[a] || POSES.rest : a || POSES.rest;
  const B = typeof b === "string" ? POSES[b] || POSES.rest : b || POSES.rest;
  k = clamp01(k);
  if (k <= 0) return resolvePose(A);
  if (k >= 1) return resolvePose(B);
  const out = { blended: true };
  const joinToOpen = A.join && !B.join, openToJoin = !A.join && B.join, bothJoin = A.join && B.join;
  for (const [key, side, delay] of [["L", -1, 0], ["R", 1, 0.04]]) {
    const ha = A[key], hb = B[key];
    // the two hands do not move in lockstep: the right one trails a little
    const kk = bothJoin ? k : sub(k, delay, 0.96 + delay);
    let p;
    if (joinToOpen || openToJoin) {
      // joined palms travel together first, then part (or meet first, then travel)
      const midB = [(B.L.p[0] + B.R.p[0]) / 2, (B.L.p[1] + B.R.p[1]) / 2];
      const midA = [(A.L.p[0] + A.R.p[0]) / 2, (A.L.p[1] + A.R.p[1]) / 2];
      if (joinToOpen) {
        const k1 = easeBack(sub(kk, 0, 0.4)), k2 = easeBack(sub(kk, 0.35, 1));
        const c = [lerp(ha.p[0], midA[0] + side * 7, k1), lerp(ha.p[1], Math.max(midA[1] - 55, Math.min(midA[1], midB[1])), k1)];
        p = [lerp(c[0], hb.p[0], k2), lerp(c[1], hb.p[1], k2)];
        const arc = Math.sin(PI * k2) * Math.min(55, 0.22 * Math.hypot(hb.p[0] - c[0], hb.p[1] - c[1]));
        p[0] += side * arc; p[1] -= arc * 0.35;
      } else {
        // hands rise and converge together, meeting as they arrive
        const e = easeBack(kk);
        p = [lerp(ha.p[0], hb.p[0], e), lerp(ha.p[1], hb.p[1], e)];
        const arc = Math.sin(PI * clamp01(e)) * 22;
        p[0] += side * arc;
      }
    } else {
      const e = easeBack(kk);
      p = [lerp(ha.p[0], hb.p[0], e), lerp(ha.p[1], hb.p[1], e)];
      if (!bothJoin) {
        // hands travel on an outward arc, never straight through the body
        const arc = Math.sin(PI * clamp01(e)) * Math.min(60, 0.24 * Math.hypot(hb.p[0] - ha.p[0], hb.p[1] - ha.p[1]));
        p[0] += side * arc; p[1] -= arc * 0.3;
      }
    }
    // fingers and wrist follow through slightly after the arm
    const kf = smooth(sub(kk, 0.15, 1)), kw = easeBack(sub(kk, 0.08, 1));
    out[key] = {
      p, curl: lerp(ha.curl, hb.curl, kf) + Math.sin(PI * kf) * 0.12, spread: lerp(ha.spread, hb.spread, kf), face: lerp(ha.face, hb.face, kf),
      angA: ha.ang, angB: hb.ang, wbA: ha.wb, wbB: hb.wb, angK: kw,
      pole: [lerp(ha.pole[0], hb.pole[0], clamp01(easeBack(kk))), lerp(ha.pole[1], hb.pole[1], clamp01(easeBack(kk)))],
    };
  }
  const jk = joinToOpen ? sub(k, 0, 0.4) : openToJoin ? sub(k, 0.88, 0.97) : 0;
  out.join = bothJoin ? 1 : joinToOpen ? (jk < 0.97 ? 1 : 0) : openToJoin ? (jk > 0.03 ? 1 : 0) : 0;
  return out;
}

// ------------------------------------------------------------------ drawing helpers
function cel(ctx, path, base, shade, outline, lw, lx = -9, ly = -3) {
  ctx.save();
  path(); ctx.fillStyle = shade; ctx.fill();
  ctx.clip();
  ctx.translate(lx, ly);
  path(); ctx.fillStyle = base; ctx.fill();
  ctx.restore();
  if (outline) { path(); ctx.strokeStyle = outline; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.stroke(); }
}
function limb(ctx, pts, widths, base, shade, outline, lw) {
  // pts: [[x,y]...], widths per segment; drawn as round-capped strokes with outline + shade band
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const w = widths[i];
      ctx.beginPath();
      if (pass === 2) {
        const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
        const nx = -dy / L, ny = dx / L;
        const off = w * 0.24;
        ctx.moveTo(x0 + nx * off, y0 + ny * off); ctx.lineTo(x1 + nx * off, y1 + ny * off);
        ctx.strokeStyle = shade; ctx.lineWidth = w * 0.42;
      } else {
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.strokeStyle = pass === 0 ? outline : base;
        ctx.lineWidth = pass === 0 ? w + lw * 2 : w;
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
function ik(sx, sy, tx, ty, l1, l2, bend) {
  let dx = tx - sx, dy = ty - sy;
  let d = Math.hypot(dx, dy);
  const maxD = (l1 + l2) * 0.999;
  if (d > maxD) { tx = sx + (dx / d) * maxD; ty = sy + (dy / d) * maxD; dx = tx - sx; dy = ty - sy; d = maxD; }
  d = Math.max(d, Math.abs(l1 - l2) + 1);
  const a = Math.atan2(dy, dx);
  const cosB = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const b = Math.acos(Math.max(-1, Math.min(1, cosB)));
  const ea = a + bend * b;
  return { ex: sx + Math.cos(ea) * l1, ey: sy + Math.sin(ea) * l1, wx: tx, wy: ty };
}
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
// A shaped hand: palm, four jointed fingers and a thumb, drawn in the hand's own frame
// (origin at the wrist, +x toward the fingertips). tSign puts the thumb on the body side.
function hand(ctx, x, y, ang, Hd, C, s, tSign) {
  const curl = clamp01(Hd.curl), spread = clamp01(Hd.spread), face = clamp01(Hd.face);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const bendIn = curl * (1 - face);            // side view: fingers fold over
  const shorten = 1 - curl * 0.72 * face;      // palm-on view: fingers foreshorten
  const palmLen = 19 - curl * face * 3;
  const palm = () => {
    ctx.beginPath();
    ctx.moveTo(-1, -7.5 * tSign);
    ctx.quadraticCurveTo(palmLen * 0.55, -11.5 * tSign, palmLen, -9.5 * tSign);
    ctx.quadraticCurveTo(palmLen + 3, 0, palmLen, 10.5 * tSign);
    ctx.quadraticCurveTo(palmLen * 0.5, 12 * tSign, -1, 7.5 * tSign);
    ctx.quadraticCurveTo(-4, 0, -1, -7.5 * tSign);
    ctx.closePath();
  };
  // fingers: index (thumb side) .. pinky
  const F = [[7.3, 20.5, 6.1], [2.5, 22.5, 6.3], [-2.4, 21, 6.0], [-7.0, 16.5, 5.4]];
  const fingers = F.map(([yy, L, w], i) => {
    const base = [palmLen - (i === 3 ? 2.5 : 0.5), yy * tSign];
    const fan = tSign * spread * 0.17 * (1.5 - i);
    const len = L * shorten;
    const a1 = fan + tSign * bendIn * 1.25, a2 = a1 + tSign * bendIn * 1.45;
    const j = [base[0] + Math.cos(a1) * len * 0.56, base[1] + Math.sin(a1) * len * 0.56];
    const tip = [j[0] + Math.cos(a2) * len * 0.44, j[1] + Math.sin(a2) * len * 0.44];
    return { pts: [base, j, tip], w };
  });
  const ta = tSign * (1.0 - curl * 0.65 - face * 0.15);
  const tb = [4, 8 * tSign], tj = [tb[0] + Math.cos(ta) * 9, tb[1] + Math.sin(ta) * 9];
  const ta2 = ta - tSign * (0.35 + curl * 0.5);
  const thumb = { pts: [tb, tj, [tj[0] + Math.cos(ta2) * 8.5, tj[1] + Math.sin(ta2) * 8.5]], w: 6.8 };
  const stroke = (f, w, col) => { ctx.beginPath(); ctx.moveTo(...f.pts[0]); ctx.lineTo(...f.pts[1]); ctx.lineTo(...f.pts[2]); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  // silhouette outline
  palm(); ctx.strokeStyle = C.line; ctx.lineWidth = 5; ctx.stroke();
  for (const f of [...fingers, thumb]) stroke(f, f.w + 5, C.line);
  // palm fill with a cel shade on the far side
  cel(ctx, palm, C.skin, C.skinShade, null, 0, -3, 3 * tSign);
  // fingers, pinky first so each overlaps the next with a thin line between
  for (let i = 3; i >= 0; i--) { const f = fingers[i]; stroke(f, f.w + 2.2, C.line); stroke(f, f.w, C.skin); }
  if (curl < 0.6) {
    // hide finger roots inside the palm
    ctx.save(); palm(); ctx.clip(); ctx.fillStyle = C.skin; ctx.fillRect(-6, -14, palmLen - 2, 28);
    ctx.fillStyle = C.skinShade; ctx.globalAlpha = 0.55; ctx.fillRect(-6, -14 * tSign, palmLen - 2, 7 * tSign); ctx.restore();
  }
  // knuckle crease / palm line
  ctx.strokeStyle = C.skinShade; ctx.lineWidth = 1.6;
  if (face > 0.55) { ctx.beginPath(); ctx.moveTo(5, -5 * tSign); ctx.quadraticCurveTo(11, 3 * tSign, palmLen - 3, 6 * tSign); ctx.stroke(); }
  // thumb on top
  stroke(thumb, thumb.w + 2.2, C.line); stroke(thumb, thumb.w, C.skin);
  ctx.restore();
}
function joinedPalms(ctx, x, y, C, ang = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.bezierCurveTo(9, -50, 16, -30, 16, -6);
    ctx.bezierCurveTo(16, 8, 12, 18, 9, 22);
    ctx.lineTo(-9, 22);
    ctx.bezierCurveTo(-12, 18, -16, 8, -16, -6);
    ctx.bezierCurveTo(-16, -30, -9, -50, 0, -50);
    ctx.closePath();
  };
  cel(ctx, path, C.skin, C.skinShade, C.line, 3, -4, -2);
  ctx.strokeStyle = C.line; ctx.lineCap = "round";
  ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(0, 14); ctx.stroke();
  // finger separations on the near hand
  ctx.lineWidth = 1.2; ctx.strokeStyle = C.skinShade;
  for (const yy of [-34, -22, -11]) { ctx.beginPath(); ctx.moveTo(2, yy); ctx.quadraticCurveTo(9, yy - 3, 14, yy - 1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-2, yy); ctx.quadraticCurveTo(-9, yy - 3, -14, yy - 1); ctx.stroke(); }
  // thumbs folded in front
  ctx.fillStyle = C.skin; ctx.strokeStyle = C.line; ctx.lineWidth = 2.4;
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 5.5, 2, 4.2, 12, sd * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function blinkAmt(t, seed) {
  // deterministic blinks: one every ~3.1-4.6 s, 0.16 s long
  const period = 3.1 + (seed % 7) * 0.22;
  const ph = ((t + seed * 0.731) % period + period) % period;
  const d = 0.16;
  if (ph > d) return 0;
  const k = ph / d;
  return Math.sin(k * Math.PI);
}

// ------------------------------------------------------------------ face
function drawFace(ctx, C, E, o) {
  const t = o.t;
  const blink = o.blink === false ? 0 : blinkAmt(t, o.seed || 3);
  const turn = o.turn || 0; // -1..1 fake head turn
  const gx = (o.gaze ? o.gaze[0] : 0) * 5 + turn * 3, gy = (o.gaze ? o.gaze[1] : 0) * 4;
  const fx = turn * 7;
  // ---- eyes
  const open = Math.max(0, E.open * (1 - blink));
  const closed = Math.max(E.closed, open < 0.06 ? 1 : 0);
  for (const side of [-1, 1]) {
    const ex = side * 22 + fx, ey = -630;
    const w = 15.5;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(side, 1);
    const gxs = gx * side;
    if (closed >= 0.5 || open < 0.06) {
      // closed lid: gentle downward arc with lashes
      ctx.strokeStyle = C.line; ctx.lineWidth = 3.6; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-w, -1); ctx.quadraticCurveTo(0, 7, w, -1);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w, -1); ctx.lineTo(w + 5, -4); ctx.stroke();
      ctx.restore();
      continue;
    }
    const up = 10.5 * open, lo = 5.5 * (1 - E.lower * 0.8);
    const eyePath = () => {
      ctx.beginPath();
      ctx.moveTo(-w, 1);
      ctx.bezierCurveTo(-w * 0.55, -up * 1.15, w * 0.45, -up * 1.2, w, -1.5);
      ctx.bezierCurveTo(w * 0.5, lo * 1.15, -w * 0.5, lo * 1.2, -w, 1);
      ctx.closePath();
    };
    eyePath();
    ctx.fillStyle = "#FFF9F1";
    ctx.fill();
    ctx.save();
    eyePath(); ctx.clip();
    // iris + pupil + highlights
    const ir = 8.2;
    ctx.fillStyle = C.iris;
    ctx.beginPath(); ctx.arc(gxs, gy + 0.5, ir, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.irisLight;
    ctx.beginPath(); ctx.arc(gxs + 1.5 * side, gy + 3.2, ir * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0E0A10";
    ctx.beginPath(); ctx.arc(gxs, gy + 0.5, ir * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath(); ctx.arc(gxs - 3 * side, gy - 2.6, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gxs + 3.2 * side, gy + 3.2, 1.2, 0, Math.PI * 2); ctx.fill();
    // upper lid shadow
    ctx.fillStyle = "rgba(60,30,40,0.18)";
    ctx.fillRect(-w, -up - 4, w * 2, 5);
    ctx.restore();
    // kajal upper lid line with wing
    ctx.strokeStyle = C.line; ctx.lineCap = "round";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-w - 0.5, 1);
    ctx.bezierCurveTo(-w * 0.55, -up * 1.15, w * 0.45, -up * 1.2, w, -1.5);
    ctx.lineTo(w + 5, -4.5);
    ctx.stroke();
    // inner wing for left eye mirrored
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-w * 0.8, 2.5 + lo * 0.2);
    ctx.bezierCurveTo(-w * 0.5, lo * 1.2, w * 0.5, lo * 1.15, w * 0.85, 0);
    ctx.stroke();
    // lid crease
    ctx.strokeStyle = C.crease; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-w * 0.7, -up * 1.1 - 4); ctx.quadraticCurveTo(0, -up * 1.35 - 6, w * 0.75, -up * 0.9 - 5); ctx.stroke();
    ctx.restore();
  }
  // ---- brows
  for (const side of [-1, 1]) {
    const bx = side * 22 + fx, by = -652 - E.raise * 7;
    const innerDy = E.furrow * 6 - E.worry * 7;
    const outerDy = -E.furrow * 1.5 + E.worry * 2.5;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = C.brow;
    ctx.beginPath();
    const ix = -side * 15, ox = side * 17;
    ctx.moveTo(ix, innerDy + 2);
    ctx.quadraticCurveTo(side * 2, -6 + innerDy * 0.4, ox, outerDy + 1);
    ctx.quadraticCurveTo(side * 2, -1.5 + innerDy * 0.4, ix, innerDy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (E.furrow > 0.5) {
    ctx.strokeStyle = C.crease; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4 + fx, -650); ctx.lineTo(-3 + fx, -641); ctx.moveTo(4 + fx, -650); ctx.lineTo(3 + fx, -641); ctx.stroke();
  }
  // ---- nose
  ctx.strokeStyle = C.noseLine; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(3 + fx * 1.2, -628);
  ctx.quadraticCurveTo(6 + fx * 1.3, -612, 7 + fx * 1.3, -607);
  ctx.quadraticCurveTo(2 + fx * 1.3, -603, -5 + fx * 1.3, -606);
  ctx.stroke();
  ctx.fillStyle = C.skinShade;
  ctx.beginPath(); ctx.ellipse(-2 + fx * 1.3, -606, 3.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();
  // ---- mouth
  const mx = fx * 1.2, my = -591;
  const mw = 13 + E.smile * 2.5 + E.mouth * 2;
  const corner = -E.smile * 4.5;
  const op = E.mouth * 12;
  ctx.save();
  ctx.translate(mx, my);
  if (op > 1.2) {
    const mp = () => {
      ctx.beginPath();
      ctx.moveTo(-mw, corner);
      ctx.quadraticCurveTo(0, -2 - E.smile * 1.5, mw, corner);
      ctx.quadraticCurveTo(0, op * 1.25 + E.smile * 3, -mw, corner);
      ctx.closePath();
    };
    mp(); ctx.fillStyle = "#4A1A22"; ctx.fill();
    ctx.save(); mp(); ctx.clip();
    if (E.smile > 0.3) { ctx.fillStyle = "#FFF8F0"; ctx.fillRect(-mw, -4, mw * 2, 5 + op * 0.25); }
    ctx.fillStyle = "#C8606A"; ctx.beginPath(); ctx.ellipse(0, op * 1.1, mw * 0.55, op * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    mp(); ctx.strokeStyle = C.line; ctx.lineWidth = 2.2; ctx.stroke();
  } else {
    // closed lips
    ctx.fillStyle = C.lip;
    ctx.beginPath();
    ctx.moveTo(-mw, corner);
    ctx.quadraticCurveTo(-4, -4, 0, -2.5); ctx.quadraticCurveTo(4, -4, mw, corner);
    ctx.quadraticCurveTo(0, 6.5 + E.smile * 1.5, -mw, corner);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.line; ctx.lineWidth = 2.3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-mw - 1, corner); ctx.quadraticCurveTo(0, 1.5 + E.smile * 2.2, mw + 1, corner); ctx.stroke();
    if (E.smile > 0.25) {
      ctx.lineWidth = 1.5; ctx.strokeStyle = C.crease;
      ctx.beginPath(); ctx.moveTo(-mw - 3, corner - 3); ctx.quadraticCurveTo(-mw - 5, corner, -mw - 3, corner + 3);
      ctx.moveTo(mw + 3, corner - 3); ctx.quadraticCurveTo(mw + 5, corner, mw + 3, corner + 3); ctx.stroke();
    }
  }
  ctx.restore();
  // cheeks
  if (C.blush) {
    ctx.fillStyle = C.blush;
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 31 + fx, -608, 9, 5, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}

function headPath(ctx, fx = 0) {
  ctx.beginPath();
  ctx.moveTo(0 + fx * 0.3, -706);
  ctx.bezierCurveTo(34, -706, 52, -682, 51, -648);
  ctx.bezierCurveTo(50, -618, 44, -598, 30, -582);
  ctx.bezierCurveTo(20, -570, 8 + fx, -565, 0 + fx, -565);
  ctx.bezierCurveTo(-8 + fx, -565, -20, -570, -30, -582);
  ctx.bezierCurveTo(-44, -598, -50, -618, -51, -648);
  ctx.bezierCurveTo(-52, -682, -34, -706, 0 + fx * 0.3, -706);
  ctx.closePath();
}

function earrings(ctx, t, col, sway = 1) {
  for (const side of [-1, 1]) {
    const a = Math.sin(t * 2.3 + side) * 0.12 * sway;
    ctx.save();
    ctx.translate(side * 50, -615);
    ctx.rotate(a);
    ctx.strokeStyle = col; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 10, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 19, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
function ears(ctx, C) {
  for (const side of [-1, 1]) {
    const p = () => { ctx.beginPath(); ctx.ellipse(side * 50, -630, 8, 15, side * 0.15, 0, Math.PI * 2); };
    cel(ctx, p, C.skin, C.skinShade, C.line, 2.6, -2, 0);
  }
}

// ------------------------------------------------------------------ body pieces
function neck(ctx, C) {
  const p = () => { ctx.beginPath(); ctx.moveTo(-17, -590); ctx.lineTo(-19, -540); ctx.lineTo(19, -540); ctx.lineTo(17, -590); ctx.closePath(); };
  cel(ctx, p, C.skin, C.skinShade, C.line, 3, -6, 0);
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.ellipse(0, -580, 20, 9, 0, 0, Math.PI); ctx.fill();
}
function torsoPath(ctx, sh, waist, hip, breath) {
  const by = breath;
  ctx.beginPath();
  ctx.moveTo(-18, -552);
  ctx.bezierCurveTo(-40, -548 - by, -sh + 6, -548 - by, -sh, -526 - by);
  ctx.bezierCurveTo(-sh - 4, -505, -sh + 6, -480, -sh + 12, -462);
  ctx.bezierCurveTo(-waist - 6, -440, -waist, -420, -waist, -400);
  ctx.lineTo(-hip, -352);
  ctx.lineTo(hip, -352);
  ctx.lineTo(waist, -400);
  ctx.bezierCurveTo(waist, -420, waist + 6, -440, sh - 12, -462);
  ctx.bezierCurveTo(sh - 6, -480, sh + 4, -505, sh, -526 - by);
  ctx.bezierCurveTo(sh - 6, -548 - by, 40, -548 - by, 18, -552);
  ctx.closePath();
}
function torsoDetail(ctx, C, sh) {
  ctx.strokeStyle = C.crease; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-sh * 0.62, -492); ctx.quadraticCurveTo(-sh * 0.3, -474, -4, -486);
  ctx.moveTo(sh * 0.62, -492); ctx.quadraticCurveTo(sh * 0.3, -474, 4, -486);
  ctx.moveTo(0, -470); ctx.lineTo(0, -440);
  ctx.moveTo(-14, -446); ctx.quadraticCurveTo(0, -440, 14, -446);
  ctx.stroke();
  ctx.fillStyle = C.crease;
  ctx.beginPath(); ctx.ellipse(0, -414, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  // collarbones
  ctx.beginPath(); ctx.moveTo(-14, -536); ctx.quadraticCurveTo(-34, -534, -48, -540);
  ctx.moveTo(14, -536); ctx.quadraticCurveTo(34, -534, 48, -540); ctx.stroke();
}
function mala(ctx, t, col, col2, depth = 470, beads = 26) {
  const sw = Math.sin(t * 1.4) * 1.5;
  for (let i = 0; i <= beads; i++) {
    const a = Math.PI * (0.06 + 0.88 * (i / beads));
    const x = -Math.cos(a) * 44 + sw * Math.sin(a);
    const y = -548 + Math.sin(a) * (548 - depth);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col2; ctx.beginPath(); ctx.arc(x - 1.3, y - 1.3, 1.5, 0, Math.PI * 2); ctx.fill();
  }
}
function feet(ctx, C, xs) {
  for (const [x, flip] of xs) {
    const p = () => { ctx.beginPath(); ctx.moveTo(x - 10 * flip, -22); ctx.quadraticCurveTo(x + 30 * flip, -18, x + 30 * flip, -4); ctx.lineTo(x - 13 * flip, -2); ctx.quadraticCurveTo(x - 16 * flip, -14, x - 10 * flip, -22); ctx.closePath(); };
    cel(ctx, p, C.skin, C.skinShade, C.line, 2.8, -3, -2);
  }
}

function arms(ctx, C, P, sh, t, front, armW = 1, o = {}) {
  const sY = -528;
  const res = [];
  const off = o.handOff || {};
  // shared drift for joined palms so they stay pressed together
  const jd = [Math.sin(t * 0.8) * 2.5, Math.sin(t * 1.3 + 0.6) * 3];
  for (const [key, side] of [["L", -1], ["R", 1]]) {
    const h = P[key];
    const sx = side * (sh - 10);
    // small living drift: two slow waves per hand, quieter when palms are joined
    const dx = P.join ? jd[0] : Math.sin(t * 0.9 + side * 1.7) * 3.5 + Math.sin(t * 2.1 + side) * 1.2;
    const dy = P.join ? jd[1] : Math.sin(t * 1.2 + side * 0.9) * 4 + Math.sin(t * 2.7 + side * 2) * 1.3;
    const ho = off[key] || [0, 0];
    const tx = h.p[0] + dx + ho[0], ty = h.p[1] + dy + ho[1];
    const j1 = ik(sx, sY, tx, ty, 128, 118, 1), j2 = ik(sx, sY, tx, ty, 128, 118, -1);
    // elbow nearest its pole, with a little gravity so an ambiguous elbow hangs low
    const d = (j) => Math.hypot(j.ex - h.pole[0], j.ey - h.pole[1]) - 0.5 * j.ey;
    const j = d(j1) <= d(j2) ? j1 : j2;
    const fore = Math.atan2(j.wy - j.ey, j.wx - j.ex);
    const a0 = h.angA == null ? fore + h.wbA : h.angA, a1 = h.angB == null ? fore + h.wbB : h.angB;
    const ang = a0 + angDiff(a0, a1) * h.angK + Math.sin(t * 1.1 + side * 2) * 0.05;
    res.push({ key, side, sx, ...j, ang, h });
  }
  // motion smear: where the wrist was a moment ago (o.prevPose), for fast moves
  if (o.prevPose && !P.join) {
    for (const r of res) {
      const hp = o.prevPose[r.key]; const ho = off[r.key] || [0, 0];
      const px = hp.p[0] + ho[0], py = hp.p[1] + ho[1];
      const dist = Math.hypot(r.wx - px, r.wy - py);
      r.smear = dist > 16 ? { px, py, a: Math.min(1, (dist - 16) / 60) } : null;
    }
  }
  const isFront = (r) => !!(P.join || Math.abs(r.wx) < 70 || r.wy < -600);
  for (const r of res) {
    if (isFront(r) !== front) continue;
    limb(ctx, [[r.sx, sY], [r.ex, r.ey], [r.wx, r.wy]], [30 * armW, 23 * armW], C.skin, C.skinShade, C.line, 3);
    if (C.band) {
      const bx = lerp(r.sx, r.ex, 0.55), by = lerp(sY, r.ey, 0.55);
      const a = Math.atan2(r.ey - sY, r.ex - r.sx) + Math.PI / 2;
      ctx.strokeStyle = C.band; ctx.lineWidth = 6; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(bx + Math.cos(a) * 15, by + Math.sin(a) * 15); ctx.lineTo(bx - Math.cos(a) * 15, by - Math.sin(a) * 15); ctx.stroke();
      const wx = lerp(r.ex, r.wx, 0.86), wy = lerp(r.ey, r.wy, 0.86);
      const a2 = Math.atan2(r.wy - r.ey, r.wx - r.ex) + Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(wx + Math.cos(a2) * 12, wy + Math.sin(a2) * 12); ctx.lineTo(wx - Math.cos(a2) * 12, wy - Math.sin(a2) * 12); ctx.stroke();
    }
    if (P.join) continue;
    if (r.smear) {
      // tapered streak behind the hand, in the skin colour
      const { px, py, a } = r.smear;
      const dx = r.wx - px, dy = r.wy - py, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const w = 20 * armW;
      ctx.save();
      ctx.globalAlpha = 0.55 * a;
      ctx.fillStyle = C.skin;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(r.wx + nx * w, r.wy + ny * w); ctx.lineTo(r.wx - nx * w, r.wy - ny * w); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.25 * a; ctx.strokeStyle = C.line; ctx.lineWidth = 2;
      for (const f of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(lerp(px, r.wx, 0.15) + nx * w * f * 0.4, lerp(py, r.wy, 0.15) + ny * w * f * 0.4); ctx.lineTo(r.wx + nx * w * f, r.wy + ny * w * f); ctx.stroke(); }
      ctx.restore();
    }
    // thumb toward the body's centre line (slightly upward when the hand is level)
    const px = -Math.sin(r.ang), py = Math.cos(r.ang);
    const tSign = px * -r.side + py * -0.35 >= 0 ? 1 : -1;
    const fl = { curl: r.h.curl + Math.sin(t * 1.3 + r.side) * 0.04, spread: r.h.spread, face: r.h.face };
    hand(ctx, r.wx, r.wy, r.ang, fl, C, 1.12, tSign);
  }
  if (front && P.join) {
    const L = res[0], R = res[1];
    const up = (L.wy + R.wy) / 2 < -700;
    joinedPalms(ctx, (L.wx + R.wx) / 2, (L.wy + R.wy) / 2 + (up ? -12 : 6), C, 0);
  }
  return res;
}

// ------------------------------------------------------------------ SHIVA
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
  ctx.fillStyle = "rgba(40,70,160,0.45)";
  ctx.beginPath(); ctx.ellipse(0, -556, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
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
