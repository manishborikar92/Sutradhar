// Characters of the Puranas: gods, the moon, the Prajapati Daksha and the nakshatras. Each is one
// design on the shared humanoid rig (rig/humanoid.mjs), kept in the canon (canon.mjs) and cast the
// same in every film; `about` says how the tradition describes them and `marks` what makes each
// one recognisable at a glance.
import { character, kin } from './canon.mjs';

export const chandra = character({
  id: 'chandra',
  about: 'Chandra (Soma), the moon: young, fair as moonlight and dressed in white, crowned, holding a white lotus (Matsya Purana 94; Vishnudharmottara 3.68).',
  marks: ['moon-pale skin', 'tiered crown', 'holds a lotus', 'slight build'],
  skin: '#e6ebf2',
  hair: { color: '#1c1a24' },
  face: { moustache: 0.5, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 4, color: '#e9edf5', plume: '#9fc3e8' },
  garment: { color: '#f6f2e6', border: '#8fb6e0', pleat: '#8fb6e0', dots: '#5f86c0' },
  sash: '#7fa7d8',
  thread: '#fff4dc',
  holds: { B: 'lotus' },
  build: { chest: 0.96, waist: 0.96 },  // young and straight
});

export const daksha = character({
  id: 'daksha',
  about: "Daksha Prajapati, Brahma's son and lord of the progenitors, father of the twenty-seven nakshatras: a proud, stern king of middle years who rules and performs the great sacrifices (Bhagavata Purana 4.2-4.7; Shiva Purana, Rudra Samhita 2).",
  marks: ['kirita crown', 'curled hair', 'grey streaks', 'curled moustache', 'short beard', 'dark beard', 'shawl', 'holds a sceptre', 'heavy build'],
  skin: '#c99868',
  hair: { color: '#2a2420', style: 'curls', streak: '#a8a29a', length: 34 },
  face: { moustache: 2.2, curl: true, tilak: 'line', beard: { color: '#3a3430', style: 'short' }, earJewel: '#2f8a6a' },
  crown: { type: 'kirita', height: 70, jewel: '#2f8a6a' },
  garment: { color: '#5a2448', border: '#e2b13a', pleat: '#e2b13a', dots: '#e2b13a' },
  upper: { kind: 'shawl', color: '#2f6a50', border: '#e2b13a' },
  thread: '#fff4dc',
  holds: { B: 'sceptre' },
  build: { chest: 1.12, waist: 1.28, limb: 1.06 },  // a king of middle years, heavy at the middle
});

export const brahma = character({
  id: 'brahma',
  about: 'Brahma the creator, Chaturmukha: four faces (one for each Veda) and four arms holding the Vedas, a mala, the kamandalu and a blessing; red-gold, white-bearded and old, his locks piled in a jata-mukuta, the antelope skin of the sacrificer over his shoulder (Matsya Purana 260; Vishnudharmottara 3.44).',
  marks: ['four faces', 'four arms', 'long beard', 'white beard', 'white hair', 'jata-mukuta', 'antelope skin', 'holds kamandalu', 'holds the Vedas', 'holds a mala', 'red-gold skin'],
  skin: '#e0884a',
  heads: 4,
  arms: 4,
  hair: { color: '#e8e2d4', length: 30 },
  face: { tilak: 'namam', beard: { color: '#f3eee0', style: 'long' } },
  crown: { type: 'jatamukuta', hair: '#e8e2d4', height: 66 },
  garment: { color: '#f4efe2', border: '#c8402c', pleat: '#c8402c', dots: '#c8402c', length: 146, flare: 1.0 },
  upper: { kind: 'hide', color: '#3a2c22', spots: '#efe2c0' },
  thread: '#fff4dc',
  holds: { B: 'kamandalu', B2: 'vedas', F2: 'mala' },
  build: { chest: 1.08, waist: 1.12 },  // the grandsire of creation, broad and settled
});

