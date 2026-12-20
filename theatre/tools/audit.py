"""Measure a finished film the way a viewer feels it, and compare it with reference films.

    .venv/bin/python theatre/tools/audit.py build/.../film.mp4 [--ref a.mp4 --ref b.mp4] [--json out.json]

What it measures (picture sampled at 10 fps on a 72x128 grey thumbnail, sound at 16 kHz mono):

- motion: how much the picture changes frame to frame (median, and the share of near-still
  frames). The reference films never hold still: the camera drifts, figures breathe, dust floats.
- cuts: picture changes (cuts and quick dissolves) and the time between them.
- walls: how much of the film is boxed in by a wall or drape down both sides of the frame, which
  the references never do outside their curtain call.
- music gaps: stretches where the low band of the mix (the music bed) drops away for more than
  0.4 s, other than the very end.
- narration pace: syllable-like peaks per second in the speech band of the mix.

With --ref, each number is shown beside the references' range and flagged when it falls outside
it by more than the tolerance. The film passes when nothing is flagged.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys

import numpy as np

FPS, TW, TH = 10, 72, 128
SR = 16000


def frames(path: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={FPS},scale={TW}:{TH},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True
    ).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, TH, TW).astype(np.float32)


def audio(path: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def picture(a: np.ndarray) -> dict:
    d = np.abs(np.diff(a, axis=0)).mean(axis=(1, 2))
    cuts = []
    for i, x in enumerate(d):
        loc = np.median(d[max(0, i - 10) : i + 10])
        if x > 10 and x > 4 * max(loc, 0.5) and (not cuts or i - cuts[-1] > 3):
            cuts.append(i)
    ts = [(i + 1) / FPS for i in cuts]
    shots = np.diff([0.0, *ts, len(a) / FPS])
    return {
        "duration_s": round(len(a) / FPS, 1),
        "motion_median": round(float(np.median(d)), 2),
        "still_share": round(float((d < 1.0).mean()), 3),
        "cuts": len(ts),
        "shot_median_s": round(float(np.median(shots)), 2),
    }


def walls(path: str) -> dict:
    """The share of the film boxed in by walls: frames (2 a second, 270x480) with a vertical edge
    running most of the frame's height in both the left and the right 15% of the frame, the inner
    edge of a drape or wall on each side. The references have none; a curtain call may."""
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vf", "fps=2,scale=270:480,format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True
    ).stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, 480, 270).astype(np.float32)
    band = int(270 * 0.15)
    hits = 0
    for f in a:
        prof = (np.abs(np.diff(f, axis=1)) > 18).mean(0)
        hits += prof[:band].max() > 0.6 and prof[-band:].max() > 0.6
    return {"walled_share": round(hits / max(1, len(a)), 3)}


def sound(x: np.ndarray) -> dict:
    from scipy.signal import butter, find_peaks, sosfilt

    n = SR // 10
    k = len(x) // n
    low = sosfilt(butter(4, 500, "lowpass", fs=SR, output="sos"), x)
    lv = 20 * np.log10(np.sqrt((low[: k * n].reshape(k, n) ** 2).mean(1)) + 1e-9)
    gaps, s = [], None
    for i, quiet in enumerate(lv < -48):
        if quiet and s is None:
            s = i
        if not quiet and s is not None:
            if i - s >= 5 and i < k - 20:
                gaps.append([round(s / 10, 1), round(i / 10, 1)])
            s = None
    y = sosfilt(butter(4, [400, 2500], "bandpass", fs=SR, output="sos"), x)
    env = 20 * np.log10(np.sqrt(np.convolve(y**2, np.ones(800) / 800, "same"))[::160] + 1e-6)
    pk, _ = find_peaks(np.convolve(env, np.ones(5) / 5, "same"), prominence=4, distance=8)
    return {"music_gaps": gaps, "syllables_per_s": round(len(pk) / (len(x) / SR), 2)}


def measure(path: str) -> dict:
    return picture(frames(path)) | walls(path) | sound(audio(path))


# what to compare, and how far outside the references' range is still fine
CHECKS = {
    "motion_median": ("low", 0.7),  # at least 70% of the references' lowest
    "still_share": ("high", 1.5),  # at most 1.5x the references' highest
    "shot_median_s": ("high", 1.6),
    "walled_share": ("abs", 0.08),  # walls in more than a curtain call's worth of the film
    "syllables_per_s": ("low", 0.88),
}


def compare(film: dict, refs: list[dict]) -> list[str]:
    flags = []
    for key, (kind, tol) in CHECKS.items():
        vals = [r[key] for r in refs] if refs else []
        v = film[key]
        if kind == "abs":
            if v > tol:
                flags.append(f"{key} {v} > {tol}")
        elif vals and kind == "low" and v < min(vals) * tol:
            flags.append(f"{key} {v} < {tol:.0%} of the references' lowest {min(vals)}")
        elif vals and kind == "high" and v > max(vals) * tol:
            flags.append(f"{key} {v} > {tol}x the references' highest {max(vals)}")
    if film["music_gaps"]:
        flags.append(f"music drops out: {film['music_gaps'][:6]}")
    return flags


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("film")
    ap.add_argument("--ref", action="append", default=[])
    ap.add_argument("--json")
    a = ap.parse_args(argv)
    film = measure(a.film)
    refs = [measure(r) for r in a.ref]
    flags = compare(film, refs)
    out = {"film": film, "references": refs, "flags": flags, "passed": not flags}
    print(json.dumps(out, indent=2, ensure_ascii=False))
    if a.json:
        with open(a.json, "w", encoding="utf-8") as fh:
            json.dump(out, fh, indent=2, ensure_ascii=False)
    return 0 if not flags else 1


if __name__ == "__main__":
    sys.exit(main())
