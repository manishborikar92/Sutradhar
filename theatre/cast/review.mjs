// A review of characters, for the cast gate: whether each is described and carries the marks it
// claims, whether its design is still the one locked for it (a recurring character keeps its look
// from film to film), and every pair that looks too much alike.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MARKS, traits, fingerprint, canon, members } from './canon.mjs';
import { compare } from './likeness.mjs';
import './index.mjs';

export const LOCK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'canon.lock.json');

/** Every design in the library: each character and every member of every kin. */
export function library() {
  members();
  return canon();
}

export function readLock() {
  return fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, 'utf8')) : {};
}

/** Lock the library's designs as they are now (a deliberate redesign is locked and committed). */
export function writeLock() {
  const lock = Object.fromEntries(library().map((d) => [d.id, fingerprint(d)]).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(LOCK, `${JSON.stringify(lock, null, 1)}\n`);
  return lock;
}

/**
 * Review designs against the library: limits = { likeness, head, same } (config.yaml film.cast).
 */
export function review(designs, limits) {
  const lock = readLock();
  const figures = designs.map((d) => {
    const marks = d.marks || [];
    const has = new Set(traits(d));
    return {
      id: d.id,
      crowd: !!d.crowd,
      kin: d.kin ?? null,
      about: d.about || '',
      marks,
      unknown: marks.filter((m) => !(m in MARKS)),
      undrawn: marks.filter((m) => m in MARKS && !has.has(m)),
      fingerprint: fingerprint(d),
      locked: lock[d.id] ?? null,
    };
  });
  const pairs = compare(designs, { reference: library(), limit: limits.likeness, head: limits.head, same: limits.same });
  return { figures, pairs };
}
