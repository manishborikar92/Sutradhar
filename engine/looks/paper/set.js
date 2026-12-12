/**
 * Paper set pieces: Sanjhi scenery cut from coloured paper, in metres (world.js UNIT), each its
 * own piece standing off the one behind it (look.js piece), so the set reads as the layers of a
 * paper theatre. Each takes the camera-transformed context at world px.
 *
 * Wind (blocking params.wind, keyed 0..1, default 1) makes the paper flutter: leaves sway,
 * clouds bob, birds' wings beat. When the wind god withholds the wind it goes to 0 and every
 * piece hangs dead still.
 */
import { prng, lerp } from "../../core.js";
import { UNIT, registerScale, registerSky, skyPath, keyed } from "../../world.js";
import { PAPERS, paper, shade, tint, css, piece, cut, punch, diamonds, rosette, ring } from "./look.js";

const M = (v) => v * UNIT;
/** How much the paper moves at t: the wind's strength. */
export const windAt = (env, t) => keyed(env?.params?.wind, t, 1);
const flutter = (env, t, seed, f = 1.6) => windAt(env, t) * Math.sin(t * f * 2.4 + seed * 1.7) * (0.6 + 0.4 * Math.sin(t * f * 0.9 + seed));

/** A crag of layered rock: a dark back sheet, a paler front cut into facets, lace strata.
 *  p: { w, h (metres), seed }. A child can stand on its shoulder (the ground line). */
export function crag(c, p, x, y, t, env) {
  const w = M(p.w ?? 6), h = M(p.h ?? 3), r = prng(p.seed ?? 5);
  const back = [[x - w / 2, y + 4]];
  for (let i = 1; i < 9; i++) back.push([x - w / 2 + (w * i) / 9 + (r() - 0.5) * w * 0.05, y - h * (0.35 + 0.65 * Math.sin((i / 9) * Math.PI) * (0.75 + r() * 0.25))]);
  back.push([x + w / 2, y + 4]);
  piece(c, (P) => cut(P, back, paper(p.rgb ?? PAPERS.rock), { seed: 201 }), { lift: 6 });
  piece(c, (P) => {
    const front = back.map(([px, py], i) => [lerp(x, px, 0.82), py === y + 4 ? y + 4 : lerp(y, py, 0.72) + (i % 2 ? 10 : -6)]);
    cut(P, front, tint(paper(p.rgb ?? PAPERS.rock), 0.25), { seed: 202 });
    punch(P, (Q) => {
      for (let k = 1; k <= 3; k++) diamonds(Q, [x - w * 0.32, y - h * 0.16 * k], [x + w * 0.3, y - h * 0.16 * k - 10], 10 - k * 2, 6);
    });
  }, { lift: 10 });
}

/** A cave in a hillside: an arched mouth of dark paper, a rim of lace, a shrub at its side.
 *  p: { w, h (metres) }. */
export function cave(c, p, x, y, t, env) {
  const w = M(p.w ?? 5), h = M(p.h ?? 3.2), mw = w * 0.42, mh = h * 0.62;
  piece(c, (P) => {
    // a hill that rises from the ground on both sides to a rounded, rippled top
    const hill = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40 * 2 - 1, k = Math.max(0, 1 - u * u);
      hill.push([x + u * w * 0.8, y + 4 - h * Math.pow(k, 0.7) * (0.96 + 0.04 * Math.sin(i * 1.3))]);
    }
    cut(P, hill, paper(p.rgb ?? PAPERS.moss), { seed: 211 });
    punch(P, (Q) => { for (let k = 0; k < 3; k++) diamonds(Q, [x - w * 0.42, y - h * (0.3 + k * 0.14)], [x - w * 0.24, y - h * (0.34 + k * 0.14)], 4, 7); });
  }, { lift: 6 });
  piece(c, (P) => {
    const arch = [[x - mw / 2, y + 2], [x - mw / 2, y - mh * 0.55]];
    for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; arch.push([x + Math.cos(a) * mw / 2, y - mh * 0.55 + Math.sin(a) * mh * 0.45]); }
    arch.push([x + mw / 2, y + 2]);
    cut(P, arch, PAPERS.black, { seed: 212, edge: false });
    // a rim of marigold lace round the mouth
    const rim = [];
    for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; rim.push([x + Math.cos(a) * (mw / 2 + 22), y - mh * 0.55 + Math.sin(a) * (mh * 0.45 + 22)]); }
    for (let i = 12; i >= 0; i--) { const a = Math.PI + (i / 12) * Math.PI; rim.push([x + Math.cos(a) * (mw / 2 + 4), y - mh * 0.55 + Math.sin(a) * (mh * 0.45 + 4)]); }
    cut(P, rim, PAPERS.marigold, { seed: 213, snips: 1 });
    punch(P, (Q) => { for (let i = 0; i < 12; i++) { const a = Math.PI + ((i + 0.5) / 12) * Math.PI; Q.beginPath(); Q.arc(x + Math.cos(a) * (mw / 2 + 13), y - mh * 0.55 + Math.sin(a) * (mh * 0.45 + 13), 4, 0, 7); Q.fill(); } });
  }, { lift: 10 });
}

