"""Synthesized sound effects and ambience beds. Every function returns numpy audio at SR.

Spot effects: whoosh, riser, reverse_swell, impact, thunder, splash_hit, sparkle,
chirp, fire_whoosh, metal_shing, gong, heartbeat, footstep, rumble.
Beds (full-length, shaped with Score.ambience): wind, rain, roar, babble, fire, river_flow.
Cartoon effects for wordless comedy (the sound tells the joke the words would have): boing,
slide_whistle, bonk, pop, zip, ratchet, gulp, ding, tiptoe, clank, pour, dig, snore, crash,
rustle.
"""

from __future__ import annotations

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
    """A bird's wingbeats: soft thumping whooshes."""
    n = samples(beats / rate + 0.2)
    t = tt(n)
    env = np.clip(np.sin(2 * np.pi * rate * t), 0, 1) ** 2 * (t < beats / rate)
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
    """A wooden beam taking weight: a slow grinding squeak."""
    n = samples(dur)
    t = tt(n)
    pulses = np.zeros(n)
    rate = 40 + 90 * t / dur
    ph = np.cumsum(rate) / SR
    pulses[np.diff(np.floor(ph), prepend=0) > 0] = 1
    return bp(lp(pulses, 4000), 400, 1600, 3) * np.sin(np.pi * t / dur) * g * 6


def chain_clink(g: float = 1.0) -> np.ndarray:
    """Brass chains of a balance swinging: a few small bright clinks."""
    n = samples(0.6)
    out = np.zeros(n)
    r = rng()
    for _ in range(4):
        s, f = samples(r.uniform(0, 0.25)), r.uniform(2800, 5200)
        m = samples(0.2)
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


# ---------------------------------------------------------------- cartoon comedy
def _sweep(f: np.ndarray) -> np.ndarray:
    """A sine following the frequency curve f (Hz per sample)."""
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def boing(g: float = 1.0, f: float = 180.0, dur: float = 0.7) -> np.ndarray:
    """A spring let go: a wobbling twang that rises then sags, for a bounce or a pratfall."""
    n = samples(dur)
    t = tt(n)
    wob = 1 + 0.35 * np.sin(2 * np.pi * (14 - 8 * t / dur) * t) * np.exp(-t / (dur * 0.6))
    fc = f * (1.0 + 0.9 * np.exp(-t / 0.05)) * wob
    y = _sweep(fc) + 0.4 * _sweep(fc * 2.01) + 0.15 * _sweep(fc * 3.02)
    return y * env_ar(n, 0.004, dur * 0.45) * g * 0.45


def slide_whistle(up: bool = True, dur: float = 0.6, g: float = 1.0) -> np.ndarray:
    """The slide whistle: up for a leap or a bright idea, down for a fall or a let-down."""
    n = samples(dur)
    t = tt(n)
    k = (t / dur) ** 0.8
    f0, f1 = (500, 1900) if up else (1900, 420)
    f = f0 + (f1 - f0) * k + 18 * np.sin(2 * np.pi * 6 * t)
    breath = bp(noise(n), 800, 4000, 1) * 0.05
    return (_sweep(f) * 0.9 + breath) * env_adsr(n, 0.04, 0.05, 0.85, 0.12) * g * 0.38


def bonk(g: float = 1.0, f: float = 620.0) -> np.ndarray:
    """A knock on the head: a hollow woodblock with a falling pitch."""
    n = samples(0.35)
    t = tt(n)
    fc = f * (1 + 0.5 * np.exp(-t / 0.01))
    body = (_sweep(fc) + 0.5 * _sweep(fc * 2.7)) * np.exp(-t / 0.06)
    hit = bp(noise(n), 1500, 6000, 2) * np.exp(-t / 0.004)
    return (body * 0.8 + hit * 0.5) * g * 0.7


def pop(g: float = 1.0) -> np.ndarray:
    """A cork pop: something appears, or an idea arrives."""
    n = samples(0.18)
    t = tt(n)
    f = 300 + 900 * (1 - np.exp(-t / 0.02))
    return (_sweep(f) * np.exp(-t / 0.03) + hp(noise(n), 2000) * np.exp(-t / 0.003) * 0.6) * g * 0.45


