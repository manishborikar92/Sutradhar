"""The roadmap: which films the channel makes, in what order, and where each one stands.

ledger/roadmap.yaml says what should be made; ledger/videos.yaml says what was made; YouTube says
what is live. It holds three lists:

    collections   open groups of whole stories, one YouTube playlist each; a film's `place` in one
                  is its place in the larger story (any number: 10 stands before 20)
    seasons       one long story told in numbered episodes, one playlist each
    queue         the films to make, first to last: the next run makes the first one that is not
                  scheduled or out. A film has one home, and may stand in one more playlist (`also`)

The roadmap grows only with the owner's yes: `roadmap propose` shows a change and what is wrong
with it, `roadmap approve` records the yes with its date, and nothing is made or uploaded for a
collection or season without one.
"""

from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING

from pydantic import BaseModel, Field, field_validator

from .model import ID_RE, OUT, LedgerError, Video

if TYPE_CHECKING:
    from .store import Ledger


class RoadmapError(LedgerError):
    """The roadmap names no film that may be made now; the message says what the owner decides."""


class Shelf(BaseModel):
    """One playlist on the channel."""

    id: str = Field(pattern=ID_RE)
    title: str  # the playlist's title
    about: str  # the playlist's description
    approved: str | None = None  # the date of the owner's yes

    @field_validator("approved", mode="before")
    @classmethod
    def _date(cls, v):
        return v.isoformat() if isinstance(v, date) else v


class Collection(Shelf):
    pass


class Season(Shelf):
    name: str  # as an episode's title says it, in Roman script: "Nala Damayanti"
    source: str = Field(pattern=ID_RE)  # the text it follows
    episodes: int = Field(ge=2)
    books: list[str] = []  # its larger parts, if it has them


class Entry(BaseModel):
    """One film: the story it tells (its id in the ledger or the topic research) and its place."""

    story: str = Field(pattern=ID_RE)
    title: str = ""  # what it tells, for a story not yet researched
    home: str
    place: int = 0  # in a collection
    ep: int = 0  # in a season
    also: dict[str, int] = {}  # one more collection it stands in, and its place there


class Roadmap(BaseModel):
    collections: list[Collection] = []
    seasons: list[Season] = []
    queue: list[Entry] = []

    @property
    def shelves(self) -> dict[str, Shelf]:
        return {s.id: s for s in [*self.collections, *self.seasons]}

    def entry(self, story: str) -> Entry | None:
        return next((e for e in self.queue if e.story == story), None)

    def homes(self, story: str) -> list[Shelf]:
        """The playlists a film stands in, its home first."""
        e = self.entry(story)
        return [self.shelves[h] for h in [e.home, *e.also] if h in self.shelves] if e else []

    def season_of(self, story: str) -> Season | None:
        e = self.entry(story)
        return next((s for s in self.seasons if e and s.id == e.home), None)

    def siblings(self, a: str, b: str) -> bool:
        """Are both episodes of one season? They share its heroes and its book by design."""
        s = self.season_of(a)
        return s is not None and a != b and self.season_of(b) is s

    # ------------------------------------------------------------------ what is wrong with it
    def problems(self) -> list[str]:
        """Everything that would misplace a film. An unapproved collection or season is not one:
        it only waits."""
        out, shelves, seen, due, taken = [], self.shelves, set(), {}, {}
        ids = [s.id for s in [*self.collections, *self.seasons]]
        titles = [s.title.strip().lower() for s in [*self.collections, *self.seasons]]
        out += [f"two playlists share the {what} {x!r}" for what, xs in (("id", ids), ("title", titles)) for x in sorted({x for x in xs if xs.count(x) > 1})]
        seasons = {s.id: s for s in self.seasons}
        for e in self.queue:
            if e.story in seen:
                out.append(f"{e.story}: listed twice")
                continue
            seen.add(e.story)
            if e.home not in shelves:
                out.append(f"{e.story}: no collection or season {e.home!r}")
            elif e.home in seasons:
                s, want = seasons[e.home], due.get(e.home, 0) + 1
                due[e.home] = e.ep or want
                if not e.ep:
                    out.append(f"{e.story}: no episode number in {s.id}")
                elif e.ep != want:
                    out.append(f"{e.story}: {s.id} episode {e.ep} where {want} is due")
                elif e.ep > s.episodes:
                    out.append(f"{e.story}: episode {e.ep}, but {s.id} has {s.episodes} episodes")
            elif not e.place:
                out.append(f"{e.story}: no place in {e.home}'s story order")
            else:
                out += self._place(taken, e.home, e.place, e.story)
            if len(e.also) > 1 or e.home in e.also or set(e.also) & set(seasons):
                out.append(f"{e.story}: a film stands in two playlists at most: its home, and one other collection")
                continue
            for h, place in e.also.items():
                out += self._place(taken, h, place, e.story) if h in shelves else [f"{e.story}: no collection or season {h!r}"]
        return out

    @staticmethod
    def _place(taken: dict, shelf: str, place: int, story: str) -> list[str]:
        other = taken.setdefault((shelf, place), story)
        return [] if other == story else [f"{other} and {story} share place {place} in {shelf}"]

    # ------------------------------------------------------------------ order in a playlist
    def order(self, shelf: str) -> dict[str, int]:
        return {e.story: (e.ep or e.place) if e.home == shelf else e.also[shelf] for e in self.queue if shelf in (e.home, *e.also)}

    def position(self, shelf: str, story: str, there: list[str]) -> int | None:
        """Where a film goes among the stories already in the playlist ("" for a video the ledger
        does not know): before the first that comes later in the story, or None for the end."""
        order = self.order(shelf)
        return next((i for i, s in enumerate(there) if order.get(s, -1) > order[story]), None)

    def in_order(self, shelf: str, there: list[str]) -> bool:
        order = self.order(shelf)
        known = [order[s] for s in there if s in order]
        return known == sorted(known)


