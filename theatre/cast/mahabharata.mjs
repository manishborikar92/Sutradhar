// Characters of the Mahabharata: the Pandavas, the Yaksha and Dharma. Each is one design on the
// shared humanoid, kept in the canon (canon.mjs); brothers share a family likeness, but each has
// marks of his own, so even the twins can be told apart.
import { character } from './canon.mjs';

export const yudhishthira = character({
  id: 'yudhishthira',
  about: 'Yudhishthira, eldest of the Pandavas and son of Dharma: the just, calm king of middle years with a short dark beard, wearing the kirita of the emperor and the namam on his brow (Mahabharata, Adi Parva; Sabha Parva).',
  marks: ['kirita crown', 'namam', 'shawl', 'short beard'],
  skin: '#d6a86a',
  hair: { color: '#1d1611' },
  face: { moustache: 1, tilak: 'namam', beard: { style: 'short', color: '#1d1611' } },
  crown: { type: 'kirita', height: 60, jewel: '#c8402c' },
  garment: { color: '#efe4c6', border: '#d9a63a', pleat: '#d9a63a', dots: '#b8322a' },
  upper: { kind: 'shawl', color: '#d98a2b', border: '#efe4c6' },
  thread: '#fff4dc',
});

export const bhima = character({
  id: 'bhima',
  about: 'Bhima, the second Pandava, son of Vayu: the strongest of men, huge and dark, with the mace (Mahabharata, Adi Parva).',
  marks: ['heavy build', 'heavy moustache', 'holds a mace', 'dark skin'],
  skin: '#8a4a2e',
  build: { chest: 1.22, waist: 1.18, limb: 1.25, arm: 1.04, leg: 1 },
  hair: { color: '#18110c' },
  face: { moustache: 2.2, tilak: 'lines' },
  crown: { type: 'tiered', tiers: 3, plume: '#d6a43a' },
  garment: { color: '#3f7a4a', border: '#e2b13a', pleat: '#e2b13a' },
  holds: { B: 'mace' },
});

export const arjuna = character({
  id: 'arjuna',
  about: 'Arjuna, the third Pandava, son of Indra: the archer, dark-skinned, with the bow Gandiva (Mahabharata, Adi Parva).',
  marks: ['blue skin', 'holds a bow', 'tiered crown'],
  skin: '#6f86a8',
  hair: { color: '#141016' },
  face: { moustache: 1.2, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 4, plume: '#2f8f86' },
  garment: { color: '#e0a83a', border: '#b8322a', pleat: '#b8322a' },
  sash: '#2f6f8a',
  holds: { B: 'bow' },
});

export const nakula = character({
  id: 'nakula',
  about: 'Nakula, the fourth Pandava, twin of Sahadeva: the handsomest of men, young and slight, his hair worn in curls (Mahabharata, Adi Parva).',
  marks: ['slight build', 'curled hair', 'tiered crown'],
  skin: '#e2b98a',
  hair: { color: '#1d1611', style: 'curls', length: 26 },
  face: { moustache: 0.6, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 4, plume: '#e07b2c' },
  garment: { color: '#2f7f86', border: '#e2b13a', pleat: '#e2b13a' },
  build: { chest: 0.94, waist: 0.94 },
});

export const sahadeva = character({
  id: 'sahadeva',
  about: 'Sahadeva, the youngest Pandava, twin of Nakula: the wisest, learned in the stars and the scriptures (Mahabharata, Adi Parva; Sabha Parva).',
  marks: ['slight build', 'holds the Vedas', 'tiered crown', 'tripundra'],
  skin: '#c99868',
  hair: { color: '#1d1611' },
  face: { moustache: 0.6, tilak: 'lines' },
  crown: { type: 'tiered', tiers: 3, plume: '#7a3f8f' },
  garment: { color: '#8f2f3a', border: '#e2b13a', pleat: '#e2b13a' },
  holds: { B: 'vedas' },
  build: { chest: 0.94, waist: 0.94 },
});

