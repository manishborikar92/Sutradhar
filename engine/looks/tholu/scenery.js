/**
 * Tholu scenery hides: trees, the forest floor strip, sun and moon discs, flames, a hut.
 * Each takes the leather layer L (inside leather()) and WORLD numbers: positions in world
 * px and sizes in metres (world.js), so scenery keeps real proportions with the cast.
 */
import { prng, lerp } from "../../core.js";
import { UNIT, registerScale } from "../../world.js";
import { DYE, piece, perforate, rosette, carve, tracePath } from "./look.js";

const TREE_H = 670; // the drawing's height (ground to crown top) in its own units
/** A stylised tree: a carved trunk and a round crown full of leaf holes.
 * o: { h (metres, ground to crown top; default 8), seed, sway (radians), dye, id, far (a
 * distant tree drawn smaller: kept out of the one-scale check), notch: { h (metres up),
 * depth 0..1, side -1 left / 1 right } (an axe cut) }.
 * Returns { trunkAt(hm) }: the trunk's half-width in world px at hm metres above ground,
 * so a character can aim a blow at the bark. */
export function tree(L, x, y, o = {}) {
  const h = o.h ?? 8, seed = o.seed ?? 3, sway = o.sway ?? 0, dye = o.dye ?? DYE.leaf;
  const s = (h * UNIT) / TREE_H, r = prng(seed);
  L.save(); L.translate(x, y); L.scale(s, s);
  registerScale(L, o.id ?? "tree", h < 5 ? "sapling" : "tree", [0, 0], [0, -TREE_H], h, { soft: !!o.far });
  piece(L, [[-34, 0], [-22, -260], [-60, -330], [-14, -300], [0, -380], [14, -300], [60, -340], [22, -260], [34, 0]], [116, 70, 28], { smooth: false, edge: 4.5 / s, holes: [[[[0, -20], [0, -250]], 26, 5]] });
  if (o.notch) { // the axe cut: a wedge of light through the trunk at notch metres above ground
    const ny = -(o.notch.h * UNIT) / s, d = o.notch.depth ?? 0.4, sd = o.notch.side ?? 1;
    const hw = 34 - 12 * clampU(-ny / 260); // the bark's half-width at the cut
    carve(L, (g) => { g.beginPath(); g.moveTo(sd * (hw + 2), ny - 7 - 8 * d); g.lineTo(sd * (hw - 40 * d), ny); g.lineTo(sd * (hw + 2), ny + 4 + 4 * d); g.closePath(); });
  }
  L.rotate(sway);
  const blobs = [[0, -470, 170], [-130, -400, 110], [130, -410, 115], [-70, -560, 110], [80, -560, 105]];
  for (const [bx, by, br] of blobs) {
    const pts = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, rr = br * (0.86 + 0.14 * Math.sin(i * 2.7 + seed)); pts.push([bx + Math.cos(a) * rr, by + Math.sin(a) * rr]); }
    piece(L, pts, dye, { edge: 4.5 / s });
  }
  for (const [bx, by, br] of blobs) {
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = r() * br * 0.62;
      const lx = bx + Math.cos(a) * d, ly = by + Math.sin(a) * d, ang = r() * Math.PI;
      carve(L, (g) => { g.beginPath(); g.ellipse(lx, ly, 18, 6, ang, 0, 7); });
    }
    rosette(L, bx, by, br * 0.22, 8);
  }
  L.restore();
  return { trunkAt: (hm) => { const u = clampU((hm * UNIT) / s / 260); return (34 - 12 * u) * s; } };
}
const clampU = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The ornamented ground band puppets stand on: a carved strip with hanging tassels.
 * view: [x0, y0, x1, y1] world rectangle the camera sees (world.js viewOf); the strip is
 * drawn only there, on a fixed 60 px grid so its pattern never slides. */
export function groundStrip(L, y, t = 0, o = {}) {
  const dye = o.dye ?? [92, 52, 20], h = o.h ?? 70;
  const v = o.view ?? [-1260, 0, 2340, 0];
  const x0 = Math.floor(v[0] / 60) * 60 - 60, x1 = Math.ceil(v[2] / 60) * 60 + 60;
  const top = [];
  for (let x = x0; x <= x1; x += 60) top.push([x, y + 10 * Math.sin(x * 0.011) + 6 * Math.sin(x * 0.031 + 1)]);
  const pts = [...top, [x1, y + h], [x0, y + h]];
  piece(L, pts, dye, { smooth: false, edge: 6 });
  perforate(L, top.map(([x, yy]) => [x, yy + 22]), 26, 5);
  for (let x = x0 + 60; x < x1 - 20; x += 60) {
    rosette(L, x + 10, y + h * 0.66, 12, 6);
    piece(L, [[x - 12, y + h - 2], [x + 12, y + h - 2], [x, y + h + 26 + 4 * Math.sin(t * 2 + x)]], dye, { smooth: false, edge: 3 });
  }
}

/** Sun (or moon, with moon: true) disc with carved rays. */
export function sun(L, x, y, r, t = 0, o = {}) {
  L.save(); L.translate(x, y); L.rotate(t * 0.15);
  const n = 16, pts = [];
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.82 : r * 1.12; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  piece(L, o.moon ? circle(r) : pts, o.dye ?? (o.moon ? DYE.pale : DYE.turmeric), { smooth: !!o.moon, edge: 6 });
  rosette(L, 0, 0, r * 0.5, 10);
  carve(L, (g) => { g.beginPath(); g.arc(0, 0, r * 0.14, 0, 7); });
  if (o.moon) carve(L, (g) => { g.beginPath(); g.arc(r * 0.35, -r * 0.1, r * 0.78, 0, 7); });
  L.restore();
}
/** Height in screen px of the far hills above the horizon at screen x. The hills are far away,
 *  so like the sun they keep their place and size on the screen as the camera moves.
 *  o: { base, roll, ridge: { x, h, w } } (defaults: low rolling hills with one ridge on the right). */
