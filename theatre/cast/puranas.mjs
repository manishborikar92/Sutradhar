// Characters of the Puranas: gods, the moon, the Prajapati Daksha and the nakshatras. Each identity
// is one figure's cut and paint on the shared humanoid rig (rig/humanoid.mjs); a character looks
// the same in every film that casts it.
export const chandra = {
  id: 'chandra',
  skin: '#e6ebf2',
  hair: { color: '#1c1a24' },
  face: { moustache: 0.5, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 4, color: '#e9edf5', plume: '#9fc3e8' },
  garment: { color: '#f6f2e6', border: '#8fb6e0', pleat: '#8fb6e0', dots: '#5f86c0' },
  sash: '#7fa7d8',
  thread: '#fff4dc',
  build: { chest: 1.04, waist: 0.98 },  // young and straight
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
  build: { chest: 1.1, waist: 1.24, limb: 1.04 },  // an elder patriarch, heavy at the middle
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
  build: { chest: 1.1, waist: 1.18 },  // the grandsire of creation, broad and settled
};

// Shiva as the reference films and temple tradition show him: ash-blue skin, the tripundra and
// a closed third eye, the jata piled high with the crescent at its side, the serpent at his
// throat and the blue throat that held the poison, a tiger skin, and a calm half-lowered gaze.
export const shiva = {
  id: 'shiva',
  skin: '#9db4d4',
  hair: { color: '#221a16', mane: true, length: 96 },
  face: { tilak: 'lines', earJewel: '#c8322a', thirdEye: true, throat: '#3c5a9a', calm: true, eye: 1.18, liner: true, lips: '#a5484a' },
  headScale: 1.2,
  crown: { type: 'jata', color: '#2a201c', height: 72, moon: 1 },
  serpent: '#3f8a5a',
  garment: { color: '#d99a3a', border: '#3a2a1c', pleat: '#3a2a1c', pattern: 'tiger', length: 150 },
  thread: '#d8c8a0',
  build: { chest: 1.18, waist: 1.02, limb: 1.1 },  // the yogi: broad shoulders, a lean strong middle
};

export const deva = (k) => ({
  id: `deva${k}`,
  skin: ['#d6a86a', '#e2b98a', '#c99868', '#b98a5a'][k % 4],
  hair: { color: '#1d1611' },
  face: { moustache: 0.8, tilak: 'dot' },
  crown: { type: 'tiered', tiers: 3 + (k % 3), plume: ['#c8402c', '#2f8f86', '#7a3f8f', '#e07b2c'][k % 4] },
  garment: { color: ['#e0a83a', '#2f7f86', '#8f2f3a', '#3f7a4a'][k % 4], border: '#e2b13a', pleat: '#e2b13a' },
  build: { chest: 1.06 + (k % 2) * 0.05, waist: 1.04 + (k % 3) * 0.05 },
});

const WIFE = ['#c8452e', '#2f7f86', '#7a3f8f', '#3f7a4a', '#e0a83a', '#8f2f3a', '#2f5f9a', '#d9822b', '#5a8a3a'];

/** The nakshatras, the moon's twenty-seven wives: one cut, each in her own colour; Rohini the brightest. */
export const nakshatra = (k, { rohini = false } = {}) => ({
  id: rohini ? 'rohini' : `nakshatra${k}`,
  female: true,
  skin: rohini ? '#e9c296' : ['#e2b98a', '#d6a86a', '#c99868', '#e9c296'][k % 4],
  hair: { color: '#1d1611', length: 220 },
  face: { tilak: 'dot', noseRing: true },
  crown: { type: 'tiered', tiers: 2, plume: rohini ? '#f2a7a0' : null },
  garment: { color: rohini ? '#c8452e' : WIFE[k % WIFE.length], border: '#e2b13a', pleat: '#e2b13a', dots: '#fff1c8' },
});

/** Rohini, the brightest of the nakshatras and the one the moon loved. */
export const rohini = nakshatra(0, { rohini: true });
