"""Dialogue mixing: the score steps aside for the voices, the way a mixer rides the faders.

The voice track is known before the mix, so the duck looks ahead: the bed starts to dip a
moment before a line begins, holds through the short pauses inside a line, and comes back
after it. Music and ambience dip by the full depth; effects dip by only a share of it, so a
wave or a whoosh under a line is still heard. A compressor keyed on the voice (the old way)
clamped everything 15 dB within 60 ms of each line, which the ear hears as the sound cutting
out.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import soundfile as sf

from .dsp import SR, hp

BEDS = ("music", "ambience")
EFFECTS = ("sfx", "reverb")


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


def mix_under_voice(stems: dict[str, np.ndarray], voice: np.ndarray, depth_db: float = 9.0, effects_share: float = 0.4, sr: int = SR) -> np.ndarray:
    """Stereo mix of the score's stems with the voice on top: beds dip `depth_db` under
    speech, effects `effects_share` of that."""
    n = max(len(x) for x in stems.values())
    v = voice if voice.ndim == 2 else voice[:, None].repeat(2, axis=1)
    v = np.pad(v, ((0, max(0, n - len(v))), (0, 0)))[:n]
    env = duck_envelope(n, speech_spans(v, sr), sr)
    out = np.zeros((n, 2))
    for name, x in stems.items():
        x = np.pad(x, ((0, n - len(x)), (0, 0)))
        share = 1.0 if name in BEDS else effects_share if name in EFFECTS else 1.0
        out += x * (10.0 ** (-depth_db * share * env / 20.0))[:, None]
    return hp(out, 28, 2) + v


def premix_voice(stems_dir: Path, voice_wav: Path, out_wav: Path, depth_db: float = 9.0, effects_share: float = 0.4) -> dict:
    """Read the score's stems and the voice track, mix them (see mix_under_voice) and write
    a 48 kHz float WAV the length of the score. Returns the speech spans it ducked under."""
    stems = {}
    for p in sorted(Path(stems_dir).glob("*.wav")):
        x, sr = sf.read(str(p), always_2d=True)
        if sr != SR:
            raise ValueError(f"{p.name} is {sr} Hz, want {SR}")
        stems[p.stem] = x[:, :2] if x.shape[1] >= 2 else x.repeat(2, axis=1)
    if not stems:
        raise FileNotFoundError(f"no stems in {stems_dir}")
    v, sr = sf.read(str(voice_wav), always_2d=True)
    if sr != SR:
        raise ValueError(f"voice track is {sr} Hz, want {SR}")
    mix = mix_under_voice(stems, v, depth_db, effects_share)
    peak = float(np.abs(mix).max()) or 1.0
    if peak > 0.98:
        mix *= 0.98 / peak  # loudness is set by the master; only keep the file from clipping
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav), mix.astype(np.float32), SR, subtype="FLOAT")
    return {"speech": [[round(a, 2), round(b, 2)] for a, b in speech_spans(v)], "depth_db": depth_db, "effects_share": effects_share}
