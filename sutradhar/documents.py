"""The production documents: what each studio role hands to the next.

Every episode folder has, next to episode.yaml, scene.js and score.py:

    00_brief.yaml               Producer            what we are making and the limits
    01_research/dossier.yaml    Researcher          sources and quoted facts the film may state
    01_story/script.yaml        Story Writer        every line said or shown, each resting on dossier facts
    01_story/read_through.yaml  Story Editor        script read-through before any voice is recorded
    01_story/beats.yaml         Story Writer        logline, structure, arc, beat sheet, facts
    02_bible.yaml               Creative Director   look, references, palette, camera grammar, sound palette
    03_art/                     Art Director        color_script.png, model_sheet.png, style frames (generated)
    04_shots.yaml               Cinematographer     shot list with framing, angle, move and why
    05_timeline.yaml            Music Director      tempo grid, sections, cues, events, texts, silences, bridges
    06_blocking.yaml            Animation Director  cast, set, walks, acting, sky, light, camera for the scene kit (sutradhar/blocking.py)

The timeline is the single source of truth for time: scene.js receives it through the
generated cues.js (CUES, TIMELINE) and score.py receives the same object.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

import yaml
from pydantic import AliasChoices, BaseModel, Field, model_validator

FRAMINGS = ("ews", "ws", "fs", "ms", "mcu", "cu", "ecu", "insert")
ANGLES = ("eye", "low", "high", "top", "ots", "dutch")
MOVES = ("static", "push", "pull", "pan", "tilt", "track", "crane", "zoom", "handheld", "rack", "whip", "orbit")


class Brief(BaseModel):
    slug: str
    topic: str
    story_id: str = ""  # the story's id in ledger/catalog.yaml; the duplicate check works from it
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
    ref: str = ""  # chapter and verse, or the section of the source


class Character(BaseModel):
    id: str
    want: str
    change: str = ""


class Arc(BaseModel):
    """The one incident a film tells, whole: who wants what, what stands in the way, what turns
    it, and how it ends. A film is one complete encounter, never a summary of a saga."""

    incident: str  # the single encounter the film is about, in a sentence
    want: str  # what the hero wants in it
    obstacle: str  # what stands in the way
    turn: str  # the moment it changes
    resolution: str  # how it ends, and what it leaves the viewer with


class Story(BaseModel):
    logline: str
    arc: Arc
    structures: list[Structure]
    chosen: str
    why: str = ""
    hook: dict  # {t: seconds, what: text}
    turn_at: float
    ending_echo: str = ""
    characters: list[Character] = []
    beats: list[Beat]
    facts: list[Fact] = []


class Reference(BaseModel):
    work: str
    learn: str
    avoid: str


class Music(BaseModel):
    """The film's own band and harmony: the score must play exactly this ensemble."""

    ensemble: list[str]  # instrument names, as sutradhar.audio.instruments.NAMES spells them
    mode: str  # a scale from sutradhar.audio.theory.SCALES
    tonic: str = "D"  # the Sa the whole score is pitched on: C, C#, D ... B (octave 3)
    tempo: int = 0  # beats a minute; 0 for free time
    meter: str = "free"  # e.g. "4 (teental feel)", "7 (rupak)", "free"
    form: str  # how the music is shaped over the film, in a sentence


class Identity(BaseModel):
    """What makes this film its own film. Every field is compared with every film already made
    (sutradhar.identity): a new film must not share its look, band, mode or story shape."""

    medium: str  # the material the picture is made of, e.g. "brush and wash on mill paper"
    motion: str  # how things move, e.g. "on twos with a line boil", "rods pressed to a lit cloth"
    lettering: str  # how words appear on screen
    music: Music
    sound_world: list[str]  # the places and materials the effects come from
    structure: str  # the shape of the story
    opening: str  # the first image
    signature: str  # the image people remember
    ending: str  # the last image


