"""Regression cases from the two Nachiketa mixes."""

from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
import soundfile as sf

from sutradhar.audio import sfx
from sutradhar.audio.dsp import SR
from sutradhar.audio.layered import layered_mix
from sutradhar.audio.score import Score
from sutradhar.documents import Timeline
from sutradhar.episode import EpisodeSpec
from sutradhar.gates.common import GateResult
from sutradhar.gates.continuity import alignment, bridge_errors, check_mix, check_score
from sutradhar.gates.preproduction import gate_timeline
from sutradhar.gates.sound import stops_while_ringing
from sutradhar.voice.assemble import spoken_words, word_anchor


def timeline(**kw):
    return Timeline(bpm=80, sections=[dict(id="home", environment="breeze", t=0)], **kw)


def test_multiword_direction_never_reaches_animation():
    words = [("[like", 0, 0.01), ("a", 0.01, 0.02), ("boy]", 0.02, 0.03), ("[soft]", 0.03, 0.04), ("हाँ", 0.05, 0.35)]
    assert list(spoken_words(words)) == words[-1:]


def test_quiet_scene_keeps_step_and_location(tmp_path):
    import json

    tl = timeline(events=[dict(type="step", t=2.25, priority="story")], pauses=[dict(start=1.65, end=2.45, reason="listen to the journey")])
    s = Score(5)
    s.timeline = tl.model_dump()
    s.foley(s.timeline["events"])
    report = s.render(tmp_path / "pre.wav", tmp_path / "stems")
    (tmp_path / "score_report.json").write_text(json.dumps(report))
    g = GateResult("sound")
    check_score(g, tl, report)
    assert g.passed
    spec = EpisodeSpec(slug="test", duration=5)
    src = layered_mix(tmp_path, spec, None, tmp_path, tl)
    mix = sf.read(src)[0]
    check_mix(g, tl, report, tmp_path, mix)
    assert g.passed, g.failures()
    # A post-fader mute cannot hide behind a correct timestamp.
    sf.write(tmp_path / "mixed/effects.wav", np.zeros_like(mix), SR)
    check_mix(g, tl, report, tmp_path, mix)
    assert not g.checks["post_mix_effects"][0]
    # An inaudible event or the wrong sound must also fail before mastering.
    next(e for e in report["events"] if e["bus"] == "effects")["trace_db"] = [-120]
    check_score(g, tl, report)
    assert not g.checks["cue_transients_survive"][0]


def test_cut_requires_correct_sound_and_carry_length():
    s = Score(5)
    tl = timeline(bridges=[dict(t=2, kind="L", sound="door")])
    s.timeline = tl.model_dump()
    s.bridge(2, "L", sfx.wood(1), length=1.2, label="door")
    assert s.bridges[0]["end"] == 3.2
    score = dict(bridges=s.bridges)
    assert not bridge_errors(tl, score)
    s.bridges[0]["sound"] = "unrelated bell"
    assert bridge_errors(tl, score)
    s.bridges[0].update(sound="door", after=-100)
    assert bridge_errors(tl, score)


def test_contacts_fully_decay():
    s = Score(7)
    for i, name in enumerate(("hoof", "heavy", "bare", "chime")):
        s.music(sfx.FOLEY[name](1), 0.25 + i)
    assert not stops_while_ringing(s.dry, SR)


def test_a_late_encode_is_measured():
    x = np.random.default_rng(5).normal(0, 0.06, (SR * 6, 2))
    assert alignment(x, np.roll(x, 400, axis=0), 2)["offset_samples"] == 400


def test_cues_are_distinct_and_heard():
    g = gate_timeline(timeline(events=[dict(t=1, type="step", gain=0)]), 5)
    assert not g.checks["distinct_cues"][0]


def test_shared_audio_files_invalidate_make(tmp_path: Path):
    from sutradhar.run.orchestrator import stage_inputs

    c = SimpleNamespace(root=tmp_path, edir=tmp_path / "episodes/test", slug="test")
    c.edir.mkdir(parents=True)
    p = tmp_path / "sutradhar/audio/score.py"
    p.parent.mkdir(parents=True)
    p.write_text("a")
    first = stage_inputs(c, "make")
    p.write_text("b")
    assert stage_inputs(c, "make") != first


def test_word_accent_follows_the_take():
    event = timeline(events=[dict(t=1.005, type="chime", sync="word", line="offer", word="सोना")]).events[0]
    times = {"offer": [["सोना।", 1.0, 1.4], ["सोना", 3.0, 3.4]]}
    assert word_anchor(event, times) == 1
    event.t = 3
    with pytest.raises(ValueError):
        word_anchor(event, times)
    event.occurrence = 2
    assert word_anchor(event, times) == 3


def test_quiet_words_get_bounded_lift():
    from sutradhar.audio.layered import lift_quiet_words

    x = np.concatenate([np.zeros(SR), np.full(SR, 0.03), np.full(SR, 0.1)])
    lifted = lift_quiet_words(x, -20)
    assert not lifted[:SR].any()
    assert 0.03 < lifted[SR + SR // 2] < 0.054
    assert lifted[-1] == pytest.approx(0.1)


def test_encoded_track_must_match_master(tmp_path, monkeypatch):
    from sutradhar.gates.continuity import delivery

    x = np.random.default_rng(42).normal(0, 0.05, (SR * 6, 2)).astype("float32")
    sf.write(tmp_path / "master_mix.wav", x, SR, subtype="FLOAT")
    score = {"cuts": [{"t": 3}]}
    monkeypatch.setattr("sutradhar.gates.continuity.subprocess.check_output", lambda *a, **k: x.tobytes())
    checks, _ = delivery(tmp_path / "film.mp4", tmp_path, score)
    assert all(checks.values())
    x[2 * SR : 3 * SR] = 0
    checks, _ = delivery(tmp_path / "film.mp4", tmp_path, score)
    assert not checks["aac_envelope"] and not checks["aac_continuity"]
    x[:, 1] = -x[:, 0]
    checks, _ = delivery(tmp_path / "film.mp4", tmp_path, score)
    assert not checks["mono_compatible"]
    x = x[: 2 * SR]
    checks, _ = delivery(tmp_path / "film.mp4", tmp_path, score)
    assert not checks["aac_length"]


def test_a_character_in_disguise_is_seen_as_who_they_are():
    from sutradhar.documents import CastMember
    from sutradhar.gates.film import _seen

    king = CastMember(id="king", identity="king", forms=["beggar"], names=["राजा"])
    assert _seen(king, {"beggar"}) and _seen(king, {"king"})
    assert not _seen(CastMember(id="king", identity="king"), {"beggar"})


def test_a_disguise_is_cast_from_the_library_too():
    from sutradhar.documents import CastMember
    from sutradhar.gates.preproduction import not_in_library

    known = {"shiva", "nakshatra"}
    assert not_in_library([CastMember(id="a", identity="shiva", forms=["nakshatra(2)"])], known) == []
    assert not_in_library([CastMember(id="a", identity="shiva", forms=["nobody"])], known) == ["nobody"]
