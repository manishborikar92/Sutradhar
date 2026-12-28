// Characters of the Ramayana. Each is one design on the shared humanoid rig, kept in the canon (canon.mjs) and
// cast the same in every film; the vulture brothers are in things.mjs and flock.mjs.
import { character, kin } from './canon.mjs';

export const rama = character({
  id: 'rama',
  about: "Rama on the way to Lanka, a king's son in the fourteenth year of his exile: dark as durva grass after rain, his hair wound up in the ascetic's knot, in bark cloth dyed ochre without a jewel on him, his bow in his hand and his quiver behind the shoulder (Mahabharata, Vana Parva 276-281; Valmiki Ramayana, Ayodhya 52).",
  marks: ['high jata', 'holds a bow', 'bark cloth', 'no ornaments', 'clean-shaven', 'namam'],
  plain: true,
  skin: '#41728c',
  hair: { color: '#17131a', length: 26 },
  face: { tilak: 'namam', eye: 1.16, liner: true },
  crown: { type: 'jata', color: '#1d1820', height: 58, moon: 0 },
  garment: { color: '#dc8a2e', border: '#8a4420', pleat: '#a85224', length: 138, pattern: 'bark' },
  sash: '#e8a844',
  back: 'quiver',
  holds: { B: 'bow' },
  build: { chest: 1.1, waist: 0.98, limb: 1.04, arm: 1.05 },  // long-armed, as the poems have him
});

export const lakshmana = character({
  id: 'lakshmana',
  about: "Lakshmana, who left the palace to walk behind his brother: golden where Rama is dark, his curls tied up, an antelope skin over his shoulder, his bow slung and never far (Mahabharata, Vana Parva 276-281; Valmiki Ramayana, Ayodhya 40, 52).",
  marks: ['bow on the back', 'antelope skin', 'curled hair', 'no ornaments', 'clean-shaven'],
  plain: true,
  skin: '#e2b06a',
  hair: { color: '#3a241a', style: 'curls', topknot: true, brow: true },
  face: { tilak: 'line', eye: 1.06 },
  garment: { color: '#a8894e', border: '#5e4426', pleat: '#7a5a30', length: 120, pattern: 'bark' },
  upper: { kind: 'hide', color: '#8a5a34' },
  back: 'bow',
  build: { chest: 1.04, waist: 0.96, limb: 1 },
});

export const nala = character({
  id: 'nala',
  about: "Nala, the monkey who built the bridge, son of the gods' own artificer and a skilled builder himself: a pale, dark-faced langur, a craftsman's cloth round his brow and his mallet and adze on his back (Mahabharata, Vana Parva 281; Valmiki Ramayana, Yuddha 22).",
  marks: ['monkey face', "builder's tools on the back", 'headband'],
  skin: '#dccfb2',
  vanara: { face: '#7a5648', tuft: '#b8a684' },
  face: { eye: 1.14, earJewel: '#2f8f86' },
  crown: { type: 'headband', color: '#d8482c', stripe: '#ffe2a0' },
  garment: { color: '#1f7a78', border: '#f0b64a', pleat: '#f0b64a', dots: '#f8e2a0', length: 96 },
  sash: '#e0862e',
  back: 'tools',
  build: { chest: 1.06, waist: 1, limb: 1.06 },
});

export const samudra = character({
  id: 'samudra',
  about: "Samudra, the Ocean, lord of all rivers, who rose to Rama with the creatures of the water round him: the colour of deep water, in red, hung with the gems of the sea, coral for his crown, foam for his beard (Mahabharata, Vana Parva 281; Valmiki Ramayana, Yuddha 22).",
  marks: ['coral crown', 'scales on the chest', 'white beard', 'white hair'],
  skin: '#3fa39c',
  hair: { color: '#e2f2ea', length: 62 },
  face: { moustache: 2, moustacheColor: '#e2f2ea', curl: true, beard: { color: '#dff0e8', style: 'long' }, earJewel: '#fbf4e6', ear: { rim: 'dots', drop: 'bead' }, eye: 1.1 },
  armour: '#2c7f86',
  crown: { type: 'coral', color: '#de4a30', height: 84 },
  garment: { color: '#b32a34', border: '#f2d68a', pleat: '#f2d68a', dots: '#fbf4e6', length: 172, flare: 1.1 },
  jewel: '#fbf4e6',
  build: { chest: 1.2, waist: 1.12, limb: 1.16 },
});

export const sita = character({
  id: 'sita',
  about: 'Sita as the captive of the ashoka grove: fair, her hair parted and bound in the single braid of a wife kept from her husband, one worn yellow silk, no crown and hardly a jewel (Valmiki Ramayana, Kishkindha 58, Sundara 15).',
  marks: ['parted hair', 'braid', 'yellow garment'],
  female: true,
  skin: '#ecc79a',
  hair: { color: '#1b1412', parted: true, length: 250 },
  face: { tilak: 'dot', liner: true, eye: 1.12, earJewel: '#d9b04a' },
  garment: { color: '#e0b040', border: '#a8642a', pleat: '#a8642a' },
  blouse: '#c98a34',
  sash: '#e8c878',
});

export const angada = character({
  id: 'angada',
  about: "Angada, son of Vali and crown prince of the vanaras, leader of the party that searched the south for Sita: a young monkey prince, golden-furred, in a prince's crown and red silk (Valmiki Ramayana, Kishkindha 26, 53-56).",
  marks: ['monkey face', 'golden fur', 'tiered crown'],
  skin: '#d08a3a',
  vanara: { face: '#f0c49a', tuft: '#b06c26' },
  face: { earJewel: '#c8322a', tilak: 'line' },
  crown: { type: 'tiered', tiers: 2, color: '#e2b13a', spire: 30 },
  garment: { color: '#b8322a', border: '#f0cf6a', pleat: '#f0cf6a', dots: '#f8e2a0' },
  sash: '#2f6f74',
  build: { chest: 1.08, waist: 0.98, limb: 1.04 },
});

