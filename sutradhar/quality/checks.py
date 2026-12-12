"""The check language: how a requirement that can be measured says what to measure.

A measurable requirement has a test, a span of time and a mode:

    check:
      test: "not sees(a, b)"          # an expression over the predicates below
      when: m3                         # a moment id, an event id, {from: x, to: y}, [t0, t1] or "film"
      mode: always                     # always (every sampled frame), ever (at least one), start, end

The language knows no story. Its words are the predicates the engine can measure about any
entity at any time, entity and event ids from the film's own story model, numbers, quoted
strings, `and`, `or`, `not` and comparisons. Expressions are parsed with Python's own parser and
only these node types are allowed, so a test can never run code.

Predicates (the scene query layer answers them; sutradhar/quality/facts.py):

    in_frame(x)        x is at least partly inside the frame
    visible(x)         the viewer can see x: in frame, not hidden by anything nearer the camera, lit
    size(x)            x's height as a share of the frame's height (0..)
    screen_x(x)        x's centre across the frame, -1 (left edge) .. 1 (right edge)
    screen_y(x)        x's centre down the frame, 0 (top) .. 1 (bottom)
    sees(a, b)         a can see b: b inside a's field of view, nothing solid between, b lit enough
    line_of_sight(a, b) nothing solid between a's eyes and b, whatever a faces
    faces(a, b)        a is turned towards b
    hears(a, x)        a is close enough to hear x (an entity making a sound, or an event)
    distance(a, b)     metres between a and b on the floor plan
    lit(x)             x is lit enough to be seen
    moving(x)          x is moving
    state(x, "key")    the value of x's state key (for continuity)
    cut()              the camera's path breaks at this frame
"""

from __future__ import annotations

import ast
from dataclasses import dataclass, field
from typing import Protocol

from .model import AUDIENCE, StoryModel

AUDIENCE_ID = AUDIENCE  # sees(audience, x) and hears(audience, x): what the film shows and plays

# predicate -> (number of arguments, which of them are ids from the model)
PREDICATES: dict[str, tuple[int, tuple[int, ...]]] = {
    "in_frame": (1, (0,)),
    "visible": (1, (0,)),
    "size": (1, (0,)),
    "screen_x": (1, (0,)),
    "screen_y": (1, (0,)),
    "sees": (2, (0, 1)),
    "line_of_sight": (2, (0, 1)),
    "faces": (2, (0, 1)),
    "hears": (2, (0, 1)),
    "distance": (2, (0, 1)),
    "lit": (1, (0,)),
    "moving": (1, (0,)),
    "state": (2, (0,)),
    "cut": (0, ()),
}
MODES = ("always", "ever", "start", "end")
EVENT_SPAN = 1.0  # an event, named as a span, lasts from its time to a second after it

_ALLOWED = (
    ast.Expression,
    ast.BoolOp,
    ast.And,
    ast.Or,
    ast.UnaryOp,
    ast.Not,
    ast.USub,
    ast.Compare,
    ast.Eq,
    ast.NotEq,
    ast.Lt,
    ast.LtE,
    ast.Gt,
    ast.GtE,
    ast.Call,
    ast.Name,
    ast.Load,
    ast.Constant,
)


class CheckError(ValueError):
    pass


@dataclass
class Call:
    pred: str
    args: tuple

    def key(self) -> str:
        return f"{self.pred}({', '.join(str(a) for a in self.args)})"


def parse(test: str) -> ast.Expression:
    try:
        tree = ast.parse(test, mode="eval")
    except SyntaxError as e:
        raise CheckError(f"{test!r} does not parse: {e.msg}") from e
    for node in ast.walk(tree):
        if not isinstance(node, _ALLOWED):
            raise CheckError(f"{test!r}: {type(node).__name__} is not part of the check language")
        if isinstance(node, ast.Call):
            if not isinstance(node.func, ast.Name) or node.func.id not in PREDICATES:
                raise CheckError(f"{test!r}: unknown predicate {ast.unparse(node.func)!r}; one of {sorted(PREDICATES)}")
            n, _ = PREDICATES[node.func.id]
            if len(node.args) != n or node.keywords:
                raise CheckError(f"{test!r}: {node.func.id} takes {n} argument(s)")
        if isinstance(node, ast.Constant) and not isinstance(node.value, (int, float, str, bool)):
            raise CheckError(f"{test!r}: constant {node.value!r} is not allowed")
    return tree


def calls(tree: ast.Expression) -> list[Call]:
    out = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            out.append(Call(node.func.id, tuple(_arg(a) for a in node.args)))
    return out


def _arg(a: ast.AST):
    if isinstance(a, ast.Name):
        return a.id
    if isinstance(a, ast.Constant):
        return a.value
    raise CheckError(f"argument {ast.unparse(a)!r} must be an id or a constant")


def names(tree: ast.Expression) -> set[str]:
    """Bare names used as values outside predicate calls (each must still be a model id)."""
    out = set()
    for c in calls(tree):
        _, idx = PREDICATES[c.pred]
        out |= {c.args[i] for i in idx if isinstance(c.args[i], str)}
    return out


