/**
 * The toon look's cast library: the recurring characters of Silent Stories and the stock
 * people around them, at real heights with cartoon proportions (a big head on the shared
 * skeleton). A film picks an archetype and dresses it:
 *
 *   castOf("thief", { capRgb: "red", height: 1.7 })
 *
 * Colours are names from look.js COL or [r, g, b]. The recurring three (tenali, king, birbal's
 * court) keep their design from film to film, so viewers know them at a glance.
 */
import { COL } from "./look.js";

/** Toon proportions: the head about a third bigger than the realistic rig's. */
const TOON = { headR: 168 };

export const ARCHETYPES = {
  /** Tenali Rama: the court's wit. Shaven head with a tuft, a tilak, a thin moustache, a saffron
   *  dhoti and a white scarf: quick, small and always half a step ahead. */
  tenali: {
    skin: COL.tan, cloth: COL.saffron, border: COL.red, hair: "tuft", mark: "tilak", moustache: "thin",
    top: "bare", scarf: "cream", height: 1.62, kind: "person", bones: { ...TOON }, earring: true,
  },
  /** Krishnadevaraya, the king: a round belly, a jewelled turban with a plume, a big moustache,
   *  a purple jacket with a gold sash. Proud, easily surprised, quick to laugh. */
  king: {
    skin: COL.skin, cloth: COL.cream, border: COL.gold, hair: "turban", turbanRgb: COL.marigold, moustache: "curl",
    top: "jacket", topRgb: COL.purple, sleeve: COL.purple, longSleeve: true, sash: "red", necklace: true, belly: 0.6,
    feet: "red", curl: true, height: 1.72, kind: "person", bones: { ...TOON },
  },
  /** A courtier: tall and thin, a green jacket, a small turban, a pointed beard. Jealous of Tenali. */
  courtier: {
    skin: COL.skin, cloth: COL.cream, border: COL.green, hair: "turban", turbanRgb: COL.teal, beard: true, hairRgb: COL.charcoal,
    top: "jacket", topRgb: COL.green, sleeve: COL.green, longSleeve: true, sash: "olive", feet: "wood",
    height: 1.8, kind: "person", bones: { ...TOON, upper: 185, fore: 175 },
  },
  /** Tenali's wife (Kamala): hair in a bun with a flower, a bindi, a blue sari. Sharp, unimpressed. */
  wife: {
    skin: COL.tan, cloth: COL.blue, border: COL.marigold, hair: "bun", mark: "bindi", top: "jacket", topRgb: COL.rani,
    scarf: "blue", skirtLong: 0.95, flare: 40, height: 1.52, kind: "person", bones: { ...TOON }, earring: true,
  },
  /** A thief: a dark rag tied over the head, stubble, a striped vest and a short lungi. Two of them
   *  are a pair: dress the second with another rag colour and height. */
  thief: {
    skin: COL.brown, cloth: COL.charcoal, border: COL.grey, hair: "cap", capRgb: COL.charcoal, stubble: true, moustache: "thin",
    top: "bare", thread: false, skirtLong: 0, flare: 30, height: 1.66, kind: "person", bones: { ...TOON }, earring: false,
  },
  /** A palace guard: a red turban, a moustache, a spear in the hand (the film draws the spear). */
  guard: {
    skin: COL.brown, cloth: COL.cream, border: COL.red, hair: "turban", turbanRgb: COL.red, moustache: "big",
    top: "jacket", topRgb: COL.red, sleeve: COL.red, sash: "gold", height: 1.76, kind: "person", bones: { ...TOON },
  },
  /** A villager: short hair, a plain kurta and dhoti. */
  villager: {
    skin: COL.tan, cloth: COL.cream, hair: "short", top: "jacket", topRgb: COL.teal, height: 1.66, kind: "person", bones: { ...TOON },
  },
  /** A child: big head, short hair, a plain shirt. */
  child: {
    skin: COL.tan, cloth: COL.blue, hair: "short", top: "jacket", topRgb: COL.marigold, height: 1.2, kind: "child", bones: { headR: 190 },
  },
};

/** An archetype dressed with options: o's fields replace the archetype's (bones merge). */
export function castOf(name, o = {}) {
  const a = ARCHETYPES[name];
  if (!a) throw new Error(`no archetype ${name}: one of ${Object.keys(ARCHETYPES).join(", ")}`);
  const keep = ["hair", "mark", "moustache", "top", "feet"];
  const dressed = {};
  for (const [k, v] of Object.entries(o)) dressed[k] = typeof v === "string" && COL[v] && !keep.includes(k) ? COL[v] : v;
  return { ...a, ...dressed, bones: { ...(a.bones ?? {}), ...(o.bones ?? {}) } };
}
