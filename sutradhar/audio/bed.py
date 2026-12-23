"""The background every film stands on: one steady bed from the first second to the last.

The engine lays it, not the film's score, so no film can leave a gap in it. It is held strings on Sa and
Pa whose harmonics drift by themselves (nothing is struck, so nothing starts or stops), a quiet tanpura,
soft voices that take the colour of each section's mood and melt into the next, a little air, and the
sounds of the place a section names. Colours and places always change by an equal-power crossfade: the sum
of the powers is 1 at every moment, however short a section is.
"""

from __future__ import annotations

from functools import lru_cache

import numpy as np
from scipy.ndimage import convolve1d

from . import instruments as I
from .dsp import SR, bp, lp, samples, to_stereo
from .dsp import seed as sow
from .theory import SCALES, hz

LOOP_S = 16  # held tones are painted once over this long and repeated: their pitch is rounded to 1/16 Hz
COLOUR_FADE_S, PLACE_FADE_S = 6.0, 4.0

# the chord a mood is heard in, in semitones over Sa. A pair of choices takes the one the film's mode has.
COLOURS = {
    "still": (0, 7, 12),
    "calm": (0, 7, 12),
    "prayer": (0, (3, 4), 7),
    "tender": (0, (3, 4), 7),
    "hope": (0, (3, 4), 7, (14, 13)),
    "wonder": (0, 7, (14, 13)),
    "divine": (0, (4, 3), 7, 12),
    "joy": (0, (4, 3), 7, 12),
    "sorrow": (-12, (3, 4), 7),
    "tension": (-12, -5, (1, 2)),
}


def colour_of(mood: str, mode: str = "") -> tuple[int, ...]:
    """The chord of a mood in the film's mode; a note the mode does not have is left out."""
    have = {k % 12 for k in SCALES[mode]} | {0, 7} if mode else set(range(12))
    out = []
    for k in COLOURS.get(mood, COLOURS["calm"]):
        fits = [n for n in (k if isinstance(k, tuple) else (k,)) if n % 12 in have]
        out += fits[:1]
    return tuple(out)


def colour_weights(acts: list[tuple[float, object]], n: int, fade: float) -> list[tuple[object, np.ndarray]]:
    """How loud each act [(start, value)] is over n samples. The squares always add up to 1."""
    rate = 100  # drawn at 100 Hz, then read out at the sample rate
    m = int(np.ceil(n / SR * rate)) + 2
    at = np.arange(m) / rate
    which = np.maximum(0, np.searchsorted([t for t, _ in acts], at, side="right") - 1)
    k = np.hanning(int(fade * rate) | 1)
    grid = [convolve1d((which == i).astype(float), k / k.sum(), mode="nearest") for i in range(len(acts))]
    ts = np.arange(n) / SR * rate
    j = ts.astype(np.int64)
    part = ts - j
    power = [g[j] * (1 - part) + g[j + 1] * part for g in grid]  # each reads the same two points, so the sum stays 1
    return [(value, np.sqrt(np.clip(p, 0, 1))) for (_, value), p in zip(acts, power, strict=True)]


def _slow(n: int, r: np.random.Generator, every: float) -> np.ndarray:
    """A slow, smooth, random drift between 0.7 and 1."""
    m = int(n / SR / every) + 6
    p = np.convolve(r.uniform(0.72, 1.0, m), [0.25, 0.5, 0.25], "valid")
    return np.interp(np.arange(n) / SR / every, np.arange(len(p)), p)