class Bible(BaseModel):
    look: str  # engine/looks/<look>/kit.js
    tone: str
    references: list[Reference]
    palette: list[str]
    text_color: str = "#F4E6C8"
    text_bg: str = "#2A1608"
    camera_grammar: list[str] = []
    native_move: str
    signature_shot: str
    style_frames: list[float] = []
    identity: Identity

    def declared(self, shots: list | None = None) -> dict:
        """The identity as the ledger keeps it and the declared check compares it: the bible's
        identity plus its look, palette, camera grammar and the cuts the shot list uses."""
        d = self.identity.model_dump()
        d.update(look=self.look, palette=list(self.palette), camera=list(self.camera_grammar))
        if shots is not None:
            d["transitions"] = sorted({s.transition for s in shots})
        return d


class CamKey(BaseModel):
    """One key of a continuous camera inside a take (scene.js pathCamera uses the same keys)."""

    t: float
    framing: Literal[FRAMINGS]  # type: ignore[valid-type]
    on: str = ""  # what the camera holds: a character id or a place in the world
    hold: bool = False


class Shot(BaseModel):
    """A take and the story reason for its framing and transition."""

    id: str
    start: float
    end: float
    framing: Literal[FRAMINGS]  # type: ignore[valid-type]
    angle: Literal[ANGLES] = "eye"  # type: ignore[valid-type]
    move: Literal[MOVES] = "static"  # type: ignore[valid-type]
    transition: str = "cut"  # cut, dissolve, flash, whip, dip or one of the look's own (its kit's TRANSITIONS)
    subject: str = ""
    key: bool = False
    why: str
    path: list[CamKey] = []  # camera keys inside the take, in time order
    cut_reason: str = ""  # why this take starts with a cut (every take after the first)


class ShotList(BaseModel):
    shots: list[Shot]


class Section(BaseModel):
    environment: str = ""
    id: str
    t: float
    mood: str = ""
    pace: Literal["still", "slow", "mid", "fast"] = "mid"
    instruments: list[str] = []


class Event(BaseModel):
    id: str = ""
    priority: Literal["foley", "story", "detail"] = "foley"
    line: str = ""
    word: str = ""
    occurrence: int = Field(1, ge=1)
    t: float
    type: str
    material: str = ""
    gain: float = 1.0
    pan: float = 0.0
    sync: Literal["beat", "offbeat", "free", "gesture", "contact", "word", "anticipation"] = "free"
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
    kind: Literal["J", "L", "carry", "crossfade"]
    sound: str


class Pause(BaseModel):
    start: float
    end: float
    depth_db: float = Field(9, gt=0, le=24)
    reason: str = Field(min_length=4)


class KeyAction(BaseModel):
    name: str
    t0: float
    t1: float
    who: list[str] = []  # the figures who play it; left out, the biggest key figure on screen carries it


class Timeline(BaseModel):
    # Accept the original review timeline key for backwards compatibility.
    caption_timing: Literal["legacy", "words", "dialogue", "visual"] = Field("legacy", validation_alias=AliasChoices("caption_timing", "pacing_profile"))
    sound_version: Literal[1, 2] = 1  # unversioned films reproduce the original mix
    pauses: list[Pause] = []
    silence_reasons: list[str] = []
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


# ---------------------------------------------------------------- loading
class _Loader(yaml.SafeLoader):
    """YAML 1.2 booleans: only true and false. YAML 1.1 also reads on, off, yes and no as
    booleans, which turned every camera key's `on:` into the key True and lost what it held."""


_Loader.yaml_implicit_resolvers = {k: [r for r in v if r[0] != "tag:yaml.org,2002:bool"] for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}
_Loader.add_implicit_resolver("tag:yaml.org,2002:bool", re.compile(r"^(?:true|True|TRUE|false|False|FALSE)$"), list("tTfF"))


def read_yaml(text: str):
    """Parse a production document (YAML with only true/false as booleans)."""
    return yaml.load(text, Loader=_Loader)


# ---------------------------------------------------------------- research and script
class Source(BaseModel):
    id: str
    title: str
    kind: Literal["primary", "translation", "secondary"]
    edition: str = ""  # translator, critical edition or publisher
    url: str = ""
    accessed: str = ""  # YYYY-MM-DD, when the page was read


