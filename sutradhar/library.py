"""What the animation library (theatre/) offers, read from its source: the characters of the
cast library and the sets that draw places. The bible casts and places from here; a film that
needs a character or a place the library lacks adds it there first (.claude/skills/stage/characters.md)."""

from __future__ import annotations

import re
from functools import cache
from pathlib import Path

from .paths import ROOT


@cache
def _exports(folder: str, kind: str, root: Path = ROOT) -> frozenset[str]:
    pat = re.compile(rf"^export (?:{kind}) (\w+)", re.M)
    names: set[str] = set()
    for f in sorted((root / "theatre" / folder).glob("*.mjs")):
        names |= set(pat.findall(f.read_text(encoding="utf-8")))
    return frozenset(names)


def characters(root: Path = ROOT) -> frozenset[str]:
    """Every character identity in theatre/cast, by its export name."""
    return _exports("cast", "const|function", root)


def sets(root: Path = ROOT) -> frozenset[str]:
    """Every set in theatre/sets that draws a place, by its function name."""
    return _exports("sets", "function", root)


def cast_entry(identity: str) -> str:
    """The library name of a cast entry: "nakshatra(3)" -> "nakshatra"."""
    return identity.split("(", 1)[0].strip()
