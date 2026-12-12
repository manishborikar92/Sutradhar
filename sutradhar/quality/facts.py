"""Answers to the check language's predicates.

`TableFacts` reads them from a table of time intervals: the made-up test scenes use it, and so
does anything that has already measured a film and saved the answers. The engine's own answers,
from a rendered film, come from the scene query layer (`ProbeFacts`, sutradhar/quality/probe.py).
"""

from __future__ import annotations

from pathlib import Path

from ..documents import read_yaml
from .checks import Call, parse


def _canon(key: str) -> str:
    """'sees( a ,b)' -> 'sees(a, b)'."""
    from .checks import calls

    cs = calls(parse(key))
    if len(cs) != 1:
        raise ValueError(f"fact key {key!r} must be one predicate call")
    return cs[0].key()


class TableFacts:
    """Facts as intervals: {"sees(a, b)": [[t0, t1, value], ...]}. A frame inside no interval
    has no answer, which a check reports as not measured."""

    def __init__(self, values: dict[str, list], step: float = 0.1, default: dict[str, object] | None = None):
        self.step = step
        self.values = {_canon(k): [tuple(iv) for iv in v] for k, v in values.items()}
        self.default = default or {}

    @classmethod
    def load(cls, path: Path) -> TableFacts:
        d = read_yaml(path.read_text(encoding="utf-8")) or {}
        return cls(d.get("values", {}), d.get("step", 0.1), d.get("default"))

    def value(self, call: Call, t: float):
        rows = self.values.get(call.key(), [])
        for t0, t1, v in rows:  # half-open, so where two intervals meet the later one answers
            if t0 - 1e-9 <= t < t1 - 1e-9:
                return v
        for _t0, t1, v in rows:
            if abs(t - t1) <= 1e-9:
                return v
        return self.default.get(call.pred)

    def times(self, t0: float, t1: float) -> list[float]:
        n = max(1, int(round((t1 - t0) / self.step)))
        return [round(t0 + i * self.step, 6) for i in range(n)] + [t1 - 1e-6]
