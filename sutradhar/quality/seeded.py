"""The seeded-fault set: plant a fault of each kind in a film's measured facts and see whether
the film's own requirements catch it.

A planted fault is made from the story model alone, never from the requirements, so the
requirements have to find it without being told what to look for. Each fault breaks the picture
or sound the way a kind of failure from questions.yaml would:

    secret_seen      someone an event is kept from can see everything while it happens
                     (perception, belief)
    notice_missed    someone who must take an event in by sight (it shows them something, or
                     they react to it) can see nothing while it happens (perception, motivation)
    unheard          the same for someone who must hear it (sound, motivation)
    tiny             everything is drawn too small to read on a phone (readability)
    out_of_view      the camera looks elsewhere while each event happens (viewing, causality)
    state_unchanged  an object never shows the change an event makes to it (continuity, causality)
    hider_seen       someone hiding stays in plain sight of a watcher whose attention an event
                     draws to the hiding place (perception, belief)

Kinds no measurement reaches (time and place, physical truth, and everything a picture shows
only to a viewer's judgement) are judged by the critics and the blind viewer
(sutradhar/quality/critique.py), whose gate is tested on its own.

A scene passes the self-test when its clean facts pass every measured requirement and every
fault that applies to it fails at least one `must` requirement.
"""

from __future__ import annotations

import copy
from dataclasses import dataclass, field
from pathlib import Path

from ..documents import read_yaml
from .checks import EVENT_SPAN, evaluate
from .facts import TableFacts, _canon
from .model import StoryModel
from .requirements import Requirements

TINY = 0.01  # fraction of the frame height: unreadable on any phone


def _set(values: dict, key: str, t0: float, t1: float, v) -> None:
    """Overwrite `key` with `v` over [t0, t1), keeping its other intervals."""
    key = _canon(key)
    rows = [list(r) for r in values.get(key, [])]
    out = []
    for a, b, x in rows:
        if b <= t0 or a >= t1:
            out.append([a, b, x])
            continue
        if a < t0:
            out.append([a, t0, x])
        if b > t1:
            out.append([t1, b, x])
    out.append([t0, t1, v])
    values[key] = sorted(out, key=lambda r: r[0])


def _canon_values(values: dict) -> dict:
    return {_canon(k): [list(r) for r in v] for k, v in values.items()}


def _others(m: StoryModel, who: str) -> list[str]:
    return [x.id for x in m.entities if x.id != who]


def _senses(m: StoryModel, sense: str) -> list[tuple[float, str]]:
    from .gates import depended_senses

    return [(m.event(ev).t, who) for ev, who, s in depended_senses(m) if s == sense]


def secret_seen(m: StoryModel, values: dict, duration: float) -> bool:
    for t, w in _senses(m, "secret"):
        for x in _others(m, w):
            for k in (f"sees({w}, {x})", f"line_of_sight({w}, {x})"):
                _set(values, k, t, min(duration, t + EVENT_SPAN), True)
    return bool(_senses(m, "secret"))


def notice_missed(m: StoryModel, values: dict, duration: float) -> bool:
    for t, w in _senses(m, "sight"):
        for x in _others(m, w):
            for k in (f"sees({w}, {x})", f"line_of_sight({w}, {x})"):
                _set(values, k, t, min(duration, t + EVENT_SPAN), False)
    return bool(_senses(m, "sight"))


def unheard(m: StoryModel, values: dict, duration: float) -> bool:
    for t, w in _senses(m, "sound"):
        for x in _others(m, w):
            _set(values, f"hears({w}, {x})", t, min(duration, t + EVENT_SPAN), False)
    return bool(_senses(m, "sound"))


def tiny(m: StoryModel, values: dict, duration: float) -> bool:
    for x in m.entities:
        _set(values, f"size({x.id})", 0.0, duration, TINY)
    return bool(m.entities)


def out_of_view(m: StoryModel, values: dict, duration: float) -> bool:
    """The camera looks elsewhere while each event the audience must see happens."""
    hit = False
    for e in m.events:
        if not e.audience:
            continue
        for x in m.entities:
            for k in (f"visible({x.id})", f"in_frame({x.id})"):
                _set(values, k, e.t, min(duration, e.t + EVENT_SPAN), False)
        hit = True
    return hit


