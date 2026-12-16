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
    s.ambience("wind", [(0, 0.2), (6, 0.4)])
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
    assert len(x) == 6 * 48000
    assert np.abs(x).max() == pytest.approx(0.89, abs=0.01)
    assert {p.stem for p in (tmp_path / "stems").glob("*.wav")} == {"music", "ambience", "sfx", "reverb", "story", "music_room"}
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
def test_layered_mix_keeps_length(tmp_path):
    """A silent/minimal layered mix keeps the score's exact length."""
    from sutradhar.audio.layered import layered_mix
    from sutradhar.documents import Timeline
    from sutradhar.episode import EpisodeSpec

    (tmp_path / "stems").mkdir(parents=True)
    rep = _short_score().render(tmp_path / "score_pre.wav", tmp_path / "stems")
    (tmp_path / "score_report.json").write_text(__import__("json").dumps(rep))
    tl = Timeline(bpm=80, sections=[dict(id="dawn", environment="wind", t=0)])
    out = layered_mix(tmp_path, EpisodeSpec(slug="test", duration=6.0), tl, None, tmp_path)
    x, sr = sf.read(str(out))
    assert abs(len(x) / sr - 6.0) < 0.05


def test_a_silence_is_a_hush_not_a_hole(tmp_path):
    """Music breathes out, the hit rings out, room tone stays: no digital zero, no switch."""
    from sutradhar import gates as G

    s = _short_score()
    s.silence(3.4, 4.3)
    out = tmp_path / "mix.wav"
    s.render(out, tmp_path / "stems")
    x = _read(out)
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
    x = _read(tmp_path / "mix.wav")
    # what was sounding has rung down to a whisper by the end of the hush, and nothing else is there
    assert np.abs(x[int(4.15 * 48000) : int(4.28 * 48000)]).max() <= 5e-4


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


def test_effects_placed_on_the_score_never_stop_dead(tmp_path):
    from sutradhar import gates as G

    s = Score(4.0, 1)
    t = np.arange(int(1.0 * 48000)) / 48000
    s.sfx(0.4 * np.sin(2 * np.pi * 200 * t), 1.0)  # a whole second of tone with no tail of its own
    s.render(tmp_path / "m.wav", tmp_path / "stems")
    x = _read(tmp_path / "stems" / "sfx.wav")
    assert not G.stops_while_ringing(x, 48000)
    cut = x.copy()
    cut[int(1.5 * 48000) :] = 0.0
    assert G.stops_while_ringing(cut, 48000)


def test_a_hush_dies_like_a_room_unless_it_is_a_declared_cut(tmp_path):
    from sutradhar import gates as G
    from sutradhar.audio.score import hush_room_times

    long_rb, long_rf = hush_room_times(3.0, 1.6, 0.25)
    assert long_rb == long_rf == 1.6  # a long hush keeps the room's own time
    short_rb, short_rf = hush_room_times(0.6, 1.6, 0.25)
    assert short_rf < short_rb < 1.6  # a short one shortens only as much as it must
    s = _short_score()
    s.silence(3.4, 4.6)
    s.render(tmp_path / "m.wav")
    x = _read(tmp_path / "m.wav")
    assert not G.fast_falls(x, 48000, 90.0)
    assert G.measure_silences(x, 48000, [(3.4, 4.6)])[0]["ok"]
    c = _short_score()
    c.silence(3.4, 4.6, cut=True)
    report = c.render(tmp_path / "c.wav")
    y = _read(tmp_path / "c.wav")
    assert G.fast_falls(y, 48000, 90.0)  # a smash to quiet is fast...
    assert G.gate_mix(y, 48000, report).checks["falls_like_a_room"][0]  # ...and accepted where declared


def test_the_score_steps_aside_for_a_voice_ahead_of_it():
    """Duck envelope eases in before a line and holds smoothly through short pauses."""
    from sutradhar import gates as G
    from sutradhar.audio.dialogue import duck_envelope, speech_spans

    sr, n = 48000, 6 * 48000
    t = np.arange(n) / sr
    bed = np.stack([0.2 * np.sin(2 * np.pi * 110 * t)] * 2, 1)
    v = np.zeros(n)
    for a, b in [(2.0, 2.8), (3.1, 3.9)]:  # one line with a short breath in it
        k = (t >= a) & (t < b)
        v[k] = 0.3 * np.sin(2 * np.pi * 220 * t[k])
    spans = speech_spans(v)
    assert spans == [(2.0, 3.9)]
    env = duck_envelope(n, spans, sr, lead=0.24, release=0.88)
    ducked = bed * (10.0 ** (-4.5 * env / 20.0))[:, None]
    lvl = lambda x, a, b: 20 * np.log10(np.sqrt((x[int(a * sr) : int(b * sr)] ** 2).mean()))  # noqa: E731
    assert lvl(ducked, 1.82, 1.9) < lvl(bed, 1.82, 1.9) - 0.5  # already easing down before the line
    assert abs((lvl(bed, 3.0, 3.1) - lvl(ducked, 3.0, 3.1)) - 4.5) < 0.4  # held through the breath
    assert not G.fast_falls(ducked, sr, 90.0)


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


def test_the_lake_has_its_bed_and_its_foley():
    """The lake's sounds: still water lapping as an ambience bed, and a crane's call, a bow
    loosing, a hand scooping water and a body falling as named foley a timeline event can ask for."""
    assert {"crane", "bow", "scoop", "fall"} <= set(X.FOLEY)
    for name in ("crane", "bow", "scoop", "fall"):
        x = np.asarray(X.FOLEY[name](1.0))
        assert np.isfinite(x).all() and np.abs(x).max() > 1e-3
    n = 48000
    bed = np.asarray(X.BEDS["lake"](n, np.arange(n) / 48000.0))
    assert bed.shape[0] == n and np.isfinite(bed).all() and np.abs(bed).max() > 1e-4
    assert np.array_equal(np.asarray(X.FOLEY["crane"](1.0)), np.asarray(X.FOLEY["crane"](1.0)))
