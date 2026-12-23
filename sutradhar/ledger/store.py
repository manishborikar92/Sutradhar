"""Reading and writing the ledger folder. Writes are atomic (temp file, then rename), so a
crash never leaves a half-written file; every change is a small YAML diff that git can show.

Claims are how two runs avoid making the same story: `claim` marks the story and records a
video in `claimed`. Committing and pushing that change is what makes it visible to runs
elsewhere; a push rejected because someone else pushed first means: pull, re-check, choose
again (see docs/RUNBOOK.md). A claim older than claims.ttl_hours with no progress is released.
"""

from __future__ import annotations

import os
import tempfile
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from pathlib import Path

import yaml

from ..config import config
from .model import LIVE, OUT, ChannelVideo, Claim, Control, Judgment, LedgerError, Story, Video
from .roadmap import Roadmap

FILES = {"videos": "videos.yaml", "roadmap": "roadmap.yaml", "research": "research.yaml", "channel": "channel.yaml", "control": "control.yaml"}


def now() -> str:
    return datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def parse_time(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def ledger_dir(root: Path) -> Path:
    return Path(root) / "ledger"


def _read(p: Path) -> dict:
    if not p.exists():
        return {}
    return yaml.safe_load(p.read_text(encoding="utf-8")) or {}


class _Line(dict):
    """A mapping written on one line."""


class _Dumper(yaml.SafeDumper):
    """Lists of numbers and roadmap entries on one line; everything else block style."""


def _list(dumper: yaml.SafeDumper, data: list) -> yaml.Node:
    flow = bool(data) and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in data)
    return dumper.represent_sequence("tag:yaml.org,2002:seq", data, flow_style=flow)


_Dumper.add_representer(list, _list)
_Dumper.add_representer(_Line, lambda dumper, data: dumper.represent_mapping("tag:yaml.org,2002:map", data.items(), flow_style=True))


