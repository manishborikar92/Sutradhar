"""Synthesized sound effects: the ones the channel keeps (config.yaml `sound.keep`), by the names in FOLEY.

Every function returns numpy audio at SR. The background and its places are in bed.py.
"""

from __future__ import annotations

from functools import wraps
from inspect import isfunction

import numpy as np

from .dsp import SR, bp, hp, lp, noise, pan, rng, samples, tt, tv_bp
from .instruments import bell


def whoosh(dur=1.2, f0=300, f1=4000, peak=0.6) -> np.ndarray:
    """Air rushing past: band-passed noise sweeping up then down, peaking at `peak`."""
    n = samples(dur)
    t = tt(n)
    fc = np.where(t < dur * peak, f0 * (f1 / f0) ** (t / (dur * peak)), f1 * (f0 / f1) ** ((t - dur * peak) / (dur * (1 - peak))))
    y = tv_bp(noise(n, 2), fc, q=1.4)
    e = np.where(t < dur * peak, (t / (dur * peak)) ** 2, np.exp(-(t - dur * peak) / (dur * 0.18)))
    return y * e[:, None] * 0.9


def thunder(dur=5.0, crack=1.0, dist=0.0) -> np.ndarray:
    """Rolling thunder; crack > 0 adds the close lightning snap, dist 0..1 pushes it away."""
    n = samples(dur)
    t = tt(n)
    rumble = lp(noise(n, 2), 160 - 80 * dist, 3) * 8
    e = np.zeros(n)
    for _ in range(7):
        c = rng().uniform(0.05, 0.7) * dur
        w = rng().uniform(0.25, 0.9)
        e += rng().uniform(0.4, 1.0) * np.exp(-(((t - c) / w) ** 2))
    e = e / e.max() * np.exp(-t / (dur * 0.5))
    y = rumble * e[:, None]
    if crack > 0:
        cn = samples(0.35)
        cr = hp(noise(cn, 2), 1200) * np.exp(-tt(cn) / 0.06)[:, None]
        imp = (rng().random((cn, 2)) > 0.995) * rng().uniform(-1, 1, (cn, 2)) * np.exp(-tt(cn) / 0.12)[:, None]
        y[:cn] += (cr * 0.6 + lp(imp, 3000) * 4) * crack
    return np.tanh(y * 0.9)


def impact(g=1.0) -> np.ndarray:
    """Cinematic impact: sub drop, body thump, crack and a long tail."""
    n = samples(5)
    t = tt(n)
    f = 38 + 90 * np.exp(-t / 0.08)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 1.1)
    body = lp(noise(n), 300, 3) * np.exp(-t / 0.25) * 2.5
    crack = hp(noise(n), 1500) * np.exp(-t / 0.05) * 0.8
    tail = lp(noise(n), 1200) * np.exp(-t / 1.6) * 0.35
    y = np.tanh((sub * 1.6 + body) * 1.5) + crack + tail
    return pan(y, 0) * 0.9 * g


def sparkle(count=14, dur=1.6, base=1800) -> np.ndarray:
    """Scatter of tiny bells: magic, blessings, light appearing."""
    n = samples(dur + 1.5)
    y = np.zeros((n, 2))
    for _ in range(count):
        t0 = rng().uniform(0, dur)
        f = base * 2 ** (rng().integers(0, 14) / 7)
        b = bell.raw(f, 1.2, 0.6) * 0.5
        s = samples(t0)
        y[s : s + len(b)] += pan(b, rng().uniform(-0.8, 0.8))[: n - s]
    return y


def plank_stamp(g: float = 1.0) -> np.ndarray:
    """The puppeteer's foot on the wooden stage plank: a dull boom with a woody knock."""
    n = samples(0.6)
    t = tt(n)
    boom = np.sin(2 * np.pi * np.cumsum(60 + 70 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.12)
    knock = bp(noise(n), 300, 1400, 2) * np.exp(-t / 0.025)
    return (boom * 0.9 + knock * 0.6) * g * 0.7


def axe_chop(g: float = 1.0) -> np.ndarray:
    """An axe biting wood: a hard transient and a short hollow tone."""
    n = samples(0.5)
    t = tt(n)
    hit = bp(noise(n), 800, 5000, 2) * np.exp(-t / 0.01)
    body = np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.07) + 0.5 * np.sin(2 * np.pi * 410 * t) * np.exp(-t / 0.04)
    return (hit * 0.9 + body * 0.6) * g * 0.7