export const shiva = character({
  id: 'shiva',
  about: 'Shiva as the reference films and temple tradition show him: ash-blue skin, the tripundra and a closed third eye, the jata piled high with the crescent at its side, Vasuki coiled at his throat with his hood spread behind the head, the blue throat that held the poison, a tiger skin to the knee, the trishul with its damaru, and a calm half-lowered gaze (Shiva Purana; Linga Purana).',
  marks: ['blue skin', 'jata with the crescent', 'third eye', 'blue throat', 'serpent', 'tiger skin', 'long mane', 'tripundra', 'holds a trishul'],
  skin: '#9db4d4',
  hair: { color: '#221a16', style: 'mane', length: 96 },
  face: { tilak: 'lines', earJewel: '#c8322a', thirdEye: true, throat: '#3c5a9a', calm: true, eye: 1.18, liner: true, lips: '#a5484a' },
  headScale: 1.0,
  crown: { type: 'jata', color: '#2a201c', height: 72, moon: 1 },
  serpent: { color: '#3f8a5a', heads: 5 },
  garment: { color: '#e2a93e', border: '#3a2a1c', pleat: '#3a2a1c', pattern: 'tiger', length: 128, flare: 0.86 },
  thread: '#d8c8a0',
  holds: { B: 'trishul' },
  build: { chest: 1.18, waist: 1.02, limb: 1.1 },  // the yogi: broad shoulders, a lean strong middle
});

export const kirata = character({
  id: 'kirata',
  about: 'Shiva as the Kirata, the mountain hunter who came to try Arjuna: tall and bright, his matted hair tied up with peacock feathers, a tiger skin, rudraksha and a great bow; a calm face that gives nothing away (Mahabharata, Vana Parva 39 in the critical edition; the feathers from the Kiratamurti of the southern temples).',
  marks: ['peacock feathers', 'long mane', 'tripundra', 'tiger skin', 'holds a bow', 'dark skin'],
  skin: '#8a5434',
  headScale: 1.04,
  build: { chest: 1.16, waist: 1.04, limb: 1.12 },
  hair: { color: '#1d1410', style: 'mane', length: 84 },
  face: { moustache: 0.55, curl: false, tilak: 'lines', earJewel: '#e2d3a8' },
  crown: { type: 'jata', color: '#2a1c14', height: 58, moon: 0, feathers: 3 },
  garment: { color: '#c98a3a', border: '#3a2414', pleat: '#5b7a3a', pattern: 'tiger', length: 104, flare: 0.92 },
  thread: '#e6d6ac',
  holds: { B: 'bow' },
});

export const parvati = character({
  id: 'parvati',
  about: 'Parvati (Uma, Gauri), daughter of the Himalaya and wife of Shiva: golden-skinned, two-armed when she stands beside him, the karanda-mukuta of the goddesses on her head and a blue lotus in her hand (Vishnudharmottara 3; Amshumadbhedagama).',
  marks: ['karanda crown', 'braid', 'nose ring', 'holds a lotus'],
  female: true,
  skin: '#eec27e',
  hair: { color: '#1a1418', length: 116 },
  face: { tilak: 'dot', noseRing: true, liner: true, eye: 1.12 },
  crown: { type: 'karanda', jewel: '#2f8a6a' },
  garment: { color: '#1f7a5c', border: '#d9a53a', pleat: '#b8322a', dots: '#f6e3a8' },
  blouse: '#8f2445',
  sash: '#e8b84a',
  holds: { B: 'lotus' },
});

export const kirati = character({
  id: 'kirati',
  about: 'Parvati as the huntress who walked beside the Kirata, in the same guise as his: brown-skinned, leaves and peacock feathers in her hair, a bark-brown cloth (Mahabharata, Vana Parva 39: with Uma, dressed as he was).',
  marks: ['peacock feathers', 'long mane', 'nose ring', 'dark skin'],
  female: true,
  skin: '#8f5a38',
  hair: { color: '#1a1210', style: 'mane', length: 70 },
  face: { tilak: 'dot', noseRing: true, liner: true },
  crown: { type: 'feathers', feathers: 2, color: '#b8322a' },
  garment: { color: '#7a5a2c', border: '#5b8a3c', pleat: '#5b8a3c', dots: '#e6d6ac' },
  blouse: '#4e6b34',
});

