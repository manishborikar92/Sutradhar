"""Can a film be made again from the repository alone?

`check` answers for one episode: every file the film is made from must be committed and
unchanged, every voice take must be on disk and be the very file that was approved, and the
fonts the film names must ship with the engine. Renders, sound files and review packs are
not kept in git: they are rebuilt from these sources by `python -m sutradhar make`.

`toolchain` lists the tools a render was made with; the ledger keeps it with an approved film.
`compare` measures a re-render against the original: frame by frame (SSIM, PSNR) and the
sound sample by sample. Renders are not bit-identical across machines (FFmpeg, Chrome and the
encoders differ), so the bar is "looks and sounds the same", not "same bytes".
"""

from __future__ import annotations

import json
import platform
import re
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from .episode import load_episode
from .paths import episode_dir

# what a film is made from besides its own folder: a change here changes every film
SHARED = ("engine", "sutradhar", "config.yaml", "package.json", "package-lock.json", "pyproject.toml", "constraints.txt")
# files in an episode folder that are rebuilt or belong to one run on one PC
LOCAL = ("state.json", ".run.lock", "03_art/", "__pycache__/")


@dataclass
class Report:
    slug: str
    problems: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)

    @property
    def passed(self) -> bool:
        return not self.problems


def _git(root: Path, *args: str) -> str:
    r = subprocess.run(["git", "-C", str(root), *args], capture_output=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args[:2])}: {r.stderr.strip()[-200:]}")
    return r.stdout


def _local(path: str, slug: str) -> bool:
    rel = path.removeprefix(f"episodes/{slug}/")
    return any(rel == p or rel.startswith(p) for p in LOCAL) or rel.startswith(".state.")


def check(root: Path, slug: str) -> Report:
    rep = Report(slug)
    edir = episode_dir(root, slug)
    if not edir.is_dir():
        rep.problems.append(f"episodes/{slug} does not exist")
        return rep
    try:
        _git(root, "rev-parse", "--git-dir")
    except (RuntimeError, FileNotFoundError):
        rep.problems.append("this folder is not a git repository, so nothing here is known to be committed")
        return rep
    ep = f"episodes/{slug}"
    untracked = [p for p in _git(root, "ls-files", "--others", "--exclude-standard", "--", ep, *SHARED).splitlines() if not _local(p, slug)]
    if untracked:
        rep.problems.append(f"not committed: {', '.join(untracked)}")
    changed = [ln[3:] for ln in _git(root, "status", "--porcelain", "--", ep, *SHARED).splitlines() if ln[:2].strip() and not ln.startswith("??")]
    changed = [p for p in changed if not _local(p, slug)]
    if changed:
        rep.problems.append(f"changed since the last commit: {', '.join(changed)}")
    ignored = [p for p in _git(root, "ls-files", "--others", "--ignored", "--exclude-standard", "--", ep).splitlines() if not _local(p, slug)]

    spec = load_episode(root, slug)
    if spec.audio.voice:
        rel = f"{ep}/{spec.audio.voice}"
        if rel in ignored or not (edir / spec.audio.voice).exists():
            rep.problems.append(f"episode.yaml audio.voice is {spec.audio.voice}, which is not in git: commit the take and use audio.voice_from")
    _check_takes(root, slug, rep)
    if spec.audio.voice_from:
        from .voice.takes import load_manifest

        if spec.audio.voice_from.take not in load_manifest(root, slug):
            rep.problems.append(f"audio.voice_from names take {spec.audio.voice_from.take!r}, which is not in voice/manifest.json")
    css = (root / "engine" / "fonts" / "fonts.css").read_text(encoding="utf-8") if (root / "engine" / "fonts" / "fonts.css").exists() else ""
    for font in spec.fonts:
        if f"'{font}'" not in css and f'"{font}"' not in css:
            rep.problems.append(f"font {font} is not in engine/fonts/fonts.css")
    last = _git(root, "log", "-1", "--format=%h %cs", "--", ep).strip()
    rep.notes.append(f"sources last committed in {last}" if last else "the episode has never been committed")
    rep.notes += _ledger_note(root, slug)
    return rep


def _check_takes(root: Path, slug: str, rep: Report) -> None:
    from .voice.takes import file_sha256, load_manifest, voice_dir

    takes = load_manifest(root, slug)
    if not takes:
        return
    vdir = voice_dir(root, slug)
    tracked = set(_git(root, "ls-files", "--", f"episodes/{slug}/voice").splitlines())
    for line, t in sorted(takes.items()):
        f = vdir / t.file
        rel = f"episodes/{slug}/voice/{t.file}"
        if not f.exists():
            rep.problems.append(f"voice take {t.file} is missing: `python -m sutradhar voice restore {slug}` fetches it from the ElevenLabs history")
        elif t.sha256 and file_sha256(f) != t.sha256:
            rep.problems.append(f"voice take {t.file} is not the approved file (checksum differs)")
        elif rel not in tracked:
            rep.problems.append(f"voice take {t.file} is not committed")
        if not (t.history_item_id or t.request_id):
            rep.notes.append(f"take {line} has no ElevenLabs history or request id: git is its only copy")
    rep.notes.append(f"{len(takes)} voice take(s) kept with checksums")