# ---------------------------------------------------------------------- what comes next
def film_of(led: Ledger, story: str) -> Video | None:
    """The production that tells a story now: the live one, else the latest."""
    films = [v for v in led.videos if v.story_id == story]
    return led.live_video_for(story) or (films[-1] if films else None)


def is_out(led: Ledger, story: str) -> bool:
    v = film_of(led, story)
    return v is not None and v.status in OUT


def may_make(led: Ledger, story: str) -> str:
    """Why this story may not be made now, or "". A story the roadmap does not place may be
    started; it needs a place before it is packaged."""
    r = led.roadmap
    e = r.entry(story)
    if e is None:
        return ""
    for h in r.homes(story):
        if not h.approved:
            return f"{story}: the owner has not approved {h.title!r} yet (`python -m sutradhar roadmap approve {h.id}` records their yes)"
    s = r.season_of(story)
    before = [x for x in r.queue if s and x.home == s.id and x.ep < e.ep and not is_out(led, x.story)]
    return f"{story} is episode {e.ep} of {s.title!r}, and episode {before[0].ep} ({before[0].story}) is not scheduled yet" if before else ""


def next_entry(led: Ledger) -> Entry:
    """The film the next run makes: the first in the queue that is not scheduled or out."""
    bad = led.roadmap.problems()
    if bad:
        raise RoadmapError("ledger/roadmap.yaml: " + "; ".join(bad))
    for e in led.roadmap.queue:
        if is_out(led, e.story):
            continue
        if led.dropped(e.story):
            raise RoadmapError(f"{e.story} was researched and dropped ({led.dropped(e.story).why}): ask the owner what takes its place")
        v = film_of(led, e.story)
        if v is not None and v.status == "failed":
            raise RoadmapError(f"{e.story} is next, but its film {v.slug} failed ({v.history[-1]['why']}): ask the owner whether to carry it on")
        why = may_make(led, e.story)
        if why:
            raise RoadmapError(why)
        return e
    raise RoadmapError("the roadmap is finished: research new stories, `roadmap propose` them, and ask the owner")


def merged(led: Ledger, new: dict) -> tuple[Roadmap, list[str]]:
    """The roadmap with a proposal added, and what is wrong with it. A proposal has the roadmap's
    own lists: a playlist or a story already there is replaced, a new story joins the end of the
    queue, or stands before another with `before: <story>`."""
    r = led.roadmap.model_copy(deep=True)
    for name, kind in (("collections", Collection), ("seasons", Season)):
        have = getattr(r, name)
        for d in new.get(name) or []:
            s = kind(**d)
            at = next((i for i, x in enumerate(have) if x.id == s.id), len(have))
            have[at : at + 1] = [s]
    bad = []
    for d in new.get("queue") or []:
        d = dict(d)
        before, e = d.pop("before", ""), Entry(**d)
        stories = [x.story for x in r.queue]
        if before and before not in stories:
            bad.append(f"{e.story}: before {before!r}, which is not in the queue")
        if e.story in stories and not before:
            r.queue[stories.index(e.story)] = e
        else:
            r.queue = [x for x in r.queue if x.story != e.story]
            stories = [x.story for x in r.queue]
            r.queue.insert(stories.index(before) if before in stories else len(r.queue), e)
        if led.dropped(e.story):
            bad.append(f"{e.story}: researched and dropped: {led.dropped(e.story).why}")
    return r, bad + r.problems()


def text(led: Ledger, r: Roadmap | None = None) -> str:
    """The roadmap as a person reads it: each playlist in story order, then what is made next."""
    r = r or led.roadmap
    out = []
    state = lambda s: v.status if (v := film_of(led, s)) else "not begun"  # noqa: E731
    for s in [*r.collections, *r.seasons]:
        kind = f"season of {s.episodes} episodes" if isinstance(s, Season) else "collection"
        out.append(f"{s.title}  [{s.id}, {kind}, {'approved ' + s.approved if s.approved else 'NOT APPROVED'}]")
        out += [f"  {n:>3}  {story}  ({state(story)})" for story, n in sorted(r.order(s.id).items(), key=lambda x: x[1])]
    out.append("Made in this order:")
    todo = [e.story for e in r.queue if not is_out(led, e.story)]
    out += [f"  {'next' if i == 0 else i + 1:>4}  {s}" for i, s in enumerate(todo)] or ["  nothing left: the roadmap is finished"]
    return "\n".join(out)
