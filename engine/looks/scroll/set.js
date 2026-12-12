/**
 * The scroll look's set: painted in flat colour and black line on the cloth, at world px from
 * blocking fields in metres. Each draw(P, p, x, y, t, env) puts the piece's base at (x, y).
 *
 *   pavilion   a palace pavilion: two columns, a cusped arch, a dome and its finial
 *   throne     a king's seat (gaddi): a low platform, a bolster at the back, a cloth over it
 *   balance    a royal balance (tula): a post, a beam that tips (p.tilt keyed, radians, + left
 *              pan down), chains and two pans; panAt(p, t, side) says where a pan's floor is
 *   tree       a phad tree: a trunk and a round crown of leaf clusters
 *   divider    the painted border between two panels of the scroll
 *   mountain   a phad mountain: rounded rocks piled to a flat top, tufts of green, a tree or two;
 *              p.rise (keyed 0..1) lifts it out of the ground or the sea, p.shake (keyed metres)
 *              makes it tremble, p.gold paints gold through its heart; topAt(p, t) is its top
 *   fort       a golden city on its island: walls with battlements, gates and domed towers
 *   backdrop   the cloth's own strewn flowers, so no part of it is left empty
 *   ground     a green band edged with dots and flowers, or (ground.kind "sea") the painted sea:
 *              rows of curling waves with fish among them

 */
import { prng } from "../../core.js";
import { m, registerScale, keyed } from "../../world.js";
import { COLORS, color, css, shade, tint, fill, outline, dots, flower } from "./look.js";

// ------------------------------------------------------------------ architecture
export function pavilion(P, p, x, y) {
  const w = m(p.w ?? 3.2), h = m(p.h ?? 4.2), col = m(0.22), a = color(p.rgb ?? "vermilion");
  const top = y - h * 0.62;
  // the back wall: a dotted field of the cloth's red
  fill(P, [[x - w / 2, y], [x - w / 2, top], [x + w / 2, top], [x + w / 2, y]], shade(a, 0.92), { sharp: true });
  P.save(); P.beginPath(); P.rect(x - w / 2, top, w, y - top); P.clip();
  for (let yy = top + 40; yy < y; yy += 60) dots(P, [[x - w / 2, yy], [x + w / 2, yy]], COLORS.yellow, 46, 5);
  P.restore();
  // the cusped arch under the cornice
  const ay = top + m(0.5);
  P.beginPath(); P.moveTo(x - w / 2 + col, y); P.lineTo(x - w / 2 + col, ay);
  const n = 7;
  for (let i = 0; i < n; i++) { const x0 = x - w / 2 + col + ((w - 2 * col) * i) / n, x1 = x - w / 2 + col + ((w - 2 * col) * (i + 1)) / n; P.quadraticCurveTo((x0 + x1) / 2, ay - m(i === 3 ? 0.34 : 0.16), x1, ay); }
  P.lineTo(x + w / 2 - col, y); P.closePath(); P.fillStyle = css(COLORS.cloth); P.fill(); outline(P, 6);
  // columns, the cornice, the dome and its finial
  for (const cx of [x - w / 2 + col / 2, x + w / 2 - col / 2]) {
    fill(P, [[cx - col / 2, y], [cx - col / 2, top], [cx + col / 2, top], [cx + col / 2, y]], COLORS.yellow, { sharp: true });
    dots(P, [[cx, y - 20], [cx, top + 20]], COLORS.vermilion, 34, 5);
  }
  fill(P, [[x - w / 2 - 30, top + 30], [x - w / 2 - 30, top - 40], [x + w / 2 + 30, top - 40], [x + w / 2 + 30, top + 30]], COLORS.green, { sharp: true });
  dots(P, [[x - w / 2 - 10, top - 5], [x + w / 2 + 10, top - 5]], COLORS.white, 30, 6);
  const dy = top - 40, dr = w * 0.3;
  fill(P, [[x - dr, dy], [x - dr * 0.95, dy - dr * 0.5], [x - dr * 0.6, dy - dr * 0.95], [x, dy - dr * 1.15], [x + dr * 0.6, dy - dr * 0.95], [x + dr * 0.95, dy - dr * 0.5], [x + dr, dy]], COLORS.white);
  fill(P, [[x - 10, dy - dr * 1.1], [x, dy - dr * 1.1 - m(0.45)], [x + 10, dy - dr * 1.1]], COLORS.gold, { sharp: true, line: 4 });
}

