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

export const PANDAVAS = { yudhishthira, bhima, arjuna, nakula, sahadeva };
