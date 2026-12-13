"""The viewing pack a critique round's critics and blind viewer work from.

`python -m sutradhar critique pack <slug> --out <dir>` writes, from the rendered film:

    <slug>.mp4               the film
    raw/f_001.jpg ...        frames at 2 a second (frame n is at 0.25 + 0.5 * (n - 1) s)
    sheet_1.jpg ...          the frames in numbered sheets of 24
    strip_<moment>.jpg       six frames across each moment of the story model
    contact_sheet.jpg        the QA contact sheet
    sounds.txt               every sound with its time, and how loud each effect plays: its peak
                             on the effects stem and how far above or below the music it sits,
                             so a critic reading the list hears what a viewer hears (a soft cue
                             under the music is marked as such, not listed like a loud one)

Nothing in the pack names a fault or a fix; the critics find those.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

W, H = 270, 480
WINDOW = 0.35  # seconds of sound read after each cue
UNDER = 6.0  # dB under the music that a cue reads as soft


def _sheet(frames: list[Path], times: list[float], cols: int, path: Path) -> None:
    rows = (len(frames) + cols - 1) // cols
    im = Image.new("RGB", (W * cols, H * rows), "black")
    d = ImageDraw.Draw(im)
    for i, (f, t) in enumerate(zip(frames, times, strict=False)):
        x, y = W * (i % cols), H * (i // cols)
        im.paste(Image.open(f).resize((W, H)), (x, y))
        d.rectangle([x, y, x + 64, y + 20], fill="black")
        d.text((x + 4, y + 4), f"{t:.2f}s", fill="white")
    im.save(path, quality=88)


def _grab(mp4: Path, t: float, path: Path) -> None:
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{t:.3f}", "-i", str(mp4), "-frames:v", "1", "-vf", f"scale={W}:{H}", str(path)], check=True)


def _peak(x: np.ndarray, sr: int, t: float, span: float = WINDOW) -> float:
    s = x[max(0, int(t * sr)) : max(0, int((t + span) * sr))]
    return float(20 * np.log10(np.abs(s).max() + 1e-9)) if len(s) else -200.0


def sound_lines(events: list[dict], stems: Path) -> list[str]:
    """One line per sound: time, bus, what, and for an effect its level against the music."""
    sfx = mus = None
    if (stems / "sfx.wav").exists() and (stems / "music.wav").exists():
        import soundfile as sf

        def mono(p):
            x, sr = sf.read(str(p))
            return (x if x.ndim == 1 else x.mean(axis=1)), sr

        sfx, mus = mono(stems / "sfx.wav"), mono(stems / "music.wav")
    out = []
    seen: dict[tuple, int] = {}
    for e in events:  # the same sound twice at once (two people stepping) is one line, "x2"
        k = (round(e["t"], 3), e["bus"], e["what"])
        seen[k] = seen.get(k, 0) + 1
    events = [{"t": k[0], "bus": k[1], "what": k[2], "n": n} for k, n in seen.items()]
    events = sorted(events, key=lambda e: e["t"])
    starts = [e["t"] for e in events if e["bus"] == "sfx"]
    for e in events:
        line = f"{e['t']:6.2f}s  {e['bus']:<6} {e['what']}" + (f" x{e['n']}" if e["n"] > 1 else "")
        if e["bus"] == "sfx" and sfx is not None:
            # read only up to the next effect, so a run of quick steps is not each read as the loudest
            nxt = [s for s in starts if s > e["t"] + 1e-6]
            span = min(WINDOW, (nxt[0] - e["t"]) if nxt else WINDOW)
            a, b = _peak(sfx[0], sfx[1], e["t"], span), _peak(mus[0], mus[1], e["t"], span)
            if b < -60:
                line += f"   peak {a:.0f} dB, no music under it"
            else:
                rel = a - b
                feel = "soft, under the music" if rel <= -UNDER else "level with the music" if rel < UNDER else "above the music"
                line += f"   peak {a:.0f} dB, {rel:+.0f} dB against the music ({feel})"
        out.append(line)
    return out


def build(root: Path, slug: str, out: Path) -> Path:
    from ..paths import build_dir, episode_dir
    from .model import load_model

    b = build_dir(root, slug)
    mp4 = b / "output" / f"{slug}.mp4"
    if not mp4.exists():
        raise FileNotFoundError(f"{mp4} is not rendered yet")
    out.mkdir(parents=True, exist_ok=True)
    raw = out / "raw"
    if raw.exists():
        shutil.rmtree(raw)
    raw.mkdir()
    shutil.copy(mp4, out / mp4.name)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mp4), "-vf", f"fps=2,scale={W}:{H}", "-q:v", "3", str(raw / "f_%03d.jpg")], check=True)
    frames = sorted(raw.glob("f_*.jpg"))
    ts = [0.25 + 0.5 * i for i in range(len(frames))]
    for k in range(0, len(frames), 24):
        _sheet(frames[k : k + 24], ts[k : k + 24], 6, out / f"sheet_{k // 24 + 1}.jpg")
    m = load_model(episode_dir(root, slug))
    tmp = out / "tmp"
    for mo in m.moments if m else []:
        tmp.mkdir(exist_ok=True)
        times = [round(mo.t + (mo.end - mo.t) * (i + 0.5) / 6, 2) for i in range(6)]
        fs = []
        for i, t in enumerate(times):
            p = tmp / f"s{i}.jpg"
            _grab(mp4, t, p)
            fs.append(p)
        _sheet(fs, times, 6, out / f"strip_{mo.id}.jpg")
        shutil.rmtree(tmp)
    rep = b / "audio" / "score_report.json"
    events = json.loads(rep.read_text(encoding="utf-8")).get("events", []) if rep.exists() else []
    (out / "sounds.txt").write_text("".join(line + "\n" for line in sound_lines(events, b / "audio" / "stems")), encoding="utf-8")
    cs = b / "output" / "contact_sheet.jpg"
    if cs.exists():
        shutil.copy(cs, out / "contact_sheet.jpg")
    return out