export const agni = character({
  id: 'agni',
  about: 'Agni, the fire, mouth of the gods: red-gold, crowned with flames, his hair and beard tawny, robed in smoke-dark cloth; it was he who had Varuna give Arjuna the Gandiva and the two quivers that never empty (Mahabharata, Adi Parva; Vishnudharmottara 3.56).',
  marks: ['flame crown', 'red-gold skin', 'full beard'],
  skin: '#e07a3a',
  hair: { color: '#7a2f14', style: 'curls', length: 30 },
  face: { moustache: 1.8, tilak: 'line', beard: { color: '#a8461c' }, earJewel: '#ffd27a' },
  crown: { type: 'flame', color: '#f2a52e' },
  garment: { color: '#4a2a34', border: '#f2a52e', pleat: '#f2a52e', dots: '#f2a52e' },
  sash: '#f2a52e',
  build: { chest: 1.1, waist: 1.08 },
});

/** The devas of Indra's court, extras who stand together: youthful and beardless as the gods are
 * shown, in short kiritas and coloured shawls, each holding a lotus; one cut in four colourings. */
export const deva = kin('deva', 4, (k) => ({
  id: `deva${k}`,
  about: 'A deva of the heavenly court: youthful and beardless, crowned with a kirita, jewelled, holding a lotus (Vishnudharmottara 3).',
  skin: ['#e9c99a', '#e2b98a', '#d9b48a', '#f0d4a8'][k],
  hair: { color: '#1d1611', style: 'cap' },
  face: { tilak: 'dot', earJewel: ['#2f8f86', '#c8402c', '#7a3f8f', '#e07b2c'][k] },
  crown: { type: 'kirita', height: 46, jewel: ['#2f8f86', '#c8402c', '#7a3f8f', '#e07b2c'][k] },
  garment: { color: ['#f2e2b0', '#e6d0f0', '#d6ecd8', '#f6d6c4'][k], border: '#e2b13a', pleat: '#e2b13a', dots: '#c8402c' },
  upper: { kind: 'shawl', color: ['#2f8f86', '#c8402c', '#7a3f8f', '#e07b2c'][k], border: '#e2b13a' },
  holds: { B: 'lotus' },
  build: { chest: 1.0 + (k % 2) * 0.04, waist: 1.0 },
}));

const WIFE = ['#2f7f86', '#7a3f8f', '#3f7a4a', '#e0a83a', '#8f2f3a', '#2f5f9a', '#d9822b', '#5a8a3a', '#b8527a'];
const SKIN = ['#e2b98a', '#d6a86a', '#c99868'];
const TRIM = ['#e2b13a', '#fff1c8', '#c8402c'];

/** The moon's other wives among the nakshatras, extras who stand together: one cut, each in her
 * own colours (sari, skin and trim), so no two of the twenty-six are the same. */
export const nakshatra = kin('nakshatra', 26, (k) => ({
  id: `nakshatra${k}`,
  about: "One of Daksha's daughters, the nakshatras, married to the moon.",
  female: true,
  skin: SKIN[Math.floor(k / WIFE.length) % SKIN.length],
  hair: { color: '#1d1611', style: 'veil', length: 200 + (k % 3) * 14 },
  face: { tilak: 'dot', noseRing: true },
  garment: { color: WIFE[k % WIFE.length], border: TRIM[(k + Math.floor(k / WIFE.length)) % TRIM.length], pleat: TRIM[(k + Math.floor(k / WIFE.length)) % TRIM.length], dots: '#fff1c8' },
  blouse: ['#b8322a', '#e2b13a', '#2f5f9a'][(k + 2 * Math.floor(k / WIFE.length)) % 3],
}));

export const rohini = character({
  id: 'rohini',
  about: 'Rohini, the brightest of the nakshatras and the one the moon loved above her sisters: red-clad, crowned higher than they, a star at her brow (Taittiriya Samhita 2.3.5; Padma Purana).',
  marks: ['star jewel', 'braid', 'nose ring', 'tiered crown'],
  female: true,
  skin: '#e9c296',
  hair: { color: '#1d1611', length: 240 },
  face: { tilak: 'dot', noseRing: true, tikka: '#fff3c4' },
  crown: { type: 'tiered', tiers: 3, color: '#f3d27a', plume: '#f2a7a0' },
  garment: { color: '#c8452e', border: '#f3d27a', pleat: '#f3d27a', dots: '#fff1c8' },
  blouse: '#f3d27a',
  sash: '#f2a7a0',
});

