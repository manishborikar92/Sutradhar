/**
 * Toon set pieces in metres (world.js UNIT), drawn flat with a cel shadow and the same outline
 * as the cast. Each takes the layer P at world px: draw(P, p, x, y, t, env), x and y the piece's
 * foot on the ground. Keyed fields (world.js keyed) move with the story: a well's bucket goes
 * down, a garden gets wet, a window lights up at night.
 */
import { prng, lerp, clamp01, smoother } from "../../core.js";
import { UNIT, registerScale, keyed, registerSky, skyPath, discShown } from "../../world.js";
import { COL, LINE, css, shade, tint, col, shape, blob, line, disc, oval, LW, nightOf, skyAt } from "./look.js";

const M = (v) => v * UNIT;
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const sharp = { smooth: false };

/**
 * Tenali's house: lime-washed mud walls, a red tiled roof, a wooden door and a window that
 * lights up at night. p: { h (metres to the ridge, 3.6), w (metres wide, 5), wall, roof, door (keyed 0..1 open),
 * lamp (keyed 0..1: the lamp inside, lit after dark while above 0.5; 1) }.
 */
export function house(P, p, x, y, t, env) {
  const h = M(p.h ?? 3.6), w = M(p.w ?? 5), wh = h * 0.6, n = nightOf(env);
  registerScale(P, p.id ?? "house", "hut", [x, y], [x, y - h], p.h ?? 3.6);
  const wall = col(p.wall ?? COL.cream), roof = col(p.roof ?? [204, 92, 62]);
  shape(P, rect(x - w / 2, y, x + w / 2, y - wh), wall, { ...sharp, size: w, dir: [0.1, 0] });
  // a band of ochre along the foot of the wall
  shape(P, rect(x - w / 2, y, x + w / 2, y - M(0.35)), COL.earth, { ...sharp, shadow: 0, size: w });
  // the door: dark inside, its leaf swinging open
  const dw = M(0.95), dh = M(1.9), dx = x - w * 0.18, open = keyed(p.door, t, 0);
  shape(P, rect(dx - dw / 2, y, dx + dw / 2, y - dh), [60, 40, 46], { ...sharp, shadow: 0, size: dw });
  shape(P, rect(dx - dw / 2, y, dx - dw / 2 + dw * (1 - 0.8 * open), y - dh), COL.wood, { ...sharp, size: dw });
  line(P, [[dx - dw / 2 + dw * (1 - 0.8 * open) * 0.5, y - dh * 0.1], [dx - dw / 2 + dw * (1 - 0.8 * open) * 0.5, y - dh * 0.9]], LW * 0.6, { alpha: 0.5 });
  // the window: barred, lamplight in it after dark
  const wx = x + w * 0.24, wy = y - wh * 0.62, ww = M(0.9), whh = M(0.7);
  shape(P, rect(wx - ww / 2, wy - whh / 2, wx + ww / 2, wy + whh / 2), n > 0.3 && keyed(p.lamp, t, 1) > 0.5 ? [255, 210, 110] : [70, 56, 70], { ...sharp, shadow: 0, size: ww });
  for (let i = 1; i < 4; i++) line(P, [[wx - ww / 2 + ww * i / 4, wy - whh / 2], [wx - ww / 2 + ww * i / 4, wy + whh / 2]], LW * 0.8, { rgb: COL.wood });
  // the roof: a pitched tile roof overhanging the walls
  const ov = M(0.45);
  shape(P, [[x - w / 2 - ov, y - wh + M(0.1)], [x - w * 0.12, y - h], [x + w * 0.12, y - h], [x + w / 2 + ov, y - wh + M(0.1)]], roof, { ...sharp, size: w, dir: [0, 0.18] });
  for (let i = 1; i < 6; i++) { const k = i / 6; line(P, [[lerp(x - w / 2 - ov, x - w * 0.12, k), lerp(y - wh + M(0.1), y - h, k)], [lerp(x + w / 2 + ov, x + w * 0.12, k), lerp(y - wh + M(0.1), y - h, k)]], LW * 0.5, { alpha: 0.35 }); }
}

