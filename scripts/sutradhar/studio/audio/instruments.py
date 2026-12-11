"""Synthesized instruments. Each function returns a mono or stereo numpy array at SR.

Indian classical colour first (tanpura, bansuri, santoor, tabla, damru, shankh,
temple bells) plus cinematic layers (pads, brass, taiko-style low drums, string
ostinato). Place them in time with ``Score.put``.
"""

from __future__ import annotations

import numpy as np

from .dsp import SR, bp, env_adsr, env_ar, hp, lp, noise, pan, rng, samples, tt, tv_lp
from .theory import hz


def tanpura_pluck(f: float, dur: float = 3.6, bright: float = 1.0) -> np.ndarray:
    """One tanpura string: the jawari buzz sweeps up through the harmonics as it rings."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros(n)
    sweep = 3 + 14 * (1 - np.exp(-t / 1.1))
    for h in range(1, 28):
        fh = f * h * (1 + 0.0002 * h)
        if fh > 9000:
            break
        a = (1 / h**0.8) * (0.35 + 0.9 * np.exp(-((h - sweep) ** 2) / 6) * bright)
        y += a * np.sin(2 * np.pi * fh * t + rng().random() * 6.28) * np.exp(-t * (0.5 + 0.06 * h))
    return y * env_ar(n, 0.004, 9) / 8


def pad_tone(dur: float, freqs, a=1.5, r=1.8, cutoff=1800, det=0.12, voices=5) -> np.ndarray:
    """Warm detuned string/choir pad chord (stereo)."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros((n, 2))
    for f in freqs:
        for v in range(voices):
            d = (v - (voices - 1) / 2) * det
            fv = f * 2 ** (d / 12)
            ph = rng().random()
            s = np.zeros(n)
            for h in range(1, int(min(40, cutoff * 2.5 / fv)) + 1):
                s += np.sin(2 * np.pi * fv * h * t + ph * h) / h
            y += pan(s, (v / max(1, voices - 1) * 2 - 1) * 0.7) / voices
    y = lp(y, cutoff, 2)
    return y * env_adsr(n, a, 0.1, 1.0, r)[:, None] / max(1, len(freqs)) * 0.5


def bell(f: float, dur: float = 4.0, bright: float = 1.0) -> np.ndarray:
    """Temple bell / ghanti: inharmonic partials with long decay."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros(n)
    for ratio, amp, dec in [(1, 1, 1.0), (2.0, 0.6, 1.5), (2.76, 0.5, 2.2), (5.40, 0.35 * bright, 3.5), (8.93, 0.25 * bright, 5.0), (13.34, 0.12 * bright, 7)]:
        y += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t * dec / dur * 3)
    return y * env_ar(n, 0.002, 30) * 0.25


def santoor(f: float, dur: float = 2.2) -> np.ndarray:
    """Hammered dulcimer: bright strike, stiff-string partials, doubled course."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros(n)
    for h in range(1, 12):
        fh = f * h * (1 + 0.0008 * h * h)
        y += (1 / h) * np.sin(2 * np.pi * fh * t) * np.exp(-t * (1.6 + 0.9 * h))
    k = samples(0.01)
    y[:k] += hp(noise(k), 3000) * np.linspace(1, 0, k) * 0.3
    y2 = np.sin(2 * np.pi * f * 1.003 * t) * np.exp(-t * 1.8) * 0.5
    return (y + y2) * 0.3


def bansuri(f: float, dur: float, g: float = 1.0, glide_from: float | None = None) -> np.ndarray:
    """Bamboo flute with breath, delayed vibrato and an optional meend (glide)."""
    n = samples(dur)
    t = tt(n)
    fc = np.full(n, f)
    if glide_from:
        k = min(n, samples(0.12))
        fc[:k] = np.geomspace(glide_from, f, k)
    vib = np.clip((t - 0.35) / 0.5, 0, 1) * 0.006
    fc = fc * (1 + vib * np.sin(2 * np.pi * 5.2 * t))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    breath = bp(noise(n), f * 0.8, min(f * 3.5, 12000)) * 0.12
    return (tone + breath) * env_adsr(n, 0.08, 0.15, 0.8, min(0.35, dur * 0.4)) * 0.3 * g


