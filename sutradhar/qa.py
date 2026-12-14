"""Fail-closed checks on the finished MP4 (format, length, loudness, size, frozen or black
stretches) and the contact sheets used across the review pack."""

from __future__ import annotations

import json
import math
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

from .audio.master import measure
from .episode import EpisodeSpec

MAX_FILE_BYTES = 57_671_680  # 55 MiB: comfortably under the upload limits of the Shorts platforms


def contact_sheet(images: list[Image.Image], labels: list[str], cols: int = 6, w: int = 270) -> Image.Image:
    h = int(w * 16 / 9)
    cols = max(1, min(cols, len(images)))  # a short sheet is only as wide as its images
    rows = math.ceil(len(images) / cols)
    sheet = Image.new("RGB", (cols * w, rows * h), (10, 10, 14))
    d = ImageDraw.Draw(sheet)
    for i, (im, lab) in enumerate(zip(images, labels, strict=True)):
        x, y = (i % cols) * w, (i // cols) * h
        sheet.paste(im.convert("RGB").resize((w, h)), (x, y))
        d.rectangle([x, y, x + 64, y + 22], fill=(0, 0, 0))
        d.text((x + 5, y + 5), lab, fill=(255, 255, 255))
    return sheet


def grab_frame(mp4: Path, t: float, out: Path) -> Image.Image:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(mp4), "-frames:v", "1", str(out)], check=True)
    return Image.open(out)


def _ffprobe(path: Path) -> dict:
    p = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], capture_output=True, encoding="utf-8", errors="replace"
    )
    return json.loads(p.stdout)


def _detect(path: Path, filt: str, key: str) -> list[tuple[float, float]]:
    """Spans FFmpeg's freezedetect or blackdetect reports."""
    p = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vf", filt, "-an", "-f", "null", "-"], capture_output=True, encoding="utf-8", errors="replace"
    )
    spans, start = [], None
    for line in p.stderr.splitlines():
        if f"{key}_start" in line:
            start = float(line.split(f"{key}_start:")[1].split()[0])
        if f"{key}_end" in line and start is not None:
            spans.append((start, float(line.split(f"{key}_end:")[1].split()[0])))
            start = None
    if start is not None:
        spans.append((start, float("inf")))
    return spans


def qa(spec: EpisodeSpec, mp4: Path) -> dict:
    """Check the MP4 and write output/qa_report.json and output/contact_sheet.jpg next to it."""
    info = _ffprobe(mp4)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur = float(info["format"]["duration"])
    num, den = (int(x) for x in v["r_frame_rate"].split("/"))
    loud = measure(mp4) if a else {}
    size = mp4.stat().st_size
    freezes = [(s, e) for s, e in _detect(mp4, "freezedetect=n=0.0015:d=2.5", "freeze") if (min(e, dur) - s) > 2.5]
    blacks = [(s, e) for s, e in _detect(mp4, "blackdetect=d=0.35:pix_th=0.06", "black") if s > 0.8 and e < dur - 1.7]
    checks = {
        "resolution_1080x1920": (v["width"], v["height"]) == (spec.width, spec.height),
        "fps": abs(num / den - spec.fps) < 0.01,
        "duration_matches": abs(dur - spec.duration) <= 0.15,
        "h264_yuv420p": v.get("codec_name") == "h264" and v.get("pix_fmt") == "yuv420p",
        "audio_aac_48k_stereo": bool(a) and a.get("codec_name") == "aac" and a.get("sample_rate") == "48000" and a.get("channels") == 2,
        "loudness_in_target": bool(loud) and abs(loud["lufs"] - spec.master.lufs) <= 0.5,
        "true_peak_ok": bool(loud) and loud["true_peak_dbtp"] <= spec.master.true_peak + 0.5,
        "file_size_under_55MiB": size <= MAX_FILE_BYTES,
        "no_frozen_shot_over_2_5s": not freezes,
        "no_black_gaps": not blacks,
    }
    out = mp4.parent
    adir = out.parent / "audio"
    path = adir / "score_report.json"
    score = json.loads(path.read_text(encoding="utf8")) if path.exists() else {}
    audio_metrics = {}
    if score.get("sound_version") == 2:
        from .gates.continuity import delivery

        checks["true_peak_ok"] = bool(loud) and loud["true_peak_dbtp"] <= spec.master.true_peak
        if a:
            encoded, audio_metrics = delivery(mp4, adir, score)
            checks.update(encoded)
    tmp = out / "_frames"
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir()
    n = 18
    ts = [spec.duration * (i + 0.5) / n for i in range(n)]
    ims = [grab_frame(mp4, t, tmp / f"{i:02d}.png") for i, t in enumerate(ts)]
    contact_sheet(ims, [f"{t:.1f}s" for t in ts]).save(out / "contact_sheet.jpg", quality=88)
    shutil.rmtree(tmp)
    report = {
        "slug": spec.slug,
        "passed": all(checks.values()),
        "checks": checks,
        "metrics": {
            "audio_delivery": audio_metrics,
            "duration_sec": round(dur, 3),
            "fps": round(num / den, 3),
            "size_mib": round(size / 1048576, 2),
            "loudness": loud,
            "video_kbps": round(int(info["format"].get("bit_rate", 0)) / 1000),
            "freezes": freezes,
            "black_gaps": blacks,
        },
    }
    (out / "qa_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
