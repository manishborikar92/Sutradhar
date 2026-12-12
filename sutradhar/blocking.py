"""The blocking: who is where, doing what, when (06_blocking.yaml).

A film built on the scene kit is written as data, not code. The blocking places the cast
(archetypes from the look's cast library, dressed for the story), the set (pieces from the set
library), each actor's walks, turns, actions and feelings, the light over the film and the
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

Positions are metres along the ground (x) and up from it (y). This module validates the
document, resolves every time and hands the engine plain numbers (cues.js BLOCKING).
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .documents import FRAMINGS, ShotList, Timeline, read_yaml

FILE = "06_blocking.yaml"
Time = float | str
EASES = ("back", "in", "out", "smooth")
_REF = re.compile(r"^(?P<base>[A-Za-z_][\w:]*(?:#-?\d+)?)\s*(?P<off>[+-]\s*\d+(?:\.\d+)?)?$")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Member(Strict):
    """One of the cast: an archetype from the look's cast library, dressed for this story."""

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
    back: float | None = None  # metres from the camera's front line at the walk's end (toward or away)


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
    enter: Time | None = None  # the look's entrance lands at this time (tholu: pressed onto the cloth)
    z: int = 0  # drawing order among actors at the same depth: higher is in front
    back: float = 0.0  # metres back from the camera's front line (further back: smaller, behind)
    walks: list[Walk] = []
    turns: list[Turn] = []
    acts: list[Act] = []
    feel: list[tuple] = []  # [time, emotion, blend seconds]
    # where the eyes are from a time on: [time, what] with another actor or a set piece's id, or
    # "" to let the feeling place them again. What a character is watching is seen in the eyes.
    looks: list[tuple[Time, str]] = []
    hits: list[Hit] = []
    tremor: float = 0.4  # how much the hide shivers on its sticks
    lag: float = 0.06  # how far the hands trail the body (seconds)
    # story state the stage reports for the film's measured requirements, keyed over time:
    # {name: [[time, value], ...]} (a number eases between keys; anything else holds until the next)
    state: dict[str, list[tuple[Time, float | str | bool]]] = {}


class Piece(BaseModel):
    """A set piece from the look's set library (its kit's SET; the blocking gate checks the kind).
    Extra fields go to the piece (h, w, seed, dye ...)."""

    model_config = ConfigDict(extra="allow")
    kind: str
    id: str = ""  # the name the film's story model knows it by (bind it in `binds` if it differs)
    x: float = 0.0
    y: float = 0.0
    back: float | list = 0.0  # metres back from the camera's front line; keyed [[t, metres], ...] to move
    on: tuple[Time, Time] | None = None
    # carried by actors: [[from, to, [actor, ...]], ...]. Between those times the piece goes where
    # its carriers go (between them), so a carried thing never drifts out of the hands holding it.
    carried: list[tuple[Time, Time, list[str]]] = []
    # a rope on it pulled by an actor: [[from, to, actor], ...]; the rope runs to that actor's hands
    pulled: list[tuple[Time, Time, str]] = []


class SkyBody(Strict):
    body: Literal["sun", "moon"]
    path: list[tuple[Time, float, float | str]]  # [t, screen x, screen y or "set"]
    r: float = 80.0  # screen px


class Light(Strict):
    at: tuple[float, float] = (540.0, 720.0)  # where the key light is, on the screen (tholu: the lamp)
    keys: list[tuple[Time, float, float]]  # [t, dim, warm]
    flutter: list[Time] = []  # times the light gutters


class CameraKey(Strict):
    t: Time
    on: str | list[float] | dict  # an actor, [x, y] metres, {actor, y} or {mid: [a, b], y}
    framing: Literal[FRAMINGS] | None = None  # type: ignore[valid-type]
    metres: float | None = None  # world height in the frame (instead of framing)
    eyeline: float = 960.0
    hold: bool = False
    roll: float = 0.0
    whip: bool = False  # the move into this key is a quick pan: fast, short (camera.js WHIP_MAX), streaked


