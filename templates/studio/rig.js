/**
 * Sutradhar Studio character rig: storybook-style Canvas2D characters with cel
 * shading, an expressive face (iris + highlights, animated brows, lids and mouth),
 * shaped five-finger hands, 2-bone IK arms with elbow pole hints, blendable poses
 * and expressions, acting tracks, and secondary motion (breath, blink, hair,
 * scarf and earring sway). Fully deterministic: everything derives from t.
 *
 * Local space: feet at (0,0), up is negative y, ~700 units tall at scale 1.
 * New characters: build them from the exported parts, like characters/shiva.js.
 */

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { const c = clamp01(k); return c * c * (3 - 2 * c); };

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
export function resolveExpr(e) { return typeof e === "string" ? EXPR[e] || EXPR.neutral : e || EXPR.neutral; }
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
export const PI = Math.PI;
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
export function resolvePose(p) {
  const P = typeof p === "string" ? POSES[p] || POSES.rest : p || POSES.rest;
  if (P.blended) return P;
  const one = (h) => ({ p: h.p, curl: h.curl, spread: h.spread, face: h.face, angA: h.ang, angB: h.ang, wbA: h.wb, wbB: h.wb, angK: 0, pole: h.pole });
  return { L: one(P.L), R: one(P.R), join: P.join, blended: true };
}
// anticipation + overshoot ease (small, so hands settle instead of sliding)
export function easeBack(k) {
  k = clamp01(k);
  const c2 = 0.75 * 1.525;
  return k < 0.5 ? (Math.pow(2 * k, 2) * ((c2 + 1) * 2 * k - c2)) / 2 : (Math.pow(2 * k - 2, 2) * ((c2 + 1) * (k * 2 - 2) + c2) + 2) / 2;
}
export const sub = (k, a, b) => clamp01((k - a) / (b - a));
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
export function cel(ctx, path, base, shade, outline, lw, lx = -9, ly = -3) {
  ctx.save();
  path(); ctx.fillStyle = shade; ctx.fill();
  ctx.clip();
  ctx.translate(lx, ly);
  path(); ctx.fillStyle = base; ctx.fill();
  ctx.restore();
  if (outline) { path(); ctx.strokeStyle = outline; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.stroke(); }
}
export function limb(ctx, pts, widths, base, shade, outline, lw) {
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
export function ik(sx, sy, tx, ty, l1, l2, bend) {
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
export const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
// A shaped hand: palm, four jointed fingers and a thumb, drawn in the hand's own frame
// (origin at the wrist, +x toward the fingertips). tSign puts the thumb on the body side.
export function hand(ctx, x, y, ang, Hd, C, s, tSign) {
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
export function joinedPalms(ctx, x, y, C, ang = 0) {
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
export function blinkAmt(t, seed) {
  // deterministic blinks: one every ~3.1-4.6 s, 0.16 s long
  const period = 3.1 + (seed % 7) * 0.22;
  const ph = ((t + seed * 0.731) % period + period) % period;
  const d = 0.16;
  if (ph > d) return 0;
  const k = ph / d;
  return Math.sin(k * Math.PI);
}

// ------------------------------------------------------------------ face
export function drawFace(ctx, C, E, o) {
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

export function headPath(ctx, fx = 0) {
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

export function earrings(ctx, t, col, sway = 1) {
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
export function ears(ctx, C) {
  for (const side of [-1, 1]) {
    const p = () => { ctx.beginPath(); ctx.ellipse(side * 50, -630, 8, 15, side * 0.15, 0, Math.PI * 2); };
    cel(ctx, p, C.skin, C.skinShade, C.line, 2.6, -2, 0);
  }
}

// ------------------------------------------------------------------ body pieces
export function neck(ctx, C) {
  const p = () => { ctx.beginPath(); ctx.moveTo(-17, -590); ctx.lineTo(-19, -540); ctx.lineTo(19, -540); ctx.lineTo(17, -590); ctx.closePath(); };
  cel(ctx, p, C.skin, C.skinShade, C.line, 3, -6, 0);
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.ellipse(0, -580, 20, 9, 0, 0, Math.PI); ctx.fill();
}
export function torsoPath(ctx, sh, waist, hip, breath) {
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
export function torsoDetail(ctx, C, sh) {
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
export function mala(ctx, t, col, col2, depth = 470, beads = 26) {
  const sw = Math.sin(t * 1.4) * 1.5;
  for (let i = 0; i <= beads; i++) {
    const a = Math.PI * (0.06 + 0.88 * (i / beads));
    const x = -Math.cos(a) * 44 + sw * Math.sin(a);
    const y = -548 + Math.sin(a) * (548 - depth);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col2; ctx.beginPath(); ctx.arc(x - 1.3, y - 1.3, 1.5, 0, Math.PI * 2); ctx.fill();
  }
}
export function feet(ctx, C, xs) {
  for (const [x, flip] of xs) {
    const p = () => { ctx.beginPath(); ctx.moveTo(x - 10 * flip, -22); ctx.quadraticCurveTo(x + 30 * flip, -18, x + 30 * flip, -4); ctx.lineTo(x - 13 * flip, -2); ctx.quadraticCurveTo(x - 16 * flip, -14, x - 10 * flip, -22); ctx.closePath(); };
    cel(ctx, p, C.skin, C.skinShade, C.line, 2.8, -3, -2);
  }
}

export function arms(ctx, C, P, sh, t, front, armW = 1, o = {}) {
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
    // C.sleeve (optional): costume sleeves to the wrist, hands stay skin
    limb(ctx, [[r.sx, sY], [r.ex, r.ey], [r.wx, r.wy]], [30 * armW, 23 * armW], C.sleeve || C.skin, C.sleeveShade || C.skinShade, C.line, 3);
    if (C.sleeve && C.cuff) {
      const a2 = Math.atan2(r.wy - r.ey, r.wx - r.ex) + Math.PI / 2, wx = lerp(r.ex, r.wx, 0.9), wy = lerp(r.ey, r.wy, 0.9);
      ctx.strokeStyle = C.cuff; ctx.lineWidth = 8; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(wx + Math.cos(a2) * 13, wy + Math.sin(a2) * 13); ctx.lineTo(wx - Math.cos(a2) * 13, wy - Math.sin(a2) * 13); ctx.stroke();
    }
    if (C.band && !C.sleeve) {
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

// ------------------------------------------------------------------ acting tracks
const rampK = (t, a, b) => clamp01((t - a) / (b - a));
/**
 * Gesture track for a character: keys = [[start, end, pose], ...] in shot-local
 * seconds. The body moves into each pose over its window (with anticipation,
 * arcs and follow-through from blendPose) and holds it until the next key.
 */
export function poseTrack(keys, lt) {
  let i = 0;
  while (i + 1 < keys.length && lt >= keys[i + 1][0]) i++;
  const [a, b, pose] = keys[i];
  const prev = i > 0 ? keys[i - 1][2] : pose;
  return blendPose(prev, pose, b > a ? rampK(lt, a, b) : 1);
}
/** Pose now plus a moment ago, which the rig uses for motion smears on fast moves. */
export const acting = (keys, lt) => ({ poseObj: poseTrack(keys, lt), prevPose: poseTrack(keys, lt - 0.05) });
