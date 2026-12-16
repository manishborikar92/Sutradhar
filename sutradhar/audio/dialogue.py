"""Dialogue: the voices prepared for the mix, the way a dialogue editor would.

Three passes, each a setting the film may change or switch off:

- **clarity**: a high-pass under the voice's lowest note, a small dip in the boxy low mids
  and a lift in the presence band, so words read over music on a phone speaker;
- **de-essing**: the "s", "sh" and "ch" band is turned down only while it outweighs the rest
  of the voice, so sibilants stop hissing and nothing else changes;
- **room**: a short reverb that puts the voice in the scene's space (open air, a hall, a
  cave), chosen per film by time keys. Rooms are presets in config.yaml (`sound.rooms`) and a
  film may describe its own.

`buried_lines` measures what the mix gate checks: whether each line stands clear of the score
around it, in the band where speech is understood.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import fftconvolve, firwin, lfilter

from .dsp import SR, hall_ir, hp, lp

# the room a voice is in when a film names none: open air, barely there
DEFAULT_ROOM = "open"
ROOMS = {
    "dry": {"size": 0.0, "wet": 0.0},
    "open": {"size": 0.5, "wet": 0.05, "bright": 7000.0},
    "chamber": {"size": 0.9, "wet": 0.1, "bright": 6000.0},
    "hall": {"size": 1.8, "wet": 0.14, "bright": 5500.0},
    "cave": {"size": 2.4, "wet": 0.2, "bright": 3500.0},
}
SPEECH_BAND = (300.0, 3400.0)  # where words are understood (telephone band)


def peaking(x: np.ndarray, f0: float, gain_db: float, q: float = 0.9, sr: int = SR) -> np.ndarray:
    """A bell EQ (RBJ cookbook biquad) of `gain_db` at `f0`."""
    if abs(gain_db) < 1e-6:
        return x
    a = 10 ** (gain_db / 40)
    w = 2 * np.pi * f0 / sr
    alpha = np.sin(w) / (2 * q)
    b = [1 + alpha * a, -2 * np.cos(w), 1 - alpha * a]
    d = [1 + alpha / a, -2 * np.cos(w), 1 - alpha / a]
    return lfilter(np.array(b) / d[0], np.array(d) / d[0], x, axis=0)


def clarity(x: np.ndarray, amount: float = 1.0, sr: int = SR) -> np.ndarray:
    """Clean the voice up for the mix: high-pass at 80 Hz, -2 dB at 300 Hz and +3 dB around
    3 kHz, all scaled by `amount` (0 leaves the voice as recorded)."""
    if amount <= 0:
        return x
    y = hp(x, 80, 2)
    y = peaking(y, 300, -2.0 * amount, 1.0, sr)
    return peaking(y, 3000, 3.0 * amount, 0.8, sr)


def _fir_band(x: np.ndarray, lo: float, hi: float, sr: int = SR, taps: int = 255) -> np.ndarray:
    """Linear-phase band-pass with its delay removed, so band + rest adds back to the input."""
    h = firwin(taps, [lo, hi], pass_zero=False, fs=sr)
    y = fftconvolve(x, h)[taps // 2 : taps // 2 + len(x)]
    return y


def _envelope(x: np.ndarray, sr: int = SR, attack: float = 0.002, release: float = 0.06) -> np.ndarray:
    """A follower of |x|: quick to rise, slower to fall."""
    a, r = np.exp(-1 / (attack * sr)), np.exp(-1 / (release * sr))
    out = np.empty(len(x))
    v = 0.0
    for i, s in enumerate(np.abs(x)):
        k = a if s > v else r
        v = k * v + (1 - k) * s
        out[i] = v
    return out


def de_ess(
    x: np.ndarray, max_cut_db: float = 6.0, band: tuple[float, float] = (5000.0, 9500.0), over_db: float = 0.0, sr: int = SR
) -> tuple[np.ndarray, float]:
    """Turn the sibilant band down while it is louder than the body of the voice (everything
    under the band) by more than `over_db`, by as much as the excess and at most
    `max_cut_db`. Returns the voice and the
    share of the time it worked. Mono in, mono out."""
    if max_cut_db <= 0 or not len(x):
        return x, 0.0
    hi = _fir_band(x, *band, sr=sr)
    rest = x - hi
    body = lp(x, band[0] * 0.8, 4)
    # followed at a lower rate to stay quick on long tracks, then held back to sample rate
    step = 16
    e_hi = _envelope(hi[::step], sr // step)
    e_rest = _envelope(body[::step], sr // step)
    over = 20 * np.log10((e_hi + 1e-9) / (e_rest + 1e-9)) - over_db
    cut = np.clip(over, 0.0, max_cut_db)
    cut = np.repeat(cut, step)[: len(x)]
    worked = float((cut > 0.5).mean())
    return rest + hi * 10 ** (-cut / 20), worked


def room_presets() -> dict:
    """The built-in rooms with any from config.yaml sound.rooms."""
    from ..config import config

    extra = (config().get("sound") or {}).get("rooms") or {}
    return {**ROOMS, **{k: {**ROOMS[DEFAULT_ROOM], **v} for k, v in extra.items()}}


def room_keys(keys, cues: dict | None = None) -> list[tuple[float, dict]]:
    """[(t, room)] from the film's `voice_rooms` keys: each {t, room} where t is seconds or a
    cue name and room a preset name or {size, wet, bright}."""
    rooms = room_presets() if keys else ROOMS
    out = []
    for k in keys or []:
        t = k["t"] if isinstance(k, dict) else k[0]
        r = k["room"] if isinstance(k, dict) else k[1]
        t = float((cues or {}).get(t, t)) if isinstance(t, str) else float(t)
        out.append((t, rooms[r] if isinstance(r, str) else {**ROOMS[DEFAULT_ROOM], **r}))
    return sorted(out, key=lambda kv: kv[0]) or [(0.0, ROOMS[DEFAULT_ROOM])]


def place_in_rooms(x: np.ndarray, keys: list[tuple[float, dict]], sr: int = SR, xfade: float = 0.3) -> np.ndarray:
    """The mono voice x as stereo, dry in the centre with each room's reverb mixed in while
    that room's key holds (crossfading over `xfade` s between rooms)."""
    n = len(x)
    out = np.stack([x, x], 1) * 0.7071
    ts = np.arange(n) / sr
    for i, (t0, room) in enumerate(keys):
        if room.get("wet", 0) <= 0 or room.get("size", 0) <= 0:
            continue
        a = 0.0 if i == 0 else t0
        b = keys[i + 1][0] if i + 1 < len(keys) else ts[-1] + 1 if n else 0
        w = np.clip(np.minimum((ts - a) / xfade + 0.5, (b - ts) / xfade + 0.5), 0, 1) if i else np.clip((b - ts) / xfade + 0.5, 0, 1)
        if not w.any():
            continue
        ir = hall_ir(room["size"], room.get("bright", 6000.0))
        wet = np.stack([fftconvolve(x, ir[:, c])[:n] for c in range(2)], 1)
        out += wet * (room["wet"] * w)[:, None]
    return out


