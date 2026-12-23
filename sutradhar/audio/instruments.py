"""Synthesized instruments. Each function returns a mono or stereo numpy array at SR.

Classical colour (tanpura, bansuri, santoor, tabla, damru, shankh, temple bells, veena,
nadaswaram, mridangam, talam, shruti box), folk colour (dotara, khol, swarmandal, jaltarang,
morsing, kanjira, ravanhatta, dholak, manjira, ghungroo) and cinematic layers (pads, brass,
taiko-style low drums, string ostinato). Place them in time with ``Score.put``.

Every instrument is registered under the name a bible uses for it (``@instrument("tabla")``),
and every one a score plays is recorded in ``PLAYED``: the sound gate holds a film to the band
its bible declares, so no film quietly falls back on the last film's band.
"""

from __future__ import annotations

from collections.abc import Callable
from functools import wraps

import numpy as np

from .dsp import SR, bp, env_adsr, env_ar, hp, lp, noise, pan, ring_out, rng, samples, tt, tv_lp
from .theory import hz

PLAYED: set[str] = set()  # instruments sounded since the last Score was made (Score resets it)
NAMES: set[str] = set()  # every instrument a bible may name


def instrument(name: str) -> Callable:
    """Register a synthesis function as (part of) the instrument `name` and record each use.
    Every note it makes rings out: one whose buffer would end mid-ring gets a release."""
    NAMES.add(name)

    def wrap(fn: Callable) -> Callable:
        @wraps(fn)
        def raw(*a, **k):
            return ring_out(np.asarray(fn(*a, **k), dtype=np.float64))

        @wraps(fn)
        def played(*a, **k):
            PLAYED.add(name)
            return raw(*a, **k)

        played.raw = raw  # the same sound, unrecorded (for effects built from an instrument)
        return played

    return wrap


@instrument("tanpura")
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


@instrument("synth pad")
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
            z = np.exp(1j * (2 * np.pi * fv * t + ph))
            s = np.zeros(n, complex)  # the sum of sin(h x) / h, by Horner's rule: a sine for every h is ten times the work
            for h in range(int(min(40, cutoff * 2.5 / fv)), 0, -1):
                s += 1 / h
                s *= z
            y += pan(s.imag, (v / max(1, voices - 1) * 2 - 1) * 0.7) / voices
    y = lp(y, cutoff, 2)
    return y * env_adsr(n, a, 0.1, 1.0, r)[:, None] / max(1, len(freqs)) * 0.5


@instrument("temple bell")
def bell(f: float, dur: float = 4.0, bright: float = 1.0) -> np.ndarray:
    """Temple bell / ghanti: inharmonic partials with long decay."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros(n)
    for ratio, amp, dec in [(1, 1, 1.0), (2.0, 0.6, 1.5), (2.76, 0.5, 2.2), (5.40, 0.35 * bright, 3.5), (8.93, 0.25 * bright, 5.0), (13.34, 0.12 * bright, 7)]:
        y += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t * dec / dur * 3)
    return y * env_ar(n, 0.002, 30) * 0.25


@instrument("santoor")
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


@instrument("bansuri")
def bansuri(f: float, dur: float, g: float = 1.0, glide_from: float | None = None, kan: float | None = None) -> np.ndarray:
    """Bamboo flute: a breathy chiff as the note speaks, a slight scoop up to pitch, a meend (glide)
    from the note before, a kan (grace note) flicked in before it, vibrato that blooms late in a
    held note with a little breath tremolo, and the airy noise of the embouchure all the way."""
    n = samples(dur)
    t = tt(n)
    fc = np.full(n, f)
    # every note scoops up to pitch a little, as a player's breath settles
    k = min(n, samples(0.06))
    fc[:k] *= np.linspace(0.985, 1.0, k)
    if glide_from:
        k = min(n, samples(min(0.22, dur * 0.35)))
        fc[:k] = np.geomspace(glide_from, f, k)
    elif kan:
        k = min(n, samples(0.07))
        fc[:k] = kan
    vib = np.clip((t - 0.4) / 0.7, 0, 1) * 0.0075
    fc = fc * (1 + vib * np.sin(2 * np.pi * (5.0 + 0.4 * np.sin(2 * np.pi * 0.3 * t)) * t))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    tone = np.sin(ph) + 0.22 * np.sin(2 * ph + 0.4) + 0.07 * np.sin(3 * ph) + 0.03 * np.sin(4 * ph)
    trem = 1 + 0.05 * np.clip((t - 0.5) / 0.6, 0, 1) * np.sin(2 * np.pi * 4.6 * t)
    air = bp(noise(n), f * 0.9, min(f * 4.0, 12000)) * (0.1 + 0.06 * np.exp(-t / 0.12))
    chiff = hp(noise(n), 2500) * np.exp(-t / 0.035) * 0.25
    body = (tone * trem + air) * env_adsr(n, 0.07, 0.2, 0.82, min(0.4, dur * 0.4))
    return (body + chiff) * 0.3 * g


@instrument("low drum")
def drum_low(f0=110, f1=42, dec=0.55, click=0.5) -> np.ndarray:
    """Big low drum (taiko / dhol / nagara): pitch-dropping body plus a beater click."""
    n = samples(dec * 4)
    t = tt(n)
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec)
    y += lp(noise(n), 900) * np.exp(-t / 0.03) * click
    return np.tanh(y * 1.4) * 0.8


@instrument("tabla")
def tabla_na(f: float = 520) -> np.ndarray:
    """Tabla dayan stroke (na / ta): ringing, bright."""
    n = samples(0.6)
    t = tt(n)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.18) + 0.5 * np.sin(2 * np.pi * f * 2.02 * t) * np.exp(-t / 0.08)
    y += 0.3 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t / 0.05)
    y += hp(noise(n), 2500) * np.exp(-t / 0.008) * 0.4
    return y * 0.35


@instrument("tabla")
def tabla_ge(f: float = 95) -> np.ndarray:
    """Tabla bayan stroke (ge / ghe): deep, with the palm's pitch bend."""
    n = samples(0.9)
    t = tt(n)
    fc = f * (1 + 0.35 * (1 - np.exp(-t / 0.12)))
    y = np.sin(2 * np.pi * np.cumsum(fc) / SR) * np.exp(-t / 0.3)
    y += lp(noise(n), 400) * np.exp(-t / 0.02) * 0.3
    return y * 0.55