def state_unchanged(m: StoryModel, values: dict, duration: float) -> bool:
    """Each state an event sets never shows: the object keeps the value it had before."""
    before: dict[tuple[str, str], object] = {}
    hit = False
    for e in m.ordered_events():
        for thing, kv in e.state.items():
            for k, v in kv.items():
                old = before.get((thing, k), "")
                _set(values, f"state({thing}, '{k}')", e.t, duration, old)
                before[(thing, k)] = old  # the change never shows, so later ones start from the old value too
                hit = hit or old != v
    return hit


def hider_seen(m: StoryModel, values: dict, duration: float) -> bool:
    from .gates import kept_hidden

    hits = kept_hidden(m)
    for ev, w, hider in hits:
        t = m.event(ev).t
        for k in (f"sees({w}, {hider})", f"line_of_sight({w}, {hider})"):
            _set(values, k, t, min(duration, t + EVENT_SPAN), True)
    return bool(hits)


@dataclass(frozen=True)
class Fault:
    name: str
    kinds: tuple[str, ...]
    plant: object  # (model, values, duration) -> bool: False when it does not apply


FAULTS: tuple[Fault, ...] = (
    Fault("secret_seen", ("perception", "belief"), secret_seen),
    Fault("notice_missed", ("perception", "motivation"), notice_missed),
    Fault("unheard", ("sound", "motivation"), unheard),
    Fault("tiny", ("readability",), tiny),
    Fault("out_of_view", ("viewing", "causality"), out_of_view),
    Fault("state_unchanged", ("continuity", "causality"), state_unchanged),
    Fault("hider_seen", ("perception", "belief"), hider_seen),
)
JUDGED_ONLY = ("time-place", "physics")  # no measurement reaches these: the critics judge them


@dataclass
class SceneResult:
    scene: str
    clean_failures: dict[str, str] = field(default_factory=dict)  # requirement id -> why
    caught: dict[str, list[str]] = field(default_factory=dict)  # fault -> requirement ids
    missed: list[str] = field(default_factory=list)  # faults that applied and nothing caught
    skipped: list[str] = field(default_factory=list)  # faults that do not apply to this story

    @property
    def passed(self) -> bool:
        return not self.clean_failures and not self.missed


def _failing(req: Requirements, m: StoryModel, facts: TableFacts, duration: float) -> dict[str, str]:
    out = {}
    for r in req.requirements:
        if r.kind == "measure" and r.weight == "must":
            o = evaluate(r.check.model_dump(), m, facts, duration)
            if not o.passed:
                out[r.id] = o.detail
    return out


def run_scene(d: Path) -> SceneResult:
    """Self-test one scene folder (model.yaml, requirements.yaml, facts.yaml)."""
    m = StoryModel(**read_yaml((d / "model.yaml").read_text(encoding="utf-8")))
    req = Requirements(**read_yaml((d / "requirements.yaml").read_text(encoding="utf-8")))
    f = read_yaml((d / "facts.yaml").read_text(encoding="utf-8"))
    duration, step, default = f["duration"], f.get("step", 0.1), f.get("default")
    clean = _canon_values(f.get("values", {}))
    res = SceneResult(d.name, clean_failures=_failing(req, m, TableFacts(clean, step, default), duration))
    for fault in FAULTS:
        values = copy.deepcopy(clean)
        if not fault.plant(m, values, duration):
            res.skipped.append(fault.name)
            continue
        hit = _failing(req, m, TableFacts(values, step, default), duration)
        if hit:
            res.caught[fault.name] = sorted(hit)
        else:
            res.missed.append(fault.name)
    return res


def scene_dirs(root: Path) -> list[Path]:
    return sorted(p for p in root.iterdir() if (p / "model.yaml").exists())


def report(results: list[SceneResult]) -> str:
    lines = []
    for r in results:
        lines.append(f"{'PASS' if r.passed else 'FAIL'}  {r.scene}")
        lines += [f"      clean film fails {k}: {v}" for k, v in r.clean_failures.items()]
        lines += [f"      caught {k} with {', '.join(v)}" for k, v in r.caught.items()]
        lines += [f"      MISSED {k}: no requirement of this film notices it" for k in r.missed]
        if r.skipped:
            lines.append(f"      does not apply: {', '.join(r.skipped)}")
    return "\n".join(lines)
