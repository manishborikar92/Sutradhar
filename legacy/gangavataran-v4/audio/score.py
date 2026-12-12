# Gangavataran score and sound effects, made entirely in code (numpy + scipy).
# No samples, no recordings, no AI audio. Deterministic: fixed seeds.
import numpy as np, wave, sys
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve

SR = 48000; DUR = 48.0; N = int(SR * DUR)
rng = np.random.default_rng(20261211)
TS = np.arange(N) / SR

MUS = np.zeros((N, 2), np.float64)   # music bus
SFX = np.zeros((N, 2), np.float64)   # effects bus
AMB = np.zeros((N, 2), np.float64)   # ambience bus
REV = np.zeros((N, 2), np.float64)   # reverb send

def db(g): return 10 ** (g / 20)
def hz(semi_from_D3): return 146.832 * 2 ** (semi_from_D3 / 12)
def tt(n): return np.arange(n) / SR
def env_ar(n, a, r, curve=1.0):
    t = tt(n); e = np.minimum(1, t / max(a, 1e-4)); e *= np.exp(-np.maximum(0, t - a) / max(r, 1e-4))
    return e ** curve
def env_adsr(n, a, d, s, rel):
    t = tt(n); dur = n / SR
    e = np.interp(t, [0, a, a + d, max(a + d, dur - rel), dur], [0, 1, s, s, 0])
    return e
def pan(x, p):  # p -1..1, equal power
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)
def put(bus, x, t0, g=1.0, p=0.0, send=0.0):
    if x.ndim == 1: x = pan(x, p)
    s = int(t0 * SR)
    if s < 0: x = x[-s:]; s = 0
    e = min(N, s + len(x))
    if e <= s: return
    bus[s:e] += x[:e - s] * g
    if send: REV[s:e] += x[:e - s] * g * send
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, f0, f1, o=2): return sosfilt(butter(o, [f0, f1], 'band', fs=SR, output='sos'), x, axis=0)
def noise(n, ch=1):
    return rng.standard_normal(n) if ch == 1 else rng.standard_normal((n, ch))
def sweep_lp(x, f_curve):
    """time-varying one-pole lowpass, block processed (f_curve per sample)."""
    y = np.zeros_like(x); z = np.zeros(x.shape[1:]) if x.ndim > 1 else 0.0
    B = 256
    for i in range(0, len(x), B):
        f = f_curve[min(i, len(f_curve) - 1)]
        a = np.exp(-2 * np.pi * f / SR)
        blk = x[i:i + B]
        for j in range(len(blk)):
            z = (1 - a) * blk[j] + a * z; y[i + j] = z
    return y
def tv_lp_fast(x, f_curve, B=512):
    """faster time-varying lowpass: biquad per block with carried state."""
    y = np.zeros_like(x); zi = None
    for i in range(0, len(x), B):
        f = float(np.clip(f_curve[min(i, len(f_curve) - 1)], 20, SR * 0.45))
        sos = butter(2, f, 'low', fs=SR, output='sos')
        if zi is None or zi.shape[0] != sos.shape[0]:
            zi = np.zeros((sos.shape[0], 2) + x.shape[1:])
        y[i:i + B], zi = sosfilt(sos, x[i:i + B], axis=0, zi=zi)
    return y
def tv_bp_fast(x, fc_curve, q=2.0, B=512):
    y = np.zeros_like(x); zi = None
    for i in range(0, len(x), B):
        fc = float(np.clip(fc_curve[min(i, len(fc_curve) - 1)], 40, SR * 0.4))
        bw = fc / q
        sos = butter(1, [max(20, fc - bw / 2), fc + bw / 2], 'band', fs=SR, output='sos')
        if zi is None: zi = np.zeros((sos.shape[0], 2) + x.shape[1:])
        y[i:i + B], zi = sosfilt(sos, x[i:i + B], axis=0, zi=zi)
    return y

# ------------------------------------------------------------------ instruments
def tanpura_pluck(f, dur=3.6, bright=1.0):
    n = int(dur * SR); t = tt(n); y = np.zeros(n)
    # jawari: a resonance that sweeps up through the harmonics as the string rings
    sweep = 3 + 14 * (1 - np.exp(-t / 1.1))
    for h in range(1, 28):
        fh = f * h * (1 + 0.0002 * h)
        if fh > 9000: break
        a = (1 / h ** 0.8) * (0.35 + 0.9 * np.exp(-((h - sweep) ** 2) / 6) * bright)
        y += a * np.sin(2 * np.pi * fh * t + rng.random() * 6.28) * np.exp(-t * (0.5 + 0.06 * h))
    y *= env_ar(n, 0.004, 9)
    return y / 8
