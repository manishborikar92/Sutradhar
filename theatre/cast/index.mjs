// The cast library: every character any film can cast, by name. A film builds its puppets with
// humanoid(CAST.<name>); a new character is added to the file of its source (or a new one) with
// character() from canon.mjs, and exported here, so the next film that needs it finds it.
export * from './puranas.mjs';
export * from './upanishads.mjs';
export * from './mahabharata.mjs';
export * from './ramayana.mjs';
export * from './people.mjs';
export * from './things.mjs';
export { heron, deer, cow, vishnuBull, gallop, boar, demonBoar, dig, swan, flap, dog, DOG, trot, horse, canter, elephant } from './animals.mjs';
export { sampatiStands, sampatiFlies, jatayuStands, jatayuFlies } from './flock.mjs';
export { beat } from './birds.mjs';
export { canon, members, check, traits, fingerprint, MARKS } from './canon.mjs';
