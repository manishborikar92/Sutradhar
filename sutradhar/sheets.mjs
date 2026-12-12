#!/usr/bin/env node
/**
 * Render a look's sheets (engine/sheets/sheets.js) to PNG in headless Chrome.
 *
 *   node sutradhar/sheets.mjs <look> <out dir> <sheet[:who]> [<sheet[:who]> ...]
 *   node sutradhar/sheets.mjs toon build/sheets/toon cast model:tenali faces:tenali moves:tenali marks:tenali
 *
 * Writes <out dir>/<sheet>[_<who>].png. Exits 2 if a sheet threw in the browser.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const engine = path.join(root, "engine");
const [look, outDir, ...wanted] = process.argv.slice(2);
if (!look || !outDir || !wanted.length) { console.error("usage: sheets.mjs <look> <out dir> <sheet[:who]> ..."); process.exit(1); }

function findChrome() {
  if (process.env.STUDIO_CHROME) return process.env.STUDIO_CHROME;
  const base = path.join(os.homedir(), ".cache", "hyperframes", "chrome", "chrome-headless-shell");
  for (const v of fs.existsSync(base) ? fs.readdirSync(base).sort().reverse() : []) {
    for (const plat of fs.readdirSync(path.join(base, v))) {
      for (const n of ["chrome-headless-shell", "chrome-headless-shell.exe"]) { const p = path.join(base, v, plat, n); if (fs.existsSync(p)) return p; }
    }
  }
  throw new Error("headless Chrome not found: run `npm run browser` in the repository");
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(engine, u);
  if (!f.startsWith(engine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true, args: ["--no-sandbox", "--disable-gpu"] });
fs.mkdirSync(outDir, { recursive: true });
let failed = false;
try {
  for (const w of wanted) {
    const [sheet, who] = w.split(":");
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.setViewport({ width: 1080, height: 1920 });
    const qs = new URLSearchParams({ look, sheet, ...(who ? { who } : {}) });
    await page.goto(`http://127.0.0.1:${server.address().port}/sheets/index.html?${qs}`, { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction("window.__sheetDone || window.__sheetError", { timeout: 60000 }).catch(() => {});
    const err = await page.evaluate("window.__sheetError || null");
    if (err || errors.length) { console.error(`${w}: ${err ?? ""} ${errors.join(" | ")}`); failed = true; await page.close(); continue; }
    const file = path.join(outDir, `${sheet}${who ? "_" + who : ""}.png`);
    await (await page.$("#sheet")).screenshot({ path: file });
    console.log(file);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
if (failed) process.exitCode = 2;
