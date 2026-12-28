"""Lay the takes on the film's timeline: each spoken line starts speaking at its timeline
text's t0, which timing.py worked out from the takes. `audio/layered.py` mixes the takes by
this placement, and the captions and the film's plates are timed to its word times.
"""

from __future__ import annotations

from dataclasses import dataclass

from ..documents import Script, Timeline
from ..gates.common import GateResult
from .takes import SPOKEN, TakeInfo


@dataclass
class Placed:
    take: TakeInfo
    start: float  # film time the take's file starts
    speak: float  # film time the first word sounds (= the timeline text's t0)
    end: float  # film time the last word ends
    caption: tuple[float, float]


def place(script: Script, tl: Timeline, takes: dict[str, TakeInfo]) -> tuple[list[Placed], list[str]]:
    texts = {x.id: x for x in tl.texts}
    placed, missing = [], []
    for ln in script.lines:
        if ln.kind not in SPOKEN:
            continue
        t, x = takes.get(ln.id), texts.get(ln.id)
        if t is None:
            missing.append(f"{ln.id}: no take")
            continue
        if x is None:
            missing.append(f"{ln.id}: no timeline text with this id (03_timeline.yaml texts)")
            continue
        placed.append(Placed(t, x.t0 - t.lead, x.t0, x.t0 + t.speech, (x.t0, x.t1)))
    placed.sort(key=lambda p: p.speak)
    return placed, missing


def gate_voice_fit(script: Script, tl: Timeline, takes: dict[str, TakeInfo], duration: float) -> GateResult:
    """Every spoken line has a take and a place in the film (timing.py lays them end to end)."""
    g = GateResult("voice")
    placed, missing = place(script, tl, takes)
    g.add("every_line_has_take_and_slot", not missing, "; ".join(missing))
    late = [f"{p.take.id} ends {p.end:.2f} s" for p in placed if p.end > duration + 1e-6]
    g.add("speech_inside_film", not late, f"film is {duration:.1f} s: {late}")
    early = [p.take.id for p in placed if p.start < 0]
    g.add("speech_after_start", not early, f"lines starting before 0 s: {early}")
    return g


def spoken_words(words):
    """A direction can span several alignment tokens, e.g. [like a young boy]."""
    inside = False
    for word, start, end in words:
        if inside or word.startswith("["):
            inside = "]" not in word
            continue
        yield word, start, end


def film_words(script: Script, tl: Timeline, takes: dict[str, TakeInfo]) -> dict[str, list[list]]:
    """{line id: [[word, start, end], ...]} in film time, for the captions and the plates."""
    placed, _ = place(script, tl, takes)
    aligned = {}
    for p in placed:
        if p.take.words:
            aligned[p.take.id] = words_of(p.take, p.speak)
    return aligned


def words_of(take: TakeInfo, speak: float) -> list[list]:
    """[[word, start, end], ...] in film time, for a take whose first word sounds at `speak`."""
    start = speak - take.lead
    return [[w, round(start + a, 3), round(start + b, 3)] for w, a, b in spoken_words(take.words)]
