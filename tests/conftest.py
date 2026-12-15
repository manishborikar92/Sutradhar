"""The test suite's own sample film (tests/fixtures/sample) and a project root to make it in.

Tests that need a clean studio copy the sample into a temporary root with a fresh ledger
(no recorded films, every catalog story available) and config, and add its story to that
ledger's catalog.
"""

from __future__ import annotations

import shutil
from pathlib import Path

import pytest

from sutradhar.ledger import Ledger, Story
from sutradhar.paths import ROOT

SAMPLE_DIR = Path(__file__).parent / "fixtures" / "sample"
SAMPLE = "sample"
SAMPLE_STORY = Story(
    id="king-and-sage",
    title_en="The King and the Sage",
    title_hi="राजा और ऋषि",
    kind="folk",
    characters=["King", "Sage", "Guard"],
    events=["the king walks at dawn to the sage's hut", "he bows before the sage", "the sage blesses him and the altar flame rises"],
    synopsis="A king walks with his guard through the forest at dawn to a sage's hut, bows, and is blessed.",
)


def fresh_ledger(root: Path) -> Ledger:
    """The ledger copied into `root` as a fresh project starts it: the films the repository
    ships are not part of it, and every story is free. Saved, and returned for more changes."""
    led = Ledger.load(root)
    led.videos = []
    led.control.channel_id = led.control.channel_title = led.control.playlist_id = ""  # no channel pinned yet
    led.control.publishing = "dry_run"  # as a new project starts, whatever the studio's own switch says
    for st in led.stories.values():
        st.status = "available"
    led.save()
    return led


def sample_root(root: Path, *, made: bool = False) -> Path:
    """Copy the ledger (with no films recorded and every story free), config and the sample film
    into `root`. made=True records the film as
    approved, with its declared identity and a measured fingerprint, as `approve` would."""
    shutil.copytree(ROOT / "ledger", root / "ledger", dirs_exist_ok=True)
    if not (root / "config.yaml").exists():
        shutil.copy(ROOT / "config.yaml", root / "config.yaml")
    shutil.copytree(SAMPLE_DIR, root / "episodes" / SAMPLE, ignore=shutil.ignore_patterns("__pycache__"))
    led = fresh_ledger(root)
    led.stories[SAMPLE_STORY.id] = SAMPLE_STORY.model_copy(deep=True)
    if made:
        from sutradhar.documents import load_all

        d = load_all(root / "episodes" / SAMPLE)
        v = led.claim(SAMPLE_STORY.id, SAMPLE, by="approve", mode="manual")
        v.approved_at, v.sha256 = "2026-12-12T10:00:00Z", "0" * 64
        v.identity = d["bible"].declared(d["shots"].shots)
        v.fingerprint = {"picture": [0.0] * 8, "sound": [0.0] * 8}
        v.topic = d["brief"].topic
        led.progress(SAMPLE, "produced", "approved after review")
    led.save()
    return root


@pytest.fixture
def sample(tmp_path) -> Path:
    """A project root holding the sample film, not yet made."""
    return sample_root(tmp_path)