def drum_low(f0=110, f1=42, dec=0.55, click=0.5) -> np.ndarray:
    """Big low drum (taiko / dhol / nagara): pitch-dropping body plus a beater click."""
    n = samples(dec * 4)
    t = tt(n)
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec)
    y += lp(noise(n), 900) * np.exp(-t / 0.03) * click
    return np.tanh(y * 1.4) * 0.8


def tabla_na(f: float = 520) -> np.ndarray:
    """Tabla dayan stroke (na / ta): ringing, bright."""
    n = samples(0.6)
    t = tt(n)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.18) + 0.5 * np.sin(2 * np.pi * f * 2.02 * t) * np.exp(-t / 0.08)
    y += 0.3 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t / 0.05)
    y += hp(noise(n), 2500) * np.exp(-t / 0.008) * 0.4
    return y * 0.35


def tabla_ge(f: float = 95) -> np.ndarray:
    """Tabla bayan stroke (ge / ghe): deep, with the palm's pitch bend."""
    n = samples(0.9)
    t = tt(n)
    fc = f * (1 + 0.35 * (1 - np.exp(-t / 0.12)))
    y = np.sin(2 * np.pi * np.cumsum(fc) / SR) * np.exp(-t / 0.3)
    y += lp(noise(n), 400) * np.exp(-t / 0.02) * 0.3
    return y * 0.55


def tabla_tin(f: float = 640) -> np.ndarray:
    """Damped dayan stroke (tin / ti): short and dry."""
    n = samples(0.25)
    t = tt(n)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.05) + hp(noise(n), 3000) * np.exp(-t / 0.006) * 0.35
    return y * 0.3


def damru_roll(dur: float, rate0: float = 8, rate1: float = 22) -> np.ndarray:
    """Shiva's damru: an accelerating, swelling roll."""
    out = np.zeros(samples(dur) + SR)
    t, k = 0.0, 0
    while t < dur:
        r = rate0 + (rate1 - rate0) * (t / dur)
        hit = tabla_na(780 + 40 * (k % 2)) * (0.5 + 0.5 * t / dur)
        s = samples(t)
        out[s : s + len(hit)] += hit[: len(out) - s]
        t += 1 / r
        k += 1
    return out