export const vishnu = character({
  id: 'vishnu',
  about: 'Vishnu the preserver (Hari, Achyuta): dark rain-cloud blue, young and beardless, a tall gold kirita, yellow silk (pitambara), four arms holding the conch, the discus, the mace and the lotus (Vishnudharmottara 3.85; Matsya Purana 258; Shiva Purana, Vidyeshvara Samhita 6-8).',
  marks: ['four arms', 'kirita crown', 'clean-shaven', 'yellow garment', 'holds a conch', 'holds a discus', 'holds a mace', 'holds a lotus', 'namam'],
  skin: '#3d5c9e',
  arms: 4,
  hair: { color: '#141018', length: 40 },
  face: { tilak: 'namam', earJewel: '#e2b13a', eye: 1.1, liner: true },
  crown: { type: 'kirita', height: 96, jewel: '#c8322a' },
  garment: { color: '#f0c230', border: '#c8322a', pleat: '#c8322a', dots: '#fff1c8', length: 170 },
  sash: '#c8322a',
  thread: '#fff4dc',
  holds: { B: 'mace', F: 'lotus', B2: 'chakra', F2: 'conch' },
  build: { chest: 1.1, waist: 0.98, limb: 1.04 },  // youthful and strong, the protector
});

const SAPPHIRE = '#2f5fa8';

export const shani = character({
  id: 'shani',
  about: 'Shani (Shanaishchara), son of Surya and Chhaya and lord of the planet Saturn: dark blue-grey, crowned, dressed in blue, his gem the blue sapphire, the crow his mount, holding a bow (Matsya Purana 94; Vishnudharmottara 3.69; Brihat Samhita).',
  marks: ['blue skin', 'tiered crown', 'holds a bow', 'long hair', 'sapphires'],
  skin: '#5b6273',
  hair: { color: '#2d2e38' },
  face: { moustache: 1, moustacheColor: '#434858', earJewel: SAPPHIRE, ear: { rim: 'petals', drop: 'bead' }, bead: true },
  crown: {
    type: 'tiered', color: '#cbac47', finial: 'bud', plume: { kind: 'feather', color: '#23242e' },
    tiers: [
      { y: [-110, -86.8], b: [-18.7, 38], t: [-14.5, 33.5], jewel: SAPPHIRE, r: 5, petals: true, dots: false },
      { y: [-131, -110], b: [-12, 31.5], t: [-8.5, 28], jewel: SAPPHIRE, r: 3.6 },
    ],
  },
  garment: { color: '#55659e', motif: 'diamonds', dots: '#cbac47', pleat: { color: '#2b3150' } },
  jewel: SAPPHIRE,
  sash: '#454c5a',
  holds: { B: 'bow' },
});

export const dadhichi = character({
  id: 'dadhichi',
  about: "Dadhichi (Dadhicha), the high-souled rishi across the Saraswati whose bones became Indra's vajra: a lean, upright ascetic and a worshipper of Shiva, his matted locks bound up high, ash on his brow, in bark cloth and no ornament but a mala (Mahabharata, Vana Parva 100; Shiva Purana, Shatarudra Samhita 24).",
  marks: ['high jata', 'long beard', 'white beard', 'tripundra', 'bark cloth', 'no ornaments', 'holds a mala'],
  plain: true,
  skin: '#c08a5c',
  hair: { color: '#8d7f70', style: 'mane', length: 62 },
  face: { tilak: 'lines', beard: { color: '#dcd5c6', style: 'long' }, calm: true, eye: 1.08 },
  crown: { type: 'jata', color: '#8d7f70', height: 58, moon: 0 },
  garment: { color: '#c9803c', pattern: 'bark', motif: 'none', border: '#7a4a22', pleat: '#a8652c', length: 150 },
  thread: '#fff4dc',
  holds: { B: 'mala' },
  build: { chest: 1.0, waist: 0.9, limb: 0.92 },  // worn thin by penance, and straight
});