export const yaksha = character({
  id: 'yaksha',
  about: 'The Yaksha of the lake, a nature spirit of great size: green, fanged, wild-haired and terrible to see (Mahabharata, Vana Parva 297).',
  marks: ['green skin', 'wild hair', 'fangs', 'flame crown', 'heavy build', 'tiger skin'],
  skin: '#4f8a4a',
  headScale: 1.24,
  build: { chest: 1.3, waist: 1.2, limb: 1.35, arm: 1.08, leg: 1.04 },
  hair: { color: '#c8471f', style: 'wild' },
  face: { moustache: 2.6, fierce: true, fangs: true, earJewel: '#2b8a7a' },
  crown: { type: 'flame', color: '#e7b53c', jewel: '#c03a24' },
  garment: { color: '#b8402e', border: '#e7b53c', pleat: '#e7b53c', pattern: 'tiger', flare: 1.1 },
  thread: '#e7b53c',
});

export const dharma = character({
  id: 'dharma',
  about: 'Dharma (Yama Dharmaraja), lord of justice, who tested Yudhishthira at the lake and showed himself as his father: dark as a rain cloud, crowned, holding the staff of judgement (Mahabharata, Vana Parva 298; Vishnudharmottara 3.51 on Yama).',
  marks: ['dark skin', 'kirita crown', 'holds a staff', 'heavy moustache'],
  skin: '#3f4a6a',
  hair: { color: '#141016', length: 40 },
  face: { moustache: 1.8, tilak: 'namam', earJewel: '#e9b640' },
  crown: { type: 'kirita', height: 64, color: '#e9b640', jewel: '#2a6aa8' },
  garment: { color: '#a8322a', border: '#e9b640', pleat: '#e9b640', length: 176, flare: 1.15 },
  sash: '#e9b640',
  thread: '#e9b640',
  holds: { B: 'staff' },
  build: { chest: 1.12, waist: 1.08 },
});

// The last journey: having given up the kingdom, the king cast off his ornaments and wore bark, and his
// brothers and Draupadi clad themselves the same way (Mahabharata, Mahaprasthanika Parva 1). They are old
// now, thirty-six years after the war. Each keeps his skin, build and face, so he is known without a crown.
const BARK = { pattern: 'bark', motif: 'none' };

export const yudhishthiraLast = character({
  id: 'yudhishthiraLast',
  about: 'Yudhishthira on the last journey: his crown and ornaments cast off, clad in bark, his hair knotted like a hermit\'s and his short beard gone grey, the namam still on his brow (Mahabharata, Mahaprasthanika Parva 1).',
  marks: ['bark cloth', 'no ornaments', 'bare head', 'short beard', 'namam', 'white hair'],
  plain: true,
  skin: '#d6a86a',
  hair: { brow: true, color: '#c9c2b4', topknot: true, style: 'cap' },
  face: { moustache: 1.3, droop: true, tilak: 'namam', beard: { style: 'short', color: '#c9c2b4' } },
  garment: { ...BARK, color: '#9a7446', border: '#7d5a34', pleat: '#7d5a34', length: 150 },
  sash: '#7d5a34',
  thread: '#fff4dc',
});

export const bhimaLast = character({
  id: 'bhimaLast',
  about: 'Bhima on the last journey: still the largest of them, dark and heavily moustached, without mace or crown, clad in bark, his hair loose on his shoulders (Mahabharata, Mahaprasthanika Parva 1-2).',
  marks: ['bark cloth', 'no ornaments', 'heavy build', 'heavy moustache', 'dark skin', 'long mane'],
  plain: true,
  skin: '#8a4a2e',
  build: { chest: 1.22, waist: 1.18, limb: 1.25, arm: 1.04, leg: 1 },
  hair: { brow: true, color: '#3a322c', style: 'mane', length: 44 },
  face: { moustache: 2.2, tilak: 'lines' },
  garment: { ...BARK, color: '#6f5232', border: '#4f3a24', pleat: '#4f3a24', length: 124 },
  sash: '#4f3a24',
});

export const arjunaLast = character({
  id: 'arjunaLast',
  about: 'Arjuna on the last journey: dark-skinned, the Gandiva and its quivers given back to the sea, clad in bark, his hair tied up and streaked with grey (Mahabharata, Mahaprasthanika Parva 1).',
  marks: ['bark cloth', 'no ornaments', 'blue skin', 'grey streaks'],
  plain: true,
  skin: '#6f86a8',
  hair: { brow: true, color: '#2a2628', streak: '#d8d2c6', topknot: true, length: 40 },
  face: { moustache: 1.2, tilak: 'dot' },
  garment: { ...BARK, color: '#ab8a58', border: '#8a6a3e', pleat: '#8a6a3e', length: 136 },
  sash: '#8a6a3e',
});

