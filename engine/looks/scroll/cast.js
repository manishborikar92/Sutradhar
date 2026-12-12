/**
 * The scroll look's cast library: phad figures at real heights. A film picks an archetype and
 * dresses it (skin, cloth, jacket, turban, crown, halo, flames, height ...):
 *
 *   castOf("deity", { skin: "fair", cloth: "green", height: 2.1 })
 *
 * Colours are names from look.js COLORS or [r, g, b].
 */
import { COLORS } from "./look.js";

export const ARCHETYPES = {
  /** a Rajput king: a turban with a plume, a curled moustache, a dotted angarkha, a sash, a
   *  long jama to the ankle */
  king: {
    skin: COLORS.skin, headdress: "turban", turban: COLORS.vermilion, mustache: true, jacket: COLORS.ochre, border: COLORS.vermilion,
    sash: COLORS.green, cloth: COLORS.white, clothDot: COLORS.vermilion, skirtLong: 0.85, flare: 46, jewels: true, height: 1.8, kind: "person", bones: {},
  },
  /** a god: a tall gold crown, a halo, jewels, a dhoti to the ankle */
  deity: {
    skin: COLORS.fair, headdress: "crown", halo: true, jewels: true, cloth: COLORS.yellow, clothDot: COLORS.vermilion, border: COLORS.green,
    skirtLong: 0.85, flare: 40, height: 2.1, kind: "deity", bones: {},
  },
  /** the god of fire: red skin, a crown of flames, a halo, a dhoti */
  fire: {
    skin: COLORS.agni, flames: true, halo: true, jewels: true, cloth: COLORS.yellow, clothDot: COLORS.vermilion, border: COLORS.maroon,
    skirtLong: 0.8, flare: 40, height: 2.05, kind: "deity", bones: {},
  },
};

/** An archetype dressed with options: o's fields replace the archetype's (bones merge). */
export function castOf(name, o = {}) {
  const a = ARCHETYPES[name];
  if (!a) throw new Error(`no archetype ${name}: one of ${Object.keys(ARCHETYPES).join(", ")}`);
  const dressed = {};
  for (const [k, v] of Object.entries(o)) dressed[k] = typeof v === "string" && COLORS[v] ? COLORS[v] : v;
  return { ...a, ...dressed, bones: { ...(a.bones ?? {}), ...(o.bones ?? {}) } };
}