def tanpura(t0, t1, notes, g=1.0, period=1.05, p=0.0):
    k = 0; t = t0
    while t < t1:
        f = notes[k % len(notes)]
        put(MUS, tanpura_pluck(f), t + rng.uniform(-0.01, 0.01), g * (0.8 if k % 4 == 0 else 1.0), p + 0.25 * np.sin(k), send=0.35)
        t += period * (1.25 if k % 4 == 3 else 1.0); k += 1
def pad(t0, t1, freqs, g=1.0, a=1.5, r=1.8, cutoff=1800, det=0.12, p=0.0, send=0.5, voices=5):
    n = int((t1 - t0) * SR); t = tt(n); y = np.zeros((n, 2))
    for f in freqs:
        for v in range(voices):
            d = (v - (voices - 1) / 2) * det
            fv = f * 2 ** (d / 12)
            ph = rng.random()
            # band-limited-ish saw: sum of harmonics up to cutoff*2
            s = np.zeros(n)
            for h in range(1, int(min(40, cutoff * 2.5 / fv)) + 1):
                s += np.sin(2 * np.pi * fv * h * t + ph * h) / h
            vib = 1 + 0.002 * np.sin(2 * np.pi * (0.2 + 0.05 * v) * t)
            y += pan(s, (v / (voices - 1) * 2 - 1) * 0.7) / voices
    y = lp(y, cutoff, 2)
    e = env_adsr(n, a, 0.1, 1.0, r)[:, None]
    put(MUS, y * e / max(1, len(freqs)) * 0.5, t0, g, send=send)
def bell(f, dur=4.0, bright=1.0):
    n = int(dur * SR); t = tt(n); y = np.zeros(n)
    for ratio, amp, dec in [(1, 1, 1.0), (2.0, 0.6, 1.5), (2.76, 0.5, 2.2), (5.40, 0.35 * bright, 3.5), (8.93, 0.25 * bright, 5.0), (13.34, 0.12 * bright, 7)]:
        y += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t * dec / dur * 3)
    y *= env_ar(n, 0.002, 30)
    return y * 0.25
def santoor(f, dur=2.2):
    n = int(dur * SR); t = tt(n); y = np.zeros(n)
    for h in range(1, 12):
        fh = f * h * (1 + 0.0008 * h * h)
        y += (1 / h) * np.sin(2 * np.pi * fh * t) * np.exp(-t * (1.6 + 0.9 * h))
    strike = hp(noise(int(0.01 * SR)), 3000) * np.linspace(1, 0, int(0.01 * SR)) * 0.3
    y[:len(strike)] += strike
    # a second, slightly detuned string course (santoor strings come in sets)
    y2 = np.sin(2 * np.pi * f * 1.003 * t) * np.exp(-t * 1.8) * 0.5
    return (y + y2) * 0.3
def bansuri(f, dur, g=1.0, glide_from=None):
    n = int(dur * SR); t = tt(n)
    fc = np.full(n, f)
    if glide_from:
        k = min(n, int(0.12 * SR)); fc[:k] = np.geomspace(glide_from, f, k)
    vib_amt = np.clip((t - 0.35) / 0.5, 0, 1) * 0.006
    fc = fc * (1 + vib_amt * np.sin(2 * np.pi * 5.2 * t))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    breath = bp(noise(n), f * 0.8, min(f * 3.5, 12000)) * 0.12
    e = env_adsr(n, 0.08, 0.15, 0.8, min(0.35, dur * 0.4))
    return (tone + breath) * e * 0.3 * g
def drum_low(f0=110, f1=42, dec=0.55, click=0.5):  # taiko / dhol low
    n = int((dec * 4) * SR); t = tt(n)
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec)
    y += lp(noise(n), 900) * np.exp(-t / 0.03) * click
    return np.tanh(y * 1.4) * 0.8
