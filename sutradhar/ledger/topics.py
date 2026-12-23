"""Topic research: the stories proposed for the roadmap, and the sources of the next one on it.

An agent researches a story before its film and writes what it found to research/topics/<file>.yaml
(docs/RUNBOOK.md#ideate): at least three proposals when the choice is open (one is enough for a
story the roadmap already names), each a story with its sources quoted, the
question it would open on, why an audience would care now (searches, festivals, news, questions
people ask, each with where it was seen), and scores with reasons. `select` then:

    drops    a proposal whose story was researched and dropped, or that the duplicate check
             does not call distinct from every made film, or whose sources do not hold up
             (a primary text quoted for anything but a folk tale; accuracy at least min_accuracy)
    scores   the weighted mean of its scores (config.yaml `topics.weights`), out of 5,
    minus    `topics.same_source` per recent film from the same source text
             `topics.same_lead` per main character (first two listed) seen in a recent film
             (recent: the last `topics.recent_window` films; a story the roadmap names loses
             nothing: a season keeps its book and its heroes)

Ties break by id, so the same research ranks the same way every time. The ranking is a
recommendation: an agent may pick a lower proposal and say why (`run --pick`).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml
from pydantic import BaseModel, Field, field_validator, model_validator

from ..config import config
from .dedupe import Candidate, alias_map, characters_of, check
from .model import Story
from .store import Ledger

SCORES = ("hook", "curiosity", "originality", "accuracy", "visual")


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
    hook: str  # the question or belief the film opens on
    real_world: str = ""  # the fact today that ties the myth to the world ("and truly ...")
    interest: list[Interest] = Field(min_length=1)
    sources: list[Source] = Field(min_length=1)
    scores: dict[str, int]  # each of SCORES, 1..5
    reasons: dict[str, str] = {}  # why each score
    risks: list[str] = []  # disputed versions, sensitive points, what is folklore

    @field_validator("scores")
    @classmethod
    def _scores(cls, v: dict[str, int]) -> dict[str, int]:
        missing = [k for k in SCORES if k not in v]
        if missing:
            raise ValueError(f"scores need {missing}")
        bad = {k: x for k, x in v.items() if not 1 <= int(x) <= 5}
        if bad:
            raise ValueError(f"scores are 1..5: {bad}")
        return v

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
    score: float
    why: list[str] = field(default_factory=list)
    ok: bool = True  # False: left out, `why` says what stopped it

    def as_dict(self) -> dict:
        return {"id": self.id, "title": self.title, "score": round(self.score, 3), "ok": self.ok, "why": self.why}


def select(led: Ledger, research: TopicResearch) -> list[Pick]:
    """Every proposal, the eligible ones ranked best first, then the ones left out."""
    cfg = config(led.root)["topics"]
    recent = [v.story for v in led.recent(cfg["recent_window"])]
    aliases = alias_map([*led.stories.values(), *(p.story for p in research.proposals)])
    recent_texts = [a.text for s in recent for a in s.anchors[:1]]
    recent_leads: set[str] = set()
    for s in recent:
        recent_leads |= characters_of(Candidate(characters=s.characters[:2]), aliases)
    picks = [_judge(led, p, cfg, recent_texts, recent_leads, aliases) for p in research.proposals]
    return sorted(picks, key=lambda p: (not p.ok, -p.score, p.id))


def _judge(led: Ledger, p: Proposal, cfg: dict, recent_texts: list[str], recent_leads: set[str], aliases: dict) -> Pick:
    s = p.story
    w = cfg["weights"]
    base = sum(w[k] * p.scores[k] for k in SCORES) / sum(w[k] for k in SCORES)
    pick = Pick(s.id, s.title_en, base, [f"{base:.2f}: " + ", ".join(f"{k} {p.scores[k]}" for k in SCORES)])
    if p.scores["accuracy"] < cfg["min_accuracy"]:
        pick.ok = False
        pick.why.append(f"accuracy {p.scores['accuracy']} is under {cfg['min_accuracy']}")
    if s.kind != "folk" and not any(x.primary and x.quote.strip() for x in p.sources):
        pick.ok = False
        pick.why.append("no primary text quoted for a story that is not a folk tale")
    v = check(Candidate.from_story(s), led)
    if v.verdict != "distinct":
        pick.ok = False
        pick.why.append(f"{v.verdict}: " + ", ".join(f"{m.other} ({'; '.join(m.reasons)[:80]})" for m in v.matches if m.verdict != "distinct"))
    if led.roadmap.entry(s.id):
        return pick
    same_text = recent_texts.count(s.anchors[0].text) if s.anchors else 0
    if same_text:
        pick.score -= cfg["same_source"] * same_text
        pick.why.append(f"-{cfg['same_source'] * same_text:g}: {s.anchors[0].text} used in {same_text} recent film(s)")
    leads = characters_of(Candidate(characters=s.characters[:2]), aliases) & recent_leads
    if leads:
        pick.score -= cfg["same_lead"] * len(leads)
        pick.why.append(f"-{cfg['same_lead'] * len(leads):g}: lead(s) {sorted(leads)} in a recent film")
    return pick


def choose(led: Ledger, research: TopicResearch, pick: str | None = None) -> tuple[Proposal, list[Pick]]:
    """The proposal to make (the top eligible one, or `pick` if it is eligible) and the ranking."""
    if len(research.proposals) < 3 and not all(led.roadmap.entry(p.story.id) for p in research.proposals):
        raise ValueError(f"{len(research.proposals)} proposal(s): compare at least three when the roadmap does not name the story")
    ranked = select(led, research)
    by_id = {p.story.id: p for p in research.proposals}
    if pick:
        hit = next((r for r in ranked if r.id == pick), None)
        if hit is None:
            raise ValueError(f"no proposal {pick!r} in the topic research")
        if not hit.ok:
            raise ValueError(f"{pick} cannot be made: {'; '.join(hit.why[1:])}")
        return by_id[pick], ranked
    top = next((r for r in ranked if r.ok), None)
    if top is None:
        raise ValueError("no proposal in the topic research can be made: research more topics")
    return by_id[top.id], ranked
