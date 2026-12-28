"""The production documents: what each studio role hands to the next.

Every episode folder holds episode.yaml, film.mjs (the picture) and score.py (the sound) next to:

    00_brief.yaml               Producer            what we are making and the limits
    01_research/dossier.yaml    Researcher          sources and quoted facts the film may state
    01_story/tellings.yaml      Story Writer        three ways to tell it, and the one chosen
    01_story/story.yaml         Story Writer        the telling: scenes of moments, each said, shown or held
    01_story/reading.yaml       a fresh reader      what someone who had never met the story made of it
    02_bible.yaml               Creative Director   tone, palette, the cast and places from the libraries, music
    03_timeline.yaml            Editor              tempo grid, sections, events, pauses, bridges
    04_release.yaml             Publisher           titles, description, tags, thumbnail lockup

Nobody types when a line is spoken: timing.py lays the story's moments on the clock from the recorded
takes and the silences the writer asked for, and the timeline is read with those times in it.
film.mjs anchors every plate to a word or a moment, and score.py receives the same timeline.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Brief(BaseModel):
    slug: str
    topic: str
    story_id: str = ""  # the claimed story's id (ledger/videos.yaml); the duplicate check works from it
    language: str = "hi"
    format: str = ""  # the kind of film (config.yaml `formats`; `default_format` when unsaid)
    fps: int = 30
    voice: bool = True
    audience: str = ""
    must_have: list[str] = []
    limits: list[str] = []


class Moment(BaseModel):
    """The smallest piece of a telling: what is said, what the picture adds that the words leave
    out, and how long it stays silent after the words. A moment without words is one the picture
    carries alone, for `hold` seconds."""

    model_config = ConfigDict(extra="forbid")

    id: str
    say: str = ""
    show: str = ""  # one sentence: what we see that the words do not say
    hold: float | None = Field(None, ge=0)  # seconds of silence after the words (script.breath_s when unsaid)
    # a claim (an event, a name, a number, a teaching) rests on dossier facts; a telling (a feeling, a
    # gesture, an image, a question) needs none, and may not contradict them; a caption is read, not heard
    kind: Literal["claim", "telling", "caption"] = "claim"
    facts: list[str] = []  # dossier fact ids
    # how it is performed, as ElevenLabs v4 audio tags without brackets, e.g. "warmly" or
    # "whispering, awed". Voiced as leading [tags]; never shown on screen.
    direction: str = ""
    # cast ids the words name without showing them, on purpose: a source's title ("शिव पुराण"),
    # reported speech, a promise of someone yet to come. Everyone else they name is on screen.
    offscreen: list[str] = []

    @model_validator(mode="after")
    def _something(self):
        if not self.say.strip() and not (self.show.strip() and self.hold):
            raise ValueError(f"moment {self.id}: give it words (say), or a picture (show) and the seconds it holds (hold)")
        if self.kind == "caption" and not self.hold:
            raise ValueError(f"moment {self.id}: a caption is read in silence, so say how long it stays (hold)")
        return self


class Scene(BaseModel):
    """One change in the story, in one breath: who is in it, what each feels, and its moments."""

    model_config = ConfigDict(extra="forbid")

    beat: str  # what changes in it, in a few words
    emotion: float = Field(ge=-1, le=1, default=0.0)  # valence
    intensity: float = Field(ge=0, le=1, default=0.5)
    colors: list[str] = []
    # who is in this scene and what each feels: {cast id: feeling}. The director frames the scene by
    # its intensity and emotion; the continuity check sees every character named here on screen.
    feel: dict[str, str | list[str]] = {}
    moments: list[Moment] = Field(min_length=1)


class Character(BaseModel):
    id: str
    want: str
    change: str = ""


class KeptBack(BaseModel):
    """What the viewer must not know yet: the facts, and the moment that lets them out."""

    model_config = ConfigDict(extra="forbid")

    facts: list[str] = Field(min_length=1)
    until: str  # a moment's id


class Story(BaseModel):
    """01_story/story.yaml: the whole telling, in order. Words come first; every time in the film is
    worked out from them (timing.py)."""

    model_config = ConfigDict(extra="forbid")

    title: str = ""
    language: str = "hi"
    about: str = ""  # the story in a sentence, for us
    characters: list[Character] = []
    kept_back: list[KeptBack] = []
    starts: float = Field(0.18, ge=0)  # seconds before the first word
    breath: float | None = Field(None, ge=0)  # this film's silence between lines, where a moment asks for none
    scenes: list[Scene] = []

    @property
    def moments(self) -> list[Moment]:
        return [m for s in self.scenes for m in s.moments]

    @property
    def script(self) -> Script:
        """The words alone, as the voice and the captions need them."""
        lines = [Line(id=m.id, text=m.say, kind=m.kind, facts=m.facts, direction=m.direction, offscreen=m.offscreen) for m in self.moments if m.say.strip()]
        return Script(language=self.language, title=self.title, lines=lines)


class Telling(BaseModel):
    """One way to tell the story, small enough to throw away."""

    model_config = ConfigDict(extra="forbid")

    id: str
    eyes: str  # whose story it is: through whose eyes we meet it
    starts: str  # its opening: the first words the viewer hears, as they would be said
    keeps_back: str  # what the viewer is not told, and when they learn it
    pitch: str  # the telling itself, as a viewer would live it, under story.pitch_words words


class Tellings(BaseModel):
    """01_story/tellings.yaml: the ways weighed, and the one told."""

    model_config = ConfigDict(extra="forbid")

    tellings: list[Telling] = []
    chosen: str = ""
    why: str = ""  # when it is not the one the fresh reader would keep watching


class Beat(BaseModel):
    """A scene with its times, as the director, the storyboard and the review use it."""

    t: float
    end: float
    beat: str
    emotion: float = 0.0
    intensity: float = 0.5
    colors: list[str] = []
    feel: dict[str, str | list[str]] = {}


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
    t: float  # left out of the file for `sync: word`: the word's own time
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


class Person(BaseModel):
    """Someone in the story as the sources show them: what a telling is made of besides events."""

    name: str
    wants: str = ""
    fears: str = ""
    knows: str = ""
    does_not_know: str = ""
    says: list[str] = []  # their words in the source, each with its ref


class Dossier(BaseModel):
    """01_research/dossier.yaml: what the sources say, quoted, before a word is written."""

    story_id: str
    question: str = ""
    sources: list[Source]
    facts: list[QuotedFact]
    people: list[Person] = []
    variants: list[Variant] = []
    not_in_source: list[str] = []  # what popular retellings add that the sources lack
    verdict: Literal["go", "drop"] = "go"
    why: str = ""


class Line(BaseModel):
    id: str
    text: str
    kind: Literal["claim", "telling", "caption"] = "claim"
    facts: list[str] = []
    direction: str = ""
    offscreen: list[str] = []


class Script(BaseModel):
    """Every line the film says or shows, taken from its story (Story.script)."""

    language: str = "hi"
    title: str = ""
    lines: list[Line]


class Answer(BaseModel):
    ok: bool | None = None  # yes or no; None until it is answered
    note: str = ""  # what in the text shows it


def script_digest(s: Script) -> str:
    """The words and how each stands (not voice directions, silences or pictures)."""
    import hashlib
    import json

    body = json.dumps([[ln.id, ln.kind, ln.text] for ln in s.lines], ensure_ascii=False)
    return hashlib.sha256(body.encode("utf-8")).hexdigest()[:12]


FILES = {
    "brief": "00_brief.yaml",
    "research": "01_research/dossier.yaml",
    "tellings": "01_story/tellings.yaml",
    "story": "01_story/story.yaml",
    "bible": "02_bible.yaml",
    "timeline": "03_timeline.yaml",
}
MODELS = {"brief": Brief, "research": Dossier, "tellings": Tellings, "story": Story, "bible": Bible, "timeline": Timeline}


def load_doc(edir: Path, name: str):
    """Load and validate one production document; raises FileNotFoundError or ValueError. The timeline
    comes with the story's times laid in it (timing.py)."""
    p = edir / FILES[name]
    if not p.exists():
        raise FileNotFoundError(f"{FILES[name]} is missing")
    data = read_yaml(p.read_text(encoding="utf-8")) or {}
    try:
        if name == "timeline":
            from .timing import lay

            data = lay(edir, data)
        return MODELS[name](**data)
    except Exception as e:  # pydantic ValidationError -> readable ValueError
        raise ValueError(f"{FILES[name]}: {e}") from e


def load_all(edir: Path) -> dict:
    """Every production document that exists; missing ones are None, broken ones raise. `script` is
    the story's words alone."""
    out = {}
    for name in FILES:
        try:
            out[name] = load_doc(edir, name)
        except FileNotFoundError:
            out[name] = None
    out["script"] = out["story"].script if out["story"] else None
    return out