/**
 * A village well: a round stone parapet, two wooden posts and a crossbar with a pulley, a rope
 * down to a bucket. p: { h (parapet metres, 0.9), w (metres across, 1.7), bucket (keyed 0..1:
 * 0 at the pulley, 1 down in the water), splash (keyed 0..1: water thrown up), level (keyed 0..1:
 * the water, 1 at the brim, 0 low down the shaft, the dark inner wall showing above it), posts (true) }.
 * env.well[id] gets the rope's top point so a film can put hands on the rope.
 */
export function well(P, p, x, y, t, env) {
  const h = M(p.h ?? 0.9), w = M(p.w ?? 1.7), ry = M(0.22), bucket = keyed(p.bucket, t, 0), splash = keyed(p.splash, t, 0);
  registerScale(P, p.id ?? "well", "well", [x - w / 2, y], [x - w / 2, y - h], p.h ?? 0.9);
  const postH = M(2.1), top = y - postH, pulley = [x, top + M(0.12)];
  // the far half of the rim, the water's dark mouth, then the near wall
  if (p.posts !== false) for (const s of [-1, 1]) shape(P, rect(x + s * (w / 2 + M(0.05)) - M(0.07), y - h * 0.6, x + s * (w / 2 + M(0.05)) + M(0.07), top), COL.wood, { ...sharp, size: M(0.4) });
  oval(P, x, y - h, w / 2, ry, COL.stone, { size: w });
  const level = Math.min(1, Math.max(0, keyed(p.level, t, 1))), low = 1 - level;
  oval(P, x, y - h, w / 2 - M(0.12), ry * 0.62, low > 0.02 ? [22, 20, 26] : [30, 36, 70], { shadow: 0, size: w });
  if (low > 0.02) {
    // the water sinks down the shaft: a smaller, darker pool, the inner wall above it
    const k = 1 - 0.55 * low;
    oval(P, x, y - h + ry * 0.25 * low, (w / 2 - M(0.12)) * k, ry * 0.62 * k, [30 - 12 * low, 36 - 14 * low, 70 - 30 * low], { shadow: 0, size: w });
  }
  // the rope runs from the pulley into the mouth; the bucket rides on it
  const by = lerp(pulley[1] + M(0.5), y - h + M(0.3), bucket);
  line(P, [pulley, [x, by - M(0.18)]], LW * 0.8, { rgb: [200, 170, 110] });
  if (bucket < 0.92) {
    P.save(); if (bucket > 0.6) { P.beginPath(); P.rect(x - w, y - h - M(3), 2 * w, M(3)); P.clip(); }
    shape(P, [[x - M(0.17), by - M(0.18)], [x + M(0.17), by - M(0.18)], [x + M(0.13), by + M(0.12)], [x - M(0.13), by + M(0.12)]], COL.wood, { ...sharp, size: M(0.34) });
    line(P, [[x - M(0.17), by - M(0.18)], [x, by - M(0.32)], [x + M(0.17), by - M(0.18)]], LW * 0.6);
    P.restore();
  }
  // the near wall: stone blocks
  shape(P, [[x - w / 2, y - h], [x - w / 2, y - M(0.02)], [x - w / 4, y + ry * 0.5], [x + w / 4, y + ry * 0.5], [x + w / 2, y - M(0.02)], [x + w / 2, y - h], [x + w / 4, y - h + ry * 0.7], [x - w / 4, y - h + ry * 0.7]], COL.stone, { smooth: false, size: w, dir: [0.12, 0] });
  for (let r = 1; r < 3; r++) {
    const yy = y - h + (h * r) / 3 + ry * 0.4;
    line(P, [[x - w / 2, yy - ry * 0.4], [x, yy + ry * 0.3], [x + w / 2, yy - ry * 0.4]], LW * 0.5, { alpha: 0.4 });
    for (let k = 0; k < 4; k++) { const xx = x - w / 2 + w * (k + (r % 2) * 0.5 + 0.25) / 4; line(P, [[xx, yy + ry * 0.2], [xx, yy - h / 3 + ry * 0.25]], LW * 0.5, { alpha: 0.35 }); }
  }
  if (p.posts !== false) {
    line(P, [[x - w / 2 - M(0.2), top], [x + w / 2 + M(0.2), top]], M(0.12), { rgb: COL.wood });
    line(P, [[x - w / 2 - M(0.2), top], [x + w / 2 + M(0.2), top]], LW * 0.5, { alpha: 0.3 });
    disc(P, pulley[0], pulley[1], M(0.15), shade(COL.wood, 0.9));
    disc(P, pulley[0], pulley[1], M(0.04), LINE, { shadow: 0, line: 0 });
  }
  if (splash > 0.01) {
    const r = prng(41);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI * (0.15 + 0.7 * r()), d = M(0.3 + 0.9 * r()) * splash;
      disc(P, x + Math.cos(a) * d, y - h + Math.sin(a) * d * 1.4, M(0.05 + 0.04 * r()), COL.water, { alpha: 1 - splash * 0.4, shadow: 0, line: LW * 0.5 });
    }
  }
  if (env) (env.well ??= {})[p.id ?? "well"] = { pulley, rim: [x, y - h], bucket: [x, by] };
}

