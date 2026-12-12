"""What the ledger holds. Four files under ledger/, all YAML, all tracked in git:

    catalog.yaml    every story the channel could tell, one entry per canonical story
    videos.yaml     every production: its story, status, identity and fingerprint, costs, YouTube id
    research.yaml   duplicate judgments and stories researched and dropped, with reasons
    control.yaml    the kill switch, the daily publish slot and the budgets

The live YouTube channel is the ground truth for what is published; the publishing phase
reconciles videos.yaml with it.
"""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

ID_RE = r"^[a-z0-9][a-z0-9-]{1,60}$"
STORY_STATUS = ("available", "claimed", "produced", "published", "rejected", "blocked")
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
REMAKEABLE = ("produced", "packaged")  # approved, never uploaded: a remake may replace it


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
    """One canonical story. Its id never changes and two films never share one."""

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
    status: Literal[STORY_STATUS] = "available"  # type: ignore[valid-type]
    priority: int = Field(default=3, ge=1, le=5)
    notes: str = ""
    # Silent Stories: which collection the tale belongs to (tenali, birbal, panchatantra, jataka,
    # ramayana, purana, folk), how well it plays with no words at all (1: it turns on a pun or a
    # riddle, 5: the whole trick can be seen; 0 not yet judged), the register it is told in, and
    # whether it involves deities or sacred figures (no slapstick on them, ever).
    collection: str = ""
    wordless: int = Field(default=0, ge=0, le=5)
    tone: Literal["", "comedy", "wonder", "devotion"] = ""
    sacred: bool = False

    @model_validator(mode="after")
    def _anchors(self):
        if self.kind != "folk" and not self.anchors:
            raise ValueError(f"story {self.id}: only folk tales may have no source anchor")
        if self.sacred and self.tone == "comedy":
            raise ValueError(f"story {self.id}: a sacred story is told as wonder or devotion, never as comedy")
        return self


class Claim(BaseModel):
    by: str  # who holds it: a run id, "semi-autonomous" or a person's name
    at: str  # ISO time, UTC
    slug: str


class Video(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9][a-z0-9_-]{1,60}$")
    story_id: str
    status: Literal[VIDEO_STATUS] = "claimed"  # type: ignore[valid-type]
    mode: str = ""  # auto, semi, offline, or manual for films made before the orchestrator
    claim: Claim | None = None
    topic: str = ""
    identity: dict = {}  # the bible's declared identity (Bible.declared), for the next film's check
    fingerprint: dict = {}  # what the approved film measured as (sutradhar.identity.fingerprint)
    approved_at: str = ""
    sha256: str = ""  # of the approved video
    made_with: dict = {}  # tool versions the approved video was rendered with (python -m sutradhar repro)
    youtube: dict = {}  # id, url, privacy, publish_at, playlist (publishing phase)
    costs: dict = {}  # voice_chars, ... per run
    notes: str = ""
    replaces: str = ""  # the slug of an approved, unpublished film of the same story this one remakes
    history: list[dict] = []  # status changes: {at, status, why}


class Judgment(BaseModel):
    """A recorded decision on a near match, or a story researched and dropped."""

    at: str
    kind: Literal["same", "different", "dropped"]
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


class Control(BaseModel):
    paused: bool = False  # kill switch: no run starts while true
    paused_reason: str = ""
    publish_slot: str = "18:30"  # local time a scheduled video goes public, once a day
    timezone: str = "Asia/Kolkata"
    voice_chars_per_video: int = 1500  # hard cap on billable voice characters per film
    channel_id: str = ""  # the YouTube channel publishing goes to, pinned by `youtube check`
    channel_title: str = ""
    playlist_id: str = ""  # the series playlist, found or made on the first upload
    publishing: Literal["on", "dry_run", "off"] = "dry_run"  # on: auto runs upload and schedule
    notes: str = ""