export function throne(P, p, x, y) {
  const w = m(p.w ?? 1.1), h = m(p.seat ?? 0.42), cl = color(p.rgb ?? "green");
  for (const lx of [x - w / 2 + 20, x + w / 2 - 20]) fill(P, [[lx - 14, y], [lx - 14, y - h], [lx + 14, y - h], [lx + 14, y]], COLORS.gold, { sharp: true, line: 4 });
  fill(P, [[x - w / 2 - 20, y - h + 26], [x - w / 2 - 20, y - h - 10], [x + w / 2 + 20, y - h - 10], [x + w / 2 + 20, y - h + 26]], cl, { sharp: true });
  dots(P, [[x - w / 2, y - h + 8], [x + w / 2, y - h + 8]], COLORS.yellow, 24, 5);
  // the cloth hanging over the front of the seat, its hem scalloped
  const fy = y - h + 26, n = 6;
  P.beginPath(); P.moveTo(x - w / 2 - 20, fy);
  for (let i = 0; i < n; i++) { const x0 = x - w / 2 - 20 + ((w + 40) * i) / n, x1 = x - w / 2 - 20 + ((w + 40) * (i + 1)) / n; P.quadraticCurveTo((x0 + x1) / 2, fy + m(0.18), x1, fy); }
  P.closePath(); P.fillStyle = css(COLORS.vermilion); P.fill(); outline(P, 4);
  // the round bolster at the back
  const bx = x - (p.face === "left" ? -1 : 1) * (w / 2 - 10);
  P.beginPath(); P.ellipse(bx, y - h - 60, 46, 62, 0, 0, 7); P.fillStyle = css(COLORS.ochre); P.fill(); outline(P, 5);
  dots(P, [[bx, y - h - 110], [bx, y - h - 10]], COLORS.vermilion, 20, 5);
}

// ------------------------------------------------------------------ the balance
const BAL = (p) => ({ post: m(p.h ?? 2.6), half: m(p.half ?? 0.95), chain: m(p.chain ?? 1.2), pan: m(p.pan ?? 0.42) });
/** Where a pan's floor hangs at time t: side -1 the left pan, +1 the right. World px [x, y]. */
export function panAt(p, t, side, x = m(p.x), y = -m(p.y ?? 0)) {
  const b = BAL(p), a = keyed(p.tilt, t, 0);
  const end = [x + side * b.half * Math.cos(a), y - b.post + 40 + side * -b.half * Math.sin(a)];
  return [end[0], end[1] + b.chain];
}
export function balance(P, p, x, y, t) {
  const b = BAL(p), a = keyed(p.tilt, t, 0), top = y - b.post + 40;
  // the base and the post, a gold finial at the top
  fill(P, [[x - 120, y], [x - 70, y - 50], [x + 70, y - 50], [x + 120, y]], COLORS.brown, { sharp: true });
  fill(P, [[x - 18, y - 50], [x - 18, y - b.post], [x + 18, y - b.post], [x + 18, y - 50]], COLORS.ochre, { sharp: true });
  dots(P, [[x, y - 70], [x, y - b.post + 70]], COLORS.vermilion, 40, 5);
  fill(P, [[x - 26, y - b.post], [x, y - b.post - 70], [x + 26, y - b.post]], COLORS.gold, { line: 4 });
  // the beam, pivoting at the top of the post
  P.save(); P.translate(x, top); P.rotate(-a);
  fill(P, [[-b.half - 20, -12], [b.half + 20, -12], [b.half + 20, 12], [-b.half - 20, 12]], COLORS.gold, { sharp: true });
  for (const s of [-1, 1]) { P.beginPath(); P.arc(s * b.half, 0, 14, 0, 7); P.fillStyle = css(COLORS.vermilion); P.fill(); outline(P, 4); }
  P.restore();
  P.beginPath(); P.arc(x, top, 18, 0, 7); P.fillStyle = css(COLORS.vermilion); P.fill(); outline(P, 4);
  // chains to each pan, and the pans: shallow dishes of brass
  for (const s of [-1, 1]) {
    const [px, py] = panAt(p, t, s, x, y), ex = x + s * b.half * Math.cos(a), ey = top - s * b.half * Math.sin(a);
    for (const k of [-1, 0, 1]) { P.beginPath(); P.moveTo(ex, ey); P.lineTo(px + k * b.pan * 0.8, py - 10); P.strokeStyle = css(COLORS.black); P.lineWidth = 3; P.stroke(); }
    fill(P, [[px - b.pan, py - 14], [px + b.pan, py - 14], [px + b.pan * 0.7, py + 30], [px - b.pan * 0.7, py + 30]], COLORS.gold, { line: 5 });
    dots(P, [[px - b.pan * 0.8, py], [px + b.pan * 0.8, py]], COLORS.vermilion, 22, 4);
  }
  registerScale(P, p.id ?? "balance", "balance", [x, y], [x, y - b.post], (p.h ?? 2.6));
}

