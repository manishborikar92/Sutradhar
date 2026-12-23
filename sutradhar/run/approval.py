"""The owner's yes. A film stops for it twice: at `go_ahead` (the story, the script, its playlist and
what its narration costs) and at `schedule` (the finished film, its title and when it goes public).

Each yes is kept in episodes/<slug>/approvals.yaml, in the owner's own words, for exactly what they
were shown (`shown` is its digest). Change that, and the film stops for a fresh yes. A yes to the
script is also the only thing narration credits are spent on, up to the amount it named.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

import yaml
from pydantic import BaseModel

from ..documents import load_all, script_digest
from ..ledger import Ledger, now
from ..paths import episode_dir

FILE = "approvals.yaml"
HEAD = "# The owner's yes at each of the film's two stops, written by `run <slug> --approved`. Never by hand.\n"


class Approval(BaseModel):
    shown: str  # digest of what the owner was shown
    at: str
    words: str  # the owner's own
    chars: int = 0  # narration characters it allows (what the provider bills by)
    spent: int = 0


def load(root: Path, slug: str) -> dict[str, Approval]:
    p = episode_dir(root, slug) / FILE
    d = (yaml.safe_load(p.read_text(encoding="utf-8")) or {}) if p.exists() else {}
    return {k: Approval(**v) for k, v in d.items()}


def save(root: Path, slug: str, yes: dict[str, Approval]) -> None:
    body = yaml.safe_dump({k: v.model_dump() for k, v in yes.items()}, allow_unicode=True, sort_keys=False, width=110)
    (episode_dir(root, slug) / FILE).write_text(HEAD + body, encoding="utf-8")


def digest(*parts: object) -> str:
    return hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()[:12]


def script_shown(root: Path, slug: str) -> str:
    """The words and who says them (or, with no script, the story's arc), and the playlist. Not the
    voice directions or the beats' times, which settle once the takes are recorded."""
    d = load_all(episode_dir(root, slug))
    sc, story = d["script"], d["story"]
    told = script_digest(sc) if sc and sc.lines else digest(story.arc.model_dump() if story else "")
    led = Ledger.load(root)
    v = led.video(slug)
    p = led.roadmap.playlist_of(v.story_id) if v else None
    return digest(told, p.id if p else "")


def chars_left(root: Path, slug: str) -> int:
    """Narration characters the owner's yes to this very script still allows."""
    a = load(root, slug).get("go_ahead")
    return max(0, a.chars - a.spent) if a and a.shown == script_shown(root, slug) else 0


def spend(root: Path, slug: str, chars: int) -> None:
    yes = load(root, slug)
    if "go_ahead" in yes and chars > 0:
        yes["go_ahead"].spent += chars
        save(root, slug, yes)


def give(root: Path, slug: str, stage: str, shown: str, words: str, chars: int = 0) -> None:
    yes = load(root, slug)
    yes[stage] = Approval(shown=shown, at=now(), words=words, chars=chars)
    save(root, slug, yes)


def allow_more(root: Path, slug: str, chars: int, words: str) -> None:
    """The owner allows this many characters from here on (a line read again, a longer direction)."""
    yes = load(root, slug)
    a = yes["go_ahead"]
    a.chars, a.words = a.spent + chars, f"{a.words}; {words}"
    save(root, slug, yes)
