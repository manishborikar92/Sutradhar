/**
 * The paper look's cast library: jointed cut-paper figures at real heights. A film picks an
 * archetype and dresses it (fur, skin, cloth, crown, scarf, height ...):
 *
 *   castOf("deity", { cloth: "marigold", scarf: "rani", height: 2.05 })
 *
 * Papers are names from look.js PAPERS or [r, g, b].
 */
import { PAPERS } from "./look.js";

export const ARCHETYPES = {
  /** a monkey child: a big round head with a pale muzzle, fur body, a long curling tail, a red
   *  loincloth; short legs, so the hip sits lower than a grown body's */
  "monkey-child": {
    monkey: true, tail: true, fur: PAPERS.fur, skin: [244, 206, 156], cloth: PAPERS.vermilion, skirtLong: 0, flare: 20,
    rosette: false, border: PAPERS.marigold, height: 1.05, kind: "child",
    bones: { headR: 120, thigh: 200, shin: 190, upper: 160, fore: 150, hipY: -382, shoulderY: -712, neckY: -724 },
  },
  /** a god: a tall gold crown, jewels, a long scarf, a dhoti to the ankle */
  deity: {
    skin: [236, 190, 120], crown: true, jewels: true, mustache: true, cloth: PAPERS.marigold, border: PAPERS.vermilion,
    skirtLong: 0.85, flare: 40, scarf: PAPERS.rani, height: 2.05, kind: "deity", bones: {},
  },
  /** a householder: hair, a short dhoti */
  person: {
    skin: PAPERS.skin, cloth: PAPERS.white, border: PAPERS.indigo, skirtLong: 0.6, height: 1.7, kind: "person", bones: {},
  },
};

/** An archetype dressed with options: o's fields replace the archetype's (bones merge). */
export function castOf(name, o = {}) {
  const a = ARCHETYPES[name];
  if (!a) throw new Error(`no archetype ${name}: one of ${Object.keys(ARCHETYPES).join(", ")}`);
  const dressed = {};
  for (const [k, v] of Object.entries(o)) dressed[k] = typeof v === "string" && PAPERS[v] ? PAPERS[v] : v;
  return { ...a, ...dressed, bones: { ...(a.bones ?? {}), ...(o.bones ?? {}) } };
}
