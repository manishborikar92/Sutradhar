"""Captions from the timeline: an .srt for upload and a JSON list the scene can draw.

Every caption and subtitle text in 05_timeline.yaml becomes one cue. A spoken line that is
too long to read in one glance is shown as short phrases, each up while its words are
heard (timed by the voice take's word times when there are some). Reading time is already
enforced by the timeline gate; this only formats.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from .documents import Timeline
from .gates.preproduction import aksharas

KINDS = ("caption", "subtitle", "title")
PHRASE_AKSHARAS = 16  # one phrase reads in a glance on a phone: one line of the cartouche at full size


def split_phrases(text: str, limit: int = PHRASE_AKSHARAS) -> list[str]:
    """Split a line at its punctuation, then long pieces at word breaks, into phrases of at
    most `limit` aksharas, keeping the speaker's "Name:" on the first phrase."""
    if aksharas(text) <= limit:
        return [text]
    pieces = [p.strip() for p in re.split(r"(?<=[,।!?;])\s+", text) if p.strip()]
    out: list[str] = []
    for p in pieces:
        if aksharas(p) <= limit:
            out.append(p)
            continue
        words, cur = p.split(), ""
        for w in words:
            nxt = f"{cur} {w}".strip()
            if cur and aksharas(nxt) > limit:
                out.append(cur)
                cur = w
            else:
                cur = nxt
        if cur:
            out.append(cur)
    # pack neighbouring pieces into one phrase while it still reads in a glance, never
    # carrying a phrase across the end of a sentence
    packed: list[str] = []
    for p in out:
        prev = packed[-1] if packed else ""
        if prev and not prev.endswith(("।", "!", "?")) and aksharas(prev) + aksharas(p) <= limit:
            packed[-1] = f"{prev} {p}"
        else:
            packed.append(p)
    return packed


def phrases(x, words: list | None = None) -> list[list]:
    """[[text, t0, t1], ...] for one timeline text: back to back across [t0, t1], each phrase
    starting on its first word when the take's word times are known."""
    parts = split_phrases(x.text)
    if len(parts) == 1:
        return [[x.text, x.t0, x.t1]]
    spoken = [w for w in (words or []) if not str(w[0]).startswith("[")]
    counts = [len(p.split(":", 1)[-1].split()) if i == 0 else len(p.split()) for i, p in enumerate(parts)]
    total = sum(counts)
    starts, k = [], 0
    for c in counts:
        if spoken:
            j = min(len(spoken) - 1, round(k * len(spoken) / total))
            starts.append(max(x.t0, float(spoken[j][1]) - 0.08))
        else:
            starts.append(x.t0 + (x.t1 - x.t0) * k / total)
        k += c
    starts[0] = x.t0
    ends = starts[1:] + [x.t1]
    return [[p, round(a, 3), round(b, 3)] for p, a, b in zip(parts, starts, ends, strict=True) if b > a]


def _ts(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def cues(tl: Timeline, kinds=KINDS, words: dict | None = None) -> list[dict]:
    """One cue per timeline text; a long caption or subtitle carries its `phrases`."""
    words = words or {}
    out = []
    for x in sorted(tl.texts, key=lambda x: x.t0):
        if x.kind not in kinds:
            continue
        cue = {"id": x.id, "t0": x.t0, "t1": x.t1, "text": x.text, "kind": x.kind}
        if x.kind in ("caption", "subtitle"):
            ph = phrases(x, words.get(x.id))
            if len(ph) > 1:
                cue["phrases"] = ph
        out.append(cue)
    return out


def srt(tl: Timeline, kinds=("caption", "subtitle"), words: dict | None = None) -> str:
    out, i = [], 0
    for c in cues(tl, kinds, words):
        for text, a, b in c.get("phrases") or [[c["text"], c["t0"], c["t1"]]]:
            i += 1
            out.append(f"{i}\n{_ts(a)} --> {_ts(b)}\n{text}\n")
    return "\n".join(out)


def write(tl: Timeline, out_dir: Path, words: dict | None = None) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "captions.srt").write_text(srt(tl, words=words), encoding="utf-8")
    (out_dir / "captions.json").write_text(json.dumps(cues(tl, words=words), ensure_ascii=False, indent=1), encoding="utf-8")
    return {"srt": str(out_dir / "captions.srt"), "count": len(cues(tl))}
