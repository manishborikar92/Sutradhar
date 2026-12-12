"""A film's identity: the declared comparison, the measured fingerprint, the score's own band."""

import numpy as np

from sutradhar.audio import instruments as I
from sutradhar.audio.dsp import SR
from sutradhar.audio.score import Score
from sutradhar.audio.theory import tonic_hz
from sutradhar.identity import (
    PICTURE_MAX,
    SOUND_MAX,
    declared_clashes,
    measured_clashes,
    palette_distance,
    picture_fingerprint,
    similarity,
    sound_fingerprint,
    words,
)


def test_words_ignore_filler_and_endings():
    assert words("The boys walking into the rains") == {"boy", "walk", "rain"}
    assert words(["locked frame", "slow push"]) == {"lock", "frame", "slow", "push"}


def test_rewording_the_same_idea_is_caught():
    a = {"opening": "a giant shadow crossing the lamp", "music": {"ensemble": ["veena", "tabla", "talam"]}}
    b = {"opening": "the giant shadow crosses a lamp", "music": {"ensemble": ["veena", "tabla", "mridangam"]}}
    out = declared_clashes(a, b)
    assert any(c.startswith("opening") for c in out)
    assert not any(c.startswith("the same band") for c in out)  # 2 of 4 in common is not the same band


def test_palettes_close_and_far():
    assert palette_distance(["#ff0000", "#00ff00"], ["#fe0101", "#01fe01"]) < 2
    assert palette_distance(["#ff0000"], ["#0000ff"]) > 50


def _film(rgb, n=40):
    f = np.zeros((n, 32, 18, 3), np.uint8)
    f[...] = rgb
    f[::2, ::4] = 255 - np.array(rgb, np.uint8)  # a little texture and motion
    return f


def test_pictures_alike_and_unalike():
    warm, warm2, blue = picture_fingerprint(_film((200, 120, 40))), picture_fingerprint(_film((205, 118, 45))), picture_fingerprint(_film((30, 60, 200)))
    snd = sound_fingerprint(np.sin(2 * np.pi * 220 * np.arange(SR * 2) / SR))
    same = similarity({"picture": warm, "sound": snd}, {"picture": warm2, "sound": snd})
    diff = similarity({"picture": warm, "sound": snd}, {"picture": blue, "sound": snd})
    assert same["picture"] >= PICTURE_MAX > diff["picture"]


def test_sounds_alike_and_unalike():
    t = np.arange(SR * 3) / SR
    pic = picture_fingerprint(_film((100, 100, 100)))
    d = sum(np.sin(2 * np.pi * 146.8 * r * t) for r in (1, 1.5, 2))
    d2 = sum(np.sin(2 * np.pi * 146.8 * r * t) for r in (1, 1.5, 2)) * 0.9
    other = np.sign(np.sin(2 * np.pi * 233 * t)) * (np.sin(2 * np.pi * 3 * t) > 0) + 0.3 * np.random.default_rng(1).normal(size=len(t))
    fa, fb, fc = ({"picture": pic, "sound": sound_fingerprint(x)} for x in (d, d2, other))
    assert similarity(fa, fb)["sound"] >= SOUND_MAX > similarity(fa, fc)["sound"]
    reg = [{"slug": "old", "fingerprint": fa}]
    sounds = lambda fp, slug: [c for c in measured_clashes(fp, reg, slug) if c.startswith("sounds")]  # noqa: E731
    assert sounds(fb, "new") and not sounds(fc, "new")
    assert not measured_clashes(fb, reg, "old")  # an approved film is not judged again


def test_score_reports_the_instruments_it_plays():
    s = Score(2.0, tonic=tonic_hz("A"))
    s.music(I.dotara(s.tonic, 1.0), 0.1)
    I.khol("dha")
    I.dotara.raw(220, 0.3)  # an instrument used inside another sound is not counted
    assert I.PLAYED == {"dotara", "khol"} and abs(s.tonic - 220.0) < 0.01
    assert Score(1.0).tonic and not I.PLAYED  # a new score starts counting afresh


def test_new_instruments_are_finite_and_audible():
    for x in (
        I.dotara(330, 0.5),
        I.khol("ghe"),
        I.swarmandal([440, 550, 660], 0.5),
        I.jaltarang(660, 0.5),
        I.morsing(110),
        I.kanjira("open"),
        I.ravanhatta(294, 0.6, glide_from=262),
        I.dholak("ge"),
        I.manjira(),
        I.ghungroo(),
    ):
        assert np.isfinite(x).all() and 0.01 < np.abs(x).max() < 2
