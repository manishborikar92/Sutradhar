"""Synthesized sound effects and ambience beds. Every function returns numpy audio at SR.

Spot effects: whoosh, riser, reverse_swell, impact, thunder, splash_hit, sparkle,
chirp, fire_whoosh, metal_shing, gong, heartbeat, footstep, rumble.
Beds (full-length, shaped with Score.ambience): wind, rain, roar, babble, fire, river_flow.
"""

from __future__ import annotations

import numpy as np

from .dsp import SR, bp, env_adsr, hp, lp, noise, pan, rng, samples, tt, tv_bp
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


def riser(dur, f0=200, f1=2400) -> np.ndarray:
    """Tension riser: gliding tone + noise with accelerating tremolo. Ends at its peak."""
    n = samples(dur)
    t = tt(n)
    k = t / dur
    fc = f0 * (f1 / f0) ** (k**1.6)
    ph = 2 * np.pi * np.cumsum(fc) / SR
    tone = (np.sin(ph) + 0.4 * np.sin(ph * 1.5 + 0.3) + 0.3 * np.sin(ph * 2.01)) * 0.25
    nz = tv_bp(noise(n, 2), fc * 2.2, q=2.5)
    rate = 3 + 22 * k**2
    trem = 0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(rate) / SR)
    return (pan(tone, 0) + nz * 0.8) * ((k**2.2) * trem)[:, None]


def reverse_swell(dur=1.4) -> np.ndarray:
    """Reversed-cymbal style swell that sucks into a hit placed at its end."""
    n = samples(dur)
    y = hp(noise(n, 2), 2500) * 0.4 + lp(noise(n, 2), 600) * 0.6
    return y * ((tt(n) / dur) ** 3)[:, None] * 0.7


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


def splash_hit(g=1.0) -> np.ndarray:
    """Water slamming into ground or rock."""
    n = samples(3)
    t = tt(n)
    y = lp(noise(n, 2), 2500) * np.exp(-t / 0.5)[:, None] + lp(noise(n, 2), 200, 3) * 4 * np.exp(-t / 0.7)[:, None]
    y += pan(np.sin(2 * np.pi * (60 + 60 * np.exp(-t / 0.06)) * t) * np.exp(-t / 0.6), 0)
    return np.tanh(y) * 0.8 * g


def sparkle(count=14, dur=1.6, base=1800) -> np.ndarray:
    """Scatter of tiny bells: magic, blessings, light appearing."""
    n = samples(dur + 1.5)
    y = np.zeros((n, 2))
    for _ in range(count):
        t0 = rng().uniform(0, dur)
        f = base * 2 ** (rng().integers(0, 14) / 7)
        b = bell(f, 1.2, 0.6) * 0.5
        s = samples(t0)
        y[s : s + len(b)] += pan(b, rng().uniform(-0.8, 0.8))[: n - s]
    return y


def chirp(f=3800) -> np.ndarray:
    """One small bird chirp (falling sweep)."""
    n = samples(0.09)
    t = tt(n)
    fr = f + 1600 * np.exp(-t / 0.03) + rng().uniform(-300, 300)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.sin(np.pi * t / 0.09) ** 2 * 0.05


def fire_whoosh(dur=1.6) -> np.ndarray:
    """Flame bursting up: low roar with crackle."""
    n = samples(dur)
    t = tt(n)
    e = env_adsr(n, 0.12, 0.3, 0.6, dur * 0.5)
    y = lp(noise(n, 2), 700, 2) * 3 + bp(noise(n, 2), 1500, 5000) * 0.4
    crack = (rng().random((n, 2)) > 0.9985) * rng().uniform(-1, 1, (n, 2))
    return np.tanh((y + hp(crack, 2000) * 3) * e[:, None]) * 0.6


def metal_shing(f=1800, dur=2.0) -> np.ndarray:
    """Blade drawn / metal ring: inharmonic partials with a scrape."""
    n = samples(dur)
    t = tt(n)
    y = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 2.0), (1.51, 0.7, 2.6), (2.33, 0.5, 3.4), (3.7, 0.3, 4.5)])
    scrape = bp(noise(n), 3000, 9000) * np.exp(-t / 0.25) * 0.5
    return pan((y * 0.25 + scrape) * np.minimum(1, t / 0.004), 0.1)


def gong(f=72, dur=6.0) -> np.ndarray:
    """Large temple gong with a slow shimmering bloom."""
    n = samples(dur)
    t = tt(n)
    y = np.zeros(n)
    for r, a in [(1, 1), (1.47, 0.6), (2.09, 0.5), (2.56, 0.45), (3.42, 0.3), (4.4, 0.2), (5.9, 0.12)]:
        y += a * np.sin(2 * np.pi * f * r * t * (1 + 0.002 * np.sin(2 * np.pi * 0.6 * t))) * np.exp(-t / (dur * 0.35)) * (1 - np.exp(-t / (0.05 * r)))
    y += lp(noise(n), 400) * np.exp(-t / 0.04) * 0.6
    return pan(np.tanh(y * 0.5) * 0.7, 0)


