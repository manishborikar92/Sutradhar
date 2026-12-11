"""Studio v2 production folder: the documents each studio role hands to the next.

An episode made the v2 way has, next to episode.yaml / scene.js / score.py:

    00_brief.yaml        Producer          what we are making and the limits
    01_story/beats.yaml  Story Writer      logline, three structures, arc, beat sheet, facts
    01_story/*.md        Story Writer      research and treatment (free text)
    02_bible.yaml        Creative Director look, references, palette, camera grammar, sound palette
    03_art/              Art Director      color_script.png, model_sheet.png, style frames (generated)
    04_shots.yaml        Cinematographer   shot list with framing, angle, move and why
    05_timeline.yaml     Music Director    tempo grid, sections, cues, events, texts, silences, bridges

The timeline is the single source of truth for time: scene.js receives it through the
generated cues.js (CUES, TIMELINE) and score.py receives the same object.

An episode without 00_brief.yaml is a legacy studio episode and skips the v2 gates.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, Field, model_validator

FRAMINGS = ("ews", "ws", "fs", "ms", "mcu", "cu", "ecu", "insert")
ANGLES = ("eye", "low", "high", "top", "ots", "dutch")
MOVES = ("static", "push", "pull", "pan", "tilt", "track", "crane", "zoom", "handheld", "rack", "whip", "orbit")
# "lamp" and "cloth" are the tholu look's own transitions (looks/tholu/look.js transitions)
TRANSITIONS = ("cut", "dissolve", "flash", "whip", "dip", "look", "lamp", "cloth")


class Brief(BaseModel):
    slug: str
    topic: str
    language: str = "hi"
    duration: float = Field(gt=3, le=180)
    fps: int = 30
    voice: bool = False
    audience: str = ""
    must_have: list[str] = []
    limits: list[str] = []


class Structure(BaseModel):
    name: str
    summary: str


class Beat(BaseModel):
    t: float
    end: float
    beat: str
    emotion: float = Field(ge=-1, le=1, default=0.0)  # valence
    intensity: float = Field(ge=0, le=1, default=0.5)
    colors: list[str] = []
    # what each character feels in this beat: {character id: emotion or [emotions]}, names from
    # puppet.js EMOTIONS. The picture gate checks the faces on screen against it.
    feel: dict[str, str | list[str]] = {}


class Fact(BaseModel):
    claim: str
    source: str


class Character(BaseModel):
    id: str
    want: str
    change: str = ""


class Story(BaseModel):
    logline: str
    structures: list[Structure]
    chosen: str
    why: str = ""
    hook: dict  # {t: seconds, what: text}
    turn_at: float
    ending_echo: str
    characters: list[Character] = []
    beats: list[Beat]
    facts: list[Fact] = []


class Reference(BaseModel):
    work: str
    learn: str
    avoid: str


class Distinct(BaseModel):
    look: str
    structure: str
    opening: str
    signature: str
    score_shape: str
    ending: str


class Bible(BaseModel):
    look: str
    look_params: dict = {}
    tone: str
    references: list[Reference]
    palette: list[str]
    text_color: str = "#F4E6C8"
    text_bg: str = "#2A1608"
    camera_grammar: list[str] = []
    sound_palette: list[str] = []
    native_move: str
    signature_shot: str
    style_frames: list[float] = []
    distinct: Distinct


class CamKey(BaseModel):
    """One key of a continuous camera inside a take (scene.js pathCamera uses the same keys)."""
    t: float
    framing: Literal[FRAMINGS]  # type: ignore[valid-type]
    on: str = ""  # what the camera holds: a character id or a place in the world
    hold: bool = False


class Shot(BaseModel):
    """A take. Prefer few long takes with a camera path over many short shots: a cut must
    earn its place (cut_reason), and the camera travels inside the take instead."""
    id: str
    start: float
    end: float
    framing: Literal[FRAMINGS]  # type: ignore[valid-type]
    angle: Literal[ANGLES] = "eye"  # type: ignore[valid-type]
    move: Literal[MOVES] = "static"  # type: ignore[valid-type]
    transition: Literal[TRANSITIONS] = "cut"  # type: ignore[valid-type]
    subject: str = ""
    key: bool = False
    why: str
    path: list[CamKey] = []  # camera keys inside the take, in time order
    cut_reason: str = ""  # why this take starts with a cut (every take after the first)


class ShotList(BaseModel):
    shots: list[Shot]


class Section(BaseModel):
    id: str
    t: float
    mood: str = ""
    pace: Literal["still", "slow", "mid", "fast"] = "mid"
    instruments: list[str] = []


class Event(BaseModel):
    t: float
    type: str
    material: str = ""
    gain: float = 1.0
    pan: float = 0.0
    sync: Literal["beat", "offbeat", "free"] = "free"
    who: str = ""
    target: str = ""  # what a contact event hits (e.g. "trunk"): the picture gate checks the tool meets it


class Text(BaseModel):
    id: str
    t0: float
    t1: float
    text: str
    kind: Literal["title", "subtitle", "caption", "label"] = "subtitle"
    read: bool = True  # False: not meant to be read in full
    who: str = ""  # speaker: their mouth moves with the line (lip-sync track in cues.js)


class Bridge(BaseModel):
    t: float
    kind: Literal["J", "L"]
    sound: str


class KeyAction(BaseModel):
    name: str
    t0: float
    t1: float


class Timeline(BaseModel):
    bpm: float = Field(gt=20, lt=300)
    beats_per_bar: int = 4
    offset: float = 0.0
    sections: list[Section]
    cues: dict[str, float] = {}
    events: list[Event] = []
    texts: list[Text] = []
    silences: list[tuple[float, float]] = []
    bridges: list[Bridge] = []
    key_actions: list[KeyAction] = []

    @model_validator(mode="after")
    def _names(self):
        for k in self.cues:
            if not k.isidentifier():
                raise ValueError(f"cue name {k!r} must be a plain identifier")
        return self

    def beat_time(self, n: float) -> float:
        return self.offset + n * 60.0 / self.bpm


# ---------------------------------------------------------------- loading
FILES = {
    "brief": "00_brief.yaml",
    "story": "01_story/beats.yaml",
    "bible": "02_bible.yaml",
    "shots": "04_shots.yaml",
    "timeline": "05_timeline.yaml",
}
MODELS = {"brief": Brief, "story": Story, "bible": Bible, "shots": ShotList, "timeline": Timeline}


def is_v2(edir: Path) -> bool:
    return (edir / FILES["brief"]).exists()


def load_doc(edir: Path, name: str):
    """Load and validate one production document; raises FileNotFoundError or ValueError."""
    p = edir / FILES[name]
    if not p.exists():
        raise FileNotFoundError(f"{FILES[name]} is missing")
    data = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
    try:
        return MODELS[name](**data)
    except Exception as e:  # pydantic ValidationError -> readable ValueError
        raise ValueError(f"{FILES[name]}: {e}") from e


def timeline_json(tl: Timeline) -> dict:
    """What scene.js sees as TIMELINE (and score.py as cues['_timeline'])."""
    return tl.model_dump()
