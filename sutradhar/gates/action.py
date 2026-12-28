"""The action gate: what the characters do, checked on every frame of the film.

The drawing code says what each frame shows (theatre/stage/facts.mjs): who stands where, what each hand
holds, what flies, who acts on whom, and whose shadow falls where. The rules here say what a viewer
would call wrong: an arrow that leaves no bow, a hand that lets go of what it holds, two who turn away
from each other, a shadow that falls towards the light. Lengths are in the figure's own units (`u`), so
a rule means the same in a wide shot and a close one.
"""

from __future__ import annotations

import math
from collections import defaultdict
from statistics import median

from .common import GateResult

LEAVES = 330  # units: how far from the hand a thing first seen in the air may be
OFF_PATH = 8  # degrees between where a flying point points and where it goes
LANDS = 40  # units from the mark, beyond one frame's flight
DRAWS = 60  # units the hand must travel for a body to have done the deed
TOUCHES = 25  # units between two things that touch
ON_THE_BOW = 16  # units an arrow may lie off the bow hand
APART = {"shoot": 1.8, "aim": 1.8, "hurl": 1.2}  # body heights between the two, for what is done from a distance
ONE_GROUND = 0.06  # of a body height
SAME_SIZE = 0.15  # how much two bodies' scale may differ
FACE_CUT = 0.4  # seconds a face may be cut by the frame's edge, or one who is aimed at be out of it
SHADOW = {"lean": 0.03, "strength": 0.05, "foot": 12, "is": 0.8}
POINTED = {"arrow", "trishul", "spear", "sword"}
AT_THE_FACE = {"kneelGrief", "shade", "kneelDrink"}  # poses whose hand belongs at the face
DRAWN_BOW = {"shoot", "shootUp"}

CHECKS = {
    "leaves_the_hand": "an arrow leaves from the bow, a weapon from the hand",
    "hand_empty_after": "the hand is empty after the shot",
    "points_where_it_flies": "an arrow flies point first",
    "reaches_its_mark": "it reaches the one it is aimed at",
    "body_does_the_work": "the body does the shooting, the throw and the blow",
    "faces_uncovered": "nothing crosses a face",
    "room_to_act": "the two stand far enough apart",
    "face_each_other": "they face each other",
    "action_in_the_frame": "whoever acts, whoever it is done to and the weapon are in the frame",
    "one_ground": "feet stand on one ground",
    "light_keeps_its_side": "the light keeps its side",
    "size_holds": "relative size holds",
    "hands_hold": "hands hold what they touch",
    "shadows_belong": "a shadow belongs to its owner",
    "drawn_bow_has_an_arrow": "a drawn bow has an arrow on it",
    "no_half_faces": "no face is cut by the edge of the frame",
    "everyone_placed_is_seen": "everyone put in a shot is seen in it",
}


def _dist(a, b) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _turn(a: float) -> float:
    return abs(math.degrees(math.atan2(math.sin(a), math.cos(a))))


def _to_segment(p, a, b) -> float:
    dx, dy = b[0] - a[0], b[1] - a[1]
    k = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ((dx * dx + dy * dy) or 1)))
    return _dist(p, (a[0] + k * dx, a[1] + k * dy))


def _runs(times: list[float], step: float) -> list[tuple[float, float]]:
    """(start, length) of each unbroken run of frames."""
    out: list[list[float]] = []
    for t in times:
        if out and t - out[-1][1] < step * 1.5:
            out[-1][1] = t
        else:
            out.append([t, t])
    return [(a, b - a + step) for a, b in out]


class _Faults:
    def __init__(self) -> None:
        self.found: dict[str, list[tuple[float, str]]] = defaultdict(list)

    def add(self, rule: str, t: float, why: str) -> None:
        self.found[rule].append((t, why))

    def report(self, g: GateResult, step: float) -> None:
        for rule, says in CHECKS.items():
            bad = sorted(self.found[rule])
            kinds: dict[str, list[float]] = {}
            for t, why in bad:
                kinds.setdefault(why, []).append(t)
            # one line for each stretch of the film, the longest first, so an author knows where to look
            lines = sorted(((n, t, why) for why, ts in kinds.items() for t, n in _runs(ts, step)), reverse=True)
            text = "; ".join(f"{t:.2f} s: {why}" + (f" (for {n:.1f} s)" if n > step * 2 else "") for n, t, why in lines[:6])
            g.add(rule, not bad, says if not bad else text + (f"; and {len(lines) - 6} more" if len(lines) > 6 else ""))


