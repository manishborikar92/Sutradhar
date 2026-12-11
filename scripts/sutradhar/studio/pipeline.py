"""Studio pipeline: episode folder -> score -> master -> composition -> preview -> MP4 -> QA.

Lean on purpose: it needs Python (numpy, scipy, PyYAML, pydantic, Pillow), Node 22 with
the repo's HyperFrames, its cached headless Chrome, and FFmpeg. No database, no Whisper,
no API keys. Narration is optional: point episode.yaml audio.voice at a WAV and it is
ducked under the score; without it the video is music, effects and picture only.

Outputs (gitignored) go to build/studio/<slug>/:
    audio/score_pre.wav, audio/stems/*.wav, audio/master_mix.wav, audio/score_report.json
    composition/            the mounted HyperFrames project (index.html, scene.js, engine/...)
    preview/contact_sheet.jpg and the frames it was built from
    output/<slug>.mp4, output/qa_report.json, output/contact_sheet.jpg
"""

from __future__ import annotations

import importlib.util
import json
import math
import shutil
import subprocess
from pathlib import Path

from jinja2 import Template
from PIL import Image, ImageDraw

from sutradhar.studio.audio.master import master as master_audio
from sutradhar.studio.audio.master import measure, premix_voice
from sutradhar.studio.audio.score import Score
from sutradhar.studio.episode import EpisodeSpec, episode_dir, load_episode
from sutradhar.studio.production import is_v2, load_doc

MAX_FILE_BYTES = 57_671_680  # 55 MiB, same cap as config.yaml video.max_file_bytes
CORE_RUNTIME = ("seek_runtime.js", "canvas_primitives.js", "character_primitives.js")


class StudioError(RuntimeError):
    pass


def build_dir(root: Path, slug: str) -> Path:
    return root / "build" / "studio" / slug


