"""voice retime: the takes change their pace, and every time in the film follows them."""

import shutil

import pytest
import yaml

from sutradhar import timing
from sutradhar.documents import load_doc
from sutradhar.paths import ROOT, episode_dir
from sutradhar.voice.retime import retime
from sutradhar.voice.takes import load_manifest

FILM = "svetaketu-salt"  # recorded, so its takes are in the repository


@pytest.fixture
def recorded(tmp_path):
    shutil.copy(ROOT / "config.yaml", tmp_path / "config.yaml")
    e = episode_dir(tmp_path, FILM)
    shutil.copytree(episode_dir(ROOT, FILM), e)
    first, second = (m.id for m in load_doc(e, "story").moments[:2])
    tl = {"bpm": 60, "sections": [{"id": "a", "t": 0}, {"id": "b", "t": [second, 1, -0.1]}], "cues": {"quiet": [first, "hold", 0.1]}}
    (e / "03_timeline.yaml").write_text(yaml.safe_dump(tl), encoding="utf-8")
    return tmp_path


def test_a_quicker_read_moves_every_time_with_its_words_and_can_be_undone(recorded):
    e = episode_dir(recorded, FILM)
    before, tl = timing.story_slots(e), load_doc(e, "timeline")
    out = retime(recorded, FILM, 1.1)
    after, quick = timing.story_slots(e), load_doc(e, "timeline")
    assert out["duration"] == timing.length(e) < before[-1].end
    for a, b in zip(before, after, strict=True):
        assert b.spoken - b.start == pytest.approx((a.spoken - a.start) / 1.1, abs=0.06)
        assert b.end - b.spoken == pytest.approx(a.end - a.spoken, abs=0.02), "the silences are the writer's"
    assert quick.sections[1].t < tl.sections[1].t and quick.cues["quiet"] == pytest.approx(after[0].spoken + 0.1, abs=0.01)
    retime(recorded, FILM, 1.0)
    assert [x.start for x in timing.story_slots(e)] == pytest.approx([x.start for x in before], abs=0.02)
    assert all(t.tempo == 1.0 for t in load_manifest(recorded, FILM).values())