def _write(p: Path, header: str, data: dict) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    body = yaml.dump(data, Dumper=_Dumper, allow_unicode=True, sort_keys=False, width=110)
    fd, tmp = tempfile.mkstemp(dir=p.parent, prefix=f".{p.name}.", suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
        f.write(header + body)
    os.replace(tmp, p)


HEADERS = {
    "videos": (
        "# Every production, the story it tells and where it stands. Written by `claim` (from topic\n"
        "# research), the orchestrator, `approve` and publishing. What comes next is in roadmap.yaml.\n"
    ),
    "roadmap": (
        "# What the channel makes, in the order of `queue`, and the collection or season (one playlist\n"
        "# each) every film stands in. Changed only with the owner's yes: `roadmap propose`, then\n"
        "# `roadmap approve`. `place` is a film's place in the story, not the order it is made in.\n"
    ),
    "research": "# Duplicate judgments, stories researched and dropped (never research one again) and entries removed.\n",
    "channel": "# Public videos on the channel that no production in videos.yaml made. Written by `youtube sync`.\n",
    "control": "# Operational switches. paused: true stops every run before it starts.\n",
}


@dataclass
class Ledger:
    root: Path
    videos: list[Video] = field(default_factory=list)
    roadmap: Roadmap = field(default_factory=Roadmap)
    judgments: list[Judgment] = field(default_factory=list)
    channel: list[ChannelVideo] = field(default_factory=list)
    control: Control = field(default_factory=Control)
    _loaded: dict = field(default_factory=dict, repr=False)  # what was read, so save() writes only changes

    # ------------------------------------------------------------------ io
    @classmethod
    def load(cls, root: Path) -> Ledger:
        d = ledger_dir(root)
        led = cls(Path(root))
        try:
            led.videos = [Video(**v) for v in _read(d / FILES["videos"]).get("videos", [])]
            led.roadmap = Roadmap(**_read(d / FILES["roadmap"]))
            led.judgments = [Judgment(**j) for j in _read(d / FILES["research"]).get("judgments", [])]
            led.channel = [ChannelVideo(**c) for c in _read(d / FILES["channel"]).get("videos", [])]
            led.control = Control(**_read(d / FILES["control"]))
        except LedgerError:
            raise
        except Exception as e:
            raise LedgerError(f"ledger is not valid: {e}") from e
        led.validate()
        led._loaded = led._data()
        return led

    def validate(self) -> None:
        slugs = [v.slug for v in self.videos]
        dup = {s for s in slugs if slugs.count(s) > 1}
        if dup:
            raise LedgerError(f"videos.yaml: slug used twice: {sorted(dup)}")
        live = {}
        for v in self.videos:
            if v.status in LIVE:
                if v.story_id in live:
                    raise LedgerError(f"story {v.story_id} has two live productions: {live[v.story_id]} and {v.slug}")
                live[v.story_id] = v.slug

    def _data(self) -> dict[str, dict]:
        return {
            "videos": {"videos": [v.model_dump(exclude_defaults=True) for v in self.videos]},
            "roadmap": {
                "collections": [c.model_dump() for c in self.roadmap.collections],
                "seasons": [s.model_dump() for s in self.roadmap.seasons],
                "queue": [_Line(e.model_dump(exclude_defaults=True)) for e in self.roadmap.queue],
            },
            "research": {"judgments": [j.model_dump(exclude_defaults=True) for j in self.judgments]},
            "channel": {"videos": [c.model_dump() for c in self.channel]},
            "control": self.control.model_dump(),
        }

    def save(self) -> list[str]:
        """Write the files that changed since loading; returns their names."""
        self.validate()
        d, out = ledger_dir(self.root), []
        for name, data in self._data().items():
            if self._loaded.get(name) != data or not (d / FILES[name]).exists():
                _write(d / FILES[name], HEADERS[name], data)
                out.append(FILES[name])
        self._loaded = self._data()
        return out

    # ------------------------------------------------------------------ queries
    @property
    def stories(self) -> dict[str, Story]:
        """Every story a production has told or tried, by id (the latest production's telling)."""
        return {v.story.id: v.story for v in self.videos}

    def video(self, slug: str) -> Video | None:
        return next((v for v in self.videos if v.slug == slug), None)

    def live_video_for(self, story_id: str) -> Video | None:
        return next((v for v in self.videos if v.story_id == story_id and v.status in LIVE), None)

    def made(self) -> list[Story]:
        """Stories that are taken: claimed, in production, produced or published."""
        return list({v.story.id: v.story for v in self.videos if v.status in LIVE}.values())

    def judged(self, a: str, b: str) -> Judgment | None:
        """The latest same/different judgment on the pair, either way round."""
        hits = [j for j in self.judgments if j.kind in ("same", "different") and {j.story, j.other} == {a, b}]
        return hits[-1] if hits else None

    def dropped(self, story: str) -> Judgment | None:
        hits = [j for j in self.judgments if j.kind == "dropped" and j.story == story]
        return hits[-1] if hits else None

    def recent(self, n: int) -> list[Video]:
        done = [v for v in self.videos if v.status in LIVE]
        return done[-n:]

    # ------------------------------------------------------------------ changes
    def _set_status(self, v: Video, status: str, why: str) -> None:
        v.status = status
        v.history.append({"at": now(), "status": status, "why": why})

    def claim(self, story: Story, slug: str, by: str) -> Video:
        """Record a new production of `story` (from topic research, or a recorded story made
        again after its film was withdrawn)."""
        if self.dropped(story.id):
            raise LedgerError(f"story {story.id} was researched and dropped: {self.dropped(story.id).why}")
        other = self.live_video_for(story.id)
        if other and other.slug != slug:
            raise LedgerError(f"story {story.id} is already {other.status} as {other.slug}")
        v = self.video(slug)
        if v and v.story_id != story.id:
            raise LedgerError(f"slug {slug} is already used for {v.story_id}")
        if v is None:
            v = Video(slug=slug, story=story.model_copy(deep=True), topic=story.title_en)
            self.videos.append(v)
        if v.status == "withdrawn" and v.youtube.get("id"):  # made again: a new upload, never the old one touched
            v.earlier.append(v.youtube)
            v.youtube, v.sha256, v.approved_at = {}, "", ""
        v.claim = Claim(by=by, at=now(), slug=slug)
        self._set_status(v, "claimed", f"claimed by {by}")
        self.validate()
        return v

    def progress(self, slug: str, status: str, why: str) -> Video:
        v = self.video(slug)
        if v is None:
            raise LedgerError(f"no production {slug} in videos.yaml")
        self._set_status(v, status, why)
        return v

    def remove(self, slug: str, why: str) -> Judgment:
        """Take a production's entry out of the ledger and record why; its story may then be made.
        A film that is out, or going out, is never removed: the ledger must know what is live."""
        v = self.video(slug)
        if v is None:
            raise LedgerError(f"no production {slug} in videos.yaml")
        if v.status in OUT:
            raise LedgerError(f"{slug} is {v.status}: take it off the channel in YouTube Studio, run `youtube sync`, then remove it")
        j = self.judge("removed", v.story_id, f"youtube:{v.youtube['id']}" if v.youtube.get("id") else "", why)
        self.videos.remove(v)
        return j

    def release_stale(self, hours: float | None = None) -> list[str]:
        """Release claims with no progress for `hours` (claims.ttl_hours by default)."""
        ttl = timedelta(hours=hours if hours is not None else config(self.root)["claims"]["ttl_hours"])
        out = []
        for v in self.videos:
            if v.status == "claimed" and v.claim and datetime.now(UTC) - parse_time(v.claim.at) > ttl:
                self.progress(v.slug, "failed", f"claim released after {ttl} with no progress")
                out.append(v.slug)
        return out

    def judge(self, kind: str, story: str, other: str, why: str, by: str = "") -> Judgment:
        j = Judgment(at=now(), kind=kind, story=story, other=other, why=why, by=by)
        self.judgments.append(j)
        return j


def load_registry(root: Path) -> list[dict]:
    """Films already made, oldest approval first: the brief gate refuses a topic one of them has
    already told. Read from ledger/videos.yaml."""
    try:
        led = Ledger.load(root)
    except (LedgerError, FileNotFoundError):
        return []
    made = sorted((v for v in led.videos if v.status in LIVE and v.approved_at), key=lambda v: v.approved_at)
    return [{"slug": v.slug, "topic": v.topic, "story_id": v.story_id} for v in made]
