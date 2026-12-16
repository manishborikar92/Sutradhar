/**
 * The cast library: Bommalata puppet archetypes at real heights. A film picks an archetype and
 * dresses it instead of designing a puppet from scratch:
 *
 *   castOf("deity", { skin: "blue", cloth: "vermilion", crown: "kirita", height: 2.15 })
 *
 * Colours may be palette names (look.js PAL) or [r, g, b]. The fields are listed in
 * figures.js. Animals are set pieces (set.js: cow).
 */
import { PAL, colour } from "./look.js";
import { shoulderOf } from "./figures.js";

export const ARCHETYPES = {
  /** a boy of about ten: top-knot, short saffron dhoti, the sacred thread */
  child: {
    child: true, skin: [222, 160, 78], cloth: PAL.saffron, border: PAL.vermilion, panel: PAL.vermilion, crown: "knot", longHair: false,
    thread: true, pendant: false, height: 1.25, kind: "child", bones: { headR: 108 },
  },
  /** a young man, a woodcutter or a prince in exile */
  youth: {
    skin: [214, 164, 92], cloth: PAL.saffron, border: PAL.gold, panel: PAL.green, crown: "knot", height: 1.72, kind: "person", bones: {},
  },
  /** a prince or hero: a tall jata crown of beaded coils, saffron and vermilion */
  hero: {
    skin: [218, 160, 74], cloth: PAL.saffron, border: PAL.gold, panel: PAL.vermilion, crown: "mukuta", thread: true, height: 1.8, kind: "person", bones: {},
  },
  /** a king: tall gold crown, red and gold, a moustache */
  king: {
    skin: [206, 156, 96], cloth: PAL.lac, border: PAL.gold, panel: PAL.gold, bandDye: PAL.gold, crown: "kirita", moustache: true,
    height: 1.78, kind: "person", bones: {},
  },
  /** a householder priest: white dhoti, ash marks, a priest's knot, a beard */
  brahmin: {
    skin: [200, 140, 80], cloth: PAL.cream, border: PAL.vermilion, panel: PAL.saffron, crown: "bun", longHair: false, moustache: true,
    ash: true, thread: true, beard: true, beardDye: [70, 62, 58], build: 1.05, height: 1.72, kind: "person", bones: { headR: 96 },
  },
  /** a forest sage: matted top-knot, a long beard, ochre cloth */
  sage: {
    skin: [196, 140, 86], cloth: PAL.ochre, border: PAL.lac, panel: PAL.lac, crown: "knot", hair: [96, 88, 84], moustache: true, inkHair: [96, 88, 84],
    beard: true, beardDye: [150, 144, 138], ash: true, thread: true, height: 1.7, kind: "person", bones: {},
  },
  /** a warrior: short dhoti, a moustache, a broad build */
  warrior: {
    skin: [180, 120, 70], cloth: PAL.indigo, border: PAL.gold, panel: PAL.lac, crown: "knot", moustache: true, dhotiLen: 0.4, build: 1.1,
    height: 1.8, kind: "person", bones: {},
  },
  /** a woman of the village or the forest: a long sari, its end over the shoulder, a bun, a nose ring */
  maiden: {
    female: true, skin: [214, 160, 92], cloth: PAL.lac, border: PAL.gold, topDye: PAL.green, crown: "bun", nosering: true, skirtLong: 0.9, flare: 36,
    bandDye: PAL.gold, height: 1.58, kind: "person", bones: {},
  },
  /** a god (dress it for Yama, Vishnu, Rama, Krishna): tall gold crown, broad, fierce or calm */
  deity: {
    skin: PAL.blue, legDye: PAL.blue, cloth: PAL.vermilion, border: PAL.gold, panel: PAL.maroon, crown: "kirita", crownTall: 1.1, fierce: true,
    moustache: true, fang: true, eyeRed: true, build: 1.15, height: 2.15, kind: "deity", bones: { headR: 96 },
  },
  /** a demon or rakshasa: dark, tusked, a wild mane, a dark gold crown */
  demon: {
    skin: [70, 60, 56], legDye: [70, 60, 56], cloth: PAL.lac, border: PAL.gold, panel: PAL.soot, crown: "kirita", crownDye: [150, 110, 50], crownTall: 1.2,
    fierce: true, moustache: true, tusks: true, eyeRed: true, inkHair: PAL.ink, build: 1.2, height: 2.1, kind: "deity", bones: { headR: 98 },
  },
  /** a rakshasi, a demoness of the epics: dark, wild hair, tusks; told as a giant */
  rakshasi: {
    female: true, skin: [74, 62, 70], cloth: PAL.maroon, border: PAL.gold, topDye: PAL.soot, crown: "wild", tusks: true, fierce: true, eyeRed: true,
    skirtLong: 0.85, flare: 40, height: 2.4, kind: "rakshasa", bones: { headR: 96 },
  },
  /** a vanara of the epics (Hanuman): saffron fur, a pale muzzle, a jata crown, a short dhoti,
   *  his long tail raised behind. He changes his size by his own power (a shapeshifter). */
  vanara: {
    skin: [214, 132, 52], muzzle: PAL.cream, tail: true, cloth: PAL.vermilion, border: PAL.gold, panel: PAL.gold, crown: "mukuta",
    crownDye: [200, 150, 60], beadDye: PAL.vermilion, dhotiLen: 0.35, build: 1.1, height: 1.9, kind: "shapeshifter", bones: {},
  },
  /** a naga woman: a woman above the waist, a serpent's body below it, a fan of cobra hoods
   *  behind her crowned head (Surasa, mother of serpents) */
  naga: {
    female: true, skin: [76, 132, 96], coils: true, coilDye: PAL.green, belly: PAL.cream, hoods: 5, topDye: PAL.gold, crown: "kirita", crownTall: 0.7,
    nosering: true, pallu: false, height: 2.2, kind: "shapeshifter", bones: {},
  },
  /** a yaksha, a guardian spirit of lakes and forests in the epics: a giant tall as a palm,
   *  dark green-blue, round-eyed and fanged, a broad pot-bellied build, a wild crown */
  yaksha: {
    skin: [52, 98, 92], legDye: [52, 98, 92], cloth: PAL.turmeric, border: PAL.vermilion, panel: PAL.lac, crown: "kirita", crownDye: [196, 150, 64], crownTall: 0.9,
    fierce: true, moustache: true, fang: true, eyeRed: true, inkHair: PAL.ink, build: 1.35, height: 5.2, kind: "yaksha", bones: { headR: 100 },
  },
};
/** a queen or princess: the maiden's sari in rose and gold, a gold crown, a little taller */
ARCHETYPES.queen = { ...ARCHETYPES.maiden, cloth: PAL.rose, border: PAL.gold, topDye: PAL.lac, crown: "kirita", crownTall: 0.6, height: 1.62 };

/** An archetype dressed with options: o's fields replace the archetype's (bones merge). The
 *  shoulder joints sit where the drawn chest puts them (bones.shoulderW) unless o says. */
export function castOf(name, o = {}) {
  const a = ARCHETYPES[name];
  if (!a) throw new Error(`no archetype ${name}: one of ${Object.keys(ARCHETYPES).join(", ")}`);
  const dressed = {};
  for (const [k, v] of Object.entries(o)) dressed[k] = k === "bones" ? v : colour(v);
  const spec = { ...a, ...dressed };
  spec.bones = { shoulderW: shoulderOf(spec), ...(a.bones ?? {}), ...(o.bones ?? {}) };
  return spec;
}