class Camera(Strict):
    seed: int = 1
    breathe: float = 1.0
    takes: dict[str, list[CameraKey]] = {}  # take id -> keys; a take left out follows 04_shots.yaml


class Depth(Strict):
    focal: float = 7.0  # metres: how fast things shrink with depth (smaller is a wider lens)
    eye: float = 1.6  # metres: the eye line things shrink toward


class Blocking(Strict):
    look: str  # the look's kit draws it (engine/looks/<look>/kit.js); the bible's look
    params: dict = {}  # the look's own settings for this film (each kit documents its own)
    backdrop: dict = {}  # the far scenery, in the look's terms (tholu: hills dye, base, roll, ridge)
    ground: dict = {}  # the ground, in the look's terms (dye ...)
    sky: list[SkyBody] = []
    light: Light = Field(default_factory=lambda: Light(keys=[(0.0, 0.1, 0.4), ("end", 0.1, 0.4)]))
    cast: dict[str, Member]
    set: list[Piece] = []
    actors: dict[str, Actor] = {}
    camera: Camera = Field(default_factory=Camera)
    post: dict = {"fadeIn": 0.3, "fadeOut": 1.4}
    depth: Depth = Field(default_factory=Depth)
    # the scene query layer (docs/QUALITY.md): the film's model ids that the stage names differently,
    # model groups as the actors in them, and how far a voice carries in open air (metres)
    binds: dict[str, str] = {}
    groups: dict[str, list[str]] = {}
    hearing: float = 25.0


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


def _seen(b: Blocking, who: str, what: str) -> str:
    """The target of an actor's look: another actor or a set piece by id (or "" for none)."""
    if what and what != who and (what in b.actors or any(p.id == what for p in b.set)):
        return what
    if what:
        raise ValueError(f"{who} looks at {what!r}: name another actor or a set piece's id")
    return ""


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
            walks.append({"to": w.to, "strikes": strikes, "lift": w.lift, "stance": w.stance, "swing": w.swing, "back": w.back})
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
            "back": a.back,
            "walks": walks,
            "turns": sorted([[T(x.t), 1 if x.to == "right" else -1, x.dur] for x in a.turns]),
            "acts": acts,
            "feel": sorted([[T(f[0]), f[1], *(f[2:3] or [0.5])] for f in a.feel], key=lambda f: f[0]),
            "looks": sorted([[T(t), _seen(b, name, what)] for t, what in a.looks], key=lambda k: k[0]),
            "hits": [[T(h.t), h.px, h.dur] for h in a.hits],
            "tremor": a.tremor,
            "lag": a.lag,
            "state": {k: [[T(x[0]), x[1]] for x in v] for k, v in a.state.items()},
        }
    cams = {tid: [{**k.model_dump(exclude_none=True), "t": T(k.t)} for k in keys] for tid, keys in b.camera.takes.items()}
    return {
        "look": b.look,
        "params": b.params,
        "backdrop": b.backdrop,
        "ground": b.ground,
        "sky": [{"body": s.body, "r": s.r, "path": [{"t": T(p[0]), "x": p[1], "y": p[2]} for p in s.path]} for s in b.sky],
        "light": {"at": list(b.light.at), "keys": [[T(k[0]), k[1], k[2]] for k in b.light.keys], "flutter": [T(x) for x in b.light.flutter]},
        "cast": {n: m.model_dump() for n, m in b.cast.items()},
        "set": [
            {
                **p.model_dump(exclude={"on", "carried", "pulled"}),
                "on": span(p.on),
                "carried": [[T(a), T(z), list(w)] for a, z, w in p.carried],
                "pulled": [[T(a), T(z), w] for a, z, w in p.pulled],
            }
            for p in b.set
        ],
        "actors": actors,
        "camera": {"seed": b.camera.seed, "breathe": b.camera.breathe, "takes": cams},
        "post": b.post,
        "depth": b.depth.model_dump(),
        "binds": b.binds,
        "groups": b.groups,
        "hearing": b.hearing,
    }
