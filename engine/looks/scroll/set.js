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
 *   backdrop   the cloth's own strewn flowers, so no part of it is left empty
 *   ground     a green band edged with dots and flowers

 */
import { prng } from "../../core.js";
import { m, registerScale, keyed } from "../../world.js";
import { COLORS, color, css, shade, fill, outline, dots, flower } from "./look.js";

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
  fill(P, [[x0, y], [x1, y], [x1, y + m(4)], [x0, y + m(4)]], rgb, { sharp: true, line: 0 });
  P.beginPath(); P.moveTo(x0, y); P.lineTo(x1, y); outline(P, 7);
  dots(P, [[x0, y + 26], [x1, y + 26]], COLORS.yellow, 36, 6);
  for (let x = Math.floor(x0 / 300) * 300; x < x1; x += 300) flower(P, x + 150, y + 110, 26, "white", "vermilion", 6);
}