def speech_spans(voice: np.ndarray, sr: int = SR, floor_db: float = -40.0, bridge: float = 0.5) -> list[tuple[float, float]]:
    """Where someone is speaking: 20 ms windows within `floor_db` of the voice's loudest,
    with pauses shorter than `bridge` s joined, so a line is one span, not a stutter."""
    mono = voice.mean(axis=1) if voice.ndim == 2 else voice
    w = int(sr * 0.02)
    k = len(mono) // w
    if k == 0:
        return []
    rms = np.sqrt((mono[: k * w].reshape(k, w) ** 2).mean(axis=1) + 1e-12)
    if rms.max() < 1e-4:  # an empty track (under -80 dBFS): nobody speaks
        return []
    on = 20 * np.log10(rms / rms.max() + 1e-12) > floor_db
    spans: list[list[float]] = []
    for i in np.flatnonzero(on):
        a, b = i * 0.02, (i + 1) * 0.02
        if spans and a - spans[-1][1] < bridge:
            spans[-1][1] = b
        else:
            spans.append([a, b])
    return [(a, b) for a, b in spans]


def duck_envelope(n: int, spans: list[tuple[float, float]], sr: int = SR, lead: float = 0.3, release: float = 0.7) -> np.ndarray:
    """0..1 per sample: how far into the duck the mix is. Each span eases in over `lead` s
    before it starts and out over `release` s after it ends, on raised cosines."""
    ts = np.arange(n) / sr
    env = np.zeros(n)
    for a, b in spans:
        e = np.zeros(n)
        e[(ts >= a) & (ts <= b)] = 1.0
        i = (ts > a - lead) & (ts < a)
        e[i] = 0.5 - 0.5 * np.cos(np.pi * (ts[i] - (a - lead)) / lead)
        o = (ts > b) & (ts < b + release)
        e[o] = 0.5 + 0.5 * np.cos(np.pi * (ts[o] - b) / release)
        env = np.maximum(env, e)
    return env