/** A cloud: white paper cut as a row of round puffs, the middle ones tallest, on a flat base,
 *  with a row of lace through it, drifting and bobbing in the wind.
 *  p: { w (metres), h (metres), drift (metres/s), rgb }. */
export function cloud(c, p, x, y, t, env) {
  const w = M(p.w ?? 3), h = M(p.h ?? 1), bob = flutter(env, t, p.seed ?? x * 0.01, 0.5) * 10, r = prng(31 + (p.seed ?? 0));
  const n = Math.max(3, Math.round(w / M(0.7))), base = y + h * 0.3 + bob, puffs = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, rad = (w / n) * (0.62 + 0.35 * Math.sin(u * Math.PI)) * (0.9 + r() * 0.2);
    puffs.push([x - w / 2 + u * w, base - h * (0.25 + 0.55 * Math.sin(u * Math.PI)) + rad * 0.5, rad]);
  }
  const top = [];
  for (let i = 0; i <= 48; i++) {
    const px = x - w / 2 - h * 0.15 + (i / 48) * (w + h * 0.3);
    let py = base;
    for (const [cx, cy, rad] of puffs) if (Math.abs(px - cx) < rad) py = Math.min(py, cy - Math.sqrt(rad * rad - (px - cx) ** 2));
    top.push([px, py]);
  }
  piece(c, (P) => {
    cut(P, top, paper(p.rgb ?? PAPERS.white), { seed: 221 + (p.seed ?? 0) });
    punch(P, (Q) => diamonds(Q, [x - w * 0.3, base - h * 0.22], [x + w * 0.3, base - h * 0.22], Math.max(3, Math.round(w / 50)), 6));
  }, { lift: p.lift ?? 16 });
}
/** Clouds drift: their x moves with t. */
export const cloudAt = (p, t) => M(p.drift ?? 0) * t;

/** A Sanjhi tree: a trunk of brown paper and a round crown of leaves, each leaf cut with a vein
 *  of holes, swaying in the wind. p: { h (metres), seed, rgb (leaves) }. */
export function tree(c, p, x, y, t, env) {
  const h = M(p.h ?? 6), r = prng(p.seed ?? 7), leaf = paper(p.rgb ?? PAPERS.leaf);
  registerScale(c, p.id ?? `tree${p.seed ?? 7}`, (p.h ?? 6) < 5 ? "sapling" : "tree", [x, y], [x, y - h], p.h ?? 6);
  piece(c, (P) => {
    cut(P, [[x - h * 0.05, y + 2], [x - h * 0.03, y - h * 0.5], [x - h * 0.14, y - h * 0.66], [x - h * 0.1, y - h * 0.68], [x, y - h * 0.56], [x + h * 0.1, y - h * 0.7], [x + h * 0.13, y - h * 0.66], [x + h * 0.03, y - h * 0.5], [x + h * 0.05, y + 2]], [120, 76, 44], { seed: 231 });
  }, { lift: 8 });
  piece(c, (P) => {
    const leaves = [];
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * h * 0.3;
      leaves.push([x + Math.cos(a) * d, y - h * 0.72 + Math.sin(a) * d * 0.8, r() * Math.PI * 2, 0.75 + r() * 0.5]);
    }
    leaves.sort((a, b) => a[1] - b[1]);
    for (const [i, [lx, ly, ang, s]] of leaves.entries()) {
      const sway = flutter(env, t, i + (p.seed ?? 7), 1.2) * 0.12, L = h * 0.09 * s, Wd = L * 0.42;
      P.save(); P.translate(lx, ly); P.rotate(ang + sway);
      cut(P, [[-L, 0], [-L * 0.3, -Wd], [L * 0.4, -Wd * 0.8], [L, 0], [L * 0.4, Wd * 0.8], [-L * 0.3, Wd]], i % 3 ? leaf : shade(leaf, 0.82), { seed: 240 + i, snips: 1 });
      punch(P, (Q) => diamonds(Q, [-L * 0.6, 0], [L * 0.6, 0], 4, Math.max(3, Wd * 0.18)));
      P.restore();
    }
    // the fruit the child might mistake the sun for, a few red rounds in the leaves
    if (p.fruit) for (let i = 0; i < 4; i++) cut(P, ring(x + (r() - 0.5) * h * 0.4, y - h * 0.72 + (r() - 0.5) * h * 0.3, h * 0.025, h * 0.025, 10), PAPERS.vermilion, { seed: 260 + i, snips: 1 });
  }, { lift: 12 });
}

