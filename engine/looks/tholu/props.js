/**
 * Tholu props, drawn in centimetres (1 unit = 1 cm) so they keep real sizes beside the cast:
 * a bony old cow, a brick fire altar, a carved gate, gift discs. Each takes the leather layer L
 * (inside leather()) and world px positions; o.y is the ground line (0).
 */
import { UNIT, m, registerScale } from "../../world.js";
import { DYE, piece, perforate, rosette, carve } from "./look.js";
import { flame, emblem } from "./scenery.js";

const CM = UNIT / 100;
/** A bony old cow walking toward -x (left): ribs and hips showing, one hind leg dragging.
 * o: { seed, dye, speed (metres a second, 1.22), y, id }. */
export function cow(L, x, t, o) {
  const ph = t * (o.speed ?? 1.22) * 2.6 + o.seed;                 // stride phase
  const limp = Math.max(0, Math.sin(ph * 0.5 + 1.2));  // the bad hind leg's stance dips the rump
  L.save(); L.translate(x, (o.y ?? 0) - limp * 3 * CM); L.scale(-CM, CM); // drawn facing +x, flipped to walk left
  registerScale(L, o.id ?? `cow${o.seed}`, "cow", [0, 0], [0, -125], 1.25);
  const leg = (hx, phase, len, back) => {
    const a = 0.32 * Math.sin(ph + phase) * len, knee = [hx + Math.sin(a) * 36, -70 + Math.cos(a) * 36];
    const fa = a * (back ? 0.4 : 1.4), foot = [knee[0] + Math.sin(fa) * 34, Math.min(0, knee[1] + Math.cos(fa) * 34)];
    const dye = back ? o.dye.map((v) => v * 0.82) : o.dye;
    piece(L, [[hx - 7, -76], [hx + 7, -76], [knee[0] + 5, knee[1]], [foot[0] + 4, foot[1] - 2], [foot[0] + 8, 0], [foot[0] - 6, 0], [knee[0] - 5, knee[1]]], dye, { smooth: false, edge: 2.2 });
  };
  leg(-56, Math.PI, 0.45, true); leg(52, 0, 1, true);
  piece(L, [[-86, -102], [-74, -122], [-58, -116], [-20, -110], [30, -114], [52, -128], [70, -122], [78, -96], [64, -72],
    [26, -70], [-10, -76], [-46, -70], [-74, -74]], o.dye, { smooth: false, edge: 2.6 });
  for (let i = 0; i < 5; i++) perforate(L, [[-24 + i * 13, -106], [-30 + i * 13, -80]], 6, 1.4); // ribs
  rosette(L, -64, -110, 8, 6);                                                                   // the hip bone
  piece(L, [[62, -120], [90, -114], [108, -104], [124, -92], [126, -82], [116, -76], [100, -82], [80, -86], [66, -84]], o.dye, { smooth: false, edge: 2.4 });
  piece(L, [[100, -110], [112, -126], [118, -124], [108, -106]], DYE.ash, { smooth: false, edge: 1.6 }); // a horn
  carve(L, (g) => { g.beginPath(); g.ellipse(108, -98, 3.4, 1.6, 0.3, 0, 7); });
  L.save(); L.translate(-84, -106); L.rotate(0.15 + 0.25 * Math.sin(t * 2.1 + o.seed));
  piece(L, [[-2, 0], [2, 0], [3, 60], [-5, 70], [-3, 60]], o.dye, { smooth: false, edge: 1.6 }); L.restore();
  leg(-48, Math.PI * 0.2, 0.45, false); leg(60, Math.PI * 1.1, 1, false);
  L.restore();
}

/** A stepped brick altar (vedi) with its fire. h, w in metres; fire 0..1+; s the flame scale. */
export function altar(L, x, t, o) {
  const y = o.y ?? 0;
  const h = o.h * 100, w = o.w * 100;
  L.save(); L.translate(x, y); L.scale(CM, CM);
  piece(L, [[-w / 2, 0], [-w / 2, -h * 0.5], [-w * 0.4, -h * 0.5], [-w * 0.4, -h], [w * 0.4, -h], [w * 0.4, -h * 0.5], [w / 2, -h * 0.5], [w / 2, 0]],
    [150, 74, 40], { smooth: false, edge: 3, holes: [[[[-w * 0.44, -h * 0.25], [w * 0.44, -h * 0.25]], 10, 1.8], [[[-w * 0.34, -h * 0.75], [w * 0.34, -h * 0.75]], 10, 1.8]] });
  L.restore();
  if (o.fire > 0.01) for (let i = -1; i <= 1; i++) flame(L, x + i * m(o.w * 0.22), y - m(o.h) + 4, o.s * o.fire * (i === 0 ? 1 : 0.72), t + i * 0.37, o.seed + i);
}

