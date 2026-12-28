"""Topic research: the stories proposed for the roadmap, and the sources of the next one on it.

An agent researches a story before its film and writes what it found to research/topics/<file>.yaml
(docs/RUNBOOK.md#choosing-the-story): at least three proposals when the choice is open (one is enough for a
story the roadmap already names), each a story with its sources quoted, its first moment, who in it
has to choose and what it costs them, and why an audience would care now (searches, festivals, news,
questions people ask, each with where it was seen). `select` then:

    drops    a proposal whose story was researched and dropped, or that the duplicate check
             does not call distinct from every made film, or with no primary text quoted (a folk
             tale aside)
    orders   the rest as a fresh reader does (reader.order_topics), who found none of them
    moves    one down by `topics.same_source` places per recent film from the same source text, and
             `topics.same_lead` per main character (first two listed) seen in a recent film
             (recent: the last `topics.recent_window` films)

The order is a recommendation: an agent may pick a lower proposal and say why (`run --pick`).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml
from pydantic import BaseModel, Field, model_validator

from ..config import config
from .dedupe import Candidate, alias_map, characters_of, check
from .model import Story
from .store import Ledger


class Source(BaseModel):
    """Where a fact was read: a text and place in it, a page, and the words it says."""

    title: str
    ref: str = ""  # chapter, verse, page
    url: str = ""
    quote: str = ""  # word for word, from the page that was read
    primary: bool = False  # the scripture, epic or purana itself (in any translation)


class Interest(BaseModel):
    """A sign that people want this story now, and where it was seen."""

    signal: str
    source: str


class Proposal(BaseModel):
    story: Story
    hook: str  # the first moment: what we meet that has to be followed
    choice: str = ""  # who has to choose, and what it costs them
    real_world: str = ""  # something of today the story meets, if it does; a film need not say it
    interest: list[Interest] = Field(min_length=1)
    sources: list[Source] = Field(min_length=1)
    risks: list[str] = []  # disputed versions, sensitive points, what is folklore

    @model_validator(mode="after")
    def _sourced(self):
        if not any(s.quote.strip() for s in self.sources):
            raise ValueError(f"{self.story.id}: quote at least one source word for word")
        return self


class Rejected(BaseModel):
    title: str
    why: str


class TopicResearch(BaseModel):
    researched_at: str  # ISO date
    by: str = ""
    method: str  # how the research was done: where it searched and what it read
    proposals: list[Proposal] = Field(min_length=1)
    rejected: list[Rejected] = []  # ideas looked at and set aside, with why

    @model_validator(mode="after")
    def _ids(self):
        ids = [p.story.id for p in self.proposals]
        dup = {i for i in ids if ids.count(i) > 1}
        if dup:
            raise ValueError(f"proposal ids used twice: {sorted(dup)}")
        return self


def load_research(path: Path) -> TopicResearch:
    return TopicResearch(**(yaml.safe_load(Path(path).read_text(encoding="utf-8")) or {}))


@dataclass
class Pick:
    id: str
    title: str
    place: float  # 1 is the one to make
    why: list[str] = field(default_factory=list)
    ok: bool = True  # False: left out, `why` says what stopped it

    def as_dict(self) -> dict:
        return {"id": self.id, "title": self.title, "place": round(self.place, 2), "ok": self.ok, "why": self.why}


def select(led: Ledger, research: TopicResearch, order=None) -> list[Pick]:
    """Every proposal, the ones that can be made best first, then the ones left out. `order` puts a
    list of proposals in a reader's order (their ids); without it they stand as they were written."""
    cfg = config(led.root)["topics"]
    recent = [v.story for v in led.recent(cfg["recent_window"])]
    aliases = alias_map([*led.stories.values(), *(p.story for p in research.proposals)])
    recent_texts = [a.text for s in recent for a in s.anchors[:1]]
    recent_leads: set[str] = set()
    for s in recent:
        recent_leads |= characters_of(Candidate(characters=s.characters[:2]), aliases)
    picks = {p.story.id: _judge(led, p) for p in research.proposals}
    able = [p for p in research.proposals if picks[p.story.id].ok]
    for n, sid in enumerate(order(able) if order and able else [p.story.id for p in able], 1):
        picks[sid].place = n
        _vary(picks[sid], next(p.story for p in able if p.story.id == sid), cfg, recent_texts, recent_leads, aliases)
    return sorted(picks.values(), key=lambda p: (not p.ok, p.place, p.id))


def _judge(led: Ledger, p: Proposal) -> Pick:
    """Can this one be made at all?"""
    s = p.story
    pick = Pick(s.id, s.title_en, 0.0)
    if s.kind != "folk" and not any(x.primary and x.quote.strip() for x in p.sources):
        pick.ok = False
        pick.why.append("no primary text quoted for a story that is not a folk tale")
    v = check(Candidate.from_story(s), led)
    if v.verdict != "distinct":
        pick.ok = False
        pick.why.append(f"{v.verdict}: " + ", ".join(f"{m.other} ({'; '.join(m.reasons)[:80]})" for m in v.matches if m.verdict != "distinct"))
    return pick


def _vary(pick: Pick, s: Story, cfg: dict, recent_texts: list[str], recent_leads: set[str], aliases: dict) -> None:
    pick.why.append(f"place {pick.place:g} for a fresh reader")
    same_text = recent_texts.count(s.anchors[0].text) if s.anchors else 0
    if same_text:
        pick.place += cfg["same_source"] * same_text
        pick.why.append(f"+{cfg['same_source'] * same_text:g}: {s.anchors[0].text} used in {same_text} recent film(s)")
    leads = characters_of(Candidate(characters=s.characters[:2]), aliases) & recent_leads
    if leads:
        pick.place += cfg["same_lead"] * len(leads)
        pick.why.append(f"+{cfg['same_lead'] * len(leads):g}: lead(s) {sorted(leads)} in a recent film")


def choose(led: Ledger, research: TopicResearch, pick: str | None = None, order=None) -> tuple[Proposal, list[Pick]]:
    """The proposal to make (the first that can be, or `pick` if it can be) and the ranking."""
    if len(research.proposals) < 3 and not all(led.roadmap.entry(p.story.id) for p in research.proposals):
        raise ValueError(f"{len(research.proposals)} proposal(s): compare at least three when the roadmap does not name the story")
    ranked = select(led, research, None if pick else order)
    by_id = {p.story.id: p for p in research.proposals}
    if pick:
        hit = next((r for r in ranked if r.id == pick), None)
        if hit is None:
            raise ValueError(f"no proposal {pick!r} in the topic research")
        if not hit.ok:
            raise ValueError(f"{pick} cannot be made: {'; '.join(hit.why)}")
        return by_id[pick], ranked
    top = next((r for r in ranked if r.ok), None)
    if top is None:
        raise ValueError("no proposal in the topic research can be made: research more topics")
    return by_id[top.id], ranked
