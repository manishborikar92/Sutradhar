// Characters that are not people or animals: a flower that speaks and is judged. They are drawn by
// props (theatre/props) and named on screen with fr.appear, so the bible can cast them and the
// continuity check can see them.

/** The Ketaki (screw-pine) flower that bore false witness for Brahma at the column of fire, and was
 * barred from Shiva's worship but kept in the canopy above him (Shiva Purana, Vidyeshvara Samhita
 * 7.19-28, 8.15-20). Drawn by ketakiFlower() in theatre/props/column.mjs. */
export const ketaki = Object.freeze({
  id: 'ketaki',
  about: 'The Ketaki flower: a sheaf of long cream-gold spathes round a pollen spike, fragrant and pale.',
  prop: 'ketakiFlower',
});

/** Muka, the demon who took the shape of a boar to kill Arjuna at his penance (Mahabharata, Vana Parva 39).
 * Drawn by demonBoar() in theatre/cast/animals.mjs. */
export const muka = Object.freeze({
  id: 'muka',
  about: 'Muka, a danava in the shape of a wild boar: black and huge, a ridge of bristles, long tusks and burning eyes.',
  prop: 'demonBoar',
});

/** Sampati, king of the vultures and elder brother of Jatayu: he lost his wings shielding him from the sun and had
 * them back when he told the search party where Sita was (Valmiki Ramayana, Kishkindha 56-63).
 * Drawn by sampatiStands() and sampatiFlies() in theatre/cast/flock.mjs. */
export const sampati = Object.freeze({
  id: 'sampati',
  about: 'Sampati, the great old vulture of the Vindhya: dark brown and golden-winged, a cream ruff, a hooked gold beak and a small gold crown; his new wings are tawny red.',
  prop: 'sampatiStands',
});

/** Jatayu, his younger brother, who died fighting Ravana for Sita (Valmiki Ramayana, Aranya 50-68).
 * Drawn by jatayuStands() and jatayuFlies() in theatre/cast/flock.mjs. */
export const jatayu = Object.freeze({
  id: 'jatayu',
  about: 'Jatayu, the younger of the vulture brothers: smaller, slate blue with a white ruff, a blue crest swept back from his head and no crown.',
  prop: 'jatayuStands',
});

/** The dog that followed the Pandavas on their last journey and stayed when everyone else had fallen; he was Dharma
 * (Mahabharata, Mahaprasthanika Parva 1-3). Drawn by dog() in theatre/cast/animals.mjs. */
export const villageDog = Object.freeze({
  id: 'villageDog',
  about: 'A lean tan village dog, short-coated and prick-eared, cream on the throat and paws, the tail curled over the back.',
  prop: 'dog',
});

/** The bull Vishnu became to raise Shiva's chariot when it sank under the weight of the gods (Mahabharata, Karna Parva 34).
 * Drawn by vishnuBull() in theatre/cast/animals.mjs. */
export const vrishabha = Object.freeze({
  id: 'vrishabha',
  about: 'Vishnu as a great humped bull: rain-cloud blue, gilded horns, a yellow cloth on his back and his kirita between the horns.',
  prop: 'vishnuBull',
});
