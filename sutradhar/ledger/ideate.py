"""Which story next? Rank the catalog's available stories for variety and readiness.

Score, highest first (ties broken by id so every run ranks the same way):

    priority                 1..5 from the catalog (how strong a short the story makes)
    - 1 per recent film      from the same source text (recent: ideate.recent_window)
    - 1.5 per shared lead    a main character (first two listed) seen in a recent film
    + 0.5                    anchors already verified by a dossier
    - 0.5                    folk tale (needs a written source or an on-screen label)

A story is left out when it is not available, was researched and dropped, or the duplicate
check does not call it distinct from every made story. The list is a recommendation: an
agent may pick a lower one and say why; `--story` on `run` pins one.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from ..config import config
from .dedupe import Candidate, alias_map, characters_of, check
from .model import Story
from .store import Ledger


@dataclass
class Pick:
    id: str
    title: str
    score: float
    why: list[str] = field(default_factory=list)


def rank(led: Ledger, n: int | None = None) -> list[Pick]:
    cfg = config(led.root)["ideate"]
    n = n or cfg["candidates"]
    recent = [led.stories[v.story_id] for v in led.recent(cfg["recent_window"]) if v.story_id in led.stories]
    aliases = alias_map(led.stories.values())
    recent_texts = [a.text for s in recent for a in s.anchors[:1]]
    recent_leads = set()
    for s in recent:
        recent_leads |= characters_of(Candidate(characters=s.characters[:2]), aliases)
    picks = []
    for s in led.stories.values():
        if s.status != "available" or led.dropped(s.id):
            continue
        v = check(Candidate.from_story(s), led)
        if v.verdict != "distinct":
            continue
        picks.append(_score(s, recent_texts, recent_leads, aliases))
    picks.sort(key=lambda p: (-p.score, p.id))
    return picks[:n]


def _score(s: Story, recent_texts: list[str], recent_leads: set[str], aliases: dict) -> Pick:
    p = Pick(s.id, s.title_en, float(s.priority), [f"priority {s.priority}"])
    same_text = recent_texts.count(s.anchors[0].text) if s.anchors else 0
    if same_text:
        p.score -= same_text
        p.why.append(f"-{same_text}: {s.anchors[0].text} used in {same_text} recent film(s)")
    leads = characters_of(Candidate(characters=s.characters[:2]), aliases) & recent_leads
    if leads:
        p.score -= 1.5 * len(leads)
        p.why.append(f"-{1.5 * len(leads):g}: lead(s) {sorted(leads)} in a recent film")
    if s.verified:
        p.score += 0.5
        p.why.append("+0.5: anchors verified")
    if s.kind == "folk":
        p.score -= 0.5
        p.why.append("-0.5: folk tale, needs a written source or a label")
    return p
