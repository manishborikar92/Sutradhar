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