def soft_step(g: float = 1.0) -> np.ndarray:
    """A bare foot on earth."""
    n = samples(0.22)
    t = tt(n)
    return lp(noise(n), 900, 2) * np.exp(-t / 0.03) * g * 0.8


def rope_swish(dur: float = 0.7, g: float = 1.0) -> np.ndarray:
    """A noose rope whipping through the air (loudest at 60 %)."""
    n = samples(dur)
    t = tt(n)
    env = np.exp(-((t / dur - 0.6) ** 2) / 0.02)
    fc = 500 + 2500 * env
    return tv_bp(noise(n), fc, 3.0) * env * g * 1.4


def splash(g: float = 1.0, size: float = 1.0) -> np.ndarray:
    """A body or a clod dropping into shallow water: a slap, then droplets."""
    n = samples(0.9)
    t = tt(n)
    slap = bp(noise(n), 300, 2500 / size, 2) * np.exp(-t / (0.02 * size)) * 1.4
    body = lp(noise(n), 500, 2) * np.exp(-t / (0.12 * size))
    r = rng()
    drops = np.zeros(n)
    for _ in range(int(14 * size)):
        s, f = samples(r.uniform(0.05, 0.6)), r.uniform(900, 2600)
        m = samples(0.05)
        drops[s : s + m] += np.sin(2 * np.pi * f * (1 + 2 * tt(m)) * tt(m))[: n - s] * np.exp(-tt(m) / 0.012)[: n - s] * r.uniform(0.2, 0.6)
    return (slap + body * 0.8 + drops * 0.3) * g * 0.6


def wing_flap(g: float = 1.0, beats: int = 3, rate: float = 7.0) -> np.ndarray:
    """A bird's wingbeats: soft thumping whooshes, the last one easing away in the air."""
    peak = (beats - 0.5) / rate  # the last beat at its loudest
    n = samples(peak + 0.5)
    t = tt(n)
    # between beats the air never falls fully still, so no beat stops dead
    env = np.where(t < peak, 0.2 + 0.8 * (0.5 - 0.5 * np.cos(2 * np.pi * rate * t)) ** 1.5, np.exp(-(t - peak) / 0.05))
    env *= np.clip(t / 0.03, 0, 1)  # and it starts soft
    return lp(noise(n), 1400, 2) * env * g * 1.2


def dove_coo(g: float = 1.0) -> np.ndarray:
    """A dove's soft three-part coo."""
    n = samples(1.3)
    out = np.zeros(n)
    for k, (s0, d, f) in enumerate(((0.0, 0.32, 520), (0.42, 0.22, 470), (0.7, 0.5, 440))):
        m = samples(d)
        x = tt(m)
        y = np.sin(2 * np.pi * (f + 60 * np.sin(np.pi * x / d)) * x) * np.sin(np.pi * x / d) ** 1.5
        s = samples(s0)
        out[s : s + m] += lp(y, 1200, 2) * (1 - 0.15 * k)
    return out * g * 0.5


def chain_clink(g: float = 1.0) -> np.ndarray:
    """Brass chains of a balance swinging: a few small bright clinks."""
    n = samples(0.6)
    out = np.zeros(n)
    r = rng()
    for _ in range(4):
        s, f = samples(r.uniform(0, 0.25)), r.uniform(2800, 5200)
        m = samples(0.35)  # long enough for the clink to ring down to nothing
        x = tt(m)
        out[s : s + m] += (np.sin(2 * np.pi * f * x) * np.exp(-x / 0.04))[: n - s] * r.uniform(0.4, 1)
    return out * g * 0.3


def vajra_crack(g: float = 1.0) -> np.ndarray:
    """A thunderbolt striking close: a blinding crack and a short tearing roll."""
    return thunder(2.6, crack=1.4).mean(1) * g


