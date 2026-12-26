#!/usr/bin/env node
// Render an episode's film (episodes/<slug>/film.mjs) with its exported data
// (build/<slug>/film/episode.json, written by `python -m sutradhar film <slug>`). Every frame is a
// pure function of time, so the film splits freely across workers.
//
//   node theatre/render.mjs --episode <slug> --plan out.json           the director's shot plan
//   node theatre/render.mjs --episode <slug> --stills 3,12.5 --out dir  frames, with who is on screen
//        (--film <file> draws another film file of the episode: a staging trial)
//   node theatre/render.mjs --episode <slug> --facts out.json          what every frame shows, painting nothing
//   node theatre/render.mjs --episode <slug> --video out.mp4 --audio mix.wav --pieces dir [--workers 4] [--fresh]
//        (a plate whose every frame would come out as before is taken from `dir`, not drawn again; --fresh draws all)
//   node theatre/render.mjs --episode <slug> --posters spec.json        the thumbnail options
//   node theatre/render.mjs --episode <slug> --cast out.json --limits <json>  the film's cast reviewed
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn, fork } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setFormat } from './core/format.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return acc;
}, []));
const slug = args.episode;
const edir = args.dir || path.join(root, 'episodes', slug);
const dataFile = args.data || path.join(root, 'build', slug, 'film', 'episode.json');

// the film's shape is settled before anything that measures the frame is loaded
if (fs.existsSync(dataFile)) setFormat(JSON.parse(fs.readFileSync(dataFile, 'utf8')).format);
const { Composer } = await import('./stage/compose.mjs');
const { composePoster, POSTER } = await import('./stage/poster.mjs');
const { W, H, runDry, runTraced } = await import('./core/frame.mjs');
if (args.facts) runDry();
if (args.video) runTraced(); // this process only finds out what changed; its workers draw
const { review } = await import('./cast/review.mjs');

async function load() {
  const film = (await import(pathToFileURL(path.join(edir, args.film || 'film.mjs')).href)).default;
  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  return { film, data };
}

// Capped so a film of a few minutes stays a phone-sized upload. Each plate is encoded alone, so the cap is
// held over a short stretch: a film of many short plates is no larger than one encoded whole. One thread, so
// the same frames always give the same file (with more, the cap makes the encoder's threads race).
const ENCODE = ['-c:v', 'libx264', '-threads', '1', '-preset', 'medium', '-crf', '20', '-maxrate', '6M', '-bufsize', '2M', '-pix_fmt', 'yuv420p'];

function ffmpegSink(out, fps) {
  return spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-', ...ENCODE, out], { stdio: ['pipe', 'inherit', 'inherit'] });
}

/** A worker: draws the pieces it is sent, one after another, and says when each is done. */
async function work() {
  const { film, data } = await load();
  const comp = new Composer(film, data);
  const fps = film.fps || 30;
  process.on('message', async ({ from, to, file }) => {
    const part = `${file}.part.mp4`, sink = ffmpegSink(part, fps);
    for (let fi = from; fi < to; fi++) {
      const buf = comp.frame(fi / fps, fi).getContext('2d').getImageData(0, 0, W, H).data;
      if (!sink.stdin.write(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength))) await new Promise((r) => sink.stdin.once('drain', r));
    }
    sink.stdin.end();
    if (await new Promise((r) => sink.on('close', r))) throw new Error(`ffmpeg failed on frames ${from} to ${to}`);
    fs.renameSync(part, file); // whole or not there
    process.send({ done: file });
  });
  process.send({ ready: true });
}

/** How many frames cover this long: a part of a frame is a whole one, or the end of the sound is cut with the picture. */
const framesIn = (seconds, fps) => Math.ceil(seconds * fps - 1e-6);

/** The film's plates as pieces of video, each named by the marks of its frames (core/trace.mjs) and by all else
 * a picture depends on: a piece already in `dir` is the picture this film would draw. */
function piecesOf(film, data, fps, dir) {
  const comp = new Composer(film, data);
  const end = framesIn(data.duration || film.duration, fps);
  const starts = [...new Set(comp.shots.map((s) => Math.round(s.t0 * fps)))].filter((f) => f < end);
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/@napi-rs/canvas/package.json'), 'utf8'));
  const fonts = fs.readdirSync(path.join(here, 'fonts')).sort().map((f) => createHash('sha256').update(fs.readFileSync(path.join(here, 'fonts', f))).digest('hex'));
  const same = JSON.stringify([W, H, fps, ENCODE, version, fonts]);
  return starts.map((from, i) => {
    const to = starts[i + 1] ?? end, h = createHash('sha256').update(same);
    for (let fi = from; fi < to; fi++) h.update(comp.frame(fi / fps, fi).mark.join(' '));
    return { from, to, file: path.resolve(dir, `${h.digest('hex').slice(0, 24)}.mp4`) };
  });
}

/** Draw these pieces with `n` workers, each taking the next when it is free. */
async function draw(pieces, n) {
  const queue = [...pieces];
  const argv = ['--episode', slug, '--dir', edir, '--data', dataFile, '--worker', 'yes'];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, () => new Promise((res, rej) => {
    const ch = fork(fileURLToPath(import.meta.url), argv, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    let left = false;
    ch.on('message', () => { const next = queue.shift(); if (next) ch.send(next); else { left = true; ch.kill(); } });
    ch.on('exit', (code) => (left ? res() : rej(new Error(`a worker stopped (${code})`))));
  })));
}

