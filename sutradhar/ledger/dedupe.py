"""Is this story already made? Checked in layers, cheapest first, against every story that is
claimed, in production, produced or published. Every verdict carries its evidence.

    1 same id          the candidate is the same story as a made one              -> duplicate
    2 source anchor    its source range overlaps a made story's range in the same
                       text, unless either marks the other separate_from          -> duplicate
    3 fingerprint      shared cast (overlap coefficient) and key events (Jaccard)  -> duplicate / review
    4 synopsis         TF-IDF cosine of character n-grams on transliterated text  -> duplicate / review
                       (a free-text idea: how much of it a story's text covers)
    5 judgment         a recorded "same" or "different" (ledger/research.yaml) settles layers 3-4,
                       and so does being episodes of one season

"review" means an agent must decide and record why (`sutradhar ledger judge`); unattended
runs treat review as duplicate and move on. Thresholds: config.yaml `dedupe`.

A public video on the channel that no production made (ledger/channel.yaml, read in by
`youtube sync`) is known only by its title: two of a story's characters in it, or one that no
other recorded story has, is a "review" (settle it with `ledger judge different <story> youtube:<id>`).
"""

from __future__ import annotations

import math
from collections import Counter
from dataclasses import dataclass, field

from ..config import config
from .model import Anchor, Story
from .store import Ledger
from .text import fold, jaccard, name_key, tokens


@dataclass
class Candidate:
    """A story under consideration: a topic research proposal, a recorded story or free text."""

    id: str = ""
    title: str = ""
    aliases: list[str] = field(default_factory=list)
    anchors: list[Anchor] = field(default_factory=list)
    characters: list[str] = field(default_factory=list)
    events: list[str] = field(default_factory=list)
    synopsis: str = ""
    structured: bool = True  # False for free text: no character or event lists to compare
    separate_from: list[str] = field(default_factory=list)  # stories it shares a range with but is not

    @classmethod
    def from_story(cls, s: Story) -> Candidate:
        names = [s.title_hi, *s.aliases]
        return cls(s.id, s.title_en, names, list(s.anchors), list(s.characters), list(s.events), s.synopsis, separate_from=list(s.separate_from))

    @classmethod
    def from_text(cls, text: str) -> Candidate:
        return cls(title=text, synopsis=text, structured=False)

    def text(self) -> str:
        return " ".join([self.title, *self.aliases, *[c.replace("|", " ") for c in self.characters], *self.events, self.synopsis])


@dataclass
class Match:
    other: str
    score: float = 0.0  # the strongest similarity, for ranking
    same_id: bool = False
    anchor: str = ""  # the overlapping range, if any
    fingerprint: float = 0.0
    synopsis: float = 0.0
    judged: str = ""  # "same" or "different" when a judgment settles it
    verdict: str = "distinct"
    reasons: list[str] = field(default_factory=list)


@dataclass
class Verdict:
    verdict: str  # duplicate, review, distinct or dropped
    candidate: str
    matches: list[Match]

    def as_dict(self) -> dict:
        return {
            "verdict": self.verdict,
            "candidate": self.candidate,
            "matches": [
                {
                    "other": m.other,
                    "verdict": m.verdict,
                    "fingerprint": round(m.fingerprint, 3),
                    "synopsis": round(m.synopsis, 3),
                    "anchor": m.anchor,
                    "judged": m.judged,
                    "reasons": m.reasons,
                }
                for m in self.matches
                if m.verdict != "distinct" or m.score >= 0.2
            ][:5],
        }


# ---------------------------------------------------------------- names and fingerprints
def alias_map(stories) -> dict[str, str]:
    """Character spellings to one canonical key. A character written "Narasimha|Nrisimha|नृसिंह"
    in any catalog entry makes all three spellings the same character everywhere."""
    m: dict[str, str] = {}
    for s in stories:
        for c in s.characters:
            names = [x for x in c.split("|") if x.strip()]
            if names:
                canon = name_key(names[0])
                for n in names:
                    m.setdefault(name_key(n), canon)
    return m


def characters_of(c: Candidate, aliases: dict[str, str]) -> set[str]:
    if c.structured:
        return {aliases.get(name_key(x.split("|")[0]), name_key(x.split("|")[0])) for x in c.characters if x.strip()}
    words = fold(c.text()).split()
    keys = {name_key(w) for w in words} | {name_key(" ".join(p)) for p in zip(words, words[1:], strict=False)}
    return {aliases[k] for k in keys if k in aliases}


