"""The blocking: who is where, doing what, when (06_blocking.yaml).

A film built on the scene kit is written as data, not code. The blocking places the cast
(archetypes from the house look's cast library, engine/look/cast.js, dressed for the story), the
set (pieces from its set library), each actor's walks, turns, actions and feelings, the light over the film and the
camera inside each take. engine/kit/stage.js turns it into the picture. scene.js keeps only the
film's signature moments: the few beats no library move can play (an axe meeting a trunk, a soul
pulled out in a noose).

Every time may be written as the timeline names it, so blocking moves with the music:

    12.5               seconds
    collapse           a cue in 05_timeline.yaml (or episode.yaml cues)
    collapse+0.4       a cue and an offset in seconds
    stamp:father#0     the first stamp event whose who is father (#-1 is the last)
    clack#2-0.1        the third clack by anyone, 0.1 s before it
    shot:door          the start of a take in 04_shots.yaml
    end                the end of the film

Positions are metres along the ground (x), up from it (y) and back from the front of the stage
(depth: an actor's `lane`, a set piece's `d`, a pond's `near` and `far`; 0 is the line the picture was drawn on
before depth, farther is smaller and higher toward the horizon, engine/world.js). This module validates the
document, resolves every time and hands the engine plain numbers (cues.js BLOCKING).
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .documents import FRAMINGS, ShotList, Timeline, read_yaml

FILE = "06_blocking.yaml"
Time = float | str
EASES = ("back", "in", "out", "smooth")
_REF = re.compile(r"^(?P<base>[A-Za-z_][\w:]*(?:#-?\d+)?)\s*(?P<off>[+-]\s*\d+(?:\.\d+)?)?$")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Member(Strict):
    """One of the cast: an archetype from the cast library (engine/look/cast.js), dressed for this story."""

    archetype: str
    name: str = ""  # the name on the model sheet (in the film's script, e.g. Devanagari)
    dress: dict = {}  # fields that replace the archetype's: cloth, border, skin, crown, height ...


class Walk(Strict):
    to: float  # metres along the ground
    steps: str | list[Time] = ""  # "step:hero" (events) or a list of heel-strike times
    between: tuple[Time, Time] | None = None  # only the step events inside this window
    lift: float = 0.07  # metres a swinging foot rises
    stance: float = 0.08  # metres from the root to each foot when standing
    swing: bool = True  # arms swing with the stride


class Turn(Strict):
    t: Time
    to: Literal["left", "right"]
    dur: float = 0.5


class Act(BaseModel):
    """A key of the body: a named pose (puppet.js POSES) and any pose fields on top of it
    (head, lean, handF, handB, jaw, browUp ...). The pose is reached over dur seconds."""

    model_config = ConfigDict(extra="allow")
    t: Time
    pose: str = "stand"
    dur: float = 0.45
    ease: Literal[EASES] = "back"  # type: ignore[valid-type]


class Hit(Strict):
    t: Time
    px: float = 10.0  # how far the body jolts down, in local units
    dur: float = 0.2


class Actor(Strict):
    x: float  # where the actor starts, metres
    face: Literal["left", "right"] = "right"
    on: tuple[Time, Time] | None = None  # on stage only between these (a soft 0.3 s fade at each end)
    enter: Time | None = None  # the entrance lands at this time (lifted from the dark, then sharp)
    z: int = 0  # drawing order: higher is in front
    walks: list[Walk] = []
    turns: list[Turn] = []
    acts: list[Act] = []
    feel: list[tuple] = []  # [time, emotion, blend seconds]
    hits: list[Hit] = []
    tremor: float = 0.4  # how much the hide shivers on its sticks
    lag: float = 0.06  # how far the hands trail the body (seconds)
    life: float = 1.0  # breathing and weight shift while it stands still (0: a body with no life in it)
    lane: float = Field(0.0, ge=-2.0, le=40.0)  # depth on the stage floor, metres (0: the old picture's line)
    lanes: list[tuple[Time, float, float]] = []  # [t, depth, seconds]: walks into another lane
    wade: bool = False  # stands in the water: the lake closes over the legs
    touching: list[tuple[Time, Time, str]] = []  # [from, to, other actor]: hand on hand, a body held


class Piece(BaseModel):
    """A set piece from the set library (engine/look/kit.js SET; the blocking gate checks the kind).
    Extra fields go to the piece (h, w, seed, dye ...)."""

    model_config = ConfigDict(extra="allow")
    kind: str
    x: float = 0.0
    y: float = 0.0
    on: tuple[Time, Time] | None = None
    d: float = Field(0.0, ge=-5.0, le=60.0)  # depth on the stage floor, metres


class SkyBody(Strict):
    body: Literal["sun", "moon"]
    path: list[tuple[Time, float, float | str]]  # [t, screen x, screen y or "set"]
    r: float = 80.0  # screen px


class Light(Strict):
    at: tuple[float, float] = (540.0, 720.0)  # where the lamp is on the screen: its glow rises behind the hills at x
    keys: list[tuple[Time, float, float]]  # [t, dim, warm]
    flutter: list[Time] = []  # times the light gutters


class CameraKey(Strict):
    t: Time
    on: str | list[float] | dict  # an actor, [x, y] metres, {actor, y, dx}, {actor, level, dx} or {mid: [a, b], y}
    framing: Literal[FRAMINGS] | None = None  # type: ignore[valid-type]
    metres: float | None = None  # world height in the frame (instead of framing)
    eyeline: float = 960.0
    hold: bool = False
    roll: float = 0.0


class Camera(Strict):
    seed: int = 1
    breathe: float = 1.0
    takes: dict[str, list[CameraKey]] = {}  # take id -> keys; a take left out follows 04_shots.yaml


class Motion(Strict):
    """How the characters are drawn in time. step: hold each drawing this many frames (1 on
    ones, 2 on twos), overriding the kit's MOTION.step for this film; ones: spans of fast
    action drawn on ones whatever the step, so a leap or a strike never stutters."""

    step: int | None = Field(default=None, ge=1, le=4)
    ones: list[tuple[Time, Time]] = []


class Backdrop(Strict):
    """The far scenery (engine/look/vista.js vista on earth; engine/look/set.js hills at sea)."""

    height: float = Field(default=1.0, ge=0.0, le=2.0)  # the mountains' scale (0: none)
    ridge: bool | None = None  # the forested hills (at sea a low dark ridge; default: on, off at sea)
    bushes: bool | None = None  # the tree line and far bushes (default: on, off at sea)


class Pond(Strict):
    """A lake lying on the floor between its near and far shores (engine/look/vista.js lake)."""

    x0: float  # metres along the ground where the water begins
    x1: float  # and ends
    near: float = Field(default=2.0, ge=0.0, le=40.0)  # depth of the near shore, metres
    far: float = Field(default=12.0, le=60.0)  # depth of the far shore, metres
    dye: str | list[float] | None = None  # the water's colour (a palette name or [r, g, b])
    lotus: int = Field(default=6, ge=0, le=20)  # lotus pads on it
    seed: int = 41

    @model_validator(mode="after")
    def _shores(self):
        if self.far < self.near + 1:
            raise ValueError(f"the far shore ({self.far}) must lie at least 1 m beyond the near shore ({self.near})")
        return self


class Air(Strict):
    """How much air the stage has (engine/look/air.js): 0 is none, 1 the house default, 2 heavy."""

    fog: float = Field(default=1.0, ge=0.0, le=2.0)
    dust: float = Field(default=1.0, ge=0.0, le=2.0)
    rays: float = Field(default=1.0, ge=0.0, le=2.0)
    motes: float = Field(default=1.0, ge=0.0, le=2.0)


class Ground(Strict):
    """The ground (engine/look/vista.js floor on earth, engine/look/set.js sea)."""

    kind: Literal["earth", "sea"] = "earth"
    dye: str | list[float] | None = None  # a palette name (engine/look/look.js PAL) or [r, g, b]
    flow: Literal[-1, 1] = -1  # the sea: waves roll left (-1) or right (1)
    swell: float = Field(default=1.0, ge=0.0, le=3.0)  # the sea: how high the waves stand
    pond: list[Pond] = []  # earth: lakes lying on the floor


class Blocking(Strict):
    backdrop: Backdrop = Field(default_factory=Backdrop)
    ground: Ground = Field(default_factory=Ground)
    air: Air = Field(default_factory=Air)
    sky: list[SkyBody] = []
    light: Light = Field(default_factory=lambda: Light(keys=[(0.0, 0.1, 0.4), ("end", 0.1, 0.4)]))
    cast: dict[str, Member]
    set: list[Piece] = []
    actors: dict[str, Actor] = {}
    camera: Camera = Field(default_factory=Camera)
    post: dict = {"fadeIn": 0.3, "fadeOut": 1.4}
    motion: Motion = Field(default_factory=Motion)


def load(edir: Path) -> Blocking | None:
    """The episode's blocking, or None when it has none (a film drawn entirely in scene.js)."""
    p = edir / FILE
    if not p.exists():
        return None
    data = read_yaml(p.read_text(encoding="utf-8")) or {}
    try:
        return Blocking(**data)
    except Exception as e:
        raise ValueError(f"{FILE}: {e}") from e