export const nakulaLast = character({
  id: 'nakulaLast',
  about: 'Nakula on the last journey: the handsomest of them still, slight and fair, his curls let down, clad in bark (Mahabharata, Mahaprasthanika Parva 1-2).',
  marks: ['bark cloth', 'no ornaments', 'slight build', 'curled hair'],
  plain: true,
  skin: '#e2b98a',
  hair: { brow: true, color: '#4a3c32', style: 'curls', length: 40 },
  face: { moustache: 0.6, tilak: 'dot' },
  garment: { ...BARK, color: '#8a6a4a', border: '#6a4c32', pleat: '#6a4c32', length: 130 },
  sash: '#6a4c32',
  build: { chest: 0.94, waist: 0.94 },
});

export const sahadevaLast = character({
  id: 'sahadevaLast',
  about: 'Sahadeva on the last journey: the learned youngest, slight, three lines of ash on his brow and a full short-trimmed scholar\'s beard, clad in bark (Mahabharata, Mahaprasthanika Parva 1-2).',
  marks: ['bark cloth', 'no ornaments', 'slight build', 'tripundra', 'full beard'],
  plain: true,
  skin: '#c99868',
  hair: { brow: true, color: '#2e2620', style: 'cap' },
  face: { moustache: 0.6, tilak: 'lines', beard: { style: 'full', color: '#2e2620' } },
  garment: { ...BARK, color: '#a58460', border: '#7c5c40', pleat: '#7c5c40', length: 142 },
  sash: '#7c5c40',
  build: { chest: 0.94, waist: 0.94 },
});

export const draupadiLast = character({
  id: 'draupadiLast',
  about: 'Draupadi (Krishnaa, Yajnaseni) on the last journey, walking behind the five: dark-skinned and lotus-eyed, her hair loose, clad in bark without a jewel (Mahabharata, Mahaprasthanika Parva 1; Adi Parva on her birth).',
  marks: ['bark cloth', 'no ornaments', 'dark skin', 'long mane'],
  plain: true,
  female: true,
  skin: '#84563f',
  hair: { brow: true, color: '#17110f', style: 'mane', length: 150 },
  face: { tilak: 'dot', liner: true, eye: 1.2 },
  garment: { ...BARK, color: '#a27a4c' },
  blouse: '#6b4a2e',
  sash: '#c09a68',
});

export const bhimaVana = character({
  id: 'bhimaVana',
  about: 'Bhima in the years of exile: huge, dark and heavily moustached as ever, his hair tied up without a crown, in green cloth and an antelope skin, gone out with his bow and quiver on his back (Mahabharata, Vana Parva 145-150).',
  marks: ['bow on the back', 'heavy build', 'heavy moustache', 'dark skin', 'antelope skin'],
  skin: '#8a4a2e',
  build: { chest: 1.22, waist: 1.18, limb: 1.25, arm: 1.04, leg: 1 },
  hair: { brow: true, color: '#18110c', style: 'curls', topknot: true },
  face: { moustache: 2.4, curl: true, tilak: 'line' },
  garment: { color: '#3f7a4a', border: '#e2b13a', pleat: '#e2b13a', length: 128 },
  upper: { kind: 'hide' },
  back: 'bow',
});

export const draupadiVana = character({
  id: 'draupadiVana',
  about: 'Draupadi (Krishnaa, Yajnaseni) in the years of exile: dark-skinned and lotus-eyed, her hair parted and plaited, in a plain red cloth with a gold edge (Mahabharata, Vana Parva 145; Adi Parva on her birth).',
  marks: ['dark skin', 'parted hair', 'braid', 'nose ring', 'star jewel'],
  female: true,
  skin: '#84563f',
  hair: { color: '#17110f', parted: true, length: 210 },
  face: { tilak: 'dot', liner: true, eye: 1.2, noseRing: true, tikka: true },
  garment: { color: '#b8382e', border: '#e8bc4a', dots: '#f0cf6a' },
  blouse: '#2f6a5a',
  sash: '#e8bc4a',
});

export const krishna = character({
  id: 'krishna',
  about: "Krishna, Arjuna's charioteer in the war: dark as a rain cloud, in yellow silk, peacock feathers in his hair, without a weapon (Mahabharata, Udyoga Parva 7, Bhishma Parva 25).",
  marks: ['blue skin', 'peacock feathers', 'yellow garment', 'clean-shaven'],
  skin: '#3c5c94',
  hair: { color: '#12101a', style: 'curls' },
  face: { tilak: 'namam', eye: 1.12 },
  crown: { type: 'feathers', feathers: 3, color: '#e2b13a' },
  garment: { color: '#eec23a', border: '#b8322a', pleat: '#b8322a' },
  sash: '#b8322a',
});