# ------------------------------------------------------------------ audio
def build_score(root: Path, spec: EpisodeSpec) -> dict:
    """Run the episode's score.py compose(s, cues) and render the pre-master WAV + stems."""
    edir = episode_dir(root, spec.slug)
    adir = build_dir(root, spec.slug) / "audio"
    mod_spec = importlib.util.spec_from_file_location(f"episode_score_{spec.slug}", edir / "score.py")
    mod = importlib.util.module_from_spec(mod_spec)
    mod_spec.loader.exec_module(mod)
    if not hasattr(mod, "compose"):
        raise StudioError(f"{edir / 'score.py'} must define compose(s, cues)")
    s = Score(spec.duration, spec.seed)
    cues = dict(spec.cues)
    if is_v2(edir):
        tl = load_doc(edir, "timeline")
        s.timeline = tl.model_dump()
        cues = {**tl.cues, **cues}
    mod.compose(s, cues)
    report = s.render(adir / "score_pre.wav", adir / "stems")
    (adir / "score_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def build_master(root: Path, spec: EpisodeSpec) -> dict:
    adir = build_dir(root, spec.slug) / "audio"
    src = adir / "score_pre.wav"
    if spec.audio.voice:
        voice = (episode_dir(root, spec.slug) / spec.audio.voice).resolve()
        if not voice.exists():
            raise StudioError(f"voice file not found: {voice}")
        premix_voice(src, voice, adir / "with_voice.wav", spec.audio.voice_duck_ratio)
        src = adir / "with_voice.wav"
    res = master_audio(src, adir / "master_mix.wav", spec.master.lufs, spec.master.true_peak)
    (adir / "master_report.json").write_text(json.dumps(res, indent=2), encoding="utf-8")
    return res


# ------------------------------------------------------------------ composition
def _timeline_js(root: Path, spec: EpisodeSpec) -> str:
    """TIMELINE, CAPTIONS and LIPSYNC for v2 episodes (null / empty for legacy ones)."""
    edir = episode_dir(root, spec.slug)
    if not is_v2(edir):
        return "export const TIMELINE = null;\nexport const SHOTS = [];\nexport const CAPTIONS = [];\nexport const LIPSYNC = {};\n"
    from sutradhar.studio import captions, lipsync

    tl = load_doc(edir, "timeline")
    sl = load_doc(edir, "shots")
    lips: dict[str, list] = {}
    for x in tl.texts:
        if x.who:
            lips.setdefault(x.who, []).extend(lipsync.track(x.text.split(":", 1)[-1], x.t0 + 0.15, x.t1 - 0.3))
    for k in lips:
        lips[k].sort(key=lambda p: p[0])
    return (f"export const TIMELINE = Object.freeze({json.dumps(tl.model_dump(), ensure_ascii=False)});\n"
            f"export const SHOTS = Object.freeze({json.dumps([x.model_dump() for x in sl.shots] if sl else [], ensure_ascii=False)});\n"
            f"export const CAPTIONS = Object.freeze({json.dumps(captions.cues(tl), ensure_ascii=False)});\n"
            f"export const LIPSYNC = Object.freeze({json.dumps(lips)});\n")


def mount(root: Path, spec: EpisodeSpec, audio: bool = True) -> Path:
    """Assemble the HyperFrames project: engine, fonts, props, scene, cues and audio."""
    edir = episode_dir(root, spec.slug)
    comp = build_dir(root, spec.slug) / "composition"
    if comp.exists():
        shutil.rmtree(comp)
    (comp / "engine" / "core").mkdir(parents=True)
    for f in CORE_RUNTIME:
        shutil.copy2(root / "templates" / "core" / f, comp / "engine" / "core" / f)
    shutil.copytree(root / "templates" / "studio", comp / "engine" / "studio", ignore=shutil.ignore_patterns("*.jinja2"))
    shutil.copytree(root / "assets" / "fonts", comp / "fonts")
    (comp / "lib").mkdir()
    shutil.copy2(root / "assets" / "js" / "gsap.min.js", comp / "lib" / "gsap.min.js")
    shutil.copytree(root / "assets" / "props", comp / "props")
    shutil.copy2(root / "templates" / "core" / "styles.css", comp / "styles.css")
    # everything in the episode folder except the spec and score goes in as-is (scene.js, custom props, images)
    for p in edir.iterdir():
        if p.name in ("episode.yaml", "score.py", "__pycache__", "01_story", "03_art") or p.suffix in (".md", ".pyc", ".yaml"):
            continue
        (shutil.copytree if p.is_dir() else shutil.copy2)(p, comp / p.name)
    meta = {"slug": spec.slug, "duration": spec.duration, "fps": spec.fps, "title": spec.title.model_dump(), "seed": spec.seed}
    (comp / "cues.js").write_text(
        "// Generated from episode.yaml by the studio pipeline. Do not edit.\n"
        f"export const CUES = Object.freeze({json.dumps(spec.cues)});\n"
        f"export const META = Object.freeze({json.dumps(meta, ensure_ascii=False)});\n" + _timeline_js(root, spec),
        encoding="utf-8",
    )
    tpl = Template((root / "templates" / "studio" / "index.html.jinja2").read_text(encoding="utf-8"))
    (comp / "index.html").write_text(tpl.render(spec=spec, has_audio=audio), encoding="utf-8")
    if not audio:
        return comp
    (comp / "audio").mkdir()
    mix = build_dir(root, spec.slug) / "audio" / "master_mix.wav"
    if not mix.exists():
        raise StudioError("master_mix.wav is missing: run the score and master steps first")
    shutil.copy2(mix, comp / "audio" / "master_mix.wav")
    return comp


# ------------------------------------------------------------------ HyperFrames
def _hf(root: Path) -> list[str]:
    cli = root / "node_modules" / "hyperframes" / "bin" / "hyperframes.mjs"
    if not cli.exists():
        raise StudioError("HyperFrames is not installed: run `npm ci` and `npm run hf:browser` in the repo")
    node = shutil.which("node")
    if not node:
        raise StudioError("node is not on PATH")
    return [node, str(cli)]


def preview(root: Path, spec: EpisodeSpec, count: int = 12) -> Path:
    """Snapshot `count` evenly spread frames (cue times included) into a contact sheet."""
    comp = build_dir(root, spec.slug) / "composition"
    out = build_dir(root, spec.slug) / "preview"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    times = sorted({round(min(spec.duration - 0.2, max(0.4, t + 0.6)), 2) for t in spec.cues.values()} | {round(spec.duration * (i + 0.5) / count, 2) for i in range(count)})
    p = subprocess.run([*_hf(root), "snapshot", str(comp), "--at", ",".join(f"{t:.3f}" for t in times), "--no-end", "--keep", "--output", str(out), "--no-browser-gpu", "--json"], cwd=root, capture_output=True, text=True, timeout=600)
    if p.returncode:
        raise StudioError("hyperframes snapshot failed: " + (p.stderr or p.stdout)[-800:])
    frames = sorted(out.glob("*.png"), key=lambda f: f.stat().st_mtime)
    sheet = contact_sheet([Image.open(f) for f in frames], [f"{t:.1f}s" for t in times][: len(frames)])
    sheet.save(out / "contact_sheet.jpg", quality=88)
    return out / "contact_sheet.jpg"


def render(root: Path, spec: EpisodeSpec, workers: int = 4, crf: int = 18) -> Path:
    comp = build_dir(root, spec.slug) / "composition"
    out = build_dir(root, spec.slug) / "output" / f"{spec.slug}.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    kbps = max(1600, min(6200, int(MAX_FILE_BYTES * 0.86 * 8 / max(1.0, spec.duration) / 1000 - 192)))
    cmd = [*_hf(root), "render", str(comp), "-o", str(out), "--fps", str(spec.fps), "--quality", "high", "--crf", str(crf),
           "--max-bitrate", f"{kbps}k", "--buffer-size", f"{kbps * 2}k", "--workers", str(workers), "--no-browser-gpu", "--quiet", "--json"]
    p = subprocess.run(cmd, cwd=root, capture_output=True, text=True, timeout=3600)
    if p.returncode or not out.exists():
        raise StudioError("hyperframes render failed: " + (p.stderr or p.stdout)[-800:])
    return out


# ------------------------------------------------------------------ QA
def contact_sheet(images: list[Image.Image], labels: list[str], cols: int = 6, w: int = 270) -> Image.Image:
    h = int(w * 16 / 9)
    rows = math.ceil(len(images) / cols)
    sheet = Image.new("RGB", (cols * w, rows * h), (10, 10, 14))
    d = ImageDraw.Draw(sheet)
    for i, (im, lab) in enumerate(zip(images, labels)):
        x, y = (i % cols) * w, (i // cols) * h
        sheet.paste(im.convert("RGB").resize((w, h)), (x, y))
        d.rectangle([x, y, x + 64, y + 22], fill=(0, 0, 0))
        d.text((x + 5, y + 5), lab, fill=(255, 255, 255))
    return sheet


def _probe(path: Path) -> dict:
    p = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], capture_output=True, text=True)
    return json.loads(p.stdout)


