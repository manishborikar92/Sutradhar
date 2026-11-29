#!/usr/bin/env python3
"""Deterministic pure-instrumental BGM stem generator and remastering tool.

Synthesizes and masters all 8 project-owned instrumental BGM stems inside
`assets/audio/bgm/` using only `numpy`, `soundfile`, and `ffmpeg` (no external
recordings, no speech/vocals, warm mid-range harmonics for phone speakers).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Callable

import numpy as np
import soundfile as sf

SAMPLE_RATE = 48000
CHANNELS = 2
MP3_BITRATE = "192k"
DEFAULT_DURATION_SEC = 96.0


# ---------------------------------------------------------------------------
# Low-level Pure-NumPy Musical DSP Primitives
# ---------------------------------------------------------------------------

def _midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def _fft_band_shape(
    stereo: np.ndarray,
    sr: int,
    *,
    hp_hz: float = 65.0,
    lp_hz: float = 8500.0,
) -> np.ndarray:
    """Apply smooth zero-phase high-pass and low-pass spectral shaping via rFFT."""
    n = stereo.shape[0]
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    hp = 1.0 / np.sqrt(1.0 + (hp_hz / np.maximum(freqs, 1.0)) ** 4)
    hp[0] = 0.0
    lp = 1.0 / np.sqrt(1.0 + (freqs / lp_hz) ** 4)
    gain = (hp * lp)[:, None]
    spec = np.fft.rfft(stereo, axis=0)
    return np.fft.irfft(spec * gain, n=n, axis=0)


def _apply_stereo_reverb(
    stereo: np.ndarray,
    sr: int,
    *,
    decay_sec: float = 1.4,
    wet: float = 0.28,
    seed: int = 101,
) -> np.ndarray:
    """Convolve stereo bus with a warm band-limited stereo velvet impulse response."""
    rng = np.random.default_rng(seed)
    ir_len = int(round(min(decay_sec * 2.5, 3.5) * sr))
    t = np.arange(ir_len, dtype=np.float64) / sr
    env = np.exp(-t / max(0.2, decay_sec / 3.0))
    # Gentle pre-delay (18 ms) + soft onset ramp
    pre_samples = int(0.018 * sr)
    env[:pre_samples] = 0.0
    ramp_end = min(ir_len, pre_samples + int(0.025 * sr))
    env[pre_samples:ramp_end] *= np.linspace(0.0, 1.0, ramp_end - pre_samples)

    ir = rng.standard_normal((ir_len, 2)) * env[:, None]
    ir = _fft_band_shape(ir, sr, hp_hz=180.0, lp_hz=4800.0)
    ir_energy = np.sqrt(np.mean(np.sum(ir ** 2, axis=0))) + 1e-12
    ir = ir / (ir_energy * math.sqrt(ir_len))

    n_total = stereo.shape[0] + ir_len - 1
    n_fft = 1 << (n_total - 1).bit_length()
    wet_sig = np.fft.irfft(
        np.fft.rfft(stereo, n=n_fft, axis=0) * np.fft.rfft(ir, n=n_fft, axis=0),
        n=n_fft,
        axis=0,
    )[: stereo.shape[0]]
    return (1.0 - wet) * stereo + wet * wet_sig


def _place_stereo(
    buf: np.ndarray,
    mono: np.ndarray,
    start_sec: float,
    sr: int,
    *,
    pan: float = 0.0,
    gain: float = 1.0,
) -> None:
    """Mix a mono audio event into stereo buffer with equal-power panning."""
    idx0 = int(round(start_sec * sr))
    if idx0 >= buf.shape[0] or mono.size == 0:
        return
    if idx0 < 0:
        mono = mono[-idx0:]
        idx0 = 0
    end_idx = min(buf.shape[0], idx0 + mono.size)
    seg = mono[: end_idx - idx0] * gain
    angle = (max(-1.0, min(1.0, pan)) + 1.0) * (math.pi / 4.0)
    buf[idx0:end_idx, 0] += seg * math.cos(angle)
    buf[idx0:end_idx, 1] += seg * math.sin(angle)


def _synth_tanpura_drone(
    n_samples: int,
    sr: int,
    roots_hz: list[float],
    *,
    harmonics: int = 6,
    lfo_hz: float = 0.11,
    detune_hz: float = 0.28,
    jivari_warmth: float = 0.25,
) -> np.ndarray:
    """Synthesize warm stereo harmonic tanpura/string drone with rich mid-range partials."""
    t = np.arange(n_samples, dtype=np.float64) / sr
    out = np.zeros((n_samples, 2), dtype=np.float64)
    for idx, f0 in enumerate(roots_hz):
        voice_l = np.zeros(n_samples, dtype=np.float64)
        voice_r = np.zeros(n_samples, dtype=np.float64)
        phase_off = idx * 1.37
        for h in range(1, harmonics + 1):
            amp = (1.0 / (h ** 1.28)) * (1.0 + jivari_warmth * (h in (2, 3, 4, 5)))
            mod = 0.78 + 0.22 * np.sin(2.0 * math.pi * (lfo_hz + 0.03 * h) * t + phase_off + h * 0.7)
            freq_l = f0 * h - detune_hz * (0.2 * h)
            freq_r = f0 * h + detune_hz * (0.2 * h)
            voice_l += amp * mod * np.sin(2.0 * math.pi * freq_l * t + phase_off)
            voice_r += amp * mod * np.sin(2.0 * math.pi * freq_r * t + phase_off + 0.4)
        out[:, 0] += voice_l
        out[:, 1] += voice_r
    return out / max(1.0, len(roots_hz))


def _synth_pad_progression(
    n_samples: int,
    sr: int,
    chords_hz: list[list[float]],
    chord_sec: float,
    *,
    harmonics: int = 5,
    chorus_hz: float = 0.38,
    crossfade_sec: float = 2.4,
) -> np.ndarray:
    """Render smooth crossfaded harmonic ensemble pad chords across full duration."""
    out = np.zeros((n_samples, 2), dtype=np.float64)
    step_sec = chord_sec
    xfade = min(crossfade_sec, chord_sec * 0.45)
    total_sec = n_samples / sr
    n_chords = int(math.ceil(total_sec / step_sec)) + 1

    for c_idx in range(n_chords):
        chord = chords_hz[c_idx % len(chords_hz)]
        start_sec = max(0.0, c_idx * step_sec - xfade * 0.5)
        end_sec = min(total_sec, (c_idx + 1) * step_sec + xfade * 0.5)
        if end_sec <= start_sec:
            continue
        i0 = int(round(start_sec * sr))
        i1 = int(round(end_sec * sr))
        seg_len = i1 - i0
        t_local = np.arange(seg_len, dtype=np.float64) / sr
        t_abs = t_local + start_sec

        env = np.ones(seg_len, dtype=np.float64)
        fade_n = min(seg_len // 2, int(round(xfade * sr)))
        if fade_n > 0:
            ramp = np.sin(np.linspace(0.0, math.pi / 2.0, fade_n)) ** 2
            env[:fade_n] *= ramp
            env[-fade_n:] *= ramp[::-1]

        seg_stereo = np.zeros((seg_len, 2), dtype=np.float64)
        for v_i, freq in enumerate(chord):
            for h in range(1, harmonics + 1):
                amp = 1.0 / (h ** 1.45)
                vib = 0.0012 * np.sin(2.0 * math.pi * 4.2 * t_abs + v_i)
                ph_l = 2.0 * math.pi * ((freq * h - chorus_hz * 0.5) * t_abs + vib * freq * h) + v_i * 0.9
                ph_r = 2.0 * math.pi * ((freq * h + chorus_hz * 0.5) * t_abs - vib * freq * h) + v_i * 1.4
                seg_stereo[:, 0] += amp * np.sin(ph_l)
                seg_stereo[:, 1] += amp * np.sin(ph_r)
        seg_stereo = (seg_stereo / max(1, len(chord))) * env[:, None]
        out[i0:i1] += seg_stereo
    return out


def _synth_modal_pluck(
    freq_hz: float,
    dur_sec: float,
    sr: int,
    *,
    harmonics: int = 8,
    decay_rate: float = 1.8,
    brightness: float = 0.85,
    glide_from_hz: float | None = None,
    glide_sec: float = 0.12,
) -> np.ndarray:
    """Modal plucked string (veena/sitar/harp) with optional raga meend pitch glide."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    if glide_from_hz is not None and glide_sec > 0:
        tau = glide_sec / 3.0
        freq_curve = freq_hz + (glide_from_hz - freq_hz) * np.exp(-t / max(0.01, tau))
        phase_base = 2.0 * math.pi * np.cumsum(freq_curve) / sr
    else:
        phase_base = 2.0 * math.pi * freq_hz * t

    sig = np.zeros(n, dtype=np.float64)
    for h in range(1, harmonics + 1):
        stretch = math.sqrt(1.0 + 0.00025 * (h ** 2))
        amp = (brightness ** (h - 1)) / (h ** 1.15)
        damp = np.exp(-t * (decay_rate + 0.72 * (h ** 1.35)))
        sig += amp * damp * np.sin(phase_base * h * stretch)

    attack_n = max(8, min(n, int(0.008 * sr)))
    sig[:attack_n] *= np.linspace(0.0, 1.0, attack_n)
    tail_n = max(16, min(n, int(0.06 * sr)))
    sig[-tail_n:] *= np.linspace(1.0, 0.0, tail_n)
    return sig