export const tvashtri = character({
  id: 'tvashtri',
  about: "Tvashtri, the craftsman of the gods, who shaped the vajra from the sage's bones with great care: copper-skinned, thick in the arm, his beard trimmed for the fire, a hammer in his hand (Mahabharata, Vana Parva 100).",
  marks: ['holds a hammer', 'karanda crown', 'full beard', 'dark beard', 'heavy build', 'curled hair'],
  skin: '#b8683e',
  hair: { color: '#3a2318', style: 'curls', length: 14 },
  face: { moustache: 1.5, tilak: 'dot', beard: { color: '#4a2c1c' }, earJewel: '#2f8f86', ear: { rim: 'dots', drop: 'bead' } },
  crown: { type: 'karanda', tiers: 3, height: 48, jewel: '#2f8f86' },
  garment: { color: '#22606a', border: '#e2b13a', pleat: '#e08a3a', dots: '#e2b13a', motif: 'diamonds', length: 118 },
  sash: '#e08a3a',
  holds: { B: 'hammer' },
  build: { chest: 1.16, waist: 1.12, limb: 1.24 },
});

export const vritra = character({
  id: 'vritra',
  about: 'Vritra, lord of the asuras who beat the gods: vast enough to fill the earth and the sky, dark, decked in gold (Mahabharata, Vana Parva 100-101; Shiva Purana, Shatarudra Samhita 24).',
  marks: ['horns', 'fangs', 'wild hair', 'dark skin', 'heavy build', 'heavy moustache', 'full beard', 'holds a mace'],
  skin: '#5b3f63',
  vast: true,
  headScale: 1.18,
  build: { chest: 1.36, waist: 1.2, limb: 1.4, arm: 1.08, leg: 1.02 },
  hair: { color: '#24161f', style: 'wild' },
  face: { moustache: 2.4, curl: true, fierce: true, fangs: true, beard: { color: '#24161f' }, earJewel: '#e0482c', ear: { rim: 'petals', drop: 'point' } },
  crown: { type: 'horns', horn: '#dcc49a', jewel: '#e0482c' },
  garment: { color: '#7d1f26', border: '#e7b53c', pleat: '#e7b53c', dots: '#e7b53c', flare: 1.1, length: 124 },
  sash: '#e7b53c',
  jewel: '#e0482c',
  holds: { B: 'mace' },
});

/** Vritra's host, extras who stand together: small horns, bared teeth, one cut in four colourings. */
export const asura = kin('asura', 4, (k) => ({
  id: `asura${k}`,
  about: "A soldier of Vritra's host: horned and fierce, gold at the throat, armed for the assault on heaven (Mahabharata, Vana Parva 100).",
  skin: ['#7a4038', '#4f6070', '#6c6a38', '#77706e'][k],
  thread: '#3a2418',
  hair: { color: ['#1c1416', '#5a1f18', '#1f1a14', '#2a1826'][k], style: k % 2 ? 'curls' : 'mane', length: 26 },
  face: { moustache: 1.6 + (k % 2) * 0.5, fierce: true, fangs: true, earJewel: '#c8402c' },
  crown: { type: 'horns', span: 0.56, horn: ['#cbb488', '#e0d2ae', '#a8906a', '#d8bf94'][k], jewel: ['#2f8f86', '#c8402c', '#7a3f8f', '#e07b2c'][k] },
  garment: { color: ['#2c3440', '#6a1f24', '#3a2440', '#28402f'][k], border: '#c99a34', pleat: '#c99a34', pattern: k % 2 ? 'tiger' : undefined, length: 104 },
  holds: { B: k === 2 ? 'mace' : 'sword' },
  build: { chest: 1.12 + (k % 2) * 0.05, waist: 1.08, limb: 1.14 },
}));

