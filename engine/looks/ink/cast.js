/**
 * The ink look's cast library: people as a Kalighat painter draws them, at real heights. A film
 * picks an archetype and dresses it (skin, cloth, border, hair, mark, height ...):
 *
 *   castOf("student", { cloth: "ochre", height: 1.4 })
 *
 * Paints are names from look.js PAINT or [r, g, b].
 */
import { PAINT } from "./look.js";

export const ARCHETYPES = {
  /** a boy student at a hermitage: shaven head with a tuft, sacred thread, plain cloth */
  student: {
    skin: PAINT.skin, cloth: [236, 222, 190], border: PAINT.vermilion, hair: "shikha", mark: "tilak", thread: true,
    height: 1.42, kind: "child", bones: { headR: 96 },
  },
  /** a teacher of the forest: matted hair, grey beard, ash marks, an ochre upper cloth, beads */
  sage: {
    skin: PAINT.sage, cloth: [244, 236, 214], border: PAINT.ochre, hair: "jata", beard: true, mark: "tripundra", thread: true,
    uttariya: "ochre", beads: true, earring: false, height: 1.7, kind: "person", bones: {},
  },
  /** a householder or older pupil: short hair, striped cloth */
  householder: {
    skin: PAINT.skin, cloth: PAINT.indigo, border: PAINT.ochre, hair: "short", mark: "tilak", height: 1.7, kind: "person", bones: {},
  },
  /** a woman of the village: hair in a bun, a sari to the ankle */
  woman: {
    skin: PAINT.skin, cloth: PAINT.vermilion, border: PAINT.ochre, hair: "bun", skirtLong: 0.9, flare: 36, height: 1.56, kind: "person", bones: {},
  },
};

/** An archetype dressed with options: o's fields replace the archetype's (bones merge). */
export function castOf(name, o = {}) {
  const a = ARCHETYPES[name];
  if (!a) throw new Error(`no archetype ${name}: one of ${Object.keys(ARCHETYPES).join(", ")}`);
  const dressed = {};
  for (const [k, v] of Object.entries(o)) dressed[k] = typeof v === "string" && PAINT[v] && !["hair", "mark"].includes(k) ? PAINT[v] : v;
  return { ...a, ...dressed, bones: { ...(a.bones ?? {}), ...(o.bones ?? {}) } };
}
