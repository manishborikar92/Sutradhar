"""One continuous soundtrack: the engine lays a steady background under the whole film, whatever the score
plays or leaves out, places every effect softly by name, and only the sounds the channel keeps are heard."""

from __future__ import annotations

import json

import numpy as np
import pytest
import soundfile as sf

from sutradhar import gates as G
from sutradhar.audio import instruments as I
from sutradhar.audio.bed import colour_weights, steady_bed
from sutradhar.audio.dsp import SR
from sutradhar.audio.layered import layered_mix
from sutradhar.audio.score import Score
from sutradhar.config import config
from sutradhar.documents import Timeline
from sutradhar.episode import EpisodeSpec

DUR = 24.0
SECTIONS = [
    dict(id="ask", t=0, mood="calm", environment="crickets"),
    dict(id="fight", t=8, mood="tension"),
    dict(id="rest", t=16, mood="joy", environment="breeze"),
]


def level(x: np.ndarray) -> float:
    return 20 * np.log10(np.sqrt((x**2).mean()) + 1e-12)


def score(events=(), pauses=(), compose=None) -> Score:
    s = Score(DUR, 7)
    s.timeline = Timeline(bpm=80, sections=SECTIONS, events=list(events), pauses=list(pauses)).model_dump()
    s.mode = "bhairav"
    s.foley(s.timeline["events"])
    if compose:
        compose(s)
    return s


def render(tmp_path, **kw):
    s = score(**kw)
    rep = s.render(tmp_path / "pre.wav", tmp_path / "stems")
    (tmp_path / "score_report.json").write_text(json.dumps(rep), encoding="utf-8")
    return rep, {p.stem: sf.read(p)[0] for p in (tmp_path / "stems").glob("*.wav")}


@pytest.fixture(scope="module")
def bare(tmp_path_factory):
    """A film whose score plays nothing but one effect."""
    d = tmp_path_factory.mktemp("bare")
    return d, *render(d, events=[dict(t=4, type="rumble")])


def gate(tmp_path, rep, stems, ensemble=None):
    pre = sf.read(tmp_path / "pre.wav")[0]
    return G.gate_sound(rep, pre, SR, background=stems["bed"] + stems["music"], effects=stems["effects"], ensemble=ensemble)


# ---------------------------------------------------------------- the steady background
def test_the_background_of_a_film_whose_score_plays_nothing_never_stops(bare):
    g, rep = gate(*bare), bare[1]
    assert g.passed, g.failures()
    assert {e["name"] for e in rep["places"]} == {"crickets", "breeze"}


def test_the_colour_changes_without_a_dip_however_short_the_sections():
    acts = [(0.0, "a"), (3.0, "b"), (4.0, "c"), (12.0, "a")]
    w = colour_weights(acts, int(16 * SR), 6.0)
    assert np.allclose(sum(x**2 for _, x in w), 1.0, atol=1e-6)


def test_the_background_keeps_to_the_films_mode():
    from sutradhar.audio.bed import colour_of
    from sutradhar.audio.theory import SCALES

    for mode in SCALES:
        for mood in ("calm", "tension", "joy", "sorrow", "wonder", ""):
            notes = colour_of(mood, mode)
            assert len(notes) >= 2 and {k % 12 for k in notes} <= {k % 12 for k in SCALES[mode]} | {0, 7}, (mode, mood)


def test_the_same_film_has_the_same_background():
    a, b = (steady_bed(int(3 * SR), 146.8, [(0.0, (0, 7))], [(0.0, "crickets")], 5) for _ in range(2))
    assert np.array_equal(a[0], b[0]) and np.array_equal(a[1], b[1])


# ---------------------------------------------------------------- the music over it
def test_music_that_swells_and_falls_away_is_levelled(tmp_path):
    def compose(s):
        for k in range(20):
            s.music(I.santoor(s.hz(12 + k % 5)), 1 + k * 0.5, 1.0 if k % 10 < 5 else 0.05)

    rep, stems = render(tmp_path, compose=compose)
    m = stems["music"]
    loud, soft = level(m[int(2 * SR) : int(3 * SR)]), level(m[int(4.5 * SR) : int(5.5 * SR)])
    assert loud - soft < 20, "26 dB apart as written"
    assert gate(tmp_path, rep, stems).passed


