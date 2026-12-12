"""Low-level DSP for the Studio sound engine: envelopes, panning, filters, noise, reverb.

Everything here is plain numpy + scipy. There are no samples, recordings or AI audio
anywhere in the engine: every sound is synthesized from oscillators and noise.

Determinism: all randomness comes from one module-level generator that
``seed()`` resets. ``Score`` seeds it on creation, so the same episode score
always renders to the same samples.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
_rng = np.random.default_rng(0)


def seed(value: int) -> None:
    """Reset the shared random generator (Score does this for you)."""
    global _rng
    _rng = np.random.default_rng(int(value))


def rng() -> np.random.Generator:
    return _rng


def db(g: float) -> float:
    """Decibels to linear gain."""
    return 10 ** (g / 20)


def tt(n: int) -> np.ndarray:
    """Time axis in seconds for n samples."""
    return np.arange(n) / SR


def samples(sec: float) -> int:
    return int(round(sec * SR))


def env_ar(n: int, a: float, r: float, curve: float = 1.0) -> np.ndarray:
    """Attack (linear) then exponential release envelope."""
    t = tt(n)
    e = np.minimum(1, t / max(a, 1e-4))
    e *= np.exp(-np.maximum(0, t - a) / max(r, 1e-4))
    return e**curve


def env_adsr(n: int, a: float, d: float, s: float, rel: float) -> np.ndarray:
    t = tt(n)
    dur = n / SR
    return np.interp(t, [0, a, a + d, max(a + d, dur - rel), dur], [0, 1, s, s, 0])


def pan(x: np.ndarray, p: float) -> np.ndarray:
    """Equal-power pan of a mono signal to stereo; p in -1 (left) .. 1 (right)."""
    a = (float(np.clip(p, -1, 1)) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def lp(x, f, o=2):
    return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x, axis=0)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x, axis=0)


def bp(x, f0, f1, o=2):
    return sosfilt(butter(o, [f0, f1], "band", fs=SR, output="sos"), x, axis=0)


def noise(n: int, ch: int = 1) -> np.ndarray:
    return _rng.standard_normal(n) if ch == 1 else _rng.standard_normal((n, ch))


def tv_lp(x: np.ndarray, f_curve: np.ndarray, block: int = 512) -> np.ndarray:
    """Time-varying low-pass: a biquad per block with carried filter state."""
    y = np.zeros_like(x)
    zi = None
    for i in range(0, len(x), block):
        f = float(np.clip(f_curve[min(i, len(f_curve) - 1)], 20, SR * 0.45))
        sos = butter(2, f, "low", fs=SR, output="sos")
        if zi is None or zi.shape[0] != sos.shape[0]:
            zi = np.zeros((sos.shape[0], 2) + x.shape[1:])
        y[i : i + block], zi = sosfilt(sos, x[i : i + block], axis=0, zi=zi)
    return y


def tv_bp(x: np.ndarray, fc_curve: np.ndarray, q: float = 2.0, block: int = 512) -> np.ndarray:
    """Time-varying band-pass (sweeps, whooshes, wind)."""
    y = np.zeros_like(x)
    zi = None
    for i in range(0, len(x), block):
        fc = float(np.clip(fc_curve[min(i, len(fc_curve) - 1)], 40, SR * 0.4))
        bw = fc / q
        sos = butter(1, [max(20, fc - bw / 2), fc + bw / 2], "band", fs=SR, output="sos")
        if zi is None:
            zi = np.zeros((sos.shape[0], 2) + x.shape[1:])
        y[i : i + block], zi = sosfilt(sos, x[i : i + block], axis=0, zi=zi)
    return y


def curve(ts: np.ndarray, points) -> np.ndarray:
    """Piecewise-linear automation over the time axis ts from [(sec, value), ...]."""
    return np.interp(ts, [p[0] for p in points], [p[1] for p in points])


def hall_ir(sec: float = 3.2, bright: float = 6000.0) -> np.ndarray:
    """Synthetic stereo hall impulse response (decorrelated decaying noise)."""
    n = samples(sec)
    t = tt(n)
    ir = noise(n, 2) * np.exp(-t / (sec / 6.9))[:, None]
    ir = lp(ir, bright)
    k = samples(0.012)
    ir[:k] *= np.linspace(0, 1, k)[:, None]
    return ir / np.sqrt((ir**2).sum(0))


def convolve_stereo(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    return np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)


def to_stereo(x: np.ndarray, p: float = 0.0) -> np.ndarray:
    return pan(x, p) if x.ndim == 1 else x


def ring_out(x: np.ndarray, floor_db: float = -60.0, release: float = 0.3) -> np.ndarray:
    """A sound that ends while still audible (its last 10 ms within `floor_db` of its peak)
    gets an even-in-dB release to -60 dB over its last `release` s (at most 40% of it), so it
    dies away instead of switching off. Sounds that already end quietly are untouched."""
    n = len(x)
    if n < 8:
        return x
    m = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    peak = float(m.max())
    w = max(1, min(n, int(SR * 0.01)))
    end = float(np.sqrt((m[-w:] ** 2).mean()))
    if peak <= 0 or 20 * np.log10(end / peak + 1e-12) <= floor_db:
        return x
    r = max(2, min(int(SR * release), int(0.4 * n)))
    env = 10.0 ** (-3.0 * np.linspace(0.0, 1.0, r))
    y = x.copy()
    y[-r:] *= env[:, None] if y.ndim == 2 else env
    return y
