"""Things are held, rest or fall, and change by hand (sutradhar/quality/handling.py), and the
acts kept from someone stay quiet under the music (sutradhar/quality/quiet.py)."""

from __future__ import annotations

import numpy as np

from sutradhar.quality.handling import by_hand_problems, in_hand_problems, rest_or_fall_problems


def actor(x, hands, back=0.0):
    return {"kind": "actor", "on": True, "x": x, "back": back, "h": 1.6, "hands": hands}


def piece(x, rise, held=(), hands=(), back=0.0, **amounts):
    return {
        "kind": "piece",
        "on": True,
        "x": x,
        "back": back,
        "w": 0.6,
        "h": 0.4,
        "lift": rise,
        "rise": rise,
        "held_by": list(held),
        "in_hands": list(hands),
        "amounts": amounts,
    }


def frames(rows, step=0.1):
    return [{"t": round(i * step, 3), "things": th} for i, th in enumerate(rows)]


def test_a_carried_piece_must_be_in_a_carrier_hand():
    good = frames([{"a": actor(0.0, [[0.25, 0.9], [0.3, 0.9]]), "box": piece(0.0, 0.8, ["a"], ["a"])}] * 3)
    assert in_hand_problems(good) == []
    far = frames([{"a": actor(0.0, [[1.2, 0.9], [1.3, 0.9]]), "box": piece(0.0, 0.8, ["a"], ["a"])}] * 3)
    assert in_hand_problems(far) == ["box not in a's hands 0.0-0.2 s"]


def test_an_unheld_piece_rests_or_falls_but_never_rises_drifts_or_slides():
    rest = frames([{"box": piece(0.0, 0.0)}] * 4)
    assert rest_or_fall_problems(rest) == []
    fall = frames([{"box": piece(0.0, 2.0 - 0.5 * 9.8 * (i * 0.1) ** 2)} for i in range(5)])
    assert rest_or_fall_problems(fall) == []
    drift = frames([{"box": piece(0.0, 2.0 - 0.05 * i)} for i in range(5)])
    assert any("drifts down" in p for p in rest_or_fall_problems(drift))
    rise = frames([{"box": piece(0.0, 0.1 * i)} for i in range(3)])
    assert any("rises with nobody holding it" in p for p in rest_or_fall_problems(rise))
    slide = frames([{"box": piece(0.2 * i, 0.0)} for i in range(3)])
    assert any("slides with nobody holding it" in p for p in rest_or_fall_problems(slide))
    lifted = frames([{"box": piece(0.0, 0.1 * i, ["a"], ["a"])} for i in range(3)])
    assert rest_or_fall_problems(lifted) == [], "a piece someone holds may rise"


def test_a_share_changes_only_by_a_hand_that_then_holds_what_it_took():
    hand_at = [[0.0, 0.3], [0.1, 0.3]]
    rows = []
    for i in range(8):
        stone = piece(0.1, 0.4, ["a"], ["a"]) if 1 <= i <= 5 else None
        th = {"a": actor(0.3, hand_at), "heap": piece(0.0, 0.0, left=1.0 if i == 0 else 0.9)}
        if stone:
            th["stone"] = stone
        rows.append(th)
    assert by_hand_problems(frames(rows)) == []
    empty = [{"a": actor(0.3, hand_at), "heap": piece(0.0, 0.0, left=1.0 if i == 0 else 0.9)} for i in range(8)]
    assert by_hand_problems(frames(empty)) == ["a takes from heap with nothing in hand 0.1 s"]
    away = [{"a": actor(3.0, [[3.0, 0.3], [3.1, 0.3]]), "heap": piece(0.0, 0.0, left=1.0 if i == 0 else 0.9)} for i in range(3)]
    assert by_hand_problems(frames(away)) == ["heap's left changes with no hand at it 0.1 s"]


def test_a_secret_act_sounds_under_the_music_and_the_pack_says_so(tmp_path):
    import soundfile as sf

    from sutradhar.quality.pack import sound_lines
    from sutradhar.quality.quiet import loud_secrets
    from tests.test_seeded import FIX, _load

    m, _, _ = _load(FIX / "scenes" / "hide-and-seek")
    sr = 8000
    t = np.arange(10 * sr) / sr
    music = 0.3 * np.sin(2 * np.pi * 220 * t)  # about -10 dB
    sfx = np.zeros_like(t)
    sfx[int(1.2 * sr) : int(1.3 * sr)] = 0.9  # a loud rustle while they hide, about -1 dB
    sfx[int(4.1 * sr) : int(4.2 * sr)] = 0.05  # a soft giggle, about -26 dB
    stems = tmp_path / "stems"
    stems.mkdir()
    sf.write(stems / "music.wav", music, sr)
    sf.write(stems / "sfx.wav", sfx, sr)
    cues = [{"t": 1.2, "type": "rustle", "who": "ravi", "at": "ravi"}]  # a timeline cue on the hider himself
    out = loud_secrets(m, cues, stems)
    assert len(out) == 1 and "rustle" in out[0], "a loud act kept from the seeker is caught"
    assert loud_secrets(m, [{**cues[0], "t": 4.1}], stems) == [], "the giggle is meant to be heard, not kept"
    lines = sound_lines(
        [{"t": 1.2, "bus": "sfx", "what": "foley:rustle"}, {"t": 4.1, "bus": "sfx", "what": "foley:giggle"}, {"t": 4.1, "bus": "sfx", "what": "foley:giggle"}],
        stems,
    )
    assert "above the music" in lines[0]
    assert "x2" in lines[1] and "soft, under the music" in lines[1]