def event_tokens(c: Candidate, aliases: dict[str, str]) -> set[str]:
    """Content words of the key events, without the character names (those count apart)."""
    names = set(aliases) | set(aliases.values())
    ev: set[str] = set()
    for e in c.events:
        ev |= {t for t in tokens(e) if t not in names}
    return ev


def fingerprint_score(a: Candidate, b: Candidate, aliases: dict[str, str]) -> float:
    """Half from the cast (overlap coefficient: a retelling may list fewer people), half from
    the key events (Jaccard of content words). The same hero in a different story scores low:
    the rest of the cast and the events differ."""
    ca, cb = characters_of(a, aliases), characters_of(b, aliases)
    cast = len(ca & cb) / min(len(ca), len(cb)) if ca and cb else 0.0
    return 0.5 * cast + 0.5 * jaccard(event_tokens(a, aliases), event_tokens(b, aliases))


# ---------------------------------------------------------------- synopsis similarity
def _grams(text: str, lo: int = 3, hi: int = 5) -> Counter:
    out: Counter = Counter()
    for w in (name_key(x) for x in fold(text).split()):
        if len(w) < 3:
            continue
        w = f" {w} "
        for n in range(lo, hi + 1):
            out.update(w[i : i + n] for i in range(len(w) - n + 1))
    return out


class Tfidf:
    """Character n-gram TF-IDF over a fixed corpus; cosine between any two texts."""

    def __init__(self, corpus: list[str]):
        self.n = len(corpus)
        df: Counter = Counter()
        for t in corpus:
            df.update(set(_grams(t)))
        self.idf = {g: math.log((1 + self.n) / (1 + d)) + 1 for g, d in df.items()}

    def vec(self, text: str) -> dict[str, float]:
        g = _grams(text)
        v = {k: (1 + math.log(c)) * self.idf.get(k, math.log(1 + self.n) + 1) for k, c in g.items()}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1.0
        return {k: x / norm for k, x in v.items()}

    def coverage(self, query: str, doc: str) -> float:
        """Share of the query's (IDF-squared) n-gram weight that also occurs in doc. For short
        free-text ideas, where cosine against a long synopsis is always small."""
        gq, gd = set(_grams(query)), set(_grams(doc))
        w = lambda g: self.idf.get(g, math.log(1 + self.n) + 1) ** 2  # noqa: E731
        total = sum(w(g) for g in gq)
        return sum(w(g) for g in gq & gd) / total if total else 0.0

    @staticmethod
    def cos(a: dict, b: dict) -> float:
        if len(a) > len(b):
            a, b = b, a
        return sum(x * b.get(k, 0.0) for k, x in a.items())


# ---------------------------------------------------------------- the check
def compare(c: Candidate, s: Story, led: Ledger, tf: Tfidf, aliases: dict[str, str]) -> Match:
    t = config(led.root)["dedupe"]
    m = Match(other=s.id)
    if c.id and c.id == s.id:
        m.same_id, m.verdict, m.score = True, "duplicate", 1.0
        m.reasons.append("same story")
        return m
    other = Candidate.from_story(s)
    if c.id and (c.id in s.separate_from or s.id in c.separate_from):
        m.reasons.append("marked as separate stories")
        return m
    for a in c.anchors:
        for b in s.anchors:
            if a.overlaps(b):
                m.anchor = f"{a.text} {a.start}-{a.end} overlaps {b.start}-{b.end}"
    if not c.structured:  # free text: how much of the idea the story's text already covers
        m.synopsis = tf.coverage(c.text(), other.text())
        m.score = m.synopsis
        if m.synopsis >= t["text_block"]:
            m.verdict = "duplicate"
        elif m.synopsis >= t["text_review"]:
            m.verdict = "review"
        if m.verdict != "distinct":
            m.reasons.append(
                f"the idea's words are {m.synopsis:.0%} covered by this story (review from {t['text_review']:.0%}, block at {t['text_block']:.0%})"
            )
        return _judged(m, c, s, led)
    m.fingerprint = fingerprint_score(c, other, aliases)
    m.synopsis = tf.cos(tf.vec(c.text()), tf.vec(other.text()))
    m.score = max(m.fingerprint, m.synopsis, 1.0 if m.anchor else 0.0)
    if m.anchor:
        m.verdict = "duplicate"
        m.reasons.append(f"same source passage: {m.anchor}")
        return m
    if m.fingerprint >= t["fingerprint_block"]:
        m.verdict = "duplicate"
        m.reasons.append(f"characters and events overlap {m.fingerprint:.2f} (block at {t['fingerprint_block']})")
    elif m.fingerprint >= t["fingerprint_review"]:
        m.verdict = "review"
        m.reasons.append(f"characters and events overlap {m.fingerprint:.2f} (review from {t['fingerprint_review']})")
    if m.synopsis >= t["synopsis_block"]:
        m.verdict = "duplicate"
        m.reasons.append(f"synopsis similarity {m.synopsis:.2f} (block at {t['synopsis_block']})")
    elif m.synopsis >= t["synopsis_review"] and m.verdict == "distinct":
        m.verdict = "review"
        m.reasons.append(f"synopsis similarity {m.synopsis:.2f} (review from {t['synopsis_review']})")
    return _judged(m, c, s, led)


