"""Sound engine: the synthesized score is deterministic, finite and masters to spec."""

import shutil

import numpy as np
import pytest
import soundfile as sf

from sutradhar.audio import instruments as I
from sutradhar.audio import sfx as X
from sutradhar.audio.score import Score


def _short_score(seed=7):
    s = Score(6.0, seed)
    s.drone(0, 6)
    s.pad(0, 5, [s.hz(0), s.hz(4), s.hz(7)], cutoff=3000)
    s.bell(0.5)
    s.build_into(3.0, 1.5)
    s.hit(3.0)
    return s


def _read(path):
    x, _ = sf.read(str(path), dtype="float32")
    return x


@pytest.mark.parametrize(
    "fn",
    [
        lambda: I.tanpura_pluck(146.8),
        lambda: I.bansuri(587.3, 1.0),
        lambda: I.santoor(440.0),
        lambda: I.tabla_na(),
        lambda: I.conch(),
        lambda: X.thunder(2.0),
        lambda: X.impact(1.0),
        lambda: X.whoosh(1.0),
        lambda: X.rock_rumble(),
    ],
)
def test_sounds_are_finite_and_audible(fn):
    x = np.asarray(fn())
    assert x.size > 0
    assert np.isfinite(x).all()
    assert np.abs(x).max() > 1e-3


def test_score_is_deterministic(tmp_path):
    a, b = tmp_path / "a.wav", tmp_path / "b.wav"
    _short_score().render(a)
    _short_score().render(b)
    assert np.array_equal(_read(a), _read(b))


def test_render_writes_stems_and_peak(tmp_path):
    out = tmp_path / "mix.wav"
    info = _short_score().render(out, tmp_path / "stems")
    x = _read(out)
    assert len(x) == 6 * 48000
    assert np.abs(x).max() == pytest.approx(0.89, abs=0.01)
    assert {p.stem for p in (tmp_path / "stems").glob("*.wav")} == {"bed", "music", "effects"}
    assert info["events"]


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg not installed")
def test_master_hits_loudness_and_true_peak(tmp_path):
    from sutradhar.audio.master import master

    pre = tmp_path / "pre.wav"
    _short_score().render(pre)
    res = master(pre, tmp_path / "master.wav", lufs=-14.0, true_peak=-1.5)
    assert abs(res["lufs"] - (-14.0)) <= 0.7
    assert res["true_peak_dbtp"] <= -1.0


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg not installed")
def test_the_peak_is_held_in_the_track_the_viewer_gets(tmp_path):
    """A burst of noise comes out of the AAC encoder higher than it went in: the master leaves it that room."""
    from sutradhar.audio.master import delivered, master

    t = np.arange(6 * 48000) / 48000
    x = np.random.default_rng(1).normal(size=t.size) * 0.2 * (t % 1 < 0.03) + 0.1 * np.sin(2 * np.pi * 220 * t)
    sf.write(tmp_path / "pre.wav", np.stack([x, x], 1), 48000, subtype="FLOAT")
    master(tmp_path / "pre.wav", tmp_path / "master.wav", lufs=-14.0, true_peak=-1.5)
    assert delivered(tmp_path / "master.wav") <= -1.5
    assert [p.name for p in tmp_path.iterdir() if p.suffix == ".m4a"] == []


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg not installed")
def test_layered_mix_keeps_length(tmp_path):
    """A silent/minimal layered mix keeps the score's exact length."""
    from sutradhar.audio.layered import layered_mix
    from sutradhar.documents import Timeline
    from sutradhar.episode import EpisodeSpec

    (tmp_path / "stems").mkdir(parents=True)
    rep = _short_score().render(tmp_path / "score_pre.wav", tmp_path / "stems")
    (tmp_path / "score_report.json").write_text(__import__("json").dumps(rep))
    tl = Timeline(bpm=80, sections=[dict(id="dawn", t=0)])
    out = layered_mix(tmp_path, EpisodeSpec(slug="test", duration=6.0), None, tmp_path, tl)
    x, sr = sf.read(str(out))
    assert abs(len(x) / sr - 6.0) < 0.05


def test_every_effect_is_heard_and_is_the_same_each_time():
    from sutradhar.audio.dsp import seed

    for name in X.FOLEY:
        seed(3)
        x = np.asarray(X.effect(name))
        assert np.isfinite(x).all() and np.abs(x).max() > 1e-3, name
        seed(3)
        assert np.array_equal(x, np.asarray(X.effect(name))), name


def test_a_sound_cut_short_by_its_buffer_rings_out():
    """A buffer that ends mid-ring is given a release; one that already ends quietly is untouched."""
    from sutradhar.audio.dsp import ring_out

    t = np.arange(int(0.6 * 48000)) / 48000
    loud = np.stack([0.5 * np.sin(2 * np.pi * 300 * t)] * 2, 1)
    out = ring_out(loud)
    assert np.abs(out[-480:]).max() < 0.5 * 10 ** (-50 / 20)  # it now ends far down
    assert np.allclose(out[: len(t) // 2], loud[: len(t) // 2])  # and keeps its body
    quiet = loud * np.exp(-t / 0.05)[:, None]
    assert np.array_equal(ring_out(quiet), quiet)


def test_sounds_placed_on_the_score_never_stop_dead(tmp_path):
    from sutradhar import gates as G

    s = Score(4.0, 1)
    t = np.arange(int(1.0 * 48000)) / 48000
    s.music(0.4 * np.sin(2 * np.pi * 200 * t), 1.0)  # a whole second of tone with no tail of its own
    s.render(tmp_path / "m.wav", tmp_path / "stems")
    x = _read(tmp_path / "stems" / "music.wav")
    assert not G.stops_while_ringing(x, 48000)
    cut = x.copy()
    cut[int(1.5 * 48000) :] = 0.0
    assert G.stops_while_ringing(cut, 48000)


def test_the_finished_mix_tells_a_pause_between_words_from_a_cut():
    from sutradhar import gates as G

    sr = 48000
    t = np.arange(4 * sr) / sr
    x = 0.3 * np.sin(2 * np.pi * 220 * t) + 1e-4 * np.sin(2 * np.pi * 900 * t)
    pause = x.copy()
    pause[int(2.0 * sr) : int(2.05 * sr)] *= 1e-3  # a 50 ms breath between two words
    assert not G.abrupt_cuts(pause, sr, fade_out=0.5, stay_s=0.2)
    cut = x.copy()
    cut[int(2.0 * sr) :] *= 1e-3  # the sound is switched off and stays off
    assert G.abrupt_cuts(cut, sr, fade_out=0.5, stay_s=0.2)
