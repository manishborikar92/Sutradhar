"""The scene query layer: answers the check language's predicates from what the stage reports.

The engine reports, for each probed frame, where every named thing on the stage is (a snapshot,
written by engine/kit/stage.js `window.__scene(t)`):

    {t, shot, cut, light: {dim, warm}, hearing,
     things: {name: {kind: actor|piece, on, x, back, lift, w, d, h, face, eye, eyes_open,
                     v, solid, box: [x0, y0, x1, y1], solid_box: [...] | null, state: {...}}}}

x is metres along the ground, back is metres away from the camera's front line, lift and h are
metres up from the ground; box is the thing's rectangle on the 1080 x 1920 screen and solid_box
the part of a set piece that hides what is behind it. Everything here is geometry on those
numbers: who can see whom, what the camera shows, who is near enough to hear. Nothing here knows
any story; a film's model ids reach the stage's names through the blocking (`binds` and
`groups`), and an id the stage does not have is reported as not measured.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

from .checks import AUDIENCE_ID, Call, NotMeasured

W, H = 1080.0, 1920.0
FOV = math.radians(100)  # half of a character's field of view around where they face
LIT = 0.75  # a scene darker than this (light dim) hides what is not lit by a lamp
MOVING = 0.05  # metres a second
VISIBLE_SHARE = 0.3  # the share of a thing that must show for the camera to show it
SAMPLES = (0.15, 0.4, 0.65, 0.9)  # heights on a thing that sight lines are drawn to
COVER_SHARE = 0.9  # the share of the frame a thing must fill to hide a jump of the camera behind it
# sound in space: where a sound's source is on the stage sets its pan and how loud it is
PAN_WIDTH = 0.8  # the pan of a source at the frame's edge (beyond it, the pan stays there)
REF_PPM = 1920 / 2.6  # screen pixels per metre at a full-figure framing: a source there plays at its own gain
NEAR_EXP = 0.35  # how fast loudness follows apparent size (nearer or closer framing is louder)
NEAR_RANGE = (0.35, 1.35)  # the quietest and loudest a source gets from its distance alone
OFF_FALL = 1.5  # how fast a source off the frame fades, per frame width it is outside
MUFFLE = 0.7  # a source behind something solid, in frame, is heard through it


def _seg_box(p0, p1, box) -> bool:
    """Does the segment p0-p1 (x, back, up) pass through the box ((x0, x1), (b0, b1), (u0, u1))?"""
    t0, t1 = 0.0, 1.0
    for i in range(3):
        d = p1[i] - p0[i]
        lo, hi = box[i]
        if abs(d) < 1e-9:
            if p0[i] < lo or p0[i] > hi:
                return False
            continue
        a, b = (lo - p0[i]) / d, (hi - p0[i]) / d
        if a > b:
            a, b = b, a
        t0, t1 = max(t0, a), min(t1, b)
        if t0 > t1:
            return False
    return t1 > 1e-6 and t0 < 1 - 1e-6


def _box3(th: dict) -> tuple:
    w, d = th.get("w", 0.5), th.get("d", 0.5)
    return ((th["x"] - w / 2, th["x"] + w / 2), (th["back"] - d / 2, th["back"] + d / 2), (th.get("lift", 0.0), th.get("lift", 0.0) + th["h"]))


def _overlap(a, b) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


class Snapshot:
    """One probed frame of the stage, with the film's names bound to the stage's."""

    def __init__(self, data: dict, binds: dict[str, str] | None = None, groups: dict[str, list[str]] | None = None):
        self.t = data["t"]
        self.things = data.get("things", {})
        self.light = data.get("light", {})
        self.cut = bool(data.get("cut", False))
        self.hearing = float(data.get("hearing", 25.0))
        self.binds = binds or {}
        self.groups = groups or {}

    # ---- names
    def members(self, name: str) -> list[dict]:
        if name in self.groups:
            out = [self.thing(n) for n in self.groups[name]]
            return [x for x in out if x]
        th = self.thing(name)
        return [th] if th else []

    def thing(self, name: str) -> dict | None:
        return self.things.get(self.binds.get(name, name))

    def need(self, name: str) -> list[dict]:
        ms = self.members(name)
        if not ms:
            raise NotMeasured(f"{name!r} is not on the stage (bind it in the blocking)")
        return ms

    # ---- the camera
    def in_frame(self, th: dict) -> bool:
        b = th.get("box")
        return bool(th.get("on")) and b is not None and _overlap(b, (0, 0, W, H))

    def shown_share(self, th: dict) -> float:
        """How much of th the camera shows: the share of its box inside the frame and not behind
        a nearer piece's solid part."""
        if not self.in_frame(th):
            return 0.0
        x0, y0, x1, y1 = th["box"]

        def nearer(o: dict) -> bool:  # drawn over th: closer to the camera, or a later piece at its depth
            later = o["kind"] == "piece" and th["kind"] == "piece" and o.get("order", 0) > th.get("order", 0)
            return o["back"] < th["back"] - 1e-6 or (abs(o["back"] - th["back"]) <= 1e-6 and later)

        covers = [o["solid_box"] for o in self.things.values() if o is not th and o.get("on") and o.get("solid_box") and nearer(o)]
        n = shown = 0
        for i in range(6):
            for j in range(6):
                px, py = x0 + (x1 - x0) * (i + 0.5) / 6, y0 + (y1 - y0) * (j + 0.5) / 6
                n += 1
                if 0 <= px <= W and 0 <= py <= H and not any(c[0] <= px <= c[2] and c[1] <= py <= c[3] for c in covers):
                    shown += 1
        return shown / n

    def frame_share(self, th: dict) -> float:
        """How much of the frame th fills (its solid part for a set piece): a hidden jump of the
        camera needs it to fill nearly all of it."""
        b = th.get("solid_box") or th.get("box")
        if not th.get("on") or b is None:
            return 0.0
        n = inside = 0
        for i in range(12):
            for j in range(20):
                px, py = W * (i + 0.5) / 12, H * (j + 0.5) / 20
                n += 1
                inside += b[0] <= px <= b[2] and b[1] <= py <= b[3]
        return inside / n

    def sound_from(self, th: dict) -> tuple[float, float]:
        """(gain factor, pan) for a sound that comes from th, heard where the camera is: panned to
        where th is across the frame, louder the larger it appears (nearer, or framed closer),
        fading once it is off the frame, and muffled behind something solid."""
        x0, y0, x1, y1 = th["box"]
        pan = max(-1.0, min(1.0, ((x0 + x1) / 2 - W / 2) / (W / 2))) * PAN_WIDTH
        ppm = (y1 - y0) / max(th.get("h", 1.0), 0.05)
        k = min(NEAR_RANGE[1], max(NEAR_RANGE[0], (ppm / REF_PPM) ** NEAR_EXP))
        off = max(0.0, -x1, x0 - W, -y1, y0 - H) / W
        k /= 1 + OFF_FALL * off
        if (
            self.in_frame(th)
            and self.shown_share(th) < 0.5
            and any(o.get("solid") and o.get("on") and o["back"] < th["back"] for o in self.things.values() if o is not th)
        ):
            k *= MUFFLE
        return k, pan

    def visible(self, th: dict) -> bool:
        if self.light.get("dim", 0) > LIT and not th.get("lit_by_lamp"):
            return False
        return self.shown_share(th) >= VISIBLE_SHARE

    # ---- in the world
    def clear_line(self, a: dict, b: dict) -> bool:
        """Is any of b in a clear line from a's eyes, past every solid set piece?"""
        eye = (a["x"], a["back"], a.get("lift", 0.0) + a.get("eye", a["h"] * 0.92))
        solids = [_box3(o) for o in self.things.values() if o is not a and o is not b and o.get("on") and o.get("solid")]
        for f in SAMPLES:
            p = (b["x"], b["back"], b.get("lift", 0.0) + b["h"] * f)
            if not any(_seg_box(eye, p, box) for box in solids):
                return True
        return False

    def in_view(self, a: dict, b: dict) -> bool:
        dx, db = b["x"] - a["x"], b["back"] - a["back"]
        if math.hypot(dx, db) < 0.3:
            return True
        ang = math.atan2(db, dx * a.get("face", 1))
        return abs(ang) <= FOV

    def sees1(self, a: dict, b: dict) -> bool:
        if not (a.get("on") and b.get("on")) or a.get("kind") != "actor" or not a.get("eyes_open", True):
            return False
        if self.light.get("dim", 0) > LIT and not b.get("lit_by_lamp"):
            return False
        return self.in_view(a, b) and self.clear_line(a, b)

    def distance1(self, a: dict, b: dict) -> float:
        return math.hypot(b["x"] - a["x"], b["back"] - a["back"])

    def hears1(self, a: dict, b: dict) -> bool:
        if not (a.get("on") and b.get("on")):
            return False
        walls = sum(
            1
            for o in self.things.values()
            if o is not a and o is not b and o.get("on") and o.get("solid") and _seg_box((a["x"], a["back"], 1.0), (b["x"], b["back"], 1.0), _box3(o))
        )
        return self.distance1(a, b) <= self.hearing / (2**walls)


