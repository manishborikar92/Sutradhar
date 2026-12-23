"""Synthesized sound effects and ambience beds. Every function returns numpy audio at SR.

Spot effects: whoosh, riser, reverse_swell, impact, thunder, splash_hit, sparkle,
chirp, fire_whoosh, metal_shing, gong, heartbeat, footstep, rumble.
Beds (full-length): wind, rain, roar, babble, fire, river_flow, sea.
The sea's creatures: wave_crash, serpent_hiss, rock_rumble, demon_growl.
"""

from __future__ import annotations

from functools import wraps
from inspect import isfunction

import numpy as np

from .dsp import SR, bp, env_adsr, env_ar, hp, lp, noise, pan, rng, samples, tt, tv_bp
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
        b = bell.raw(f, 1.2, 0.6) * 0.5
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


def channel_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """Water running fast through a breach in a field's bank: a throaty gurgle over a hiss."""
    gurgle = tv_bp(noise(n, 2), 280 + 160 * np.abs(np.sin(ts * 5.3) * np.sin(ts * 2.2 + 1)), q=3, block=512)
    return gurgle * 2.2 + bp(noise(n, 2), 1200, 5000) * 0.35 + lp(noise(n, 2), 150, 2) * 1.5


def frogs_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """Frogs in wet paddies after rain: croaks in loose choruses, left and right."""
    out = np.zeros((n, 2))
    r = rng()
    t = 0.0
    while t < n / SR:
        f0, rate, m = r.uniform(380, 900), r.uniform(18, 34), samples(r.uniform(0.12, 0.3))
        x = tt(m)
        croak = np.sign(np.sin(2 * np.pi * rate * x)) * 0.5 + 0.5
        call = bp(np.sin(2 * np.pi * f0 * x) * croak, f0 * 0.7, f0 * 2.5, 1) * np.sin(np.pi * x / x[-1])
        s, side = samples(t), r.uniform(-0.9, 0.9)
        k = min(m, n - s)
        out[s : s + k, 0] += call[:k] * (1 - side) * 0.5
        out[s : s + k, 1] += call[:k] * (1 + side) * 0.5
        t += r.exponential(0.22)
    return out * 0.6


def crickets_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """Night insects: a high pulsing trill."""
    trill = np.sin(2 * np.pi * 4300 * ts) * (np.sin(2 * np.pi * 28 * ts) > 0.2) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * ts))
    return pan(trill * 0.08, 0.3) + pan(np.roll(trill, samples(0.13)) * 0.06, -0.4)


BEDS = {
    "wind": wind_bed,
    "rain": rain_bed,
    "roar": roar_bed,
    "babble": babble_bed,
    "fire": fire_bed,
    "drone": drone_bed,
    "channel": channel_bed,
    "frogs": frogs_bed,
    "crickets": crickets_bed,
}


# ---------------------------------------------------------------- shadow-theatre foley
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


# ---------------------------------------------------------------- water, paper, wings, wood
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


def squelch(g: float = 1.0) -> np.ndarray:
    """Wet mud pressed by hand or body: a sucking low squish."""
    n = samples(0.45)
    t = tt(n)
    fc = 200 + 900 * np.exp(-t / 0.08)
    return tv_bp(noise(n), fc, 4) * env_ar(n, 0.03, 0.3) * g * 2.0


def paper_flutter(dur: float = 0.6, g: float = 1.0) -> np.ndarray:
    """A sheet of stiff paper flapping: crisp crackle in bursts."""
    n = samples(dur)
    t = tt(n)
    flap = (0.5 + 0.5 * np.sin(2 * np.pi * 17 * t)) ** 3
    return bp(noise(n), 1800, 9000, 2) * flap * np.sin(np.pi * t / dur) * g * 0.5


def paper_snap(g: float = 1.0) -> np.ndarray:
    """A paper layer slapped flat onto another: a dry crack with a little body."""
    n = samples(0.3)
    t = tt(n)
    return (bp(noise(n), 1500, 8000, 2) * np.exp(-t / 0.006) * 1.3 + bp(noise(n), 200, 900, 2) * np.exp(-t / 0.04)) * g * 0.4


