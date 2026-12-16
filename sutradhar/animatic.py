"""The animatic: the film as held frames over its finished sound, to judge the story, the pacing,
the framing and the voices before the full animation is rendered.

A frame every `step` seconds (and one at the start of every shot) is drawn by the real scene,
then each is held until the next one, over the mastered mix with the narration. It is small
(540 x 960) and quick to make, and it is what the director looks at before `make`.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
from itertools import pairwise
from pathlib import Path

from PIL import Image

from .composition import mount
from .documents import load_doc
from .episode import EpisodeSpec
from .ledger import now
from .paths import build_dir, episode_dir
from .qa import contact_sheet
from .render import RenderError, snapshot

STEP = 0.5  # seconds between frames: enough to see every action land, quick to draw
SIZE = (540, 960)
_SKIP = {"state.json", ".run.lock", "03_art", "__pycache__", "07_release.yaml", "metadata.md", "metadata.json"}


def animatic_dir(root: Path, slug: str) -> Path:
    return build_dir(root, slug) / "animatic"


def scene_inputs(root: Path, slug: str) -> str:
    """Digest of the scene, sound and timeline inputs the animatic renders from."""
    from .run.state import hash_inputs

    edir = episode_dir(root, slug)
    ep = sorted(p for p in edir.iterdir() if p.name not in _SKIP and not p.name.startswith(".state.")) if edir.exists() else []
    return hash_inputs(ep + [root / "engine", root / "config.yaml", *sorted((root / "sutradhar").rglob("*.py"))])


def _read_json(path: Path) -> dict | None:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def animatic_built(root: Path, slug: str) -> bool:
    """Is build/<slug>/animatic/animatic.mp4 up to date for the current scene and sound?"""
    out = animatic_dir(root, slug)
    meta = _read_json(out / "meta.json")
    return bool(meta and (out / "animatic.mp4").exists() and meta.get("inputs") == scene_inputs(root, slug))


def animatic_approved(root: Path, slug: str) -> bool:
    """Has the current built animatic been explicitly approved with `--approve`?"""
    if not animatic_built(root, slug):
        return False
    out = animatic_dir(root, slug)
    meta = _read_json(out / "meta.json") or {}
    app = _read_json(out / "approved.json")
    return bool(
        app
        and app.get("approved") is True
        and app.get("inputs") == scene_inputs(root, slug)
        and (not meta.get("sha256") or app.get("sha256") == meta.get("sha256"))
    )


def approve_animatic(root: Path, slug: str) -> dict:
    """Record explicit director approval of the current animatic (`--approve`)."""
    out = animatic_dir(root, slug)
    mp4, meta = out / "animatic.mp4", _read_json(out / "meta.json")
    if not mp4.exists() or not meta:
        raise RenderError(f"no animatic built yet: run `python -m sutradhar animatic {slug}` first")
    cur = scene_inputs(root, slug)
    if meta.get("inputs") != cur:
        raise RenderError(f"scene or sound changed since animatic was built: re-run `python -m sutradhar animatic {slug}` first")
    rec = {
        "slug": slug,
        "approved": True,
        "inputs": cur,
        "sha256": hashlib.sha256(mp4.read_bytes()).hexdigest(),
        "approved_at": now(),
    }
    (out / "approved.json").write_text(json.dumps(rec, indent=2) + "\n", encoding="utf-8")
    return rec


def frame_times(duration: float, shot_starts: list[float], step: float = STEP) -> list[float]:
    """A frame at every `step` and just inside every shot, in order, none past the end."""
    ts = {round(i * step, 3) for i in range(int(duration / step) + 1)}
    boundaries = sorted({0, duration, *(t for t in shot_starts if 0 < t < duration)})
    ts.update(round(start + min(0.1, (end - start) / 2), 3) for start, end in pairwise(boundaries) if start)
    return sorted(t for t in ts if t < duration)


def concat_list(frames: list[Path], times: list[float], duration: float) -> str:
    """An ffmpeg concat script holding each frame until the next one, the last until the end."""
    lines = []
    for i, (f, t) in enumerate(zip(frames, times, strict=True)):
        hold = (times[i + 1] if i + 1 < len(times) else duration) - t
        lines += [f"file '{f.resolve().as_posix()}'", f"duration {hold:.4f}"]
    lines.append(f"file '{frames[-1].resolve().as_posix()}'")  # the concat demuxer drops the last duration otherwise
    return "\n".join(lines) + "\n"


def animatic(root: Path, spec: EpisodeSpec, step: float = STEP) -> dict:
    bd = build_dir(root, spec.slug)
    mix = bd / "audio" / "master_mix.wav"
    if not mix.exists():
        raise RenderError(f"no mastered sound yet: run `python -m sutradhar score {spec.slug}` first")
    shots = load_doc(episode_dir(root, spec.slug), "shots").shots
    times = frame_times(spec.duration, [s.start for s in shots], step)
    out = bd / "animatic"
    if out.exists():
        shutil.rmtree(out)
    comp = mount(root, spec, audio=False)
    frames = snapshot(root, comp, times, out / "frames")
    (out / "frames.txt").write_text(concat_list(frames, times, spec.duration), encoding="utf-8")
    video = out / "animatic.mp4"
    w, h = SIZE
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(out / "frames.txt"), "-i", str(mix)]
    cmd += ["-vf", f"scale={w}:{h},fps=24,format=yuv420p", "-c:v", "libx264", "-crf", "24", "-c:a", "aac", "-b:a", "160k"]
    cmd += ["-t", f"{spec.duration:.3f}", "-movflags", "+faststart", str(video)]
    p = subprocess.run(cmd, capture_output=True, encoding="utf-8", errors="replace", timeout=900)
    if p.returncode or not video.exists():
        raise RenderError("ffmpeg could not assemble the animatic: " + p.stderr[-800:])
    # a contact sheet of about 30 frames, one every few seconds, for a glance at the whole film
    every = max(1, len(frames) // 30)
    pick = list(range(0, len(frames), every))
    sheet = contact_sheet([Image.open(frames[i]) for i in pick], [f"{times[i]:.1f}s" for i in pick], cols=6, w=180)
    sheet.save(out / "contact_sheet.jpg", quality=86)
    cur = scene_inputs(root, spec.slug)
    sha = hashlib.sha256(video.read_bytes()).hexdigest()
    (out / "meta.json").write_text(
        json.dumps({"slug": spec.slug, "inputs": cur, "sha256": sha, "frames": len(frames), "step": step}, indent=2) + "\n",
        encoding="utf-8",
    )
    return {"animatic": str(video), "contact_sheet": str(out / "contact_sheet.jpg"), "frames": len(frames), "step": step, "inputs": cur}