export const indra = character({
  id: 'indra',
  about: 'Indra (Shakra), king of the gods: golden-skinned, crowned with the kirita, the vajra in his hand, eyes open over his body, for he is the thousand-eyed; he came on his chariot to take Yudhishthira to heaven alive (Mahabharata, Mahaprasthanika Parva 3; Matsya Purana on his image).',
  marks: ['holds a vajra', 'eyes over his body', 'kirita crown', 'curled moustache'],
  eyes: true,
  skin: '#eab54e',
  hair: { color: '#2a1a14', length: 52 },
  face: { moustache: 1.3, curl: true, tilak: 'line', earJewel: '#3f7fc4', ear: { rim: 'petals', drop: 'point' }, liner: true },
  crown: { type: 'kirita', height: 88, jewel: '#3f7fc4' },
  garment: { color: '#a3284e', border: '#f0dca0', pleat: '#2f6fa8', dots: '#ffe6b0', length: 160, flare: 1.08 },
  jewel: '#3f7fc4',
  sash: '#2f6fa8',
  thread: '#fff4dc',
  holds: { B: 'vajra' },
  build: { chest: 1.12, waist: 1.02, limb: 1.06 },
});

export const karna = character({
  id: 'karna',
  about: 'Karna (Vaikartana, Radheya), king of Anga: born in golden mail and bright ear-rings that nothing could pierce, tall and long-armed, a worshipper of the Sun who refused no one who asked (Mahabharata, Vana Parva 298-308; Adi Parva 111). The mail is part of his body: a pose says how much of it is left.',
  marks: ['golden mail', 'diadem', 'long mane', 'curled moustache'],
  mail: '#e8b53a',
  skin: '#b9794a',
  hair: { brow: true, color: '#1a120e', style: 'mane', length: 46 },
  face: { moustache: 1.6, curl: true, tilak: 'line', liner: true, eye: 1.08 },
  crown: { type: 'diadem', color: '#e2b13a', jewel: '#c8402c' },
  garment: { color: '#a62f2a', border: '#e8b53a', pleat: '#f0dca8', dots: '#f6d27c', length: 138 },
  upper: { kind: 'stole', color: '#f3e8cc', border: '#c8402c' },
  thread: '#fff4dc',
  build: { chest: 1.1, waist: 0.98, limb: 1.06, arm: 1.05 },
});

export const karnaShishu = character({
  id: 'karnaShishu',
  about: 'Karna newly born: an infant already in his golden mail and ear-rings (Mahabharata, Vana Parva 307).',
  marks: ['golden mail', 'bare head', 'clean-shaven', 'slight build'],
  mail: '#e8b53a',
  child: true,
  headScale: 1.62,
  skin: '#c88a5a',
  hair: { brow: true, color: '#1a120e', style: 'cap' },
  face: { eye: 1.3 },
  garment: { color: '#f3e8cc', border: '#e8b53a', pleat: '#e8b53a', motif: 'none', length: 70 },
  build: { chest: 0.86, waist: 0.92, limb: 1.05, arm: 0.66, leg: 0.6 },
});

export const indraBhikshu = character({
  id: 'indraBhikshu',
  about: 'Indra come begging in the guise of a Brahmana: a ragged cloth drawn over his head, a grey beard, a staff, and no jewel on him (Mahabharata, Vana Parva 307-308).',
  marks: ['hooded', 'no ornaments', 'long beard', 'holds a staff', 'bark cloth'],
  plain: true,
  skin: '#c79a56',
  hair: { color: '#6e5a44', cloth: '#7f6a50', border: '#54422e', style: 'veil', length: 78 },
  face: { moustache: 1.3, droop: true, moustacheColor: '#a89c8a', beard: { style: 'long', color: '#a89c8a' } },
  garment: { color: '#7f6a50', pattern: 'bark', motif: 'none', border: '#54422e', pleat: '#6a563e', length: 150 },
  upper: { kind: 'shawl', color: '#6e5a44', border: '#54422e' },
  holds: { B: 'staff' },
  build: { chest: 1.02, waist: 0.98 },
});
