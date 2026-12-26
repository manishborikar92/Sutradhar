"""Is this film unlike the ones just before it? A channel whose films open, turn, end and look alike
feels like one film. The comparison is advice: a film may repeat something on purpose, and says why.

The story is compared while it is still words (gates/telling.py uses `repeated_lines` and
`repeated_shape`), the picture once film.mjs is written (`gate_fresh`)."""

from __future__ import annotations

from difflib import SequenceMatcher

from .common import GateResult

SAME_LINE = 0.85  # two lines this alike (0..1) are heard as the same line
NEAR_COLOUR = 32.0  # RGB distance under which two colours read as one
SAME_PALETTE = 0.75  # this share of a film's colours found in another film's is its palette
WORN = 0.5  # a kind of turn or ending in more than this share of the recent films is a habit
FEWEST = 3  # fewer recent films than this show no habit


def _same_line(a: str, b: str) -> bool:
    return bool(a and b) and SequenceMatcher(None, " ".join(a.split()), " ".join(b.split())).ratio() >= SAME_LINE


def repeated_lines(opening: str, closing: str, recent: list[dict]) -> list[str]:
    out = [f"the opening line of {r['slug']}" for r in recent if _same_line(opening, r["opening"])]
    return out + [f"the closing line of {r['slug']}" for r in recent if _same_line(closing, r["closing"])]


def repeated_shape(shape: dict[str, str], recent: list[dict]) -> list[str]:
    """shape: the kind of opening, turn and ending, as a reader named them; so has each recent film.
    An opening is no habit to break by itself: what matters there is that it works, in its own words."""
    known, out = [r for r in recent if r.get("shape")], []
    whole = [r["slug"] for r in known if all(r["shape"].get(k) == v for k, v in shape.items())]
    if whole:
        out.append(f"the whole shape of {', '.join(whole)} ({', '.join(shape.values())})")
    for part, kind in shape.items():
        n = sum(r["shape"].get(part) == kind for r in known)
        if part != "opening" and len(known) >= FEWEST and n / len(known) > WORN:
            out.append(f"the {part} most recent films have ({kind}, {n} of {len(known)})")
    return out


def _rgb(c: str) -> tuple[int, ...]:
    return tuple(int(c.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))


def _same_palette(a: list[str], b: list[str]) -> bool:
    if not a or not b:
        return False
    near = [min(sum((x - y) ** 2 for x, y in zip(_rgb(c), _rgb(d), strict=True)) ** 0.5 for d in b) <= NEAR_COLOUR for c in a]
    return sum(near) / len(near) >= SAME_PALETTE


def gate_fresh(look: dict, recent: list[dict]) -> GateResult:
    """look and each of `recent`: slug, the set the film opens in, its palette."""
    again = []
    for r in recent:
        if look["place"] and look["place"] == r["place"]:
            again.append(f"the opening place of {r['slug']} ({r['place']})")
        if _same_palette(look["palette"], r["palette"]):
            again.append(f"the palette of {r['slug']}")
    g = GateResult("fresh")
    g.add("unlike_recent_pictures", not again, f"it repeats {'; '.join(again[:6])}")
    return g
