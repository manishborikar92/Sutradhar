"""Settings from config.yaml. The repository's own file is the one place a value is written, with
its reason beside it; another root's file (a test's) is read over it.

What stands in the file is true of every film. What depends on the kind of film stands under
`formats`: its picture size, its longest length, where captions may stand, its guide, and every
setting that differs (`settings`, in the file's own shape). A film names its format in 00_brief.yaml;
code asks for that film's settings. A setting one format has, every format must give: none is
guessed from another's.
"""

from __future__ import annotations

import copy
from functools import lru_cache
from math import gcd
from pathlib import Path

import yaml
from pydantic import BaseModel, Field

from .paths import ROOT, episode_dir


class Format(BaseModel):
    """What a kind of film is: everything that differs from one kind to another."""

    name: str
    size: tuple[int, int]  # the picture, width and height in pixels
    max_duration_s: float = Field(gt=3)
    safe: dict[str, int]  # top, left, right, bottom: captions stay inside (YouTube draws over the rest)
    captions: dict[str, int]  # bottom_y and max_line_width, in pixels
    guide: str  # how a film of this kind is told, made and released (docs/formats/)
    settings: dict = {}  # every other setting that depends on it, in config.yaml's shape

    @property
    def shape(self) -> str:
        """The sides in lowest terms, as in 16x9: names the cover's files."""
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
    own = _format(data, fmt)
    said = _keys(own.settings)
    unsaid = {k for f in data["formats"].values() for k in _keys(f.get("settings") or {})} - said - _keys(data)
    if unsaid:
        raise ValueError(f"format {own.name!r} must say {', '.join(sorted(unsaid))} under formats.{own.name}.settings in config.yaml")
    return _merge(data, own.settings)


def _keys(d: dict, at: str = "") -> set[str]:
    """Every setting's full name: story.max_hook_s."""
    return {k for n, v in d.items() for k in (_keys(v, f"{at}{n}.") if isinstance(v, dict) else {f"{at}{n}"})}


def _format(data: dict, name: str) -> Format:
    on, name = data["formats"], name or data["default_format"]
    if name not in on:
        raise ValueError(f"no film format {name!r}: config.yaml formats has {', '.join(on)}")
    return Format(name=name, **on[name])


def config(root: Path = ROOT, fmt: str = "") -> dict:
    """The settings for a film of this format in the repository at `root`; `default_format` when none is
    named (cached; tests pass a temp root)."""
    return _load(str(Path(root) / "config.yaml"), fmt)


def formats(root: Path = ROOT) -> list[str]:
    """The kinds of film that are switched on."""
    return list(config(root)["formats"])


def film_format(root: Path = ROOT, name: str = "") -> Format:
    return _format(config(root), name)


def format_of(root: Path, slug: str) -> Format:
    """The format a film names in its brief."""
    brief = _read(episode_dir(root, slug) / "00_brief.yaml")
    return film_format(root, brief.get("format") or "")


def film_config(root: Path, slug: str) -> dict:
    """The settings one film is held to."""
    return config(root, format_of(root, slug).name)