/** One cut bird facing +x, s px from beak to tail: a plump body with a forked tail, a beak, a
 *  punched eye, and one wing hinged at the shoulder, beating from down (wing 0) to up (1). */
function birdShape(P, bx, by, s, wing, rgb, seed) {
  const at = (pts) => pts.map(([u, v]) => [bx + u * s, by + v * s]);
  cut(P, at([[-0.5, 0], [-1, -0.2], [-0.88, 0.02], [-1, 0.22], [-0.48, 0.1], [-0.1, 0.2], [0.32, 0.13], [0.54, 0], [0.6, -0.12], [0.5, -0.24], [0.3, -0.23], [0.1, -0.08], [-0.3, -0.05]]), rgb, { seed, snips: 1 });
  cut(P, at([[0.58, -0.16], [0.84, -0.1], [0.58, -0.06]]), PAPERS.marigold, { seed: seed + 2, snips: 1 });
  punch(P, (Q) => { Q.beginPath(); Q.arc(bx + 0.45 * s, by - 0.15 * s, Math.max(2, 0.04 * s), 0, 7); Q.fill(); });
  const th = lerp(-0.7, 1.0, wing), co = Math.cos(th), si = Math.sin(th), sx = bx + 0.05 * s, sy = by - 0.06 * s;
  const wingPts = [[0, 0], [-0.25, -0.16], [-0.62, -0.26], [-0.86, -0.2], [-0.6, -0.08], [-0.3, 0.05]]
    .map(([u, v]) => [sx + (u * co - v * si) * s, sy + (u * si + v * co) * s]);
  cut(P, wingPts, shade(rgb, 0.8), { seed: seed + 1, snips: 1 });
}
/**
 * A flock of small birds in the sky. p: { n, w, h (metres: the flock's spread), rgb, fall (keyed
 * 0..1: the birds drop out of the air, breathless), dx (metres/s) }. When the wind is gone they
 * stop beating and fall; when it comes back they rise again.
 */
export function birds(c, p, x, y, t, env) {
  const n = p.n ?? 7, r = prng(p.seed ?? 11), fall = keyed(p.fall, t, 0), s = M(p.size ?? 0.22);
  registerScale(c, p.id ?? "birds", "bird", [x, y], [x + s * 1.8, y], (p.size ?? 0.22) * 1.8);
  piece(c, (P) => {
    for (let i = 0; i < n; i++) {
      const ox = (r() - 0.5) * M(p.w ?? 4), oy = (r() - 0.5) * M(p.h ?? 1.5), ph = r() * 7;
      const beat = (1 - fall) * (0.5 + 0.5 * Math.sin(t * 9 + ph));
      const drop = fall * fall * M(6) * (0.6 + r() * 0.4);
      P.save(); P.translate(x + ox + M(p.dx ?? 0) * t, y + oy + drop); P.rotate(fall * (1.2 + r() * 0.6));
      birdShape(P, 0, 0, s * (0.8 + r() * 0.4), beat, paper(p.rgb ?? PAPERS.indigo), 270 + i * 3);
      P.restore();
    }
  }, { lift: 14 });
}

