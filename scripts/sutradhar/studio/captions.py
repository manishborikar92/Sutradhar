"""Captions from the timeline: an .srt for upload and a JSON list the scene can draw.

Every caption and subtitle text in 05_timeline.yaml becomes one cue. Reading time is
already enforced by the timeline gate; this only formats.
"""

from __future__ import annotations

import json
from pathlib import Path

from .production import Timeline

KINDS = ("caption", "subtitle", "title")


def _ts(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def cues(tl: Timeline, kinds=KINDS) -> list[dict]:
    return [{"id": x.id, "t0": x.t0, "t1": x.t1, "text": x.text, "kind": x.kind} for x in sorted(tl.texts, key=lambda x: x.t0) if x.kind in kinds]


def srt(tl: Timeline, kinds=("caption", "subtitle")) -> str:
    out = []
    for i, c in enumerate(cues(tl, kinds), 1):
        out.append(f"{i}\n{_ts(c['t0'])} --> {_ts(c['t1'])}\n{c['text']}\n")
    return "\n".join(out)


def write(tl: Timeline, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "captions.srt").write_text(srt(tl), encoding="utf-8")
    (out_dir / "captions.json").write_text(json.dumps(cues(tl), ensure_ascii=False, indent=1), encoding="utf-8")
    return {"srt": str(out_dir / "captions.srt"), "count": len(cues(tl))}