export function hillHeight(sx, o = {}) {
  const r = o.ridge ?? { x: 950, h: 190, w: 170 };
  return (o.base ?? 70) + (o.roll ?? 45) * Math.sin(sx * 0.006 + 1) + r.h * Math.exp(-(((sx - r.x) / r.w) ** 2));
}
/** The far hills: one pale hide along the horizon for the sun and moon to rise and set behind.
 *  Draw it after the sky bodies in the same layer so it hides them. at(sx, sy) maps screen to
 *  world; groundY is the horizon on the screen. */
export function farHills(L, at, groundY, k, o = {}) {
  const pts = [at(-60, groundY + 60)];
  for (let sx = -60; sx <= 1140; sx += 40) pts.push(at(sx, groundY - hillHeight(sx, o)));
  pts.push(at(1140, groundY + 60));
  piece(L, pts, o.dye ?? [236, 212, 168], { smooth: false, edge: 3.5 / k });
  perforate(L, Array.from({ length: 31 }, (_, i) => at(-60 + i * 40, groundY - hillHeight(-60 + i * 40, o) + 26)), 34 / k, 3 / k);
}
const circle = (r) => Array.from({ length: 18 }, (_, i) => [Math.cos((i / 18) * Math.PI * 2) * r, Math.sin((i / 18) * Math.PI * 2) * r]);

/** A leather flame (the tradition draws fire as stacked red and yellow tongues). */
export function flame(L, x, y, s, t, seed = 1) {
  L.save(); L.translate(x, y); L.scale(s, s);
  for (const [dye, k] of [[DYE.lac, 1], [DYE.turmeric, 0.62]]) {
    const pts = [[-40 * k, 0]];
    for (let i = 0; i < 5; i++) { const xx = lerp(-40, 40, i / 4) * k, hh = (90 + 40 * Math.sin(t * 7 + i * 1.9 + seed)) * k * (i % 2 ? 0.7 : 1); pts.push([xx - 6 * k, -hh * 0.4], [xx, -hh]); }
    pts.push([40 * k, 0]);
    piece(L, pts, dye, { smooth: false, edge: 4 });
  }
  L.restore();
}

const HUT_H = 330, DOOR_H = 150;
/** A forest hermitage hut. o: { h (metres, ground to roof ridge; default 3.9) }. */
export function hut(L, x, y, o = {}) {
  const h = o.h ?? 3.9, s = (h * UNIT) / HUT_H;
  L.save(); L.translate(x, y); L.scale(s, s);
  registerScale(L, o.id ?? "hut", "hut", [0, 0], [0, -HUT_H], h);
  registerScale(L, (o.id ?? "hut") + ".door", "door", [0, 0], [0, -DOOR_H], (h * DOOR_H) / HUT_H);
  piece(L, [[-150, 0], [-150, -170], [150, -170], [150, 0]], [150, 96, 44], { smooth: false, edge: 4.5 / s, holes: [[[[-130, -150], [130, -150]], 22, 5]] });
  piece(L, [[-200, -160], [0, -330], [200, -160]], [118, 76, 30], { smooth: false, edge: 4.5 / s });
  for (let i = 0; i < 8; i++) perforate(L, [[-170 + i * 48, -175], [-80 + i * 22, -300]], 20, 3);
  carve(L, (g) => { g.beginPath(); g.moveTo(-36, 0); g.lineTo(-36, -110); g.quadraticCurveTo(0, -150, 36, -110); g.lineTo(36, 0); g.closePath(); });
  L.restore();
}

/** A small emblem disc for a boon: kind "eye" | "crown" | "lotus" | "child". */
export function emblem(L, x, y, r, kind) {
  L.save(); L.translate(x, y);
  piece(L, circle(r), DYE.turmeric, { edge: 6 });
  perforate(L, circle(r * 0.86).concat([circle(r * 0.86)[0]]), 16, 3.5);
  L.fillStyle = `rgb(${DYE.soot})`;
  if (kind === "eye") { carve(L, (g) => { g.beginPath(); g.moveTo(-r * 0.6, 0); g.quadraticCurveTo(0, -r * 0.5, r * 0.6, 0); g.quadraticCurveTo(0, r * 0.5, -r * 0.6, 0); }); L.beginPath(); L.arc(0, 0, r * 0.18, 0, 7); L.fill(); }
  else if (kind === "crown") { piece(L, [[-r * 0.5, r * 0.3], [-r * 0.5, -r * 0.1], [-r * 0.25, r * 0.1], [0, -r * 0.45], [r * 0.25, r * 0.1], [r * 0.5, -r * 0.1], [r * 0.5, r * 0.3]], DYE.lac, { smooth: false, edge: 4 }); }
  else if (kind === "lotus") { for (let i = -2; i <= 2; i++) piece(L, [[0, r * 0.35], [i * r * 0.2 - r * 0.12, -r * 0.05], [i * r * 0.22, -r * 0.5 + Math.abs(i) * r * 0.12], [i * r * 0.2 + r * 0.12, -r * 0.05]], DYE.rose, { edge: 3 }); }
  else if (kind === "child") { L.beginPath(); L.arc(0, -r * 0.3, r * 0.17, 0, 7); L.fill(); piece(L, [[-r * 0.2, -r * 0.1], [r * 0.2, -r * 0.1], [r * 0.3, r * 0.45], [-r * 0.3, r * 0.45]], DYE.soot, { smooth: false, edge: 2 }); }
  L.restore();
}