def tabla_na(f=520):
    n = int(0.6 * SR); t = tt(n)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.18) + 0.5 * np.sin(2 * np.pi * f * 2.02 * t) * np.exp(-t / 0.08)
    y += 0.3 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t / 0.05)
    y += hp(noise(n), 2500) * np.exp(-t / 0.008) * 0.4
    return y * 0.35
def tabla_ge(f=95):
    n = int(0.9 * SR); t = tt(n)
    fc = f * (1 + 0.35 * (1 - np.exp(-t / 0.12)))  # bayan pitch bend up
    y = np.sin(2 * np.pi * np.cumsum(fc) / SR) * np.exp(-t / 0.3)
    y += lp(noise(n), 400) * np.exp(-t / 0.02) * 0.3
    return y * 0.55
def damru_roll(dur, rate0=8, rate1=22):
    out = np.zeros(int(dur * SR) + SR)
    t = 0.0; k = 0
    while t < dur:
        r = rate0 + (rate1 - rate0) * (t / dur)
        hit = tabla_na(780 + 40 * (k % 2)) * (0.5 + 0.5 * t / dur)
        s = int(t * SR); out[s:s + len(hit)] += hit[:len(out) - s]
        t += 1 / r; k += 1
    return out
def brass(freqs, dur, g=1.0, cut0=400, cut1=3200, a=0.25):
    n = int(dur * SR); t = tt(n); y = np.zeros((n, 2))
    for i, f in enumerate(freqs):
        for v, d in enumerate([-0.07, 0.0, 0.07]):
            fv = f * 2 ** (d / 12); s = np.zeros(n)
            for h in range(1, int(min(30, 7000 / fv)) + 1):
                s += np.sin(2 * np.pi * fv * h * t) / h
            y += pan(s, (v - 1) * 0.5 + (i % 2 - 0.5) * 0.3) / 3
    fcurve = cut0 + (cut1 - cut0) * np.clip(t / (dur * 0.35), 0, 1) ** 0.7 * np.exp(-t / (dur * 1.6))
    y = tv_lp_fast(y, fcurve)
    y *= env_adsr(n, a, 0.4, 0.7, dur * 0.4)[:, None]
    return np.tanh(y / len(freqs) * 1.8) * 0.6 * g

# ------------------------------------------------------------------ effects
def whoosh(dur=1.2, f0=300, f1=4000, peak=0.6):
    n = int(dur * SR); t = tt(n)
    x = noise(n, 2)
    fc = np.where(t < dur * peak, f0 * (f1 / f0) ** (t / (dur * peak)), f1 * (f0 / f1) ** ((t - dur * peak) / (dur * (1 - peak))))
    y = tv_bp_fast(x, fc, q=1.4)
    e = np.where(t < dur * peak, (t / (dur * peak)) ** 2, np.exp(-(t - dur * peak) / (dur * 0.18)))
    return y * e[:, None] * 0.9
def thunder(dur=5.0, crack=1.0, dist=0.0):
    n = int(dur * SR); t = tt(n)
    x = noise(n, 2)
    rumble = lp(x, 160 - 80 * dist, 3) * 8
    # rolling envelope made of several random swells
    e = np.zeros(n)
    for k in range(7):
        c = rng.uniform(0.05, 0.7) * dur; w = rng.uniform(0.25, 0.9)
        e += rng.uniform(0.4, 1.0) * np.exp(-((t - c) / w) ** 2)
    e = e / e.max() * np.exp(-t / (dur * 0.5))
    y = rumble * e[:, None]
    if crack > 0:
        cn = int(0.35 * SR)
        cr = hp(noise(cn, 2), 1200) * np.exp(-tt(cn) / 0.06)[:, None]
        # crackle: sparse impulses
        imp = (rng.random((cn, 2)) > 0.995) * rng.uniform(-1, 1, (cn, 2)) * np.exp(-tt(cn) / 0.12)[:, None]
        y[:cn] += (cr * 0.6 + lp(imp, 3000) * 4) * crack
    return np.tanh(y * 0.9)
def riser(dur, f0=200, f1=2400):
    n = int(dur * SR); t = tt(n); k = t / dur
    fc = f0 * (f1 / f0) ** (k ** 1.6)
    ph = 2 * np.pi * np.cumsum(fc) / SR
    tone = (np.sin(ph) + 0.4 * np.sin(ph * 1.5 + 0.3) + 0.3 * np.sin(ph * 2.01)) * 0.25
    nz = tv_bp_fast(noise(n, 2), fc * 2.2, q=2.5)
    # accelerating tremolo pulses
    rate = 3 + 22 * k ** 2
    trem = 0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(rate) / SR)
    e = (k ** 2.2)
    return (pan(tone, 0) + nz * 0.8) * (e * trem)[:, None]