def validate(check: dict, model: StoryModel) -> list[str]:
    """Problems with a measurable check against the film's own model; empty when it is sound."""
    probs = []
    test = check.get("test", "")
    try:
        tree = parse(test)
    except CheckError as e:
        return [str(e)]
    ids = {**model.ids(), AUDIENCE: "audience"}
    for c in calls(tree):
        _, idx = PREDICATES[c.pred]
        for i in idx:
            a = c.args[i]
            if not isinstance(a, str):
                probs.append(f"{c.key()}: argument {i + 1} must be an id from the story model")
            elif a == AUDIENCE and not (i == 0 and c.pred in ("sees", "hears")):
                probs.append(f"{c.key()}: the audience can only be the one who sees or hears")
            elif a not in ids:
                probs.append(f"{c.key()}: {a!r} is not in the story model")
        if c.pred == "state" and not isinstance(c.args[1], str):
            probs.append(f"{c.key()}: the state key must be a quoted string")
    for node in ast.walk(tree):  # a bare name outside a call is a value, not an id
        if isinstance(node, ast.Name) and node.id not in PREDICATES and node.id not in ids and node.id not in ("true", "false"):
            probs.append(f"{node.id!r} is not in the story model")
    if check.get("mode", "always") not in MODES:
        probs.append(f"mode {check.get('mode')!r} is not one of {MODES}")
    try:
        span(check.get("when", "film"), model, None)
    except CheckError as e:
        probs.append(str(e))
    return sorted(set(probs))


def span(when, model: StoryModel, duration: float | None) -> tuple[float, float]:
    """The time span a check covers."""
    end = duration if duration is not None else max([m.end for m in model.moments] or [0.0])
    if when in (None, "", "film"):
        return 0.0, end
    if isinstance(when, (list, tuple)) and len(when) == 2 and all(isinstance(x, (int, float)) for x in when):
        if when[1] <= when[0]:
            raise CheckError(f"span {when} ends before it starts")
        return float(when[0]), float(when[1])
    if isinstance(when, (int, float)) and not isinstance(when, bool):
        return float(when), float(when)  # an instant; used as either end of {from, to}
    if isinstance(when, dict) and set(when) == {"from", "to"}:
        a, b = span(when["from"], model, duration), span(when["to"], model, duration)
        if b[1] <= a[0]:
            raise CheckError(f"span {when} ends before it starts")
        return a[0], b[1]
    if isinstance(when, str):
        m = model.moment(when)
        if m:
            return m.t, m.end
        e = model.event(when)
        if e:
            return e.t, min(e.t + EVENT_SPAN, end)
    raise CheckError(f"when {when!r} is not a moment, an event, {{from, to}}, [t0, t1] or film")


class Facts(Protocol):
    """What the scene query layer offers the checks: a value for a predicate call at a time,
    and the times to sample inside a span."""

    def value(self, call: Call, t: float): ...

    def times(self, t0: float, t1: float) -> list[float]: ...


class NotMeasured(Exception):
    pass


@dataclass
class Outcome:
    passed: bool
    detail: str = ""
    failing: list[float] = field(default_factory=list)


def evaluate(check: dict, model: StoryModel, facts: Facts, duration: float | None = None) -> Outcome:
    tree = parse(check["test"])
    t0, t1 = span(check.get("when", "film"), model, duration)
    mode = check.get("mode", "always")
    ts = facts.times(t0, t1)
    if not ts:
        return Outcome(False, f"no frames to measure in {t0:.2f}..{t1:.2f} s")
    if mode == "start":
        ts = ts[:1]
    elif mode == "end":
        ts = ts[-1:]
    results = []
    try:
        for t in ts:
            results.append((t, bool(_eval(tree.body, facts, t))))
    except NotMeasured as e:
        return Outcome(False, f"not measured: {e}")
    bad = [t for t, ok in results if not ok]
    if mode == "ever":
        ok = len(bad) < len(results)
        return Outcome(ok, "" if ok else f"never true in {t0:.2f}..{t1:.2f} s", [] if ok else bad[:1])
    ok = not bad
    detail = "" if ok else f"false at {len(bad)} of {len(results)} frames, first at {bad[0]:.2f} s"
    return Outcome(ok, detail, bad)


_CMP = {
    ast.Eq: lambda a, b: a == b,
    ast.NotEq: lambda a, b: a != b,
    ast.Lt: lambda a, b: a < b,
    ast.LtE: lambda a, b: a <= b,
    ast.Gt: lambda a, b: a > b,
    ast.GtE: lambda a, b: a >= b,
}


def _eval(node: ast.AST, facts: Facts, t: float):
    if isinstance(node, ast.BoolOp):
        vals = [_eval(v, facts, t) for v in node.values]
        return all(vals) if isinstance(node.op, ast.And) else any(vals)
    if isinstance(node, ast.UnaryOp):
        v = _eval(node.operand, facts, t)
        return (not v) if isinstance(node.op, ast.Not) else -v
    if isinstance(node, ast.Compare):
        left = _eval(node.left, facts, t)
        for op, right_node in zip(node.ops, node.comparators, strict=True):
            right = _eval(right_node, facts, t)
            if not _CMP[type(op)](left, right):
                return False
            left = right
        return True
    if isinstance(node, ast.Call):
        c = Call(node.func.id, tuple(_arg(a) for a in node.args))
        v = facts.value(c, t)
        if v is None:
            raise NotMeasured(c.key())
        return v
    if isinstance(node, ast.Constant):
        return node.value
    if isinstance(node, ast.Name):
        if node.id in ("true", "false"):
            return node.id == "true"
        return node.id
    raise CheckError(f"cannot evaluate {ast.dump(node)}")