def wing_flap(g: float = 1.0, beats: int = 3, rate: float = 7.0) -> np.ndarray:
    """A bird's wingbeats: soft thumping whooshes, the last one easing away in the air."""
    peak = (beats - 0.5) / rate  # the last beat at its loudest
    n = samples(peak + 0.5)
    t = tt(n)
    # between beats the air never falls fully still, so no beat stops dead
    env = np.where(t < peak, 0.2 + 0.8 * (0.5 - 0.5 * np.cos(2 * np.pi * rate * t)) ** 1.5, np.exp(-(t - peak) / 0.05))
    env *= np.clip(t / 0.03, 0, 1)  # and it starts soft
    return lp(noise(n), 1400, 2) * env * g * 1.2


def hawk_cry(g: float = 1.0) -> np.ndarray:
    """A hawk's scream: a harsh falling whistle with rasp."""
    n = samples(1.0)
    t = tt(n)
    f = 2600 - 900 * t + 200 * np.sin(2 * np.pi * 9 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
    rasp = bp(noise(n), 2000, 5000, 1) * 0.4
    return (tone * 0.5 + rasp) * env_ar(n, 0.04, 0.7) * g * 0.4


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


def wood_creak(g: float = 1.0, dur: float = 0.8) -> np.ndarray:
    """A wooden beam taking weight: a slow grinding squeak, the stick-slip of wood on wood as
    friction noise pulsing at a rate that climbs, swelling in and dying away."""
    n = samples(dur + 0.6)
    t = tt(n)
    rate = 40 + 90 * np.minimum(t, dur) / dur
    saw = (np.cumsum(rate) / SR) % 1.0
    grind = noise(n) * (0.3 + saw**2)
    # swells in, then rings down to silence instead of stopping
    env = np.sin(np.pi * np.minimum(t, dur * 0.5) / dur) * np.exp(-np.maximum(0.0, t - dur * 0.5) / (dur * 0.18))
    return bp(lp(grind * env, 4000), 400, 1600, 3) * g * 2.2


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


def cloth_unroll(dur: float = 1.0, g: float = 1.0) -> np.ndarray:
    """A long painted cloth unrolled on a pole: a soft rushing slide with a wooden knock at the end."""
    n = samples(dur)
    t = tt(n)
    slide = bp(noise(n), 600, 4000, 1) * np.sin(np.pi * np.clip(t / dur, 0, 1)) * 0.7
    knock = np.zeros(n)
    k = samples(dur * 0.92)
    m = n - k
    knock[k:] = bp(noise(m), 300, 1600, 2) * np.exp(-tt(m) / 0.02)
    return (slide + knock) * g * 0.8


# ---------------------------------------------------------------- the sea and its creatures
def wave_crash(g: float = 1.0) -> np.ndarray:
    """A sea wave rising and breaking: a swelling low roar, the crash, then the hiss of foam."""
    n = samples(2.4)
    t = tt(n)
    swell = lp(noise(n, 2), 380, 2) * (np.clip(t / 0.5, 0, 1) ** 2 * np.exp(-np.clip(t - 0.5, 0, None) / 0.5))[:, None] * 3.0
    crash = bp(noise(n, 2), 500, 3500, 2) * (np.exp(-np.clip(t - 0.45, 0, None) / 0.25) * (t > 0.45))[:, None] * 1.4
    foam = hp(noise(n, 2), 2500) * (np.exp(-np.clip(t - 0.6, 0, None) / 0.9) * (t > 0.5))[:, None] * 0.45
    return (swell + crash + foam) * g * 0.5


def serpent_hiss(g: float = 1.0, dur: float = 1.1) -> np.ndarray:
    """A great serpent's hiss: breathy high noise that swells and trails off, a little throaty."""
    n = samples(dur)
    t = tt(n)
    e = np.clip(t / 0.15, 0, 1) * np.exp(-np.clip(t - 0.3, 0, None) / (dur * 0.4))
    y = bp(noise(n, 2), 3500, 9000, 2) * 0.9 + bp(noise(n, 2), 900, 1800, 2) * 0.25
    return y * e[:, None] * g * 0.7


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


def demon_growl(g: float = 1.0, dur: float = 1.3) -> np.ndarray:
    """A demoness's growl from deep in the throat: a low buzzing tone through a rough formant."""
    n = samples(dur)
    t = tt(n)
    f = 70 + 25 * np.sin(2 * np.pi * 3.5 * t) + 15 * t
    ph = 2 * np.pi * np.cumsum(f) / SR
    buzz = sum(np.sin(h * ph) / h for h in range(1, 18)) * (1 + 0.5 * np.sin(2 * np.pi * 29 * t))
    y = bp(buzz, 180, 900, 2) * 1.2 + bp(noise(n), 300, 1500) * 0.15
    return pan(y * env_adsr(n, 0.12, 0.2, 0.8, dur * 0.4) * g * 0.6, 0)


def sea_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """The open sea: a low wash that swells and falls with the waves, foam hissing on each crest."""
    swell = 0.55 + 0.45 * np.sin(ts * 0.9) * np.sin(ts * 0.31 + 0.7)
    wash = lp(noise(n, 2), 420, 2) * 2.2 * swell[:, None]
    foam = hp(noise(n, 2), 3000) * 0.25 * (swell**3)[:, None]
    return wash + foam


BEDS["sea"] = sea_bed


def contact(g, body=155, length=0.64, hardness=0.35):
    """Earth contact with separate sole, grain and weight components."""
    t = tt(samples(length))
    f = body * rng().uniform(0.93, 1.07)
    touch = bp(noise(len(t)), 950, 3700) * np.exp(-t / 0.018)
    sole = lp(noise(len(t)), 720) * np.exp(-t / 0.052)
    weight = np.sin(2 * np.pi * f * (t + 0.008 * (1 - np.exp(-t / 0.01)))) * np.exp(-t / 0.045)
    return g * (hardness * touch + sole + 0.53 * weight) * np.minimum(t / 0.0015, 1) * rng().uniform(0.87, 1)


def hoof(g):
    y = contact(g, 290, 0.64, 0.65)
    d = samples(rng().uniform(0.023, 0.04))
    y[d:] += contact(g * 0.54, 395, 0.64, 0.45)[:-d]
    return y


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


def hearth(n, ts):
    """Correlated flame body, with sparse individually damped embers."""
    air = bp(noise(n), 100, 540) * (0.58 + 0.17 * np.sin(1.37 * ts) + 0.08 * np.sin(3.21 * ts))
    x = np.stack([air, air], axis=1) + 0.12 * bp(noise(n, 2), 280, 1600)
    i = 0
    while i < n:
        i += samples(rng().uniform(0.075, 0.63))
        k = min(n - i, samples(0.055))
        if k <= 0:
            break
        t = tt(k)
        crack = bp(noise(k), 700, 3800) * np.exp(-t / 0.007) * np.minimum(1, t / 0.001)
        x[i : i + k] += pan(crack * rng().uniform(0.16, 0.55), rng().uniform(-0.45, 0.45))
    return x


def breeze(n, ts):
    air = bp(noise(n), 160, 920)
    wide = bp(noise(n, 2), 280, 1550)
    return (air[:, None] + 0.4 * wide) * (0.75 + 0.15 * np.sin(1.08 * ts) + 0.09 * np.sin(0.33 * ts))[:, None]


BEDS.update(hearth=hearth, breeze=breeze)
FOLEY = {
    "bare": lambda g: contact(g),
    "heavy": lambda g: contact(g, 104, 0.64, 0.46),
    "hoof": hoof,
    "wood": wood,
    "chime": chime,
    "cloth": lambda g: rope_swish(0.42, g * 0.55),
    "splash": lambda g: splash(g),
    "squelch": lambda g: squelch(g),
    "paper": lambda g: paper_flutter(0.5, g),
    "snap": lambda g: paper_snap(g),
    "wing": lambda g: wing_flap(g),
    "screech": lambda g: hawk_cry(g),
    "coo": lambda g: dove_coo(g),
    "creak": lambda g: wood_creak(g),
    "clink": lambda g: chain_clink(g),
    "vajra": lambda g: vajra_crack(g),
    "thud": lambda g: thud(g),
    "unroll": lambda g: cloth_unroll(1.0, g),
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
    "wave": lambda g: wave_crash(g),
    "hiss": lambda g: serpent_hiss(g),
    "rumble": lambda g: rock_rumble(g),
    "growl": lambda g: demon_growl(g),
}


# ---------------------------------------------------------------- a forest lake
def lake_bed(n: int, ts: np.ndarray) -> np.ndarray:
    """Still water at a forest lake's edge: a soft low lap against the bank that comes and goes,
    small trickles at the reeds, now and then a far bird across the water."""
    swell = 0.5 + 0.3 * np.sin(ts * 0.47 + 0.4) + 0.2 * np.sin(ts * 1.13)
    lap = tv_bp(noise(n), 240 + 120 * np.abs(np.sin(ts * 0.9)), q=2.2, block=512)
    out = pan(lap * swell * 1.6, -0.2) + pan(np.roll(lap, samples(0.4)) * swell * 1.2, 0.3)
    r = rng()
    t = r.uniform(0.2, 1.0)
    while t < n / SR:
        m = samples(r.uniform(0.04, 0.09))
        x = tt(m)
        f = r.uniform(700, 1500)
        drop = np.sin(2 * np.pi * f * (1 + 1.6 * x / x[-1]) * x) * np.exp(-x / 0.02) * r.uniform(0.05, 0.14)
        s = samples(t)
        k = min(m, n - s)
        out[s : s + k] += pan(drop[:k], r.uniform(-0.7, 0.7))
        t += r.exponential(0.9)
    return out + hp(noise(n, 2), 2500) * 0.02


BEDS["lake"] = lake_bed


def crane_call(g: float = 1.0, notes: int = 2) -> np.ndarray:
    """A sarus crane's bugle: loud, rolling trumpet notes, each a buzzing reedy tone with a
    rough flutter, rising a little and breaking at its end."""
    dur = 0.42 * notes + 0.5
    n = samples(dur)
    out = np.zeros(n)
    for k in range(notes):
        m = samples(0.62)
        x = tt(m)
        f = 640 + 140 * np.clip(x / 0.38, 0, 1) + 30 * np.sin(2 * np.pi * 11 * x)
        ph = 2 * np.pi * np.cumsum(f) / SR
        flutter = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 34 * x))
        tone = (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.35 * np.sin(3 * ph) + 0.2 * np.sin(5 * ph)) * flutter
        # a quick swell, the call held, then a fall away over the last quarter second
        env = np.clip(x / 0.04, 0, 1) * np.exp(-np.clip(x - 0.3, 0, None) / 0.06)
        y = bp(tone, 500, 3600, 1) * env
        s = samples(k * 0.42)
        out[s : s + m] += y[: n - s] * (1 - 0.12 * k)
    return out * g * 0.45