def _detect(path: Path, filt: str, key: str) -> list[tuple[float, float]]:
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vf", filt, "-an", "-f", "null", "-"], capture_output=True, text=True)
    spans, start = [], None
    for line in p.stderr.splitlines():
        if f"{key}_start" in line:
            start = float(line.split(f"{key}_start:")[1].split()[0])
        if f"{key}_end" in line and start is not None:
            end = float(line.split(f"{key}_end:")[1].split()[0])
            spans.append((start, end))
            start = None
    if start is not None:
        spans.append((start, float("inf")))
    return spans


def qa(root: Path, spec: EpisodeSpec, mp4: Path) -> dict:
    """Fail-closed checks on the finished MP4. Returns the report (also written to disk)."""
    info = _probe(mp4)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur = float(info["format"]["duration"])
    num, den = (int(x) for x in v["r_frame_rate"].split("/"))
    loud = measure(mp4) if a else {}
    size = mp4.stat().st_size
    freezes = [(s, e) for s, e in _detect(mp4, "freezedetect=n=0.0015:d=2.5", "freeze") if (min(e, dur) - s) > 2.5]
    blacks = [(s, e) for s, e in _detect(mp4, "blackdetect=d=0.35:pix_th=0.06", "black") if s > 0.8 and e < dur - 1.7]
    checks = {
        "resolution_1080x1920": (v["width"], v["height"]) == (spec.width, spec.height),
        "fps": abs(num / den - spec.fps) < 0.01,
        "duration_matches": abs(dur - spec.duration) <= 0.15,
        "h264_yuv420p": v.get("codec_name") == "h264" and v.get("pix_fmt") == "yuv420p",
        "audio_aac_48k_stereo": bool(a) and a.get("codec_name") == "aac" and a.get("sample_rate") == "48000" and a.get("channels") == 2,
        "loudness_in_target": bool(loud) and abs(loud["lufs"] - spec.master.lufs) <= 0.5,
        "true_peak_ok": bool(loud) and loud["true_peak_dbtp"] <= spec.master.true_peak + 0.5,
        "file_size_under_55MiB": size <= MAX_FILE_BYTES,
        "no_frozen_shot_over_2_5s": not freezes,
        "no_black_gaps": not blacks,
    }
    # contact sheet from the final file, one frame every duration/18 seconds
    out = mp4.parent
    tmp = out / "_frames"
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir()
    n = 18
    labels = []
    for i in range(n):
        t = spec.duration * (i + 0.5) / n
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", str(mp4), "-frames:v", "1", str(tmp / f"{i:02d}.png")], check=True)
        labels.append(f"{t:.1f}s")
    contact_sheet([Image.open(p) for p in sorted(tmp.glob("*.png"))], labels).save(out / "contact_sheet.jpg", quality=88)
    shutil.rmtree(tmp)
    report = {
        "slug": spec.slug,
        "passed": all(checks.values()),
        "checks": checks,
        "metrics": {"duration_sec": round(dur, 3), "fps": round(num / den, 3), "size_mib": round(size / 1048576, 2), "loudness": loud,
                    "video_kbps": round(int(info["format"].get("bit_rate", 0)) / 1000), "freezes": freezes, "black_gaps": blacks},
    }
    (out / "qa_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def make(root: Path, slug: str, *, skip_render: bool = False, workers: int = 4, log=print) -> dict:
    """The whole thing. Legacy episodes: score -> master -> mount -> preview -> render -> QA.
    v2 episodes add the role gates before anything is made, the sound gate on the pre-mix,
    the picture gate on probed frames, and a review pack after QA. Any failed gate stops."""
    spec = load_episode(root, slug)
    if not is_v2(episode_dir(root, slug)):
        return _make_legacy(root, spec, skip_render=skip_render, workers=workers, log=log)
    from sutradhar.studio import captions, stages
    from sutradhar.studio.audio.dsp import SR
    from sutradhar.studio import gates as G
    import soundfile as sf

    edir = episode_dir(root, slug)
    log(f"[1/9] pre-production gates  {slug}")
    pre = stages.check(root, slug, spec.duration)
    art_gate = next(r for r in pre if r.stage == "art")
    blocking = [r for r in pre if not r.passed and r.stage != "art"]
    if blocking:
        raise StudioError("stage gates failed:\n" + stages.report_text(pre))
    log("[2/9] score (timeline-driven foley, silences, bridges)")
    sr = build_score(root, spec)
    tl = load_doc(edir, "timeline")
    pre_wav, _ = sf.read(str(build_dir(root, slug) / "audio" / "score_pre.wav"))
    music_wav, _ = sf.read(str(build_dir(root, slug) / "audio" / "stems" / "music.wav"))
    sound = G.gate_sound(tl, sr, pre_wav, SR, music=music_wav)
    log(f"      {len(sr['events'])} labelled events; sound gate {'PASS' if sound.passed else 'FAIL'}")
    if not sound.passed:
        raise StudioError("sound gate failed:\n" + stages.report_text([sound]))
    log("[3/9] master")
    mr = build_master(root, spec)
    log(f"      {mr['lufs']} LUFS, {mr['true_peak_dbtp']} dBTP")
    log("[4/9] mount")
    comp = mount(root, spec)
    captions.write(tl, build_dir(root, slug) / "output")
    log("[5/9] art (colour script, model sheet, style frames) and storyboard")
    art = stages.art(root, spec, comp)
    board = stages.storyboard(root, spec, comp)
    art_gate = G.gate_art(edir / "03_art", load_doc(edir, "bible"))
    log(f"      {art['style_frames']} style frames, {board.name}; art gate {'PASS' if art_gate.passed else 'FAIL'}")
    log("[6/9] picture gate (probe)")
    pic, pinfo = stages.picture_gate(root, spec, comp)
    log(f"      {pinfo['probed_frames']} frames probed; picture gate {'PASS' if pic.passed else 'FAIL'}")
    results = [*[r for r in pre if r.stage != "art"], art_gate, sound, pic]
    if not (pic.passed and art_gate.passed):
        raise StudioError("picture gates failed:\n" + stages.report_text([art_gate, pic]))
    log("[7/9] preview")
    sheet = preview(root, spec)
    result = {"score": sr, "master": mr, "preview": str(sheet), "gates": [r.as_dict() for r in results]}
    if skip_render:
        return result
    log("[8/9] render")
    mp4 = render(root, spec, workers=workers)
    log(f"      {mp4}")
    log("[9/9] QA and review pack")
    rep = qa(root, spec, mp4)
    for k, ok in rep["checks"].items():
        log(f"      {'PASS' if ok else 'FAIL'}  {k}")
    rv = stages.review(root, spec, mp4, results)
    log(f"      review pack: {rv}")
    result.update(mp4=str(mp4), qa=rep, review=str(rv))
    return result


def _make_legacy(root: Path, spec: EpisodeSpec, *, skip_render: bool = False, workers: int = 4, log=print) -> dict:
    """The Studio v1 path: score -> master -> mount -> preview -> render -> QA."""
    slug = spec.slug
    log(f"[1/6] score    {slug} ({spec.duration:.1f}s)")
    sr = build_score(root, spec)
    log(f"      {len(sr['events'])} labelled events, raw peak {sr['raw_peak']}")
    log("[2/6] master")
    mr = build_master(root, spec)
    log(f"      {mr['lufs']} LUFS, {mr['true_peak_dbtp']} dBTP")
    log("[3/6] mount")
    mount(root, spec)
    log("[4/6] preview")
    sheet = preview(root, spec)
    log(f"      {sheet}")
    result = {"score": sr, "master": mr, "preview": str(sheet)}
    if skip_render:
        return result
    log("[5/6] render")
    mp4 = render(root, spec, workers=workers)
    log(f"      {mp4}")
    log("[6/6] QA")
    rep = qa(root, spec, mp4)
    for k, ok in rep["checks"].items():
        log(f"      {'PASS' if ok else 'FAIL'}  {k}")
    result.update(mp4=str(mp4), qa=rep)
    return result