def zip_off(g: float = 1.0, dur: float = 0.35) -> np.ndarray:
    """A character zipping out of frame: a quick rising whoosh with a whistle in it."""
    n = samples(dur)
    t = tt(n)
    fc = 700 + 5000 * (t / dur) ** 2
    air = tv_bp(noise(n), fc, 4.0) * 1.6
    whistle = _sweep(600 + 2400 * (t / dur)) * 0.2
    return (air + whistle) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.6 * g * 0.7


def ratchet(g: float = 1.0, clicks: int = 8, rate: float = 18.0) -> np.ndarray:
    """A wind-up ratchet: tension, cranking, a well rope winding up."""
    n = samples(clicks / rate + 0.1)
    y = np.zeros(n)
    for k in range(clicks):
        s = samples(k / rate)
        m = min(samples(0.03), n - s)
        y[s : s + m] += bp(noise(m), 2500, 7000, 2) * np.exp(-tt(m) / 0.004) * (0.7 + 0.3 * (k % 2))
    return y * g * 0.8


def gulp(g: float = 1.0) -> np.ndarray:
    """A nervous gulp: a low throat bubble rising and closing."""
    n = samples(0.32)
    t = tt(n)
    f = 140 + 260 * (t / 0.32) ** 1.5
    return lp(_sweep(f) + 0.3 * noise(n), 700, 2) * np.sin(np.pi * t / 0.32) ** 2 * g * 0.6


def ding(g: float = 1.0, f: float = 1568.0) -> np.ndarray:
    """A bright little bell: the idea arrives."""
    return bell.raw(f, 1.6, 1.2) * g * 0.55  # an effect, not the band: unrecorded


def tiptoe(g: float = 1.0, f: float = 392.0) -> np.ndarray:
    """One tiptoe step as a short plucked note (lay several up a scale for a sneak)."""
    n = samples(0.22)
    t = tt(n)
    s = sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (18 + 10 * h)) / h for h in range(1, 6))
    return s * g * 0.5


def clank(g: float = 1.0) -> np.ndarray:
    """A metal pot or bucket knocked: inharmonic partials ringing short."""
    n = samples(0.9)
    t = tt(n)
    parts = ((410, 1.0, 0.25), (1130, 0.6, 0.18), (1980, 0.4, 0.12), (2870, 0.25, 0.08))
    ring = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in parts)
    hit = bp(noise(n), 2000, 8000, 2) * np.exp(-t / 0.005)
    return (ring * 0.5 + hit * 0.5) * g * 0.6


def pour(dur: float = 1.4, g: float = 1.0) -> np.ndarray:
    """Water poured from a bucket: a gurgling stream that thins at the end."""
    n = samples(dur)
    t = tt(n)
    gurgle = np.zeros(n)
    r = rng()
    for _ in range(int(dur * 22)):
        s = int(r.uniform(0, max(1, n - samples(0.05))))
        m = min(samples(0.05), n - s)
        f = r.uniform(400, 1100)
        gurgle[s : s + m] += np.sin(2 * np.pi * np.cumsum(f * (1 + 0.6 * tt(m) / 0.05)) / SR) * np.exp(-tt(m) / 0.012)
    stream = bp(noise(n), 600, 3500, 2) * 0.6
    shape_ = np.minimum(1, t / 0.08) * np.clip(1.2 - t / dur, 0, 1)
    return (gurgle * 0.35 + stream) * shape_ * g * 0.6


def dig(g: float = 1.0) -> np.ndarray:
    """A spade into soft earth: a scrape, a crunch and the soil thrown."""
    n = samples(0.5)
    t = tt(n)
    scrape = bp(noise(n), 400, 2200, 2) * np.exp(-t / 0.05)
    crunch = lp(noise(n), 700, 2) * np.exp(-((t - 0.18) ** 2) / 0.003) * 0.8
    return (scrape + crunch) * g * 0.8