def _held(partials: list[tuple[float, float, float]], n: int) -> np.ndarray:
    """A tone of (frequency, level, phase) partials, for as long as it takes."""
    m = LOOP_S * SR
    spectrum = np.zeros(m // 2 + 1, complex)
    for f, a, phase in partials:
        spectrum[max(1, round(f * LOOP_S))] += a * m / 2 * np.exp(1j * phase)
    return np.resize(np.fft.irfft(spectrum, m), n)


def _add(out: np.ndarray, y: np.ndarray, p: float) -> None:
    out[:, 0] += y * np.sqrt((1 - p) / 2)
    out[:, 1] += y * np.sqrt((1 + p) / 2)


def _strings(out: np.ndarray, tonic: float, r: np.random.Generator, g: float = 0.045) -> None:
    """Held strings of Sa and Pa: every harmonic drifts slowly by itself, so they live without being struck."""
    for semi, w in ((-12, 0.8), (-5, 0.55), (0, 1.0), (12, 0.35)):
        f = hz(semi, tonic)
        for h in range(1, 15):
            if f * h > 3800:
                break
            y = _held([(f * h, 1.0, r.uniform(0, 6.28))], len(out)) * _slow(len(out), r, r.uniform(3.5, 7))
            _add(out, y * (w * h**-1.15 * g), r.uniform(-0.5, 0.5))


@lru_cache(4)
def _plucks(tonic: float, seed: int) -> list[np.ndarray]:
    """Three rounds of the tanpura's four strings, each eased in so no pluck is heard as a start."""
    sow(seed)
    set_ = [I.tanpura_pluck.raw(hz(k, tonic), 5.5) for _ in range(3) for k in (-5, 0, 0, -12)]
    rise = np.sin(np.linspace(0, np.pi / 2, samples(0.05))) ** 2
    for x in set_:
        x[: len(rise)] *= rise
    return set_


def _tanpura(out: np.ndarray, send: np.ndarray, tonic: float, seed: int, g: float = 0.16, every: float = 1.45) -> None:
    set_ = _plucks(tonic, seed)
    for k in range(int(len(out) / SR / every) + 1):
        a = samples(k * every)
        x = to_stereo(set_[k % len(set_)], 0.3 * np.sin(k))[: len(out) - a] * g
        out[a : a + len(x)] += x
        send[a : a + len(x)] += x * 0.5


def _voices(out: np.ndarray, tonic: float, acts, r: np.random.Generator, g: float = 0.0375) -> None:
    """The colour of each section: soft voices that melt into the next."""
    for semis, w in colour_weights(acts, len(out), COLOUR_FADE_S):
        on = np.flatnonzero(w > 1e-4)
        if not len(on):
            continue
        lo, hi = on[0], on[-1] + 1
        even = g * np.sqrt(3 / len(semis))  # a chord of four is no louder than one of three
        for k in semis:
            for detune, share in ((-0.05, 0.24), (0.0, 1.0), (0.06, 0.24)):
                f = hz(k + detune, tonic)
                y = _held([(f * h, h**-1.6, r.uniform(0, 6.28)) for h in range(1, 9) if f * h <= 2600], hi - lo)
                _add_part(out, lo, hi, y * w[lo:hi] * _slow(hi - lo, r, 5.0) * even * share, detune * 9)


def _add_part(out, lo, hi, y, p):
    part = np.zeros((hi - lo, 2))
    _add(part, y, p)
    out[lo:hi] += part


def air(n: int, r: np.random.Generator) -> np.ndarray:
    """The calm breath of an open place."""
    return bp(r.standard_normal((n, 2)), 170, 1500, 1) * _slow(n, r, 4.0)[:, None]


def crickets(n: int, r: np.random.Generator) -> np.ndarray:
    """Night insects at different distances. Each chirp swells and dies; none switches on or off."""
    out = np.zeros((n, 2))
    m = samples(0.30)
    u = np.arange(m) / SR
    chirp = np.sin(np.pi * u / 0.30) ** 2 * (0.5 - 0.5 * np.cos(2 * np.pi * 31 * u)) ** 0.8
    for _ in range(6):
        f, every, p, far = r.uniform(3300, 4700), r.uniform(0.55, 0.95), r.uniform(-0.8, 0.8), r.uniform(0.3, 1.0)
        call = lp(np.sin(2 * np.pi * f * u * (1 + 0.004 * np.sin(9 * u))) * chirp, 5200, 1) * far
        t = r.uniform(0, every)
        while samples(t) + m < n:
            a = samples(t)
            _add_part(out, a, a + m, call * r.uniform(0.6, 1.0), p)
            t += every * r.uniform(0.92, 1.1)
    return out


# the places a section may name (`environment`): how each is made, and how loud it lies in the bed
PLACES = {"breeze": (air, 0.045), "crickets": (crickets, 0.012)}
AIR = 0.02  # and the air that is always there


def steady_bed(n: int, tonic: float, colours, places, seed: int = 1) -> tuple[np.ndarray, np.ndarray]:
    """The dry bed and what it sends to the hall. colours: [(start, semitones)]; places: [(start, name or "")]."""
    r = np.random.default_rng([seed, 611])
    out, send = np.zeros((n, 2)), np.zeros((n, 2))
    _strings(out, tonic, r)
    _tanpura(out, send, tonic, seed)
    _voices(out, tonic, colours, r)
    out += air(n, r) * AIR
    weights = colour_weights(places, n, PLACE_FADE_S)
    for name in sorted({name for _, name in places if name}):
        make, g = PLACES[name]
        here = np.sqrt(sum(w**2 for value, w in weights if value == name))
        out += make(n, r) * (g * here)[:, None]
    sow(seed)  # what is drawn next does not depend on whether the plucks were already made
    return out, send
