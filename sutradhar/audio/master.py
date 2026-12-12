"""Mastering: optional voiceover with sidechain ducking, gentle glue compression,
static gain to the loudness target, and a 4x-oversampled peak limiter (FFmpeg).

Targets are the arguments of :func:`master`: -14 LUFS integrated and
<= -1.5 dBTP, 48 kHz stereo 16-bit.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

COMP = "acompressor=threshold=-18dB:ratio=1.6:attack=30:release=350:makeup=2"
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


def premix_voice(score_wav: Path, voice_wav: Path, out_wav: Path, ratio: float = 6.5) -> None:
    """Duck the score under the voiceover (sidechain) and sum them."""
    fc = (
        f"[1:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[v][vs];"
        f"[vs]apad[vsc];"  # the voice is usually shorter than the score: pad the key so the bed runs to the end
        f"[0:a][vsc]sidechaincompress=threshold=0.03:ratio={ratio}:attack=20:release=400[bed];"
        f"[bed][v]amix=inputs=2:normalize=0:duration=first[out]"
    )
    p = _ff(["-y", "-i", str(score_wav), "-i", str(voice_wav), "-filter_complex", fc, "-map", "[out]", "-ar", "48000", "-c:a", "pcm_s16le", str(out_wav)])
    if p.returncode:
        raise RuntimeError("voice premix failed: " + p.stderr[-400:])


def master(src: Path, out: Path, lufs: float = -14.0, true_peak: float = -1.5) -> dict:
    """Master src to out at the target loudness; returns the measured result."""
    lim = round(10 ** ((true_peak - 0.5) / 20), 3)
    limiter = LIMIT.format(lim=lim)
    gain = 0.0
    for _ in range(4):
        got = _measure_chain(src, f"{COMP},volume={gain}dB,{limiter}")
        if abs(got - lufs) < 0.15:
            break
        gain = round(gain + (lufs - got), 2)
    p = _ff(["-y", "-i", str(src), "-af", f"{COMP},volume={gain}dB,{limiter}", "-ar", "48000", "-c:a", "pcm_s16le", str(out)])
    if p.returncode:
        raise RuntimeError("mastering failed: " + p.stderr[-400:])
    res = measure(out)
    res["gain_db"] = gain
    return res


if __name__ == "__main__":  # pragma: no cover
    import sys

    print(json.dumps(master(Path(sys.argv[1]), Path(sys.argv[2])), indent=2))
