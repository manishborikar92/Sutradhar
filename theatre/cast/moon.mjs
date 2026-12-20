// The cast of the moon's curse. Each identity is one figure's cut and paint on the shared
// humanoid rig; the star wives share one cut and differ only in colour.
export const chandra = {
  id: 'chandra',
  skin: '#e6ebf2',
  hair: { color: '#1c1a24' },
  face: { moustache: 0.5, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 4, color: '#e9edf5', plume: '#9fc3e8' },
  garment: { color: '#f6f2e6', border: '#8fb6e0', pleat: '#8fb6e0', dots: '#5f86c0' },
  sash: '#7fa7d8',
  thread: '#fff4dc',
};

export const daksha = {
  id: 'daksha',
  skin: '#c99868',
  hair: { color: '#e8e2d4' },
  face: { moustache: 1.8, tilak: 'lines', beard: '#efe8da' },
  crown: { type: 'tiered', tiers: 5, plume: '#c8402c' },
  garment: { color: '#d9822b', border: '#e2b13a', pleat: '#e2b13a', dots: '#8f2f1a' },
  sash: '#8f2f1a',
  thread: '#fff4dc',
  build: { chest: 1.08, waist: 1.12 },
};

export const brahma = {
  id: 'brahma',
  skin: '#d98a4a',
  hair: { color: '#efe8da' },
  face: { tilak: 'namam', beard: '#f3eee0' },
  crown: { type: 'tiered', tiers: 6, color: '#f0c44c', plume: '#e86a4a' },
  garment: { color: '#efc04a', border: '#c8402c', pleat: '#c8402c', length: 176, flare: 1.1 },
  sash: '#c8402c',
  thread: '#fff4dc',
};

export const shiva = {
  id: 'shiva',
  skin: '#7f9fc6',
  hair: { color: '#2a1f18', length: 260 },
  face: { tilak: 'lines', earJewel: '#e2b13a' },
  crown: null,
  garment: { color: '#c98a3a', border: '#3a2a1c', pleat: '#3a2a1c', pattern: 'tiger' },
  thread: '#d8c8a0',
};

export const deva = (k) => ({
  id: `deva${k}`,
  skin: ['#d6a86a', '#e2b98a', '#c99868', '#b98a5a'][k % 4],
  hair: { color: '#1d1611' },
  face: { moustache: 0.8, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 3 + (k % 3), plume: ['#c8402c', '#2f8f86', '#7a3f8f', '#e07b2c'][k % 4] },
  garment: { color: ['#e0a83a', '#2f7f86', '#8f2f3a', '#3f7a4a'][k % 4], border: '#e2b13a', pleat: '#e2b13a' },
});

const WIFE = ['#c8452e', '#2f7f86', '#7a3f8f', '#3f7a4a', '#e0a83a', '#8f2f3a', '#2f5f9a', '#d9822b', '#5a8a3a'];

export const wife = (k, { rohini = false } = {}) => ({
  id: rohini ? 'rohini' : `wife${k}`,
  female: true,
  skin: rohini ? '#e9c296' : ['#e2b98a', '#d6a86a', '#c99868', '#e9c296'][k % 4],
  hair: { color: '#1d1611', length: 220 },
  face: { tilak: 'dot', noseRing: true },
  crown: { type: 'tiered', tiers: 2, plume: rohini ? '#f2a7a0' : null },
  garment: { color: rohini ? '#c8452e' : WIFE[k % WIFE.length], border: '#e2b13a', pleat: '#e2b13a', dots: '#fff1c8' },
});