/** The three sons of Taraka, who stand together: each wears the metal of his own city, gold, silver or black iron. */
export const tripuri = kin('tripuri', 3, (k) => ({
  id: `tripuri${k}`,
  about: `${['Tarakaksha', 'Kamalaksha', 'Vidyunmali'][k]}, a son of the Asura Taraka and lord of the city of ${['gold', 'silver', 'black iron'][k]}: a king, fanged and proud, dressed in his city's metal (Mahabharata, Karna Parva 33).`,
  marks: [['tiered crown', 'curled moustache', 'fangs'], ['kirita crown', 'short beard', 'fangs'], ['horns', 'full beard', 'wild hair', 'fangs']][k],
  skin: ['#a4552e', '#5c7088', '#54433f'][k],
  hair: [{ color: '#2a1410' }, { color: '#d6d9e2', style: 'curls', length: 40 }, { color: '#17120f', style: 'wild' }][k],
  face: [
    { moustache: 2.1, curl: true, fierce: true, fangs: true, tilak: 'line', earJewel: '#c8322a' },
    { fierce: true, fangs: true, tilak: 'dot', beard: { color: '#d6d9e2', style: 'short' }, earJewel: '#2f6fb0' },
    { moustache: 2.2, fierce: true, fangs: true, beard: { color: '#17120f' }, earJewel: '#ff7a2e' },
  ][k],
  crown: [
    { type: 'tiered', tiers: 4, color: '#f2bd3e', plume: '#c8322a', finial: 'spire', jewel: '#c8322a' },
    { type: 'kirita', height: 84, color: '#d5dee8', jewel: '#2f6fb0' },
    { type: 'horns', span: 0.86, horn: '#77747e', jewel: '#ff7a2e' },
  ][k],
  garment: [
    { color: '#e0a02c', border: '#8a1f24', pleat: '#8a1f24', dots: '#8a1f24', length: 142 },
    { color: '#c3cedb', border: '#2f5a92', pleat: '#2f5a92', dots: '#2f5a92', length: 142 },
    { color: '#34333c', border: '#a8481f', pleat: '#a8481f', dots: '#a8481f', length: 122 },
  ][k],
  sash: ['#8a1f24', '#2f5a92', '#a8481f'][k],
  jewel: ['#c8322a', '#2f6fb0', '#ff7a2e'][k],
  holds: { B: ['sword', 'staff', 'mace'][k] },
  build: [{ chest: 1.14, waist: 1.08, limb: 1.1 }, { chest: 1.08, waist: 1, limb: 1.04 }, { chest: 1.24, waist: 1.2, limb: 1.26 }][k],
}));

export const maya = character({
  id: 'maya',
  about: "Maya Danava, the great builder of the Asuras, who raised the three cities by the power of his penance: lean and old, green-bronze, his grey hair tied in a knot, a builder's square in his hand (Mahabharata, Karna Parva 33; Matsya Purana 129-130).",
  marks: ['green skin', 'long beard', 'high jata', 'shawl', "holds a builder's square"],
  skin: '#6f8f5a',
  hair: { color: '#b9b6a8', length: 30 },
  face: { tilak: 'dot', beard: { color: '#c9c6b8', style: 'long' }, earJewel: '#e08a2e', ear: { rim: 'dots', drop: 'point' } },
  crown: { type: 'jata', color: '#a5a294', height: 50, moon: 0 },
  garment: { color: '#8a3b2c', border: '#e2b13a', pleat: '#e2b13a', dots: '#e2b13a', motif: 'diamonds', length: 152 },
  upper: { kind: 'shawl', color: '#d9a13a', border: '#8a3b2c' },
  jewel: '#e08a2e',
  holds: { B: 'square' },
  build: { chest: 0.98, waist: 0.94, limb: 0.94 },
});

