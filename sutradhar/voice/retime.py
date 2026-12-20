"""Set the narration's pace after it is recorded, without voicing it again.

`python -m sutradhar voice retime <slug> --tempo 1.08 --gap 0.4` does two things:

1. Every take is time-stretched from its recorded original (Rubber Band through FFmpeg, pitch and
   formants kept) to the tempo, and written beside it as a FLAC. The manifest points at the
   stretched file and keeps the original's name, so the step can be redone or undone (tempo 1)
   from the paid audio at any time, and the original is never re-encoded twice.
2. The timeline is laid out again: each line starts `gap` s after the previous line ends (never
   later than it started before), and every time in 05_timeline.yaml (sections, cues, events,
   texts, pauses, key actions) moves with the words it was placed against, through one
   piecewise-linear map of old time to new time. The episode's duration follows.

The pace comes from the reference films: their narration flows on with short breaths between
phrases. Use it to close up a slow read, not to squeeze a long story into a short film.
"""

from __future__ import annotations

import subprocess
from dataclasses import dataclass
from pathlib import Path

import yaml

from ..paths import episode_dir
from . import VoiceError
from .takes import TakeInfo, decode, file_sha256, load_manifest, measure, save_manifest, voice_dir

TIME_KEYS = {"t", "t0", "t1", "start", "end", "at"}


@dataclass
class Placement:
    line: str
    s: float  # where the words start, film time
    e: float  # where the words end, film time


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


def _map(knots: list[tuple[float, float]]):
    knots = sorted(knots)

    def f(x: float) -> float:
        if x <= knots[0][0]:
            return x - knots[0][0] + knots[0][1]
        for (a, fa), (b, fb) in zip(knots, knots[1:], strict=False):
            if x <= b:
                return fa + (fb - fa) * (x - a) / max(1e-9, b - a)
        a, fa = knots[-1]
        return fa + (x - a)

    return f


def _walk(node, f):
    if isinstance(node, dict):
        return {k: (round(float(f(float(v))), 2) if k in TIME_KEYS and isinstance(v, (int, float)) else _walk(v, f)) for k, v in node.items()}
    if isinstance(node, list):
        if len(node) == 2 and all(isinstance(v, (int, float)) for v in node):
            return [round(float(f(float(v))), 2) for v in node]
        return [_walk(v, f) for v in node]
    return node


def relay(tl: dict, old: dict[str, TakeInfo], new: dict[str, TakeInfo], gap: float):
    """The timeline laid out again for the new takes: (timeline, new end time, old-to-new time map)."""
    texts = [x for x in tl.get("texts", []) if x["id"] in old]
    texts.sort(key=lambda x: x["t0"])
    knots: list[tuple[float, float]] = [(0.0, 0.0)]
    prev_old_end = prev_new_end = None
    for x in texts:
        o, n = old[x["id"]], new[x["id"]]
        s = float(x["t0"])
        e = s - o.lead + (o.words[-1][2] if o.words else o.duration - o.tail)
        if prev_old_end is None:
            s2 = s
        else:
            was = s - prev_old_end
            # a rest where the scene changes (a section starts in it) stays a little longer
            turn = any(prev_old_end - 0.6 <= float(sec.get("t", -1)) <= s + 0.3 for sec in tl.get("sections", []))
            s2 = prev_new_end + min(was, gap * (1.75 if turn else 1.0))
        e2 = s2 - n.lead + (n.words[-1][2] if n.words else n.duration - n.tail)
        knots += [(s, s2), (e, e2)]
        prev_old_end, prev_new_end = e, e2
    f = _map(knots)
    cues = tl.get("cues", {})
    end_old = float(cues.get("end", knots[-1][0]))
    # the tail after the last word (the curtain) keeps its length
    end_new = round(float(prev_new_end + (end_old - prev_old_end)), 2) if prev_old_end is not None else end_old
    out = _walk(tl, f)
    if "cues" in out:
        out["cues"] = {k: (round(float(f(float(v))), 2) if isinstance(v, (int, float)) else v) for k, v in tl["cues"].items()}
        out["cues"]["end"] = end_new
    return out, end_new, f


BEAT_KEYS = ("t", "t0", "t1", "turn_at", "start", "end")


def remap_text(path: Path, f, end: float) -> None:
    """Move every time in a hand-written YAML file (the beat sheet) through `f`, in place, keeping
    its comments and layout. A time at or past the old end becomes the new end."""
    if not path.exists():
        return
    import re

    pat = re.compile(r"(\b(?:" + "|".join(BEAT_KEYS) + r")\s*:\s*)(-?\d+(?:\.\d+)?)")
    path.write_text(pat.sub(lambda m: m.group(1) + f"{min(end, round(float(f(float(m.group(2)))), 2))}", path.read_text(encoding="utf-8")), encoding="utf-8")


def _set_duration(path: Path, value: float) -> None:
    if not path.exists():
        return
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    for i, ln in enumerate(lines):
        if ln.startswith("duration:"):
            rest = ln.split("#", 1)
            comment = ("  #" + rest[1]) if len(rest) > 1 else "\n"
            lines[i] = f"duration: {value}{comment if comment.endswith(chr(10)) else comment + chr(10)}"
    path.write_text("".join(lines), encoding="utf-8")


def retime(root: Path, slug: str, tempo: float, gap: float) -> dict:
    if not 0.8 <= tempo <= 1.25:
        raise ValueError("tempo must be between 0.8 and 1.25: past that a voice stops sounding like itself")
    edir = episode_dir(root, slug)
    old = load_manifest(root, slug)
    if not old:
        raise VoiceError(f"{slug}: no takes to retime")
    new = {k: retake(root, slug, t, tempo) for k, t in old.items()}
    tl_path = edir / "05_timeline.yaml"
    raw = yaml.safe_load(tl_path.read_text(encoding="utf-8"))
    out, end, f = relay(raw, old, new, gap)
    head = "".join(ln for ln in tl_path.read_text(encoding="utf-8").splitlines(keepends=True) if ln.startswith("#"))
    body = yaml.safe_dump(out, allow_unicode=True, sort_keys=False, width=120)
    tl_path.write_text(head + body, encoding="utf-8")
    save_manifest(root, slug, new)
    for name in ("episode.yaml", "00_brief.yaml"):
        _set_duration(edir / name, end)
    remap_text(edir / "01_story" / "beats.yaml", f, end)
    speech = sum(t.speech for t in new.values())
    return {"tempo": tempo, "gap": gap, "duration": end, "speech_s": round(speech, 2), "lines": len(new)}
