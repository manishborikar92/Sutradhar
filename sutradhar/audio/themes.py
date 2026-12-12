"""Hero themes: a short tune for each recurring character, so the audience knows who is on
screen (and what they are up to) without a word. Each theme is a motif in beats on one
instrument and mode; a film plays it in a mood:

- ``plain``    as written
- ``sneak``    half as loud, short and plucked, a beat slower (tiptoeing, plotting)
- ``triumph``  an octave up, louder, the last note held (the trick works)
- ``sad``      down a fourth, slower (things go wrong)

Place one with ``Score.theme(who, t0, beat, mood)``. The instrument each theme plays must be
in the film's bible ensemble, like any other instrument.
"""

from __future__ import annotations

from dataclasses import dataclass

from . import instruments as I
from .theory import scale_note


@dataclass(frozen=True)
class Theme:
    instrument: str
    scale: str
    motif: tuple[tuple[float, float, int], ...]  # (start beat, length in beats, scale degree)
    octave: int = 0
    gain: float = 0.7


THEMES: dict[str, Theme] = {
    # Tenali: a cheeky bansuri tune that leaps up and winks back down (khamaj: play)
    "tenali": Theme("bansuri", "khamaj", ((0, 0.5, 4), (0.5, 0.5, 6), (1, 0.5, 7), (1.5, 0.25, 6), (1.75, 0.25, 7), (2, 1, 9), (3, 1, 4)), 0, 0.6),
    # the king: a pompous nadaswaram fanfare on the tonic and fifth (bilawal: bright, grand)
    "king": Theme("nadaswaram", "bilawal", ((0, 0.75, 0), (0.75, 0.25, 0), (1, 1, 4), (2, 0.5, 2), (2.5, 0.5, 4), (3, 1.5, 7)), 0, 0.55),
    # the thieves: low, creeping morsing steps down a dark mode (todi: tense)
    "thief": Theme("morsing", "todi", ((0, 0.5, 0), (1, 0.5, 1), (2, 0.5, 0), (2.5, 0.5, -1), (3, 1, -3)), -1, 0.5),
    # the wife: a warm veena phrase (kafi: folk warmth)
    "wife": Theme("veena", "kafi", ((0, 0.5, 2), (0.5, 0.5, 4), (1, 1, 3), (2, 1, 2)), 0, 0.55),
}

MOODS = ("plain", "sneak", "triumph", "sad")


def notes(who: str, beat: float, mood: str = "plain") -> list[tuple[float, float, int]]:
    """The theme's notes as (start s, length s, semitones above Sa) for a beat length and mood."""
    th = THEMES[who]
    if mood not in MOODS:
        raise ValueError(f"mood must be one of {MOODS}")
    stretch = {"plain": 1.0, "sneak": 1.25, "triumph": 1.0, "sad": 1.4}[mood]
    shift = {"plain": 0, "sneak": 0, "triumph": 12, "sad": -5}[mood]
    out = []
    for k, (b, length, deg) in enumerate(th.motif):
        dur = length * beat * stretch
        if mood == "sneak":
            dur = min(dur, 0.18)
        if mood == "triumph" and k == len(th.motif) - 1:
            dur *= 2
        out.append((b * beat * stretch, dur, scale_note(th.scale, deg, th.octave) + shift))
    return out


def voice(instrument: str, f: float, dur: float):
    """One note of a theme on its instrument."""
    if instrument == "bansuri":
        return I.bansuri(f, max(dur, 0.12))
    if instrument == "nadaswaram":
        return I.nadaswaram(f, max(dur, 0.12))
    if instrument == "veena":
        return I.veena_pluck(f, max(dur * 2, 1.0), 0.6, 0.0)
    if instrument == "morsing":
        return I.morsing(f, max(dur, 0.2))
    raise ValueError(f"no theme voice for {instrument!r}")
