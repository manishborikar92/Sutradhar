"""The test suite's own sample film (tests/fixtures/sample) and a project root to make it in.

Tests that need a clean studio copy the sample into a temporary root with a fresh ledger
(no recorded films) and config. Known stories for the duplicate check (tests/fixtures/stories.yaml)
and topic research to start runs from (tests/fixtures/topics.yaml) are test data.
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

import pytest
import yaml

from sutradhar.ledger import Ledger, Roadmap, Story
from sutradhar.paths import ROOT

FIXTURES = Path(__file__).parent / "fixtures"
SAMPLE_DIR = FIXTURES / "sample"
TOPICS = FIXTURES / "topics.yaml"
STORIES = {s["id"]: Story(**s) for s in yaml.safe_load((FIXTURES / "stories.yaml").read_text(encoding="utf-8"))["stories"]}
SAMPLE = "sample"
SHELF = {"id": "kings", "title": "राजा · Kings and Sages", "about": "Kings and sages.", "approved": "2026-12-12"}
SAMPLE_STORY = Story(
    id="king-and-sage",
    title_en="The King and the Sage",
    title_hi="राजा और ऋषि",
    kind="folk",
    characters=["King", "Sage", "Guard"],
    events=["the king walks at dawn to the sage's hut", "he bows before the sage", "the sage blesses him and the altar flame rises"],
    synopsis="A king walks with his guard through the forest at dawn to a sage's hut, bows, and is blessed.",
)


def link_dir(link: Path, target: Path) -> None:
    """Make `link` stand for the folder `target`. Windows lets only an administrator make a
    symbolic link, so there it is a junction, which anyone may make. Removing the test's folder
    removes the link, never what it points at."""
    if sys.platform == "win32":
        import _winapi

        _winapi.CreateJunction(str(target), str(link))
    else:
        link.symlink_to(target, target_is_directory=True)


def fresh_ledger(root: Path) -> Ledger:
    """The ledger copied into `root` as a fresh project starts it: the films the repository
    ships are not part of it. Saved, and returned for more changes."""
    led = Ledger.load(root)
    led.videos, led.channel, led.roadmap = [], [], Roadmap()
    led.control.channel_id = led.control.channel_title = ""  # no channel pinned yet
    led.control.playlists = {}
    led.control.publishing = "off"  # as a new project starts, whatever the studio's own switch says
    led.save()
    return led


def sample_root(root: Path, *, made: bool = False) -> Path:
    """Copy the ledger (with no films recorded), config and the sample film into `root`, with the
    theatre library linked beside it so the film's imports resolve. made=True records the film
    as approved, as `approve` would."""
    shutil.copytree(ROOT / "ledger", root / "ledger", dirs_exist_ok=True)
    if not (root / "theatre").exists():
        link_dir(root / "theatre", ROOT / "theatre")
    if not (root / "config.yaml").exists():
        shutil.copy(ROOT / "config.yaml", root / "config.yaml")
    shutil.copytree(SAMPLE_DIR, root / "episodes" / SAMPLE, ignore=shutil.ignore_patterns("__pycache__"))
    led = fresh_ledger(root)
    led.roadmap = Roadmap(collections=[SHELF], queue=[{"story": SAMPLE_STORY.id, "home": SHELF["id"], "place": 20}])
    v = led.claim(SAMPLE_STORY, SAMPLE, by="tests")  # as `run` claims it from topic research
    led.progress(SAMPLE, "in_production", "the sample film")
    if made:
        from sutradhar.documents import load_all

        d = load_all(root / "episodes" / SAMPLE)
        v.approved_at, v.sha256 = "2026-12-12T10:00:00Z", "0" * 64
        v.topic = d["brief"].topic
        led.progress(SAMPLE, "produced", "approved after review")
    led.save()
    return root


@pytest.fixture
def sample(tmp_path) -> Path:
    """A project root holding the sample film, not yet made."""
    return sample_root(tmp_path)