def test_a_pause_dips_the_music_and_leaves_the_background(tmp_path):
    def compose(s):
        s.drone(0, DUR)

    _, plain = render(tmp_path, compose=compose)
    rep, stems = render(tmp_path, compose=compose, pauses=[dict(start=10, end=12, depth_db=6, reason="a moment to listen")])
    a, b = int(10.2 * SR), int(11.8 * SR)
    assert 4 < level(plain["music"][a:b]) - level(stems["music"][a:b]) < 8
    assert abs(level(plain["bed"][a:b]) - level(stems["bed"][a:b])) < 1
    assert gate(tmp_path, rep, stems).passed


def test_a_pause_deep_enough_to_be_a_hole_is_refused():
    with pytest.raises(ValueError):
        Timeline(bpm=80, sections=SECTIONS, pauses=[dict(start=1, end=2, depth_db=20, reason="too deep a hole")])
    with pytest.raises(ValueError):
        Timeline(bpm=80, sections=SECTIONS, pauses=[dict(start=2, end=1, depth_db=4, reason="ends before it starts")])


# ---------------------------------------------------------------- effects
def loudest(x: np.ndarray) -> float:
    w = int(0.05 * SR)
    p = (x[: len(x) // w * w] ** 2).mean(1).reshape(-1, w).mean(1)
    return 10 * np.log10(p.max() + 1e-15)


def test_a_soft_effect_stays_under_a_clear_one_whatever_gain_is_asked(tmp_path):
    ev = [dict(t=4, type="bow", id="a"), dict(t=12, type="rumble", id="b", gain=40)]
    rep, stems = render(tmp_path, events=ev)
    fx, back = stems["effects"], level(stems["bed"] + stems["music"])
    clear, soft = loudest(fx[4 * SR - 500 : 6 * SR]), loudest(fx[12 * SR - 500 : 15 * SR])
    under, how = config()["sound"]["voice_over_background_db"], config()["sound"]["effects_under_voice_db"]
    assert abs(clear - (back + under - how["clear"])) < 2.5
    assert soft <= back + under - how["soft"] + 2.5 and soft < clear - 5
    assert gate(tmp_path, rep, stems).passed


def test_an_event_whose_sound_is_not_kept_is_seen_and_not_heard(tmp_path, monkeypatch):
    from sutradhar.audio import sfx as X

    monkeypatch.setitem(X.FOLEY, "growl", X.FOLEY["rumble"])  # made, and not yet on the owner's list
    rep, stems = render(tmp_path, events=[dict(t=4, type="growl")])
    assert rep["unheard"] == ["growl@4.0"] and np.abs(stems["effects"]).max() < 1e-6
    with pytest.raises(ValueError, match="no foley sound"):
        render(tmp_path, events=[dict(t=4, type="growll")])


def test_only_the_sounds_the_channel_keeps_are_played(tmp_path, monkeypatch):
    monkeypatch.setattr(I, "NAMES", set(I.NAMES))
    reed = I.instrument("reed pipe")(lambda f: I.santoor.raw(f))  # made, and not on the owner's list

    def compose(s):
        s.music(reed(s.hz(0)), 2)

    rep, stems = render(tmp_path, compose=compose)
    g = gate(tmp_path, rep, stems)
    assert not g.checks["sounds_the_channel_keeps"][0] and "reed pipe" in g.checks["sounds_the_channel_keeps"][1]


def test_an_effect_made_by_hand_is_caught(tmp_path):
    from sutradhar.audio import sfx as X

    rep, stems = render(tmp_path, compose=lambda s: s.music(X.wing_flap(), 2))
    g = gate(tmp_path, rep, stems)
    assert "wing_flap" in g.checks["sounds_the_channel_keeps"][1] and not g.checks["sounds_the_channel_keeps"][0]


def test_every_kept_sound_exists():
    from sutradhar.audio.bed import PLACES
    from sutradhar.audio.sfx import FOLEY

    keep = config()["sound"]["keep"]
    assert set(keep["instruments"]) <= I.NAMES and set(keep["places"]) <= set(PLACES)
    assert set(keep["effects"]["clear"]) | set(keep["effects"]["soft"]) <= set(FOLEY)
    assert not set(keep["effects"]["clear"]) & set(keep["effects"]["soft"])


# ---------------------------------------------------------------- faults planted in the finished sound
def broken(x: np.ndarray, how: str) -> np.ndarray:
    x = x.copy()
    a, b = int(10 * SR), int(11 * SR)
    n = b - a
    if how == "silence":
        x[a:b] = 0
    elif how == "switch":
        x[a:b] *= 10 ** (-35 / 20)
    elif how == "collapse":  # falls fast, but no single step looks like a switch
        x[a:b] *= (10 ** (-np.minimum(50, 130 * np.arange(n) / SR) / 20))[:, None]
    elif how == "sag":  # sinks slowly and stays away for seconds
        t = np.arange(len(x)) / SR
        x *= (10 ** (-14 * np.clip(np.minimum((t - 8) / 2, (17 - t) / 2), 0, 1) / 20))[:, None]
    return x


@pytest.mark.parametrize(
    "how, check",
    [("silence", "sound_never_breaks"), ("switch", "sound_never_breaks"), ("collapse", "sound_never_breaks"), ("sag", "background_steady")],
)
def test_a_break_in_the_background_is_found(bare, how, check):
    _, rep, stems = bare
    back = broken(stems["bed"] + stems["music"], how)
    g = G.gate_sound(rep, back, SR, background=back, effects=stems["effects"])
    assert not g.checks[check][0], f"{how} went unseen"
    assert "10." in g.checks[check][1] or "9." in g.checks[check][1] or "8." in g.checks[check][1]


def test_an_effect_cut_off_while_it_rings_is_found(bare):
    d, rep, stems = bare
    assert gate(d, rep, stems).checks["effects_ring_out"][0]
    cut = stems["effects"].copy()
    cut[int(4.5 * SR) :] = 0
    assert not gate(d, rep, stems | {"effects": cut}).checks["effects_ring_out"][0]


# ---------------------------------------------------------------- under the voice
def test_the_background_stands_level_under_the_voice_and_rises_a_little_between_lines(tmp_path, monkeypatch):
    t = np.arange(int(DUR * SR)) / SR
    talk = ((t > 3) & (t < 9)) | ((t > 13) & (t < 20))
    voice = 0.12 * np.sin(2 * np.pi * 300 * t) * (0.55 + 0.45 * np.sin(2 * np.pi * 4 * t)) * talk

    def track(root, spec, script, tl, adir):
        sf.write(adir / "voice.wav", voice, SR, subtype="FLOAT")
        return np.stack([voice, voice], 1).astype("float32"), [dict(id="a", adjusted_db=-19)]

    monkeypatch.setattr("sutradhar.audio.layered.dialogue_track", track)
    render(tmp_path)
    layered_mix(tmp_path, EpisodeSpec(slug="test", duration=DUR), object(), tmp_path)
    bed, said = sf.read(tmp_path / "bed.wav")[0], sf.read(tmp_path / "voice_mixed.wav")[0]
    s = config()["sound"]
    over = level(said[talk]) - level(bed[talk])
    assert abs(over - s["voice_over_background_db"]) < 1.5
    lift = level(bed[int(10.5 * SR) : int(11.5 * SR)]) - level(bed[int(5 * SR) : int(7 * SR)])
    assert 0 < lift < s["lift_between_lines_db"] + 2
    g = G.gate_mix(sf.read(tmp_path / "with_voice.wav")[0], SR, voice=said, bed=bed)
    assert g.passed, g.failures()
