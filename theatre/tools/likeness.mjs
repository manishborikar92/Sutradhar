#!/usr/bin/env node
// Review the cast library: every character described and carrying its marks, its design as locked,
// and no two characters alike. `python -m sutradhar cast` runs it with the limits in config.yaml.
//
//   node theatre/tools/likeness.mjs --limits '{"likeness":0.75,"head":0.84,"same":0.97}' [--out r.json]
//   node theatre/tools/likeness.mjs --limits ... --designs try.json    designs not yet in the library,
//                                                                    measured with it (try a new one)
//   node theatre/tools/likeness.mjs --lock                            lock the library's designs as they are
import fs from 'node:fs';
import { review, library, writeLock } from '../cast/review.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return acc;
}, []));
if (args.lock) {
  const lock = writeLock();
  console.log(`locked ${Object.keys(lock).length} designs`);
  process.exit(0);
}
if (!args.limits) {
  console.error('usage: node theatre/tools/likeness.mjs --limits <json> [--designs file.json] [--out report.json]');
  process.exit(2);
}
const limits = JSON.parse(args.limits);
const extra = args.designs ? JSON.parse(fs.readFileSync(args.designs, 'utf8')) : [];
const rep = review([...library(), ...extra], limits);
const text = JSON.stringify(rep, null, 1);
if (args.out) fs.writeFileSync(args.out, text);
else console.log(text);
