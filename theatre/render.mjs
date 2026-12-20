#!/usr/bin/env node
// Render a theatre film: stills for review, or the whole film in parallel workers, muxed with its
// soundtrack. Every frame is a pure function of time, so workers can split the film freely.
//
//   node theatre/render.mjs --film yaksha-prashna --stills 3,12.5,40 --out build/theatre/stills
//   node theatre/render.mjs --film yaksha-prashna --video build/theatre/film.mp4 --audio mix.wav
import fs from 'node:fs';
import path from 'node:path';
import { spawn, fork } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Composer } from './stage/compose.mjs';
import { W, H } from './core/frame.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return acc;
}, []));

async function load() {
  const film = (await import(pathToFileURL(path.join(here, 'films', `${args.film}.mjs`)).href)).default;
  const data = args.data ? JSON.parse(fs.readFileSync(args.data, 'utf8')) : null;
  return { film, data };
}

function ffmpegSink(out, fps) {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', '9M', '-bufsize', '18M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  return p;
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
    if ((fi - f0) % 150 === 0) process.stderr.write(`[${f0}-${f1}] frame ${fi} ${((Date.now() - t0) / Math.max(1, fi - f0 + 1)).toFixed(0)} ms/frame\n`);
  }
  sink.stdin.end();
  await new Promise((r) => sink.on('close', r));
}

async function main() {
  if (args.worker) {
    const [f0, f1] = args.range.split(':').map(Number);
    await renderRange(f0, f1, args.worker);
    return;
  }
  const { film, data } = await load();
  const fps = film.fps || 30;
  if (args.stills) {
    const comp = new Composer(film, data);
    const out = args.out || 'build/theatre/stills';
    fs.mkdirSync(out, { recursive: true });
    for (const s of String(args.stills).split(',')) {
      const t = Number(s);
      const fi = Math.round(t * fps);
      const cv = comp.frame(fi / fps, fi);
      fs.writeFileSync(path.join(out, `${args.film}-${t.toFixed(2)}.png`), cv.toBuffer('image/png'));
    }
    return;
  }
  // a film may take its length from the episode's data (its narration sets it)
  const t0 = Number(args.from || 0), t1 = Number(args.to || data?.duration || film.duration);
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
    const argv = ['--film', args.film, '--worker', part, '--range', `${a}:${b}`];
    if (args.data) argv.push('--data', args.data);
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
