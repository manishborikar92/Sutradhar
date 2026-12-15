"""Tables the gates share with the engine, read straight from its JavaScript so the two
can never disagree: the emotions and their faces (puppet.js), real-world sizes (world.js), the
base transitions (kit/takes.js) and the house look's kit: its cast library, set library,
transitions and motion step (look/kit.js, look/cast.js)."""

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


LOOK_DIR = ENGINE / "look"


def _block(text: str, start: str, end: str = "\n};") -> str:
    block = text[text.index(start) :]
    return block[: block.index(end)]


def archetypes(path: Path = LOOK_DIR / "cast.js") -> set[str]:
    """The cast library (look/cast.js ARCHETYPES)."""
    text = path.read_text(encoding="utf-8")
    names = set(re.findall(r'^  "?([\w-]+)"?:', _block(text, "export const ARCHETYPES"), re.M))
    return names | set(re.findall(r"ARCHETYPES\.(\w+) =", text))


def set_kinds(path: Path = LOOK_DIR / "kit.js") -> set[str]:
    """The set library (look/kit.js SET): the kinds a blocking may place."""
    return set(re.findall(r"^  (\w+): \{", _block(path.read_text(encoding="utf-8"), "export const SET"), re.M))


def look_transitions(path: Path = LOOK_DIR / "kit.js") -> dict[str, float]:
    """The look's own transitions and their lengths in seconds (look/kit.js TRANSITIONS)."""
    block = _block(path.read_text(encoding="utf-8"), "export const TRANSITIONS", "};")
    return {k: float(v) for k, v in re.findall(r"(\w+):\s*([\d.]+)", block.split("{", 1)[1])}


def motion_step(path: Path = LOOK_DIR / "kit.js") -> int:
    """How many frames the look holds each drawing (look/kit.js MOTION.step): 1 on ones, 2 on
    twos, 3 on threes."""
    m = re.search(r"export const MOTION = \{[^}]*\bstep:\s*(\d+)", path.read_text(encoding="utf-8"))
    return int(m.group(1)) if m else 1


def base_transitions(path: Path = ENGINE / "kit" / "takes.js") -> dict[str, float]:
    """The base transitions and their lengths (kit/takes.js BASE)."""
    block = _block(path.read_text(encoding="utf-8"), "export const BASE")
    return {k: float(v) for k, v in re.findall(r'^\s*(\w+): \{ kind: "\w+", dur: ([\d.]+)', block, re.M)}


def transitions() -> dict[str, float]:
    """Every transition a take may enter with, and how long it lasts."""
    return {**base_transitions(), **look_transitions()}
