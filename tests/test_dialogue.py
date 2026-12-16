"""The voice prepared for the mix: clarity, de-essing, rooms, and lines kept clear of the bed."""

import numpy as np

from sutradhar.audio.dialogue import buried_lines, clarity, clearing_dip, de_ess, place_in_rooms, room_keys, speech_band_db, speech_spans
from sutradhar.audio.dsp import SR


def tone(f, sec, amp=0.3):
    t = np.arange(int(sec * SR)) / SR
    return amp * np.sin(2 * np.pi * f * t)


def band_rms(x, f):
    spec = np.abs(np.fft.rfft(x))
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    return spec[np.argmin(np.abs(freqs - f))]


def test_clarity_lifts_presence_and_takes_away_rumble_and_does_nothing_at_zero():
    x = tone(40, 1) + tone(3000, 1) + tone(1000, 1)
    y = clarity(x, 1.0)
    assert band_rms(y, 40) < 0.5 * band_rms(x, 40)
    assert band_rms(y, 3000) > 1.2 * band_rms(x, 3000)
    assert abs(band_rms(y, 1000) / band_rms(x, 1000) - 1) < 0.15
    assert np.array_equal(clarity(x, 0.0), x)


def test_the_de_esser_tames_a_hiss_and_leaves_a_vowel_alone():
    vowel = tone(220, 0.5) + tone(660, 0.5, 0.1)
    hiss = np.random.default_rng(1).normal(0, 0.3, int(0.5 * SR))
    from sutradhar.audio.dsp import bp

    hiss = bp(hiss, 5500, 9000, 4)
    x = np.concatenate([vowel, vowel * 0.2 + hiss, vowel])
    y, worked = de_ess(x, 8.0)
    mid = slice(int(0.6 * SR), int(0.9 * SR))
    assert np.sqrt((y[mid] ** 2).mean()) < 0.75 * np.sqrt((x[mid] ** 2).mean())
    first = slice(int(0.1 * SR), int(0.4 * SR))
    assert np.allclose(y[first], x[first], atol=0.02)
    assert 0 < worked < 0.6
    assert de_ess(x, 0.0)[0] is x


def test_rooms_follow_the_films_keys_and_a_cave_rings_longer_than_open_air():
    keys = room_keys([{"t": 0, "room": "open"}, {"t": "inside", "room": "cave"}], cues={"inside": 2.0})
    assert [t for t, _ in keys] == [0.0, 2.0]
    click = np.zeros(4 * SR)
    click[int(0.5 * SR)] = click[int(2.5 * SR)] = 1.0
    out = place_in_rooms(click, keys)
    tail_open = np.abs(out[int(1.1 * SR) : int(1.5 * SR)]).max()
    tail_cave = np.abs(out[int(3.1 * SR) : int(3.5 * SR)]).max()
    assert tail_cave > 3 * tail_open
    assert room_keys([{"t": 0, "room": {"size": 1.0, "wet": 0.3}}])[0][1]["wet"] == 0.3
    assert room_keys([])[0][1] == room_keys(None)[0][1]


def test_clarity_de_ess_and_room_prepare_voice_for_mix():
    y = clarity(tone(300, 1), 1.0)
    y, worked = de_ess(y, 6.0)
    out = place_in_rooms(y, room_keys([]))
    assert out.shape == (SR, 2) and 0.0 <= worked <= 0.01


def _line_over(bed_amp):
    voice = np.zeros(6 * SR)
    voice[SR : 4 * SR] = tone(800, 3, 0.2) * (1 + 0.3 * np.sin(np.linspace(0, 30, 3 * SR)))
    bed = np.stack([tone(900, 6, bed_amp)] * 2, 1)
    return np.stack([voice] * 2, 1), bed


def test_a_line_under_a_loud_bed_is_buried_and_one_over_a_quiet_bed_is_not():
    v, loud = _line_over(0.25)
    spans = speech_spans(v)
    assert buried_lines(v, loud, spans)
    _, quiet = _line_over(0.02)
    assert not buried_lines(v, quiet, spans)
    assert speech_band_db(v).shape == speech_band_db(quiet).shape


def test_the_mix_dips_the_bed_further_only_where_a_line_needs_it():
    v, loud = _line_over(0.2)
    dip = clearing_dip(v, loud, speech_spans(v), 6.0, 12.0)
    cleared = loud * (10.0 ** (-dip / 20.0))[:, None]
    assert not buried_lines(v, cleared, speech_spans(v))
    assert np.allclose(cleared[: int(0.5 * SR)], loud[: int(0.5 * SR)])
    assert np.allclose(cleared[int(5 * SR) :], loud[int(5 * SR) :])
    _, quiet = _line_over(0.01)
    assert not clearing_dip(v, quiet, speech_spans(v), 6.0, 12.0).any()
    assert not clearing_dip(v, loud, speech_spans(v), 0.0, 12.0).any()


def test_the_mix_gate_holds_each_line_clear_of_the_bed():
    from sutradhar.gates import gate_mix

    v, loud = _line_over(0.25)
    assert not gate_mix(loud + v, SR, {}, voice=v, bed=loud).checks["voices_clear_of_the_bed"][0]
    dip = clearing_dip(v, loud, speech_spans(v), 6.0, 12.0)
    cleared = loud * (10.0 ** (-dip / 20.0))[:, None]
    assert gate_mix(cleared + v, SR, {}, voice=v, bed=cleared).checks["voices_clear_of_the_bed"][0]
    assert "voices_clear_of_the_bed" not in gate_mix(loud + v, SR, {}).checks
