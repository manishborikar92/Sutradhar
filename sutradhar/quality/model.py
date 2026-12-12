"""The story model (01_story/model.yaml): one general description of any film, from which the
film's own requirements are written and against which its logic is checked.

It holds the entities in the story, the places, the propositions the story turns on (things that
can be true or false, and can be believed or not), the events in time order with who noticed
each one, and the moments of the film with what each character feels and wants in them.

Beliefs are not written by hand moment by moment: they follow from what each character noticed
(`beliefs`). A character believes what the last event they noticed about a proposition showed
them, or what they believed at the start. The model's own claims about beliefs (`minds` in a
moment) are then checked against that, so a mind that "knows" something it never had a way to
learn is caught. Nothing here knows any particular story.
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from ..documents import read_yaml

KINDS = ("character", "animal", "group", "object", "place", "force")
SENSES = ("sight", "sound", "touch", "smell")
AUDIENCE = "audience"


class _Strict(BaseModel):
    """Unknown keys are mistakes (a typo, or a comma that split a value), not extras."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class Entity(_Strict):
    id: str
    kind: Literal[KINDS]  # type: ignore[valid-type]
    is_: str = Field(alias="is")  # what it is, in a few words
    traits: list[str] = []
    # what this entity believes when the film starts: {proposition id: true/false}
    believes: dict[str, bool] = {}

    @property
    def minded(self) -> bool:
        return self.kind in ("character", "animal", "group")


class Place(_Strict):
    id: str
    is_: str = Field(alias="is")
    contains: list[str] = []  # entity ids found here
    near: list[str] = []  # other place ids next to this one


class Proposition(_Strict):
    """Something the story turns on that can be true or false: "the box holds gold"."""

    id: str
    says: str
    holds: bool  # true or false when the film starts; events may change it


class Notice(_Strict):
    """Who noticed an event, and how."""

    who: str
    by: Literal[SENSES] = "sight"  # type: ignore[valid-type]


class Event(_Strict):
    id: str
    t: float = Field(ge=0)
    who: list[str] = []  # who does it (entity ids); empty for something that just happens
    does: str
    # the world afterwards: {proposition id: true/false}
    makes: dict[str, bool] = {}
    # what noticing this event leads someone to believe: {proposition id: true/false}. A value
    # that differs from the truth is a deception.
    shows: dict[str, bool] = {}
    # who the impression in `shows` is for; empty: everyone who notices the event. Someone who
    # notices it but is not listed (the audience in on a trick, say) is not taken in by it.
    shown_to: list[str] = []
    noticed_by: list[Notice] = []
    # the audience notices every event unless it is kept from them
    audience: bool = True
    secret_from: list[str] = []  # entities who must not notice it
    reacts_to: str = ""  # the event this one is a reaction to
    # why the doers act: what they must believe for this action to make sense
    because: dict[str, bool] = {}
    # object states afterwards, for continuity: {entity id: {key: value}}
    state: dict[str, dict[str, str | float | bool]] = {}
    where: str = ""  # place id; the moment's place when empty

    @model_validator(mode="before")
    @classmethod
    def _notices(cls, data):
        # noticed_by may be written as plain ids: [a, b] or [{who: a, by: sound}]
        nb = data.get("noticed_by") if isinstance(data, dict) else None
        if isinstance(nb, list):
            data["noticed_by"] = [{"who": n} if isinstance(n, str) else n for n in nb]
        return data

    def noticers(self) -> set[str]:
        return {n.who for n in self.noticed_by} | ({AUDIENCE} if self.audience else set())


class Mind(_Strict):
    """A character in one moment: what they feel, want and show, and any beliefs the model
    claims they hold (checked against what they noticed)."""

    feels: str | list[str]
    wants: str = ""
    shows: str = ""  # what they let others see, when it differs from what they feel
    believes: dict[str, bool] = {}


class Moment(_Strict):
    id: str
    t: float = Field(ge=0)
    end: float
    where: str  # place id
    what: str  # what happens, in a sentence
    minds: dict[str, Mind] = {}
    # what the moment is for: the effect on the viewer, e.g. "suspense", "a laugh", "relief"
    effect: str = ""

    @model_validator(mode="after")
    def _span(self):
        if self.end <= self.t:
            raise ValueError(f"moment {self.id}: end {self.end} must be after t {self.t}")
        return self