@instrument("tabla")
def tabla_tin(f: float = 640) -> np.ndarray:
    """Damped dayan stroke (tin / ti): short and dry."""
    n = samples(0.25)
    t = tt(n)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.05) + hp(noise(n), 3000) * np.exp(-t / 0.006) * 0.35
    return y * 0.3


@instrument("damru")
def damru_roll(dur: float, rate0: float = 8, rate1: float = 22) -> np.ndarray:
    """Shiva's damru: an accelerating, swelling roll."""
    out = np.zeros(samples(dur) + SR)
    t, k = 0.0, 0
    while t < dur:
        r = rate0 + (rate1 - rate0) * (t / dur)
        hit = tabla_na.raw(780 + 40 * (k % 2)) * (0.5 + 0.5 * t / dur)
        s = samples(t)
        out[s : s + len(hit)] += hit[: len(out) - s]
        t += 1 / r
        k += 1
    return out


@instrument("brass")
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


@instrument("strings")
def string_note(f: float, dur: float = 0.24, cutoff: float = 900) -> np.ndarray:
    """A quick bowed-string stab for driving ostinatos."""
    n = samples(dur)
    t = tt(n)
    s = sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, 14))
    return lp(s, cutoff) * env_ar(n, 0.01, dur * 0.5)


@instrument("shankh")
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


@instrument("sitar")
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


# ---------------------------------------------------------------- South Indian colour
@instrument("veena")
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


@instrument("nadaswaram")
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


@instrument("mridangam")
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
        n = samples(0.9)
        t = tt(n)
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


@instrument("talam")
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


@instrument("shruti box")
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


# ---------------------------------------------------------------- folk colour
def _ks(f: float, dur: float, bright: float = 0.5, damp: float = 0.996, pick: float = 0.0) -> np.ndarray:
    """A plucked string (Karplus-Strong): a burst of noise circulating in a delay line the
    length of one period, losing its highs each pass. bright 0..1 shapes the pluck."""
    n = samples(dur)
    p = max(2, int(round(SR / f)))
    burst = noise(p)
    if bright < 1:
        burst = lp(burst, 800 + 9000 * bright, 1)
    if pick:  # plucked off-centre: a comb notch, the twang of a pick near the bridge
        k = max(1, int(p * pick))
        burst = burst - np.roll(burst, k)
    y = np.zeros(n)
    buf = burst.copy()
    for i in range(0, n, p):
        m = min(p, n - i)
        y[i : i + m] = buf[:m]
        buf = damp * 0.5 * (buf + np.roll(buf, 1))
    return y


