"""The production documents: what each studio role hands to the next.

Every episode folder holds episode.yaml, film.mjs (the picture) and score.py (the sound) next to:

    00_brief.yaml               Producer            what we are making and the limits
    01_research/dossier.yaml    Researcher          sources and quoted facts the film may state
    01_story/beats.yaml         Story Writer        logline, arc, beat sheet (intensity and feeling), facts
    01_story/script.yaml        Story Writer        every line the narrator says, each resting on dossier facts
    01_story/read_through.yaml  Story Editor        the script read as a newcomer hears it, before any voice
    02_bible.yaml               Creative Director   tone, palette, the cast and places from the libraries, music
    03_timeline.yaml            Editor              tempo grid, sections, events, texts, pauses, bridges
    04_release.yaml             Publisher           titles, description, tags, thumbnail lockup

The timeline is the one source of time: film.mjs anchors every plate to a word of the narration
the timeline places, and score.py receives the same timeline.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, Field, model_validator


class Brief(BaseModel):
    slug: str
    topic: str
    story_id: str = ""  # the claimed story's id (ledger/videos.yaml); the duplicate check works from it
    language: str = "hi"
    format: str = ""  # the kind of film (config.yaml `formats`; `default_format` when unsaid)
    duration: float = Field(gt=3)
    fps: int = 30
    voice: bool = True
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
    # who is in this beat and what each feels: {cast id: feeling}. The director frames the beat by
    # its intensity and emotion; the continuity check sees every character named here on screen
    # during the beat.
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


class Music(BaseModel):
    """The film's band and harmony: the score plays exactly this ensemble, led by `lead`."""

    ensemble: list[str]  # instrument names, from those the channel keeps (config sound.keep.instruments)
    lead: str = "bansuri"  # the instrument that carries the melody through the film
    mode: str  # a scale from sutradhar.audio.theory.SCALES
    tonic: str = "D"  # the Sa the whole score is pitched on: C, C#, D ... B (octave 3)
    tempo: int = 0  # beats a minute; 0 for free time
    meter: str = "free"  # e.g. "8 (keherwa)", "7 (rupak)", "free"
    form: str  # how the music is shaped over the film, in a sentence


class CastMember(BaseModel):
    """A character of the film, cast from the library (theatre/cast). `id` is the name the beats
    and the film use, the id the puppet carries on screen (a cast entry that takes an argument,
    like nakshatra(k), is seen as any of its figures); `names` are how the narration names the
    character, each form as spoken, so the continuity check can see who a line is about; `forms`
    are other library entries the character appears as (a god who walks in disguise is still himself);
    `not_in` are phrases where a name means something else (a source's title, a place)."""

    id: str
    identity: str  # the library entry: "shiva", or "nakshatra(3)" for one that takes an argument
    role: str = ""
    forms: list[str] = []
    names: list[str] = []
    not_in: list[str] = []


class Place(BaseModel):
    """A place the film's plates use (a plate's spec.place) and the library set that draws it
    (a function exported from theatre/sets), or "film" for a place drawn in film.mjs alone."""

    id: str
    set: str
    what: str = ""


class Bible(BaseModel):
    tone: str
    palette: list[str]
    cast: list[CastMember]
    places: list[Place]
    music: Music
    sound_world: list[str] = []  # the places and materials the effects come from


class Section(BaseModel):
    environment: str = ""  # the place heard in the bed: one the channel keeps (config sound.keep.places), or none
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
    sync: Literal["beat", "offbeat", "free", "word"] = "free"


class Text(BaseModel):
    id: str
    t0: float
    t1: float
    text: str
    kind: Literal["title", "subtitle", "caption", "label"] = "subtitle"
    read: bool = True  # False: not meant to be read in full


class Bridge(BaseModel):
    t: float
    kind: Literal["J", "L"]
    sound: str


class Pause(BaseModel):
    start: float
    end: float
    depth_db: float = Field(4, gt=0, le=6)  # how far the music dips; the bed under it never does
    reason: str = Field(min_length=4)

    @model_validator(mode="after")
    def _forward(self):
        if not self.start < self.end:
            raise ValueError(f"a pause ends after it starts: {self.start} to {self.end}")
        return self


class Timeline(BaseModel):
    pauses: list[Pause] = []
    bpm: float = Field(gt=20, lt=300)
    beats_per_bar: int = 4
    offset: float = 0.0
    sections: list[Section]
    cues: dict[str, float] = {}
    events: list[Event] = []
    texts: list[Text] = []
    bridges: list[Bridge] = []

    @model_validator(mode="after")
    def _names(self):
        for k in self.cues:
            if not k.isidentifier():
                raise ValueError(f"cue name {k!r} must be a plain identifier")
        return self


# ---------------------------------------------------------------- loading
class _Loader(yaml.SafeLoader):
    """YAML 1.2 booleans: only true and false. YAML 1.1 also reads on, off, yes and no as
    booleans, which would turn a key named `on:` into True and lose what it held."""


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
    kind: Literal["narration", "caption", "framing"] = "narration"
    who: Literal["narrator"] = "narrator"  # one narrator tells every film; no character speaks
    facts: list[str] = []  # dossier fact ids this line rests on; framing lines state no fact
    t: float | None = None
    # how a spoken line is performed, as ElevenLabs v4 audio tags without brackets, e.g.
    # "warmly" or "whispering, awed". Voiced as leading [tags]; never shown on screen.
    direction: str = ""
    # cast ids this line names without showing them, on purpose: a source's title ("शिव पुराण"),
    # reported speech, a promise of someone yet to come. Everyone else it names is on screen.
    offscreen: list[str] = []


class Script(BaseModel):
    """01_story/script.yaml: every line the film says or shows, each resting on quoted facts."""

    language: str = "hi"
    title: str = ""
    hooks_considered: list[str] = []  # candidate opening hooks compared before choosing lines[0]
    lines: list[Line]
    ending: str = ""  # how the last line closes the story
    voices: dict[str, str] = {}  # narrator -> ElevenLabs voice id, to override config elevenlabs.voice_id


class Answer(BaseModel):
    ok: bool | None = None  # yes, the script does this; None until the editor has answered
    note: str = ""  # why: what in the script shows it, or what was changed so it does


class ReadThrough(BaseModel):
    """01_story/read_through.yaml: the story editor's read of the script before any voice is
    recorded, as a newcomer would hear it. `script` is the digest of the script it was read
    on (`python -m sutradhar check` prints the current one), so a changed script is read
    again. `answers` answers each question in config.yaml story_edit.questions; a film may add
    questions of its own."""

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
    "timeline": "03_timeline.yaml",
}
MODELS = {
    "brief": Brief,
    "research": Dossier,
    "script": Script,
    "story": Story,
    "read_through": ReadThrough,
    "bible": Bible,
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
