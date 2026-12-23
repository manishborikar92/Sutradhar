"""Is this film unlike the ones just before it? A channel whose films open, end, look and are
coloured alike feels like one film. The comparison is advice: a film may repeat something on
purpose, and says why."""

from __future__ import annotations

from difflib import SequenceMatcher

from .common import GateResult

SAME_LINE = 0.85  # two lines this alike (0..1) are heard as the same line
NEAR_COLOUR = 32.0  # RGB distance under which two colours read as one
SAME_PALETTE = 0.75  # this share of a film's colours found in another film's is its palette


def _same_line(a: str, b: str) -> bool:
    return bool(a and b) and SequenceMatcher(None, " ".join(a.split()), " ".join(b.split())).ratio() >= SAME_LINE


def _rgb(c: str) -> tuple[int, ...]:
    return tuple(int(c.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))


def _same_palette(a: list[str], b: list[str]) -> bool:
    if not a or not b:
        return False
    near = [min(sum((x - y) ** 2 for x, y in zip(_rgb(c), _rgb(d), strict=True)) ** 0.5 for d in b) <= NEAR_COLOUR for c in a]
    return sum(near) / len(near) >= SAME_PALETTE


def gate_fresh(look: dict, recent: list[dict]) -> GateResult:
    """look and each of `recent`: slug, opening and closing line, the set the film opens in, palette."""
    again = []
    for r in recent:
        again += [f"the {part} line of {r['slug']}" for part in ("opening", "closing") if _same_line(look[part], r[part])]
        if look["place"] and look["place"] == r["place"]:
            again.append(f"the opening place of {r['slug']} ({r['place']})")
        if _same_palette(look["palette"], r["palette"]):
            again.append(f"the palette of {r['slug']}")
    g = GateResult("fresh")
    g.add("unlike_recent_films", not again, f"it repeats {'; '.join(again[:6])}")
    return g