def reverse_swell(dur=1.4):
    n = int(dur * SR)
    y = hp(noise(n, 2), 2500) * 0.4 + lp(noise(n, 2), 600) * 0.6
    e = (tt(n) / dur) ** 3
    return y * e[:, None] * 0.7
def impact(g=1.0):
    n = int(5 * SR); t = tt(n)
    f = 38 + 90 * np.exp(-t / 0.08)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 1.1)
    body = lp(noise(n), 300, 3) * np.exp(-t / 0.25) * 2.5
    crack = hp(noise(n), 1500) * np.exp(-t / 0.05) * 0.8
    tail = lp(noise(n), 1200) * np.exp(-t / 1.6) * 0.35
    y = np.tanh((sub * 1.6 + body) * 1.5) + crack + tail
    return pan(y, 0) * 0.9 * g
def splash_hit(g=1.0):  # water slamming the ground
    n = int(3 * SR); t = tt(n)
    y = lp(noise(n, 2), 2500) * np.exp(-t / 0.5)[:, None] + lp(noise(n, 2), 200, 3) * 4 * np.exp(-t / 0.7)[:, None]
    y += pan(np.sin(2 * np.pi * (60 + 60 * np.exp(-t / 0.06)) * t) * np.exp(-t / 0.6), 0)
    return np.tanh(y) * 0.8 * g
def sparkle(count=14, dur=1.6, base=1800):
    n = int((dur + 1.5) * SR); y = np.zeros((n, 2))
    for i in range(count):
        tt0 = rng.uniform(0, dur); f = base * 2 ** (rng.integers(0, 14) / 7)
        b = bell(f, 1.2, 0.6) * 0.5
        s = int(tt0 * SR); y[s:s + len(b)] += pan(b, rng.uniform(-0.8, 0.8))[:n - s]
    return y
def conch(dur=3.4, f=hz(0)):  # shankh: buzzy horn through mouth formants
    n = int(dur * SR); t = tt(n)
    fc = f * (1 + 0.059 * np.clip((t - 0.3) / 0.6, 0, 1)) * (1 + 0.004 * np.sin(2 * np.pi * 5 * t))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    s = np.zeros(n)
    for h in range(1, 40): s += np.sin(h * ph) / h ** 0.9
    y = bp(s, 380, 700, 2) * 1.2 + bp(s, 1000, 1500, 2) * 0.8 + bp(s, 2400, 3100, 1) * 0.35
    y += bp(noise(n), 800, 3000) * 0.08
    e = env_adsr(n, 0.5, 0.3, 0.85, 0.9)
    return np.tanh(y * e * 2.2) * 0.45

# ------------------------------------------------------------------ ambience beds
def amb_curve(points): return np.interp(TS, [p[0] for p in points], [p[1] for p in points])
base_noise = noise(N, 2)
wind = bp(base_noise, 180, 900, 2)
gust = 0.55 + 0.45 * np.sin(TS * 1.1) * np.sin(TS * 0.37 + 1.0)
wind_f = 300 + 500 * gust
wind = tv_bp_fast(base_noise, wind_f, q=1.2, B=1024) * 1.6
AMB += wind * (amb_curve([(0, 0), (5, 0), (6.5, 0.18), (11, 0.25), (12.5, 0.5), (17.5, 0.55), (18.5, 0.12), (24, 0.05), (28, 0), (48, 0)]) * gust)[:, None]
rain = hp(noise(N, 2), 3500) * 0.25 + bp(noise(N, 2), 900, 3000) * 0.2
AMB += rain * amb_curve([(12.4, 0), (12.6, 0.55), (17.3, 0.55), (17.6, 0), (48, 0)])[:, None]
roar = lp(noise(N, 2), 500, 2) * 2.4 + lp(noise(N, 2), 120, 2) * 5
AMB += roar * amb_curve([(14.3, 0), (15.6, 0.3), (17.4, 0.42), (17.6, 0.22), (19.25, 0.42), (19.4, 0.55), (21.5, 0.4), (23.5, 0.18), (25.2, 0.03), (26.5, 0), (48, 0)])[:, None]
babble = bp(noise(N, 2), 1500, 6000) * (0.6 + 0.4 * np.abs(np.sin(TS * 7.3) * np.sin(TS * 3.1 + 0.4)))[:, None]
AMB += babble * amb_curve([(28, 0), (29.5, 0.08), (34, 0.12), (38, 0.1), (40, 0.07), (46, 0.05), (48, 0)])[:, None]
birds_t = [39.6, 40.1, 41.9, 43.4, 44.0, 45.2]
for bt in birds_t:  # simple chirps: fast falling sine sweeps
    for k in range(rng.integers(2, 4)):
        n = int(0.09 * SR); t = tt(n)
        f = 3800 + 1600 * np.exp(-t / 0.03) + rng.uniform(-300, 300)
        ch = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.09) ** 2 * 0.05
        put(AMB, ch, bt + k * 0.12, 1.0, rng.uniform(-0.7, 0.7), send=0.3)

