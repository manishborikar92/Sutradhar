"""Melodic lines in a raag, composed for a mood, so a score asks for "the bansuri, longing, from
here to there" and gets a line that breathes, rises and falls, and lands on a resting note.

A line is a list of (step, beats): `step` counts the raag's notes upward from Sa (0 is Sa, the
raag's length is the upper Sa; negatives go below), None is a breath. The score turns steps into
pitches with its own raag and tonic, so one mood serves any raag.

Each mood sets the register the line lives in, how far it moves at a time, how long its notes
hold, how long it breathes between phrases and the shape of each phrase:
  rise  climbs through the phrase (hope, a god's arrival);
  fall  sinks through it (sorrow, loss);
  arch  climbs and comes home (tenderness, joy);
  hover circles a note (tension, stillness, prayer).
Phrases end on a resting note (Sa or Pa, or the raag's other stable notes) and on a long hold,
so a line never stops mid-thought when its time runs out.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Mood:
    low: int  # the lowest step the line goes to
    high: int  # the highest
    steps: tuple[int, ...]  # the moves it makes between notes
    lengths: tuple[float, ...]  # the note lengths it picks from, in beats
    breath: float  # the rest between phrases, in beats
    shape: str  # rise, fall, arch or hover
    notes: tuple[int, int] = (3, 6)  # notes in a phrase, fewest and most
    ornament: float = 0.3  # how often a note is approached by a glide from its neighbour
    lead: str = "bansuri"  # the instrument the mood is heard on unless the film asks for another


MOODS: dict[str, Mood] = {
    "still": Mood(3, 7, (-1, 0, 1), (4, 6, 8), 2.0, "hover", (2, 3), 0.5),
    "calm": Mood(3, 8, (-1, 1), (2, 3, 4), 1.0, "arch", (3, 4), 0.4),
    "tender": Mood(2, 8, (-2, -1, 1, 2), (1, 1, 2, 3), 1.0, "arch", (4, 6), 0.4),
    "sorrow": Mood(-1, 5, (-2, -1, -1, 1), (2, 3, 4), 1.5, "fall", (3, 5), 0.6, "ravanhatta"),
    "tension": Mood(-2, 3, (-1, 0, 1), (1, 1, 2), 1.0, "hover", (4, 6), 0.2, "ravanhatta"),
    "hope": Mood(2, 9, (-1, 1, 1, 2), (1, 2, 2, 3), 1.0, "rise", (4, 6), 0.4),
    "wonder": Mood(4, 11, (-2, -1, 1, 2), (1, 2, 2, 4), 1.0, "arch", (3, 5), 0.2, "santoor"),
    "divine": Mood(5, 11, (-1, 1, 2), (2, 3, 4, 6), 1.0, "rise", (3, 5), 0.5),
    "joy": Mood(4, 10, (-2, -1, 1, 2), (1, 1, 1, 2), 0.5, "arch", (5, 7), 0.3, "veena"),
    "prayer": Mood(0, 5, (-1, 0, 1), (3, 4, 6), 1.5, "hover", (2, 4), 0.6),
}


def _rests(n: int) -> list[int]:
    """The stable steps of a raag of n notes, across three octaves: Sa, and Pa where it has one."""
    pa = 3 if n == 5 else 4 if n == 7 else n // 2
    return [k + n * o for o in (-1, 0, 1, 2) for k in (0, pa)]


def line(beats: float, mood: str | Mood, seed: int = 0, n: int = 5, start: int | None = None) -> list[tuple[int | None, float]]:
    """A line of `beats` beats in a mood, for a raag of n notes, starting near `start`."""
    m = MOODS[mood] if isinstance(mood, str) else mood
    rng = np.random.default_rng(seed)
    rests = [r for r in _rests(n) if m.low <= r <= m.high] or [m.low]
    cur = start if start is not None else int(rng.choice(rests))
    out: list[tuple[int | None, float]] = []
    left = beats
    while left > 1.0:
        k = int(rng.integers(m.notes[0], m.notes[1] + 1))
        phrase: list[tuple[int, float]] = []
        for i in range(k):
            u = i / max(1, k - 1)
            step = int(rng.choice(m.steps))
            # the shape pulls the line: up through a rise, down through a fall, up then home for an arch
            pull = {"rise": 1, "fall": -1, "arch": 1 if u < 0.5 else -1, "hover": 0}[m.shape]
            if pull and rng.random() < 0.55:
                step = pull * max(1, abs(step))
            cur = int(np.clip(cur + step, m.low, m.high))
            phrase.append((cur, float(rng.choice(m.lengths))))
        # land on the nearest resting note, held
        end = min(rests, key=lambda r: (abs(r - cur), r))
        phrase.append((end, float(max(m.lengths)) + 1.0))
        cur = end
        need = sum(b for _, b in phrase)
        if need > left:
            # out of time: keep what fits and still land, on a held resting note
            kept: list[tuple[int, float]] = []
            room = left - 1.0
            for s, b in phrase[:-1]:
                if b > room - 1.0:
                    break
                kept.append((s, b))
                room -= b
            kept.append((end, max(1.0, room + 1.0)))
            phrase = kept
        out += phrase
        left -= sum(b for _, b in phrase)
        if left > m.breath + 1.0:
            out.append((None, m.breath))
            left -= m.breath
    return out


def ornaments(notes: list[tuple[int | None, float]], mood: str | Mood, seed: int = 0) -> list[bool]:
    """For each note, whether it is approached by a glide (meend) from the note before."""
    m = MOODS[mood] if isinstance(mood, str) else mood
    rng = np.random.default_rng(seed + 7)
    return [s is not None and rng.random() < m.ornament for s, _ in notes]