/**
 * A lotus emblem: the creator's power to give life, pictured, not a figure. Its petals open as
 * bloom goes 0..1 (keyed), each petal a pink paper with a lace vein. p: { r (metres), bloom }.
 */
export function lotus(c, p, x, y, t, env) {
  const R = M(p.r ?? 1.2), bloom = keyed(p.bloom, t, 1);
  if (bloom <= 0.01) return;
  registerScale(c, p.id ?? "lotus", "emblem", [x, y], [x, y - R], p.r ?? 1.2);
  piece(c, (P) => {
    const ring2 = [[8, 0.95, PAPERS.rani], [8, 0.7, tint(PAPERS.rani, 0.35)], [5, 0.45, PAPERS.white]];
    for (const [k, [n, l, rgb]] of ring2.entries()) {
      for (let i = 0; i < n; i++) {
        const spread = lerp(0.12, 1, bloom), a = -Math.PI / 2 + ((i - (n - 1) / 2) / n) * Math.PI * 1.25 * spread;
        P.save(); P.translate(x, y); P.rotate(a + Math.PI / 2);
        const L = R * l * lerp(0.6, 1, bloom), Wd = L * 0.28;
        cut(P, [[0, 0], [-Wd, -L * 0.45], [0, -L], [Wd, -L * 0.45]], rgb, { seed: 300 + k * 10 + i, snips: 2 });
        punch(P, (Q) => diamonds(Q, [0, -L * 0.2], [0, -L * 0.8], 4, Math.max(3, Wd * 0.12)));
        P.restore();
      }
    }
    cut(P, ring(x, y - R * 0.06, R * 0.16, R * 0.1, 12), PAPERS.marigold, { seed: 330 });
    cut(P, [[x - R * 0.9, y], [x + R * 0.9, y], [x + R * 0.7, y + R * 0.16], [x - R * 0.7, y + R * 0.16]], PAPERS.leaf, { seed: 331 });
  }, { lift: 18 });
}

/** The thunderbolt, Indra's vajra: a gold double-ended weapon of three prongs at each end,
 *  cut onto the piece being drawn (P) at (x, y), angle ang, length L px; glow 0..1 lights it.
 *  A god holds it in his hand (a figure's prop) or it flies as its own piece (vajra). */
export function vajraShape(P, x, y, ang, L, glow = 0) {
  P.save(); P.translate(x, y); P.rotate(ang);
  if (glow > 0) { P.fillStyle = css(PAPERS.white, 0.5 * glow); P.beginPath(); P.ellipse(0, 0, L * 0.7, L * 0.3, 0, 0, 7); P.fill(); }
  const g = PAPERS.gold;
  cut(P, [[-L * 0.12, -L * 0.05], [L * 0.12, -L * 0.05], [L * 0.12, L * 0.05], [-L * 0.12, L * 0.05]], g, { seed: 341 });
  cut(P, ring(0, 0, L * 0.07, L * 0.07, 10), PAPERS.vermilion, { seed: 342, snips: 1 });
  for (const s of [-1, 1]) {
    const b = s * L * 0.12;
    cut(P, [[b, -L * 0.04], [s * L * 0.5, 0], [b, L * 0.04]], g, { seed: 343 + s, snips: 1 });
    cut(P, [[b, -L * 0.06], [s * L * 0.3, -L * 0.17], [s * L * 0.44, -L * 0.07], [s * L * 0.3, -L * 0.1]], g, { seed: 345 + s, snips: 1 });
    cut(P, [[b, L * 0.06], [s * L * 0.3, L * 0.17], [s * L * 0.44, L * 0.07], [s * L * 0.3, L * 0.1]], g, { seed: 347 + s, snips: 1 });
  }
  P.restore();
}
/** The vajra in flight: its own piece, standing well off the sheet. */
export const vajra = (c, x, y, ang, L, glow = 0) => piece(c, (P) => vajraShape(P, x, y, ang, L, glow), { lift: 22 });

/**
 * The sun as Sanjhi cuts it: a red disc in a ring of saffron rays, a marigold rosette at its
 * heart, lace through the rays. Drawn at (x, y) with radius r px; turn spins the rays.
 */
