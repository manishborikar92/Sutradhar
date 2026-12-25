// The vulture brothers of the Ramayana in their own plumage, standing and on the wing (birds.mjs draws them;
// things.mjs says who they are). The elder is dark brown and gold with a crown; the younger slate blue and crested.
import { raptor, raptorAloft, CROWN_GOLD } from './birds.mjs';

const SAMPATI = { coat: '#6e4428', flight: '#a8742e', covert: '#8a5a2c', covert2: '#c8963e', ruff: '#efe0ba', skin: '#cf9478', beak: '#dba63a', leg: '#c08a3c', crown: CROWN_GOLD, jewel: '#b8322a', beads: CROWN_GOLD, anklet: CROWN_GOLD, eye: '#c8781e', fresh: '#c8381f', freshTip: '#7e1a14' };
const JATAYU = { coat: '#4f6886', flight: '#41587a', covert: '#5f7c9c', covert2: '#93adc2', ruff: '#f4f0e4', skin: '#c9a49a', beak: '#c9b27a', leg: '#a89468', tuft: '#35507a', beads: '#d8dde6', eye: '#4a6a3a' };

export const sampatiStands = () => raptor('sampati', SAMPATI);
export const sampatiFlies = () => raptorAloft('sampati', SAMPATI);
export const jatayuStands = () => raptor('jatayu', JATAYU);
export const jatayuFlies = () => raptorAloft('jatayu', JATAYU);
