"""Tables the gates share with the engine, read straight from its JavaScript so the two
can never disagree: the emotions and their faces (puppet.js) and real-world sizes (world.js)."""

from __future__ import annotations

import re
from pathlib import Path

from ..paths import ENGINE

WORLD_JS = ENGINE / "world.js"
PUPPET_JS = ENGINE / "puppet.js"


def emotion_faces(path: Path = PUPPET_JS) -> dict[str, dict[str, float]]:
    """The emotions and their faces, read from puppet.js EMOTIONS so JS and Python share one table."""
    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const EMOTIONS") :]
    block = block[: block.index("\n};")]
    out = {}
    for name, face in re.findall(r"^\s*(\w+):\s*\{\s*face:\s*\{([^}]*)\}", block, re.M):
        out[name] = {k: float(v) for k, v in re.findall(r"(\w+):\s*(-?[\d.]+)", face)}
    return out


def world_kinds(path: Path = WORLD_JS) -> dict[str, tuple[float, float]]:
    """The size ranges in metres, read from world.js so JS and Python share one table."""
    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const KINDS") :]
    block = block[: block.index("};")]
    return {k: (float(a), float(b)) for k, a, b in re.findall(r"^\s*(\w+):\s*\[([\d.e+]+),\s*([\d.e+]+)\]", block, re.M)}


def pose_names(path: Path = PUPPET_JS) -> set[str]:
    """The named poses (puppet.js POSES) a blocking file may act with."""
    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const POSES") :]
    block = block[: block.index("\n};")]
    return set(re.findall(r"^\s*(\w+):\s*\{", block, re.M))


def pose_fields(path: Path = PUPPET_JS) -> set[str]:
    """The fields of a pose (puppet.js STAND): what a blocking act may set besides the pose."""
    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const STAND") :]
    block = block[: block.index("\n};")]
    return set(re.findall(r"(\w+):", block))


def archetypes(path: Path = ENGINE / "looks" / "tholu" / "cast.js") -> set[str]:
    """The cast library's archetypes (looks/<look>/cast.js ARCHETYPES)."""
    text = path.read_text(encoding="utf-8")
    block = text[text.index("export const ARCHETYPES") :]
    block = block[: block.index("\n};")]
    names = set(re.findall(r"^  (\w+):", block, re.M))
    return names | set(re.findall(r"ARCHETYPES\.(\w+) =", text))