/**
 * A garden bed: rows of plants in tilled earth. As it gets wet (keyed 0..1) the earth darkens,
 * puddles shine, the plants lift their leaves and flowers open. p: { w (metres, 4), rows (3),
 * wet (keyed 0..1), flowers (true) }.
 */
export function garden(P, p, x, y, t) {
  const w = M(p.w ?? 4), rows = p.rows ?? 3, wet = keyed(p.wet, t, 0), r = prng(p.seed ?? 7);
  const dry = [214, 184, 132], soaked = [128, 88, 62], soil = dry.map((v, k) => lerp(v, soaked[k], wet));
  shape(P, [[x - w / 2, y + M(0.02)], [x - w / 2 + M(0.3), y - M(0.42)], [x + w / 2 - M(0.3), y - M(0.42)], [x + w / 2, y + M(0.02)]], soil, { smooth: false, size: w, dir: [0, -0.1] });
  if (wet > 0.3) for (let i = 0; i < 5; i++) oval(P, x - w / 2 + w * (0.15 + 0.17 * i), y - M(0.08 + 0.05 * (i % 3)), M(0.24), M(0.04), COL.water, { alpha: (wet - 0.3) * 1.4, shadow: 0, line: 0 });
  for (let k = 0; k < rows; k++) {
    const yy = y - M(0.36) + k * M(0.14), n = Math.round((p.w ?? 4) * 2.2);
    for (let i = 0; i < n; i++) {
      const px = x - w / 2 + M(0.35) + (w - M(0.7)) * (i + 0.5) / n + (r() - 0.5) * M(0.06), hh = M(0.38 + 0.2 * r());
      const droop = (1 - wet) * 0.9, sway = 0.05 * Math.sin(t * 1.5 + i);
      line(P, [[px, yy], [px + hh * 0.1 * droop, yy - hh * 0.55], [px + hh * (0.45 * droop + sway), yy - hh * (1 - 0.45 * droop)]], LW * 0.7, { rgb: shade(COL.leaf, 0.7) });
      for (const s of [-1, 1]) {
        const lx = px + hh * 0.08 * droop, ly = yy - hh * 0.5;
        oval(P, lx + s * M(0.09), ly + M(0.08) * droop, M(0.1), M(0.045), lerp(0, 1, wet) > 0.5 ? COL.leaf : [170, 170, 80], { rot: s * (0.5 + 1.1 * droop), size: M(0.2) });
      }
      if (p.flowers !== false && wet > 0.6) disc(P, px + hh * (0.45 * droop + sway), yy - hh * (1 - 0.45 * droop), M(0.06) * smoother((wet - 0.6) / 0.4), [COL.rani, COL.marigold, COL.red][i % 3], { shadow: 0 });
    }
  }
}