// ------------------------------------------------------------------ nature
export function tree(P, p, x, y) {
  const h = m(p.h ?? 5.5), r = prng(p.seed ?? 3), cr = h * 0.3;
  fill(P, [[x - 40, y], [x - 26, y - h * 0.55], [x - 70, y - h * 0.62], [x - 10, y - h * 0.6], [x + 6, y - h * 0.66], [x + 30, y - h * 0.58], [x + 70, y - h * 0.6], [x + 28, y - h * 0.52], [x + 44, y]], COLORS.brown);
  const cy = y - h + cr;
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * cr * 0.85, lx = x + Math.cos(a) * d, ly = cy + Math.sin(a) * d * 0.85;
    P.beginPath(); P.arc(lx, ly, cr * (0.24 + r() * 0.1), 0, 7); P.fillStyle = css(i % 3 ? COLORS.green : COLORS.leaf); P.fill(); outline(P, 5);
    if (i % 4 === 0) { P.beginPath(); P.arc(lx, ly, 10, 0, 7); P.fillStyle = css(COLORS.vermilion); P.fill(); outline(P, 3); }
  }
  registerScale(P, p.id ?? "tree", "tree", [x, y], [x, y - h], p.h ?? 5.5);
}

export function divider(P, p, x, y) {
  const top = y - m(p.h ?? 9), bw = m(0.18);
  fill(P, [[x - bw / 2, y + m(2)], [x - bw / 2, top], [x + bw / 2, top], [x + bw / 2, y + m(2)]], COLORS.vermilion, { sharp: true });
  for (let yy = top + 40; yy < y + m(2); yy += 90) flower(P, x, yy, 24, "yellow", "green", 6);
}

/** The cloth between the figures: painted flowers strewn on a loose grid, fixed to the cloth. */
export function backdrop(P, env) {
  const v = env.view, r0 = 380, sky = env.backdrop?.flowers ?? true;
  if (!sky) return;
  for (let gx = Math.floor(v[0] / r0) - 1; gx <= Math.ceil(v[2] / r0) + 1; gx++) {
    for (let gy = Math.floor(v[1] / r0) - 1; gy <= Math.min(-1, Math.ceil(v[3] / r0)); gy++) {
      const r = prng(gx * 7919 + gy * 104729 + 17), x = (gx + 0.2 + r() * 0.6) * r0, y = (gy + 0.2 + r() * 0.6) * r0;
      flower(P, x, y, 16 + r() * 10, r() < 0.5 ? "vermilion" : "green", "yellow", 5 + Math.floor(r() * 3));
    }
  }
}
export function ground(P, y, env) {
  const v = env.view, x0 = v[0] - 200, x1 = v[2] + 200, rgb = color(env.ground?.rgb ?? "green");
  if (env.ground?.kind === "sea") return sea(P, y, env, x0, x1);
  fill(P, [[x0, y], [x1, y], [x1, y + m(4)], [x0, y + m(4)]], rgb, { sharp: true, line: 0 });
  P.beginPath(); P.moveTo(x0, y); P.lineTo(x1, y); outline(P, 7);
  dots(P, [[x0, y + 26], [x1, y + 26]], COLORS.yellow, 36, 6);
  for (let x = Math.floor(x0 / 300) * 300; x < x1; x += 300) flower(P, x + 150, y + 110, 26, "white", "vermilion", 6);
}