def snore(g: float = 1.0, dur: float = 2.6) -> np.ndarray:
    """One snore: a rattling breath in and a whistle out."""
    n = samples(dur)
    t = tt(n)
    inn = np.clip(t / (dur * 0.55), 0, 1)
    rattle = lp(noise(n) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 34 * t))), 600, 2) * np.sin(np.pi * inn) * (t < dur * 0.55)
    out = np.clip((t - dur * 0.6) / (dur * 0.4), 0, 1)
    whistle = _sweep(np.full(n, 900.0) + 300 * out) * np.sin(np.pi * out) * (t >= dur * 0.6) * 0.25
    return (rattle * 1.2 + whistle) * g * 0.6


def leaf_rustle(dur: float = 0.9, g: float = 1.0) -> np.ndarray:
    """Leaves shaken in a bush: soft crackles in uneven bursts over a breathy hiss."""
    n = samples(dur)
    t = tt(n)
    r = rng()
    shake = np.zeros(n)
    for _ in range(9):
        c, w = r.uniform(0.05, 0.85) * dur, r.uniform(0.03, 0.09)
        shake += r.uniform(0.5, 1.0) * np.exp(-(((t - c) / w) ** 2))
    shake = shake / max(shake.max(), 1e-9)
    crackle = bp(noise(n), 2500, 9000, 2) * (r.random(n) < 0.06) * 1.6
    hiss = bp(noise(n), 900, 5000, 2) * 0.5
    y = (crackle + hiss) * shake * np.sin(np.pi * t / dur)
    return y / max(float(np.abs(y).max()), 1e-9) * g * 0.6


def hand_rub(strokes: int = 6, rate: float = 7.0, g: float = 1.0) -> np.ndarray:
    """Palms rubbed together in glee: quick dry swishes, back and forth, a little brighter on
    every other stroke so the to and fro is heard."""
    dur = strokes / rate + 0.1
    n = samples(dur)
    t = tt(n)
    env = np.zeros(n)
    for k in range(strokes):
        c = (k + 0.5) / rate
        env += (1.0 if k % 2 else 0.8) * np.exp(-(((t - c) / (0.32 / rate)) ** 2))
    dry = bp(noise(n), 1500, 6500, 2) * 0.8 + bp(noise(n), 400, 1500, 2) * 0.3
    y = dry * env
    return y / max(float(np.abs(y).max()), 1e-9) * g * 0.5


def crash(g: float = 1.0) -> np.ndarray:
    """Pots and things falling over: a clatter of clanks and knocks."""
    n = samples(1.4)
    y = np.zeros(n)
    r = rng()
    for k in range(7):
        s = samples(r.uniform(0, 0.45) + 0.06 * k)
        x = clank(0.8) if k % 2 == 0 else bonk(0.7, r.uniform(300, 900))
        m = min(len(x), n - s)
        y[s : s + m] += x[:m] * (1 - 0.08 * k)
    return y * g * 0.7


# cartoon accents that mark a beat for the viewer: nobody in the story's world hears them
SIGNS = frozenset({"boing", "slide_up", "slide_down", "bonk", "pop", "zip", "ding", "whoosh", "soul", "gulp"})

FOLEY = {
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
    # cartoon comedy
    "boing": lambda g: boing(g),
    "slide_up": lambda g: slide_whistle(True, 0.6, g),
    "slide_down": lambda g: slide_whistle(False, 0.7, g),
    "bonk": lambda g: bonk(g),
    "pop": lambda g: pop(g),
    "zip": lambda g: zip_off(g),
    "ratchet": lambda g: ratchet(g),
    "gulp": lambda g: gulp(g),
    "ding": lambda g: ding(g),
    "tiptoe": lambda g: tiptoe(g),
    "clank": lambda g: clank(g),
    "pour": lambda g: pour(1.4, g),
    "dig": lambda g: dig(g),
    "snore": lambda g: snore(g),
    "crash": lambda g: crash(g),
    "rustle": lambda g: leaf_rustle(0.9, g),
    "rub": lambda g: hand_rub(6, 7.0, g),
}
