"""Measure a film's own requirements on its stage.

`scene_facts` mounts the film, asks the stage where everything is (window.__scene, see
engine/kit/stage.js) at a fixed step, and returns ProbeFacts with the blocking's binds and
groups. `measure` evaluates every measured requirement of the film against them.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from ..gates.common import GateResult
from .checks import evaluate
from .model import StoryModel
from .requirements import Requirements
from .space import ProbeFacts

STEP = 0.1  # seconds between stage reports: fine enough for a one-second event span


def scene_facts(root: Path, slug: str, step: float = STEP) -> ProbeFacts:
    from .. import blocking
    from ..composition import mount
    from ..episode import load_episode
    from ..paths import episode_dir
    from ..render import probe

    spec = load_episode(root, slug)
    b = blocking.load(episode_dir(root, slug))
    comp = mount(root, spec, audio=False, into="probe")
    data = probe(root, comp, times=[0.0], extra=["--scene-every", f"{step}"])
    frames = data.get("scene")
    if not frames:
        raise ValueError("the film has no stage to ask (it is not built on the scene kit)")
    (comp.parent / "scene.json").write_text(json.dumps(frames), encoding="utf-8")
    return ProbeFacts(frames, b.binds if b else {}, b.groups if b else {}, step=step)


def scene_at(root: Path, slug: str, times: list[float]) -> list[dict]:
    """The stage's report (window.__scene) at exactly these times."""
    from ..composition import mount
    from ..episode import load_episode
    from ..render import probe

    if not times:
        return []
    comp = mount(root, load_episode(root, slug), audio=False, into="probe")
    data = probe(root, comp, times=[0.0], extra=["--scene-at", ",".join(f"{t:.4f}" for t in times)])
    frames = data.get("scene")
    if not frames:
        raise ValueError("the film has no stage to ask (it is not built on the scene kit)")
    return frames


@dataclass
class Measured:
    gate: GateResult
    outcomes: dict[str, str] = field(default_factory=dict)  # requirement id -> why it failed


def handled(g: GateResult, frames: list[dict]) -> None:
    """Add the stage's own handling checks to a measured gate (sutradhar/quality/handling.py)."""
    from .handling import by_hand_problems, in_hand_problems, rest_or_fall_problems

    loose, drift, magic = in_hand_problems(frames), rest_or_fall_problems(frames), by_hand_problems(frames)
    g.add("carried_things_in_hand", not loose, "; ".join(loose[:4]))
    g.add("free_things_rest_or_fall", not drift, "; ".join(drift[:4]))
    g.add("amounts_change_by_hand", not magic, "; ".join(magic[:4]))


def measure(req: Requirements, model: StoryModel, facts, duration: float) -> Measured:
    """Every measured requirement against the stage; a `should` that fails is noted, not failed."""
    g = GateResult("measured")
    out = {}
    for r in req.requirements:
        if r.kind != "measure":
            continue
        o = evaluate(r.check.model_dump(), model, facts, duration)
        if not o.passed:
            out[r.id] = o.detail
        g.add(r.id, o.passed or r.weight == "should", f"{r.says}: {o.detail}" if not o.passed else "")
    return Measured(g, out)
