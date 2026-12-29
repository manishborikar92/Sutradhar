// The canon of characters: one design per character, kept once and cast everywhere.
//
// Every character in the library is made with character() (or kin() for a family of look-alike
// extras), which freezes it and records it by id. A rig built from that design is canon; a film that
// copies a character and changes it (a spread with a new crown, say) builds a rig that is not, and
// the cast gate stops it, so a recurring character looks the same in every film.
//
// Each character says who it is (`about`: how the tradition describes them, with the source) and
// which of the rig's marks make it recognisable (`marks`, from MARKS below). Two characters must
// not look alike (tools/likeness.mjs measures it), unless both are extras of one kin.
import crypto from 'node:crypto';

const CANON = new Map();
const KIN = new Map();

/**
 * The marks a character can be known by, each tested against its design, so a mark a character
 * claims is one the rig really draws. They also explain a likeness: the marks two figures share.
 */
export const MARKS = {
  'monkey face': (c) => !!c.vanara,
  'golden fur': (c) => { if (!c.vanara) return false; const [r, g, b] = rgb(c.skin); return r > 180 && g > 110 && b < 90; },
  'white whiskers': (c) => light(c.vanara?.beard),
  'bow on the back': (c) => c.back === 'bow',
  "builder's tools on the back": (c) => c.back === 'tools',
  'bear face': (c) => !!c.riksha,
  'headband': (c) => c.crown?.type === 'headband',
  'coral crown': (c) => c.crown?.type === 'coral',
  'turban': (c) => c.crown?.type === 'turban',
  'flowers in the hair': (c) => c.crown?.type === 'wreath',
  'strings of pearl': (c) => c.crown?.type === 'pearls',
  'hair in a knot': (c) => c.hair?.style === 'bun',
  'shikha': (c) => c.hair?.style === 'shikha',
  'garland': (c) => !!c.garland,
  'blue garment': (c) => { const [r, , b] = rgb(c.garment?.color); return b > r + 50 && b > 120; },
  'scales on the chest': (c) => !!c.armour,
  'golden mail': (c) => !!c.mail,
  'diadem': (c) => c.crown?.type === 'diadem',
  'crown of rays': (c) => c.crown?.type === 'rays',
  'hooded': (c) => !c.female && c.hair?.style === 'veil',
  'four faces': (c) => (c.heads ?? 1) >= 4,
  'four arms': (c) => (c.arms ?? 2) >= 4,
  'long beard': (c) => c.face?.beard?.style === 'long',
  'short beard': (c) => c.face?.beard?.style === 'short',
  'full beard': (c) => !!c.face?.beard && (c.face.beard.style ?? 'full') === 'full',
  'white beard': (c) => !!c.face?.beard && light(c.face.beard.color),
  'dark beard': (c) => !!c.face?.beard && !light(c.face.beard.color),
  'curled moustache': (c) => !!c.face?.moustache && !!c.face?.curl,
  'heavy moustache': (c) => (c.face?.moustache ?? 0) >= 1.8,
  'clean-shaven': (c) => !c.face?.moustache && !c.face?.beard && !c.female && !c.vanara && !c.riksha,
  'tiered crown': (c) => c.crown?.type === 'tiered',
  'kirita crown': (c) => c.crown?.type === 'kirita',
  'jata-mukuta': (c) => c.crown?.type === 'jatamukuta',
  'jata with the crescent': (c) => c.crown?.type === 'jata' && (c.crown.moon ?? 1) > 0,
  'high jata': (c) => c.crown?.type === 'jata' && !(c.crown.moon ?? 1) && !c.crown.feathers,
  'horns': (c) => c.crown?.type === 'horns',
  'karanda crown': (c) => c.crown?.type === 'karanda',
  'peacock feathers': (c) => (c.crown?.feathers ?? 0) > 0,
  'flame crown': (c) => c.crown?.type === 'flame',
  'bare head': (c) => !c.crown,
  'white hair': (c) => light(c.hair?.color),
  'grey streaks': (c) => !!c.hair?.streak,
  'long mane': (c) => c.hair?.style === 'mane',
  'long hair': (c) => !c.female && (c.hair?.style ?? 'fall') === 'fall',
  'sapphires': (c) => /^#2f5fa8$/i.test(c.jewel || ''),
  'wild hair': (c) => c.hair?.style === 'wild',
  'curled hair': (c) => c.hair?.style === 'curls',
  'veiled': (c) => c.hair?.style === 'veil',
  'parted hair': (c) => !!c.hair?.parted,
  'braid': (c) => !!c.female && (c.hair?.style ?? 'braid') === 'braid',
  'third eye': (c) => !!c.face?.thirdEye,
  'blue throat': (c) => !!c.face?.throat,
  'serpent': (c) => !!c.serpent,
  'tiger skin': (c) => c.garment?.pattern === 'tiger',
  'bark cloth': (c) => c.garment?.pattern === 'bark',
  'no ornaments': (c) => !!c.plain,
  'eyes over his body': (c) => !!c.eyes,
  'antelope skin': (c) => c.upper?.kind === 'hide',
  'shawl': (c) => !!c.upper && c.upper.kind !== 'hide',
  'fangs': (c) => !!c.face?.fangs,
  'nose ring': (c) => !!c.face?.noseRing,
  'tripundra': (c) => c.face?.tilak === 'lines',
  'namam': (c) => c.face?.tilak === 'namam',
  'moon-pale skin': (c) => luma(c.skin) > 205,
  'blue skin': (c) => { const [r, , b] = rgb(c.skin); return b > r + 20; },
  'green skin': (c) => { const [r, g, b] = rgb(c.skin); return g > r + 15 && g > b; },
  'dark skin': (c) => luma(c.skin) < 110,
  'red-gold skin': (c) => { const [r, g, b] = rgb(c.skin); return r > 205 && g >= 110 && g <= 150 && b < 100; },
  'star jewel': (c) => !!c.face?.tikka,
  'heavy build': (c) => (c.build?.waist ?? 1) >= 1.15 || (c.build?.limb ?? 1) >= 1.2,
  'slight build': (c) => (c.build?.chest ?? 1) <= 0.96,
  'holds kamandalu': (c) => held(c, 'kamandalu'),
  'holds the Vedas': (c) => held(c, 'vedas'),
  'holds a mala': (c) => held(c, 'mala'),
  'holds a sceptre': (c) => held(c, 'sceptre'),
  'holds a staff': (c) => held(c, 'staff'),
  'holds a lotus': (c) => held(c, 'lotus'),
  'holds a mace': (c) => held(c, 'mace'),
  'holds a bow': (c) => held(c, 'bow'),
  'holds a conch': (c) => held(c, 'conch'),
  'holds a discus': (c) => held(c, 'chakra'),
  'holds a sword': (c) => held(c, 'sword'),
  'holds a trishul': (c) => held(c, 'trishul'),
  'holds a plough': (c) => held(c, 'plough'),
  'holds a hammer': (c) => held(c, 'hammer'),
  'holds a vajra': (c) => held(c, 'vajra'),
  "holds a builder's square": (c) => held(c, 'square'),
  'yellow garment': (c) => { const [r, g, b] = rgb(c.garment?.color); return r > 200 && g > 160 && b < 90; },
};

