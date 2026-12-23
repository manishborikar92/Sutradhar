"""Sound gate: is the soundtrack one continuous whole, made of the sounds the channel keeps?

Three checks carry it, each measured on the sound itself and not on what the score says it did:
`sound_never_breaks` (no dead air, no switch, no fall faster than sound dies in a room),
`background_steady` (the bed and the music never sink away from their own level) and `effects_ring_out`
(no effect stops while it is still heard). The limits are settings (config.yaml `sound`)."""

from __future__ import annotations

import math

import numpy as np

from ..config import config
from .common import GateResult


def window_db(x: np.ndarray, sr: int, win_s: float = 0.05) -> tuple[np.ndarray, float]:
    """Level of each `win_s` window in dB relative to the loud parts (95th percentile)."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    win = max(1, int(sr * win_s))
    n = len(mono) // win
    rms = np.sqrt((mono[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    ref = float(np.percentile(rms, 95)) or 1e-9
    return 20 * np.log10(rms / ref + 1e-12), win_s


DEAD_AIR_DB = -62.0  # below this (relative to the loud parts) the film has dropped out
CUT_DROP_DB = 30.0  # a fall this deep inside CUT_WINDOW_S is a switch, not a decay
CUT_WINDOW_S = 0.1
FADE_IN, FADE_OUT = 0.4, 2.6  # a film breathes in and out; between the two it never stops


def dead_air(x: np.ndarray, sr: int, fade_in: float = FADE_IN, fade_out: float = FADE_OUT) -> list[str]:
    """Spans where the mix drops to (near) digital silence between the fades. A film is never
    truly silent: the bed lies under all of it."""
    lv, w = window_db(x, sr)
    i0, i1 = int(fade_in / w) + 1, len(lv) - int(fade_out / w) - 1
    out, i = [], i0
    while i < i1:
        if lv[i] < DEAD_AIR_DB:
            j = i
            while j + 1 < i1 and lv[j + 1] < DEAD_AIR_DB:
                j += 1
            out.append(f"{i * w:.2f}-{(j + 1) * w:.2f}s at {lv[i : j + 1].min():.0f} dB")
            i = j + 1
        else:
            i += 1
    return out


def abrupt_cuts(x: np.ndarray, sr: int, fade_out: float = FADE_OUT, stay_s: float = 0.0) -> list[str]:
    """Places where the sound is switched off: the level falls more than CUT_DROP_DB within
    CUT_WINDOW_S. A struck sound or a reverb tail decays slower than that; a hard mute does
    not. With `stay_s`, only falls that stay 20+ dB down that long count: the gap between two
    spoken words drops as fast as a mute but is back within a breath. Uses 10 ms windows."""
    lv, w = window_db(x, sr, 0.01)
    k = int(round(CUT_WINDOW_S / w))
    m = int(round(stay_s / w))
    end = len(lv) - int(fade_out / w) - m
    out, last = [], -1.0
    for i in range(0, max(0, end - k)):
        drop = lv[i] - lv[i + 1 : i + k + 1].min()
        stays = m == 0 or lv[i + k : i + k + m + 1].max() < lv[i] - 20
        if lv[i] > -40 and drop > CUT_DROP_DB and stays and i * w - last > 0.5:
            out.append(f"{i * w:.2f}s falls {drop:.0f} dB in {CUT_WINDOW_S}s")
            last = i * w
    return out


def fast_falls(x: np.ndarray, sr: int, max_db_per_s: float, span_s: float = 0.3, from_db: float = -30.0, fade_out: float = FADE_OUT) -> list[str]:
    """Places where the sound collapses faster than it dies in a room and stays down: the level
    falls more than `max_db_per_s` x `span_s` dB over `span_s` s from above `from_db`, and the
    next `span_s` s do not come back. A hall takes a second or two to fall 60 dB; a mix that
    falls 40 dB in a quarter of a second is heard as the sound being cut off, even when no
    single 10 ms step looks like a switch."""
    lv, w = window_db(x, sr, 0.05)
    k = max(1, int(round(span_s / w)))
    end = len(lv) - int(fade_out / w) - 2 * k
    need = max_db_per_s * span_s
    out, last = [], -1.0
    for i in range(0, max(0, end)):
        t = i * w
        if lv[i] <= from_db or t - last < 1.0:
            continue
        fall = lv[i] - lv[i + k]
        if fall > need and lv[i + k : i + 2 * k + 1].max() < lv[i] - need:
            out.append(f"{t:.2f}s falls {fall:.0f} dB in {span_s:.2f} s ({fall / span_s:.0f} dB/s)")
            last = t
    return out


def stops_while_ringing(stem: np.ndarray, sr: int, from_db: float = -45.0, drop_db: float = 35.0) -> list[str]:
    """Places on an effects stem where a sound stops dead while still clearly audible: from
    above `from_db` (relative to the stem's loud parts) to `drop_db` lower within 20 ms. A
    struck or blown sound always rings down; a sound that ends here was cut off by the end of
    its own buffer."""
    lv, w = window_db(stem, sr, 0.01)
    out, last = [], -1.0
    for i in range(len(lv) - 2):
        if lv[i] > from_db and lv[i] - min(lv[i + 1], lv[i + 2]) > drop_db and i * w - last > 0.5:
            out.append(f"{i * w:.2f}s at {lv[i]:.0f} dB")
            last = i * w
    return out


def breaks(x: np.ndarray, sr: int, stay_s: float = 0.0) -> list[str]:
    """Every place where the sound drops out, is switched off or collapses. `stay_s`: see abrupt_cuts."""
    rate = float(config()["sound"]["max_fall_db_per_s"])
    return dead_air(x, sr) + abrupt_cuts(x, sr, stay_s=stay_s) + fast_falls(x, sr, rate)


def sinks(background: np.ndarray, sr: int, most_db: float) -> list[str]:
    """Stretches where the background lies more than `most_db` under its own usual level, read over a second."""
    lv, w = window_db(background, sr, 0.25)
    power = np.convolve(10 ** (lv / 10), np.ones(4) / 4, "same")
    lv = 10 * np.log10(power + 1e-12)
    i0, i1 = int(FADE_IN / w) + 3, len(lv) - int(FADE_OUT / w) - 3
    if i1 <= i0:
        return []
    low = lv < np.median(lv[i0:i1]) - most_db
    out, i = [], i0
    while i < i1:
        j = i
        while j < i1 and low[j]:
            j += 1
        if j > i:
            out.append(f"{i * w:.2f}-{j * w:.2f}s, {np.median(lv[i0:i1]) - lv[i:j].min():.0f} dB down")
        i = j + 1
    return out


def band_balance(x: np.ndarray, sr: int) -> float:
    """Energy of 20-120 Hz minus energy of 120-8000 Hz, in dB (synth scores run bass-heavy)."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    f = np.fft.rfftfreq(len(mono), 1 / sr)
    low = spec[(f >= 20) & (f < 120)].sum()
    rest = spec[(f >= 120) & (f < 8000)].sum()
    return 10 * math.log10(low / max(rest, 1e-20) + 1e-20)


BEDS_OWN = {"tanpura", "synth pad"}  # the bed plays these under every film; a film may name them or not


def gate_sound(report: dict, premix: np.ndarray, sr: int, *, background: np.ndarray, effects: np.ndarray, ensemble: list[str] | None = None) -> GateResult:
    """report: what Score.render says it played; background: the bed and the music together."""
    g = GateResult("sound")
    keep = config()["sound"]["keep"]
    played = set(report["instruments"])
    if ensemble is not None:
        declared = set(ensemble)
        extra, absent = sorted(played - declared), sorted(declared - played - BEDS_OWN)
        detail = f"the bible's ensemble is {sorted(declared)}: played but not declared {extra}, declared but never played {absent}"
        g.add("plays_its_own_band", not extra and not absent, detail)
    strange = sorted(played - set(keep["instruments"])) + [f"{x} (place an effect by name: s.effect)" for x in report["made_by_hand"]]
    g.add("sounds_the_channel_keeps", not strange, f"config.yaml sound.keep lists what a film may play: not {strange}")
    _continuous(g, premix, background, sr)
    stops = stops_while_ringing(effects, sr)
    g.add("effects_ring_out", not stops, f"an effect stops dead while still ringing (give the sound a longer tail): {stops[:6]}")
    bb = band_balance(premix, sr)
    g.add("low_end_balanced", bb <= 0.0, f"20-120 Hz is {bb:+.1f} dB against the rest, want <= 0")
    return g


def _continuous(g: GateResult, whole: np.ndarray, background: np.ndarray, sr: int, stay_s: float = 0.0) -> None:
    most = float(config()["sound"]["background_sinks_at_most_db"])
    found = breaks(whole, sr, stay_s) + (breaks(background, sr) if background is not whole else [])
    g.add("sound_never_breaks", not found, f"the sound stops, switches off or collapses: {found[:6]}")
    low = sinks(background, sr, most)
    g.add("background_steady", not low, f"the bed and the music sink more than {most:.0f} dB under their own level: {low[:6]}")


def gate_mix(mix: np.ndarray, sr: int, voice: np.ndarray | None = None, bed: np.ndarray | None = None) -> GateResult:
    """The finished mix, voice and all, as the viewer hears it. bed: everything under the voice."""
    g = GateResult("mix")
    _continuous(g, mix, mix if bed is None else bed, sr, stay_s=0.2)
    if voice is not None and bed is not None:
        from ..audio.dialogue import buried_lines, speech_spans

        st = config()["sound"]
        buried = buried_lines(voice, bed, speech_spans(voice, sr), float(st["min_voice_over_bed_db"]), float(st["buried_share"]), sr)
        g.add("voices_clear_of_the_bed", not buried, f"lines sink under the score: {buried[:6]}")
    return g