export const kakudmi = character({
  id: 'kakudmi',
  about: "Kakudmi (Raivata), king of Kushasthali in the sea, eldest of Revata's hundred sons and father of Revati: a proud king past his middle years, his beard going grey, in a turban wound in the colours of the sea (Bhagavata Purana 9.3.28-36; Vishnu Purana 4.1; no text describes his face, so this one is imagined).",
  marks: ['turban', 'curled moustache', 'full beard', 'shawl'],
  skin: '#bd8250',
  hair: { color: '#5e564e', style: 'curls', length: 16 },
  face: { moustache: 2, curl: true, tilak: 'line', beard: { color: '#7d746a' }, earJewel: '#d8502e' },
  crown: { type: 'turban', color: '#23808a', band: '#f0c65a', plume: '#fbf1dc', jewel: '#d8402c' },
  garment: { color: '#1f6f7c', border: '#f0c65a', pleat: '#e0663a', dots: '#f6dc96', length: 160 },
  upper: { kind: 'shawl', color: '#e0663a', border: '#f6dc96' },
  jewel: '#d8402c',
  build: { chest: 1.08, waist: 1.12 },
});

export const kakudmiVana = character({
  id: 'kakudmiVana',
  about: 'Kakudmi when he has given his daughter away and let the world go: no turban, no gold, bark cloth, grey hair to the brow, on his way to Badarikashrama (Bhagavata Purana 9.3.36).',
  marks: ['bare head', 'bark cloth', 'no ornaments', 'full beard'],
  plain: true,
  skin: '#bd8250',
  hair: { color: '#6a6259', style: 'curls', length: 22, brow: true },
  face: { moustache: 1.8, tilak: 'line', beard: { color: '#8a8176' } },
  garment: { color: '#8a6a42', border: '#6a4c2c', pattern: 'bark', motif: 'none', length: 150 },
  build: { chest: 1.08, waist: 1.12 },
});

export const revati = character({
  id: 'revati',
  about: "Revati, Kakudmi's only daughter, a princess of an earlier age and at last Balarama's bride: her hair in a great knot wound with jasmine, pearls of the sea over it (Bhagavata Purana 9.3.29-36; Vishnu Purana 4.1).",
  marks: ['strings of pearl', 'hair in a knot', 'parted hair', 'nose ring'],
  female: true,
  skin: '#e3b488',
  hair: { color: '#1c1518', style: 'bun', parted: true },
  face: { tilak: 'dot', liner: true, eye: 1.16, noseRing: true, earJewel: '#2f9a94' },
  crown: { type: 'pearls', jewel: '#d8402c' },
  garment: { color: '#8a3f86', border: '#f0c65a', pleat: '#f0c65a', dots: '#f6dcb0' },
  blouse: '#2a8f8c',
  sash: '#f3a98a',
});

export const balarama = character({
  id: 'balarama',
  about: "Balarama (Baladeva, Haladhara), Krishna's elder brother and the strongest of men: white as the moon, clothed in blue, a garland of forest flowers to the waist, his plough in his hand (Bhagavata Purana 10.38.29-33; Vishnudharmottara 3.85).",
  marks: ['moon-pale skin', 'blue garment', 'garland', 'holds a plough', 'heavy build', 'clean-shaven'],
  skin: '#e9ebec',
  hair: { color: '#17131c', style: 'mane', length: 58 },
  face: { tilak: 'namam', earJewel: '#2f5fc0', eye: 1.12, liner: true },
  crown: { type: 'kirita', height: 58, jewel: '#2f5fc0' },
  garment: { color: '#2a4db0', border: '#f0c65a', pleat: '#f0c65a', dots: '#dfe8ff', length: 156, flare: 1.06 },
  garland: true,
  holds: { B: 'plough' },
  build: { chest: 1.18, waist: 1.08, limb: 1.2 },
});