def heartbeat(bpm=62, beats=4) -> np.ndarray:
    """Lub-dub heartbeat for suspense."""
    per = 60 / bpm
    out = np.zeros(samples(per * beats + 1))
    for b in range(beats):
        for off, f, g in [(0.0, 55, 1.0), (0.22, 48, 0.7)]:
            n = samples(0.35)
            t = tt(n)
            x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.08) * g
            s = samples(b * per + off)
            out[s : s + n] += x
    return np.tanh(out * 1.5) * 0.7


def footstep(g=1.0) -> np.ndarray:
    n = samples(0.3)
    t = tt(n)
    return (lp(noise(n), 500) * np.exp(-t / 0.03) + bp(noise(n), 1500, 4000) * np.exp(-t / 0.015) * 0.3) * 0.6 * g


def rumble(dur=4.0) -> np.ndarray:
    """Earth rumble / magma groan under a scene."""
    n = samples(dur)
    e = env_adsr(n, dur * 0.3, 0.2, 0.8, dur * 0.4)
    return lp(noise(n, 2), 90, 3) * 9 * e[:, None]


# ---------------------------------------------------------------- ambience beds (full length)
def wind_bed(n: int, ts: np.ndarray) -> np.ndarray:
    gust = 0.55 + 0.45 * np.sin(ts * 1.1) * np.sin(ts * 0.37 + 1.0)
    return tv_bp(noise(n, 2), 300 + 500 * gust, q=1.2, block=1024) * 1.6 * gust[:, None]


def rain_bed(n: int, ts: np.ndarray) -> np.ndarray:
    return hp(noise(n, 2), 3500) * 0.25 + bp(noise(n, 2), 900, 3000) * 0.2


def roar_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """Heavy water / torrent / crowd roar."""
    return lp(noise(n, 2), 500, 2) * 2.4 + lp(noise(n, 2), 120, 2) * 5


def babble_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """Brook / stream babble."""
    return bp(noise(n, 2), 1500, 6000) * (0.6 + 0.4 * np.abs(np.sin(ts * 7.3) * np.sin(ts * 3.1 + 0.4)))[:, None]


def fire_bed(n: int, ts: np.ndarray) -> np.ndarray:
    crack = (rng().random((n, 2)) > 0.9993) * rng().uniform(-1, 1, (n, 2))
    return lp(noise(n, 2), 400) * 1.2 + hp(lp(crack, 6000), 1200) * 4


def drone_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """Dark low cosmic drone (space, the void, ancient halls)."""
    return lp(noise(n, 2), 70, 2) * 6 + pan(np.sin(2 * np.pi * 36.7 * ts) * 0.15, 0)


BEDS = {"wind": wind_bed, "rain": rain_bed, "roar": roar_bed, "babble": babble_bed, "fire": fire_bed, "drone": drone_bed}


# ---------------------------------------------------------------- shadow-theatre foley (Studio v2)
def plank_stamp(g: float = 1.0) -> np.ndarray:
    """The puppeteer's foot on the wooden stage plank: a dull boom with a woody knock."""
    n = samples(0.6)
    t = tt(n)
    boom = np.sin(2 * np.pi * np.cumsum(60 + 70 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.12)
    knock = bp(noise(n), 300, 1400, 2) * np.exp(-t / 0.025)
    return (boom * 0.9 + knock * 0.6) * g * 0.7


def leather_clack(g: float = 1.0) -> np.ndarray:
    """A hide pressed onto the cloth: a dry rattle of stiff leather and bamboo rod."""
    n = samples(0.25)
    t = tt(n)
    y = np.zeros(n)
    for k, d in enumerate((0.0, 0.018, 0.041)):
        s = samples(d)
        m = n - s
        y[s:] += bp(noise(m), 1200 + 600 * k, 4800, 2) * np.exp(-tt(m) / 0.012) * (1 - 0.25 * k)
    return y * g * 0.8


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


def lamp_flutter(dur: float = 1.2, g: float = 1.0) -> np.ndarray:
    """An oil-lamp flame guttering: a soft fluttering whoosh."""
    n = samples(dur)
    t = tt(n)
    flick = 0.6 + 0.4 * np.sin(2 * np.pi * 13 * t) * np.sin(2 * np.pi * 3.1 * t)
    return lp(noise(n), 700, 2) * np.sin(np.pi * t / dur) * flick * g * 0.9


FOLEY = {
    "stamp": lambda g: plank_stamp(g),
    "clack": lambda g: leather_clack(g),
    "press": lambda g: leather_clack(g * 0.8),
    "chop": lambda g: axe_chop(g),
    "step": lambda g: soft_step(g),
    "rope": lambda g: rope_swish(0.7, g),
    "lamp": lambda g: lamp_flutter(1.2, g),
    "soul": lambda g: sparkle(10, 1.2, 2400) * g,
    "impact": lambda g: impact(g),
    "whoosh": lambda g: whoosh(0.8, 300, 3500, 0.6) * g,
}
