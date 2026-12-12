#!/usr/bin/env node
/**
 * Studio QA probe. Serves a built composition, loads it in headless Chrome and, for each
 * requested time, renders that frame and records what the film registered (character
 * boxes, joints, text boxes). Optionally saves the frame as a PNG.
 *
 *   node sutradhar/probe.mjs <composition dir> --times 0,0.5,1 [--shots out_dir] [--out probe.json]
 *   node sutradhar/probe.mjs <composition dir> --every 0.0333 --out probe.json
 *   node sutradhar/probe.mjs <composition dir> --times 0 --scene-every 0.1 --out probe.json
 *   node sutradhar/probe.mjs <composition dir> --times 0 --scene-at 4.97,12.3 --out probe.json
 *
 * Prints nothing but errors; writes JSON { frames: [{ t, subjects, texts, joints, scale, ground,
 * contacts, camera }], meta, cameraTrack: [{ t, x, y, zoom, rot }] every frame (null if the film
 * passes no cameraAt), scene: [stage snapshots] with --scene-every or at the --scene-at times (null
 * if the film has no stage) }.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import puppeteer from "puppeteer-core";

const args = process.argv.slice(2);
const dir = path.resolve(args[0] || ".");
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const sheetFile = opt("--sheet", null);
const outFile = opt("--out", null), shotDir = opt("--shots", null), every = parseFloat(opt("--every", "0"));
const sceneEvery = parseFloat(opt("--scene-every", "0")); // also report the stage (window.__scene) this often
const sceneAt = (opt("--scene-at", "") || "").split(",").filter(Boolean).map(Number); // or at these times
let times = (opt("--times", "") || "").split(",").filter(Boolean).map(Number);

function findChrome() {
  // render.py passes the path HyperFrames reports (`hyperframes browser path`) in STUDIO_CHROME;
  // the search below is a fallback for running the probe by hand, on Linux, macOS or Windows.
  if (process.env.STUDIO_CHROME) return process.env.STUDIO_CHROME;
  const base = path.join(os.homedir(), ".cache", "hyperframes", "chrome", "chrome-headless-shell");
  const names = ["chrome-headless-shell", "chrome-headless-shell.exe"];
  if (fs.existsSync(base)) {
    for (const v of fs.readdirSync(base).sort().reverse()) {
      const vdir = path.join(base, v);
      if (!fs.statSync(vdir).isDirectory()) continue;
      for (const plat of fs.readdirSync(vdir)) {
        for (const n of names) {
          const p = path.join(vdir, plat, n);
          if (fs.existsSync(p)) return p;
        }
      }
    }
  }
  throw new Error("headless Chrome not found: run `npm run browser` in the repository");
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".ttf": "font/ttf", ".png": "image/png", ".svg": "image/svg+xml", ".wav": "audio/wav", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(dir, u === "/" ? "index.html" : u);
  if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true, args: ["--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.setViewport({ width: 1080, height: 1920 });
  // "load", not "networkidle0": a mounted soundtrack can keep the network busy
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  try {
    await page.waitForFunction("typeof window.__probe === 'function'", { timeout: 30000 });
  } catch (e) {
    // the scene never mounted: say why (a syntax or runtime error in scene.js) instead of only timing out
    console.error("the film never mounted window.__probe; browser errors: " + (errors.join(" | ") || "none"));
    throw e;
  }
  await page.evaluate("document.fonts ? document.fonts.ready.then(() => true) : true");
  const meta = await page.evaluate("window.__filmMeta");
  if (every > 0) { times = []; for (let t = 0; t < meta.duration - 1e-6; t += every) times.push(+t.toFixed(4)); }
  const frames = [];
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
  for (const t of times) {
    const fr = await page.evaluate((tt) => window.__probe(tt), t);
    frames.push(fr);
    if (shotDir) {
      const el = await page.$("#world-canvas");
      await el.screenshot({ path: path.join(shotDir, `f_${t.toFixed(2).padStart(6, "0")}.png`) });
    }
  }
  if (sheetFile) {
    const has = await page.evaluate("typeof window.__modelSheet === 'function'");
    if (has) {
      await page.evaluate("window.__modelSheet()");
      const el = await page.$("#world-canvas");
      await el.screenshot({ path: sheetFile });
    }
  }
  // the camera every frame, for the camera gate (speed, zoom rate, acceleration)
  const cameraTrack = await page.evaluate((dur) => {
    if (typeof window.__cameraAt !== "function") return null;
    const out = [];
    for (let i = 0; i * (1 / 30) < dur - 1e-6; i++) { const t = i / 30, c = window.__cameraAt(t); if (c) out.push({ t, ...c }); }
    return out;
  }, meta.duration);
  // the stage, for the scene query layer: where everything is, without rendering a frame
  let scene = null;
  if (sceneEvery > 0) {
    scene = await page.evaluate((dur, dt) => {
      if (typeof window.__scene !== "function") return null;
      const out = [];
      for (let i = 0; i * dt < dur - 1e-6; i++) out.push(window.__scene(+(i * dt).toFixed(4)));
      return out;
    }, meta.duration, sceneEvery);
  } else if (sceneAt.length) {
    scene = await page.evaluate((ts) => (typeof window.__scene === "function" ? ts.map((t) => window.__scene(t)) : null), sceneAt);
  }
  const out = JSON.stringify({ meta, frames, errors, cameraTrack, scene });
  if (outFile) fs.writeFileSync(outFile, out); else process.stdout.write(out);
  if (errors.length) { console.error(errors.join("\n")); process.exitCode = 2; }
} finally {
  await browser.close();
  server.close();
}