export const hanuman = character({
  id: 'hanuman',
  about: 'Hanuman, son of the wind, who crossed the sea for Rama: red-gold like the rising sun, crowned and in red silk, his tail raised behind him like a banner (Valmiki Ramayana, Sundara Kanda 1; Mahabharata, Vana Parva 145-150).',
  marks: ['monkey face', 'tiered crown', 'namam'],
  skin: '#d8602a',
  vanara: { face: '#f6c094', tuft: '#a83c1c' },
  face: { earJewel: '#2f8f86', tilak: 'namam', eye: 1.08 },
  crown: { type: 'tiered', tiers: 4, color: '#e8bc42', spire: 34 },
  garment: { color: '#a81e30', border: '#f2d070', pleat: '#f2d070', length: 104, dots: '#f8e2a0' },
  sash: '#e8a83a',
  thread: '#fff4dc',
  build: { chest: 1.2, waist: 1.02, limb: 1.16 },
});

export const hanumanVriddha = character({
  id: 'hanumanVriddha',
  about: "Hanuman as Bhima found him, a sick old monkey asleep on a narrow path: ash-grey fur, white whiskers, a rag of cloth, and a tail that lies wherever he has let it fall (Mahabharata, Vana Parva 145-146). The tail is the scene's to lay (theatre/props/tail.mjs).",
  marks: ['monkey face', 'white whiskers', 'no ornaments', 'bare head'],
  plain: true,
  skin: '#ab9c82',
  vanara: { face: '#d8a88a', tuft: '#ddd6c8', beard: '#f2eee4', tail: 'laid' },
  face: { eye: 0.96 },
  garment: { color: '#a8763a', border: '#7a4a26', pleat: '#7a4a26', length: 92, flare: 0.9 },
  build: { chest: 0.98, waist: 1, limb: 0.92 },
});

const FUR = ['#8a5a34', '#b88a58', '#5e4638', '#8c8478'];
const FACES = ['#e6b48c', '#f0c8a0', '#caa088', '#d8b8a4'];
const CLOTH = ['#5a7a4a', '#7a4a6a', '#c98a3a', '#3f6484'];

/** The monkeys of the search party, extras who stand together: bare-headed, in short cloths, each in his own fur;
 * some wear a scarf round the neck. */
export const vanara = kin('vanara', 4, (k) => ({
  id: `vanara${k}`,
  about: 'One of the vanaras sent south to find Sita (Valmiki Ramayana, Kishkindha 41-56).',
  skin: FUR[k],
  vanara: { face: FACES[k] },
  face: { eye: 1.05 },
  garment: { color: CLOTH[k], border: '#e2c27a', pleat: '#e2c27a', length: [84, 104, 78, 110][k], flare: 0.94 },
  ...(k === 0 ? { upper: { kind: 'shawl', color: '#b8452e', border: '#e2c27a' } } : k === 1 ? { upper: { kind: 'shawl', color: '#c9a040', border: '#8a4a2a' } } : k === 3 ? { upper: { kind: 'shawl', color: '#5a6a4a', border: '#d8c890' } } : {}),
  build: [{ chest: 1, waist: 1 }, { chest: 0.96, waist: 0.98, limb: 0.96 }, { chest: 1.14, waist: 1.16, limb: 1.1 }, { chest: 1.02, waist: 1.08, limb: 0.98 }][k],
}));

const PELT = ['#3a302e', '#23222b', '#4c4450'];

/** The bears of the army, extras who stand together: heavy, shaggy and dark, a pale blaze on the chest. */
export const riksha = kin('riksha', 3, (k) => ({
  id: `riksha${k}`,
  about: 'One of the bears who marched with the monkeys to the sea (Mahabharata, Vana Parva 281).',
  skin: PELT[k],
  face: { eye: 0.92 },
  riksha: { face: ['#d8b484', '#e6cba0', '#c8a884'][k] },
  garment: { color: ['#a8482e', '#4a6a7a', '#b8862e'][k], border: '#e2c27a', pleat: '#e2c27a', length: [96, 84, 108][k], flare: 1 },
  ...(k === 1 ? { upper: { kind: 'shawl', color: '#c8762e', border: '#f0d48a' } } : {}),
  build: [{ chest: 1.24, waist: 1.24, limb: 1.26 }, { chest: 1.18, waist: 1.2, limb: 1.2 }, { chest: 1.28, waist: 1.3, limb: 1.22 }][k],
}));

export const nishakara = character({
  id: 'nishakara',
  about: 'Nishakara, the seer of the Vindhya who tended the burnt Sampati and told him when his wings would come back: old and white-bearded, his locks tied up, in bark cloth and a deer skin, leaning on a staff (Valmiki Ramayana, Kishkindha 60-63).',
  marks: ['long beard', 'white beard', 'antelope skin', 'holds a staff', 'tripundra'],
  skin: '#b9835a',
  hair: { color: '#e6e0d2', style: 'fall', length: 40, topknot: true },
  face: { tilak: 'lines', beard: { color: '#efe9da', style: 'long' }, moustache: 1.2, moustacheColor: '#efe9da' },
  garment: { color: '#b5652c', border: '#e8c98a', pleat: '#e8c98a', dots: '#e8c98a', length: 150 },
  upper: { kind: 'hide', color: '#9a6a3a', spots: '#f2e2bc' },
  holds: { B: 'staff' },
  build: { chest: 0.98, waist: 0.98, limb: 0.94 },
});