/** The director's plan: every shot's start, end, place, size, angle, move and transition. */
function plan(film) {
  return {
    duration: film.duration,
    shots: film.shots.map((s) => ({
      t0: +s.t0.toFixed(3), t1: +s.t1.toFixed(3), place: s.spec?.place ?? null, size: s.size ?? null,
      angle: s.angle ?? null, move: s.move ?? null, in: s.in ?? { kind: 'cut', dur: 0 },
    })),
  };
}

/** Every puppet the film's cast builds (a rig carries its identity), wherever the film keeps it. */
function rigsOf(S) {
  const out = [], seen = new Set();
  const walk = (v, depth) => {
    if (!v || typeof v !== 'object' || seen.has(v) || depth > 6) return;
    seen.add(v);
    if (v.identity && v.canon) { out.push(v); return; }
    for (const x of Array.isArray(v) ? v : Object.values(v)) walk(x, depth + 1);
  };
  walk(S, 0);
  return out;
}

async function main() {
  if (args.worker) { await work(); return; }
  const { film, data } = await load();
  const fps = film.fps || 30;
  if (args.plan) {
    film.setup(data);
    fs.mkdirSync(path.dirname(args.plan), { recursive: true });
    fs.writeFileSync(args.plan, JSON.stringify(plan(film), null, 1));
    console.log(args.plan);
    return;
  }
  if (args.facts) {
    const comp = new Composer(film, data, { dry: true });
    const n = framesIn(data.duration || film.duration, fps);
    const frames = Array.from({ length: n }, (_, i) => comp.facts(i / fps));
    const shots = comp.shots.map((s) => ({ t0: +s.t0.toFixed(3), t1: +s.t1.toFixed(3), place: s.spec?.place ?? null, size: s.size ?? null }));
    fs.writeFileSync(args.facts, JSON.stringify({ fps, size: [W, H], shots, frames }));
    return;
  }
  if (args.cast) {
    // the film's cast: each puppet's design (is it the library's own?) and how alike they look
    const S = film.setup(data);
    const rigs = rigsOf(S);
    const byId = new Map();
    for (const r of rigs) if (!byId.has(r.identity.id)) byId.set(r.identity.id, r);
    const rep = review([...byId.values()].map((r) => r.identity), JSON.parse(args.limits));
    rep.puppets = [...byId.values()].map((r) => ({ id: r.identity.id, ...r.canon }));
    fs.mkdirSync(path.dirname(args.cast), { recursive: true });
    fs.writeFileSync(args.cast, JSON.stringify(rep, null, 1));
    console.log(args.cast);
    return;
  }
  if (args.stills) {
    // a frame at each time, and a sheet of who is on screen in each (the continuity check reads it)
    const comp = new Composer(film, data);
    const out = args.out;
    fs.mkdirSync(out, { recursive: true });
    const seen = [];
    for (const s of String(args.stills).split(',')) {
      const t = Number(s);
      const fi = Math.round(t * fps);
      const began = performance.now();
      const cv = comp.frame(fi / fps, fi);
      cv.getContext('2d').getImageData(0, 0, 1, 1);
      const ms = Math.round(performance.now() - began);
      const name = `${t.toFixed(2)}.png`;
      fs.writeFileSync(path.join(out, name), cv.toBuffer('image/png'));
      seen.push({ t, file: name, ms, subjects: comp.subjects.map((x) => ({ id: x.id, box: x.box.map(Math.round), head: x.headC.map(Math.round), r: Math.round(x.headR), key: !!x.key })), texts: comp.texts });
    }
    fs.writeFileSync(path.join(out, 'stills.json'), JSON.stringify(seen, null, 1));
    return;
  }
  if (args.posters) {
    // each thumbnail option: the clean frame (no captions), framed and lettered
    const spec = JSON.parse(fs.readFileSync(args.posters, 'utf8'));
    const comp = new Composer(film, data, { clean: true });
    const posters = [];
    for (const it of spec.items) {
      const fi = Math.round(it.t * fps);
      const src = comp.frame(fi / fps, fi);
      const { canvas, report } = composePoster(src, it, POSTER, comp.subjects);
      fs.writeFileSync(path.join(spec.dir, `${it.name}.png`), canvas.toBuffer('image/png'));
      posters.push({ name: it.name, t: it.t, ...report });
    }
    fs.writeFileSync(path.join(spec.dir, 'posters.json'), JSON.stringify({ posters }, null, 1));
    return;
  }
  // the whole film: the pieces that changed, then all of them joined and muxed with the soundtrack
  const dir = args.pieces;
  fs.mkdirSync(dir, { recursive: true });
  const pieces = piecesOf(film, data, fps, dir), kept = new Set(pieces.map((p) => path.basename(p.file)));
  const todo = pieces.filter((p, i) => (args.fresh || !fs.existsSync(p.file)) && pieces.findIndex((q) => q.file === p.file) === i);
  await draw(todo, Number(args.workers || 4));
  for (const f of fs.readdirSync(dir)) if (!kept.has(f)) fs.rmSync(path.join(dir, f));
  const list = `${args.video}.txt`;
  fs.writeFileSync(list, pieces.map((p) => `file '${p.file}'`).join('\n'));
  const mux = ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', args.audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-c:v', 'copy', '-movflags', '+faststart', args.video];
  await new Promise((res, rej) => spawn('ffmpeg', mux, { stdio: 'inherit' }).on('exit', (c) => (c === 0 ? res() : rej(new Error('mux failed')))));
  fs.rmSync(list);
  console.log(JSON.stringify({ plates: pieces.length, drawn: todo.length }));
}

main().catch((e) => { console.error(e); process.exit(1); });
