"""Tables the gates share with the engine, read straight from its JavaScript so the two
can never disagree: the emotions and their faces (puppet.js), real-world sizes (world.js), the
transitions every look has (kit/takes.js) and each look's own kit: its cast library, set
library and transitions (looks/<look>/kit.js, cast.js), registered in looks/index.js."""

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


LOOKS_DIR = ENGINE / "looks"


def _block(text: str, start: str, end: str = "\n};") -> str:
    block = text[text.index(start) :]
    return block[: block.index(end)]


def look_names(path: Path = LOOKS_DIR / "index.js") -> set[str]:
    """The looks the stage can draw in (looks/index.js LOOKS)."""
    text = path.read_text(encoding="utf-8")
    return set(re.findall(r"\b(\w+)\b", _block(text, "export const LOOKS", "};").split("{", 1)[1]))


def archetypes(look: str = "tholu") -> set[str]:
    """A look's cast library (looks/<look>/cast.js ARCHETYPES)."""
    text = (LOOKS_DIR / look / "cast.js").read_text(encoding="utf-8")
    names = set(re.findall(r'^  "?([\w-]+)"?:', _block(text, "export const ARCHETYPES"), re.M))
    return names | set(re.findall(r"ARCHETYPES\.(\w+) =", text))


def set_kinds(look: str = "tholu") -> set[str]:
    """A look's set library (looks/<look>/kit.js SET): the kinds a blocking may place."""
    text = (LOOKS_DIR / look / "kit.js").read_text(encoding="utf-8")
    return set(re.findall(r"^  (\w+): \{", _block(text, "export const SET"), re.M))


def look_transitions(look: str = "tholu") -> dict[str, float]:
    """A look's own transitions and their lengths in seconds (looks/<look>/kit.js TRANSITIONS)."""
    text = (LOOKS_DIR / look / "kit.js").read_text(encoding="utf-8")
    block = _block(text, "export const TRANSITIONS", "};")
    return {k: float(v) for k, v in re.findall(r"(\w+):\s*([\d.]+)", block.split("{", 1)[1])}


def motion_step(look: str | None) -> int:
    """How many frames a look holds each drawing (looks/<look>/kit.js MOTION.step): 1 on ones,
    2 on twos, 3 on threes."""
    if not look or not (LOOKS_DIR / look / "kit.js").exists():
        return 1
    m = re.search(r"export const MOTION = \{[^}]*\bstep:\s*(\d+)", (LOOKS_DIR / look / "kit.js").read_text(encoding="utf-8"))
    return int(m.group(1)) if m else 1


def base_transitions(path: Path = ENGINE / "kit" / "takes.js") -> dict[str, float]:
    """The transitions every look has and their lengths (kit/takes.js BASE)."""
    block = _block(path.read_text(encoding="utf-8"), "export const BASE")
    return {k: float(v) for k, v in re.findall(r"^\s*(\w+): \{ kind: \"\w+\", dur: ([\d.]+)", block, re.M)}


def transitions(look: str | None) -> dict[str, float]:
    """Every transition a film in this look may enter a take with, and how long it lasts."""
    own = look_transitions(look) if look and (LOOKS_DIR / look / "kit.js").exists() else {}
    return {**base_transitions(), **own}


def whip_max(path: Path = ENGINE / "camera.js") -> float:
    """The longest a whip pan inside a take may run, in seconds (camera.js WHIP_MAX)."""
    m = re.search(r"export const WHIP_MAX = ([\d.]+)", path.read_text(encoding="utf-8"))
    return float(m.group(1)) if m else 0.6
