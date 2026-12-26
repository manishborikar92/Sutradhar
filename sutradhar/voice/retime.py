"""Set the narration's pace after it is recorded, without voicing it again.

`python -m sutradhar voice retime <slug> --tempo 1.08`: every take is time-stretched from its recorded
original (Rubber Band through FFmpeg, pitch and formants kept) and written beside it as a FLAC. The
manifest points at the stretched file and keeps the original's name, so the step can be redone or
undone (tempo 1) from the paid audio at any time, and the original is never re-encoded twice.

Every time in the film is worked out from the takes (timing.py), so the picture, the captions and the
sound move with them. The silences are the writer's: `breath` and `hold` in 01_story/story.yaml. Use a
quicker tempo to close up a slow read, not to squeeze a long story into a short film.
"""

from __future__ import annotations

import subprocess
from pathlib import Path

from ..paths import episode_dir
from ..timing import length
from . import VoiceError
from .takes import TakeInfo, decode, file_sha256, load_manifest, measure, save_manifest, voice_dir


def stretch(src: Path, dst: Path, tempo: float) -> None:
    """Write `src` played at `tempo` (1.1 = 10% quicker) to `dst` as FLAC, pitch kept."""
    af = f"rubberband=tempo={tempo:.4f}:pitchq=quality:formant=preserved:window=standard:transients=mixed"
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-y", "-i", str(src), "-af", af, "-c:a", "flac", str(dst)], capture_output=True)
    if p.returncode != 0:
        raise VoiceError(f"cannot stretch {src.name}: " + p.stderr.decode("utf-8", "replace")[-300:])


def original_words(t: TakeInfo) -> list[list]:
    k = t.tempo or 1.0
    return [[w, round(a * k, 3), round(b * k, 3)] for w, a, b in t.words]


def retake(root: Path, slug: str, t: TakeInfo, tempo: float) -> TakeInfo:
    """The take at `tempo`, made from its recorded original."""
    vdir = voice_dir(root, slug)
    orig = t.derived_from or t.file
    words = original_words(t)
    if abs(tempo - 1.0) < 1e-6:
        out, new_words = vdir / orig, words
    else:
        out = vdir / f"{Path(orig).stem}-x{tempo:.3f}.flac"
        stretch(vdir / orig, out, tempo)
        new_words = [[w, round(a / tempo, 3), round(b / tempo, 3)] for w, a, b in words]
    m = measure(decode(out))
    speech = max(1e-3, m["duration"] - m["lead"] - m["tail"])
    rate = round(t.rate * (t.speech / speech), 2) if t.speech else t.rate
    keep = vars(t) | m
    keep.update(
        file=out.name,
        words=new_words,
        rate=rate,
        sha256=file_sha256(out),
        tempo=round(tempo, 4) if out.name != orig else 1.0,
        derived_from=orig if out.name != orig else "",
    )
    return TakeInfo(**keep)


def retime(root: Path, slug: str, tempo: float) -> dict:
    if not 0.8 <= tempo <= 1.25:
        raise ValueError("tempo must be between 0.8 and 1.25: past that a voice stops sounding like itself")
    old = load_manifest(root, slug)
    if not old:
        raise VoiceError(f"{slug}: no takes to retime")
    new = {k: retake(root, slug, t, tempo) for k, t in old.items()}
    save_manifest(root, slug, new)
    return {"tempo": tempo, "duration": length(episode_dir(root, slug)), "speech_s": round(sum(t.speech for t in new.values()), 2), "lines": len(new)}
