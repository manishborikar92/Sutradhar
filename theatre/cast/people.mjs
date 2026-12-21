// Ordinary people of the stories: villagers, farmers, townsfolk. Each is one design on the shared
// humanoid rig; they are extras (crowd), who may resemble one another but never a named character.
import { character } from './canon.mjs';

export const villager = character({
  id: 'villager',
  about: 'A village man: bare-headed, in a plain dhoti.',
  kin: 'people',
  crowd: true,
  skin: '#b98a5a',
  hair: { color: '#1d1611' },
  face: { moustache: 1 },
  garment: { color: '#c9b48a', border: '#8a6a3a', pleat: '#8a6a3a' },
});

export const villagerWoman = character({
  id: 'villager-woman',
  about: "A village woman in a plain sari, its end drawn over her head.",
  kin: 'people',
  crowd: true,
  female: true,
  skin: '#c99868',
  hair: { color: '#1d1611', style: 'veil', length: 170 },
  face: { noseRing: true },
  garment: { color: '#8a5a3a', border: '#c9a25a', pleat: '#c9a25a' },
});