/** A cartoon tree: a curving trunk, a crown of round clumps. p: { h (metres, 6), seed, rgb, fruit }. */
export function tree(P, p, x, y, t) {
  const h = M(p.h ?? 6), r = prng(p.seed ?? 3), sway = 0.02 * Math.sin(t * 0.9 + (p.seed ?? 3));
  registerScale(P, p.id ?? `tree${p.seed ?? 3}`, h < M(5) ? "sapling" : "tree", [x, y], [x, y - h], p.h ?? 6);
  const top = [x + h * 0.04, y - h * 0.5];
  shape(P, [[x - h * 0.07, y], [x - h * 0.035, y - h * 0.3], [top[0] - h * 0.03, top[1]], [top[0] + h * 0.03, top[1]], [x + h * 0.035, y - h * 0.3], [x + h * 0.08, y]], COL.wood, { size: h * 0.2 });
  P.save(); P.translate(top[0], top[1]); P.rotate(sway);
  const g = col(p.rgb ?? COL.leaf), clumps = [[0, -h * 0.2, h * 0.24], [-h * 0.2, -h * 0.08, h * 0.18], [h * 0.2, -h * 0.1, h * 0.19], [-h * 0.1, -h * 0.36, h * 0.18], [h * 0.12, -h * 0.34, h * 0.17]];
  // the outline goes round the whole crown: draw every clump's outline first, then the fills
  for (const [cx, cy, cr] of clumps) { P.beginPath(); P.arc(cx, cy, cr, 0, 7); P.lineWidth = LW * 2; P.strokeStyle = css(LINE); P.stroke(); }
  for (const [cx, cy, cr] of clumps) disc(P, cx, cy, cr, g, { line: 0, size: cr * 2, dir: [-0.2, -0.2] });
  if (p.fruit) for (let i = 0; i < 7; i++) disc(P, (r() - 0.5) * h * 0.5, -h * (0.05 + 0.35 * r()), M(0.08), col(p.fruit), { shadow: 0 });
  P.restore();
}

/** A coconut palm: a long leaning trunk and a burst of fronds. p: { h (metres, 8), lean, seed }. */
export function palm(P, p, x, y, t) {
  const h = M(p.h ?? 8), lean = p.lean ?? 0.12, sway = 0.04 * Math.sin(t * 0.8 + (p.seed ?? 1));
  registerScale(P, p.id ?? `palm${p.seed ?? 1}`, "tree", [x, y], [x, y - h], p.h ?? 8);
  const tip = [x + h * lean, y - h];
  blob(P, (Q) => { Q.beginPath(); Q.moveTo(x - M(0.16), y); Q.quadraticCurveTo(x + h * lean * 0.2, y - h * 0.5, tip[0] - M(0.08), tip[1]); Q.lineTo(tip[0] + M(0.08), tip[1]); Q.quadraticCurveTo(x + h * lean * 0.2 + M(0.15), y - h * 0.5, x + M(0.16), y); Q.closePath(); }, COL.wood, { size: M(0.4) });
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.5 + sway, L = M(1.6 + 0.3 * (i % 2)), e = [tip[0] + Math.cos(a) * L, tip[1] + Math.sin(a) * L * 0.6 + L * 0.35];
    blob(P, (Q) => { Q.beginPath(); Q.moveTo(...tip); Q.quadraticCurveTo((tip[0] + e[0]) / 2, tip[1] - L * 0.35, e[0], e[1]); Q.quadraticCurveTo((tip[0] + e[0]) / 2, tip[1] - L * 0.12, tip[0], tip[1] + M(0.06)); Q.closePath(); }, COL.green, { size: L });
  }
  for (let i = 0; i < 3; i++) disc(P, tip[0] + (i - 1) * M(0.12), tip[1] + M(0.12), M(0.1), [120, 90, 50]);
}

/**
 * How far a bush's clumps are thrown by a rustle (keyed 0..1): a quick, uneven shiver in metres,
 * nothing while it is still. Each clump i shakes on its own beat, so the bush rustles, not slides.
 */