// ------------------------------------------------------------------ mountains and cities
const keyedOr = (v, t, d) => (v == null ? d : keyed(v, t, d));
/** How much of a mountain shows (its rise, 0..1) and its sideways tremble (world px) at t. */
export function mountainAt(p, t) {
  const k = keyedOr(p.rise, t, 1), amp = m(keyedOr(p.shake, t, 0));
  return { k, dx: amp > 0 ? amp * Math.sin(t * 61) * Math.sin(t * 23 + 1.1) : 0 };
}
/** The world y (px) of a mountain's flat top at t, standing on ground y0. */
export function topAt(p, t, y0 = 0) {
  return y0 - m(p.y ?? 0) - m(p.h ?? 2) * mountainAt(p, t).k;
}
export function mountain(P, p, x0, y, t) {
  const { k, dx } = mountainAt(p, t);
  if (k <= 0.001) return;
  const w = m(p.w ?? 5), h = m(p.h ?? 2), tw = m(p.top ?? 1.6), x = x0 + dx, top = y - h * k, r = prng(p.seed ?? 5);
  const foot = y + m(1.2);
  // the outline: lobed sides stepping down from the flat top to below the ground line
  const side = (s) => {
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, bx = x + s * (tw / 2 + (w - tw) / 2 * Math.pow(u, 0.8)), by = top + (foot - top) * u;
      pts.push([bx + s * (i % 2 ? 18 : -6) * (0.5 + r()), by]);
    }
    return pts;
  };
  const L = side(-1), R = side(1), shape = [...L.slice().reverse(), ...R];
  const rock = color(p.rgb ?? "ochre"), dark = shade(rock, 0.78);
  fill(P, shape, dark, { line: 7 });
  P.save(); P.beginPath(); shape.forEach(([a, b], i) => (i ? P.lineTo(a, b) : P.moveTo(a, b))); P.closePath(); P.clip();
  // the rocks: big rounded boulders piled in staggered rows, as a phad paints a hill, each lined
  // in black with a pale highlight and a few grain lines; the colour steps from row to row
  const tones = [rock, shade(rock, 0.86), tint(rock, 0.1), shade(rock, 0.72)];
  for (let yy = top + 40, n = 0; yy < foot + 160; yy += 118, n++) {
    for (let xx = x - w / 2 - 120 + (n % 2) * 120; xx < x + w / 2 + 120; xx += 230 + r() * 50) {
      const rw = 130 + r() * 40, rh = 82 + r() * 20, c = tones[(n + Math.floor(xx / 230)) & 3];
      const k = 0.55;
      P.beginPath();
      P.moveTo(xx - rw, yy + rh * 0.3);
      P.bezierCurveTo(xx - rw, yy - rh * k * 1.6, xx - rw * 0.3, yy - rh * 1.05, xx + rw * 0.15, yy - rh);
      P.bezierCurveTo(xx + rw * 0.8, yy - rh * 0.95, xx + rw, yy - rh * 0.3, xx + rw, yy + rh * 0.3);
      P.bezierCurveTo(xx + rw * 0.6, yy + rh * 0.8, xx - rw * 0.6, yy + rh * 0.8, xx - rw, yy + rh * 0.3);
      P.closePath(); P.fillStyle = css(c); P.fill(); outline(P, 6);
      // grain: two curved strokes following the boulder's swell
      for (const f of [-0.35, 0.25]) {
        P.beginPath(); P.moveTo(xx + rw * f, yy - rh * 0.7); P.quadraticCurveTo(xx + rw * (f + 0.18), yy, xx + rw * (f - 0.05), yy + rh * 0.5);
        P.strokeStyle = css(shade(c, 0.7)); P.lineWidth = 4; P.stroke();
      }
      P.beginPath(); P.ellipse(xx - rw * 0.3, yy - rh * 0.45, rw * 0.42, rh * 0.28, -0.25, Math.PI * 1.1, Math.PI * 1.75); P.strokeStyle = css(COLORS.white, 0.75); P.lineWidth = 6; P.stroke();
      if (p.gold && Math.abs(xx - x) < w * 0.3 && r() < 0.6) dots(P, [[xx - rw * 0.45, yy + rh * 0.1], [xx + rw * 0.45, yy + rh * 0.1]], "gold", 26, 8);
    }
  }
  P.restore();
  outline(P, 7);
  // the flat top: a band of grass with flowers, where a figure can stand
  fill(P, [[x - tw / 2 - 30, top + 26], [x - tw / 2 - 10, top - 6], [x + tw / 2 + 10, top - 6], [x + tw / 2 + 30, top + 26]], p.grass ?? "green", { line: 5 });
  for (let i = 0; i < 4; i++) flower(P, x - tw / 2 + (tw * (i + 0.5)) / 4, top + 10, 12, i % 2 ? "yellow" : "white", "vermilion", 5);
  // tufts of green on the ledges
  for (const s of [-1, 1]) for (let i = 2; i <= 5; i += 2) {
    const [lx, ly] = (s < 0 ? L : R)[i];
    fill(P, [[lx - 34, ly + 10], [lx - 20, ly - 26], [lx - 4, ly - 6], [lx + 10, ly - 34], [lx + 22, ly - 4], [lx + 36, ly + 10]], "leaf", { line: 4 });
  }
}
/** A golden city on its island: a green mound, a gold wall with battlements and gates, domed
 *  towers with flags, rows of windows. Not registered for size (like the pavilion): a city
 *  across the water is painted, not measured. */
