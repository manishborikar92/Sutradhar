"""Sound engine: the synthesized score is deterministic, finite and masters to spec."""

import shutil
import wave

import numpy as np
import pytest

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
    s.ambience("wind", [(0, 0.2), (6, 0.4)])
    return s


def _read(path):
    with wave.open(str(path)) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)


@pytest.mark.parametrize(
    "fn",
    [
        lambda: I.tanpura_pluck(146.8),
        lambda: I.bansuri(587.3, 1.0),
        lambda: I.santoor(440.0),
        lambda: I.tabla_na(),
        lambda: I.brass([146.8, 220.0], 1.0),
        lambda: I.conch(),
        lambda: X.thunder(2.0),
        lambda: X.impact(1.0),
        lambda: X.whoosh(1.0),
        lambda: X.riser(1.0),
        lambda: X.wave_crash(),
        lambda: X.serpent_hiss(),
        lambda: X.rock_rumble(),
        lambda: X.demon_growl(),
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
    assert x.size == 6 * 48000 * 2
    assert np.abs(x).max() / 32767 == pytest.approx(0.89, abs=0.01)
    assert {p.stem for p in (tmp_path / "stems").glob("*.wav")} == {"music", "ambience", "sfx", "reverb"}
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
def test_voice_premix_keeps_length(tmp_path):
    """A narrated episode: the score ducks under the voice and the length stays the score's."""
    from sutradhar.audio.master import premix_voice
    from sutradhar.audio.score import _write_wav

    pre, voice, out = tmp_path / "pre.wav", tmp_path / "voice.wav", tmp_path / "with_voice.wav"
    _short_score().render(pre)
    t = np.arange(int(3.0 * 48000)) / 48000
    v = (0.3 * np.sin(2 * np.pi * 220 * t) * (np.sin(2 * np.pi * 3 * t) > 0))[:, None].repeat(2, 1)
    _write_wav(voice, v)
    premix_voice(pre, voice, out)
    with wave.open(str(out)) as w:
        assert abs(w.getnframes() / w.getframerate() - 6.0) < 0.05


def test_a_silence_is_a_hush_not_a_hole(tmp_path):
    """Music breathes out, the hit rings out, room tone stays: no digital zero, no switch."""
    from sutradhar import gates as G

    s = _short_score()
    s.silence(3.4, 4.3)
    out = tmp_path / "mix.wav"
    s.render(out, tmp_path / "stems")
    x = _read(out).reshape(-1, 2) / 32767
    assert not G.dead_air(x, 48000)
    assert not G.abrupt_cuts(x, 48000)
    res = G.measure_silences(x, 48000, [(3.4, 4.3)])
    assert res[0]["ok"], res
    held = x[int(3.9 * 48000) : int(4.2 * 48000)]
    assert 0 < np.abs(held).max() < 0.05  # quiet, but never digital silence


def test_room_tone_can_be_turned_off(tmp_path):
    s = _short_score()
    s.room_tone_db = None
    s.silence(3.4, 4.3)
    s.render(tmp_path / "mix.wav")
    x = _read(tmp_path / "mix.wav").reshape(-1, 2)
    assert np.abs(x[int(3.9 * 48000) : int(4.2 * 48000)]).max() <= 1


def test_the_sea_has_its_bed_and_its_foley():
    """The sea's sounds: a bed for the ambience and the waves, a serpent's hiss, a mountain's
    rumble and a demon's growl as named foley a timeline event can ask for."""
    assert {"wave", "hiss", "rumble", "growl"} <= set(X.FOLEY)
    for name in ("wave", "hiss", "rumble", "growl"):
        x = np.asarray(X.FOLEY[name](1.0))
        assert np.isfinite(x).all() and np.abs(x).max() > 1e-3
    n = 48000
    bed = np.asarray(X.BEDS["sea"](n, np.arange(n) / 48000.0))
    assert bed.shape[0] == n and np.isfinite(bed).all() and np.abs(bed).max() > 1e-4
