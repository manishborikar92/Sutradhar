// The people of the Upanishads: fathers, sons and teachers. The texts say what they asked and hardly ever how they looked,
// so what they wear is what the household and the student rules of their time give them.
import { character } from './canon.mjs';

export const svetaketu = character({
  id: 'svetaketu',
  about: "Svetaketu Aruneya, son of Uddalaka, home at twenty-four from twelve years of study, 'conceited, considering himself well-read, and stern' (Chandogya Upanishad 6.1.1-2): a student still in his looks, the head shaved but for the shikha, the sacred thread, the antelope skin of a brahmachari over fresh white cloth, his chin up. No text describes his face.",
  marks: ['shikha', 'antelope skin', 'clean-shaven'],
  plain: true,
  skin: '#d2996a',
  hair: { color: '#1d1512', style: 'shikha', length: 78 },
  face: { tilak: 'line', eye: 1.12, liner: true },
  garment: { color: '#f3ead2', border: '#d8702a', pleat: '#d8702a', dots: '#e8c890', length: 158 },
  upper: { kind: 'hide' },
  thread: '#fff4dc',
  build: { chest: 0.98, waist: 0.94, limb: 0.96 },
});

export const svetaketuBala = character({
  id: 'svetaketuBala',
  about: 'Svetaketu at twelve, on the day his father sent him to a teacher (Chandogya Upanishad 6.1.1-2): a boy with all his hair, in a short saffron cloth.',
  marks: ['curled hair', 'clean-shaven', 'slight build'],
  plain: true,
  skin: '#d2996a',
  hair: { color: '#1d1512', style: 'curls', length: 2 },
  face: { tilak: 'line', eye: 1.3, liner: true },
  garment: { color: '#e8963a', border: '#a8481e', pleat: '#a8481e', length: 128 },
  thread: '#fff4dc',
  build: { chest: 0.86, waist: 0.88, limb: 0.86 },
});

export const uddalaka = character({
  id: 'uddalaka',
  about: "Uddalaka Aruni of the Gautamas, Svetaketu's father and his last teacher (Chandogya Upanishad 6; Brihadaranyaka 6.2): a householder sage grown old and gentle, iron-grey hair down his back and tied in a small knot, a long beard gone white, a deep green shawl over cream. No text describes him.",
  marks: ['white beard', 'long beard', 'long mane', 'shawl'],
  skin: '#b57f52',
  hair: { color: '#8f8a86', style: 'mane', length: 52, topknot: true },
  face: { moustache: 1.3, tilak: 'dot', beard: { color: '#e9e2d4', style: 'long' }, calm: true, earJewel: '#2f7a5a' },
  garment: { color: '#efe0b8', border: '#2f6a50', pleat: '#2f6a50', dots: '#c8a860', length: 162 },
  upper: { kind: 'shawl', color: '#2f6a50', border: '#e8c46a' },
  jewel: '#2f7a5a',
  thread: '#fff4dc',
  build: { chest: 1.02, waist: 1.06, limb: 0.96 },
});