export function sunEmblem(c, x, y, r, t, o = {}) {
  piece(c, (P) => {
    const n = 16, turn = (o.turn ?? 0.05) * t;
    const rays = [];
    for (let i = 0; i < n * 2; i++) { const a = turn + (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * 1.0 : r * 1.42; rays.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    cut(P, rays, PAPERS.saffron, { seed: 351, snips: 1 });
    punch(P, (Q) => { for (let i = 0; i < n; i++) { const a = turn + ((i + 0.0) / n) * Math.PI * 2; Q.beginPath(); Q.arc(x + Math.cos(a) * r * 1.18, y + Math.sin(a) * r * 1.18, r * 0.05, 0, 7); Q.fill(); } });
    cut(P, ring(x, y, r * 0.86, r * 0.86, 28), o.rgb ?? PAPERS.vermilion, { seed: 352, snips: 1 });
    cut(P, ring(x, y, r * 0.5, r * 0.5, 22), PAPERS.marigold, { seed: 353, snips: 1 });
    punch(P, (Q) => { rosette(Q, x, y, r * 0.42, 10); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; Q.beginPath(); Q.arc(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68, r * 0.035, 0, 7); Q.fill(); } });
  }, { lift: o.lift ?? 10 });
}

/**
 * The far backdrop, fixed to the screen (far away): the sky bodies (env.sky) and up to three
 * bands of scalloped hills, the farthest palest, each moving a little with the camera (parallax).
 * env.backdrop: { hills: [paper, ...] (far to near), rise (screen px of the nearest band) }.
 */
export function backdrop(c, env) {
  const { cam, t, groundY: g, sky: bodies = [] } = env, k = cam.zoom;
  const at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k];
  const groundY = 960 + (g - cam.y) * k, b = env.backdrop ?? {};
  for (const [i, body] of bodies.entries()) {
    const r = body.r ?? 120, pth = skyPath(body.path, t, () => groundY - (b.rise ?? 160) * 0.5 + r);
    if (!pth) continue;
    const [x, y] = at(pth[0], pth[1]);
    sunEmblem(c, x, y, r / k, t, { lift: 6 });
    registerSky(c, `${body.body}${i || ""}`, [x, y], r / k, { vis: 1 });
  }
  const hills = (b.hills ?? ["dawn", "saffron", "moss"]).map(paper), rise = b.rise ?? 160;
  hills.forEach((rgb, i) => {
    const depth = (i + 1) / hills.length, h = rise * (0.5 + 0.5 * depth) * 1.0, par = (cam.x * 0.08 * depth) % 360;
    const top = groundY - h * (2.2 - depth * 1.2);
    piece(c, (P) => {
      const pts = [at(-80, groundY + 200)];
      for (let sx = -80 - par; sx <= 1180; sx += 30) {
        const bump = Math.abs(Math.sin((sx + i * 70) * 0.009)) * h * 0.6 + Math.sin(sx * 0.003 + i) * h * 0.2;
        pts.push(at(sx, top - bump));
      }
      pts.push(at(1180, groundY + 200));
      cut(P, pts, rgb, { seed: 360 + i, snips: 1 });
      punch(P, (Q) => diamonds(Q, at(-40, top + h * 0.35), at(1120, top + h * 0.35), 26, 6 / k));
    }, { lift: 4 + i * 3 });
  });
}

/** The ground: a sheet of earth-coloured paper cut along the ground line with a fringe of
 *  grass blades along its top edge. env.ground: { rgb, grass } */
export function ground(c, y, env) {
  const v = env.view, rgb = paper(env.ground?.rgb ?? PAPERS.moss), t = env.t;
  const x0 = Math.floor(v[0] / 60) * 60 - 120, x1 = Math.ceil(v[2] / 60) * 60 + 120;
  piece(c, (P) => {
    const pts = [[x0, y + M(4)], [x0, y]];
    if (env.ground?.grass !== false) for (let x = x0; x <= x1; x += 30) {
      const s = flutter(env, t, x * 0.01, 1.3) * 8;
      pts.push([x + 6 + s, y - 22 - (x % 90 === 0 ? 14 : 0)], [x + 15, y]);
    }
    pts.push([x1, y], [x1, y + M(4)]);
    cut(P, pts, rgb, { seed: 371, snips: 1, edge: false });
    punch(P, (Q) => diamonds(Q, [x0, y + M(0.45)], [x1, y + M(0.45)], Math.round((x1 - x0) / 70), 9));
  }, { lift: 12 });
}

