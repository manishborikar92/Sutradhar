"""The browser side: HyperFrames snapshots and renders, and the probe that records what the
film registered at each frame. Both use the headless Chrome HyperFrames keeps in
~/.cache/hyperframes (set STUDIO_CHROME to use another)."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

from PIL import Image

from .episode import EpisodeSpec
from .paths import PROBE, build_dir
from .qa import MAX_FILE_BYTES, contact_sheet


class RenderError(RuntimeError):
    pass


AUDIO_KBPS = 320  # the delivered sound: one AAC encode of the master mix


def deliver_master(mp4: Path, master: Path) -> None:
    """Put the master mix itself into the film, the picture copied untouched. HyperFrames'
    own audio pass can change the level (a film came out 0.9 dB under its master and failed
    loudness), so the sound the film is delivered with is one encode of master_mix.wav."""
    tmp = mp4.with_name(mp4.stem + ".mux.mp4")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(mp4), "-i", str(master)]
    cmd += ["-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", f"{AUDIO_KBPS}k", "-ar", "48000", "-ac", "2"]
    cmd += ["-movflags", "+faststart", str(tmp)]
    p = subprocess.run(cmd, capture_output=True, encoding="utf-8", errors="replace", timeout=600)
    if p.returncode or not tmp.exists():
        tmp.unlink(missing_ok=True)
        raise RenderError("muxing the master mix failed: " + (p.stderr or "")[-800:])
    os.replace(tmp, mp4)


def _node() -> str:
    node = shutil.which("node")
    if not node:
        raise RenderError("node is not on PATH")
    return node


def _hyperframes(root: Path) -> list[str]:
    cli = root / "node_modules" / "hyperframes" / "bin" / "hyperframes.mjs"
    if not cli.exists():
        raise RenderError("HyperFrames is not installed: run `npm ci` and `npm run browser` in the repo")
    return [_node(), str(cli)]


def snapshot(root: Path, comp: Path, times: list[float], out: Path, batch: int = 60) -> list[Path]:
    """Render the frames at `times` into `out` with HyperFrames, in batches; returns the PNGs
    in the order of `times`."""
    out.mkdir(parents=True, exist_ok=True)
    frames: list[Path] = []
    for i in range(0, len(times), batch):
        part = times[i : i + batch]
        before = set(out.glob("*.png"))
        p = subprocess.run(
            [*_hyperframes(root), "snapshot", str(comp), "--at", ",".join(f"{t:.3f}" for t in part), "--no-end", "--keep", "--output", str(out)]
            + ["--no-browser-gpu", "--json"],
            cwd=root,
            capture_output=True,
            encoding="utf-8",
            errors="replace",
            timeout=300 + 20 * len(part),
        )
        if p.returncode:
            raise RenderError("hyperframes snapshot failed: " + (p.stderr or p.stdout)[-800:])
        new = sorted(set(out.glob("*.png")) - before, key=_shot_time)
        if len(new) != len(part):
            raise RenderError(f"hyperframes saved {len(new)} snapshots for {len(part)} times")
        frames += new
    return frames


def _shot_time(f: Path) -> float:
    """HyperFrames names a snapshot after its time: at-6s.png, at-12.5s.png."""
    m = re.fullmatch(r"at-([0-9.]+)s", f.stem)
    return float(m.group(1)) if m else float("inf")


def preview(root: Path, spec: EpisodeSpec, count: int = 12) -> Path:
    """Snapshot `count` evenly spread frames (and just after each cue) into a contact sheet."""
    comp = build_dir(root, spec.slug) / "composition"
    out = build_dir(root, spec.slug) / "preview"
    if out.exists():
        shutil.rmtree(out)
    times = sorted(
        {round(min(spec.duration - 0.2, max(0.4, t + 0.6)), 2) for t in spec.cues.values()}
        | {round(spec.duration * (i + 0.5) / count, 2) for i in range(count)}
    )
    frames = snapshot(root, comp, times, out)
    sheet = contact_sheet([Image.open(f) for f in frames], [f"{t:.1f}s" for t in times])
    sheet.save(out / "contact_sheet.jpg", quality=88)
    return out / "contact_sheet.jpg"


def render(root: Path, spec: EpisodeSpec, workers: int = 4, crf: int = 18) -> Path:
    """The finished MP4, with its bitrate capped so the file stays under MAX_FILE_BYTES, and
    the master mix as its sound."""
    comp = build_dir(root, spec.slug) / "composition"
    out = build_dir(root, spec.slug) / "output" / f"{spec.slug}.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    kbps = max(1600, min(6200, int(MAX_FILE_BYTES * 0.86 * 8 / max(1.0, spec.duration) / 1000 - AUDIO_KBPS)))
    cmd = [
        *_hyperframes(root),
        "render",
        str(comp),
        "-o",
        str(out),
        "--fps",
        str(spec.fps),
        "--quality",
        "high",
        "--crf",
        str(crf),
        "--max-bitrate",
        f"{kbps}k",
        "--buffer-size",
        f"{kbps * 2}k",
        "--workers",
        str(workers),
        "--no-browser-gpu",
        "--quiet",
        "--json",
    ]
    p = subprocess.run(cmd, cwd=root, capture_output=True, encoding="utf-8", errors="replace", timeout=3600)
    if p.returncode or not out.exists():
        raise RenderError("hyperframes render failed: " + (p.stderr or p.stdout)[-800:])
    deliver_master(out, comp / "audio" / "master_mix.wav")
    return out


def chrome_path(root: Path) -> str:
    """The headless Chrome HyperFrames uses, on any platform (STUDIO_CHROME overrides)."""
    if os.environ.get("STUDIO_CHROME"):
        return os.environ["STUDIO_CHROME"]
    p = subprocess.run([*_hyperframes(root), "browser", "path"], cwd=root, capture_output=True, encoding="utf-8", errors="replace", timeout=120)
    lines = [ln.strip() for ln in (p.stdout or "").splitlines() if ln.strip()]
    path = lines[-1] if lines else ""
    if p.returncode or not path or not Path(path).exists():
        raise RenderError("headless Chrome not found: run `npm run browser` in the repository")
    return path


def probe(root: Path, comp: Path, times: list[float] | None = None, every: float = 0.0, shots_dir: Path | None = None, extra: list[str] | None = None) -> dict:
    """Render frames in headless Chrome and return what the film registered at each one
    (subjects, joints, texts, scale, ground, contacts, sky, camera; see probe.mjs)."""
    out = comp.parent / "probe.json"
    cmd = [_node(), str(PROBE), str(comp), "--out", str(out)]
    cmd += ["--every", f"{every}"] if every else ["--times", ",".join(f"{t:.4f}" for t in (times or []))]
    if shots_dir:
        cmd += ["--shots", str(shots_dir)]
    cmd += extra or []
    env = {**os.environ, "STUDIO_CHROME": chrome_path(root)}
    p = subprocess.run(cmd, cwd=root, capture_output=True, encoding="utf-8", errors="replace", timeout=3600, env=env)
    if p.returncode not in (0, 2) or not out.exists():
        raise RenderError("probe failed: " + (p.stderr or p.stdout)[-800:])
    data = json.loads(out.read_text(encoding="utf-8"))
    if data.get("errors"):
        raise RenderError("the scene threw errors in the browser: " + " | ".join(data["errors"][:4]))
    return data
