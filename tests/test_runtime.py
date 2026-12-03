"""Runtime Verification Suite: Standalone Assets, Core Primitives, HyperFrames Runtime & Covers."""

from __future__ import annotations

import functools
import hashlib
import http.server
import io
import json
import os
import shutil
import socketserver
import subprocess
import threading
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
import yaml
from jinja2 import Environment, FileSystemLoader
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = REPO_ROOT / "scripts"
import sys
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from sutradhar.qa.hyperframes_runner import run_node_puppeteer  # noqa: E402


def _hyperframes_command() -> list[str]:
    node_bin = shutil.which("node.exe") or shutil.which("node")
    if not node_bin:
        raise FileNotFoundError("node CLI not found on PATH")
    hf_entry = REPO_ROOT / "node_modules" / "hyperframes" / "bin" / "hyperframes.mjs"
    if not hf_entry.is_file():
        raise FileNotFoundError(f"Local HyperFrames CLI not found at {hf_entry}")
    return [node_bin, str(hf_entry)]


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript",
        ".mjs": "application/javascript",
        ".svg": "image/svg+xml",
    }

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        return


class _ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True

    def handle_error(self, request: object, client_address: object) -> None:
        return


def _serve_directory(directory: Path):
    handler = functools.partial(_QuietHandler, directory=str(directory))
    server = _ReusableTCPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def _run_puppeteer_script(js_body: str, timeout_sec: int = 120) -> dict:
    return run_node_puppeteer(REPO_ROOT, js_body, {}, timeout_sec=timeout_sec)


