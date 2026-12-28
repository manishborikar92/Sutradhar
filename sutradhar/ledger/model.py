"""What the ledger holds. Five files under ledger/, all YAML, all tracked in git:

    videos.yaml     every production: the story it tells (as research chose and verified it),
                    status, source commit, costs, YouTube id
    roadmap.yaml    which films are made next, and the playlist each belongs to (roadmap.py)
    research.yaml   duplicate judgments, stories researched and dropped, and entries removed, with reasons
    channel.yaml    the public videos on the channel that no production here made
    control.yaml    the kill switch, the daily publish slot and the budgets

The live YouTube channel is the ground truth for what is published; publishing
reconciles videos.yaml and channel.yaml with it (`youtube sync`).
"""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

ID_RE = r"^[a-z0-9][a-z0-9-]{1,60}$"
VIDEO_STATUS = (
    "claimed",  # story reserved, episode folder made
    "in_production",  # at least one authored stage passed
    "failed",  # parked after too many failed attempts or a permanent error
    "produced",  # approved film, not uploaded
    "packaged",  # release folder ready (title, description, cover, captions, manifest)
    "uploading",
    "uploaded",
    "scheduled",
    "published",
    "verified",
    "withdrawn",  # taken down, or set aside unpublished so its story can be made again
)
LIVE = ("claimed", "in_production", "produced", "packaged", "uploading", "uploaded", "scheduled", "published", "verified")
OUT = ("uploading", "uploaded", "scheduled", "published", "verified")  # on the channel, or on its way there


class LedgerError(RuntimeError):
    pass


def _ref_tuple(ref: str) -> tuple[int, ...]:
    parts = [p for p in re.split(r"[.:]", str(ref).strip()) if p]
    if not parts or not all(p.isdigit() for p in parts):
        raise ValueError(f"reference {ref!r} must be numbers separated by dots, like 3.277 or 8.7.21")
    return tuple(int(p) for p in parts)


class Anchor(BaseModel):
    """Where a story is told: a text and a range in it (book.chapter[.verse], inclusive)."""

    text: str = Field(pattern=ID_RE)  # e.g. mahabharata, bhagavata-purana, katha-upanishad
    start: str
    end: str = ""
    edition: str = ""  # numbering used, e.g. "BORI critical edition", "Gita Press"

    @model_validator(mode="after")
    def _range(self):
        if not self.end:
            self.end = self.start
        a, b = _ref_tuple(self.start), _ref_tuple(self.end)
        width = max(len(a), len(b))
        if a + (0,) * (width - len(a)) > b + (10**6,) * (width - len(b)):
            raise ValueError(f"anchor {self.text} {self.start}-{self.end}: start is after end")
        return self

    def span(self, depth: int = 4) -> tuple[tuple[int, ...], tuple[int, ...]]:
        """Inclusive range padded to `depth` levels: 3.277 covers 3.277.0.0 .. 3.277.999999.999999."""
        a, b = _ref_tuple(self.start), _ref_tuple(self.end)
        return a + (0,) * (depth - len(a)), b + (10**6,) * (depth - len(b))

    def overlaps(self, other: Anchor) -> bool:
        if self.text != other.text:
            return False
        (a0, a1), (b0, b1) = self.span(), other.span()
        return a0 <= b1 and b0 <= a1


class Story(BaseModel):
    """One canonical story, as topic research found and sourced it (sutradhar.ledger.topics).
    Its id never changes and two live films never share one."""

    id: str = Field(pattern=ID_RE)
    title_en: str
    title_hi: str = ""
    aliases: list[str] = []  # other titles and spellings, any script
    kind: Literal["scripture", "epic", "purana", "folk"] = "epic"
    anchors: list[Anchor] = []  # empty only for folk tales
    verified: bool = False  # True once a research dossier quoted the anchors
    characters: list[str] = []  # main characters, English spelling; aliases folded by name_key
    events: list[str] = []  # key events, short phrases
    synopsis: str
    separate_from: list[str] = []  # stories that share an anchor range but are different tales
    notes: str = ""

    @model_validator(mode="after")
    def _anchors(self):
        if self.kind != "folk" and not self.anchors:
            raise ValueError(f"story {self.id}: only folk tales may have no source anchor")
        return self


class Claim(BaseModel):
    by: str  # who holds it: a run id or a person's name
    at: str  # ISO time, UTC
    slug: str


class Video(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9][a-z0-9_-]{1,60}$")
    story: Story  # what the film tells, written by `claim` from the topic research
    status: Literal[VIDEO_STATUS] = "claimed"  # type: ignore[valid-type]
    claim: Claim | None = None
    topic: str = ""
    source_commit: str = ""  # the commit its sources were made at: check it out and `make` to make it again
    approved_at: str = ""
    sha256: str = ""  # of the approved video
    made_with: dict = {}  # tool versions the approved video was rendered with (python -m sutradhar repro)
    youtube: dict = {}  # id, url, privacy, publish_at, playlist
    earlier: list[dict] = []  # the youtube records of this film's withdrawn uploads, before it was made again
    costs: dict = {}  # voice_chars, ... per run
    effort: dict = {}  # {stage: {tries, minutes}}
    notes: str = ""
    history: list[dict] = []  # status changes: {at, status, why}

    @property
    def story_id(self) -> str:
        return self.story.id


class Judgment(BaseModel):
    """A recorded decision on a near match, a story researched and dropped, or a production
    whose entry was removed (`other` is then its video, youtube:<id>). A removed story may be made."""

    at: str
    kind: Literal["same", "different", "dropped", "removed"]
    story: str  # story id or candidate text
    other: str = ""  # the story it was compared with (same / different)
    why: str
    by: str = ""

    @field_validator("why")
    @classmethod
    def _why(cls, v: str) -> str:
        if len(v.strip()) < 12:
            raise ValueError("say why in a sentence")
        return v


class ChannelVideo(BaseModel):
    """A public video on the channel that no production in the ledger made: all that is known of
    the story it tells is its title."""

    id: str
    title: str


class Control(BaseModel):
    paused: bool = False  # kill switch: no run starts while true
    paused_reason: str = ""
    publish_slot: str = "18:30"  # local time a scheduled video goes public, once a day
    timezone: str = "Asia/Kolkata"
    channel_id: str = ""  # the YouTube channel publishing goes to, pinned by `youtube check`
    channel_title: str = ""
    playlists: dict[str, str] = {}  # playlist id on the roadmap -> its id on YouTube, found or made with its first film
    publishing: Literal["on", "off"] = "off"  # on: youtube publish can upload and schedule
    notes: str = ""
