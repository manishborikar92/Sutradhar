"""The film's own requirements (01_story/requirements.yaml), written by the requirement analyst
from the story model and challenged by a second agent before anything is staged.

    questions:     every question in sutradhar/quality/questions.yaml, answered for this film:
                   does it apply here, and why
    requirements:  what this film must get right; each serves story moments or events and is
                   either measured (a check in the check language) or judged (a question for the
                   critics, answered from the frames)
    challenge:     the challenger's notes: what is missing, what has no reason, what ties the
                   film down for no gain; each accepted or rejected with a reason
    departures:    good-practice defaults this film departs from, each with a reason a second
                   agent reviewed
    changes:       requirements changed or dropped after the first list, each with a reason the
                   challenger accepted (so a check is never quietly deleted to pass)
"""

from __future__ import annotations

from functools import cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, model_validator

from ..documents import read_yaml

QUESTIONS_FILE = Path(__file__).with_name("questions.yaml")
Review = Literal["accepted", "rejected", "pending"]


class _Strict(BaseModel):
    """Unknown keys are mistakes (a typo, or a comma that split a value), not extras."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class Question(_Strict):
    id: str
    name: str
    ask: str
    probe: list[str] = []


@cache
def questions() -> tuple[Question, ...]:
    """The open list of kinds of failure every film is asked about."""
    return tuple(Question(**q) for q in read_yaml(QUESTIONS_FILE.read_text(encoding="utf-8")))


class Answer(_Strict):
    applies: bool
    why: str


class Check(_Strict):
    test: str
    when: str | list[float] | dict[str, str] = "film"
    mode: Literal["always", "ever", "start", "end"] = "always"


class Requirement(_Strict):
    id: str
    says: str  # the requirement in plain words
    serves: list[str]  # moment and event ids from the story model
    kinds: list[str] = []  # question ids from questions.yaml it answers
    kind: Literal["measure", "judge"]
    check: Check | None = None  # for kind: measure
    question: str = ""  # for kind: judge, asked of the critics with the frames in hand
    weight: Literal["must", "should"] = "must"

    @model_validator(mode="after")
    def _form(self):
        if self.kind == "measure" and self.check is None:
            raise ValueError(f"requirement {self.id}: a measured requirement needs a check")
        if self.kind == "judge" and len(self.question.strip()) < 10:
            raise ValueError(f"requirement {self.id}: a judged requirement needs a question")
        return self


class Note(_Strict):
    about: str  # a requirement id, "missing" (something the list leaves out) or "list"
    says: str
    outcome: Review = "pending"
    why: str = ""


class Challenge(_Strict):
    by: str  # who challenged: a different agent from the one who wrote the list
    notes: list[Note]
    done: bool = False


class Departure(_Strict):
    default: str  # the name of a good-practice default (sutradhar/quality/defaults.py)
    why: str  # the story reason
    serves: list[str] = []
    review: Review = "pending"
    reviewer: str = ""
    note: str = ""


class Change(_Strict):
    requirement: str
    change: Literal["added", "edited", "dropped"]
    why: str
    round: int = 1
    review: Review = "pending"


class Requirements(_Strict):
    questions: dict[str, Answer]
    requirements: list[Requirement]
    challenge: Challenge | None = None
    departures: list[Departure] = []
    changes: list[Change] = []

    def requirement(self, i: str) -> Requirement | None:
        return next((r for r in self.requirements if r.id == i), None)


def load_requirements(edir: Path) -> Requirements | None:
    p = edir / "01_story" / "requirements.yaml"
    if not p.exists():
        return None
    data = read_yaml(p.read_text(encoding="utf-8")) or {}
    try:
        return Requirements(**data)
    except Exception as e:
        raise ValueError(f"01_story/requirements.yaml: {e}") from e
