"""Mastering: one fixed gain to the loudness target and a 4x-oversampled peak limiter (FFmpeg). There is
no compressor: it would turn the background up in every breath of the voice.

Targets are the arguments of :func:`master`: -14 LUFS integrated and
<= -1.5 dBTP, 48 kHz stereo 16-bit.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

LIMIT = "aresample=192000,alimiter=limit={lim}:attack=2:release=80:level=disabled,aresample=48000"


def _ff(args: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], capture_output=True, encoding="utf-8", errors="replace")


def measure(path: Path) -> dict:
    """Integrated loudness, true peak and LRA of a file (FFmpeg ebur128)."""
    p = _ff(["-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"])
    tail = p.stderr[p.stderr.rfind("Summary:") :]

    def grab(label):
        m = re.search(label + r":\s+(-?[\d.]+|-inf)", tail)
        return float(m.group(1)) if m and m.group(1) != "-inf" else float("-inf")

    return {"lufs": grab("I"), "true_peak_dbtp": grab("Peak"), "lra": grab("LRA")}


def _measure_chain(src: Path, chain: str) -> float:
    p = _ff(["-i", str(src), "-af", chain + ",ebur128", "-f", "null", "-"])
    tail = p.stderr[p.stderr.rfind("Summary:") :]
    m = re.search(r"I:\s+(-?[\d.]+)", tail)
    if not m:
        raise RuntimeError("loudness measurement failed: " + p.stderr[-400:])
    return float(m.group(1))


def delivered(path: Path) -> float:
    """The true peak of a track once it is the AAC the film carries (theatre/render.mjs): the encoder rounds
    waves off, and a sharp one can come back higher than it went in."""
    aac = path.with_suffix(".delivered.m4a")
    try:
        p = _ff(["-y", "-i", str(path), "-c:a", "aac", "-b:a", "256k", str(aac)])
        if p.returncode:
            raise RuntimeError("encoding failed: " + p.stderr[-400:])
        return measure(aac)["true_peak_dbtp"]
    finally:
        aac.unlink(missing_ok=True)


def master(src: Path, out: Path, lufs: float = -14.0, true_peak: float = -1.5) -> dict:
    """Master src to out at the target loudness; returns the measured result. The peak is held as the
    viewer gets it: where the encoder overshoots, the limiter comes down by as much."""
    ceiling, gain = true_peak - 0.5, 0.0
    for _ in range(4):
        limiter = LIMIT.format(lim=round(10 ** (ceiling / 20), 3))
        for _ in range(4):
            got = _measure_chain(src, f"volume={gain}dB,{limiter}")
            if abs(got - lufs) < 0.15:
                break
            gain = round(gain + (lufs - got), 2)
        p = _ff(["-y", "-i", str(src), "-af", f"volume={gain}dB,{limiter}", "-ar", "48000", "-c:a", "pcm_s16le", str(out)])
        if p.returncode:
            raise RuntimeError("mastering failed: " + p.stderr[-400:])
        over = (peak := delivered(out)) - true_peak
        if over <= 0:
            break
        ceiling -= over + 0.1
    return {**measure(out), "gain_db": gain, "delivered_peak_dbtp": peak}


if __name__ == "__main__":  # pragma: no cover
    import sys

    print(json.dumps(master(Path(sys.argv[1]), Path(sys.argv[2])), indent=2))