class ProbeFacts:
    """Facts from the probed stage: a snapshot per probed frame (see Snapshot)."""

    def __init__(self, frames: list[dict], binds: dict[str, str] | None = None, groups: dict[str, list[str]] | None = None, step: float | None = None):
        self.frames = sorted((Snapshot(f, binds, groups) for f in frames), key=lambda s: s.t)
        if not self.frames:
            raise ValueError("no probed frames")
        ts = [s.t for s in self.frames]
        self.step = step or (min((b - a for a, b in zip(ts, ts[1:], strict=False) if b > a), default=1 / 30))

    @classmethod
    def load(cls, path: Path, binds=None, groups=None) -> ProbeFacts:
        d = json.loads(Path(path).read_text(encoding="utf-8"))
        return cls(d.get("scene") or d.get("frames") or [], binds, groups)

    def times(self, t0: float, t1: float) -> list[float]:
        return [s.t for s in self.frames if t0 - 1e-6 <= s.t <= t1 + 1e-6]

    def at(self, t: float) -> Snapshot:
        best = min(self.frames, key=lambda s: abs(s.t - t))
        if abs(best.t - t) > self.step * 1.5:
            raise NotMeasured(f"no probed frame near {t:.2f} s")
        return best

    def value(self, call: Call, t: float):
        s = self.at(t)
        p, a = call.pred, call.args
        if p == "cut":
            return s.cut
        if p in ("sees", "hears") and a[0] == AUDIENCE_ID:
            ms = s.need(a[1])
            return any(s.visible(x) for x in ms) if p == "sees" else any(x.get("on") for x in ms)
        if p in ("in_frame", "visible", "size", "screen_x", "screen_y", "lit", "moving"):
            ms = s.need(a[0])
            if p == "in_frame":
                return any(s.in_frame(x) for x in ms)
            if p == "visible":
                return any(s.visible(x) for x in ms)
            if p == "lit":
                return s.light.get("dim", 0) <= LIT or any(x.get("lit_by_lamp") for x in ms)
            if p == "moving":
                return any(abs(x.get("v", 0.0)) > MOVING for x in ms)
            shown = [x for x in ms if s.in_frame(x)]
            if not shown:
                return 0.0 if p == "size" else None
            box = (min(x["box"][0] for x in shown), min(x["box"][1] for x in shown), max(x["box"][2] for x in shown), max(x["box"][3] for x in shown))
            if p == "size":
                return (min(box[3], H) - max(box[1], 0)) / H
            return ((box[0] + box[2]) / 2 / W) if p == "screen_x" else ((box[1] + box[3]) / 2 / H)
        if p == "state":
            ms = s.need(a[0])
            for x in ms:
                if a[1] in x.get("state", {}):
                    return x["state"][a[1]]
            raise NotMeasured(f"{a[0]} has no keyed {a[1]!r} on the stage")
        A, B = s.need(a[0]), s.need(a[1])
        if p == "sees":
            return any(s.sees1(x, y) for x in A for y in B)
        if p == "line_of_sight":
            return any(s.clear_line(x, y) for x in A for y in B)
        if p == "faces":
            return any(abs(y["x"] - x["x"]) < 0.05 or (y["x"] - x["x"]) * x.get("face", 1) > 0 for x in A for y in B)
        if p == "hears":
            return any(s.hears1(x, y) for x in A for y in B)
        if p == "distance":
            return min(s.distance1(x, y) for x in A for y in B)
        raise NotMeasured(f"{p} is not measured by the stage")