export function fort(P, p, x, y, t) {
  const w = m(p.w ?? 6), h = m(p.h ?? 3), r = prng(p.seed ?? 21), wall = y - m(0.5) - h * 0.45;
  fill(P, [[x - w / 2 - 160, y + 40], [x - w / 2 - 40, y - m(0.5)], [x + w / 2 + 40, y - m(0.5)], [x + w / 2 + 160, y + 40]], "green", { line: 6 });
  // towers behind the wall, tallest in the middle
  const n = 5;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, tx = x - w / 2 + w * u, th = h * (0.55 + 0.45 * (1 - Math.abs(u - 0.5) * 2)) + r() * 60, tw2 = w / n * 0.62, ty = y - m(0.5) - th;
    fill(P, [[tx - tw2 / 2, wall + 10], [tx - tw2 / 2, ty], [tx + tw2 / 2, ty], [tx + tw2 / 2, wall + 10]], i % 2 ? "gold" : "yellow", { line: 5, sharp: true });
    for (let wy = ty + 50; wy < wall - 20; wy += 70) { P.fillStyle = css(COLORS.maroon); P.beginPath(); P.ellipse(tx, wy, 12, 20, 0, 0, 7); P.fill(); outline(P, 3); }
    const dr = tw2 * 0.6;
    fill(P, [[tx - dr, ty], [tx - dr * 0.9, ty - dr * 0.6], [tx - dr * 0.4, ty - dr], [tx, ty - dr * 1.25], [tx + dr * 0.4, ty - dr], [tx + dr * 0.9, ty - dr * 0.6], [tx + dr, ty]], "gold", { line: 5 });
    const fy = ty - dr * 1.25, wave = Math.sin(t * 5 + i) * 10;
    P.beginPath(); P.moveTo(tx, fy); P.lineTo(tx, fy - 90); outline(P, 4);
    fill(P, [[tx, fy - 90], [tx + 60, fy - 80 + wave], [tx, fy - 62]], "vermilion", { line: 3, sharp: true });
  }
  // the wall and its battlements, gates arched in red
  fill(P, [[x - w / 2, y - m(0.5) + 10], [x - w / 2, wall], [x + w / 2, wall], [x + w / 2, y - m(0.5) + 10]], "gold", { line: 6, sharp: true });
  for (let bx = x - w / 2; bx < x + w / 2 - 20; bx += 60) fill(P, [[bx + 8, wall], [bx + 8, wall - 34], [bx + 40, wall - 34], [bx + 40, wall]], "yellow", { line: 4, sharp: true });
  dots(P, [[x - w / 2 + 20, wall + 30], [x + w / 2 - 20, wall + 30]], "vermilion", 40, 7);
  for (const gx of [-0.25, 0.25]) {
    const cx = x + w * gx, gw = 70, gt = y - m(0.5) - h * 0.32;
    P.beginPath(); P.moveTo(cx - gw, y - m(0.5) + 10); P.lineTo(cx - gw, gt + gw); P.quadraticCurveTo(cx, gt - gw * 0.4, cx + gw, gt + gw); P.lineTo(cx + gw, y - m(0.5) + 10); P.closePath();
    P.fillStyle = css(COLORS.maroon); P.fill(); outline(P, 5);
  }
}

