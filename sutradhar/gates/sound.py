"""Sound gate: checks on the rendered pre-mix, its stems and the finished mix with the voices.
Every timeline event has its sound, declared hushes are quiet but ring out, nothing drops to
digital silence, switches off or collapses faster than sound dies in a room, no effect stops
while it is still ringing, the music bed never vanishes outside a hush, and the low end stays
in balance. The limits are settings (config.yaml `sound`), not taste: a film may still choose
a hard stop at a hush it declares as a cut (`s.silence(t0, t1, cut=True)`)."""

from __future__ import annotations

import math

import numpy as np

from ..config import config
from ..documents import Timeline
from .common import GateResult

HUSH_RING_SHARE = 0.5  # the sound before a hush may ring out over its first half; the second half is held quiet


def measure_silences(x: np.ndarray, sr: int, declared: list[tuple[float, float]], floor_db: float = -38.0) -> list[dict]:
    """RMS of each declared silence relative to the film's loud parts (95th percentile),
    measured over its held part: the first HUSH_RING_SHARE of it is where the sound that came
    before rings out, as a struck sound does in a real room (the score shapes a hush to be
    quiet by its middle, see audio/score.py hush_room_times)."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    win = int(sr * 0.05)
    n = len(mono) // win
    rms = np.sqrt((mono[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    ref = np.percentile(rms, 95)
    out = []
    for a, b in declared:
        a0 = a + HUSH_RING_SHARE * (b - a)
        seg = rms[int(a0 / 0.05) + 1 : max(int(a0 / 0.05) + 2, int(b / 0.05) - 1)]
        lvl = 20 * math.log10(float(seg.mean()) / ref + 1e-12) if len(seg) else 0.0
        out.append({"span": [a, b], "rel_db": round(lvl, 1), "ok": lvl <= floor_db + 1e-9})
    return out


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
BED_GAP_DB = -30.0  # the music stem this far under its own usual level counts as gone
BED_GAP_S = 0.4  # ...and may stay gone no longer than a held breath: the music flows on under the
# whole film, as in the reference films, where it only ever dips for a beat
MAX_HUSH_S = 0.4  # a declared silence (a hush) is a held breath, never a stop


def dead_air(x: np.ndarray, sr: int, fade_in: float = 0.3, fade_out: float = 1.8) -> list[str]:
    """Spans where the mix drops to (near) digital silence between the fades. A film is never
    truly silent: even a hush keeps room tone."""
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


def abrupt_cuts(x: np.ndarray, sr: int, fade_out: float = 1.8, stay_s: float = 0.0) -> list[str]:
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


def fast_falls(
    x: np.ndarray, sr: int, max_db_per_s: float, span_s: float = 0.3, from_db: float = -30.0, fade_out: float = 1.8, exempt: list[tuple[float, float]] = ()
) -> list[str]:
    """Places where the sound collapses faster than it dies in a room and stays down: the level
    falls more than `max_db_per_s` x `span_s` dB over `span_s` s from above `from_db`, and the
    next `span_s` s do not come back. A hall takes a second or two to fall 60 dB; a mix that
    falls 40 dB in a quarter of a second is heard as the sound being cut off, even when no
    single 10 ms step looks like a switch. Spans in `exempt` (deliberate cuts) are skipped."""
    lv, w = window_db(x, sr, 0.05)
    k = max(1, int(round(span_s / w)))
    end = len(lv) - int(fade_out / w) - 2 * k
    need = max_db_per_s * span_s
    out, last = [], -1.0
    for i in range(0, max(0, end)):
        t = i * w
        if lv[i] <= from_db or t - last < 1.0 or any(a - 0.5 <= t <= b for a, b in exempt):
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


def sound_settings() -> dict:
    return config().get("sound", {})


def music_gaps(music: np.ndarray, sr: int, silences: list[tuple[float, float]], fade_in: float = 0.3, fade_out: float = 1.8) -> list[str]:
    """Stretches where the music bed drops out (BED_GAP_DB under its median level) for longer
    than BED_GAP_S, not counting the part inside a declared silence (a hush). Music that
    vanishes for no reason reads as a broken mix."""
    lv, w = window_db(music, sr, 0.25)
    med = float(np.median(lv[lv > -120])) if (lv > -120).any() else 0.0
    gone = lv < med + BED_GAP_DB
    i0, i1 = int(fade_in / w) + 1, len(lv) - int(fade_out / w) - 1
    out, i = [], i0
    while i < i1:
        if gone[i]:
            j = i
            while j + 1 < i1 and gone[j + 1]:
                j += 1
            a, b = i * w, (j + 1) * w
            hushed = sum(max(0.0, min(b, z + 0.2) - max(a, s0 - 0.2)) for s0, z in silences if z - s0 <= MAX_HUSH_S)
            if (b - a) - hushed > BED_GAP_S:
                out.append(f"{a:.2f}-{b:.2f}s")
            i = j + 1
        else:
            i += 1
    return out


def band_balance(x: np.ndarray, sr: int) -> float:
    """Energy of 20-120 Hz minus energy of 120-8000 Hz, in dB (synth scores run bass-heavy)."""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    f = np.fft.rfftfreq(len(mono), 1 / sr)
    low = spec[(f >= 20) & (f < 120)].sum()
    rest = spec[(f >= 120) & (f < 8000)].sum()
    return 10 * math.log10(low / max(rest, 1e-20) + 1e-20)


def gate_sound(
    tl: Timeline,
    score_report: dict,
    premix: np.ndarray,
    sr: int,
    music: np.ndarray | None = None,
    ensemble: list[str] | None = None,
    effects: np.ndarray | None = None,
) -> GateResult:
    g = GateResult("sound")
    if ensemble is not None:
        played, declared = set(score_report.get("instruments", [])), set(ensemble)
        g.add(
            "plays_its_own_band",
            played == declared,
            f"the bible's ensemble is {sorted(declared)} but the score plays {sorted(played)}: "
            f"not declared {sorted(played - declared)}, never played {sorted(declared - played)}",
        )
    placed = [float(e["t"]) for e in score_report.get("events", []) if str(e.get("what", e.get("label", ""))).startswith("foley:")]
    # a foley hit is placed a few ms early so its transient lands on the frame; allow 15 ms
    missing = [f"{e.type}@{e.t}" for e in tl.events if not any(abs(p - e.t) <= 0.015 for p in placed)]
    g.add("every_event_has_a_sound", not missing, f"no foley for {missing[:6]}")
    sil = measure_silences(premix, sr, tl.silences)
    g.add("silences_are_silent", all(s["ok"] for s in sil), f"{sil}")
    dead = dead_air(premix, sr)
    g.add("no_dead_air", not dead, f"the mix drops to digital silence (keep room tone under a hush): {dead[:6]}")
    cuts = abrupt_cuts(premix, sr)
    g.add("no_abrupt_cuts", not cuts, f"sound switched off instead of fading or ringing out: {cuts[:6]}")
    _falls(g, premix, sr, score_report)
    if effects is not None:
        stops = stops_while_ringing(effects, sr)
        g.add("effects_ring_out", not stops, f"an effect stops dead while still ringing (give the sound a release or a longer tail): {stops[:6]}")
    if music is not None:
        gaps = music_gaps(music, sr, tl.silences)
        g.add("music_bed_continuous", not gaps, f"the music drops out outside a declared hush: {gaps[:6]}")
    bb = band_balance(premix, sr)
    g.add("low_end_balanced", bb <= 0.0, f"20-120 Hz is {bb:+.1f} dB against the rest, want <= 0")
    return g


def _cut_hushes(score_report: dict) -> list[tuple[float, float]]:
    return [tuple(h["span"]) for h in score_report.get("hushes", []) if h.get("cut")]


def _falls(g: GateResult, x: np.ndarray, sr: int, score_report: dict) -> None:
    rate = float(sound_settings().get("max_fall_db_per_s", 90.0))
    falls = fast_falls(x, sr, rate, exempt=_cut_hushes(score_report))
    g.add(
        "falls_like_a_room",
        not falls,
        f"the sound collapses faster than {rate:.0f} dB/s and stays down, heard as a cut-off "
        f"(let it ring out, lengthen the hush, or declare a deliberate cut): {falls[:6]}",
    )


def gate_mix(mix: np.ndarray, sr: int, score_report: dict, voice: np.ndarray | None = None, bed: np.ndarray | None = None) -> GateResult:
    """The finished mix, voices and all, as the viewer hears it: the voice stage and the
    master can open holes the score alone never had, so the cut checks run here too."""
    g = GateResult("mix")
    dead = dead_air(mix, sr)
    g.add("no_dead_air", not dead, f"the finished mix drops to digital silence: {dead[:6]}")
    cuts = abrupt_cuts(mix, sr, stay_s=0.2)
    exempt = _cut_hushes(score_report)
    cuts = [c for c in cuts if not any(a - 0.5 <= float(c.split("s", 1)[0]) <= b for a, b in exempt)]
    g.add("no_abrupt_cuts", not cuts, f"the finished mix switches off: {cuts[:6]}")
    _falls(g, mix, sr, score_report)
    if voice is not None and bed is not None:
        from ..audio.dialogue import buried_lines, speech_spans

        st = sound_settings()
        buried = buried_lines(voice, bed, speech_spans(voice, sr), float(st.get("min_voice_over_bed_db", 6.0)), float(st.get("buried_share", 0.25)), sr)
        g.add("voices_clear_of_the_bed", not buried, f"lines sink under the score: {buried[:6]}")
    return g
