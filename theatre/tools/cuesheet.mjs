// Write a film's cue sheet: every shot the director planned, with its start, place, size, angle,
// move and the transition into it, so the score can sound the picture's changes and a reader can
// see the film's coverage without rendering it.
//
//   node theatre/tools/cuesheet.mjs --film chandra-kshaya --data build/theatre/chandra-kshaya/episode.json --out picture.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const film = arg('film');
const data = JSON.parse(fs.readFileSync(arg('data'), 'utf8'));
const here = path.dirname(fileURLToPath(import.meta.url));
const F = (await import(path.join(here, '..', 'films', `${film}.mjs`))).default;
F.setup(data);
const shots = F.shots.map((s) => ({
  t0: +s.t0.toFixed(3), t1: +s.t1.toFixed(3), place: s.spec?.place ?? null,
  size: s.size ?? null, angle: s.angle ?? null, move: s.move ?? null, in: s.in ?? { kind: 'cut', dur: 0 },
}));
fs.writeFileSync(arg('out'), JSON.stringify({ film, duration: F.duration, shots }, null, 1));
console.log(arg('out'));