def _synth_flute_note(
    freq_hz: float,
    dur_sec: float,
    sr: int,
    *,
    vib_hz: float = 4.3,
    seed: int = 7,
) -> np.ndarray:
    """Warm bansuri/bamboo flute sustain note with smooth non-speech breath phrasing."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    vib_depth = 0.005 * np.clip((t - 0.35) / 0.5, 0.0, 1.0)
    inst_freq = freq_hz * (1.0 + vib_depth * np.sin(2.0 * math.pi * vib_hz * t))
    phase = 2.0 * math.pi * np.cumsum(inst_freq) / sr

    sig = 0.85 * np.sin(phase) + 0.24 * np.sin(2.0 * phase) + 0.07 * np.sin(3.0 * phase)
    rng = np.random.default_rng(seed)
    air = rng.standard_normal(n) * 0.025
    air_spec = np.fft.rfft(air)
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    bp = np.exp(-0.5 * ((freqs - freq_hz * 2.0) / max(180.0, freq_hz * 0.8)) ** 2)
    air_filtered = np.fft.irfft(air_spec * bp, n=n)
    sig = sig + air_filtered

    att = min(n // 2, int(0.32 * sr))
    rel = min(n // 2, int(0.55 * sr))
    env = np.ones(n, dtype=np.float64)
    if att > 0:
        env[:att] = np.sin(np.linspace(0.0, math.pi / 2.0, att)) ** 2
    if rel > 0:
        env[-rel:] = np.cos(np.linspace(0.0, math.pi / 2.0, rel)) ** 2
    return sig * env


def _synth_bell_strike(freq_hz: float, dur_sec: float, sr: int) -> np.ndarray:
    """Inharmonic metallic temple bell / celesta chime."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    ratios = [(1.0, 1.0, 0.85), (2.0, 0.55, 1.35), (2.756, 0.32, 1.9), (4.07, 0.16, 2.7)]
    sig = np.zeros(n, dtype=np.float64)
    for r, amp, dec in ratios:
        sig += amp * np.exp(-t * dec) * np.sin(2.0 * math.pi * freq_hz * r * t)
    att = max(4, min(n, int(0.004 * sr)))
    sig[:att] *= np.linspace(0.0, 1.0, att)
    tail = max(8, min(n, int(0.08 * sr)))
    sig[-tail:] *= np.linspace(1.0, 0.0, tail)
    return sig