export function shake(p, t, i = 0) {
  const r = keyed(p.rustle, t, 0);
  if (r <= 0.001) return [0, 0];
  const f = 23 + 7 * i, ph = 1.7 * i + (p.seed ?? 5);
  return [0.09 * r * Math.sin(t * f + ph), 0.05 * r * Math.sin(t * (f * 1.3) + ph * 2)];
}

/**
 * A round bush. p: { w (metres, 1.4), h, rgb, flowers, rustle (keyed 0..1: someone inside it
 * shakes it; leaves fly off while it is above 0.5) }.
 */
export function bush(P, p, x, y, t = 0) {
  const w = M(p.w ?? 1.4), g = col(p.rgb ?? COL.green), r = prng(p.seed ?? 5), hk = (p.h ?? 1.3) / ((p.w ?? 1.4) * 0.7);
  const clumps = [[-w * 0.25, -w * 0.22 * hk, w * 0.3], [w * 0.22, -w * 0.2 * hk, w * 0.3], [0, -w * 0.38 * hk, w * 0.32]].map(([cx, cy, cr], i) => {
    const [sx, sy] = shake(p, t, i);
    return [cx + M(sx), cy + M(sy), cr];
  });
  for (const [cx, cy, cr] of clumps) { P.beginPath(); P.arc(x + cx, y + cy, cr, 0, 7); P.lineWidth = LW * 2; P.strokeStyle = css(LINE); P.stroke(); }
  for (const [cx, cy, cr] of clumps) disc(P, x + cx, y + cy, cr, g, { line: 0, size: cr * 2 });
  if (p.flowers) for (let i = 0; i < 6; i++) disc(P, x + (r() - 0.5) * w * 0.8, y - w * (0.15 + 0.45 * r()) * hk, M(0.05), col(p.flowers), { shadow: 0 });
  // leaves thrown off by a hard rustle, drifting up and out
  const rr = keyed(p.rustle, t, 0);
  if (rr > 0.5) for (let i = 0; i < 4; i++) {
    const u = (t * 1.6 + i * 0.27) % 1, sx = (i % 2 ? 1 : -1) * w * (0.3 + 0.5 * u);
    oval(P, x + sx, y - w * (0.6 + 0.4 * u) * hk, M(0.07), M(0.035), g, { rot: t * 6 + i, alpha: (rr - 0.5) * 2 * (1 - u), size: M(0.14) });
  }
}

/** A bamboo fence. p: { w (metres, 4), h (metres, 1.1) }. */
export function fence(P, p, x, y) {
  const w = M(p.w ?? 4), h = M(p.h ?? 1.1), n = Math.round((p.w ?? 4) / 0.32);
  for (const k of [0.35, 0.75]) shape(P, rect(x - w / 2, y - h * k - M(0.04), x + w / 2, y - h * k + M(0.04)), [200, 170, 100], { ...sharp, size: M(0.1) });
  for (let i = 0; i <= n; i++) { const xx = x - w / 2 + (w * i) / n; shape(P, [[xx - M(0.05), y], [xx - M(0.05), y - h], [xx, y - h - M(0.06)], [xx + M(0.05), y - h], [xx + M(0.05), y]], [214, 186, 112], { ...sharp, size: M(0.1) }); }
}

/** A clay water pot. p: { r (metres, 0.25) }. */
export function pot(P, p, x, y) {
  const r = M(p.r ?? 0.25);
  oval(P, x, y - r, r, r * 0.95, [196, 98, 62], { size: r * 2 });
  shape(P, rect(x - r * 0.45, y - r * 1.85, x + r * 0.45, y - r * 1.65), [196, 98, 62], { smooth: false, size: r });
  line(P, [[x - r * 0.8, y - r * 1.1], [x + r * 0.8, y - r * 1.1]], LW * 0.6, { rgb: COL.cream, alpha: 0.8 });
}

/**
 * A wooden chest bound in brass. p: { w (metres, 0.7), open (keyed 0..1), lift (metres off the
 * ground, keyed), shift (keyed, metres), stones (true: what is inside is rocks), gold, fill (keyed 0..1: how full it is, shown while open; 1),
 * holds (how many things fill it; 6), rim (keyed
 * metres: when above 0, only what is higher than this is drawn, so the chest can sink into a well) }.
 */