# ------------------------------------------------------------------ the score
D2, A2, D3, F3, A3, D4 = hz(-12), hz(-5), hz(0), hz(3), hz(7), hz(12)
# S1 cosmos (0-5): high shimmering Dm(add9) pad, drone, bells
pad(0.0, 5.6, [hz(12), hz(19), hz(26), hz(27)], g=0.9, a=1.6, r=1.2, cutoff=5000, send=0.8)
pad(0.0, 13.2, [D2, A2], g=0.9, a=2.0, r=1.5, cutoff=600, send=0.3)
put(MUS, bell(hz(24), 5), 0.4, 0.55, -0.3, send=0.7)
put(MUS, bell(hz(31), 5), 1.6, 0.35, 0.4, send=0.7)
put(MUS, bell(hz(27), 5), 2.9, 0.3, -0.1, send=0.7)
put(SFX, reverse_swell(1.2), 3.8, 0.6, send=0.3)
# S2 tapasya (5-12.5): tanpura + bansuri, slow heartbeat drum, tension swell
tanpura(4.6, 28.0, [A2, D3, D3, D2], g=0.75, period=1.0)
pad(5.0, 12.6, [D3, A3, F3 * 2], g=0.7, a=2.2, r=0.6, cutoff=1400, send=0.5)
mel = [(5.8, 1.6, 12, None), (7.5, 0.7, 13, None), (8.2, 1.2, 15, 13), (9.5, 0.6, 13, None), (10.1, 1.6, 12, 13)]
for (st, du, semi, gl) in mel:
    put(MUS, bansuri(hz(semi), du, glide_from=hz(gl) if gl else None), st, 0.8, 0.15, send=0.6)
for k, bt in enumerate(np.arange(7.0, 12.4, 1.0)):
    put(MUS, drum_low(90, 45, 0.4, 0.2), bt, 0.35 + 0.05 * k)
    put(MUS, drum_low(90, 45, 0.3, 0.2), bt + 0.28, 0.2 + 0.03 * k)