def _in_frame(q: dict, size, point=None) -> bool:
    """Whether a figure's face, or a stage point near it, is inside the frame."""
    (x, y), k = q["seen"]["head"], q["seen"]["r"] / (q["r"] or 1)
    if point:
        x, y = x + (point[0] - q["head"][0]) * k, y + (point[1] - q["head"][1]) * k
    return 0 <= x <= size[0] and 0 <= y <= size[1]


def _aim_is_seen(q: dict, figures: list[dict], size) -> str | None:
    """What is missing from the picture when `q` draws a bow: the bow, or the one aimed at."""
    side = next((s for s, held in q["holds"].items() if held == "bow"), None)
    if side and not _in_frame(q, size, q["hands"][side]):
        return f"{q['id']} takes aim and the bow is outside the frame"
    before = [o for o in figures if o is not q and (o["x"] - q["x"]) * q["dir"] > 0]
    if before and not any(_in_frame(o, size) for o in before):
        return f"{q['id']} takes aim at {before[0]['id']}, who is outside the frame"
    return None


def gate_action(facts: dict) -> GateResult:
    g, bad = GateResult("action"), _Faults()
    size, step = facts["size"], 1 / facts["fps"]
    frames, shots = facts["frames"], facts["shots"]
    pull: dict[tuple, list] = defaultdict(list)
    last: dict[str, tuple[int, dict, float]] = {}
    side: dict[str, tuple[int, int]] = {}
    cut: dict[tuple, list[float]] = defaultdict(list)
    empty: dict[tuple, list[float]] = defaultdict(list)
    unseen: dict[tuple, list[float]] = defaultdict(list)
    placed: dict[tuple, list[bool]] = defaultdict(list)

    for n, f in enumerate(frames):
        t, who = f["t"], {q["id"]: q for q in f["figures"]}
        before = frames[n - 1] if n and frames[n - 1]["shot"] == f["shot"] else None
        air = [a for a in f["things"] if a["where"] == "air"]
        held = [a for a in f["things"] if a["where"] == "hand"]

        for a in air:
            by, name = who.get(a["by"]), f"{a['by']}'s {a['kind']}"
            unit = (by or who.get(a["to"]) or {"u": 1})["u"]
            fresh = before and not any(b["id"] == a["id"] and b["where"] == "air" for b in before["things"])
            if fresh and by:
                near = min(_dist(a["tip"], h) for h in by["hands"].values())
                if near > LEAVES * unit:
                    bad.add("leaves_the_hand", t, f"{name} starts {near / by['tall']:.1f} body heights from the hand")
                if not any(b["id"] == a["id"] for b in before["things"]):
                    bad.add("hand_empty_after", t, f"{name} flies, and no hand held it")
            if any(h["by"] == a["by"] and h["kind"] == a["kind"] for h in held) and fresh:
                bad.add("hand_empty_after", t, f"{name} flies, and one is still in the hand")
            if a["a"] is not None and a["kind"] in POINTED and _turn(a["a"] - math.atan2(a["v"][1], a["v"][0])) > OFF_PATH:
                bad.add("points_where_it_flies", t, f"{name} does not point along its path")
            for q in f["figures"]:
                if q["id"] != a["by"] and _in_frame(q, size) and _to_segment(q["head"], a["tail"] or a["tip"], a["tip"]) < q["r"]:
                    bad.add("faces_uncovered", t, f"{name} crosses {q['id']}'s face")
            mark, to = a["target"], who.get(a["to"])
            if mark and to and _dist(mark, to["chest"]) > 0.4 * to["tall"]:
                bad.add("reaches_its_mark", t, f"{name} is not aimed at {to['id']}")
            last[a["id"]] = (n, a, unit)

        for a in held:
            by = who.get(a["by"])
            if not by:
                continue
            gap = min(_dist(a["tail"], h) for h in by["hands"].values()) / by["u"]
            if gap > TOUCHES:
                bad.add("hands_hold", t, f"{a['by']}'s {a['kind']} is not in the hand")
            elif a["kind"] == "arrow":
                bow = next((b for b in held if b["kind"] == "bow" and b["by"] == a["by"]), None)
                forward = a["a"] is not None and math.cos(a["a"]) * by["dir"] > 0.95
                if bow and forward and _to_segment(bow["tip"], a["tail"], a["tip"]) > ON_THE_BOW * by["u"]:
                    bad.add("hands_hold", t, f"{a['by']}'s arrow lies off the bow")

        for act in f["acts"]:
            by, to, kind = who.get(act["by"]), who.get(act["to"]), act["kind"]
            if by and kind in ("shoot", "hurl", "strike"):
                pull[(f["shot"], act["by"], kind)].append((t, by))
            if act["mark"]:
                unit = (by or to or {"u": 1})["u"]
                if _dist(act["mark"], act["touch"]) > TOUCHES * unit:
                    bad.add("hands_hold", t, f"{act['by']}'s {kind} does not reach {act['to'] or 'its mark'}")
            if not (by and to):
                continue
            vast = by.get("vast") or to.get("vast")  # one who fills the sky: the other's height is the measure
            gap = abs(by["x"] - to["x"]) / (min(by["tall"], to["tall"]) if vast else (by["tall"] + to["tall"]) / 2)
            if gap < APART.get(kind, 0):
                bad.add("room_to_act", t, f"{by['id']} and {to['id']} stand too close: {APART[kind]} body heights or more to {kind}")
            for q, o in ((by, to), (to, by)):
                if q["dir"] != (1 if o["x"] > q["x"] else -1):
                    bad.add("face_each_other", t, f"{q['id']} is turned away from {o['id']}")
            if abs(by["ground"] - to["ground"]) > ONE_GROUND * to["tall"] and not (by["aloft"] or to["aloft"]):
                bad.add("one_ground", t, f"{by['id']} and {to['id']} do not stand on the same ground")
            if not vast and not 1 - SAME_SIZE <= by["u"] / to["u"] <= 1 + SAME_SIZE:
                bad.add("size_holds", t, f"{max(by, to, key=lambda q: q['u'])['id']} is drawn too big beside {min(by, to, key=lambda q: q['u'])['id']}")
            for q in (by, to):
                if not _in_frame(q, size):
                    bad.add("action_in_the_frame", t, f"{q['id']} is out of the frame during the {kind}")
            if act["mark"] and not _in_frame(by, size, act["mark"]):
                bad.add("action_in_the_frame", t, f"where the {kind} lands is out of the frame")

        armed = {a["by"] for a in held if a["kind"] == "arrow"}
        for q in f["figures"]:
            (x, y), r = q["seen"]["head"], q["seen"]["r"]
            if -r < x < 0.6 * r or size[0] - 0.6 * r < x < size[0] + r or -r < y < 0.6 * r:
                cut[(f["shot"], q["id"])].append(t)
            if q["pose"] not in AT_THE_FACE and any(_dist(h, q["head"]) < 0.8 * q["r"] for h in q["hands"].values()):
                bad.add("faces_uncovered", t, f"{q['id']}'s hand covers the face")
            placed[(f["shot"], q["id"])].append(_in_frame(q, size))
            if q["pose"] in DRAWN_BOW and "bow" in q["holds"].values():
                if q["id"] not in armed:
                    empty[(f["shot"], q["id"])].append(t)
                if why := _aim_is_seen(q, f["figures"], size):
                    unseen[(f["shot"], why)].append(t)
            if f["light"]:
                _shadow(bad, t, q, [s for s in f["shadows"] if s["id"] == q["id"]], f["light"])
                now = 1 if f["light"][0] >= q["x"] else -1
                then = side.get(q["id"])
                if then and then[0] != now and shots[then[1]]["place"] == shots[f["shot"]]["place"]:
                    bad.add("light_keeps_its_side", t, f"the light has changed sides of {q['id']}")
                side[q["id"]] = (now, f["shot"])

    for n, a, unit in last.values():  # where each flight ended, unless the film cut away from it
        after = frames[n + 1] if n + 1 < len(frames) else None
        if after and after["shot"] == frames[n]["shot"] and a["target"] and _dist(a["tip"], a["target"]) - math.hypot(*a["v"]) * step * 1.2 > LANDS * unit:
            bad.add("reaches_its_mark", frames[n]["t"], f"{a['by']}'s {a['kind']} vanishes before it lands")
    for (_, name, kind), seen in pull.items():
        if seen[-1][0] - seen[0][0] < 0.8:  # too short a look to see the whole movement
            continue
        far = [_dist(q["hands"]["B"], q["hands"]["F"]) / q["u"] for _, q in seen]
        if max(far) - min(far) < DRAWS:
            bad.add("body_does_the_work", seen[0][0], f"{name}'s hands do not move to {kind}")
    for (_, name), times in cut.items():
        for t, long in _runs(times, step):
            if long >= FACE_CUT:
                bad.add("no_half_faces", t, f"{name}'s face is cut by the edge of the frame for {long:.1f} s")
    for (_, name), times in empty.items():
        for t, long in _runs(times, step):
            if long >= 0.2:
                bad.add("drawn_bow_has_an_arrow", t, f"{name} draws a bow with no arrow on it, for {long:.1f} s")
    for (_, why), times in unseen.items():
        for t, long in _runs(times, step):
            if long >= FACE_CUT:
                bad.add("action_in_the_frame", t, f"{why}, for {long:.1f} s")
    for (shot, name), inside in placed.items():
        if len(inside) * step >= FACE_CUT and sum(inside) < 0.1 * len(inside):
            bad.add("everyone_placed_is_seen", shots[shot]["t0"], f"{name} stands outside the frame for the whole shot")
    _sizes(bad, frames)
    bad.report(g, step)
    return g


