"""Pitch helpers and the scales (ragas and modes) the score composer works in."""

from __future__ import annotations

D3 = 146.832  # default tonic (Sa) used across Sutradhar scores


NOTES = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")


def tonic_hz(note: str) -> float:
    """The frequency of a Sa named as a note in octave 3 (D -> 146.83 Hz)."""
    return D3 * 2 ** ((NOTES.index(note) - 2) / 12)


def hz(semi: float, root: float = D3) -> float:
    """Frequency `semi` semitones above (or below) root."""
    return root * 2 ** (semi / 12)


# Scale degrees in semitones above Sa. Hindustani names with the nearest western mode.
SCALES: dict[str, list[int]] = {
    "bilawal": [0, 2, 4, 5, 7, 9, 11],  # major / Ionian: bright, resolved, devotional joy
    "kafi": [0, 2, 3, 5, 7, 9, 10],  # Dorian: folk, longing with warmth
    "asavari": [0, 2, 3, 5, 7, 8, 10],  # natural minor / Aeolian: sorrow, tragedy
    "bhairavi": [0, 1, 3, 5, 7, 8, 10],  # Phrygian: devotion, pathos, dawn
    "khamaj": [0, 2, 4, 5, 7, 9, 10],  # Mixolydian: romance, play
    "yaman": [0, 2, 4, 6, 7, 9, 11],  # Lydian: wonder, the divine, evening
    "bhairav": [0, 1, 4, 5, 7, 8, 11],  # double harmonic: awe, sacred dawn, Shiva
    "todi": [0, 1, 3, 6, 7, 8, 11],  # tense, mystic
    "marwa": [0, 1, 4, 6, 7, 9, 11],  # restless, dusk, anticipation
    "shubhapantuvarali": [0, 1, 4, 6, 7, 8, 11],  # Carnatic dark colour: night, death, grief
    "shivaranjani": [0, 2, 3, 7, 9],  # sorrowful pentatonic: parting, longing
    "pentatonic": [0, 2, 4, 7, 9],  # Bhupali: calm, open, safe for any mood
    "minor_pentatonic": [0, 3, 5, 7, 10],  # Malkauns-like: deep, night, meditation
}


def scale_note(scale: str, degree: int, octave: int = 0) -> float:
    """Semitone offset of a scale degree (wraps into octaves): degree 7 = Sa' above."""
    s = SCALES[scale]
    o, d = divmod(degree, len(s))
    return s[d] + 12 * (o + octave)


def chord(scale: str, degree: int, size: int = 3, octave: int = 0) -> list[float]:
    """Stacked-thirds chord on a scale degree, as semitone offsets from Sa."""
    return [scale_note(scale, degree + 2 * k, octave) for k in range(size)]
