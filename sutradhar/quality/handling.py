"""Things are held, or they rest, or they fall: two checks on the stage's own report.

The stage (engine/kit/stage.js, window.__scene) reports, for every set piece, who holds it
(`held_by`: its carriers and whoever pulls its rope), who has it in their hands (`in_hands`:
its carriers), where it truly is (`rise`: metres off its ground, even inside a well), and, for
every actor, where its two hands are. Both checks hold for any film on the scene kit; neither
knows a story.

    in_hand        while an actor carries a piece, one of its hands touches the piece's body
                   (within REACH, in the same plane): a carried thing never floats beside or
                   between the people said to hold it
    rest_or_fall   a piece nobody holds stays where it is or falls: it never rises, never slides
                   sideways, and once it drops it drops at least FALL_SHARE as far as a free fall
                   would, so nothing drifts down through the air or hangs in it
    by_hand        a share a piece keeps of something hands move (`amounts`: what is left of a
                   heap, how full a chest is) changes only while someone's hand is at the piece,
                   so stones never vanish from a heap or appear in a chest on their own; and
                   what that hand takes, it then holds (something is in its hands within
                   CARRY seconds after a share drops), and what it puts in, it held just before
"""

from __future__ import annotations

G = 9.8  # m/s^2
REACH = 0.22  # metres from a hand to the piece's body that still reads as a grip
DEPTH = 0.9  # metres front to back that a hand and a piece may differ and still meet
STILL = 0.015  # metres a piece may move between two reports and count as still
FALL_SHARE = 0.35  # an unheld drop covers at least this share of a free fall from where it let go
CARRY = 0.6  # seconds between taking a share and holding it, or holding it and putting it in


def _things(frame: dict) -> dict:
    return frame.get("things", frame) if isinstance(frame, dict) else frame.things


def _t(frame) -> float:
    return frame["t"] if isinstance(frame, dict) else frame.t


def _body(p: dict) -> tuple[float, float, float, float]:
    w = max(p.get("w", 0.3), 0.05)
    lo = p.get("rise", p.get("lift", 0.0))
    return (p["x"] - w / 2, p["x"] + w / 2, lo, lo + max(p.get("h", 0.3), 0.05))


def _gap(hand: list[float], body: tuple[float, float, float, float]) -> float:
    x, h = hand
    dx = max(body[0] - x, 0.0, x - body[1])
    dh = max(body[2] - h, 0.0, h - body[3])
    return (dx * dx + dh * dh) ** 0.5


def _spans(hits: list[tuple[str, float]], step: float) -> list[str]:
    """[(what, t)] -> "what 12.3-12.9 s" runs, in time order."""
    runs: dict[str, list[list[float]]] = {}
    for what, t in hits:
        r = runs.setdefault(what, [])
        if r and t - r[-1][1] <= step * 1.6:
            r[-1][1] = t
        else:
            r.append([t, t])
    out = [(a, f"{what} {a:.1f}-{b:.1f} s" if b > a else f"{what} {a:.1f} s") for what, rs in runs.items() for a, b in rs]
    return [s for _, s in sorted(out)]


def in_hand_problems(frames: list) -> list[str]:
    hits = []
    for f in frames:
        th = _things(f)
        for name, p in th.items():
            if p.get("kind") != "piece" or not p.get("on", True):
                continue
            body = _body(p)
            for who in p.get("in_hands", []):
                a = th.get(who)
                if not a or not a.get("on", True) or not a.get("hands"):
                    continue
                gap = min(_gap(h, body) for h in a["hands"])
                if gap > REACH or abs(a.get("back", 0.0) - p.get("back", 0.0)) > DEPTH:
                    hits.append((f"{name} not in {who}'s hands", _t(f)))
    ts = sorted({_t(f) for f in frames})
    return _spans(hits, min((b - a for a, b in zip(ts, ts[1:], strict=False) if b > a), default=0.1))


def rest_or_fall_problems(frames: list) -> list[str]:
    frames = sorted(frames, key=_t)
    hits = []
    let_go: dict[str, tuple[float, float]] = {}  # piece -> (time, rise) where its fall began
    for f0, f1 in zip(frames, frames[1:], strict=False):
        t0, t1 = _t(f0), _t(f1)
        a_th, b_th = _things(f0), _things(f1)
        for name, b in b_th.items():
            a = a_th.get(name)
            if not a or b.get("kind") != "piece" or not (a.get("on", True) and b.get("on", True)):
                let_go.pop(name, None)
                continue
            if a.get("held_by") or b.get("held_by"):
                let_go.pop(name, None)
                continue
            r0, r1 = a.get("rise", a.get("lift", 0.0)), b.get("rise", b.get("lift", 0.0))
            if abs(b["x"] - a["x"]) > STILL * 3:
                hits.append((f"{name} slides with nobody holding it", t1))
            if r1 - r0 > STILL:
                hits.append((f"{name} rises with nobody holding it", t1))
                let_go.pop(name, None)
            elif r0 - r1 > STILL:
                start = let_go.setdefault(name, (t0, r0))
                dt = t1 - start[0]
                if start[1] - r1 < FALL_SHARE * 0.5 * G * dt * dt:
                    hits.append((f"{name} drifts down slower than a fall", t1))
            else:
                let_go.pop(name, None)
    ts = [_t(f) for f in frames]
    return _spans(hits, min((b - a for a, b in zip(ts, ts[1:], strict=False) if b > a), default=0.1))


def by_hand_problems(frames: list) -> list[str]:
    frames = sorted(frames, key=_t)
    holding: dict[str, list[float]] = {}  # actor -> times it has something in its hands
    for f in frames:
        for p in _things(f).values():
            if p.get("kind") == "piece" and p.get("on", True):
                for who in p.get("in_hands", []):
                    holding.setdefault(who, []).append(_t(f))
    hits = []
    for f0, f1 in zip(frames, frames[1:], strict=False):
        a_th, b_th, t1 = _things(f0), _things(f1), _t(f1)
        for name, b in b_th.items():
            a = a_th.get(name)
            if not a or b.get("kind") != "piece" or not (a.get("on", True) and b.get("on", True)):
                continue
            was, now = a.get("amounts") or {}, b.get("amounts") or {}
            moved = {k: v - was.get(k, v) for k, v in now.items() if abs(v - was.get(k, v)) > 1e-3}
            if not moved:
                continue
            near: list[tuple[float, str]] = []
            for th in (a_th, b_th):
                p = th.get(name, b)
                body = _body({**p, "h": max(p.get("h", 0.3), 0.3)})
                for who, x in th.items():
                    if x.get("kind") == "actor" and x.get("on", True) and x.get("hands") and abs(x.get("back", 0.0) - p.get("back", 0.0)) <= DEPTH:
                        near.append((min(_gap(h, body) for h in x["hands"]), who))
            hand = min(near) if near else (1e9, "")
            what = ", ".join(moved)
            if hand[0] > 2 * REACH:
                hits.append((f"{name}'s {what} changes with no hand at it", t1))
                continue
            took = any(d < 0 for d in moved.values())
            lo, hi = (t1, t1 + CARRY) if took else (t1 - CARRY, t1)
            if not any(lo - 1e-6 <= t <= hi + 1e-6 for t in holding.get(hand[1], [])):
                verb = "takes from" if took else "puts into"
                hits.append((f"{hand[1]} {verb} {name} with nothing in hand", t1))
    ts = [_t(f) for f in frames]
    return _spans(hits, min((b - a for a, b in zip(ts, ts[1:], strict=False) if b > a), default=0.1))
