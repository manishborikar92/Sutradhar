#!/usr/bin/env node
// Render an episode's film (episodes/<slug>/film.mjs) with its exported data
// (build/<slug>/film/episode.json, written by `python -m sutradhar film <slug>`). Every frame is a
// pure function of time, so the film splits freely across workers.
//
//   node theatre/render.mjs --episode <slug> --plan out.json           the director's shot plan
//   node theatre/render.mjs --episode <slug> --stills 3,12.5 --out dir  frames, with who is on screen
//        (--film <file> draws another film file of the episode: a staging trial)
//   node theatre/render.mjs --episode <slug> --facts out.json          what every frame shows, painting nothing
//   node theatre/render.mjs --episode <slug> --video out.mp4 --audio mix.wav [--workers 4]
//   node theatre/render.mjs --episode <slug> --posters spec.json        the thumbnail options
//   node theatre/render.mjs --episode <slug> --cast out.json --limits <json>  the film's cast reviewed
import fs from 'node:fs';
import path from 'node:path';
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
const { W, H, runDry } = await import('./core/frame.mjs');
if (args.facts) runDry();
const { review } = await import('./cast/review.mjs');

async function load() {
  const film = (await import(pathToFileURL(path.join(edir, args.film || 'film.mjs')).href)).default;
  const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  return { film, data };
}

function ffmpegSink(out, fps) {
  // capped so a film of a few minutes stays a phone-sized upload
  return spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', '6M', '-bufsize', '12M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
}

async function renderRange(f0, f1, out) {
  const { film, data } = await load();
  const comp = new Composer(film, data);
  const fps = film.fps || 30;
  const sink = ffmpegSink(out, fps);
  const t0 = Date.now();
  for (let fi = f0; fi < f1; fi++) {
    const cv = comp.frame(fi / fps, fi);
    const buf = cv.getContext('2d').getImageData(0, 0, W, H).data;
    if (!sink.stdin.write(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength))) await new Promise((r) => sink.stdin.once('drain', r));
    if ((fi - f0) % 300 === 0) process.stderr.write(`[${f0}-${f1}] frame ${fi} ${((Date.now() - t0) / Math.max(1, fi - f0 + 1)).toFixed(0)} ms/frame\n`);
  }
  sink.stdin.end();
  await new Promise((r) => sink.on('close', r));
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
  if (args.worker) {
    const [f0, f1] = args.range.split(':').map(Number);
    await renderRange(f0, f1, args.worker);
    return;
  }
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
    const n = Math.round((data.duration || film.duration) * fps);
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
  // the whole film, split across workers, muxed with the soundtrack
  const t0 = Number(args.from || 0), t1 = Number(args.to || data.duration || film.duration);
  const n = Number(args.workers || 4);
  const F0 = Math.round(t0 * fps), F1 = Math.round(t1 * fps);
  const video = args.video;
  const tmp = `${video}.parts`;
  fs.mkdirSync(tmp, { recursive: true });
  const per = Math.ceil((F1 - F0) / n);
  const parts = [];
  await Promise.all(Array.from({ length: n }, (_, i) => {
    const a = F0 + i * per, b = Math.min(F1, a + per);
    if (a >= b) return null;
    const part = path.join(tmp, `part${i}.mp4`);
    parts.push(part);
    const argv = ['--episode', slug, '--dir', edir, '--data', dataFile, '--worker', part, '--range', `${a}:${b}`];
    const ch = fork(fileURLToPath(import.meta.url), argv, { stdio: 'inherit' });
    return new Promise((res, rej) => ch.on('exit', (c) => (c === 0 ? res() : rej(new Error(`worker ${i} failed`)))));
  }));
  const list = path.join(tmp, 'list.txt');
  fs.writeFileSync(list, parts.sort().map((p) => `file '${path.resolve(p)}'`).join('\n'));
  const mux = ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list];
  if (args.audio) mux.push('-ss', String(t0), '-t', String(t1 - t0), '-i', args.audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-shortest');
  mux.push('-c:v', 'copy', '-movflags', '+faststart', video);
  await new Promise((res, rej) => spawn('ffmpeg', mux, { stdio: 'inherit' }).on('exit', (c) => (c === 0 ? res() : rej(new Error('mux failed')))));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(video);
}

main().catch((e) => { console.error(e); process.exit(1); });