export function chest(P, p, x, y, t) {
  const w = M(p.w ?? 0.7), h = w * 0.62, open = keyed(p.open, t, 0), rim = keyed(p.rim, t, 0);
  const yy = y - M(keyed(p.lift, t, 0)), xx = x; // the kit's at() has already moved x by p.shift
  if (rim > 0.01 && yy - h * 1.2 >= y - M(rim)) return;
  P.save();
  if (rim > 0.01) { P.beginPath(); P.rect(xx - w * 2, y - M(rim) - M(6), w * 4, M(6)); P.clip(); }
  shape(P, rect(xx - w / 2, yy, xx + w / 2, yy - h * 0.72), COL.wood, { ...sharp, size: w });
  if (open > 0.05) {
    // what is inside rises with fill (keyed 0..1): an empty chest shows its dark floor
    const fill = keyed(p.fill, t, 1), top = yy - h * 0.72;
    shape(P, rect(xx - w / 2 + M(0.04), top, xx + w / 2 - M(0.04), top + h * 0.1), [70, 46, 40], { ...sharp, shadow: 0, size: w });
    if (fill > 0.02) {
      shape(P, rect(xx - w / 2 + M(0.04), top - h * 0.1 * fill, xx + w / 2 - M(0.04), top + h * 0.1), p.stones ? COL.stone : COL.gold, { ...sharp, shadow: 0, size: w });
      // one disc for each thing put in: holds things make it full, four to a row
      const n = Math.round((p.holds ?? 6) * fill);
      for (let i = 0; i < n; i++) disc(P, xx - w * 0.36 + (i % 4) * w * 0.24 + (i >= 4 ? w * 0.12 : 0), top - h * (0.04 + 0.08 * fill) - (i >= 4 ? M(0.07) : 0), M(0.065), p.stones ? shade(COL.stone, 0.92 + 0.04 * (i % 3)) : COL.gold);
    }
  }
  P.save(); P.translate(xx - w / 2, yy - h * 0.72); P.rotate(-open * 1.7);
  shape(P, [[0, 0], [0, -h * 0.2], [w * 0.15, -h * 0.34], [w * 0.85, -h * 0.34], [w, -h * 0.2], [w, 0]], shade(COL.wood, 1.08), { smooth: false, size: w });
  P.restore();
  for (const k of [0.2, 0.8]) line(P, [[xx - w / 2 + w * k, yy], [xx - w / 2 + w * k, yy - h * 0.72]], M(0.04), { rgb: COL.gold });
  disc(P, xx, yy - h * 0.6, M(0.04), COL.gold);
  P.restore();
}

/**
 * A heap of loose stones on the ground, smaller as stones are taken from it. p: { w (metres, 0.9),
 * left (keyed 0..1: the share of the heap still there; 1), holds (how many stones a whole heap is; 9), seed }.
 */
export function rocks(P, p, x, y, t) {
  const all = p.holds ?? 9, w = M(p.w ?? 0.9), left = keyed(p.left, t, 1), r = prng(p.seed ?? 11), n = Math.round(all * left);
  const spots = Array.from({ length: all }, (_, i) => [(r() - 0.5) * w * (1 - 0.08 * Math.floor(i / 3)), -M(0.08) - Math.floor(i / 3) * M(0.1), M(0.08 + 0.04 * r())]);
  for (let i = 0; i < n; i++) { const [dx, dy, rr] = spots[i]; disc(P, x + dx, y + dy, rr, shade(COL.stone, 0.9 + 0.06 * (i % 3)), { size: rr * 2 }); }
}

/** One stone, small enough to hold in a hand. p: { r (metres, 0.07), lift (keyed metres off the
 *  ground), seed }. */
export function stone(P, p, x, y, t) {
  const r = M(p.r ?? 0.07), yy = y - M(keyed(p.lift, t, 0)) - r * 0.8, k = prng(p.seed ?? 5)();
  disc(P, x, yy, r, shade(COL.stone, 0.88 + 0.1 * k), { size: r * 2 });
}