def thud(g: float = 1.0) -> np.ndarray:
    """A small body landing on a rock: a dull low hit."""
    n = samples(0.5)
    t = tt(n)
    return (np.sin(2 * np.pi * np.cumsum(70 + 60 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.09) + lp(noise(n), 600) * np.exp(-t / 0.02)) * g * 0.8


def rock_rumble(g: float = 1.0, dur: float = 2.2) -> np.ndarray:
    """A mountain shifting or rising: deep grinding rumble with stones cracking in it."""
    n = samples(dur)
    t = tt(n)
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.7
    grind = lp(noise(n, 2), 140, 3) * 7 + bp(noise(n, 2), 200, 700, 2) * 0.8
    r = rng()
    cracks = np.zeros((n, 2))
    for _ in range(9):
        s0, m = samples(r.uniform(0.1, dur - 0.2)), samples(0.04)
        cracks[s0 : s0 + m] += bp(noise(m, 2), 800, 4000, 2) * np.exp(-tt(m) / 0.008)[:, None] * r.uniform(0.6, 1.4)
    return (grind * e[:, None] + cracks) * g * 0.45


def bow_shot(g: float = 1.0) -> np.ndarray:
    """A longbow loosed: the low thrum of the string, then the arrow's hiss rising away."""
    n = samples(0.9)
    t = tt(n)
    thrum = np.sin(2 * np.pi * np.cumsum(110 + 40 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.11)
    snap = bp(noise(n), 900, 4000, 2) * np.exp(-t / 0.008)
    hiss = bp(noise(n), 2500, 7000, 2) * np.clip(t / 0.15, 0, 1) * np.exp(-np.clip(t - 0.15, 0, None) / 0.2) * 0.35
    return (thrum * 0.9 + snap * 0.6 + hiss) * g * 0.7


def wood(g):
    t = tt(samples(2.4))
    knock = lp(noise(len(t)), 1150) * np.exp(-t / 0.028)
    return (
        g
        * (knock + sum(w * np.sin(2 * np.pi * f * t) * np.exp(-t / dec) for f, w, dec in [(106, 0.52, 0.46), (228, 0.27, 0.3), (419, 0.18, 0.14)]))
        * np.minimum(1, t / 0.002)
    )


def chime(g):
    t = tt(samples(2.45))
    f = rng().uniform(785, 865)
    return (
        g
        * sum(w * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, w, d in [(1, 0.36, 4), (1.47, 0.17, 6), (2.69, 0.1, 9), (3.8, 0.06, 13)])
        * np.minimum(t / 0.003, 1)
    )


# ---------------------------------------------------------------- the names an event gives them
FOLEY = {
    "bow": lambda g: bow_shot(g),
    "wood": wood,
    "chime": chime,
    "cloth": lambda g: rope_swish(0.42, g * 0.55),
    "splash": lambda g: splash(g),
    "wing": lambda g: wing_flap(g),
    "coo": lambda g: dove_coo(g),
    "clink": lambda g: chain_clink(g),
    "vajra": lambda g: vajra_crack(g),
    "thud": lambda g: thud(g),
    "stamp": lambda g: plank_stamp(g),
    "chop": lambda g: axe_chop(g),
    "step": lambda g: soft_step(g),
    "soul": lambda g: sparkle(10, 1.2, 2400) * g,
    "impact": lambda g: impact(g),
    "whoosh": lambda g: whoosh(0.8, 300, 3500, 0.6) * g,
    "rumble": lambda g: rock_rumble(g),
}


# ---------------------------------------------------------------- what was made
MADE: set[str] = set()  # effects a score made by hand since the last Score was made (Score resets it)
_deep = 0


def _remembered(fn):
    """Record a use of this effect, but not of the effects it is itself built from."""

    @wraps(fn)
    def made(*a, **k):
        global _deep
        if not _deep:
            MADE.add(fn.__name__)
        _deep += 1
        try:
            return fn(*a, **k)
        finally:
            _deep -= 1

    return made


for _name, _fn in list(globals().items()):
    if getattr(_fn, "__module__", "") == __name__ and isfunction(_fn) and not _name.startswith("_"):
        globals()[_name] = _remembered(_fn)


def effect(name: str, g: float = 1.0) -> np.ndarray:
    """An effect by the name an event gives it."""
    global _deep
    if name not in FOLEY:
        raise ValueError(f"no foley sound for event type {name!r} (known: {sorted(FOLEY)})")
    _deep += 1  # asked for by name: the score reports that name, not the function behind it
    try:
        return FOLEY[name](g)
    finally:
        _deep -= 1