def _shadow(bad: _Faults, t: float, q: dict, mine: list[dict], light) -> None:
    name = q["id"]
    if q["aloft"]:  # in the air: nothing under the feet for a shadow to fall on
        return bad.add("shadows_belong", t, f"{name} is in the air and casts a shadow") if mine else None
    if len(mine) != 1:
        return bad.add("shadows_belong", t, f"{name} has {len(mine) or 'no'} shadow{'s' if len(mine) != 1 else ''}")
    s, d = mine[0], q["x"] - light[0]
    if s.get("story"):  # the story itself is about this shadow
        return None
    if s["of"] != name:
        bad.add("shadows_belong", t, f"{name}'s shadow has the shape of {s['of']}")
    if _dist(s["foot"], (q["x"], q["ground"])) > SHADOW["foot"]:
        bad.add("shadows_belong", t, f"{name}'s shadow has left the feet")
    if s["from"] != (1 if d < 0 else -1):
        bad.add("shadows_belong", t, f"{name}'s shadow falls towards the light")
    if abs(s["lean"] - max(0.3, min(0.6, abs(d) / 900))) > SHADOW["lean"] or abs(s["strength"] - SHADOW["is"]) > SHADOW["strength"]:
        bad.add("shadows_belong", t, f"{name}'s shadow is not cast by this light")
    return None


def _sizes(bad: _Faults, frames: list[dict]) -> None:
    """Two who stand on the same ground keep the same size beside each other all through the film; one who is `vast` has none to keep."""
    seen: dict[tuple, list[tuple[float, float]]] = defaultdict(list)
    for f in frames:
        figures = [q for q in f["figures"] if not q.get("vast")]
        for i, a in enumerate(figures):
            for b in figures[i + 1 :]:
                if a["id"] and b["id"] and a["id"] != b["id"] and abs(a["ground"] - b["ground"]) <= ONE_GROUND * b["tall"]:
                    p, q = sorted((a, b), key=lambda x: x["id"])
                    seen[p["id"], q["id"]].append((f["t"], p["u"] / q["u"]))
    for (p, q), ratios in seen.items():
        usual = median(r for _, r in ratios)
        for t, r in ratios:
            if abs(r / usual - 1) > SAME_SIZE:
                bad.add("size_holds", t, f"{p if r > usual else q} is drawn bigger beside {q if r > usual else p} than in the rest of the film")