class QuotedFact(BaseModel):
    id: str
    claim: str  # in our words
    source: str  # a Source id
    ref: str  # book.chapter.verse, or the section heading as the source numbers it
    quote: str  # copied word for word from the source, so anyone can find it
    confidence: Literal["high", "medium"] = "high"


class Variant(BaseModel):
    what: str  # where tellings differ
    sources: list[str] = []
    choice: str  # which telling the film follows, and why


class Dossier(BaseModel):
    """01_research/dossier.yaml: what the sources say, quoted, before a word is written."""

    story_id: str
    question: str = ""
    sources: list[Source]
    facts: list[QuotedFact]
    variants: list[Variant] = []
    not_in_source: list[str] = []  # what popular retellings add that the sources lack
    verdict: Literal["go", "drop"] = "go"
    why: str = ""


class Line(BaseModel):
    id: str
    text: str
    kind: Literal["narration", "dialogue", "caption", "framing"] = "narration"
    who: str = "narrator"
    facts: list[str] = []  # dossier fact ids this line rests on; framing lines state no fact
    t: float | None = None
    # how a spoken line is performed, as ElevenLabs v4 audio tags without brackets, e.g.
    # "warmly" or "whispering, awed". Voiced as leading [tags]; never shown on screen.
    direction: str = ""


class Script(BaseModel):
    """01_story/script.yaml: every line the film says or shows, each resting on quoted facts."""

    language: str = "hi"
    title: str = ""
    lines: list[Line]
    ending: str = ""  # how the last line closes the story
    voices: dict[str, str] = {}  # who -> ElevenLabs voice id; unlisted speakers use config elevenlabs.voice_id


class Answer(BaseModel):
    ok: bool | None = None  # yes, the script does this; None until the editor has answered
    note: str = ""  # why: what in the script shows it, or what was changed so it does


class ReadThrough(BaseModel):
    """01_story/read_through.yaml: the story editor's read of the script before any voice is
    recorded, as a newcomer would hear it. `script` is the digest of the script it was read
    on (`python -m sutradhar check` prints the current one), so a changed script is read
    again. `answers` answers each question in config.yaml story_edit.questions; a film may add
    questions of its own. `changes` says what the read changed in the script."""

    script: str = ""
    reader: str = "story editor"
    answers: dict[str, Answer] = {}
    changes: str = ""


def script_digest(s: Script) -> str:
    """What a read-through was done on: the words and who says them (not voice directions)."""
    import hashlib
    import json

    body = json.dumps([[ln.id, ln.kind, ln.who, ln.text] for ln in s.lines], ensure_ascii=False)
    return hashlib.sha256(body.encode("utf-8")).hexdigest()[:12]


FILES = {
    "brief": "00_brief.yaml",
    "research": "01_research/dossier.yaml",
    "script": "01_story/script.yaml",
    "story": "01_story/beats.yaml",
    "read_through": "01_story/read_through.yaml",
    "bible": "02_bible.yaml",
    "shots": "04_shots.yaml",
    "timeline": "05_timeline.yaml",
}
MODELS = {
    "brief": Brief,
    "research": Dossier,
    "script": Script,
    "story": Story,
    "read_through": ReadThrough,
    "bible": Bible,
    "shots": ShotList,
    "timeline": Timeline,
}


def load_doc(edir: Path, name: str):
    """Load and validate one production document; raises FileNotFoundError or ValueError."""
    p = edir / FILES[name]
    if not p.exists():
        raise FileNotFoundError(f"{FILES[name]} is missing")
    data = read_yaml(p.read_text(encoding="utf-8")) or {}
    try:
        return MODELS[name](**data)
    except Exception as e:  # pydantic ValidationError -> readable ValueError
        raise ValueError(f"{FILES[name]}: {e}") from e


def load_all(edir: Path) -> dict:
    """Every production document that exists; missing ones are None, broken ones raise."""
    out = {}
    for name in FILES:
        try:
            out[name] = load_doc(edir, name)
        except FileNotFoundError:
            out[name] = None
    return out