def _judged(m: Match, c: Candidate, s: Story, led: Ledger) -> Match:
    """A recorded judgment settles the similarity layers (not a shared id or source passage)."""
    j = led.judged(c.id or c.title, s.id) if (c.id or c.title) else None
    if j and (m.verdict != "distinct" or j.kind == "same"):
        m.judged = j.kind
        m.verdict = "duplicate" if j.kind == "same" else "distinct"
        m.reasons.append(f"judged {j.kind} on {j.at[:10]}: {j.why}")
    elif not j and m.verdict != "distinct" and led.roadmap.siblings(c.id, s.id):
        m.verdict = "distinct"
        m.reasons.append("episodes of one season: the same heroes, another part of the story")
    return m


def check(c: Candidate, led: Ledger, *, against: list[Story] | None = None, own_slug: str = "") -> Verdict:
    """Compare a candidate with every made story (or `against`). `own_slug` skips the
    candidate's own production when an episode re-checks itself."""
    if c.id and led.dropped(c.id):
        j = led.dropped(c.id)
        return Verdict("dropped", c.id, [Match(other=c.id, verdict="dropped", reasons=[f"researched and dropped on {j.at[:10]}: {j.why}"])])
    pool = against if against is not None else led.made()
    own = led.video(own_slug) if own_slug else None
    if own:  # an episode re-checking itself: its own story is not a duplicate of itself
        pool = [s for s in pool if s.id != own.story_id]
    aliases = alias_map(led.stories.values())
    tf = Tfidf([Candidate.from_story(s).text() for s in led.stories.values()] + [c.text()])
    matches = sorted((compare(c, s, led, tf, aliases) for s in pool), key=lambda m: -m.score)
    if against is None:
        matches = sorted([*matches, *_on_channel(c, led)], key=lambda m: -m.score)
    order = {"duplicate": 2, "review": 1, "distinct": 0}
    worst = max((m.verdict for m in matches), key=lambda v: order[v], default="distinct")
    return Verdict(worst, c.id or c.title, matches)


def _on_channel(c: Candidate, led: Ledger) -> list[Match]:
    """Public videos nobody here made whose titles name the candidate's characters."""
    if not c.structured:
        return []
    others = [s for s in led.stories.values() if s.id != c.id]
    aliases = alias_map([*others, Story(id="candidate", title_en="", kind="folk", synopsis="", characters=c.characters)])
    cast = characters_of(c, aliases)
    shared = set().union(*(characters_of(Candidate.from_story(s), aliases) for s in others)) if others else set()
    out = []
    for v in led.channel:
        named = characters_of(Candidate.from_text(v.title), aliases) & cast
        if len(named) < 2 and not named - shared:
            continue
        m = Match(other=f"youtube:{v.id}", score=0.5, verdict="review", reasons=[f"a public video names {sorted(named)}: {v.title}"])
        j = led.judged(c.id, m.other)
        if j:
            m.judged, m.verdict = j.kind, "duplicate" if j.kind == "same" else "distinct"
            m.reasons.append(f"judged {j.kind} on {j.at[:10]}: {j.why}")
        out.append(m)
    return out


def resolve(text: str, led: Ledger, n: int = 3) -> list[tuple[str, float]]:
    """The recorded stories a free-text idea most likely is, best first."""
    tf = Tfidf([Candidate.from_story(s).text() for s in led.stories.values()] + [text])
    scored = sorted(((s.id, tf.coverage(text, Candidate.from_story(s).text())) for s in led.stories.values()), key=lambda x: (-x[1], x[0]))
    return [(i, round(x, 3)) for i, x in scored[:n]]