# tension: dissonant cluster swell into the storm
pad(10.6, 12.55, [D3, hz(1), A3, hz(8)], g=0.9, a=1.8, r=0.05, cutoff=2600, det=0.25, send=0.4)
put(SFX, riser(1.7, 150, 1500), 10.8, 0.45)
put(SFX, thunder(4, 1.0, 0.5), 11.9, 0.5, send=0.2)
# S3 storm (12.5-17.5): low string ostinato, taiko on each lightning, thunder
put(SFX, whoosh(0.9, 200, 3000, 0.3), 12.2, 0.5)
for k, bt in enumerate(np.arange(12.5, 17.5, 0.25)):
    f = D2 if (k // 8) % 2 == 0 else hz(-14)  # D then C pedal
    n = int(0.24 * SR); t = tt(n)
    s = sum(np.sin(2 * np.pi * f * h * t) / h for h in range(1, 14))
    put(MUS, lp(s, 900) * env_ar(n, 0.01, 0.12) * (1.1 if k % 4 == 0 else 0.7), bt, 0.22, send=0.15)
pad(12.5, 17.6, [hz(-2), D3, F3, hz(10)], g=0.65, a=1.0, r=0.3, cutoff=1500, send=0.5)  # Bb chord over D
for lt_, g_ in [(13.0, 1.0), (14.6, 0.9), (15.9, 1.0)]:
    put(SFX, thunder(4.5, 1.0, 0.0), lt_ - 0.02, 0.75, send=0.25)
    put(MUS, drum_low(120, 40, 0.7, 0.6), lt_, 0.75 * g_, send=0.2)
for bt in [13.5, 14.0, 15.1, 15.5, 16.4, 16.75, 17.0]:
    put(MUS, drum_low(140, 60, 0.35, 0.4), bt, 0.4, rng.uniform(-0.3, 0.3), send=0.15)
put(SFX, whoosh(1.5, 150, 2500, 0.8), 14.3, 0.6)           # torrent pours out of the vortex
put(SFX, splash_hit(1.0), 15.8, 0.8, send=0.3)            # torrent hits the ground
put(SFX, whoosh(0.8, 300, 5000, 0.7), 17.0, 0.55)          # flash into Shiva
# S4 Shiva (17.5-28): build, IMPACT at 19.3, the hold, then calm and grace
put(SFX, riser(1.8, 120, 2600), 17.5, 0.75)
put(MUS, damru_roll(1.75, 6, 26), 17.52, 0.45, send=0.3)
put(SFX, reverse_swell(1.0), 18.3, 0.7)
put(MUS, brass([hz(-12), hz(-5), D3], 1.8, 0.6, 200, 1500, a=1.2), 17.5, 0.8, send=0.3)
IMP = 19.3
put(SFX, impact(1.0), IMP - 0.005, 1.0, send=0.35)
put(MUS, drum_low(150, 38, 1.2, 1.0), IMP, 1.0, send=0.3)
put(MUS, brass([hz(-12), D3, A3, hz(15), hz(19)], 4.2, 1.0, 600, 4200, a=0.04), IMP, 0.95, send=0.45)
for k, bt in enumerate([20.2, 20.65, 21.1, 21.35, 21.8, 22.25, 22.5]):
    put(MUS, drum_low(130, 45, 0.5, 0.5), bt, 0.55 - 0.04 * k, (k % 2 - 0.5) * 0.4, send=0.2)
put(MUS, damru_roll(1.0, 14, 18), 21.0, 0.25, send=0.3)
put(MUS, brass([hz(-14), hz(-2), D3, F3], 2.8, 0.7, 500, 2500, a=0.4), 22.3, 0.6, send=0.45)  # Bb
# calm: vortex settles (22.9-25.1), abhaya (23.9), stream from the jata (25.1-26.5)
pad(23.0, 26.2, [hz(-7), hz(-2), D3, hz(10)], g=0.8, a=1.4, r=1.0, cutoff=2200, send=0.7)   # Gm
pad(25.6, 28.8, [hz(-2), F3, A3, D4], g=0.8, a=1.2, r=1.4, cutoff=2600, send=0.7)          # Bbmaj7 color
put(MUS, bell(hz(26), 5), 23.9, 0.4, 0.3, send=0.8)
put(SFX, sparkle(16, 1.6, 2000), 24.0, 0.35, send=0.6)
put(MUS, bansuri(hz(21), 1.6, glide_from=hz(19)), 24.6, 0.55, -0.2, send=0.7)
put(MUS, bansuri(hz(19), 1.8), 26.2, 0.5, -0.2, send=0.7)
put(SFX, whoosh(1.6, 200, 3000, 0.7), 26.9, 0.45)
# S5 descent (28-38): santoor arpeggio and light tabla theka, D major opening
prog = [(28.0, [0, 4, 7, 12, 16, 12, 7, 4]), (30.4, [-2, 2, 5, 10, 14, 10, 5, 2]), (32.8, [-5, 2, 7, 11, 14, 11, 7, 2]), (35.2, [-3, 1, 4, 9, 13, 9, 4, 1]), (37.0, [0, 4, 7, 12, 16, 19, 16, 12])]
step = 0.3
for i, (st, notes) in enumerate(prog):
    end = prog[i + 1][0] if i + 1 < len(prog) else 38.4
    k = 0; t = st
    while t < end - 0.01:
        put(MUS, santoor(hz(notes[k % len(notes)] + 12)), t, 0.5 if k % 4 else 0.62, 0.35 * np.sin(k * 0.9), send=0.45)
        k += 1; t += step
pad(28.0, 30.6, [D3, hz(4), A3], g=0.55, a=1.6, r=0.6, cutoff=1800, send=0.6)
pad(30.4, 33.0, [hz(-2), D3, F3], g=0.55, a=0.8, r=0.6, cutoff=1800, send=0.6)
pad(32.8, 35.4, [hz(-5), D3, hz(11) - 0], g=0.55, a=0.8, r=0.6, cutoff=1800, send=0.6)
pad(35.2, 38.6, [hz(-3), hz(1), hz(4)], g=0.55, a=0.8, r=0.8, cutoff=2000, send=0.6)
theka = ["ge", "na", "na", "na", "ge", "na", "na", "na"]
for k, bt in enumerate(np.arange(29.2, 37.8, 0.3)):
    kind = theka[k % 8]
    put(MUS, tabla_ge() if kind == "ge" else tabla_na(500 + 30 * (k % 3)), bt, 0.42 if kind == "ge" else 0.28, -0.25 if kind == "ge" else 0.25, send=0.12)
put(SFX, whoosh(1.8, 150, 2000, 0.75), 36.8, 0.4)
# S6 moksha (38-48): full D major, bansuri melody, conch, bells, final chord
tanpura(37.8, 46.5, [A2, D3, D3, D2], g=0.7, period=1.0)
pad(38.0, 48.0, [D2, A2, D3, hz(4), A3, hz(14)], g=0.85, a=2.0, r=2.4, cutoff=2400, send=0.7)
mel2 = [(38.8, 0.9, 12, None), (39.7, 0.6, 14, None), (40.3, 1.4, 16, 14), (41.9, 0.8, 19, None), (42.7, 0.7, 21, None), (43.4, 1.6, 19, 21), (45.1, 2.2, 12, 14)]
for (st, du, semi, gl) in mel2:
    put(MUS, bansuri(hz(semi), du, glide_from=hz(gl) if gl else None), st, 0.75, -0.1, send=0.65)
put(SFX, sparkle(18, 2.0, 1600), 38.9, 0.35, send=0.6)
put(MUS, conch(3.4, D3), 41.2, 0.75, 0.0, send=0.5)
put(MUS, bell(hz(24), 6), 41.7, 0.45, 0.3, send=0.8)
put(MUS, bell(hz(19), 6), 45.5, 0.35, -0.3, send=0.8)
put(MUS, drum_low(100, 45, 0.9, 0.3), 41.2, 0.45, send=0.4)
put(MUS, drum_low(100, 45, 0.9, 0.3), 45.1, 0.35, send=0.4)
# cut accents
put(SFX, whoosh(0.7, 400, 6000, 0.75), 4.5, 0.5)
put(MUS, bell(hz(19), 3), 5.0, 0.35, 0.2, send=0.7)

# ------------------------------------------------------------------ reverb (synthetic hall)
def hall_ir(sec=3.2):
    n = int(sec * SR); t = tt(n)
    ir = noise(n, 2) * np.exp(-t / (sec / 6.9 * 1.0))[:, None]
    ir = lp(ir, 6000); ir[:int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))[:, None]
    return ir / np.sqrt((ir ** 2).sum(0))
ir = hall_ir()
wet = np.stack([fftconvolve(REV[:, c], ir[:, c])[:N] for c in range(2)], 1)

# ------------------------------------------------------------------ mix
# duck the music and ambience a touch under the big impact and the thunder cracks
duck = np.ones(N)
for t0, depth, rel in [(19.3, 0.45, 0.9), (13.0, 0.75, 0.5), (14.6, 0.75, 0.5), (15.9, 0.75, 0.5)]:
    k = (TS >= t0) & (TS < t0 + 4 * rel)
    duck[k] *= 1 - (1 - depth) * np.exp(-(TS[k] - t0) / rel)
mix = MUS * duck[:, None] * db(0) + AMB * duck[:, None] * db(-3) + SFX * db(-1) + wet * db(-6)
mix = hp(mix, 28, 2)
fade = amb_curve([(0, 0), (0.3, 1), (46.2, 1), (48, 0)])
mix *= fade[:, None]
pk = np.abs(mix).max(); print("raw peak", round(float(pk), 3))
mix = mix / pk * 0.89
pcm = (mix * 32767).astype(np.int16)
outp = sys.argv[1] if len(sys.argv) > 1 else "score_pre.wav"
with wave.open(outp, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("wrote", outp)