def speech_band_db(x: np.ndarray, sr: int = SR, win: float = 0.4) -> np.ndarray:
    """dBFS of x in the speech band, every `win` s."""
    m = x.mean(axis=1) if x.ndim == 2 else x
    b = lp(hp(m, SPEECH_BAND[0], 4), SPEECH_BAND[1], 4)
    w = int(sr * win)
    k = len(b) // w
    if k == 0:
        return np.zeros(0)
    return 10 * np.log10((b[: k * w].reshape(k, w) ** 2).mean(axis=1) + 1e-12)


def _talking(vv: np.ndarray) -> np.ndarray:
    """The windows of a line where words are sounding (not its breaths and gaps)."""
    return vv > np.percentile(vv, 75) - 10 if len(vv) else np.zeros(0, bool)


def margins(voice: np.ndarray, bed: np.ndarray, spans, sr: int = SR, win: float = 0.2) -> list[tuple[float, float, np.ndarray]]:
    """For each line, how far its words stand over the bed (dB, speech band, per window)."""
    v, b = speech_band_db(voice, sr, win), speech_band_db(bed, sr, win)
    out = []
    for a, z in spans:
        i0, i1 = int(a / win), int(np.ceil(z / win))
        vv, bb = v[i0:i1], b[i0:i1]
        k = min(len(vv), len(bb))
        talk = _talking(vv[:k])
        if talk.any():
            out.append((a, z, (vv[:k] - bb[:k])[talk]))
    return out


def buried_lines(voice: np.ndarray, bed: np.ndarray, spans, min_db: float = 3.0, share: float = 0.4, sr: int = SR, win: float = 0.2) -> list[str]:
    """Lines whose words sit less than `min_db` over the rest of the mix, in the speech band,
    for more than `share` of the time they are sounding. A loud moment under a word now and
    then is the film's own; a line that sinks under the score for long is lost."""
    out = []
    for a, z, m in margins(voice, bed, spans, sr, win):
        if float((m < min_db).mean()) > share:
            out.append(f"{a:.1f}-{z:.1f}s voice only {float(np.median(m)):.1f} dB over the mix")
    return out


def clearing_dip(voice: np.ndarray, bed: np.ndarray, spans, target_db: float, max_db: float = 9.0, sr: int = SR, win: float = 0.2) -> np.ndarray:
    """Extra dB to take off the bed, per sample, where a line's words would stand less than
    `target_db` over it: the mixer riding the fader a little further for a quiet line or a
    loud bar, and no further than `max_db`. Eased over each line so it never pumps."""
    n = len(bed)
    dip = np.zeros(n)
    if target_db <= 0 or max_db <= 0:
        return dip
    v, b = speech_band_db(voice, sr, win), speech_band_db(bed, sr, win)
    for a, z in spans:
        i0, i1 = int(a / win), int(np.ceil(z / win))
        vv, bb = v[i0:i1], b[i0:i1]
        k = min(len(vv), len(bb))
        talk = _talking(vv[:k])
        if not talk.any():
            continue
        m = (vv[:k] - bb[:k])[talk]
        need = float(np.clip(target_db - np.percentile(m, 30), 0.0, max_db))
        if need <= 0:
            continue
        s0, s1 = int(max(0.0, a - 0.3) * sr), min(n, int((z + 0.5) * sr))
        ramp = np.ones(s1 - s0)
        r = min(int(0.3 * sr), len(ramp) // 3)
        if r:
            ramp[:r] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, r))
            ramp[-r:] = ramp[:r][::-1]
        dip[s0:s1] = np.maximum(dip[s0:s1], need * ramp)
    return dip