def brass(freqs, dur: float, g: float = 1.0, cut0: float = 400, cut1: float = 3200, a: float = 0.25) -> np.ndarray:
    """Cinematic brass swell: detuned saws through an opening filter (stereo)."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros((n, 2))
    for i, f in enumerate(freqs):
        for v, d in enumerate([-0.07, 0.0, 0.07]):
            fv = f * 2 ** (d / 12)
            s = np.zeros(n)
            for h in range(1, int(min(30, 7000 / fv)) + 1):
                s += np.sin(2 * np.pi * fv * h * t) / h
            y += pan(s, (v - 1) * 0.5 + (i % 2 - 0.5) * 0.3) / 3
    fcurve = cut0 + (cut1 - cut0) * np.clip(t / (dur * 0.35), 0, 1) ** 0.7 * np.exp(-t / (dur * 1.6))
    y = tv_lp(y, fcurve)
    y *= env_adsr(n, a, 0.4, 0.7, dur * 0.4)[:, None]
    return np.tanh(y / len(freqs) * 1.8) * 0.6 * g


def string_note(f: float, dur: float = 0.24, cutoff: float = 900) -> np.ndarray:
    """Short bowed-string stab for driving ostinatos."""
    n = samples(dur)
    t = tt(n)
    s = sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, 14))
    return lp(s, cutoff) * env_ar(n, 0.01, dur * 0.5)


def conch(dur: float = 3.4, f: float = hz(0)) -> np.ndarray:
    """Shankh: a buzzy horn through mouth formants, rising slightly as it opens."""
    n = samples(dur)
    t = tt(n)
    fc = f * (1 + 0.059 * np.clip((t - 0.3) / 0.6, 0, 1)) * (1 + 0.004 * np.sin(2 * np.pi * 5 * t))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    s = np.zeros(n)
    for h in range(1, 40):
        s += np.sin(h * ph) / h**0.9
    y = bp(s, 380, 700, 2) * 1.2 + bp(s, 1000, 1500, 2) * 0.8 + bp(s, 2400, 3100, 1) * 0.35
    y += bp(noise(n), 800, 3000) * 0.08
    return np.tanh(y * env_adsr(n, 0.5, 0.3, 0.85, 0.9) * 2.2) * 0.45


def sitar_pluck(f: float, dur: float = 2.6) -> np.ndarray:
    """Plucked sitar-like string: jawari buzz plus sympathetic shimmer."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros(n)
    sweep = 4 + 20 * (1 - np.exp(-t / 0.5))
    for h in range(1, 36):
        fh = f * h * (1 + 0.0003 * h)
        if fh > 11000:
            break
        a = (1 / h**0.7) * (0.25 + np.exp(-((h - sweep) ** 2) / 8))
        y += a * np.sin(2 * np.pi * fh * t) * np.exp(-t * (1.0 + 0.09 * h))
    y += 0.15 * np.sin(2 * np.pi * f * 2.003 * t) * np.exp(-t * 0.6)
    return y * env_ar(n, 0.002, 6) * 0.12


# ---------------------------------------------------------------- South Indian colour (Studio v2)
def veena_pluck(f: float, dur: float = 2.8, bright: float = 0.6, gamaka: float = 0.0) -> np.ndarray:
    """Saraswati veena string: Karplus-Strong loop with a buzzing bridge and an optional
    gamaka (the pitch is bent up by `gamaka` semitones and back over the note)."""
    from scipy.signal import lfilter

    n = samples(dur)
    # the two-point average in the loop adds half a sample of delay
    d = max(2, int(round(SR / f - 0.5)))
    burst = noise(d + 2) * np.hanning(d + 2) ** 0.5
    burst = lp(burst, 1800 + 5200 * bright, 1)
    x = np.zeros(n)
    x[: len(burst)] = burst
    # y[n] = x[n] + g/2 * (y[n-d] + y[n-d-1]): the averaging lowpass is the string's loss
    g = 0.997 - 0.003 * min(1.0, f / 600)
    den = np.zeros(d + 2)
    den[0] = 1
    den[d] = -g * 0.5
    den[d + 1] = -g * 0.5
    y = lfilter([1.0], den, x)
    if gamaka:
        t = tt(n)
        bend = 2 ** (gamaka * np.sin(np.pi * np.clip(t / (dur * 0.6), 0, 1)) ** 2 / 12)
        idx = np.clip(np.cumsum(bend), 0, n - 1)
        y = np.interp(idx, np.arange(n), y)
    # jawari-like buzz: a soft clipper adds the bright rasp of the bridge
    y = np.tanh(y * 2.2) * 0.6 + y * 0.4
    y = hp(y, 70, 2)
    return y * env_ar(n, 0.002, 6) * 0.5


def nadaswaram(f: float, dur: float, g: float = 1.0, glide_from: float | None = None, vib: float = 0.18) -> np.ndarray:
    """Double-reed temple oboe: bright buzzing harmonics, strong formants, wide vibrato."""
    n = samples(dur)
    t = tt(n)
    f0 = np.full(n, f)
    if glide_from:
        f0 = f + (glide_from - f) * np.exp(-t / 0.09)
    vibrato = 1 + 0.006 * vib * 5 * np.sin(2 * np.pi * 5.6 * t) * np.clip(t / 0.35, 0, 1)
    ph = 2 * np.pi * np.cumsum(f0 * vibrato) / SR
    y = np.zeros(n)
    for h in range(1, 24):
        if f * h > 9500:
            break
        y += (1 / h**0.65) * np.sin(h * ph)
    y = y + 0.18 * noise(n) * np.clip(1 - t / 0.08, 0, 1)
    out = bp(y, 600, 1400, 1) * 1.2 + bp(y, 2200, 3600, 1) * 0.8 + lp(y, 500, 1) * 0.4
    return out * env_adsr(n, 0.05, 0.1, 0.85, 0.12) * 0.22 * g


