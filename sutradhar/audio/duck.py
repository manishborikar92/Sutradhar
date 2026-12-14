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

from .dialogue import clearing_dip, prepare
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


def _fit(voice: np.ndarray, n: int) -> np.ndarray:
    v = voice if voice.ndim == 2 else voice[:, None].repeat(2, axis=1)
    return np.pad(v, ((0, max(0, n - len(v))), (0, 0)))[:n]


def duck_beds(stems: dict[str, np.ndarray], voice: np.ndarray, depth_db: float = 9.0, effects_share: float = 0.4, sr: int = SR) -> np.ndarray:
    """The score's stems mixed to stereo and ducked under the voice: beds dip `depth_db`
    under speech, effects `effects_share` of that. The voice itself is not in it."""
    n = max(len(x) for x in stems.values())
    env = duck_envelope(n, speech_spans(_fit(voice, n), sr), sr)
    out = np.zeros((n, 2))
    for name, x in stems.items():
        x = np.pad(x, ((0, n - len(x)), (0, 0)))
        share = 1.0 if name in BEDS else effects_share if name in EFFECTS else 1.0
        out += x * (10.0 ** (-depth_db * share * env / 20.0))[:, None]
    return hp(out, 28, 2)


def mix_under_voice(
    stems: dict[str, np.ndarray],
    voice: np.ndarray,
    depth_db: float = 9.0,
    effects_share: float = 0.4,
    sr: int = SR,
    clear_db: float = 0.0,
    clear_max_db: float = 9.0,
) -> np.ndarray:
    """Stereo mix of the score's stems with the voice on top (see duck_beds and clear_bed)."""
    bed = clear_bed(duck_beds(stems, voice, depth_db, effects_share, sr), voice, clear_db, clear_max_db, sr)
    return bed + _fit(voice, len(bed))


def clear_bed(bed: np.ndarray, voice: np.ndarray, clear_db: float, max_db: float = 9.0, sr: int = SR) -> np.ndarray:
    """Dip the bed further under any line that would not stand `clear_db` over it (see
    dialogue.clearing_dip). 0 turns it off."""
    if clear_db <= 0:
        return bed
    v = _fit(voice, len(bed))
    dip = clearing_dip(v, bed, speech_spans(v, sr), clear_db, max_db, sr)
    return bed * (10.0 ** (-dip / 20.0))[:, None]


def premix_voice(
    stems_dir: Path,
    voice_wav: Path,
    out_wav: Path,
    depth_db: float = 9.0,
    effects_share: float = 0.4,
    dialogue: dict | None = None,
    clear_db: float = 0.0,
    clear_max_db: float = 9.0,
) -> dict:
    """Read the score's stems and the voice track, prepare the voice (clarity, de-essing and
    its rooms, see dialogue.prepare, with the `dialogue` settings), mix them (see
    mix_under_voice; lines that would still not stand `clear_db` over the bed get it dipped
    further, at most `clear_max_db`) and write a 48 kHz float WAV the length of the score. The prepared voice
    and the ducked bed are written beside it (voice_mixed.wav, bed.wav) for the mix gate.
    Returns the speech spans it ducked under and the dialogue report."""
    stems = {}
    for p in sorted(Path(stems_dir).glob("*.wav")):
        if p.stem in {"music_room", "story"}:
            continue  # v2 stems left by a previous review must not colour a legacy rebuild
        x, sr = sf.read(str(p), always_2d=True)
        if sr != SR:
            raise ValueError(f"{p.name} is {sr} Hz, want {SR}")
        stems[p.stem] = x[:, :2] if x.shape[1] >= 2 else x.repeat(2, axis=1)
    if not stems:
        raise FileNotFoundError(f"no stems in {stems_dir}")
    v, sr = sf.read(str(voice_wav), always_2d=True)
    if sr != SR:
        raise ValueError(f"voice track is {sr} Hz, want {SR}")
    spans = speech_spans(v)
    v, report = prepare(v, **(dialogue or {}))
    bed = clear_bed(duck_beds(stems, v, depth_db, effects_share), v, clear_db, clear_max_db)
    v = _fit(v, len(bed))
    mix = bed + v
    peak = float(np.abs(mix).max()) or 1.0
    scale = 0.98 / peak if peak > 0.98 else 1.0  # loudness is set by the master; only keep the file from clipping
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav), (mix * scale).astype(np.float32), SR, subtype="FLOAT")
    sf.write(str(out_wav.parent / "voice_mixed.wav"), (v * scale).astype(np.float32), SR, subtype="FLOAT")
    sf.write(str(out_wav.parent / "bed.wav"), (bed * scale).astype(np.float32), SR, subtype="FLOAT")
    return {
        "speech": [[round(a, 2), round(b, 2)] for a, b in spans],
        "depth_db": depth_db,
        "effects_share": effects_share,
        "clear_db": clear_db,
        "dialogue": report,
    }