@instrument("dotara")
def dotara(f: float, dur: float = 1.6, slide: float = 0.0) -> np.ndarray:
    """Baul two-string folk lute: a bright metal twang with a gourd's nasal body; slide (semitones)
    bends the note up from below the way a Baul singer's thumb pulls the string."""
    y = _ks(f, dur, bright=0.85, damp=0.997, pick=0.12)
    if slide:
        t = tt(len(y))
        ratio = 2 ** (-slide * np.exp(-t / 0.09) / 12)
        idx = np.clip(np.cumsum(ratio), 0, len(y) - 1)
        y = np.interp(idx, np.arange(len(y)), y)
    body = bp(y, 450, 1300, 2) * 1.3 + hp(y, 2000, 1) * 0.6
    return np.tanh(body * 2.2) * env_ar(len(y), 0.002, dur * 0.6) * 0.35


@instrument("khol")
def khol(stroke: str = "dha") -> np.ndarray:
    """Bengali clay drum: a deep left head whose pitch slides, and a small bright right head.
    Strokes: dha (both), ta (right, ringing), ghe (left, sliding up), kat (dead slap)."""
    n = samples(0.9)
    t = tt(n)
    left = np.zeros(n)
    right = np.zeros(n)
    if stroke in ("dha", "ghe"):
        fr = 82 + (34 if stroke == "ghe" else 10) * (1 - np.exp(-t / 0.14))
        left = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.34) + lp(noise(n), 300) * np.exp(-t / 0.02) * 0.4
    if stroke in ("dha", "ta"):
        right = sum(a * np.sin(2 * np.pi * 410 * r * t + r) * np.exp(-t / (0.16 / r)) for r, a in ((1, 1), (1.59, 0.5), (2.14, 0.35)))
        right = right + hp(noise(n), 3000) * np.exp(-t / 0.005) * 0.4
    if stroke == "kat":
        right = bp(noise(n), 500, 2500, 2) * np.exp(-t / 0.012) * 1.6
    return np.tanh((left * 0.9 + right * 0.5) * 1.3) * 0.45


@instrument("swarmandal")
def swarmandal(freqs, dur: float = 3.5, up: bool = True, spread: float = 0.035) -> np.ndarray:
    """Swarmandal (Indian harp-zither): a strum across many thin strings, each a bright pluck,
    rising (or falling) quickly; it hangs in the air like light."""
    order = list(freqs) if up else list(reversed(list(freqs)))
    n = samples(dur + spread * len(order))
    out = np.zeros(n)
    for k, f in enumerate(order):
        x = _ks(f, dur, bright=1.0, damp=0.9985)
        s = samples(k * spread)
        out[s : s + len(x)] += x[: n - s] * (0.8 + 0.2 * np.sin(k))
    return hp(out, 300, 1) * 0.12


@instrument("jaltarang")
def jaltarang(f: float, dur: float = 1.8, wobble: float = 1.0) -> np.ndarray:
    """Porcelain bowls of water struck with a stick: a pure ringing tone, a faint wobble as the
    water settles, a soft tick of the stick."""
    n = samples(dur)
    t = tt(n)
    fc = f * (1 + 0.004 * wobble * np.sin(2 * np.pi * 3.1 * t) * np.exp(-t / 0.6))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    y = np.sin(ph) * np.exp(-t / 0.9) + 0.25 * np.sin(2.71 * ph) * np.exp(-t / 0.25) + 0.08 * np.sin(5.4 * ph) * np.exp(-t / 0.08)
    y += bp(noise(n), 2500, 7000, 2) * np.exp(-t / 0.004) * 0.3
    return y * 0.32


@instrument("morsing")
def morsing(f: float, dur: float = 0.35, vowel: float = 0.5) -> np.ndarray:
    """Jaw harp: a buzzing reed whose overtones the mouth sweeps like a vowel (vowel 0..1 sets
    where the sweep lands): the springy boing of South Indian percussion."""
    n = samples(dur)
    t = tt(n)
    ph = 2 * np.pi * f * t
    buzz = np.sign(np.sin(ph)) * 0.5 + 0.5 * np.sin(ph)
    fc = 700 + 1500 * vowel * (1 - np.exp(-t / 0.06)) + 200 * np.sin(2 * np.pi * 7 * t)
    from .dsp import tv_bp

    y = tv_bp(buzz, fc, q=6) * 2.2 + lp(buzz, 300, 1) * 0.3
    return y * env_ar(n, 0.003, dur * 0.45) * 0.4


@instrument("kanjira")
def kanjira(stroke: str = "open") -> np.ndarray:
    """Frame drum with one pair of jingles: open (a bending boom), slap (dry), jingle (a shake)."""
    n = samples(0.7)
    t = tt(n)
    jingle = sum(np.sin(2 * np.pi * f0 * t + f0) for f0 in (3900, 5230, 6610)) * hp(noise(n), 4000) * np.exp(-t / 0.07)
    if stroke == "open":
        fr = 170 + 120 * np.exp(-t / 0.03) + 40 * (1 - np.exp(-t / 0.2))
        y = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.2) + jingle * 0.25
    elif stroke == "slap":
        y = bp(noise(n), 600, 3000, 2) * np.exp(-t / 0.015) * 1.2 + jingle * 0.3
    else:
        y = jingle * 0.7
    return y * 0.42


