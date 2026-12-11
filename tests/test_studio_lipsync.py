import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from sutradhar.studio import captions, lipsync  # noqa: E402
from sutradhar.studio.production import Timeline  # noqa: E402


def test_split_aksharas_keeps_conjuncts_together():
    assert lipsync.split_aksharas("सावित्री") == ["सा", "वि", "त्री"]
    assert lipsync.split_aksharas("क्षमा") == ["क्ष", "मा"]


def test_openness_by_vowel_and_lips():
    assert lipsync.openness("सा")[0] > lipsync.openness("वि")[0]
    assert lipsync.openness("मा") == (0.85, True)


def test_track_fits_span_and_closes_at_end():
    tr = lipsync.track("लौट जाओ", 2.0, 3.2)
    assert tr[0][1] == 0.0 and tr[-1][1] == 0.0
    assert all(2.0 - 0.06 <= t <= 3.3 for t, _ in tr)
    assert max(o for _, o in tr) >= 0.6
    assert [t for t, _ in tr] == sorted(t for t, _ in tr)


def test_track_with_word_timings():
    tr = lipsync.track("", 0, words=[("यम", 1.0, 1.4)])
    assert any(abs(t - 1.4) < 1e-6 for t, _ in tr)


def test_srt_format():
    tl = Timeline(bpm=90, sections=[], texts=[{"id": "a", "t0": 1.5, "t1": 4.25, "text": "आज वह दिन है।", "kind": "caption"}])
    s = captions.srt(tl)
    assert s.startswith("1\n00:00:01,500 --> 00:00:04,250\nआज वह दिन है।")
