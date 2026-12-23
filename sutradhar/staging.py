"""Staging trials: how the film's key scenes could be shown, tried as stills before it is drawn.

02_staging.yaml names the scenes (the hook, the turn, whatever the film stands on) and two or three
ways to stage each. Every option is a small film.mjs of its own in the episode's staging/ folder,
holding only that scene, drawn by the same renderer. The options are looked at side by side, one is
picked with its reason, and film.mjs is written from it.
"""

from __future__ import annotations

import hashlib
import json
from itertools import combinations
from pathlib import Path

import numpy as np
from PIL import Image
from pydantic import BaseModel, Field

from . import film
from .config import film_config
from .documents import load_doc, read_yaml
from .gates import MIN_REASON, GateResult
from .paths import episode_dir, film_dir
from .qa import contact_sheet

FILE = "02_staging.yaml"
SAME_PICTURE = 2.0  # mean grey difference (0..255) under which two stills are one picture


class Option(BaseModel):
    id: str = Field(pattern=r"^[\w-]+$")
    idea: str  # what this staging does to the viewer
    file: str  # a film.mjs holding only this scene, in the episode's folder
    at: list[float]  # film times to draw


class Scene(BaseModel):
    beat: str  # a beat of 01_story/beats.yaml
    options: list[Option]
    pick: str = ""
    why: str = ""


class Staging(BaseModel):
    scenes: list[Scene] = []


def load(root: Path, slug: str) -> Staging | None:
    p = episode_dir(root, slug) / FILE
    if not p.exists():
        return None
    try:
        return Staging(**(read_yaml(p.read_text(encoding="utf-8")) or {}))
    except Exception as e:  # pydantic ValidationError -> readable ValueError
        raise ValueError(f"{FILE}: {e}") from e


def beats(root: Path, slug: str) -> list:
    story = load_doc(episode_dir(root, slug), "story")
    return story.beats


def gate(root: Path, slug: str) -> GateResult:
    """Real alternatives for enough scenes, before anything is drawn."""
    cfg, s = film_config(root, slug)["film"]["staging"], load(root, slug) or Staging()
    e, by_beat = episode_dir(root, slug), {b.beat: b for b in beats(root, slug)}
    g = GateResult("staging")
    g.add("key_scenes_tried", len(s.scenes) >= cfg["scenes"], f"{len(s.scenes)} scenes: try at least {cfg['scenes']}, the hook and the turn among them")
    strange = [x.beat for x in s.scenes if x.beat not in by_beat]
    g.add("scenes_are_beats", not strange, f"not a beat of 01_story/beats.yaml: {strange}")
    lo, hi = cfg["options"]
    odd = [f"{x.beat}: {len(x.options)}" for x in s.scenes if not lo <= len(x.options) <= hi]
    g.add("two_or_three_ways", not odd, f"stage each scene {lo} to {hi} ways: {odd}")
    options = [(x, o) for x in s.scenes for o in x.options]
    missing = [o.file for _, o in options if not (e / o.file).is_file()]
    g.add("options_written", not missing, f"write these: {missing}")
    outside = [f"{o.id} at {t}" for x, o in options for t in o.at or [-1] if x.beat in by_beat and not by_beat[x.beat].t <= t <= by_beat[x.beat].end]
    g.add("tried_inside_the_beat", not outside, f"draw each option inside its beat: {outside}")
    same = [f"{x.beat}: {a.id} and {b.id}" for x in s.scenes for a, b in combinations(x.options, 2) if a.idea.strip() == b.idea.strip() or a.file == b.file]
    same += [f"{o.id} has no idea" for _, o in options if len(o.idea.strip()) < MIN_REASON]
    g.add("ideas_differ", not same, f"each option is its own idea, said in a sentence: {same}")
    return g


def folder(root: Path, slug: str) -> Path:
    return film_dir(root, slug) / "staging"


def _stamp(root: Path, slug: str) -> str:
    """What the stills show: the options, their files and what they are timed and drawn from."""
    s, e = load(root, slug), episode_dir(root, slug)
    h = hashlib.sha256(json.dumps([[x.beat, [[o.id, o.file, o.at] for o in x.options]] for x in s.scenes]).encode())
    for o in (o for x in s.scenes for o in x.options):
        h.update((e / o.file).read_bytes())
    return h.hexdigest()[:16]


def draw(root: Path, slug: str) -> Path:
    """Every option's stills, and one sheet of them: a row for each scene."""
    film.export(root, slug)
    out, s = folder(root, slug), load(root, slug)
    ims, labels, rec, cols = [], [], {}, max(len(o.at) for x in s.scenes for o in x.options) * max(len(x.options) for x in s.scenes)
    for n, x in enumerate(s.scenes, 1):
        row = []
        for o in x.options:
            stills = film.stills(root, slug, o.at, out / f"scene-{n}" / o.id, file=o.file)
            row += [(p, f"{n} {o.id}") for p in stills]
            rec[f"{x.beat}/{o.id}"] = [str(p.relative_to(out)) for p in stills]
        blank = Image.new("RGB", Image.open(row[0][0]).size, (24, 22, 20))
        ims += [Image.open(p) for p, _ in row] + [blank] * (cols - len(row))
        labels += [n for _, n in row] + [""] * (cols - len(row))
    sheet = out / "staging.jpg"
    contact_sheet(ims, labels, cols=cols, w=300).save(sheet, quality=88)
    (out / "staging.json").write_text(json.dumps({"stamp": _stamp(root, slug), "stills": rec}, indent=1), encoding="utf-8")
    return sheet


def _record(root: Path, slug: str) -> dict:
    p = folder(root, slug) / "staging.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def drawn(root: Path, slug: str) -> bool:
    return _record(root, slug).get("stamp") == _stamp(root, slug)


def _grey(p: Path) -> np.ndarray:
    return np.asarray(Image.open(p).convert("L").resize((90, 160)), dtype=np.float32)


def undecided(root: Path, slug: str) -> list[str]:
    """What is still to be decided, looking at the drawn options."""
    out, stills, todo = folder(root, slug), _record(root, slug).get("stills", {}), []
    for x in load(root, slug).scenes:
        ids = [o.id for o in x.options]
        for a, b in combinations(ids, 2):
            pairs = zip(stills[f"{x.beat}/{a}"], stills[f"{x.beat}/{b}"], strict=False)
            if all(np.abs(_grey(out / p) - _grey(out / q)).mean() < SAME_PICTURE for p, q in pairs):
                todo.append(f"{x.beat}: {a} and {b} draw the same picture: stage one of them differently")
        if x.pick not in ids:
            todo.append(f"{x.beat}: pick one of {ids}" + (f" ({x.pick!r} is none of them)" if x.pick else ""))
        elif len(x.why.strip()) < MIN_REASON:
            todo.append(f"{x.beat}: say why {x.pick} is the better picture")
    return todo
