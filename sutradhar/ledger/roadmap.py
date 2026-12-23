"""The roadmap: which films the channel makes, in what order, and the playlist each belongs to.

ledger/roadmap.yaml says what should be made; ledger/videos.yaml says what was made; YouTube says
what is live. It holds two lists:

    playlists   the groups the channel's films stand in, one YouTube playlist each
    queue       the films to make, first to last: the next run makes the first one that is not
                scheduled or out. A film belongs to one playlist, at its `place` in the larger
                story (any number: 10 stands before 20), whenever it is made

Two people write here. The owner decides which films are made: `roadmap add` records their yes.
The agent decides where a film belongs: `roadmap place` puts it in the playlist that suits it, or
in a new one when none does, before the owner reads the script.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from pydantic import BaseModel, Field

from .model import ID_RE, OUT, LedgerError, Video

if TYPE_CHECKING:
    from .store import Ledger

TITLE_MAX = 150  # YouTube's limit on a playlist's title


class RoadmapError(LedgerError):
    """The roadmap names no film that may be made now, or a change would spoil it."""


class Playlist(BaseModel):
    """One playlist on the channel."""

    id: str = Field(pattern=ID_RE)
    title: str = Field(min_length=3, max_length=TITLE_MAX, pattern=r"^[^<>]+$")
    about: str = Field(min_length=10, pattern=r"^[^<>]+$")  # its description on YouTube
    why: str = ""  # why it was made when others stood


class Entry(BaseModel):
    """One film: the story it tells (its id in the ledger or the topic research) and where it belongs."""

    story: str = Field(pattern=ID_RE)
    tells: str = ""  # what it tells, for a story not yet researched
    playlist: str = ""  # "" until the agent has placed it
    place: int = Field(0, ge=0)


class Roadmap(BaseModel):
    playlists: list[Playlist] = []
    queue: list[Entry] = []

    def entry(self, story: str) -> Entry | None:
        return next((e for e in self.queue if e.story == story), None)

    def playlist(self, pid: str) -> Playlist | None:
        return next((p for p in self.playlists if p.id == pid), None)

    def playlist_of(self, story: str) -> Playlist | None:
        e = self.entry(story)
        return self.playlist(e.playlist) if e else None

    def problems(self) -> list[str]:
        """Everything that would misplace a film. One not yet placed is not a problem: it waits."""
        out, seen, taken = [], set(), {}
        for what, xs in (("id", [p.id for p in self.playlists]), ("title", [_plain(p.title) for p in self.playlists])):
            out += [f"two playlists share the {what} {x!r}" for x in sorted({x for x in xs if xs.count(x) > 1})]
        for e in self.queue:
            if e.story in seen:
                out.append(f"{e.story}: listed twice")
                continue
            seen.add(e.story)
            if not e.playlist:
                continue
            if self.playlist(e.playlist) is None:
                out.append(f"{e.story}: no playlist {e.playlist!r}")
            elif not e.place:
                out.append(f"{e.story}: no place in {e.playlist}'s story order")
            else:
                other = taken.setdefault((e.playlist, e.place), e.story)
                if other != e.story:
                    out.append(f"{other} and {e.story} share place {e.place} in {e.playlist}")
        return out

    # ------------------------------------------------------------------ order in a playlist
    def order(self, pid: str) -> dict[str, int]:
        return {e.story: e.place for e in self.queue if e.playlist == pid}

    def position(self, story: str, there: list[str]) -> int | None:
        """Where a film goes among the stories already in its playlist ("" for a video the ledger
        does not know): before the first that comes later in the story, or None for the end."""
        e = self.entry(story)
        order = self.order(e.playlist)
        return next((i for i, s in enumerate(there) if order.get(s, -1) > e.place), None)

    def in_order(self, pid: str, there: list[str]) -> bool:
        order = self.order(pid)
        known = [order[s] for s in there if s in order]
        return known == sorted(known)


def _plain(title: str) -> str:
    return " ".join(title.lower().split())


# ---------------------------------------------------------------------- what comes next
def film_of(led: Ledger, story: str) -> Video | None:
    """The production that tells a story now: the live one, else the latest."""
    films = [v for v in led.videos if v.story_id == story]
    return led.live_video_for(story) or (films[-1] if films else None)


def is_out(led: Ledger, story: str) -> bool:
    v = film_of(led, story)
    return v is not None and v.status in OUT


def next_entry(led: Ledger) -> Entry:
    """The film the next run makes: the first in the queue that is not scheduled or out."""
    _sound(led.roadmap)
    for e in led.roadmap.queue:
        if is_out(led, e.story):
            continue
        if led.dropped(e.story):
            raise RoadmapError(f"{e.story} was researched and dropped ({led.dropped(e.story).why}): ask the owner what takes its place")
        v = film_of(led, e.story)
        if v is not None and v.status == "failed":
            raise RoadmapError(f"{e.story} is next, but its film {v.slug} failed ({v.history[-1]['why']}): ask the owner whether to carry it on")
        return e
    raise RoadmapError("the roadmap is finished: research new stories, propose them to the owner, and `roadmap add` the ones they choose")


# ---------------------------------------------------------------------- changing it
def add(led: Ledger, story: str, *, tells: str = "", before: str = "") -> None:
    """Put a film the owner has chosen in the queue: at the end, or before another."""
    r = led.roadmap.model_copy(deep=True)
    if led.dropped(story):
        raise RoadmapError(f"{story}: researched and dropped: {led.dropped(story).why}")
    if is_out(led, story):
        raise RoadmapError(f"{story} is already on the channel or on its way")
    if before and r.entry(before) is None:
        raise RoadmapError(f"no film {before!r} in the queue to put it before")
    if before == story:
        raise RoadmapError(f"{story} cannot stand before itself")
    e = r.entry(story) or Entry(story=story)
    e.tells = tells or e.tells
    if before or e not in r.queue:
        r.queue = [x for x in r.queue if x.story != story]
        r.queue.insert(next((i for i, x in enumerate(r.queue) if x.story == before), len(r.queue)), e)
    led.roadmap = _sound(r)


def place(led: Ledger, story: str, pid: str, *, at: int = 0, title: str = "", about: str = "", why: str = "") -> Playlist:
    """Put a film in the playlist it belongs to, at its place in the story (the end when none is
    said). A playlist that does not stand yet is made from `title`, `about` and `why`. A film that
    nobody has chosen or begun is refused: placing never adds a film to make."""
    r = led.roadmap.model_copy(deep=True)
    if r.entry(story) is None and film_of(led, story) is None:
        raise RoadmapError(f"{story} is not in the queue and has no film: the owner chooses it first (`roadmap add`)")
    e = r.entry(story)
    if is_out(led, story) and e is not None and e.playlist and e.playlist != pid:
        raise RoadmapError(f"{story} is on the channel in {r.playlist_of(story).title!r}: moving a film that is out waits for the owner")
    p = r.playlist(pid)
    if p is None:
        if not (title.strip() and about.strip() and why.strip()):
            have = "; ".join(f"{x.id} ({x.title})" for x in r.playlists)
            raise RoadmapError(f"no playlist {pid!r}: use one that stands [{have}], or make it with --title, --about and --why (why none of those suits)")
        p = Playlist(id=pid, title=title.strip(), about=about.strip(), why=why.strip())
        r.playlists.append(p)
    elif title or about or why:
        raise RoadmapError(f"the playlist {pid} stands already as {p.title!r}: leave out --title, --about and --why")
    if e is None:
        e = Entry(story=story)
        r.queue.append(e)
    others = [n for s, n in r.order(pid).items() if s != story]
    e.playlist, e.place = pid, at or (max(others, default=0) // 10 + 1) * 10
    used = {x.playlist for x in r.queue}
    r.playlists = [x for x in r.playlists if x.id in used or x.id in led.control.playlists or not x.why]  # one made for a film since moved
    led.roadmap = _sound(r)
    return p


def _sound(r: Roadmap) -> Roadmap:
    bad = r.problems()
    if bad:
        raise RoadmapError("ledger/roadmap.yaml: " + "; ".join(bad))
    return r


# ---------------------------------------------------------------------- as a person reads it
def shelf_line(led: Ledger, story: str) -> str:
    """The playlist a film goes to, as the owner is shown it: marked when it is a new one."""
    p = led.roadmap.playlist_of(story)
    if p is None:
        return ""
    return p.title + ("" if p.id in led.control.playlists else " (made on YouTube with its first film)")


def text(led: Ledger) -> str:
    """Each playlist in story order, then what is made next."""
    r, out = led.roadmap, []
    state = lambda s: v.status if (v := film_of(led, s)) else "not begun"  # noqa: E731
    for p in r.playlists:
        out += [f"{p.title}  [{p.id}]", f"      {p.about}"]
        out += [f"  {n:>3}  {story}  ({state(story)})" for story, n in sorted(r.order(p.id).items(), key=lambda x: x[1])]
    out.append("Made in this order:")
    todo = [e for e in r.queue if not is_out(led, e.story)]
    out += [f"  {'next' if i == 0 else i + 1:>4}  {e.story}" + ("" if e.playlist else "  (no playlist yet)") for i, e in enumerate(todo)] or [
        "  nothing left: the roadmap is finished"
    ]
    return "\n".join(out)