class StoryModel(_Strict):
    """01_story/model.yaml."""

    effect: str  # what the whole film should leave the viewer with
    entities: list[Entity]
    places: list[Place]
    propositions: list[Proposition] = []
    events: list[Event]
    moments: list[Moment]
    # what the audience must believe by the end for the film to work: {proposition id: value}
    audience_must_end_believing: dict[str, bool] = {}
    audience_believes: dict[str, bool] = {}  # what the audience believes at the start

    # ------------------------------------------------------------------ lookups
    def entity(self, i: str) -> Entity | None:
        return next((e for e in self.entities if e.id == i), None)

    def event(self, i: str) -> Event | None:
        return next((e for e in self.events if e.id == i), None)

    def moment(self, i: str) -> Moment | None:
        return next((m for m in self.moments if m.id == i), None)

    def moment_at(self, t: float) -> Moment | None:
        ms = sorted(self.moments, key=lambda m: m.t)
        for m in ms:
            if m.t <= t < m.end:
                return m
        return ms[-1] if ms and abs(t - ms[-1].end) < 1e-6 else None

    def ids(self) -> dict[str, str]:
        """Every id in the model and what it names: entity, place, proposition, event, moment."""
        out: dict[str, str] = {}
        for kind, items in (
            ("entity", self.entities),
            ("place", self.places),
            ("proposition", self.propositions),
            ("event", self.events),
            ("moment", self.moments),
        ):
            for x in items:
                out.setdefault(x.id, kind)
        return out

    def ordered_events(self) -> list[Event]:
        return sorted(self.events, key=lambda e: e.t)

    # ------------------------------------------------------------------ truth and belief
    def truth(self, prop: str, t: float) -> bool | None:
        """Whether a proposition holds just after time t (events at t count)."""
        p = next((p for p in self.propositions if p.id == prop), None)
        if p is None:
            return None
        v = p.holds
        for e in self.ordered_events():
            if e.t <= t + 1e-9 and prop in e.makes:
                v = e.makes[prop]
        return v

    def belief(self, who: str, prop: str, t: float) -> bool | None:
        """What `who` (an entity id or "audience") believes about a proposition just after time t:
        what the last event they did or noticed made true or showed them, else what they
        believed at the start, else None (no belief). What an event shows reaches those who
        notice it (a doer counts only when listed in `noticed_by`), never anyone left out of its
        `shown_to`."""
        if who == AUDIENCE:
            v = self.audience_believes.get(prop)
        else:
            ent = self.entity(who)
            v = ent.believes.get(prop) if ent else None
        for e in self.ordered_events():
            if e.t > t + 1e-9:
                break
            doer, noticer = who in e.who, who in e.noticers()
            if not (doer or noticer):
                continue
            if prop in e.makes:  # a change one did or saw happen is known as it is
                v = e.makes[prop]
            elif prop in e.shows and noticer and (not e.shown_to or who in e.shown_to):
                v = e.shows[prop]
        return v

    def noticed(self, who: str, event_id: str) -> bool:
        e = self.event(event_id)
        return bool(e) and (who in e.noticers() or who in e.who)

    def false_beliefs(self) -> list[tuple[str, str, float]]:
        """Every (who, proposition, time) where someone's belief is not the truth, taken at each
        event time: the deceptions and dramatic irony the requirements must look after."""
        out = []
        minded = [e.id for e in self.entities if e.minded] + [AUDIENCE]
        for ev in self.ordered_events():
            for who in minded:
                for p in self.propositions:
                    b = self.belief(who, p.id, ev.t)
                    if b is not None and b != self.truth(p.id, ev.t):
                        out.append((who, p.id, ev.t))
        return out


def load_model(edir: Path) -> StoryModel | None:
    p = edir / "01_story" / "model.yaml"
    if not p.exists():
        return None
    data = read_yaml(p.read_text(encoding="utf-8")) or {}
    try:
        return StoryModel(**data)
    except Exception as e:
        raise ValueError(f"01_story/model.yaml: {e}") from e