/** A palace column, carved. p: { h (metres, 4.5), rgb }. */
export function pillar(P, p, x, y) {
  const h = M(p.h ?? 4.5), w = M(0.45), c = col(p.rgb ?? [236, 214, 170]);
  registerScale(P, p.id ?? `pillar${Math.round(x)}`, "pillar", [x, y], [x, y - h], p.h ?? 4.5);
  shape(P, rect(x - w * 0.8, y, x + w * 0.8, y - M(0.3)), c, { ...sharp, size: w });
  shape(P, rect(x - w / 2, y - M(0.3), x + w / 2, y - h + M(0.4)), c, { ...sharp, size: w, dir: [0.3, 0] });
  shape(P, rect(x - w * 0.9, y - h + M(0.4), x + w * 0.9, y - h), c, { ...sharp, size: w });
  for (const k of [0.3, 0.55, 0.8]) line(P, [[x - w / 2, y - h * k], [x + w / 2, y - h * k]], LW * 0.6, { rgb: COL.gold });
}

/** A throne on a dais. p: { w (metres, 1.4) }. */
export function throne(P, p, x, y) {
  const w = M(p.w ?? 1.4);
  shape(P, rect(x - w * 0.8, y, x + w * 0.8, y - M(0.25)), [180, 60, 60], { ...sharp, size: w });
  shape(P, [[x - w / 2, y - M(0.25)], [x - w / 2, y - M(1.9)], [x - w * 0.3, y - M(2.15)], [x + w * 0.3, y - M(2.15)], [x + w / 2, y - M(1.9)], [x + w / 2, y - M(0.25)]], COL.gold, { size: w });
  shape(P, rect(x - w * 0.38, y - M(0.6), x + w * 0.38, y - M(1.8)), COL.red, { ...sharp, size: w });
  shape(P, rect(x - w * 0.55, y - M(0.25), x + w * 0.55, y - M(0.62)), COL.red, { ...sharp, size: w });
}

/** A hanging curtain across the top of a court. p: { w (metres, 10), rgb }. */
export function curtain(P, p, x, y) {
  const w = M(p.w ?? 10), top = y - M(p.h ?? 5), c = col(p.rgb ?? COL.red), n = Math.round((p.w ?? 10) / 1.2);
  const pts = [[x - w / 2, top - M(1)], [x + w / 2, top - M(1)]];
  for (let i = n; i >= 0; i--) { const xx = x - w / 2 + (w * i) / n; pts.push([xx, top + M(0.5)]); if (i) pts.push([xx - w / n / 2, top + M(0.15)]); }
  shape(P, pts, c, { size: M(1) });
  for (let i = 0; i <= n; i++) disc(P, x - w / 2 + (w * i) / n, top + M(0.5), M(0.07), COL.gold, { shadow: 0 });
}

