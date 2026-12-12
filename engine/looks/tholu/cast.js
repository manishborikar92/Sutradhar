/**
 * The cast library: puppet archetypes cut in the tholu tradition, at real heights. A film picks
 * an archetype and dresses it (skin, cloth, border, crown, height ...) instead of designing a
 * puppet from scratch:
 *
 *   castOf("king", { cloth: DYE.indigo, height: 1.8 })
 *
 * Named characters already in a film (CAST in puppets.js: savitri, satyavan, yama) are archetypes
 * too, so a blocking file can say `archetype: yama`. Animals are props (props.js: cow).
 */
import { DYE } from "./look.js";
import { CAST } from "./puppets.js";

const tunic = (a, b, c, d) => (L0) => [[a, L0 * 0.5], [b, L0 * 0.98], [c, L0 * 0.98], [d, L0 * 0.44]];

export const ARCHETYPES = {
  /** a boy of about ten (Nachiketa) */
  child: {
    skin: [222, 170, 104], cloth: DYE.turmeric, border: DYE.lac, crown: "knot", moustache: false, height: 1.25, kind: "child",
    top: (L0) => [[-36, L0 * 0.52], [-22, L0 * 0.98], [6, L0 * 0.98], [40, L0 * 0.5]], topDye: DYE.leaf,
    bones: { headR: 104 },
  },
  /** a householder priest (Vajashravas) */
  brahmin: {
    skin: [200, 150, 96], cloth: DYE.pale, border: DYE.lac, crown: "bun", moustache: true, height: 1.72, kind: "person",
    top: (L0) => [[-42, L0 * 0.48], [-24, L0 * 0.98], [12, L0 * 0.98], [50, L0 * 0.42]], topDye: DYE.lac,
    bones: {},
  },
  /** a forest sage: matted top-knot, long beard, ochre cloth */
  sage: {
    skin: DYE.skin, cloth: DYE.turmeric, border: DYE.lac, crown: "knot", moustache: true, height: 1.7, kind: "person",
    beard: [[0, 40], [60, 40], [66, 60], [48, 96], [20, 112], [-2, 84]],
    top: tunic(-40, -20, 10, 46), topDye: DYE.lac, bones: {},
  },
  /** a king: tall crown, red and gold */
  king: {
    skin: [206, 160, 100], cloth: DYE.lac, border: DYE.turmeric, crown: "kirita", crownDye: DYE.turmeric, moustache: true, height: 1.78, kind: "person",
    legDye: [206, 160, 100], bandDye: DYE.turmeric, flare: 34,
    top: (L0) => [[-44, L0 * 0.46], [-48, L0 * 0.9], [54, L0 * 0.86], [56, L0 * 0.6], [46, L0 * 0.46]], topDye: DYE.turmeric, bones: {},
  },
  /** a queen or princess: long sari, hair bun, nose ring */
  queen: { ...CAST.savitri, cloth: DYE.rose, border: DYE.turmeric, topDye: DYE.lac, height: 1.6 },
  /** a woman of the forest or village (Savitri) */
  maiden: CAST.savitri,
  /** a young man, a woodcutter or prince in exile (Satyavan) */
  youth: CAST.satyavan,
  /** a warrior: bare arms, short cloth, moustache */
  warrior: {
    skin: [180, 120, 70], cloth: DYE.indigo, border: DYE.turmeric, crown: "knot", moustache: true, height: 1.8, kind: "person",
    top: tunic(-44, -26, 14, 52), topDye: DYE.lac, bones: {},
  },
  /** a god: blue skin, tall crown (Yama's cut; dress it for Vishnu, Rama, Krishna) */
  deity: CAST.yama,
  yama: CAST.yama,
  /** a demon: dark, fanged, fierce brows, tall crown */
  demon: {
    skin: [70, 60, 56], cloth: DYE.lac, border: DYE.turmeric, crown: "kirita", crownTall: 1.2, crownDye: DYE.lac,
    fierce: true, moustache: true, fang: true, ink: DYE.pale, height: 2.1, kind: "deity", legDye: [70, 60, 56], bandDye: DYE.turmeric, flare: 40,
    top: (L0) => [[-44, L0 * 0.46], [-50, L0 * 0.9], [56, L0 * 0.86], [58, L0 * 0.6], [46, L0 * 0.46]], topDye: DYE.soot,
    bones: { headR: 98 },
  },
};
ARCHETYPES.savitri = CAST.savitri; ARCHETYPES.satyavan = CAST.satyavan;

/** An archetype dressed with options: o's fields replace the archetype's (bones merge). */
export function castOf(name, o = {}) {
  const a = ARCHETYPES[name];
  if (!a) throw new Error(`no archetype ${name}: one of ${Object.keys(ARCHETYPES).join(", ")}`);
  const dyes = {};
  for (const [k, v] of Object.entries(o)) dyes[k] = typeof v === "string" && DYE[v] ? DYE[v] : v; // "lac" -> DYE.lac
  return { ...a, ...dyes, bones: { ...(a.bones ?? {}), ...(o.bones ?? {}) } };
}