@instrument("ravanhatta")
def ravanhatta(f: float, dur: float, glide_from: float | None = None, g: float = 1.0) -> np.ndarray:
    """Rajasthani bowed fiddle: a coarse horsehair bow on a coconut-shell body, raspy and
    nasal, with a wide slow vibrato and sympathetic strings that ring after."""
    n = samples(dur)
    t = tt(n)
    fc = np.full(n, f)
    if glide_from:
        k = min(n, samples(0.18))
        fc[:k] = np.geomspace(glide_from, f, k)
    fc = fc * (1 + 0.009 * np.clip((t - 0.2) / 0.4, 0, 1) * np.sin(2 * np.pi * 4.6 * t))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    saw = sum(((-1) ** (h + 1)) / h * np.sin(h * ph) for h in range(1, 18) if f * h < 9000)
    bow = bp(noise(n), 1500, 5000, 1) * (0.15 + 0.1 * np.sin(2 * np.pi * 11 * t))
    body = bp(saw, 500, 1100, 1) * 1.4 + bp(saw, 1800, 3200, 1) * 0.9 + lp(saw, 400, 1) * 0.3
    y = (body + bow) * env_adsr(n, 0.09, 0.1, 0.85, min(0.4, dur * 0.4))
    ring = np.zeros(n + samples(1.2))
    for r in (1.0, 1.5, 2.0):
        x = _ks(f * r, (n + samples(1.2)) / SR, bright=0.3, damp=0.999)
        ring += x * 0.06
    out = np.zeros(len(ring))
    out[:n] = y
    return (out + ring * np.clip(np.arange(len(ring)) / max(1, n), 0, 1)) * 0.25 * g


@instrument("dholak")
def dholak(stroke: str = "dha") -> np.ndarray:
    """Two-headed folk barrel drum: a boomy bass head pressed for a bend (ge), a tight treble
    head (na, ta), both (dha)."""
    n = samples(0.8)
    t = tt(n)
    bass = np.zeros(n)
    treb = np.zeros(n)
    if stroke in ("dha", "ge"):
        fr = 96 + 44 * np.exp(-t / 0.04) + (30 * (1 - np.exp(-t / 0.15)) if stroke == "ge" else 0)
        bass = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.26)
    if stroke in ("dha", "na", "ta"):
        f0 = 560 if stroke != "ta" else 720
        treb = np.sin(2 * np.pi * f0 * t) * np.exp(-t / (0.12 if stroke != "ta" else 0.04)) + 0.4 * np.sin(2 * np.pi * f0 * 1.73 * t) * np.exp(-t / 0.05)
        treb += hp(noise(n), 2800) * np.exp(-t / 0.006) * 0.5
    return np.tanh((bass + 0.6 * treb) * 1.2) * 0.5


@instrument("manjira")
def manjira(open_: bool = True) -> np.ndarray:
    """Pair of thick brass hand cymbals: a sweet high ring (open) or a choked chik (closed)."""
    n = samples(1.6 if open_ else 0.2)
    t = tt(n)
    dec = 0.6 if open_ else 0.025
    y = sum(a * np.sin(2 * np.pi * 3520 * r * t + 2 * r) * np.exp(-t / (dec / r**0.4)) for r, a in ((1.0, 1), (1.33, 0.6), (1.79, 0.45), (2.4, 0.3)))
    y += hp(noise(n), 6000, 2) * np.exp(-t / (dec * 0.3)) * 0.4
    return y * 0.1


@instrument("ghungroo")
def ghungroo(dur: float = 0.4, density: float = 1.0) -> np.ndarray:
    """Ankle bells shaken by a dancer's step: a cluster of tiny bright bells, each a short ring."""
    n = samples(dur + 0.3)
    out = np.zeros(n)
    count = max(3, int(22 * density * dur / 0.4))
    r = rng()
    for _ in range(count):
        s = samples(r.uniform(0, dur) * r.uniform(0.3, 1.0))
        m = samples(0.18)
        t = tt(m)
        f0 = r.uniform(4200, 7800)
        b = (np.sin(2 * np.pi * f0 * t) + 0.4 * np.sin(2 * np.pi * f0 * 1.51 * t)) * np.exp(-t / r.uniform(0.02, 0.06))
        out[s : s + m] += b[: n - s] * r.uniform(0.4, 1.0)
    return hp(out, 3000, 1) * 0.08