// ------------------------------------------------------------------ the backdrop and the ground
/** Far hills in two bands, coloured by the sky; clouds by day; the moon and stars at night. */
export function backdrop(P, env) {
  const { cam, t, groundY: g, sky: bodies = [] } = env, k = cam.zoom, n = nightOf(env), [top, low] = skyAt(env);
  const at = (sx, sy) => [cam.x + (sx - 540) / k, cam.y + (sy - 960) / k], groundY = 960 + (g - cam.y) * k;
  // stars
  if (n > 0.05) { const r = prng(77); for (let i = 0; i < 60; i++) { const [sx, sy] = at(r() * 1080, r() * groundY * 0.7); const tw = 0.6 + 0.4 * Math.sin(t * 3 + i); P.fillStyle = css(COL.white, n * tw); P.beginPath(); P.arc(sx, sy, (2 + r() * 2.5) / k, 0, 7); P.fill(); } }
  // the hills' top at a screen x: the two bands drawn below, so a body can set behind them
  const rise = env.backdrop?.rise ?? 200;
  const hill = (sx, rs, freq, phase) => rs * (0.6 + 0.25 * Math.sin(sx * freq + phase) + 0.15 * Math.sin(sx * freq * 2.7 + 1));
  const hillTop = (sx) => groundY - Math.max(hill(sx, rise * 1.3, 0.006, 1.3), hill(sx, rise, 0.011, 4.1));
  for (const [i, b] of bodies.entries()) {
    const r = b.r ?? 70, p = skyPath(b.path, t, (sx) => hillTop(sx) + r * 1.1);
    if (!p) continue;
    const [x, y] = at(p[0], p[1]), moon = b.body === "moon";
    P.save(); P.beginPath(); P.rect(cam.x - 1e5, g - 1e5, 2e5, 1e5); P.clip();
    if (!moon) { P.fillStyle = css(COL.marigold, 0.25); P.beginPath(); P.arc(x, y, (r * 1.6) / k, 0, 7); P.fill(); }
    disc(P, x, y, r / k, moon ? [250, 244, 210] : [255, 214, 90], { shadow: 0, line: LW / k });
    if (moon) for (const [dx, dy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.2, 0.12], [0.1, -0.35, 0.08]]) disc(P, x + (dx * r) / k, y + (dy * r) / k, (rr * r) / k, [226, 218, 180], { shadow: 0, line: 0 });
    P.restore();
    registerSky(P, `${b.body}${i || ""}`, [x, y], r / k, { vis: discShown(p[0], p[1], r, hillTop(p[0])) });
  }
  // clouds by day, drifting
  if (n < 0.6) for (let i = 0; i < 3; i++) {
    const sx = ((i * 420 + t * 12) % 1500) - 200, sy = 260 + i * 170, [cx, cy] = at(sx, sy), s = (70 + i * 10) / k;
    for (const [dx, dy, rr] of [[-1, 0, 0.8], [0, -0.4, 1], [1, 0, 0.8]]) disc(P, cx + dx * s, cy + dy * s, rr * s, COL.white, { alpha: 1 - n, shadow: 0, line: 0 });
  }
  // the hills: a far band and a near band, tinted toward the sky
  const band = (rise, freq, phase, mix) => {
    const c = col(env.backdrop?.hills ?? [120, 170, 120]).map((v, j) => lerp(v, low[j], mix) * (1 - 0.5 * n));
    const pts = [at(-60, groundY + 30)];
    for (let sx = -60; sx <= 1140; sx += 30) pts.push(at(sx, groundY - rise * (0.6 + 0.25 * Math.sin(sx * freq + phase) + 0.15 * Math.sin(sx * freq * 2.7 + 1))));
    pts.push(at(1140, groundY + 30));
    shape(P, pts, c, { line: LW / k, shadow: 0, size: 400 });
  };
  band(rise * 1.3, 0.006, 1.3, 0.55);
  band(rise, 0.011, 4.1, 0.25);
  void top;
}

/** The ground: grass in front, a band of earth where the cast walks. env.ground: { rgb, path }. */
export function ground(P, y, env) {
  const v = env.view, n = nightOf(env), dark = 1 - 0.45 * n;
  const g = col(env.ground?.rgb ?? COL.grass).map((c) => c * dark), path = col(env.ground?.path ?? COL.earth).map((c) => c * dark);
  const x0 = v[0] - 200, x1 = v[2] + 200;
  // a stage with depth may frame more ground than four metres: then the grass reaches the frame's foot
  const foot = env.deep ? Math.max(y + M(4), v[3] + 200) : y + M(4);
  shape(P, rect(x0, y - M(0.02), x1, foot), g, { ...sharp, shadow: 0, size: M(4) });
  shape(P, rect(x0, y - M(0.02), x1, y + M(0.45)), path, { ...sharp, shadow: 0, size: M(1) });
  line(P, [[x0, y + M(0.45)], [x1, y + M(0.45)]], LW, { alpha: 0.5 });
  for (let x = Math.floor(x0 / 160) * 160; x < x1; x += 160) line(P, [[x + 40, y + M(0.7) + (x % 480) * 0.2], [x + 52, y + M(0.6) + (x % 480) * 0.2]], LW * 0.7, { rgb: shade(g, 0.7) });
}
export { tint };
