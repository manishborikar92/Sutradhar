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
  garment: { color: '#93a07c', border: '#6a4a2a', pleat: '#6a4a2a' },
});

export const bharavi = character({
  id: 'bharavi',
  about: "Bharavi, the Sanskrit poet of about the sixth century who wrote the Kiratarjuniya in eighteen cantos: a scholar and a Shaiva, bare-headed with his hair knotted, in white with an ochre shawl, an iron stylus in his hand (the Aihole inscription of 634 names him; no likeness of him survives, so this one is the channel's).",
  marks: ['bare head', 'short beard', 'grey streaks', 'shawl', 'tripundra'],
  skin: '#bf8a5a',
  hair: { color: '#3a322c', style: 'curls', length: 8, streak: '#b8b0a4', topknot: true },
  face: { moustache: 1.1, tilak: 'lines', beard: { color: '#5a4f46', style: 'short' } },
  garment: { color: '#efe7d2', border: '#b5642e', pleat: '#b5642e', dots: '#d9c9a2' },
  upper: { kind: 'shawl', color: '#c9762e', border: '#f0d9a0' },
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

export const villagerElder = character({
  id: 'villager-elder',
  about: 'An old man of a village, bent on his staff.',
  kin: 'people',
  crowd: true,
  skin: '#a87a52',
  hair: { color: '#d8d0c2', style: 'curls', length: 6, brow: true },
  face: { moustache: 0.8, beard: { color: '#e2dacb', style: 'short' } },
  garment: { color: '#c8b48a', border: '#8a4a3a', pleat: '#8a4a3a' },
  holds: { B: 'staff' },
  build: { chest: 0.92, waist: 0.94, limb: 0.88 },
});