def _synth_drum_hit(
    base_hz: float,
    dur_sec: float,
    sr: int,
    *,
    pitch_mult: float = 2.4,
    transient_hz: float = 900.0,
    click_amt: float = 0.28,
    seed: int = 11,
) -> np.ndarray:
    """Tuned acoustic hand/frame drum strike with upper-mid skin transient."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    freq = base_hz * (1.0 + (pitch_mult - 1.0) * np.exp(-t / 0.026))
    phase = 2.0 * math.pi * np.cumsum(freq) / sr
    body = (0.78 * np.sin(phase) + 0.32 * np.sin(2.0 * phase) * np.exp(-t / 0.09)) * np.exp(-t / 0.22)

    rng = np.random.default_rng(seed)
    burst = rng.standard_normal(n) * np.exp(-t / 0.022)
    freqs = np.fft.rfftfreq(n, d=1.0 / sr)
    bp = np.exp(-0.5 * ((freqs - transient_hz) / 420.0) ** 2)
    skin_click = np.fft.irfft(np.fft.rfft(burst) * bp, n=n)
    norm_click = skin_click / (np.max(np.abs(skin_click)) + 1e-12)

    sig = body + click_amt * norm_click
    att = max(4, min(n, int(0.003 * sr)))
    sig[:att] *= np.linspace(0.0, 1.0, att)
    tail = max(8, min(n, int(0.04 * sr)))
    sig[-tail:] *= np.linspace(1.0, 0.0, tail)
    return sig


def _calibrate_and_fade(
    stereo: np.ndarray,
    sr: int,
    *,
    target_rms_db: float = -23.2,
    ceiling_db: float = -3.0,
    fade_in_sec: float = 2.0,
    fade_out_sec: float = 3.0,
) -> np.ndarray:
    """Shape bass/treble, fade ends cleanly, calibrate RMS near -23 dBFS, and soft-limit."""
    shaped = _fft_band_shape(stereo, sr, hp_hz=68.0, lp_hz=8200.0)
    n = shaped.shape[0]

    fi_n = min(n // 4, int(round(fade_in_sec * sr)))
    fo_n = min(n // 4, int(round(fade_out_sec * sr)))
    if fi_n > 0:
        shaped[:fi_n] *= (np.sin(np.linspace(0.0, math.pi / 2.0, fi_n)) ** 2)[:, None]
    if fo_n > 0:
        shaped[-fo_n:] *= (np.cos(np.linspace(0.0, math.pi / 2.0, fo_n)) ** 2)[:, None]

    cur_rms = float(np.sqrt(np.mean(shaped ** 2))) + 1e-12
    target_rms = 10.0 ** (target_rms_db / 20.0)
    scaled = shaped * (target_rms / cur_rms)

    ceiling = 10.0 ** (ceiling_db / 20.0)
    peak = float(np.max(np.abs(scaled)))
    if peak > ceiling:
        # Smooth tanh soft limiter preserving mid-range RMS without digital clipping
        drive = scaled / ceiling
        scaled = ceiling * np.tanh(drive)
        new_rms = float(np.sqrt(np.mean(scaled ** 2))) + 1e-12
        if new_rms < target_rms * 0.85:
            scaled *= min(ceiling / (float(np.max(np.abs(scaled))) + 1e-12), (target_rms * 0.92) / new_rms)

    return scaled.astype(np.float32)


# ---------------------------------------------------------------------------
# 8 Project-Owned Instrumental Stem Compositions
# ---------------------------------------------------------------------------

def _build_cosmic_mystery(dur_sec: float, sr: int) -> np.ndarray:
    """D Dorian cosmic tanpura, glass shimmer pad, and celestial chimes."""
    n = int(round(dur_sec * sr))
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(38), _midi_to_hz(45), _midi_to_hz(50)], harmonics=6, lfo_hz=0.09)
    chords = [
        [_midi_to_hz(m) for m in (50, 57, 60, 64)],  # Dm9
        [_midi_to_hz(m) for m in (48, 55, 60, 62)],  # Csus2
        [_midi_to_hz(m) for m in (46, 53, 57, 60)],  # Bbmaj7
        [_midi_to_hz(m) for m in (45, 52, 57, 60)],  # Am7
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=8.0, harmonics=5, chorus_hz=0.32)
    mix = 0.42 * drone + 0.58 * pad

    scale = [62, 65, 69, 72, 74, 76, 79, 81]
    rng = np.random.default_rng(1001)
    t_cur = 1.6
    step_idx = 0
    while t_cur < dur_sec - 3.5:
        midi = scale[(step_idx * 3 + int(rng.integers(0, 3))) % len(scale)]
        chime = _synth_bell_strike(_midi_to_hz(midi), 3.4, sr)
        pan = -0.45 if step_idx % 2 == 0 else 0.45
        _place_stereo(mix, chime, t_cur, sr, pan=pan, gain=0.14)
        if step_idx % 3 == 0:
            pluck = _synth_modal_pluck(_midi_to_hz(midi - 12), 2.8, sr, decay_rate=1.3, brightness=0.8)
            _place_stereo(mix, pluck, t_cur + 0.65, sr, pan=-pan * 0.6, gain=0.18)
        t_cur += 2.4 + (0.6 if step_idx % 2 else 0.0)
        step_idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=1.9, wet=0.34, seed=11)
    return _calibrate_and_fade(wet, sr, target_rms_db=-23.5)


def _build_dramatic_mythology(dur_sec: float, sr: int) -> np.ndarray:
    """C Raga Bhairav epic brass/strings ensemble with 60 BPM dundubhi drum pulse."""
    n = int(round(dur_sec * sr))
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(36), _midi_to_hz(43), _midi_to_hz(48)], harmonics=7, lfo_hz=0.13)
    chords = [
        [_midi_to_hz(m) for m in (48, 55, 60, 64)],  # C major power/epic
        [_midi_to_hz(m) for m in (49, 56, 61, 65)],  # Db tension lift
        [_midi_to_hz(m) for m in (44, 51, 56, 60)],  # Abmaj7
        [_midi_to_hz(m) for m in (43, 50, 55, 59)],  # G dramatic resolve
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=6.0, harmonics=6, chorus_hz=0.45)
    mix = 0.36 * drone + 0.64 * pad

    # 60 BPM epic dundubhi pulse
    beat_sec = 1.0
    t_cur = 1.0
    b_idx = 0
    while t_cur < dur_sec - 2.5:
        is_down = (b_idx % 4 == 0)
        hit = _synth_drum_hit(
            62.0 if is_down else 78.0,
            0.55,
            sr,
            pitch_mult=2.5 if is_down else 1.8,
            transient_hz=880.0,
            click_amt=0.34 if is_down else 0.22,
            seed=200 + (b_idx % 8),
        )
        _place_stereo(mix, hit, t_cur, sr, pan=0.0 if is_down else (0.18 if b_idx % 2 else -0.18), gain=0.46 if is_down else 0.25)
        if b_idx % 4 == 2:
            # Double-tap anticipation
            tap = _synth_drum_hit(92.0, 0.35, sr, pitch_mult=1.6, transient_hz=1100.0, click_amt=0.28, seed=220 + (b_idx % 5))
            _place_stereo(mix, tap, t_cur + 0.5, sr, pan=-0.22, gain=0.22)
        t_cur += beat_sec
        b_idx += 1

    # Epic melodic brass-string motif
    motif = [60, 61, 64, 67, 68, 67, 64, 60]
    t_mel = 2.0
    m_idx = 0
    while t_mel < dur_sec - 4.0:
        note = motif[m_idx % len(motif)]
        pluck = _synth_modal_pluck(_midi_to_hz(note), 2.5, sr, harmonics=7, decay_rate=1.4, brightness=0.88)
        _place_stereo(mix, pluck, t_mel, sr, pan=0.25 if m_idx % 2 == 0 else -0.25, gain=0.22)
        t_mel += 3.0
        m_idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=1.5, wet=0.28, seed=22)
    return _calibrate_and_fade(wet, sr, target_rms_db=-22.5)


def _build_sorrow_tragedy(dur_sec: float, sr: int) -> np.ndarray:
    """A Natural Minor poignant mid-range string ensemble & gentle harp plucks."""
    n = int(round(dur_sec * sr))
    # Mid-range cello/sarangi harmonic support so phone speakers reproduce cleanly
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(45), _midi_to_hz(52), _midi_to_hz(57)], harmonics=6, lfo_hz=0.08, jivari_warmth=0.35)
    chords = [
        [_midi_to_hz(m) for m in (57, 60, 64, 69)],  # Am
        [_midi_to_hz(m) for m in (53, 57, 60, 64)],  # Fmaj7
        [_midi_to_hz(m) for m in (55, 59, 62, 67)],  # G6
        [_midi_to_hz(m) for m in (52, 55, 59, 64)],  # Em
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=8.0, harmonics=6, chorus_hz=0.30)
    mix = 0.38 * drone + 0.54 * pad

    # Poignant slow legato flute/sarangi-like long phrases + delicate harp plucks
    elegy_notes = [69, 67, 65, 64, 60, 62, 64, 69]
    t_cur = 2.0
    idx = 0
    while t_cur < dur_sec - 4.5:
        midi = elegy_notes[idx % len(elegy_notes)]
        flute = _synth_flute_note(_midi_to_hz(midi), 3.8, sr, vib_hz=4.4, seed=300 + idx)
        _place_stereo(mix, flute, t_cur, sr, pan=-0.15 if idx % 2 == 0 else 0.15, gain=0.24)
        arp_a = _synth_modal_pluck(_midi_to_hz(midi - 12), 2.4, sr, decay_rate=1.6, brightness=0.72)
        arp_b = _synth_modal_pluck(_midi_to_hz(midi - 5), 2.2, sr, decay_rate=1.7, brightness=0.70)
        _place_stereo(mix, arp_a, t_cur + 0.2, sr, pan=-0.38, gain=0.18)
        _place_stereo(mix, arp_b, t_cur + 1.4, sr, pan=0.38, gain=0.16)
        t_cur += 4.0
        idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=1.8, wet=0.33, seed=33)
    return _calibrate_and_fade(wet, sr, target_rms_db=-23.5)


def _build_tense_confrontation(dur_sec: float, sr: int) -> np.ndarray:
    """E Phrygian Dominant rhythmic ostinato with upper-mid harmonic grit."""
    n = int(round(dur_sec * sr))
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(40), _midi_to_hz(47), _midi_to_hz(52)], harmonics=7, lfo_hz=0.17, jivari_warmth=0.45)
    chords = [
        [_midi_to_hz(m) for m in (52, 56, 59, 62)],  # E7
        [_midi_to_hz(m) for m in (53, 57, 60, 64)],  # Fmaj7(#11 feel)
        [_midi_to_hz(m) for m in (50, 53, 57, 62)],  # Dm
        [_midi_to_hz(m) for m in (52, 53, 56, 59)],  # E Phrygian clash
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=6.0, harmonics=6, chorus_hz=0.52)
    mix = 0.36 * drone + 0.48 * pad

    # 100 BPM (0.6s) driving rhythmic ostinato + upper-mid percussion ticks
    step_sec = 0.6
    t_cur = 0.6
    s_idx = 0
    ostinato = [52, 53, 56, 59, 56, 53, 52, 50]
    while t_cur < dur_sec - 2.0:
        accent = (s_idx % 4 == 0)
        drum = _synth_drum_hit(
            74.0 if accent else 118.0,
            0.35,
            sr,
            pitch_mult=2.1 if accent else 1.5,
            transient_hz=1450.0 if accent else 1900.0,
            click_amt=0.45 if accent else 0.36,
            seed=400 + (s_idx % 12),
        )
        _place_stereo(mix, drum, t_cur, sr, pan=0.0 if accent else (0.30 if s_idx % 2 else -0.30), gain=0.42 if accent else 0.24)
        if s_idx % 2 == 0:
            midi = ostinato[(s_idx // 2) % len(ostinato)] + (12 if (s_idx // 8) % 2 else 0)
            pluck = _synth_modal_pluck(_midi_to_hz(midi), 0.9, sr, harmonics=8, decay_rate=3.0, brightness=0.92)
            _place_stereo(mix, pluck, t_cur, sr, pan=-0.22 if (s_idx // 2) % 2 else 0.22, gain=0.22)
        t_cur += step_sec
        s_idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=1.1, wet=0.24, seed=44)
    return _calibrate_and_fade(wet, sr, target_rms_db=-22.5)


def _build_serene_devotional(dur_sec: float, sr: int) -> np.ndarray:
    """G Raga Yaman warm plucked veena phrases, tanpura, and gentle bansuri."""
    n = int(round(dur_sec * sr))
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(43), _midi_to_hz(50), _midi_to_hz(55)], harmonics=6, lfo_hz=0.08, jivari_warmth=0.4)
    chords = [
        [_midi_to_hz(m) for m in (55, 59, 62, 66)],  # Gmaj7
        [_midi_to_hz(m) for m in (57, 61, 64, 69)],  # A6
        [_midi_to_hz(m) for m in (54, 57, 62, 66)],  # D/F#
        [_midi_to_hz(m) for m in (55, 59, 62, 67)],  # G
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=8.0, harmonics=4, chorus_hz=0.24)
    mix = 0.42 * drone + 0.42 * pad

    # Raga Yaman ascending/descending plucked veena motif (Ni Re Ga Ma# Dha Ni Sa)
    yaman_phrase = [66, 69, 71, 73, 74, 71, 69, 67, 66, 62, 64, 67]
    t_cur = 1.5
    p_idx = 0
    while t_cur < dur_sec - 3.5:
        midi = yaman_phrase[p_idx % len(yaman_phrase)]
        prev_midi = yaman_phrase[(p_idx - 1) % len(yaman_phrase)]
        glide = _midi_to_hz(prev_midi) if p_idx % 3 == 1 else None
        veena = _synth_modal_pluck(
            _midi_to_hz(midi),
            2.3,
            sr,
            harmonics=8,
            decay_rate=1.6,
            brightness=0.84,
            glide_from_hz=glide,
            glide_sec=0.14,
        )
        _place_stereo(mix, veena, t_cur, sr, pan=-0.18 if p_idx % 2 == 0 else 0.18, gain=0.28)
        if p_idx % 4 == 0:
            flute = _synth_flute_note(_midi_to_hz(midi), 3.6, sr, vib_hz=4.0, seed=500 + p_idx)
            _place_stereo(mix, flute, t_cur + 0.8, sr, pan=0.22, gain=0.18)
        t_cur += 2.0
        p_idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=1.6, wet=0.30, seed=55)
    return _calibrate_and_fade(wet, sr, target_rms_db=-23.5)


def _build_heroic_history(dur_sec: float, sr: int) -> np.ndarray:
    """D Raga Bilawal/Lydian regal march with mridangam pulse & noble fifths."""
    n = int(round(dur_sec * sr))
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(38), _midi_to_hz(45), _midi_to_hz(50)], harmonics=7, lfo_hz=0.12)
    chords = [
        [_midi_to_hz(m) for m in (50, 57, 62, 66)],  # D major
        [_midi_to_hz(m) for m in (52, 57, 64, 68)],  # E / Lydian lift
        [_midi_to_hz(m) for m in (55, 62, 67, 71)],  # Gmaj7
        [_midi_to_hz(m) for m in (45, 52, 57, 61)],  # A major
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=6.0, harmonics=6, chorus_hz=0.38)
    mix = 0.34 * drone + 0.58 * pad

    # 90 BPM (0.6667s) stately royal march
    beat = 2.0 / 3.0
    t_cur = 1.0
    b_idx = 0
    march_notes = [62, 69, 67, 66, 64, 62, 66, 69]
    while t_cur < dur_sec - 2.5:
        is_down = (b_idx % 4 == 0)
        is_half = (b_idx % 2 == 0)
        if is_half:
            hit = _synth_drum_hit(
                68.0 if is_down else 96.0,
                0.45,
                sr,
                pitch_mult=2.2 if is_down else 1.6,
                transient_hz=1150.0,
                click_amt=0.35 if is_down else 0.25,
                seed=600 + (b_idx % 8),
            )
            _place_stereo(mix, hit, t_cur, sr, pan=0.0 if is_down else 0.2, gain=0.40 if is_down else 0.22)
        if b_idx % 3 == 0:
            midi = march_notes[(b_idx // 3) % len(march_notes)]
            pluck = _synth_modal_pluck(_midi_to_hz(midi), 2.1, sr, harmonics=8, decay_rate=1.5, brightness=0.88)
            _place_stereo(mix, pluck, t_cur, sr, pan=-0.24 if (b_idx // 3) % 2 else 0.24, gain=0.25)
        t_cur += beat
        b_idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=1.4, wet=0.26, seed=66)
    return _calibrate_and_fade(wet, sr, target_rms_db=-22.8)


def _build_wonder_discovery(dur_sec: float, sr: int) -> np.ndarray:
    """F Lydian luminous harmonic pad with cascading bell-harp arpeggios."""
    n = int(round(dur_sec * sr))
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(41), _midi_to_hz(48), _midi_to_hz(53)], harmonics=6, lfo_hz=0.10)
    chords = [
        [_midi_to_hz(m) for m in (53, 57, 60, 64)],  # Fmaj7
        [_midi_to_hz(m) for m in (55, 59, 62, 67)],  # G6
        [_midi_to_hz(m) for m in (57, 60, 64, 69)],  # Am7
        [_midi_to_hz(m) for m in (52, 55, 60, 64)],  # C/E
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=8.0, harmonics=5, chorus_hz=0.34)
    mix = 0.34 * drone + 0.56 * pad

    # 75 BPM (0.8s) bright cascading Lydian arpeggio
    arp = [65, 72, 69, 71, 76, 72, 67, 74]
    step_sec = 0.8
    t_cur = 1.2
    a_idx = 0
    while t_cur < dur_sec - 3.0:
        midi = arp[a_idx % len(arp)]
        pan = -0.45 + 0.9 * ((a_idx % 4) / 3.0)
        pluck = _synth_modal_pluck(_midi_to_hz(midi), 1.8, sr, harmonics=7, decay_rate=1.9, brightness=0.86)
        _place_stereo(mix, pluck, t_cur, sr, pan=pan, gain=0.19)
        if a_idx % 4 == 0:
            bell = _synth_bell_strike(_midi_to_hz(midi + 12), 2.8, sr)
            _place_stereo(mix, bell, t_cur, sr, pan=-pan * 0.5, gain=0.11)
        t_cur += step_sec
        a_idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=1.7, wet=0.32, seed=77)
    return _calibrate_and_fade(wet, sr, target_rms_db=-23.2)


def _build_meditative_ashram(dur_sec: float, sr: int) -> np.ndarray:
    """E Raga Kiravani contemplative tanpura resonance, temple bells & modal swells."""
    n = int(round(dur_sec * sr))
    drone = _synth_tanpura_drone(n, sr, [_midi_to_hz(40), _midi_to_hz(47), _midi_to_hz(52)], harmonics=7, lfo_hz=0.07, jivari_warmth=0.45)
    chords = [
        [_midi_to_hz(m) for m in (52, 55, 59, 64)],  # Em
        [_midi_to_hz(m) for m in (53, 57, 60, 64)],  # Fmaj7
        [_midi_to_hz(m) for m in (52, 56, 59, 63)],  # E harmonic touch
        [_midi_to_hz(m) for m in (50, 55, 59, 62)],  # G/D
    ]
    pad = _synth_pad_progression(n, sr, chords, chord_sec=10.0, harmonics=4, chorus_hz=0.22)
    mix = 0.48 * drone + 0.42 * pad

    # Sparse contemplative temple bells + gentle flute breaths
    kiravani_notes = [64, 67, 69, 71, 72, 71, 67, 64]
    t_cur = 2.5
    k_idx = 0
    while t_cur < dur_sec - 4.0:
        midi = kiravani_notes[k_idx % len(kiravani_notes)]
        if k_idx % 2 == 0:
            bell = _synth_bell_strike(_midi_to_hz(midi), 4.2, sr)
            _place_stereo(mix, bell, t_cur, sr, pan=-0.30 if k_idx % 4 == 0 else 0.30, gain=0.14)
        flute = _synth_flute_note(_midi_to_hz(midi), 4.0, sr, vib_hz=3.9, seed=800 + k_idx)
        _place_stereo(mix, flute, t_cur + 0.4, sr, pan=0.16 if k_idx % 2 == 0 else -0.16, gain=0.20)
        t_cur += 4.5
        k_idx += 1

    wet = _apply_stereo_reverb(mix, sr, decay_sec=2.0, wet=0.35, seed=88)
    return _calibrate_and_fade(wet, sr, target_rms_db=-23.8)


STEM_BUILDERS: dict[str, Callable[[float, int], np.ndarray]] = {
    "cosmic_mystery": _build_cosmic_mystery,
    "dramatic_mythology": _build_dramatic_mythology,
    "sorrow_tragedy": _build_sorrow_tragedy,
    "tense_confrontation": _build_tense_confrontation,
    "serene_devotional": _build_serene_devotional,
    "heroic_history": _build_heroic_history,
    "wonder_discovery": _build_wonder_discovery,
    "meditative_ashram": _build_meditative_ashram,
}


# ---------------------------------------------------------------------------
# Encoding & Measurement Helpers
# ---------------------------------------------------------------------------

def _encode_mp3_atomic(stereo: np.ndarray, sr: int, dest_mp3: Path) -> None:
    dest_mp3.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="sutradhar_bgm_") as td:
        wav_path = Path(td) / f"{dest_mp3.stem}.wav"
        tmp_mp3 = dest_mp3.with_suffix(".tmp.mp3")
        sf.write(str(wav_path), stereo, sr, subtype="PCM_24")
        proc = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(wav_path),
                "-map_metadata",
                "-1",
                "-ar",
                str(sr),
                "-ac",
                str(CHANNELS),
                "-c:a",
                "libmp3lame",
                "-b:a",
                MP3_BITRATE,
                str(tmp_mp3),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0 or not tmp_mp3.is_file():
            if tmp_mp3.exists():
                tmp_mp3.unlink()
            raise RuntimeError(f"ffmpeg failed encoding {dest_mp3.name}: {proc.stderr}")
        tmp_mp3.replace(dest_mp3)


def _measure_stem(mp3_path: Path, check_vad: bool = False, whisper_model: Any = None) -> dict[str, Any]:
    probe = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration,bit_rate,size:stream=sample_rate,channels",
            "-of",
            "json",
            str(mp3_path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    pdata = json.loads(probe.stdout)
    fmt = pdata["format"]
    stream = pdata["streams"][0]

    vol = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(mp3_path), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=False,
    )
    m_mean = re.search(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", vol.stderr)
    m_max = re.search(r"max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", vol.stderr)

    raw = mp3_path.read_bytes()
    info: dict[str, Any] = {
        "file": mp3_path.name,
        "duration_sec": round(float(fmt["duration"]), 2),
        "sample_rate": int(stream["sample_rate"]),
        "channels": int(stream["channels"]),
        "bitrate_kbps": int(round(int(fmt["bit_rate"]) / 1000.0)),
        "bytes": len(raw),
        "md5": hashlib.md5(raw).hexdigest(),
        "mean_volume_db": float(m_mean.group(1)) if m_mean else None,
        "max_volume_db": float(m_max.group(1)) if m_max else None,
    }
    if check_vad and whisper_model is not None:
        data, sr = sf.read(str(mp3_path), dtype="float32")
        mono = np.mean(data, axis=1) if data.ndim > 1 else data
        peak = float(np.max(np.abs(mono))) + 1e-12
        norm = (mono / peak * 0.9).astype(np.float32)
        with tempfile.TemporaryDirectory(prefix="sutradhar_vad_") as td:
            w16 = Path(td) / "vad_16k.wav"
            # Resample cleanly via ffmpeg to 16 kHz mono for Whisper VAD scan
            w_raw = Path(td) / "norm.wav"
            sf.write(str(w_raw), norm, sr, subtype="PCM_16")
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(w_raw), "-ar", "16000", "-ac", "1", str(w16)],
                check=True,
            )
            arr_16k, _ = sf.read(str(w16), dtype="float32")
            segs, _ = whisper_model.transcribe(np.ascontiguousarray(arr_16k, dtype=np.float32), vad_filter=True)
            seg_list = [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()} for s in segs]
            info["vad_speech_segments"] = seg_list
    return info


def generate_bgm_library(
    output_dir: Path,
    *,
    duration_sec: float = DEFAULT_DURATION_SEC,
    check_vad: bool = False,
) -> list[dict[str, Any]]:
    """Generate/remaster all 8 project-owned instrumental BGM stems deterministically."""
    if duration_sec < 60.0:
        raise ValueError(f"duration_sec must be >= 60.0s (got {duration_sec})")

    whisper_model = None
    if check_vad:
        from faster_whisper import WhisperModel
        from sutradhar.audio.whisper_aligner import resolve_local_whisper_model

        model_name = resolve_local_whisper_model("base", "base", quiet=True)
        whisper_model = WhisperModel(model_name, device="cpu", compute_type="int8", local_files_only=True)

    results: list[dict[str, Any]] = []
    for stem, builder in STEM_BUILDERS.items():
        stereo = builder(duration_sec, SAMPLE_RATE)
        dest = output_dir / f"{stem}.mp3"
        _encode_mp3_atomic(stereo, SAMPLE_RATE, dest)
        results.append(_measure_stem(dest, check_vad=check_vad, whisper_model=whisper_model))
    return results


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Generate pure-instrumental Sutradhar BGM library.")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "assets" / "audio" / "bgm",
        help="Destination directory for generated MP3 stems.",
    )
    parser.add_argument(
        "--duration",
        type=float,
        default=DEFAULT_DURATION_SEC,
        help="Stem duration in seconds (default: 96.0, minimum: 60.0).",
    )
    parser.add_argument(
        "--check-vad",
        action="store_true",
        help="Verify 0 speech detections on peak-normalized stems with faster-whisper VAD.",
    )
    args = parser.parse_args(argv)

    scripts_dir = Path(__file__).resolve().parent
    if str(scripts_dir) not in sys.path:
        sys.path.insert(0, str(scripts_dir))

    summary = generate_bgm_library(args.output_dir, duration_sec=args.duration, check_vad=args.check_vad)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