def _ledger_note(root: Path, slug: str) -> list[str]:
    try:
        from .ledger import Ledger

        v = Ledger.load(root).video(slug)
    except Exception:  # a tree with no ledger: nothing to say
        return []
    if v is None:
        return ["the ledger has no record of this film"]
    out = [f"ledger: {v.status}" + (f", approved film sha256 {v.sha256[:16]}…" if v.sha256 else "")]
    if v.made_with:
        out.append("made with " + ", ".join(f"{k} {val}" for k, val in v.made_with.items() if k != "commit"))
    return out


# ------------------------------------------------------------------ tools
def _version(cmd: list[str], pattern: str = r"(\d+\.\d+(?:\.\d+)?)") -> str:
    if not shutil.which(cmd[0]):
        return ""
    try:
        out = subprocess.run(cmd, capture_output=True, encoding="utf-8", errors="replace", timeout=20).stdout
    except (OSError, subprocess.TimeoutExpired):
        return ""
    m = re.search(pattern, out)
    return m.group(1) if m else ""


def toolchain(root: Path) -> dict:
    """The tools a render is made with, for the ledger: what to install to make it again."""
    import numpy
    import scipy

    out = {"python": platform.python_version(), "numpy": numpy.__version__, "scipy": scipy.__version__, "os": f"{platform.system()} {platform.machine()}"}
    out["node"] = _version(["node", "-v"])
    out["ffmpeg"] = _version(["ffmpeg", "-version"], r"ffmpeg version (\S+)")
    pkg = root / "node_modules" / "hyperframes" / "package.json"
    if pkg.exists():
        out["hyperframes"] = json.loads(pkg.read_text(encoding="utf-8")).get("version", "")
    try:
        out["commit"] = _git(root, "rev-parse", "--short", "HEAD").strip()
    except (RuntimeError, FileNotFoundError):
        pass
    return {k: v for k, v in out.items() if v}


# ------------------------------------------------------------------ comparing a re-render
def _ffmpeg_score(a: Path, b: Path, flt: str, pattern: str) -> float:
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", str(a), "-i", str(b), "-lavfi", f"[0:v][1:v]{flt}", "-f", "null", "-"]
    err = subprocess.run(cmd, capture_output=True, encoding="utf-8", errors="replace").stderr
    m = re.search(pattern, err)
    if not m:
        raise RuntimeError(f"ffmpeg {flt} gave no score: {err.strip()[-200:]}")
    return float("inf") if m.group(1) == "inf" else float(m.group(1))


def _ffmpeg_worst_ssim(a: Path, b: Path, log: Path) -> float:
    a, b = a.resolve(), b.resolve()  # ffmpeg runs in the log's folder
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-i", str(a), "-i", str(b), "-lavfi", f"[0:v][1:v]ssim=stats_file={log.name}", "-f", "null", "-"]
    subprocess.run(cmd, capture_output=True, cwd=log.parent)
    vals = [float(m.group(1)) for m in re.finditer(r"All:([\d.]+)", log.read_text())] if log.exists() else []
    return min(vals) if vals else 0.0


def _pcm(path: Path) -> np.ndarray:
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(path), "-vn", "-ac", "2", "-ar", "48000", "-f", "f32le", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def compare(a: Path, b: Path, *, min_ssim: float = 0.95, min_worst_ssim: float = 0.9, min_psnr: float = 38.0, max_audio_db: float = -40.0) -> dict:
    """How close a re-render is to the original. Passes when the frames are near-identical on
    average and in the worst frame, and the sound differs by less than `max_audio_db` of the
    original's level. The film grain is encoded afresh each time, which alone costs a few
    hundredths of SSIM; a changed drawing costs far more."""
    import tempfile

    for p in (a, b):
        if not p.exists():
            raise FileNotFoundError(f"no video at {p}")
    with tempfile.TemporaryDirectory() as td:
        worst = _ffmpeg_worst_ssim(a, b, Path(td) / "ssim.log")
    ssim = _ffmpeg_score(a, b, "ssim", r"SSIM .*All:([\d.]+)")
    psnr = _ffmpeg_score(a, b, "psnr", r"PSNR .*average:([\d.]+|inf)")
    x, y = _pcm(a), _pcm(b)
    n = min(len(x), len(y))
    rms = lambda v: float(np.sqrt(np.mean(np.square(v), dtype=np.float64)))
    diff_db = 20 * np.log10(max(rms(x[:n] - y[:n]), 1e-12) / max(rms(x[:n]), 1e-12))
    out = {
        "ssim": round(ssim, 5),
        "worst_frame_ssim": round(worst, 5),
        "psnr_db": psnr if psnr == float("inf") else round(psnr, 2),
        "audio_difference_db": round(float(diff_db), 1),
        "audio_length_s": [round(len(x) / 48000, 3), round(len(y) / 48000, 3)],
    }
    pic = ssim >= min_ssim and worst >= min_worst_ssim and psnr >= min_psnr
    out["same"] = bool(pic and diff_db <= max_audio_db and abs(len(x) - len(y)) <= 4800)
    return out