/** A god's gate (Yama's): two carved pillars and an arch with a lion face; the opening is 2.3 m high. */
export function gate(L, x, o = {}) {
  L.save(); L.translate(x, o.y ?? 0); L.scale(CM, CM);
  registerScale(L, o.id ?? "yama_gate", "door", [0, 0], [0, -230], 2.3);
  for (const s of [-1, 1]) {
    piece(L, [[s * 70, 0], [s * 70, -250], [s * 98, -250], [s * 98, 0]], DYE.indigo, { smooth: false, edge: 3, holes: [[[[s * 84, -20], [s * 84, -235]], 14, 2.4]] });
    piece(L, [[s * 62, -250], [s * 106, -250], [s * 100, -262], [s * 68, -262]], DYE.turmeric, { smooth: false, edge: 2.4 });
  }
  piece(L, [[-110, -262], [-70, -300], [0, -318], [70, -300], [110, -262], [82, -268], [0, -286], [-82, -268]], DYE.lac, { edge: 3, holes: [[[[-80, -276], [0, -298], [80, -276]], 12, 2.2]] });
  piece(L, [[-18, -300], [-22, -330], [0, -344], [22, -330], [18, -300]], DYE.turmeric, { edge: 2.4 });
  carve(L, (g) => { g.beginPath(); g.ellipse(-7, -322, 3, 2, 0, 0, 7); g.ellipse(7, -322, 3, 2, 0, 0, 7); });
  L.restore();
}

/** A carved gift disc pressed onto the cloth: gold, a horse, an elephant (sons: the child emblem). */
export function gift(L, x, y, r, kind) {
  if (kind === "child") { emblem(L, x, y, r, "child"); return; }
  L.save(); L.translate(x, y);
  const circle = (rr) => Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * Math.PI * 2) * rr, Math.sin((i / 20) * Math.PI * 2) * rr]);
  piece(L, circle(r), DYE.turmeric, { edge: 6 });
  perforate(L, circle(r * 0.86).concat([circle(r * 0.86)[0]]), 16, 3.5);
  const k = r / 100;
  L.scale(k, k);
  if (kind === "gold") {
    piece(L, [[-38, 40], [-46, 0], [-30, -24], [30, -24], [46, 0], [38, 40]], DYE.lac, { edge: 4 });
    for (const [cx, cy] of [[-22, -40], [4, -48], [26, -38]]) piece(L, circle(15).map(([a, b]) => [cx + a, cy + b * 0.6]), [250, 214, 120], { edge: 3 });
    rosette(L, 0, 10, 18, 6);
  } else if (kind === "horse") {
    piece(L, [[-50, 10], [-44, -16], [-10, -20], [24, -22], [40, -50], [56, -54], [62, -40], [44, -22], [40, 6], [34, 46], [26, 46], [24, 14], [-24, 14], [-30, 46], [-38, 46], [-40, 16]], DYE.soot, { smooth: false, edge: 2 });
    carve(L, (g) => { g.beginPath(); g.arc(50, -46, 3, 0, 7); });
  } else if (kind === "elephant") {
    piece(L, [[-54, 30], [-58, -10], [-30, -38], [14, -40], [40, -26], [56, -4], [60, 30], [52, 46], [46, 20], [36, 10], [30, 46], [18, 46], [16, 16], [-30, 16], [-32, 46], [-44, 46]], DYE.soot, { smooth: false, edge: 2 });
    piece(L, [[18, -30], [-4, -8], [12, 10], [30, -10]], DYE.lac, { edge: 2 });
    carve(L, (g) => { g.beginPath(); g.arc(36, -20, 3, 0, 7); });
  }
  L.restore();
}