function held(c, thing) {
  return Object.values(c.holds || {}).includes(thing);
}

function rgb(hex) {
  const n = parseInt((hex || '#000000').slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function luma(hex) {
  const [r, g, b] = rgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** A colour is light (white or silver hair, a white beard) when its luma is high. */
function light(hex) {
  return !!hex && luma(hex) > 170;
}

/** The marks a design really carries. */
export function traits(c) {
  return Object.keys(MARKS).filter((m) => MARKS[m](c));
}

function freeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) freeze(v);
  }
  return o;
}

const stable = (o) => (o && typeof o === 'object'
  ? (Array.isArray(o) ? `[${o.map(stable).join(',')}]` : `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(',')}}`)
  : JSON.stringify(o));

/** A short fingerprint of a design: the same design always gives the same one. */
export function fingerprint(c) {
  return crypto.createHash('sha256').update(stable(c)).digest('hex').slice(0, 12);
}

/** Add a character to the canon. Its id must be new; the design is frozen. */
export function character(spec) {
  if (!spec.id) throw new Error('a character needs an id');
  const prior = CANON.get(spec.id);
  if (prior) {
    if (fingerprint(prior) === fingerprint(spec)) return prior;
    throw new Error(`two characters are called ${spec.id}; each id names one design`);
  }
  const c = freeze({ ...spec });
  CANON.set(c.id, c);
  return c;
}

/**
 * A kin: a family of look-alike extras made by make(k) for k in 0..size-1 (the twenty-seven
 * nakshatras, a court of devas). Its members are crowd: they may resemble each other, never a
 * principal character. kin(name, size, make)(k) is the member's design.
 */
export function kin(name, size, make) {
  const f = (k = 0) => character({ ...make(((k % size) + size) % size), kin: name, crowd: true });
  f.kin = { name, size };
  KIN.set(name, f);
  return f;
}

/** Every design in the canon (call members() first to include every kin's members). */
export function canon() {
  return [...CANON.values()];
}

/** Every member of every kin, made so that the canon holds them. */
export function members() {
  return [...KIN.values()].flatMap((f) => Array.from({ length: f.kin.size }, (_, k) => f(k)));
}

/** Whether a design is the canon's own for its id, and if not, why. */
export function check(c) {
  const own = c?.id && CANON.get(c.id);
  if (!own) return { canon: false, why: `${c?.id ?? 'a figure'} is not a character in theatre/cast` };
  if (own === c || fingerprint(own) === fingerprint(c)) return { canon: true };
  const changed = Object.keys({ ...own, ...c }).filter((k) => stable(own[k]) !== stable(c[k]));
  return { canon: false, why: `${c.id} differs from its design in theatre/cast (${changed.join(', ')}); change the character there, not in the film` };
}
