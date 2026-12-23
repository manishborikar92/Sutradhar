"""Settings from config.yaml. The repository's own file is the one place a value is written, with
its reason beside it; another root's file (a test's) is read over it.

The file is set for a Short. A film names its format in 00_brief.yaml, and config.yaml `formats`
says what each format is: its picture size, its longest length, where captions may stand, and any
other setting it changes (`settings`). Code asks for a film's settings, never for a Short's.
"""

from __future__ import annotations

import copy
from functools import lru_cache
from math import gcd
from pathlib import Path

import yaml
from pydantic import BaseModel, Field

from .paths import ROOT, episode_dir

DEFAULT_FORMAT = "short"


class Format(BaseModel):
    """What a kind of film is: everything that differs between a Short and a longer film."""

    name: str
    size: tuple[int, int]  # the picture, width and height in pixels
    max_duration_s: float = Field(gt=3)
    safe: dict[str, int]  # top, left, right, bottom: captions stay inside (YouTube draws over the rest)
    captions: dict[str, int]  # bottom_y and max_line_width, in pixels
    settings: dict = {}  # whatever else it changes in config.yaml, in the same shape

    @property
    def shape(self) -> str:
        """ "9x16" for a Short: names the cover's files."""
        w, h = self.size
        return f"{w // gcd(w, h)}x{h // gcd(w, h)}"


def _merge(base: dict, over: dict) -> dict:
    out = copy.deepcopy(base)
    for k, v in (over or {}).items():
        out[k] = _merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def _read(p: Path) -> dict:
    return (yaml.safe_load(p.read_text(encoding="utf-8")) or {}) if p.exists() else {}


@lru_cache(maxsize=16)
def _load(path: str, fmt: str) -> dict:
    data = _merge(_read(ROOT / "config.yaml"), _read(Path(path)))
    return _merge(data, _format(data, fmt).settings)


def _format(data: dict, name: str) -> Format:
    on = data["formats"]
    if name not in on:
        raise ValueError(f"no film format {name!r}: config.yaml formats has {', '.join(on)}")
    return Format(name=name, **on[name])


def config(root: Path = ROOT, fmt: str = DEFAULT_FORMAT) -> dict:
    """The settings for a film of this format in the repository at `root` (cached; tests pass a temp root)."""
    return _load(str(Path(root) / "config.yaml"), fmt)


def film_format(root: Path = ROOT, name: str = DEFAULT_FORMAT) -> Format:
    return _format(config(root), name)


def format_of(root: Path, slug: str) -> Format:
    """The format a film names in its brief."""
    brief = _read(episode_dir(root, slug) / "00_brief.yaml")
    return film_format(root, brief.get("format") or DEFAULT_FORMAT)


def film_config(root: Path, slug: str) -> dict:
    """The settings one film is held to."""
    return config(root, format_of(root, slug).name)