def mridangam(stroke: str = "thom", f: float = 220.0) -> np.ndarray:
    """Mridangam strokes: thom (open bass, pitch drops), nam (ringing treble), dhin (both),
    ta (damped click), chapu (high ring off the edge), gumki (bass with a pitch swoop up)."""
    def bass(f0, f1, dec, g):
        n = samples(0.9)
        t = tt(n)
        fr = f1 + (f0 - f1) * np.exp(-t / 0.05)
        return g * np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / dec)

    def treble(fr, dec, g, parts=((1, 1), (2.0, 0.5), (3.01, 0.32), (4.2, 0.18))):
        n = samples(0.9)
        t = tt(n)
        y = sum(a * np.sin(2 * np.pi * fr * r * t) * np.exp(-t / (dec / r**0.5)) for r, a in parts)
        return g * y

    def click(g, f_=3200):
        n = samples(0.05)
        return g * bp(noise(n), f_ * 0.6, f_ * 1.6, 2) * np.exp(-tt(n) / 0.006)

    def pad(*xs):
        m = max(len(x) for x in xs)
        return sum(np.pad(x, (0, m - len(x))) for x in xs)

    if stroke == "thom":
        y = pad(bass(140, 78, 0.22, 1.0), click(0.25, 900))
    elif stroke == "gumki":
        n = samples(0.9); t = tt(n)
        fr = 70 + 60 * (1 - np.exp(-t / 0.18))
        y = pad(np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.35), click(0.2, 900))
    elif stroke == "nam":
        y = pad(treble(f, 0.42, 0.7), click(0.3))
    elif stroke == "dhin":
        y = pad(treble(f, 0.5, 0.55), bass(130, 80, 0.25, 0.7), click(0.25))
    elif stroke == "chapu":
        y = pad(treble(f * 2.01, 0.6, 0.5, ((1, 1), (1.5, 0.4), (2.3, 0.2))), click(0.2, 5000))
    else:  # ta / ki: damped
        y = pad(treble(f, 0.05, 0.4), click(0.6))
    return y * 0.5


def talam(dur: float = 1.4, damp: bool = False) -> np.ndarray:
    """Small hand cymbals (talam / jalra): bright inharmonic ring, choked when damp."""
    n = samples(dur)
    t = tt(n)
    dec = 0.07 if damp else 0.55
    y = np.zeros(n)
    for r, a in [(1.0, 1), (1.47, 0.7), (2.09, 0.6), (2.56, 0.5), (3.31, 0.35), (4.18, 0.25)]:
        y += a * np.sin(2 * np.pi * 2650 * r * t + r) * np.exp(-t / (dec / r**0.3))
    y += 0.3 * hp(noise(n), 5000, 2) * np.exp(-t / (dec * 0.4))
    return y * 0.12


def shruti_box(freqs, dur: float, g: float = 1.0) -> np.ndarray:
    """Reed drone box (sruti petti): steady bellows-fed reeds with a slow breath swell."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros(n)
    for f in freqs:
        ph = 2 * np.pi * f * t + rng().random() * 6
        s = sum((1 / h) * np.sin(h * ph) for h in range(1, 14) if f * h < 7000)
        y += s
    breath = 0.85 + 0.15 * np.sin(2 * np.pi * 0.23 * t + 1)
    y = lp(y, 2200, 2) * breath
    return y * env_adsr(n, 0.8, 0.1, 1.0, 1.2) * 0.1 * g / max(1, len(freqs))