def _stage_sample_core_composition(stage_dir: Path) -> None:
    for sub in ("fonts", "lib", "runtime", "props", "captions", "thumb", "audio"):
        (stage_dir / sub).mkdir(parents=True, exist_ok=True)

    shutil.copytree(REPO_ROOT / "assets" / "fonts", stage_dir / "fonts", dirs_exist_ok=True)
    shutil.copy2(REPO_ROOT / "assets" / "js" / "gsap.min.js", stage_dir / "lib" / "gsap.min.js")
    for mod in ("seek_runtime.js", "canvas_primitives.js", "character_primitives.js"):
        shutil.copy2(REPO_ROOT / "templates" / "core" / mod, stage_dir / "runtime" / mod)
    for p in (REPO_ROOT / "assets" / "props").iterdir():
        if p.is_file() and p.suffix.lower() in {".svg", ".js"}:
            shutil.copy2(p, stage_dir / "props" / p.name)
    shutil.copy2(REPO_ROOT / "assets" / "audio" / "bgm" / "serene_devotional.mp3", stage_dir / "audio" / "bgm.mp3")
    shutil.copy2(REPO_ROOT / "templates" / "core" / "styles.css", stage_dir / "styles.css")

    captions_data = [
        {
            "start": 0.4,
            "end": 4.5,
            "words": [
                {"word": "कैलाश", "start": 0.4, "end": 1.1, "kw": True},
                {"word": "पर्वत", "start": 1.1, "end": 1.9, "kw": False},
                {"word": "शांत", "start": 1.9, "end": 2.8, "kw": True},
                {"word": "खड़ा", "start": 2.8, "end": 3.6, "kw": False},
            ],
        },
        {
            "start": 5.5,
            "end": 9.5,
            "words": [
                {"word": "ब्रह्मलोक", "start": 5.5, "end": 6.6, "kw": True},
                {"word": "में", "start": 6.6, "end": 7.2, "kw": False},
                {"word": "समय", "start": 7.2, "end": 8.3, "kw": True},
                {"word": "मुड़ा", "start": 8.3, "end": 9.4, "kw": False},
            ],
        },
        {
            "start": 10.4,
            "end": 14.5,
            "words": [
                {"word": "समुद्र", "start": 10.4, "end": 11.4, "kw": True},
                {"word": "मंथन", "start": 11.4, "end": 12.4, "kw": True},
                {"word": "से", "start": 12.4, "end": 12.9, "kw": False},
                {"word": "हलाहल", "start": 12.9, "end": 13.7, "kw": True},
            ],
        },
    ]
    (stage_dir / "captions" / "captions_data.js").write_text(
        f"window.CAPTIONS_DATA = {json.dumps(captions_data, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )

    # Freeform episode.js exercising canvas_primitives, character_primitives, SVG prop, and JS prop
    episode_js = """
import { createAtmosphericPools, drawCosmicGrid, drawSky, drawStars } from "./runtime/canvas_primitives.js";
import { drawMythCharacter } from "./runtime/character_primitives.js";
import { CANVAS_HEIGHT, CANVAS_WIDTH, clamp01, loadAssetImage, mountDeterministicRuntime, parseHexColor } from "./runtime/seek_runtime.js";
import { draw as drawMandara } from "./props/mount_mandara.js";

const DURATION = 15.0;
const canvas = document.getElementById("world-canvas");
const ctx = canvas.getContext("2d");
const pools = createAtmosphericPools(701);

let wheelImg = null;
loadAssetImage("./props/surya_siddhanta_kalpa_wheel.svg")
  .then((img) => { wheelImg = img; if (window.renderWorld) window.renderWorld(0); });

function renderAt(t) {
  const p = clamp01(t / DURATION);
  drawSky(ctx, parseHexColor("#060A1E"), parseHexColor("#14254E"), parseHexColor("#1E3B63"), CANVAS_WIDTH, CANVAS_HEIGHT);
  drawStars(ctx, pools.stars, t, 0.85, () => 0, () => 0);
  drawCosmicGrid(ctx, t, "#80ECFF", 0.16, 1142);

  if (wheelImg) {
    ctx.save();
    ctx.translate(540, 560);
    ctx.rotate(p * Math.PI);
    ctx.drawImage(wheelImg, -190, -190, 380, 380);
    ctx.restore();
  }
  drawMandara(ctx, { x: 260, y: 1142, scale: 0.75, erupt: 0.2 }, t);
  drawMythCharacter(ctx, { x: 740, y: 1142, scale: 1.05, pose: "gesture", expr: "serene", acting: true, t });
}

mountDeterministicRuntime({ compositionId: "main", duration: DURATION, renderWorld: renderAt });
"""
    (stage_dir / "episode.js").write_text(episode_js, encoding="utf-8")

    jenv_core = Environment(loader=FileSystemLoader(str(REPO_ROOT / "templates" / "core")))
    (stage_dir / "index.html").write_text(
        jenv_core.get_template("index.html.jinja2").render(
            title="Core Runtime Verification Sample",
            fonts_css="fonts/fonts.css",
            styles_css="styles.css",
            gsap_src="lib/gsap.min.js",
            captions_data_js="captions/captions_data.js",
            captions_src="captions/captions.html",
            audio_src="audio/bgm.mp3",
            duration_sec=15.0,
            episode_script="./episode.js",
        ),
        encoding="utf-8",
    )
    (stage_dir / "captions" / "captions.html").write_text(
        jenv_core.get_template("captions.html.jinja2").render(
            fonts_css="../fonts/fonts.css",
            gsap_src="../lib/gsap.min.js",
            captions_data_js="captions_data.js",
            duration_sec=15.0,
        ),
        encoding="utf-8",
    )

    cover_cfg = {"prop_svg": "props/trishul.svg", "stars_alpha": 0.9}
    shutil.copytree(stage_dir / "fonts", stage_dir / "thumb" / "fonts", dirs_exist_ok=True)
    shutil.copytree(stage_dir / "lib", stage_dir / "thumb" / "lib", dirs_exist_ok=True)
    shutil.copytree(stage_dir / "runtime", stage_dir / "thumb" / "runtime", dirs_exist_ok=True)
    shutil.copytree(stage_dir / "props", stage_dir / "thumb" / "props", dirs_exist_ok=True)
    (stage_dir / "thumb" / "index.html").write_text(
        jenv_core.get_template("cover_shell.html.jinja2").render(
            page_title="Core Cover Verification",
            fonts_css="fonts/fonts.css",
            gsap_src="lib/gsap.min.js",
            runtime_base="./runtime",
            pill_text="SAMUDRA MANTHAN",
            headline_1="WHY SHIVA",
            headline_2="DRANK POISON",
            sub_pill="THE ORIGIN OF NEELAKANTHA",
            footer_text="SUTRADHAR",
            cover_config_json=json.dumps(cover_cfg, ensure_ascii=False),
        ),
        encoding="utf-8",
    )


class TestSutradharCoreRuntime(unittest.TestCase):
    def test_01_manifest_v2_and_curated_assets(self) -> None:
        manifest_path = REPO_ROOT / "assets" / "manifest.yaml"
        self.assertTrue(manifest_path.is_file(), "assets/manifest.yaml missing")
        manifest = yaml.safe_load(manifest_path.read_text(encoding="utf-8"))
        self.assertEqual(manifest.get("schema_version"), "2.0.0")
        self.assertNotIn("characters", manifest)
        self.assertNotIn("environments", manifest)
        self.assertNotIn("props", manifest)
        self.assertEqual(manifest.get("props_dir"), "assets/props")

        fonts_dir = REPO_ROOT / "assets" / "fonts"
        woffs = list(fonts_dir.glob("*.woff2"))
        self.assertEqual(len(woffs), 31)
        fonts_css = (fonts_dir / "fonts.css").read_text(encoding="utf-8")
        self.assertNotIn("https://", fonts_css)
        self.assertNotIn("http://", fonts_css)
        for wf in woffs:
            self.assertIn(wf.name, fonts_css)

        audio_cfg = manifest["audio"]
        bgm_hashes: set[str] = set()
        for entry in (audio_cfg.get("bgm") or {}).values():
            p = REPO_ROOT / entry["file"]
            self.assertTrue(p.is_file(), f"Missing BGM asset {p}")
            digest = hashlib.sha256(p.read_bytes()).hexdigest()
            self.assertNotIn(digest, bgm_hashes, f"Duplicate BGM hash for {p.name}")
            bgm_hashes.add(digest)
        for group in ("pixabay", "repo"):
            for entry in ((audio_cfg.get("sfx") or {}).get(group) or {}).values():
                self.assertTrue((REPO_ROOT / entry["file"]).is_file(), f"Missing SFX asset {entry['file']}")

    def test_02_standalone_svg_and_js_props_valid_and_renderable_in_chromium(self) -> None:
        props_dir = REPO_ROOT / "assets" / "props"
        svgs = sorted(props_dir.glob("*.svg"))
        js_mods = sorted(props_dir.glob("*.js"))
        self.assertEqual(len(svgs), 18)
        self.assertEqual(len(js_mods), 4)
        self.assertEqual(list(props_dir.glob("*.json")), [])

        for svg_path in svgs:
            txt = svg_path.read_text(encoding="utf-8")
            self.assertNotIn("<script", txt.lower())
            cleaned = txt.replace("http://www.w3.org/2000/svg", "").replace("http://www.w3.org/1999/xlink", "")
            self.assertNotIn("http://", cleaned)
            self.assertNotIn("https://", cleaned)
            root_el = ET.fromstring(txt)
            self.assertTrue(root_el.attrib.get("viewBox"), f"{svg_path.name} missing viewBox")

        for js_path in js_mods:
            txt = js_path.read_text(encoding="utf-8")
            self.assertNotIn("Math.random(", txt)
            proc = subprocess.run(["node", "--check", str(js_path)], capture_output=True, text=True, check=False)
            self.assertEqual(proc.returncode, 0, f"node --check failed on {js_path.name}: {proc.stderr}")

        # Verify every SVG + JS prop actually renders non-empty pixels cleanly in Chromium
        import tempfile
        with tempfile.TemporaryDirectory(prefix="prop_probe_") as td:
            td_path = Path(td)
            shutil.copytree(props_dir, td_path / "props", dirs_exist_ok=True)
            (td_path / "probe.html").write_text(
                '<!DOCTYPE html><html><body><canvas id="c" width="512" height="512"></canvas></body></html>',
                encoding="utf-8",
            )
            server, port = _serve_directory(td_path)
            try:
                svg_names = [p.name for p in svgs]
                js_names = [p.name for p in js_mods]
                res = _run_puppeteer_script(f"""
  const page = await browser.newPage();
  const errors = [];
  page.on('console', m => {{ if (m.type() === 'error') errors.push(m.text()); }});
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto("http://127.0.0.1:{port}/probe.html", {{ waitUntil: 'networkidle0' }});
  const res = await page.evaluate(async (svgs, mods) => {{
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const svgBad = [];
    for (const name of svgs) {{
      const img = new Image();
      const loaded = await new Promise(r => {{
        img.onload = () => r(true);
        img.onerror = () => r(false);
        img.src = './props/' + name;
      }});
      ctx.clearRect(0, 0, 512, 512);
      if (loaded) ctx.drawImage(img, 0, 0, 512, 512);
      const data = ctx.getImageData(0, 0, 512, 512).data;
      let nonZero = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) {{ nonZero++; break; }}
      if (!loaded || nonZero === 0) svgBad.push(name);
    }}
    const jsBad = [];
    for (const name of mods) {{
      const m = await import('./props/' + name);
      ctx.clearRect(0, 0, 512, 512);
      m.draw(ctx, {{ x: 256, y: 256, scale: 0.7 }}, 1.2);
      const data = ctx.getImageData(0, 0, 512, 512).data;
      let nonZero = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) {{ nonZero++; break; }}
      if (nonZero === 0) jsBad.push(name);
    }}
    return {{ svgBad, jsBad }};
  }}, {json.dumps(svg_names)}, {json.dumps(js_names)});
  return {{ errors, ...res }};
""")
                self.assertEqual(res["errors"], [])
                self.assertEqual(res["svgBad"], [])
                self.assertEqual(res["jsBad"], [])
            finally:
                server.shutdown()
                server.server_close()

    def test_03_hyperframes_core_runtime_seek_and_cover_in_chromium(self) -> None:
        stage_dir = Path(os.path.join(REPO_ROOT, "build", "_test_runtime_stage"))
        if stage_dir.exists():
            shutil.rmtree(stage_dir, ignore_errors=True)
        stage_dir.mkdir(parents=True, exist_ok=True)
        self.addCleanup(lambda: shutil.rmtree(stage_dir, ignore_errors=True))
        _stage_sample_core_composition(stage_dir)

        hf_cmd = _hyperframes_command()
        lint_proc = subprocess.run([*hf_cmd, "lint", str(stage_dir)], cwd=str(REPO_ROOT), capture_output=True, text=True)
        self.assertEqual(lint_proc.returncode, 0, f"hyperframes lint failed:\n{lint_proc.stdout}\n{lint_proc.stderr}")

        chk_proc = subprocess.run(
            [*hf_cmd, "check", str(stage_dir), "--strict", "--safe-zone", "shorts", "--json"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
        )
        self.assertEqual(chk_proc.returncode, 0, f"hyperframes check failed:\n{chk_proc.stdout}\n{chk_proc.stderr}")

        server, port = _serve_directory(stage_dir)
        try:
            res = _run_puppeteer_script(f"""
  const page = await browser.newPage();
  await page.setViewport({{ width: 1080, height: 1920, deviceScaleFactor: 1 }});
  const errors = [];
  page.on('console', m => {{ if (m.type() === 'error') errors.push(m.text()); }});
  page.on('pageerror', e => errors.push(String(e)));
  page.on('response', r => {{ if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); }});

  await page.goto('http://127.0.0.1:{port}/index.html', {{ waitUntil: 'networkidle0' }});
  await page.evaluate(async () => {{
    if (window.__sutradharFontsReady) await window.__sutradharFontsReady;
    if (window.__sutradharAssetsReady) await window.__sutradharAssetsReady;
    if (document.fonts) await document.fonts.ready;
  }});

  for (const t of [0.0, 2.5, 6.0, 10.5, 7.2]) {{
    await page.evaluate(ts => window.dispatchEvent(new CustomEvent('hf-seek', {{ detail: {{ time: ts }} }})), t);
  }}
  const seqUrl = await page.evaluate(() => document.getElementById('world-canvas').toDataURL('image/png'));

  await page.reload({{ waitUntil: 'networkidle0' }});
  await page.evaluate(async () => {{
    if (window.__sutradharFontsReady) await window.__sutradharFontsReady;
    if (window.__sutradharAssetsReady) await window.__sutradharAssetsReady;
    if (document.fonts) await document.fonts.ready;
    window.dispatchEvent(new CustomEvent('hf-seek', {{ detail: {{ time: 7.2 }} }}));
  }});
  const directUrl = await page.evaluate(() => document.getElementById('world-canvas').toDataURL('image/png'));

  // Cover check
  await page.goto('http://127.0.0.1:{port}/thumb/index.html', {{ waitUntil: 'networkidle0' }});
  await page.evaluate(async () => {{
    if (window.__sutradharFontsReady) await window.__sutradharFontsReady;
    if (document.fonts) await document.fonts.ready;
  }});
  const coverInfo = await page.evaluate(() => ({{
    hasDevanagari: /[\\u0900-\\u097F]/.test(document.body.innerText || ''),
    pillWeight: Number(getComputedStyle(document.querySelector('.pill')).fontWeight || 0),
    h1Weight: Number(getComputedStyle(document.querySelector('.h1')).fontWeight || 0),
  }}));
  const thumbPngBuf = await page.screenshot({{ type: 'png' }});
  return {{ errors, seqUrl, directUrl, coverInfo, thumbPngB64: Buffer.from(thumbPngBuf).toString('base64') }};
""")
            self.assertEqual(res["errors"], [])
            self.assertFalse(res["coverInfo"]["hasDevanagari"])
            self.assertLessEqual(res["coverInfo"]["pillWeight"], 800)
            self.assertLessEqual(res["coverInfo"]["h1Weight"], 800)

            import base64
            arr_seq = np.asarray(Image.open(io.BytesIO(base64.b64decode(res["seqUrl"].split(",", 1)[1]))).convert("RGB"), dtype=np.float32)
            arr_dir = np.asarray(Image.open(io.BytesIO(base64.b64decode(res["directUrl"].split(",", 1)[1]))).convert("RGB"), dtype=np.float32)
            self.assertLessEqual(float(np.mean(np.abs(arr_seq - arr_dir))), 0.5)
            thumb_arr = np.asarray(Image.open(io.BytesIO(base64.b64decode(res["thumbPngB64"]))).convert("RGB"), dtype=np.float32)
            self.assertEqual(thumb_arr.shape[:2], (1920, 1080))
            self.assertGreater(float(np.std(thumb_arr)), 10.0)
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