class Times:
    """Resolves the blocking's time references against the timeline and the shot list."""

    def __init__(self, tl: Timeline, shots: ShotList | None, duration: float, cues: dict | None = None):
        self.cues = {**(cues or {}), **tl.cues}
        self.events = tl.events
        self.shots = {s.id: s.start for s in (shots.shots if shots else [])}
        self.duration = duration

    def __call__(self, v: Time) -> float:
        if isinstance(v, (int, float)):
            return float(v)
        s = str(v).strip()
        try:
            return float(s)
        except ValueError:
            pass
        mo = _REF.match(s.replace(" ", ""))
        if not mo:
            raise ValueError(f"time {v!r}: write seconds, a cue, cue+0.4, type:who#n or shot:id")
        base, off = mo.group("base"), float(mo.group("off") or 0)
        return round(self._base(base) + off, 6)

    def _base(self, b: str) -> float:
        if b == "end":
            return self.duration
        if b.startswith("shot:"):
            if b[5:] not in self.shots:
                raise ValueError(f"no take {b[5:]!r} in 04_shots.yaml")
            return self.shots[b[5:]]
        if b in self.cues and "#" not in b and ":" not in b:
            return float(self.cues[b])
        n = 0
        if "#" in b:
            b, k = b.split("#")
            n = int(k)
        typ, _, who = b.partition(":")
        ts = self.select(typ, who)
        if not ts:
            raise ValueError(f"no cue or {typ!r} event{' by ' + who if who else ''} on the timeline")
        if not -len(ts) <= n < len(ts):
            raise ValueError(f"{typ}{':' + who if who else ''}#{n}: only {len(ts)} such events")
        return ts[n]

    def select(self, typ: str, who: str = "", window: tuple[float, float] | None = None) -> list[float]:
        ts = sorted(e.t for e in self.events if e.type == typ and (not who or e.who == who))
        if window:
            ts = [t for t in ts if window[0] <= t <= window[1]]
        return ts


