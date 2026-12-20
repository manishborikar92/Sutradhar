// The Yaksha Prashna cast. Each identity is one figure's own cut and paint; the rig underneath is
// the shared humanoid. Brothers share a family likeness (crown style, ornaments) but never colours.
export const yudhishthira = {
  id: 'yudhishthira',
  skin: '#d6a86a',
  hair: { color: '#1d1611' },
  face: { moustache: 1, tilak: 'namam' },
  crown: { type: 'tiered', tiers: 5, plume: '#c8402c' },
  garment: { color: '#efe4c6', border: '#d9a63a', pleat: '#d9a63a', dots: '#b8322a' },
  sash: '#d98a2b',
  thread: '#fff4dc',
};

export const bhima = {
  id: 'bhima',
  skin: '#9a5a3a',
  build: { chest: 1.22, waist: 1.18, limb: 1.25, arm: 1.04, leg: 1 },
  hair: { color: '#18110c' },
  face: { moustache: 2.2, tilak: 'lines' },
  crown: { type: 'tiered', tiers: 3, plume: '#d6a43a' },
  garment: { color: '#3f7a4a', border: '#e2b13a', pleat: '#e2b13a' },
};

export const arjuna = {
  id: 'arjuna',
  skin: '#6f86a8',
  hair: { color: '#141016' },
  face: { moustache: 1.2, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 4, plume: '#2f8f86' },
  garment: { color: '#e0a83a', border: '#b8322a', pleat: '#b8322a' },
  sash: '#2f6f8a',
};

export const nakula = {
  id: 'nakula',
  skin: '#e2b98a',
  hair: { color: '#1d1611' },
  face: { moustache: 0.6, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 3, plume: '#e07b2c' },
  garment: { color: '#2f7f86', border: '#e2b13a', pleat: '#e2b13a' },
  build: { chest: 0.94, waist: 0.94 },
};

export const sahadeva = {
  id: 'sahadeva',
  skin: '#c99868',
  hair: { color: '#1d1611' },
  face: { moustache: 0.6, tilak: 'lines' },
  crown: { type: 'tiered', tiers: 3, plume: '#7a3f8f' },
  garment: { color: '#8f2f3a', border: '#e2b13a', pleat: '#e2b13a' },
  build: { chest: 0.94, waist: 0.94 },
};

export const yaksha = {
  id: 'yaksha',
  skin: '#4f8a4a',
  headScale: 1.24,
  build: { chest: 1.3, waist: 1.2, limb: 1.35, arm: 1.08, leg: 1.04 },
  hair: { color: '#c8471f', wild: true },
  face: { moustache: 2.6, fierce: true, fangs: true, earJewel: '#2b8a7a' },
  crown: { type: 'flame', color: '#e7b53c', jewel: '#c03a24' },
  garment: { color: '#b8402e', border: '#e7b53c', pleat: '#e7b53c', pattern: 'tiger', flare: 1.1 },
  thread: '#e7b53c',
};

export const dharma = {
  id: 'dharma',
  skin: '#e9e3cf',
  hair: { color: '#2a2420' },
  face: { tilak: 'namam', beard: '#f3eee0' },
  crown: { type: 'tiered', tiers: 6, color: '#f0c44c', plume: '#fff3d0' },
  garment: { color: '#fbf5e4', border: '#e9b640', pleat: '#e9b640', length: 176, flare: 1.15 },
  sash: '#e9b640',
  thread: '#e9b640',
};

export const PANDAVAS = { yudhishthira, bhima, arjuna, nakula, sahadeva };
