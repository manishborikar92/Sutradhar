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
from .model import LIVE, REMAKEABLE, Claim, Control, Judgment, Story, Video

FILES = {"catalog": "catalog.yaml", "videos": "videos.yaml", "research": "research.yaml", "control": "control.yaml"}


class LedgerError(RuntimeError):
    pass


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


class _Dumper(yaml.SafeDumper):
    """Lists of numbers (a fingerprint's histograms) on one line; everything else block style."""


def _list(dumper: yaml.SafeDumper, data: list) -> yaml.Node:
    flow = bool(data) and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in data)
    return dumper.represent_sequence("tag:yaml.org,2002:seq", data, flow_style=flow)


_Dumper.add_representer(list, _list)


def _write(p: Path, header: str, data: dict) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    body = yaml.dump(data, Dumper=_Dumper, allow_unicode=True, sort_keys=False, width=110)
    fd, tmp = tempfile.mkstemp(dir=p.parent, prefix=f".{p.name}.", suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(header + body)
    os.replace(tmp, p)


HEADERS = {
    "catalog": (
        "# Silent Stories catalog: every story this channel could tell, one entry per canonical story.\n"
        "# The films are wordless, so each story is scored on how well it plays with no words at all\n"
        "# (`wordless`, 1..5): 5 when the whole trick can be seen, 1 when it turns on a pun or a riddle.\n"
        "# `python -m sutradhar ideate` offers only stories at or above `ideate.min_wordless` (config.yaml).\n"
        "# Synopses are starting points until a research dossier quotes a written source (verified: true).\n"
        "# Edit with care: ids never change; `python -m sutradhar ledger validate` checks the file.\n"
        "#\n"
        "# Fields: id, title_en, title_hi, aliases, kind (folk, epic, purana, scripture), anchors (only for\n"
        "# numbered texts: panchatantra book.story, jataka number, valmiki-ramayana kanda.sarga),\n"
        "# collection (tenali, birbal, panchatantra, jataka, hitopadesha, ramayana, purana, folk),\n"
        "# wordless (1..5), tone (comedy, wonder, devotion), sacred (deities or holy figures: never\n"
        "# comedy, never slapstick), characters ('Name|Alias|नाम'), events, synopsis, status, priority\n"
        "# (1 low .. 5 high), notes.\n"
    ),
    "videos": "# Every production and where it stands. Written by the orchestrator, `approve` and publishing.\n",
    "research": "# Duplicate judgments and stories researched and dropped. Never re-research a dropped story.\n",
    "control": "# Operational switches. paused: true stops every run before it starts.\n",
}


@dataclass
class Ledger:
    root: Path
    stories: dict[str, Story] = field(default_factory=dict)
    videos: list[Video] = field(default_factory=list)
    judgments: list[Judgment] = field(default_factory=list)
    control: Control = field(default_factory=Control)
    _loaded: dict = field(default_factory=dict, repr=False)  # what was read, so save() writes only changes

    # ------------------------------------------------------------------ io
    @classmethod
    def load(cls, root: Path) -> Ledger:
        d = ledger_dir(root)
        led = cls(Path(root))
        try:
            for s in _read(d / FILES["catalog"]).get("stories", []):
                st = Story(**s)
                if st.id in led.stories:
                    raise LedgerError(f"catalog.yaml: story id {st.id!r} appears twice")
                led.stories[st.id] = st
            led.videos = [Video(**v) for v in _read(d / FILES["videos"]).get("videos", [])]
            led.judgments = [Judgment(**j) for j in _read(d / FILES["research"]).get("judgments", [])]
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
        unknown = [v.slug for v in self.videos if v.story_id not in self.stories]
        if unknown:
            raise LedgerError(f"videos.yaml: story_id not in the catalog for {unknown}")
        for s in self.stories.values():
            bad = [x for x in s.separate_from if x not in self.stories]
            if bad:
                raise LedgerError(f"catalog.yaml: {s.id} separate_from unknown ids {bad}")
        live: dict[str, list[Video]] = {}
        for v in self.videos:
            if v.status in LIVE:
                live.setdefault(v.story_id, []).append(v)
        for story, vs in live.items():
            slugs = {v.slug: v for v in vs}
            pair = len(vs) == 2 and any(v.replaces in slugs and slugs[v.replaces].status in REMAKEABLE for v in vs)
            if len(vs) > 1 and not pair:
                names = [v.slug for v in vs]
                raise LedgerError(f"story {story} has {len(vs)} live productions: {names} (only a remake may sit beside the approved film it replaces)")

    def _data(self) -> dict[str, dict]:
        return {
            "catalog": {"stories": [{"id": s.id, **s.model_dump(exclude_defaults=True)} for s in self.stories.values()]},
            "videos": {"videos": [v.model_dump(exclude_defaults=True) for v in self.videos]},
            "research": {"judgments": [j.model_dump(exclude_defaults=True) for j in self.judgments]},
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
    def video(self, slug: str) -> Video | None:
        return next((v for v in self.videos if v.slug == slug), None)

    def live_video_for(self, story_id: str) -> Video | None:
        """The story's live production; for a story being made again, the remake."""
        live = [v for v in self.videos if v.story_id == story_id and v.status in LIVE]
        return next((v for v in live if v.replaces), live[0] if live else None)

    def made(self) -> list[Story]:
        """Stories that are taken: claimed, in production, produced or published."""
        taken = {v.story_id for v in self.videos if v.status in LIVE}
        return [s for s in self.stories.values() if s.id in taken or s.status in ("claimed", "produced", "published")]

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

    def claim(self, story_id: str, slug: str, by: str, mode: str, remake: bool = False) -> Video:
        """Claim a story for a production. With `remake`, a story whose film is approved but not yet
        uploaded may be made again under a new slug; the new film replaces the old one when it is
        approved (the old one is then withdrawn, never deleted)."""
        if story_id not in self.stories:
            raise LedgerError(f"no story {story_id!r} in the catalog")
        st = self.stories[story_id]
        if st.status in ("rejected", "blocked"):
            raise LedgerError(f"story {story_id} is {st.status}: {st.notes or 'see catalog.yaml'}")
        other = self.live_video_for(story_id)
        replaces = ""
        if other and other.slug != slug:
            pending = self.video(other.replaces) if other.replaces else None
            if remake and pending and pending.status in REMAKEABLE:
                raise LedgerError(f"story {story_id} is already being made again as {other.slug}")
            elif remake and other.status in REMAKEABLE:
                replaces = other.slug
            elif remake:
                raise LedgerError(f"story {story_id} is {other.status} as {other.slug}: only an approved film that is not uploaded can be made again")
            else:
                raise LedgerError(f"story {story_id} is already {other.status} as {other.slug} (to make it again, start the run with --remake)")
        if self.video(slug) and self.video(slug).story_id != story_id:
            raise LedgerError(f"slug {slug} is already used for {self.video(slug).story_id}")
        v = self.video(slug)
        if v is None:
            v = Video(slug=slug, story_id=story_id, mode=mode, topic=st.title_en)
            self.videos.append(v)
        v.claim = Claim(by=by, at=now(), slug=slug)
        v.replaces = replaces or v.replaces
        self._set_status(v, "claimed", f"claimed by {by}" + (f", to replace {replaces}" if replaces else ""))
        st.status = "claimed"
        self.validate()
        return v

    def progress(self, slug: str, status: str, why: str) -> Video:
        v = self.video(slug)
        if v is None:
            raise LedgerError(f"no production {slug} in videos.yaml")
        self._set_status(v, status, why)
        st = self.stories[v.story_id]
        old = self.video(v.replaces) if v.replaces else None
        if status == "produced" and old and old.status in REMAKEABLE:
            self._set_status(old, "withdrawn", f"replaced by {v.slug}, never published")
        if status in ("produced", "packaged"):
            st.status = "produced"
        elif status in ("published", "verified", "scheduled", "uploaded"):
            st.status = "published"
        elif status in ("failed", "withdrawn") and not any(x.story_id == st.id and x.status in LIVE for x in self.videos):
            st.status = "available"
        return v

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
        if kind == "dropped" and story in self.stories and self.stories[story].status == "available":
            self.stories[story].status = "rejected"
            self.stories[story].notes = why
        return j


def load_registry(root: Path) -> list[dict]:
    """Films already made, oldest approval first, each with its declared identity and its measured
    fingerprint: a new film is compared with every one (sutradhar.identity). Read from
    ledger/videos.yaml."""
    try:
        led = Ledger.load(root)
    except (LedgerError, FileNotFoundError):
        return []
    made = sorted((v for v in led.videos if v.status in LIVE and v.identity), key=lambda v: v.approved_at)
    by = {v.replaces: v.slug for v in led.videos if v.replaces and v.status in LIVE}
    return [
        {"slug": v.slug, "topic": v.topic, "story_id": v.story_id, "identity": v.identity, "fingerprint": v.fingerprint, "replaced_by": by.get(v.slug, "")}
        for v in made
    ]