def staged_in_depth(b: Blocking) -> bool:
    """Does the blocking stage in depth (an actor's `lane` or `lanes`, a set piece's `d`)? One written
    before the stage had depth has its cast always in front of its set, so its set takes no room on
    the floor (engine/kit/stage.js solidsAt)."""
    return any({"lane", "lanes"} & a.model_fields_set for a in b.actors.values()) or any("d" in p.model_fields_set for p in b.set)


def resolve(b: Blocking, tl: Timeline, shots: ShotList | None, duration: float, cues: dict | None = None) -> dict:
    """The blocking with every time in seconds: what the engine reads (cues.js BLOCKING)."""
    T = Times(tl, shots, duration, cues)
    span = lambda w: [T(w[0]), T(w[1])] if w else None  # noqa: E731
    actors = {}
    for name, a in b.actors.items():
        walks = []
        for w in a.walks:
            if isinstance(w.steps, list):
                strikes = [T(x) for x in w.steps]
            else:
                typ, _, who = (w.steps or f"step:{name}").partition(":")
                strikes = T.select(typ, who, tuple(span(w.between)) if w.between else None)
            walks.append({"to": w.to, "strikes": strikes, "lift": w.lift, "stance": w.stance, "swing": w.swing})
        acts = []
        for k in a.acts:
            mods = {f: v for f, v in (k.model_extra or {}).items()}
            acts.append([T(k.t), k.pose, mods, k.dur, k.ease])
        acts.sort(key=lambda k: k[0])
        actors[name] = {
            "x": a.x,
            "face": 1 if a.face == "right" else -1,
            "on": span(a.on),
            "enter": T(a.enter) if a.enter is not None else None,
            "z": a.z,
            "walks": walks,
            "turns": sorted([[T(x.t), 1 if x.to == "right" else -1, x.dur] for x in a.turns]),
            "acts": acts,
            "feel": sorted([[T(f[0]), f[1], *(f[2:3] or [0.5])] for f in a.feel], key=lambda f: f[0]),
            "hits": [[T(h.t), h.px, h.dur] for h in a.hits],
            "tremor": a.tremor,
            "lag": a.lag,
            "life": a.life,
            "lane": a.lane,
            "lanes": [[T(x[0]), x[1], x[2]] for x in a.lanes],
            "wade": a.wade,
            "touching": [[T(x[0]), T(x[1]), x[2]] for x in a.touching],
        }
    cams = {tid: [{**k.model_dump(exclude_none=True), "t": T(k.t)} for k in keys] for tid, keys in b.camera.takes.items()}
    return {
        "depth": staged_in_depth(b),
        "backdrop": b.backdrop.model_dump(exclude_none=True),
        "ground": b.ground.model_dump(exclude_none=True),
        "air": b.air.model_dump(),
        "sky": [{"body": s.body, "r": s.r, "path": [{"t": T(p[0]), "x": p[1], "y": p[2]} for p in s.path]} for s in b.sky],
        "light": {"at": list(b.light.at), "keys": [[T(k[0]), k[1], k[2]] for k in b.light.keys], "flutter": [T(x) for x in b.light.flutter]},
        "cast": {n: m.model_dump() for n, m in b.cast.items()},
        "set": [{**p.model_dump(exclude={"on"}), "on": span(p.on)} for p in b.set],
        "actors": actors,
        "camera": {"seed": b.camera.seed, "breathe": b.camera.breathe, "takes": cams},
        "post": b.post,
        "motion": {"step": b.motion.step, "ones": [span(o) for o in b.motion.ones]},
    }