def bow_shot(g: float = 1.0) -> np.ndarray:
    """A longbow loosed: the low thrum of the string, then the arrow's hiss rising away."""
    n = samples(0.9)
    t = tt(n)
    thrum = np.sin(2 * np.pi * np.cumsum(110 + 40 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.11)
    snap = bp(noise(n), 900, 4000, 2) * np.exp(-t / 0.008)
    hiss = bp(noise(n), 2500, 7000, 2) * np.clip(t / 0.15, 0, 1) * np.exp(-np.clip(t - 0.15, 0, None) / 0.2) * 0.35
    return (thrum * 0.9 + snap * 0.6 + hiss) * g * 0.7


def body_fall(g: float = 1.0) -> np.ndarray:
    """A body dropping to the ground: cloth brushing, then a soft heavy settle on earth."""
    n = samples(0.8)
    t = tt(n)
    brush = bp(noise(n), 500, 3500, 2) * np.exp(-np.abs(t - 0.06) / 0.04) * 0.3
    settle = contact(1.0, 92, 0.8, 0.2)[:n] * (t >= 0)
    knock = lp(noise(n), 300, 2) * np.exp(-np.clip(t - 0.08, 0, None) / 0.07) * (t > 0.08) * 0.6
    return (brush + settle + knock) * g * 0.8


FOLEY.update(
    {
        "crane": lambda g: crane_call(g),
        "bow": lambda g: bow_shot(g),
        "scoop": lambda g: splash(g, 0.35),
        "fall": lambda g: body_fall(g),
    }
)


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
    if getattr(_fn, "__module__", "") == __name__ and isfunction(_fn) and not _name.startswith("_") and _fn not in BEDS.values():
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