// ------------------------------------------------------------------ the sea
/** The painted sea from ground line y down: indigo water laid in rows of curling waves, each
 *  wave a scallop with a white foam curl, rows drifting against each other; fish among them. */
export function sea(P, y, env, x0, x1) {
  const t = env.t ?? 0, deep = color(env.ground?.rgb ?? "sea"), gap = 74;
  // as deep as the view goes (at least 4 m), in whole rows of waves
  const bottom = Math.max(y + m(4), (env.view?.[3] ?? y + m(4)) + gap), rows = Math.min(80, Math.ceil((bottom - y) / gap));
  fill(P, [[x0, y + 8], [x1, y + 8], [x1, bottom], [x0, bottom]], deep, { sharp: true, line: 0 });
  for (let k = 0; k < rows; k++) {
    const yy = y + 10 + k * gap, span = Math.max(110, 150 - k * 4), drift = ((k % 2 ? 1 : -1) * t * Math.max(14, 34 - k * 2)) % span;
    const first = Math.floor((x0 - span) / span) * span + drift;
    for (let xx = first; xx < x1 + span; xx += span) {
      P.beginPath(); P.moveTo(xx, yy); P.quadraticCurveTo(xx + span * 0.5, yy - 46, xx + span, yy); P.closePath();
      P.fillStyle = css(k % 2 ? tint(deep, 0.12) : deep); P.fill();
      P.beginPath(); P.moveTo(xx, yy); P.quadraticCurveTo(xx + span * 0.5, yy - 46, xx + span, yy); outline(P, 4);
      // the foam curl at the crest
      P.beginPath(); P.arc(xx + span * 0.62, yy - 20, 13, Math.PI * 0.9, Math.PI * 2.3); P.strokeStyle = css(COLORS.foam); P.lineWidth = 6; P.lineCap = "round"; P.stroke();
    }
    if (k % 3 === 1) {
      // fish swimming along the row, placed on the world (one to a stretch of sea), not the view
      const cell = 900, d = k % 2 ? 1 : -1, swim = -t * 60 * d, fy = yy + gap * 0.5;
      for (let gx = Math.floor((x0 - swim) / cell) - 1; gx <= Math.ceil((x1 - swim) / cell) + 1; gx++) {
        const r = prng(gx * 7349 + k * 31 + 7), fx = gx * cell + r() * cell * 0.8 + swim;
        if (fx < x0 - 60 || fx > x1 + 60) continue;
        fill(P, [[fx - 40 * d, fy], [fx - 10 * d, fy - 16], [fx + 26 * d, fy - 6], [fx + 40 * d, fy - 18], [fx + 40 * d, fy + 18], [fx + 26 * d, fy + 6], [fx - 10 * d, fy + 16]], (gx + k) % 2 ? "ochre" : "vermilion", { line: 3 });
        P.fillStyle = css(COLORS.black); P.beginPath(); P.arc(fx - 26 * d, fy - 3, 3, 0, 7); P.fill();
      }
    }
  }
  // the surface: a firm black line with a row of foam scallops riding on it
  P.beginPath(); P.moveTo(x0, y); P.lineTo(x1, y); outline(P, 7);
}