/** The Gandharvas, the singers of heaven: one with the veena, one with the drum, one who sings and keeps time. */
export const gandharva = kin('gandharva', 3, (k) => ({
  id: `gandharva${k}`,
  about: `A Gandharva, one of the singers of heaven who play before Brahma (Haha and Huhu are the best known): young and beautiful, flowers in his hair, ${['the veena across him', 'the drum in his lap', 'singing, small cymbals in his hands'][k]} (Bhagavata Purana 9.3.30; Vishnu Purana 4.1).`,
  marks: [['flowers in the hair', 'long mane'], ['flowers in the hair', 'curled hair'], ['flowers in the hair', 'long hair']][k],
  skin: ['#eebf7c', '#c98d62', '#e8a892'][k],
  hair: [{ color: '#241620', style: 'mane', length: 74 }, { color: '#1c1412', style: 'curls', length: 30 }, { color: '#5a2c1c', length: 58 }][k],
  face: [{ tilak: 'dot', liner: true, eye: 1.12, earJewel: '#8a4ac0' }, { tilak: 'line', liner: true, moustache: 0.8, earJewel: '#2f9a6a' }, { tilak: 'dot', liner: true, eye: 1.12, earJewel: '#2f6fc0' }][k],
  crown: { type: 'wreath', color: ['#f2a6b4', '#fbf1dc', '#b8a0e8'][k] },
  garment: [{ color: '#b04a8a', border: '#f6dc96', pleat: '#f6dc96', dots: '#ffe6c8' }, { color: '#3f8a5a', border: '#f6dc96', pleat: '#f6dc96', dots: '#f0f0c0' }, { color: '#4a56b0', border: '#f6dc96', pleat: '#f6dc96', dots: '#dfe0ff' }][k],
  sash: ['#7ac0c0', '#e88a4a', '#f0c65a'][k],
}));

/** Princes of an age long gone: the suitors a king had in mind, and their sons and grandsons after them. */
export const rajkumar = kin('rajkumar', 4, (k) => ({
  id: `rajkumar${k}`,
  about: 'A prince of an earlier age, one of the men King Kakudmi had in his heart for his daughter (Bhagavata Purana 9.3.31-32; no text names them).',
  marks: [['turban', 'long hair'], ['kirita crown', 'curled moustache'], ['headband', 'curled hair'], ['flame crown', 'short beard']][k],
  skin: ['#dba671', '#b57a48', '#e6b888', '#a96c44'][k],
  hair: [{ color: '#1e1612' }, { color: '#241a14' }, { color: '#2c1c14', style: 'curls' }, { color: '#17120f', length: 40 }][k],
  face: [{ tilak: 'line', moustache: 0.7 }, { tilak: 'dot', moustache: 1.6, curl: true }, { tilak: 'line' }, { tilak: 'dot', moustache: 1, beard: { style: 'short', color: '#17120f' } }][k],
  crown: [{ type: 'turban', color: '#d8788a', band: '#fbf1dc', plume: '#7ac0c0', jewel: '#2f9a6a' }, { type: 'kirita', height: 44, jewel: '#2f9a6a' }, { type: 'headband', color: '#c8452e' }, { type: 'flame', color: '#dca63a', jewel: '#2f5fc0' }][k],
  garment: [{ color: '#c8583a', border: '#f6dc96', pleat: '#f6dc96' }, { color: '#4a8a5a', border: '#f0c65a', pleat: '#f0c65a' }, { color: '#e8d8b0', border: '#c8452e', pleat: '#c8452e' }, { color: '#6a4a94', border: '#f0c65a', pleat: '#f0c65a' }][k],
  sash: ['#2f7f86', '#d8a03a', '#4a6ab0', '#e0905a'][k],
}));

export const surya = character({
  id: 'surya',
  about: 'Surya (Vivasvan, Savitr), the Sun: red as vermilion and shining, handsome in his moustache, a crown of rays on his head, dressed to the ankles in the northern way, a lotus in either hand (Vishnudharmottara 3.67; Brihat Samhita 58.46-48).',
  marks: ['crown of rays', 'red-gold skin', 'holds a lotus', 'yellow garment'],
  skin: '#e07a44',
  hair: { color: '#3a160e', length: 58 },
  face: { moustache: 1.5, tilak: 'dot', beard: { style: 'short', color: '#3a160e' }, earJewel: '#fff0b0', ear: { rim: 'petals', drop: 'bead' }, liner: true, eye: 1.12 },
  crown: { type: 'rays', color: '#f0be46', jewel: '#d8402c' },
  garment: { color: '#f2c640', border: '#d8402c', pleat: '#d8402c', dots: '#fff4c8', length: 206, flare: 1.16 },
  jewel: '#d8402c',
  sash: '#d8402c',
  holds: { B: 'lotus', F: 'lotus' },
  build: { chest: 1.12, waist: 1.02, limb: 1.05 },
});
